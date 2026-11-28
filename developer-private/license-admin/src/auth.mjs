import {
  createHash,
  createHmac,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import { AppError } from './errors.mjs';

const scrypt = promisify(scryptCallback);
const SCRYPT_N = 32768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const DERIVED_KEY_BYTES = 64;

function constantTimeTextEqual(left, right) {
  const leftBytes = Buffer.from(String(left), 'utf8');
  const rightBytes = Buffer.from(String(right), 'utf8');
  if (leftBytes.length !== rightBytes.length) {
    const padded = Buffer.alloc(leftBytes.length);
    timingSafeEqual(leftBytes, padded);
    return false;
  }
  return timingSafeEqual(leftBytes, rightBytes);
}

export async function makePasswordHash(password, salt = randomBytes(16)) {
  if (typeof password !== 'string' || password.length < 16 || password.length > 1024) {
    throw new Error('Password must contain 16 to 1024 characters');
  }
  const derived = await scrypt(password, salt, DERIVED_KEY_BYTES, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: 128 * 1024 * 1024,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

function parsePasswordHash(encodedHash) {
  const [algorithm, nText, rText, pText, saltText, hashText] = String(encodedHash).split('$');
  const n = Number(nText);
  const r = Number(rText);
  const p = Number(pText);
  if (
    algorithm !== 'scrypt' ||
    !Number.isInteger(n) || n < 16384 || n > 131072 || (n & (n - 1)) !== 0 ||
    !Number.isInteger(r) || r < 1 || r > 16 ||
    !Number.isInteger(p) || p < 1 || p > 4
  ) {
    throw new Error('ADMIN_PASSWORD_HASH has an unsupported format');
  }
  const salt = Buffer.from(saltText || '', 'base64url');
  const expected = Buffer.from(hashText || '', 'base64url');
  if (salt.length < 16 || expected.length !== DERIVED_KEY_BYTES) {
    throw new Error('ADMIN_PASSWORD_HASH has invalid lengths');
  }
  return { n, r, p, salt, expected };
}

export function assertPasswordHash(encodedHash) {
  parsePasswordHash(encodedHash);
}

async function verifyPassword(password, encodedHash) {
  const { n, r, p, salt, expected } = parsePasswordHash(encodedHash);
  const derived = await scrypt(password, salt, expected.length, {
    N: n,
    r,
    p,
    maxmem: 128 * 1024 * 1024,
  });
  return timingSafeEqual(derived, expected);
}

function decodeBase32(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const normalized = secret.replace(/=+$/g, '').toUpperCase();
  if (!/^[A-Z2-7]+$/.test(normalized)) {
    throw new Error('ADMIN_TOTP_SECRET must be base32');
  }
  let bits = '';
  for (const char of normalized) {
    bits += alphabet.indexOf(char).toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let offset = 0; offset + 8 <= bits.length; offset += 8) {
    bytes.push(Number.parseInt(bits.slice(offset, offset + 8), 2));
  }
  return Buffer.from(bytes);
}

export function totpCode(secret, timeMs = Date.now(), stepOffset = 0) {
  const counter = BigInt(Math.floor(timeMs / 30000) + stepOffset);
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(counter);
  const digest = createHmac('sha1', decodeBase32(secret)).update(counterBuffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = (
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff)
  ) % 1_000_000;
  return String(binary).padStart(6, '0');
}

function matchingTotpStep(secret, code, timeMs) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  const candidate = Buffer.from(code, 'ascii');
  for (const offset of [-1, 0, 1]) {
    const expected = Buffer.from(totpCode(secret, timeMs, offset), 'ascii');
    if (timingSafeEqual(candidate, expected)) {
      return Math.floor(timeMs / 30000) + offset;
    }
  }
  return null;
}

export function verifyTotp(secret, code, timeMs = Date.now()) {
  return matchingTotpStep(secret, code, timeMs) !== null;
}

function parseCookies(header = '') {
  const cookies = new Map();
  for (const item of header.split(';')) {
    const separator = item.indexOf('=');
    if (separator <= 0) continue;
    cookies.set(item.slice(0, separator).trim(), item.slice(separator + 1).trim());
  }
  return cookies;
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

export function createAuthManager(config, clock = Date.now) {
  const sessions = new Map();
  const failures = new Map();
  const cookieName = 'bc_admin_session';
  const maxFailures = 6;
  const failureWindowMs = 15 * 60 * 1000;
  let lastAcceptedTotpStep = -1;

  function cookie(value, maxAge) {
    const secure = config.secureCookie ? '; Secure' : '';
    return `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
  }

  function reserveLoginAttempt(ip) {
    const entry = failures.get(ip);
    if (!entry || clock() - entry.startedAt >= failureWindowMs) {
      failures.set(ip, { count: 1, startedAt: clock() });
      return;
    }
    if (entry.count >= maxFailures) {
      throw new AppError(429, 'login_rate_limited', 'Too many failed sign-in attempts');
    }
    entry.count += 1;
  }

  async function login({ username, password, totp }, ip) {
    reserveLoginAttempt(ip);
    const passwordMatches = await verifyPassword(password || '', config.adminPasswordHash);
    const usernameMatches = constantTimeTextEqual(username || '', config.adminUsername);
    const acceptedTotpStep = matchingTotpStep(config.adminTotpSecret, totp || '', clock());
    const totpMatches = acceptedTotpStep !== null && acceptedTotpStep > lastAcceptedTotpStep;

    if (!passwordMatches || !usernameMatches || !totpMatches) {
      throw new AppError(401, 'invalid_credentials', 'Sign-in failed');
    }

    lastAcceptedTotpStep = acceptedTotpStep;
    failures.delete(ip);
    const rawToken = randomBytes(32).toString('base64url');
    const expiresAt = clock() + config.sessionTtlSeconds * 1000;
    sessions.set(sha256(rawToken), { username: config.adminUsername, expiresAt });
    return {
      setCookie: cookie(rawToken, config.sessionTtlSeconds),
      user: config.adminUsername,
    };
  }

  function getSession(cookieHeader) {
    const rawToken = parseCookies(cookieHeader).get(cookieName);
    if (!rawToken) return null;
    const key = sha256(rawToken);
    const session = sessions.get(key);
    if (!session) return null;
    if (session.expiresAt <= clock()) {
      sessions.delete(key);
      return null;
    }
    return { username: session.username };
  }

  function logout(cookieHeader) {
    const rawToken = parseCookies(cookieHeader).get(cookieName);
    if (rawToken) sessions.delete(sha256(rawToken));
    return cookie('', 0);
  }

  const cleanup = setInterval(() => {
    const now = clock();
    for (const [key, session] of sessions) {
      if (session.expiresAt <= now) sessions.delete(key);
    }
    for (const [ip, entry] of failures) {
      if (now - entry.startedAt >= failureWindowMs) failures.delete(ip);
    }
  }, 60_000);
  cleanup.unref?.();

  return { login, getSession, logout, close: () => clearInterval(cleanup) };
}
