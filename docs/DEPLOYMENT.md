# Deployment (GHCR + EC2 pull-based)

Flow: **push to `main` -> GitHub Actions builds & pushes image to GHCR -> EC2 cron pulls latest image and restarts containers** (no GitHub SSH into EC2).

## Components

- `backend/Dockerfile` - production image (Node 20, Prisma client generated, non-root user).
- `.github/workflows/backend-ci.yml` - lint/test; on push to `main` also builds & pushes GHCR image (`:latest` + `:sha`).
- `infra/docker-compose.prod.yml` - production runtime (backend + worker + redis).
- `infra/deploy.sh` - EC2 pull/deploy script (cron-friendly, digest check, migrate, compose up).
- `infra/nginx-backend.conf` - Nginx reverse-proxy template.

## How it works

```mermaid
flowchart LR
    Dev[Push to main] --> GA[GitHub Actions\nbackend-ci.yml]
    GA --> GHCR[(GHCR\n:latest + :sha)]
    Cron[EC2 cron every 2 min] --> Pull[docker pull :latest]
    GHCR --> Pull
    Pull -->|new digest| Deploy[migrate + docker compose up]
    Pull -->|same digest| Skip[exit]
```

## 1) GitHub (image publish)

`backend-ci.yml` already pushes to GHCR on `main` pushes (`latest` tag). Ensure:
- Repo Settings → Actions → General → Workflow permissions: **Read and write**.
- GHCR package visibility/access allows your EC2 pull token (private package needs PAT with `read:packages`).

No EC2 SSH secrets needed.

## 2) EC2 one-time setup

```bash
# packages
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl gnupg lsb-release ufw nginx certbot python3-certbot-nginx

# docker
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo \"$VERSION_CODENAME\") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update && sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER && newgrp docker
sudo systemctl enable --now docker nginx
```

## 3) App files on EC2

```bash
mkdir -p ~/lie
cd ~/lie
# copy these from repo (once, then update when they change):
# - infra/docker-compose.prod.yml  -> ~/lie/docker-compose.prod.yml
# - infra/deploy.sh               -> ~/lie/deploy.sh
nano ~/lie/backend.env
chmod 600 ~/lie/backend.env
chmod +x ~/lie/deploy.sh
```

`~/lie/backend.env`:
```env
NODE_ENV=production
PORT=3000
FRONTEND_ORIGIN=https://your-frontend-domain.com
DATABASE_URL=postgresql://USER:PASSWORD@DB_HOST:5432/DB_NAME?sslmode=require
JWT_SECRET=<32+ chars>
GOOGLE_CLIENT_ID=<google-client-id>.apps.googleusercontent.com
REDIS_URL=redis://redis:6379
TRUST_PROXY=true
ADMIN_EMAILS=admin@example.com
```

## 4) GHCR login + deploy env on EC2

Create a GitHub PAT with `read:packages` (and SSO authorized if needed). Then:

```bash
# one-time docker login (optional; deploy.sh also logs in)
echo "<GHCR_PAT>" | docker login ghcr.io -u <github-username> --password-stdin

# deploy script config (secrets)
cat > ~/lie/.deploy.env << 'ENV'
IMAGE=ghcr.io/<owner>/<repo>-backend:latest
GHCR_USERNAME=<github-username>
GHCR_TOKEN=<ghcr_pat_read_packages>
APP_DIR=/home/ubuntu/lie
ENV
chmod 600 ~/lie/.deploy.env
```

## 5) Cron auto-deploy

```bash
crontab -e
```
Add:
```cron
*/2 * * * * cd /home/ubuntu/lie && APP_DIR=/home/ubuntu/lie /home/ubuntu/lie/deploy.sh >> /home/ubuntu/lie/deploy.log 2>&1
```

Test once manually:
```bash
cd ~/lie
APP_DIR=/home/ubuntu/lie ./deploy.sh
tail -n 100 ~/lie/deploy.log
```

## 6) Nginx + TLS

Use `infra/nginx-backend.conf` as template in `/etc/nginx/sites-available/lie-backend` (set `server_name`).

```bash
sudo ln -s /etc/nginx/sites-available/lie-backend /etc/nginx/sites-enabled/lie-backend
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d api.example.com
```

## Verify / operate

```bash
docker compose -f ~/lie/docker-compose.prod.yml ps
docker compose -f ~/lie/docker-compose.prod.yml logs -f backend --tail=100
docker compose -f ~/lie/docker-compose.prod.yml logs -f worker --tail=100
curl -i https://api.example.com/api/v1/health
tail -f ~/lie/deploy.log
```

## Notes

- `deploy.sh` is idempotent: it exits early when image digest is unchanged.
- It uses a lock file to avoid overlapping cron runs.
- Migrations run before container restart (`npm run db:deploy`).
- Keep `3000` private; expose only Nginx `80/443`. Set `TRUST_PROXY=true`.
- If `docker-compose.prod.yml` or `deploy.sh` changes in repo, copy the new versions to `~/lie`.
