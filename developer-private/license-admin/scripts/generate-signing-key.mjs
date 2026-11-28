import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workCopyRoot = path.resolve(projectDirectory, '..', '..');

function isWithin(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

const kid = process.env.LICENSE_SIGNING_KID?.trim();
const privatePathSetting = process.env.LICENSE_SIGNING_PRIVATE_KEY_PATH?.trim();
if (!kid || !/^[A-Za-z0-9._-]{1,80}$/.test(kid)) {
  throw new Error('Set LICENSE_SIGNING_KID to a short, stable key identifier');
}
if (!privatePathSetting) {
  throw new Error('Set LICENSE_SIGNING_PRIVATE_KEY_PATH to a path outside the work copy');
}
if (process.platform === 'win32' && process.env.LICENSE_KEY_ACL_CONFIRMED !== '1') {
  throw new Error('On Windows, confirm the private key directory ACL before generating a signing key');
}

const privatePath = path.resolve(privatePathSetting);
if (isWithin(workCopyRoot, privatePath)) {
  throw new Error('Refusing to write a private signing key inside the work copy');
}
const privateDirectory = fs.realpathSync(path.dirname(privatePath));
const checkedPrivatePath = path.join(privateDirectory, path.basename(privatePath));
if (isWithin(workCopyRoot, checkedPrivatePath)) {
  throw new Error('Refusing to write a private signing key inside the work copy');
}
const publicDirectory = path.join(projectDirectory, 'public-keys');
const publicPath = path.join(publicDirectory, `${kid}.pem`);
if (fs.existsSync(checkedPrivatePath) || fs.existsSync(publicPath)) {
  throw new Error('A key file already exists; refusing to overwrite it');
}

const { privateKey, publicKey } = generateKeyPairSync('ed25519', {
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});
const privateDescriptor = fs.openSync(checkedPrivatePath, 'wx', 0o600);
try {
  fs.writeFileSync(privateDescriptor, privateKey, 'utf8');
  fs.fsyncSync(privateDescriptor);
} finally {
  fs.closeSync(privateDescriptor);
}
if (process.platform !== 'win32') fs.chmodSync(checkedPrivatePath, 0o600);

try {
  fs.mkdirSync(publicDirectory, { recursive: true });
  fs.writeFileSync(publicPath, publicKey, { encoding: 'utf8', flag: 'wx' });
} catch (error) {
  console.error('The private key was created, but the public key file could not be saved.');
  console.error('Keep the private key in place and derive/export its public key before retrying.');
  throw error;
}

console.log(`Generated Ed25519 key pair with kid ${kid}.`);
console.log(`Private key written to the configured secure path; its contents were not displayed.`);
console.log(`Public key: ${publicPath}`);
if (process.platform === 'win32') {
  console.warn('On Windows, verify the private key directory ACL grants access only to the server operator/service account.');
}
