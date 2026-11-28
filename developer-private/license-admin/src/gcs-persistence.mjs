// Persistencia del SQLite de licencias en Google Cloud Storage.
// Cloud Run tiene disco efimero: este modulo descarga la base al arrancar
// y la vuelve a subir cada vez que cambia, para que las licencias emitidas
// y las activaciones sobrevivan a reinicios y nuevos despliegues.
//
// Variables de entorno:
//   LICENSE_DATABASE_GCS_BUCKET  nombre del bucket (o gs://bucket[/prefijo])
//   LICENSE_GCS_OBJECT           nombre del objeto (por defecto licenses.sqlite)
//
// En local (sin metadata server de Google) el modulo se desactiva solo.
import fs from 'node:fs';
import path from 'node:path';

const METADATA_TOKEN_URL =
  'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';
const UPLOAD_INTERVAL_MS = 10_000;

function parseBucket(setting) {
  const value = setting?.trim();
  if (!value) return null;
  const withoutScheme = value.replace(/^gs:\/\//, '').replace(/\/+$/, '');
  const [bucket, ...prefixParts] = withoutScheme.split('/');
  if (!bucket) return null;
  return { bucket, prefix: prefixParts.join('/') };
}

export function createGcsPersistence({ databasePath, objectName, checkpoint, log = console }) {
  const target = parseBucket(process.env.LICENSE_DATABASE_GCS_BUCKET);
  if (!target || databasePath === ':memory:') {
    return { enabled: false, restore: async () => {}, start: () => {}, stop: async () => {} };
  }

  const objectPath = [target.prefix, objectName || 'licenses.sqlite']
    .filter(Boolean)
    .join('/');
  const encodedObject = encodeURIComponent(objectPath);
  const downloadUrl =
    `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(target.bucket)}` +
    `/o/${encodedObject}?alt=media`;
  const uploadUrl =
    `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(target.bucket)}` +
    `/o?uploadType=media&name=${encodedObject}`;

  let accessToken = null;
  let tokenExpiresAt = 0;

  async function getAccessToken() {
    if (accessToken && Date.now() < tokenExpiresAt - 60_000) return accessToken;
    const response = await fetch(METADATA_TOKEN_URL, {
      headers: { 'Metadata-Flavor': 'Google' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`metadata token HTTP ${response.status}`);
    const data = await response.json();
    accessToken = data.access_token;
    tokenExpiresAt = Date.now() + (Number(data.expires_in) || 3600) * 1000;
    return accessToken;
  }

  async function downloadDatabase() {
    const response = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${await getAccessToken()}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status === 404) return false;
    if (!response.ok) throw new Error(`GCS download HTTP ${response.status}`);
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length < 100) throw new Error('GCS download returned a truncated database');
    fs.mkdirSync(path.dirname(databasePath), { recursive: true });
    fs.writeFileSync(databasePath, body);
    for (const suffix of ['-wal', '-shm']) {
      try { fs.rmSync(databasePath + suffix, { force: true }); } catch { /* ignore */ }
    }
    log.log(`[license-admin] database restored from gs://${target.bucket}/${objectPath}`);
    return true;
  }

  async function uploadDatabase() {
    checkpoint?.();
    const body = fs.readFileSync(databasePath);
    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${await getAccessToken()}`,
        'Content-Type': 'application/octet-stream',
      },
      body,
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new Error(`GCS upload HTTP ${response.status}`);
  }

  let timer = null;
  let uploading = false;
  let lastSignature = '';

  function signature() {
    try {
      const stat = fs.statSync(databasePath);
      return `${stat.mtimeMs}:${stat.size}`;
    } catch {
      return '';
    }
  }

  async function syncIfChanged() {
    if (uploading) return;
    checkpoint?.();
    const current = signature();
    if (!current || current === lastSignature) return;
    uploading = true;
    try {
      await uploadDatabase();
      lastSignature = signature();
    } catch (error) {
      log.error('[license-admin] GCS database upload failed:', error);
    } finally {
      uploading = false;
    }
  }

  async function restore() {
    const stat = (() => { try { return fs.statSync(databasePath); } catch { return null; } })();
    if (stat && stat.size > 0) return;
    try {
      await downloadDatabase();
    } catch (error) {
      log.error('[license-admin] GCS database restore failed:', error);
    }
  }

  function start() {
    timer = setInterval(() => {
      syncIfChanged().catch(() => {});
    }, UPLOAD_INTERVAL_MS);
    timer.unref?.();
  }

  async function stop() {
    if (timer) clearInterval(timer);
    try {
      checkpoint?.();
      const current = signature();
      if (current && current !== lastSignature) {
        await uploadDatabase();
        lastSignature = signature();
      }
    } catch (error) {
      log.error('[license-admin] final GCS database upload failed:', error);
    }
  }

  return { enabled: true, bucket: target.bucket, objectPath, restore, start, stop };
}
