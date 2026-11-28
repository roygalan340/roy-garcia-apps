import { verifyAsync } from '@noble/ed25519';

export type LicensePlan = 'P30D' | 'P90D' | 'P180D' | 'P365D' | 'LIFETIME';

export interface LicenseClaims {
  v: 1;
  iss: 'billar-control-licensing';
  aud: 'com.billarcontrol.app';
  jti: string;
  plan: LicensePlan;
  iat: number;
  nbf: number;
  exp?: number;
  device: { jkt: string };
}

export interface LicenseInfo {
  deviceId: string;
  isActivated: boolean;
  licenseToken: string | null;
  licenseType: LicensePlan | null;
  activatedAt: number | null;
  expiresAt: number | null;
  isTrialActive: boolean;
  trialStartedAt: number | null;
  trialExpiresAt: number | null;
  trialDaysRemaining: number;
  clockRollbackDetected: boolean;
  validationError: string | null;
}

export interface DeviceIdentity {
  publicKey: string;
  thumbprint: string;
}

export interface LicenseDevicePort {
  getDeviceIdentity(): Promise<DeviceIdentity>;
  signActivationProof(message: string): Promise<string>;
}

export interface LicenseStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export interface LegacyTrialStorage {
  getItem(key: string): string | null;
}

export interface LicenseClientDependencies {
  device: LicenseDevicePort;
  store: LicenseStore;
  legacyStorage: LegacyTrialStorage;
  publicKeys: ReadonlyMap<string, Uint8Array>;
  apiBaseUrl: string;
  isNative: boolean;
  fetcher?: typeof fetch;
  now?: () => number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const TRIAL_DURATION_MS = 15 * DAY_MS;
const CLOCK_ROLLBACK_TOLERANCE_MS = 5 * 60 * 1000;
const LEGACY_TRIAL_START_KEY = 'billar_control_trial_started_at_v1';
const SECURE_LICENSE_TOKEN_KEY = 'license-token';
const SECURE_TRIAL_START_KEY = 'trial-start-ms';
const SECURE_LAST_SEEN_KEY = 'last-seen-ms';
const SECURE_REMOTE_CHECK_KEY = 'remote-check-ms';
const REMOTE_CHECK_INTERVAL_MS = 10 * 60 * 1000;
const REMOTE_CHECK_TIMEOUT_MS = 8000;
const INACTIVE_REMOTE_STATUSES = new Set(['revoked', 'transferred', 'expired', 'unknown', 'invalid']);
const PLANS = new Set<LicensePlan>(['P30D', 'P90D', 'P180D', 'P365D', 'LIFETIME']);
const BASE64URL = /^[A-Za-z0-9_-]+$/;

export class LicenseValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LicenseValidationError';
  }
}

function decodeBase64Url(value: string, expectedLength?: number): Uint8Array {
  if (!BASE64URL.test(value)) {
    throw new LicenseValidationError('La licencia tiene una codificación inválida.');
  }
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4);
  let decoded: Uint8Array;
  try {
    const binary = atob(padded);
    decoded = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    throw new LicenseValidationError('La licencia tiene una codificación inválida.');
  }
  if (encodeBase64Url(decoded) !== value || (expectedLength !== undefined && decoded.length !== expectedLength)) {
    throw new LicenseValidationError('La licencia tiene una longitud inválida.');
  }
  return decoded;
}

