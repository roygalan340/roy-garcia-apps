import {
  createHash,
  createPublicKey,
  randomBytes,
  randomUUID,
  verify as cryptoVerify,
} from 'node:crypto';
import { AppError } from './errors.mjs';
import { verifyLicenseToken } from './license-crypto.mjs';

const CHALLENGE_TTL_MS = 2 * 60 * 1000;
const MAX_PENDING_CHALLENGES = 2048;
const RATE_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 30;

function decodeBase64Url(value, field, minLength, maxLength) {
  if (
    typeof value !== 'string' ||
    !/^[A-Za-z0-9_-]+$/.test(value) ||
    value.length > maxLength
  ) {
    throw new AppError(400, `invalid_${field}`, `${field} has an invalid encoding`);
  }
  const decoded = Buffer.from(value, 'base64url');
  if (
    decoded.length < minLength ||
    decoded.length > maxLength ||
    decoded.toString('base64url') !== value
  ) {
    throw new AppError(400, `invalid_${field}`, `${field} has an invalid length`);
  }
  return decoded;
}

function getDevicePublicKey(encodedPublicKey) {
  const der = decodeBase64Url(encodedPublicKey, 'device_key', 64, 256);
  let publicKey;
  try {
    publicKey = createPublicKey({ key: der, format: 'der', type: 'spki' });
  } catch {
    throw new AppError(400, 'invalid_device_key', 'Device public key is invalid');
  }
  if (
    publicKey.asymmetricKeyType !== 'ec' ||
    publicKey.asymmetricKeyDetails?.namedCurve !== 'prime256v1'
  ) {
    throw new AppError(400, 'invalid_device_key', 'Device key must use P-256');
  }
  const thumbprint = createHash('sha256').update(der).digest('base64url');
  return { der, publicKey, thumbprint };
}

function activationMessage(challengeId, nonce, token) {
  const tokenDigest = createHash('sha256').update(token, 'utf8').digest('base64url');
  return `BillarControl-LicenseActivation-v1\n${challengeId}\n${nonce}\n${tokenDigest}`;
}

export function createActivationService({
  publicKey,
  signingKid,
  activateLicense,
  clock = Date.now,
}) {
  const pending = new Map();
  const requests = new Map();

  function enforceRateLimit(ip) {
    const now = clock();
    const entry = requests.get(ip);
    if (!entry || now - entry.startedAt >= RATE_WINDOW_MS) {
      requests.set(ip, { count: 1, startedAt: now });
      return;
    }
    if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
      throw new AppError(429, 'activation_rate_limited', 'Too many activation requests');
    }
    entry.count += 1;
  }

  function createChallenge(encodedPublicKey, ip) {
    enforceRateLimit(ip);
    const now = clock();
    for (const [id, challenge] of pending) {
      if (challenge.expiresAt <= now) pending.delete(id);
    }
    if (pending.size >= MAX_PENDING_CHALLENGES) {
      throw new AppError(503, 'activation_busy', 'Activation service is temporarily busy');
    }

    const device = getDevicePublicKey(encodedPublicKey);
    const challengeId = randomUUID();
    const nonce = randomBytes(32).toString('base64url');
    const expiresAt = now + CHALLENGE_TTL_MS;
    pending.set(challengeId, { ...device, nonce, expiresAt });
    return { challengeId, nonce, expiresAt, serverTime: now };
  }

  function activate({ challengeId, token, signature }, ip) {
    enforceRateLimit(ip);
    const challenge = pending.get(challengeId);
    pending.delete(challengeId);
    if (!challenge || challenge.expiresAt <= clock()) {
      throw new AppError(400, 'activation_challenge_invalid', 'Activation challenge is invalid or expired');
    }

    const claims = verifyLicenseToken(token, new Map([[signingKid, publicKey]]), {
      nowSeconds: Math.floor(clock() / 1000),
    });
    if (claims.device.jkt !== challenge.thumbprint) {
      throw new AppError(403, 'license_device_mismatch', 'License is not assigned to this device');
    }

    const proof = decodeBase64Url(signature, 'activation_proof', 8, 128);
    const message = activationMessage(challengeId, challenge.nonce, token);
    if (!cryptoVerify('sha256', Buffer.from(message, 'utf8'), challenge.publicKey, proof)) {
      throw new AppError(403, 'activation_proof_invalid', 'Device proof could not be verified');
    }

    const license = activateLicense(claims.jti, token, challenge.thumbprint);
    return {
      licenseId: license.id,
      plan: license.plan,
      expiresAt: license.expiresAt,
      serverTime: clock(),
    };
  }

  return { createChallenge, activate };
}
