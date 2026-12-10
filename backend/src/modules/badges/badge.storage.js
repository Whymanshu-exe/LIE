const { GetObjectCommand, S3Client } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const config = require('../../config/env');

let s3Client;
let nativeAuthCache = null;

function isS3Configured() {
  return Boolean(config.b2.endpoint && config.b2.bucket && config.b2.keyId && config.b2.applicationKey);
}

function isNativeConfigured() {
  return Boolean(config.b2.bucket && config.b2.keyId && config.b2.applicationKey);
}

function getS3Client() {
  if (!isS3Configured()) return null;
  if (!s3Client) {
    s3Client = new S3Client({
      region: config.b2.region,
      endpoint: config.b2.endpoint,
      credentials: {
        accessKeyId: config.b2.keyId,
        secretAccessKey: config.b2.applicationKey
      },
      forcePathStyle: true
    });
  }
  return s3Client;
}

async function getS3SignedUrl(badgeKey) {
  const client = getS3Client();
  if (!client) return null;
  const command = new GetObjectCommand({
    Bucket: config.b2.bucket,
    Key: `${badgeKey}.svg`
  });
  return getSignedUrl(client, command, { expiresIn: config.b2.signedUrlTtlSeconds });
}

async function getNativeAuth() {
  const now = Date.now();
  if (nativeAuthCache && nativeAuthCache.expiresAt > now + 60_000) return nativeAuthCache;
  const auth = Buffer.from(`${config.b2.keyId}:${config.b2.applicationKey}`).toString('base64');
  const res = await fetch('https://api.backblazeb2.com/b2api/v2/b2_authorize_account', {
    headers: { Authorization: `Basic ${auth}` }
  });
  if (!res.ok) throw new Error(`B2_AUTH_FAILED_${res.status}`);
  const data = await res.json();
  nativeAuthCache = {
    apiUrl: data.apiUrl,
    downloadUrl: data.downloadUrl,
    authorizationToken: data.authorizationToken,
    allowedBucketId: data.allowed?.bucketId || null,
    expiresAt: now + 23 * 60 * 60 * 1000
  };
  return nativeAuthCache;
}

async function getNativeDownloadUrl(badgeKey) {
  if (!isNativeConfigured()) return null;
  const auth = await getNativeAuth();
  let bucketId = auth.allowedBucketId;
  if (!bucketId) {
    const res = await fetch(`${auth.apiUrl}/b2api/v2/b2_list_buckets`, {
      method: 'POST',
      headers: { Authorization: auth.authorizationToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId: config.b2.keyId, bucketName: config.b2.bucket })
    });
    if (!res.ok) throw new Error(`B2_LIST_BUCKETS_FAILED_${res.status}`);
    const data = await res.json();
    bucketId = data.buckets?.[0]?.bucketId;
  }
  if (!bucketId) return null;

  const res = await fetch(`${auth.apiUrl}/b2api/v2/b2_get_download_authorization`, {
    method: 'POST',
    headers: { Authorization: auth.authorizationToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bucketId,
      fileNamePrefix: `${badgeKey}.svg`,
      validDurationInSeconds: config.b2.signedUrlTtlSeconds
    })
  });
  if (!res.ok) throw new Error(`B2_DOWNLOAD_AUTH_FAILED_${res.status}`);
  const data = await res.json();
  const fileName = encodeURIComponent(`${badgeKey}.svg`);
  return `${auth.downloadUrl}/file/${encodeURIComponent(config.b2.bucket)}/${fileName}?Authorization=${encodeURIComponent(data.authorizationToken)}`;
}

async function getBadgeSignedUrl(badgeKey) {
  // Native B2 signed download URLs work with master/app keys and private buckets.
  // S3 presign is used only when B2_PREFER_S3=true.
  if (config.b2.preferS3 && isS3Configured()) {
    return getS3SignedUrl(badgeKey);
  }
  if (isNativeConfigured()) {
    return getNativeDownloadUrl(badgeKey);
  }
  return getS3SignedUrl(badgeKey);
}

module.exports = { getBadgeSignedUrl, isConfigured: () => isNativeConfigured() || isS3Configured() };
