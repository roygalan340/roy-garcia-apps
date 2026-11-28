import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { makePasswordHash } from '../src/auth.mjs';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function toBase32(buffer) {
  let bits = '';
  for (const byte of buffer) bits += byte.toString(2).padStart(8, '0');
  let encoded = '';
  for (let offset = 0; offset < bits.length; offset += 5) {
    const chunk = bits.slice(offset, offset + 5).padEnd(5, '0');
    encoded += BASE32[Number.parseInt(chunk, 2)];
  }
  return encoded;
}

async function readHidden(prompt) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('Run setup:admin from an interactive terminal');
  }
  stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off('data', onData);
      stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') return finish(new Error('Cancelled'));
        if (char === '\r' || char === '\n') return finish();
        if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1);
        } else if (char >= ' ' && char <= '~' && value.length < 1024) {
          value += char;
        }
      }
    };
    stdin.on('data', onData);
  });
}

const readline = createInterface({ input: stdin, output: stdout });
try {
  const username = (await readline.question('Developer username: ')).trim();
  if (!/^[A-Za-z0-9._@-]{3,80}$/.test(username)) {
    throw new Error('Username must be 3 to 80 characters using letters, digits, dot, underscore, @ or hyphen');
  }
  readline.close();
  const password = await readHidden('Developer password (16+ characters, hidden): ');
  const confirmation = await readHidden('Repeat password (hidden): ');
  if (password !== confirmation) throw new Error('Passwords do not match');
  const passwordHash = await makePasswordHash(password);
  const totpSecret = toBase32(randomBytes(20));
  const label = encodeURIComponent(`Billar Control:${username}`);
  const issuer = encodeURIComponent('Billar Control');
  const otpUri = `otpauth://totp/${label}?secret=${totpSecret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;

  console.log('\nStore these values only in the private server environment. Do not paste them into the client or a chat.');
  console.log(`ADMIN_USERNAME=${username}`);
  console.log(`ADMIN_PASSWORD_HASH=${passwordHash}`);
  console.log(`ADMIN_TOTP_SECRET=${totpSecret}`);
  console.log(`Authenticator URI: ${otpUri}`);
} finally {
  if (!readline.closed) readline.close();
}
