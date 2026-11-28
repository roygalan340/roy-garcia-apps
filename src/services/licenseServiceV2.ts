import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  createLicenseClient,
  type DeviceIdentity,
  type LicenseInfo,
  type LicenseStore,
} from './licenseCore';

interface LicenseDevicePlugin {
  getDeviceIdentity(): Promise<DeviceIdentity>;
  signActivationProof(options: { message: string }): Promise<{ signature: string }>;
  getSecureValue(options: { key: string }): Promise<{ value?: string | null }>;
  setSecureValue(options: { key: string; value: string }): Promise<void>;
}

const devicePlugin = registerPlugin<LicenseDevicePlugin>('LicenseDevice');

function decodePublicKey(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return new Uint8Array();
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4);
  try {
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return bytes.length === 32 ? bytes : new Uint8Array();
  } catch {
    return new Uint8Array();
  }
}

// Valores publicos de produccion (la clave privada Ed25519 vive solo en el servidor de licencias).
// Pueden sobreescribirse con VITE_LICENSE_SIGNING_KID / VITE_LICENSE_PUBLIC_KEY / VITE_LICENSE_API_BASE_URL.
const DEFAULT_SIGNING_KID = 'billar-lic-2026-11';
const DEFAULT_PUBLIC_KEY = 'XiaL7NPZv6T4p2Ln3sd5AmFODH3QdU7xrL6ugMxs5bs';
// URL HTTPS publica del servidor de licencias (Cloud Run).
const DEFAULT_API_BASE_URL = 'https://billar-license-admin-486805107513.us-central1.run.app';

const publicKeyId = import.meta.env.VITE_LICENSE_SIGNING_KID?.trim() || DEFAULT_SIGNING_KID;
const publicKey = decodePublicKey(
  import.meta.env.VITE_LICENSE_PUBLIC_KEY?.trim() || DEFAULT_PUBLIC_KEY
);
const publicKeys = new Map<string, Uint8Array>();
if (publicKeyId && publicKey.length === 32) {
  publicKeys.set(publicKeyId, publicKey);
}

const isAndroid = Capacitor.getPlatform() === 'android';
const store: LicenseStore = isAndroid
  ? {
      async get(key) {
        const result = await devicePlugin.getSecureValue({ key });
        return result.value ?? null;
      },
      async set(key, value) {
        await devicePlugin.setSecureValue({ key, value });
      },
    }
  : {
      async get(key) {
        return localStorage.getItem(`billar_control_license_v2_${key}`);
      },
      async set(key, value) {
        localStorage.setItem(`billar_control_license_v2_${key}`, value);
      },
    };

const client = createLicenseClient({
  device: {
    async getDeviceIdentity() {
      try {
        return await devicePlugin.getDeviceIdentity();
      } catch (error) {
        console.error('Android Keystore device identity request failed', error);
        throw error;
      }
    },
    async signActivationProof(message) {
      return (await devicePlugin.signActivationProof({ message })).signature;
    },
  },
  store,
  legacyStorage: localStorage,
  publicKeys,
  apiBaseUrl: import.meta.env.VITE_LICENSE_API_BASE_URL?.trim() || DEFAULT_API_BASE_URL,
  isNative: isAndroid,
});

export type { LicenseInfo };
export async function getLicenseInfo(): Promise<LicenseInfo> {
  return client.initialize();
}

export async function activateLicense(token: string): Promise<LicenseInfo> {
  return client.activate(token);
}

export async function syncLicenseStatus(): Promise<LicenseInfo> {
  return client.syncRemoteStatus();
}