function encodeBase64Url(value: Uint8Array): string {
  let binary = '';
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function parseJsonSegment<T>(segment: string): T {
  const bytes = decodeBase64Url(segment);
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Expected object');
    }
    return parsed as T;
  } catch {
    throw new LicenseValidationError('La licencia contiene datos JSON inválidos.');
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export async function verifyLicenseToken(
  token: string,
  publicKeys: ReadonlyMap<string, Uint8Array>,
  nowSeconds: number,
): Promise<LicenseClaims> {
  if (typeof token !== 'string' || token.length === 0 || token.length > 8192) {
    throw new LicenseValidationError('El código de licencia tiene un tamaño inválido.');
  }
  const segments = token.split('.');
  if (segments.length !== 3) {
    throw new LicenseValidationError('El código no es una licencia JWS válida.');
  }

  const header = parseJsonSegment<Record<string, unknown>>(segments[0]);
  const payload = parseJsonSegment<Record<string, unknown>>(segments[1]);
  const signature = decodeBase64Url(segments[2], 64);
  const keyId = header.kid;
  const publicKey = typeof keyId === 'string' ? publicKeys.get(keyId) : undefined;
  if (
    header.alg !== 'EdDSA' ||
    header.typ !== 'BC-LICENSE+JWT' ||
    !publicKey ||
    publicKey.length !== 32
  ) {
    throw new LicenseValidationError('No se reconoce la clave pública de esta licencia.');
  }

  const signingInput = new TextEncoder().encode(`${segments[0]}.${segments[1]}`);
  let signatureIsValid = false;
  try {
    signatureIsValid = await verifyAsync(signature, signingInput, publicKey);
  } catch {
    signatureIsValid = false;
  }
  if (!signatureIsValid) {
    throw new LicenseValidationError('La firma digital de la licencia no es válida.');
  }

  if (
    payload.v !== 1 ||
    payload.iss !== 'billar-control-licensing' ||
    payload.aud !== 'com.billarcontrol.app' ||
    typeof payload.jti !== 'string' ||
    payload.jti.length < 1 ||
    payload.jti.length > 80 ||
    typeof payload.plan !== 'string' ||
    !PLANS.has(payload.plan as LicensePlan) ||
    !Number.isSafeInteger(payload.iat) ||
    !Number.isSafeInteger(payload.nbf) ||
    (payload.iat as number) <= 0 ||
    (payload.nbf as number) <= 0 ||
    (payload.nbf as number) > nowSeconds + 300 ||
    (payload.iat as number) > nowSeconds + 300 ||
    !isRecord(payload.device) ||
    typeof payload.device.jkt !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(payload.device.jkt)
  ) {
    throw new LicenseValidationError('Los datos firmados de la licencia no son válidos.');
  }

  if (payload.plan === 'LIFETIME') {
    if (Object.hasOwn(payload, 'exp')) {
      throw new LicenseValidationError('La licencia vitalicia contiene un vencimiento inválido.');
    }
  } else if (
    !Number.isSafeInteger(payload.exp) ||
    (payload.exp as number) <= (payload.iat as number) ||
    (payload.exp as number) <= nowSeconds
  ) {
    throw new LicenseValidationError('La licencia temporal ha vencido o tiene una fecha inválida.');
  }

  return payload as unknown as LicenseClaims;
}

function parseStoredTimestamp(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function getApiBaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('El servicio de licencias no está configurado.');
  }
  const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !localHttp) {
    throw new Error('El servicio de licencias debe utilizar HTTPS.');
  }
  return url.origin;
}

function errorMessage(payload: unknown, fallback: string): string {
  if (!isRecord(payload) || typeof payload.error !== 'string') return fallback;
  const messages: Record<string, string> = {
    license_device_mismatch: 'Esta licencia pertenece a otro teléfono.',
    license_token_mismatch: 'El código no coincide con la licencia emitida.',
    license_not_active: 'Esta licencia fue transferida, revocada o venció.',
    license_expired: 'Esta licencia temporal ha vencido.',
    activation_proof_invalid: 'No se pudo confirmar la identidad de este teléfono.',
  };
  return messages[payload.error] || fallback;
}

