import { createPrivateKey } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApplication } from './application.mjs';
import { openDatabase } from './database.mjs';
import { loadConfig } from './config.mjs';
import { createGcsPersistence } from './gcs-persistence.mjs';

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workCopyRoot = path.resolve(projectDirectory, '..', '..');

function isWithin(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function readSigningKey(config) {
  if (config.signingPrivateKeyPem) {
    const privateKey = createPrivateKey(config.signingPrivateKeyPem);
    if (privateKey.asymmetricKeyType !== 'ed25519') {
      throw new Error('The configured license key is not Ed25519');
    }
    return privateKey;
  }
  if (process.platform === 'win32' && !config.signingKeyAclConfirmed) {
    throw new Error('On Windows, confirm the private key directory ACL before starting the server');
  }
  const realPath = fs.realpathSync(config.signingPrivateKeyPath);
  if (isWithin(workCopyRoot, realPath)) {
    throw new Error('The signing private key must be stored outside the work copy');
  }
  const stats = fs.statSync(realPath);
  if (process.platform !== 'win32' && (stats.mode & 0o077) !== 0) {
    throw new Error('The signing private key file must not be accessible by group or other users');
  }
  const privateKey = createPrivateKey(fs.readFileSync(realPath));
  if (privateKey.asymmetricKeyType !== 'ed25519') {
    throw new Error('The configured license key is not Ed25519');
  }
  return privateKey;
}

const config = loadConfig(process.env, projectDirectory);
const privateKey = readSigningKey(config);

let db = null;
const persistence = createGcsPersistence({
  databasePath: config.databasePath,
  checkpoint: () => {
    try { db?.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch { /* ignore */ }
  },
});
await persistence.restore();
db = openDatabase(config.databasePath);
persistence.start();
const app = createApplication({ config, db, privateKey });
const server = http.createServer(app.handler);

const expiryTimer = setInterval(() => {
  try {
    app.licensing.sweepExpired();
  } catch (error) {
    console.error('[license-admin] expiry sweep failed:', error);
  }
}, 60_000);
expiryTimer.unref?.();

server.listen(config.port, config.host, () => {
  console.log(`[license-admin] listening on ${config.host}:${config.port}`);
});

function shutdown() {
  clearInterval(expiryTimer);
  app.auth.close();
  persistence.stop().finally(() => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
  setTimeout(() => process.exit(0), 15_000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
