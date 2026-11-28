import path from 'node:path';
import { assertPasswordHash } from './auth.mjs';

function required(env, name) {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required server setting: ${name}`);
  }
  return value;
}

export function loadConfig(env = process.env, projectDir = process.cwd()) {
  const nodeEnv = env.NODE_ENV?.trim() || 'development';
  const port = Number(env.PORT || 4318);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535');
  }

  const rawOrigin = env.PUBLIC_ORIGIN?.trim() || `http://127.0.0.1:${port}`;
  let origin;
  try {
    origin = new URL(rawOrigin);
  } catch {
    throw new Error('PUBLIC_ORIGIN must be a valid origin URL');
  }
  if (!['http:', 'https:'].includes(origin.protocol) || origin.origin !== rawOrigin.replace(/\/$/, '')) {
    throw new Error('PUBLIC_ORIGIN must contain only an HTTP(S) origin');
  }
  if (nodeEnv === 'production' && origin.protocol !== 'https:') {
    throw new Error('PUBLIC_ORIGIN must use HTTPS in production');
  }

  const clientOrigins = (env.CLIENT_ORIGINS?.trim() || 'https://localhost,capacitor://localhost')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (clientOrigins.length === 0) {
    throw new Error('CLIENT_ORIGINS must contain at least one allowed app origin');
  }
  for (const clientOrigin of clientOrigins) {
    let parsed;
    try {
      parsed = new URL(clientOrigin);
    } catch {
      throw new Error('CLIENT_ORIGINS contains an invalid origin');
    }
    const allowedProtocol = parsed.protocol === 'https:' ||
      parsed.protocol === 'capacitor:' ||
      (nodeEnv !== 'production' && parsed.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(parsed.hostname));
    const canonicalOrigin = parsed.protocol === 'capacitor:'
      ? `${parsed.protocol}//${parsed.host}`
      : parsed.origin;
    if (
      !allowedProtocol ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      canonicalOrigin !== clientOrigin
    ) {
      throw new Error('CLIENT_ORIGINS must contain exact secure app origins');
    }
  }

  const sessionTtlSeconds = Number(env.SESSION_TTL_SECONDS || 28800);
  if (!Number.isInteger(sessionTtlSeconds) || sessionTtlSeconds < 300 || sessionTtlSeconds > 86400) {
    throw new Error('SESSION_TTL_SECONDS must be between 300 and 86400');
  }

  const databaseSetting = env.LICENSE_DATABASE_PATH?.trim() || './data/licenses.sqlite';
  const databasePath = databaseSetting === ':memory:'
    ? databaseSetting
    : path.resolve(projectDir, databaseSetting);

  const adminUsername = required(env, 'ADMIN_USERNAME');
  if (!/^[A-Za-z0-9._@-]{3,80}$/.test(adminUsername)) {
    throw new Error('ADMIN_USERNAME has an invalid format');
  }
  const adminTotpSecret = required(env, 'ADMIN_TOTP_SECRET');
  if (!/^[A-Z2-7]{32,64}$/.test(adminTotpSecret)) {
    throw new Error('ADMIN_TOTP_SECRET must be unpadded base32');
  }
  const adminPasswordHash = required(env, 'ADMIN_PASSWORD_HASH');
  assertPasswordHash(adminPasswordHash);
  const signingKid = required(env, 'LICENSE_SIGNING_KID');
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(signingKid)) {
    throw new Error('LICENSE_SIGNING_KID has an invalid format');
  }

  const signingPrivateKeyPem = env.LICENSE_SIGNING_PRIVATE_KEY_PEM?.trim() || '';
  const signingPrivateKeyPath = env.LICENSE_SIGNING_PRIVATE_KEY_PATH?.trim() || '';
  if (!signingPrivateKeyPem && !signingPrivateKeyPath) {
    throw new Error('Set LICENSE_SIGNING_PRIVATE_KEY_PEM or LICENSE_SIGNING_PRIVATE_KEY_PATH');
  }
  if (signingPrivateKeyPem && signingPrivateKeyPath) {
    throw new Error('Set only one license signing key source (PEM or PATH)');
  }

  return Object.freeze({
    nodeEnv,
    host: env.HOST?.trim() || '127.0.0.1',
    port,
    publicOrigin: origin.origin,
    clientOrigins: Object.freeze([...new Set(clientOrigins)]),
    secureCookie: nodeEnv === 'production',
    sessionTtlSeconds,
    databasePath,
    adminUsername,
    adminPasswordHash,
    adminTotpSecret,
    signingKid,
    signingPrivateKeyPem,
    signingPrivateKeyPath: signingPrivateKeyPath
      ? path.resolve(signingPrivateKeyPath)
      : '',
    signingKeyAclConfirmed: env.LICENSE_KEY_ACL_CONFIRMED === '1',
  });
}