export function createLicenseClient(dependencies: LicenseClientDependencies) {
  const now = dependencies.now || Date.now;
  const fetcher = dependencies.fetcher || fetch;

  async function getStoredValue(key: string): Promise<string | null> {
    return (await dependencies.store.get(key)) ?? null;
  }

  async function getEffectiveTime(): Promise<{
    nowMs: number;
    previousMs: number;
    rollbackDetected: boolean;
  }> {
    const currentMs = now();
    if (!Number.isSafeInteger(currentMs) || currentMs <= 0) {
      throw new Error('El reloj del teléfono no proporciona una fecha válida.');
    }
    const storedPrevious = await getStoredValue(SECURE_LAST_SEEN_KEY);
    const parsedPrevious = parseStoredTimestamp(storedPrevious);
    if (storedPrevious !== null && parsedPrevious === null) {
      throw new Error('El registro seguro del reloj está dañado; no se puede validar la licencia.');
    }
    const previousMs = parsedPrevious || currentMs;
    const effectiveMs = Math.max(currentMs, previousMs);
    const rollbackDetected = currentMs + CLOCK_ROLLBACK_TOLERANCE_MS < previousMs;
    if (parsedPrevious === null || effectiveMs > previousMs) {
      await dependencies.store.set(SECURE_LAST_SEEN_KEY, String(effectiveMs));
    }
    return { nowMs: effectiveMs, previousMs, rollbackDetected };
  }

  async function getOrStartTrial(nowMs: number): Promise<number> {
    const storedValue = await getStoredValue(SECURE_TRIAL_START_KEY);
    const stored = parseStoredTimestamp(storedValue);
    if (stored !== null) return stored;
    if (storedValue !== null) {
      const expiredAt = nowMs - TRIAL_DURATION_MS;
      await dependencies.store.set(SECURE_TRIAL_START_KEY, String(expiredAt));
      return expiredAt;
    }

    const legacyValue = dependencies.legacyStorage.getItem(LEGACY_TRIAL_START_KEY);
    const legacyTimestamp = parseStoredTimestamp(legacyValue);
    const startedAt = legacyValue === null
      ? nowMs
      : legacyTimestamp ?? nowMs - TRIAL_DURATION_MS;
    await dependencies.store.set(SECURE_TRIAL_START_KEY, String(startedAt));
    return startedAt;
  }

  async function initialize(): Promise<LicenseInfo> {
    const time = await getEffectiveTime();
    const trialStartedAt = await getOrStartTrial(time.nowMs);
    const trialExpiresAt = trialStartedAt + TRIAL_DURATION_MS;
    const remainingMs = Math.max(0, trialExpiresAt - time.nowMs);
    const licenseToken = await getStoredValue(SECURE_LICENSE_TOKEN_KEY);
    let deviceId = '';
    let validClaims: LicenseClaims | null = null;
    let validationError: string | null = null;

    if (dependencies.isNative) {
      deviceId = (await dependencies.device.getDeviceIdentity()).thumbprint;
      if (licenseToken) {
        try {
          validClaims = await verifyLicenseToken(
            licenseToken,
            dependencies.publicKeys,
            Math.floor(time.nowMs / 1000),
          );
          if (validClaims.device.jkt !== deviceId) {
            throw new LicenseValidationError('La licencia guardada pertenece a otro teléfono.');
          }
        } catch (error) {
          if (!(error instanceof LicenseValidationError)) throw error;
          validationError = error.message;
        }
      }
    }

    const isActivated = validClaims !== null;
    return {
      deviceId,
      isActivated,
      licenseToken: isActivated ? licenseToken : null,
      licenseType: validClaims?.plan || null,
      activatedAt: validClaims ? validClaims.iat * 1000 : null,
      expiresAt: validClaims?.exp ? validClaims.exp * 1000 : null,
      isTrialActive: !isActivated && remainingMs > 0,
      trialStartedAt,
      trialExpiresAt,
      trialDaysRemaining: Math.ceil(remainingMs / DAY_MS),
      clockRollbackDetected: time.rollbackDetected,
      validationError,
    };
  }

  async function activate(token: string): Promise<LicenseInfo> {
    if (!dependencies.isNative) {
      throw new Error('La activación requiere la app instalada en un teléfono Android.');
    }
    const normalizedToken = token.trim();
    if (!normalizedToken) {
      throw new LicenseValidationError('Introduce el código de licencia.');
    }

    const identity = await dependencies.device.getDeviceIdentity();
    const time = await getEffectiveTime();
    const claims = await verifyLicenseToken(
      normalizedToken,
      dependencies.publicKeys,
      Math.floor(time.nowMs / 1000),
    );
    if (claims.device.jkt !== identity.thumbprint) {
      throw new LicenseValidationError('Esta licencia pertenece a otro teléfono.');
    }

    const apiBase = getApiBaseUrl(dependencies.apiBaseUrl);
    const challengeResponse = await fetcher(`${apiBase}/api/activation/challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publicKey: identity.publicKey }),
    });
    const challenge = await challengeResponse.json() as unknown;
    if (!challengeResponse.ok || !isRecord(challenge) ||
      typeof challenge.challengeId !== 'string' ||
      typeof challenge.nonce !== 'string') {
      throw new Error(errorMessage(challenge, 'No se pudo solicitar la activación al servidor.'));
    }

    const tokenDigest = new Uint8Array(await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(normalizedToken),
    ));
    const message = [
      'BillarControl-LicenseActivation-v1',
      challenge.challengeId,
      challenge.nonce,
      encodeBase64Url(tokenDigest),
    ].join('\n');
    const signature = await dependencies.device.signActivationProof(message);
    const activationResponse = await fetcher(`${apiBase}/api/activation/activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        challengeId: challenge.challengeId,
        token: normalizedToken,
        signature,
      }),
    });
    const activationResult = await activationResponse.json() as unknown;
    if (!activationResponse.ok || !isRecord(activationResult) ||
      !Number.isSafeInteger(activationResult.serverTime)) {
      throw new Error(errorMessage(activationResult, 'El servidor no pudo completar la activación.'));
    }

    const confirmedTime = Math.max(time.nowMs, activationResult.serverTime as number);
    await dependencies.store.set(SECURE_LICENSE_TOKEN_KEY, normalizedToken);
    await dependencies.store.set(SECURE_LAST_SEEN_KEY, String(confirmedTime));
    return initialize();
  }

  async function syncRemoteStatus(): Promise<LicenseInfo> {
    const info = await initialize();
    if (!info.isActivated || !info.licenseToken || !info.deviceId || !dependencies.isNative) {
      return info;
    }
    let lastCheck = 0;
    try {
      lastCheck = parseStoredTimestamp(await getStoredValue(SECURE_REMOTE_CHECK_KEY)) || 0;
    } catch {
      lastCheck = 0;
    }
    if (now() - lastCheck < REMOTE_CHECK_INTERVAL_MS) {
      return info;
    }

    let status = '';
    try {
      const apiBase = getApiBaseUrl(dependencies.apiBaseUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REMOTE_CHECK_TIMEOUT_MS);
      let response: Response;
      try {
        response = await fetcher(`${apiBase}/api/license/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceThumbprint: info.deviceId,
            token: info.licenseToken,
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }
      if (!response.ok) return info;
      try {
        await dependencies.store.set(SECURE_REMOTE_CHECK_KEY, String(now()));
      } catch {
        // Si el almacenamiento seguro no acepta la marca de tiempo, se reintenta en la próxima sincronización.
      }
      const payload: unknown = await response.json();
      if (isRecord(payload) && typeof payload.status === 'string') {
        status = payload.status;
      }
    } catch {
      return info;
    }

    if (status === 'active') {
      return info;
    }
    if (INACTIVE_REMOTE_STATUSES.has(status)) {
      await dependencies.store.set(SECURE_LICENSE_TOKEN_KEY, '');
      return initialize();
    }
    return info;
  }

  return { initialize, activate, syncRemoteStatus };
}
