import {
  createPublicKey,
  sign as cryptoSign,
  verify as cryptoVerify,
} from 'node:crypto';
import { badRequest } from './errors.mjs';

export const PLAN_DURATIONS_DAYS = Object.freeze({
  P30D: 30,
  P90D: 90,
  P180D: 180,
  P365D: 365,
  LIFETIME: null,
});

const ISSUER = 'billar-control-licensing';
const AUDIENCE = 'com.billarcontrol.app';
const TOKEN_TYPE = 'BC-LICENSE+JWT';
const MAX_TOKEN_LENGTH = 8192;

function encodeJson(value) {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

function decodeBase64Url(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) {
    throw badRequest('invalid_license_token', 'Invalid license token encoding');
  }
  const decoded = Buffer.from(value, 'base64url');
  if (decoded.toString('base64url') !== value) {
    throw badRequest('invalid_license_token', 'Non-canonical license token encoding');
  }
  return decoded;
}

export function validateDeviceThumbprint(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value)) {
    throw badRequest('invalid_device_thumbprint', 'Device thumbprint must be a SHA-256 base64url digest');
  }
  const digest = Buffer.from(value, 'base64url');
  if (digest.length !== 32 || digest.toString('base64url') !== value) {
    throw badRequest('invalid_device_thumbprint', 'Device thumbprint must be a SHA-256 base64url digest');
  }
  return value;
}

export function createLicenseToken({
  privateKey,
  kid,
  licenseId,
  plan,
  deviceThumbprint,
  issuedAtSeconds,
  expiresAtSeconds,
}) {
  if (privateKey?.asymmetricKeyType !== 'ed25519') {
    throw new Error('License signing key must be Ed25519');
  }
  if (!Object.hasOwn(PLAN_DURATIONS_DAYS, plan)) {
    throw badRequest('invalid_plan', 'Unsupported license plan');
  }
  validateDeviceThumbprint(deviceThumbprint);
  if (!Number.isSafeInteger(issuedAtSeconds) || issuedAtSeconds <= 0) {
    throw badRequest('invalid_issue_time', 'Invalid license issue time');
  }
  if (plan === 'LIFETIME') {
    if (expiresAtSeconds !== null && expiresAtSeconds !== undefined) {
      throw badRequest('invalid_expiration', 'Lifetime licenses must not expire');
    }
  } else if (!Number.isSafeInteger(expiresAtSeconds) || expiresAtSeconds <= issuedAtSeconds) {
    throw badRequest('invalid_expiration', 'Timed license must expire after issuance');
  }

  const header = { alg: 'EdDSA', kid, typ: TOKEN_TYPE };
  const payload = {
    v: 1,
    iss: ISSUER,
    aud: AUDIENCE,
    jti: licenseId,
    plan,
    iat: issuedAtSeconds,
    nbf: issuedAtSeconds,
    device: { jkt: deviceThumbprint },
  };
  if (plan !== 'LIFETIME') {
    payload.exp = expiresAtSeconds;
  }

  const signingInput = `${encodeJson(header)}.${encodeJson(payload)}`;
  const signature = cryptoSign(null, Buffer.from(signingInput, 'ascii'), privateKey).toString('base64url');
  return `${signingInput}.${signature}`;
}

export function verifyLicenseToken(token, publicKeys, {
  nowSeconds = Math.floor(Date.now() / 1000),
  allowedClockSkewSeconds = 0,
} = {}) {
  if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH) {
    throw badRequest('invalid_license_token', 'Invalid license token size');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw badRequest('invalid_license_token', 'License token must be a compact JWS');
  }

  let header;
  let payload;
  let signature;
  try {
    header = JSON.parse(decodeBase64Url(parts[0]).toString('utf8'));
    payload = JSON.parse(decodeBase64Url(parts[1]).toString('utf8'));
    signature = decodeBase64Url(parts[2]);
  } catch (error) {
    if (error?.status) throw error;
    throw badRequest('invalid_license_token', 'License token JSON is invalid');
  }

  if (
    header?.alg !== 'EdDSA' ||
    header?.typ !== TOKEN_TYPE ||
    typeof header?.kid !== 'string' ||
    !publicKeys.has(header.kid)
  ) {
    throw badRequest('unknown_signing_key', 'License signing key is not trusted');
  }
  if (!cryptoVerify(
    null,
    Buffer.from(`${parts[0]}.${parts[1]}`, 'ascii'),
    publicKeys.get(header.kid),
    signature,
  )) {
    throw badRequest('invalid_signature', 'License signature is invalid');
  }

  if (
    payload?.v !== 1 ||
    payload?.iss !== ISSUER ||
    payload?.aud !== AUDIENCE ||
    typeof payload?.jti !== 'string' ||
    !Object.hasOwn(PLAN_DURATIONS_DAYS, payload?.plan) ||
    !Number.isSafeInteger(payload?.iat) ||
    !Number.isSafeInteger(payload?.nbf) ||
    payload.nbf > nowSeconds + allowedClockSkewSeconds ||
    payload.iat > nowSeconds + allowedClockSkewSeconds
  ) {
    throw badRequest('invalid_license_claims', 'License claims are invalid');
  }
  validateDeviceThumbprint(payload?.device?.jkt);

  if (payload.plan === 'LIFETIME') {
    if (Object.hasOwn(payload, 'exp')) {
      throw badRequest('invalid_license_claims', 'Lifetime license must not contain exp');
    }
  } else if (
    !Number.isSafeInteger(payload.exp) ||
    payload.exp <= payload.iat ||
    payload.exp <= nowSeconds - allowedClockSkewSeconds
  ) {
    throw badRequest('license_expired', 'License is expired or has an invalid expiration');
  }

  return payload;
}

export function publicKeyFromPrivate(privateKey) {
  return createPublicKey(privateKey);
}
