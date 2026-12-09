# Deployment

This project deploys the backend via **GitHub Actions -> GHCR -> EC2 (Docker Compose) -> Nginx**.

## Components

- `backend/Dockerfile` - production image (Node 20, Prisma client generated, non-root user).
- `.github/workflows/backend-ci.yml` - lint/test/build checks.
- `.github/workflows/backend-deploy.yml` - build/push image and deploy to EC2 over SSH.
- `.github/workflows/backend-migrate.yml` - manual migration workflow.
- `infra/docker-compose.prod.yml` - production runtime (backend + worker + redis).
- `infra/nginx-backend.conf` - Nginx reverse-proxy template.

## CI/CD flow

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant GH as GitHub Actions
    participant GHCR as GHCR
    participant EC2 as EC2

    Dev->>GH: Push to main (backend paths)
    GH->>GH: CI: npm ci, prisma generate/validate, lint, test, docker build
    GH->>GH: Deploy: docker build backend image
    GH->>GHCR: Push ghcr.io/<repo>-backend:sha-<commit>
    GH->>EC2: SCP docker-compose.prod.yml
    GH->>EC2: SSH deploy
    EC2->>GHCR: docker pull image
    EC2->>EC2: docker run --rm ... npm run db:deploy
    EC2->>EC2: BACKEND_IMAGE=... docker compose up -d
```

## EC2 one-time setup

```bash
# base packages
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

Create app dir and env:

```bash
mkdir -p ~/lie
nano ~/lie/backend.env   # production secrets/config
chmod 600 ~/lie/backend.env
```

Minimum production env:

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

## Nginx + TLS

Use `infra/nginx-backend.conf` as template in `/etc/nginx/sites-available/lie-backend` (set `server_name`).

```bash
sudo ln -s /etc/nginx/sites-available/lie-backend /etc/nginx/sites-enabled/lie-backend
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d api.example.com
```

## GitHub secrets (Environment: `production`)

- `EC2_HOST` - EC2 public IP/DNS
- `EC2_USER` - SSH user (e.g. `ubuntu`)
- `EC2_SSH_KEY` - private key PEM
- `EC2_SSH_PORT` - optional (default 22)
- `EC2_APP_DIR` - e.g. `/home/ubuntu/lie`
- `GHCR_USERNAME` - GitHub username
- `GHCR_TOKEN` - PAT with `read:packages` (for EC2 pull)

## Runtime / auto-deploy

`infra/deploy.sh` is copied to EC2 by the deploy workflow and executed over SSH. It logs into GHCR, pulls the image, runs migrations, and starts compose.

Manual run on EC2:
```bash
cd ~/lie
export IMAGE=ghcr.io/<owner>/<repo>-backend:sha-<commit>
export GHCR_USERNAME=<github-username>
export GHCR_TOKEN=<pat-with-read-packages>
./deploy.sh
```

Deploy flow on push to `main` (backend paths): GitHub Actions builds image -> pushes GHCR -> copies `deploy.sh` + prod compose -> SSH runs `deploy.sh` on EC2.

## Verification

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f backend --tail=100
docker compose -f docker-compose.prod.yml logs -f worker --tail=100
curl -i https://api.example.com/api/v1/health
```

## Notes

- Expose only `80/443` publicly; keep `3000` bound to localhost.
- `backend.env` must exist on EC2 and is the source of runtime secrets.
- Use `prisma migrate deploy` for prod; never `migrate reset` on shared DB.
- IMDSv2-only EC2 is compatible with this deployment flow.
