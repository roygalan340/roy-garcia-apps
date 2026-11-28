import fs from 'node:fs';
import path from 'node:path';
import { createPublicKey } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createActivationService } from './activation.mjs';
import { createAuthManager } from './auth.mjs';
import { AppError } from './errors.mjs';
import { createLicensingService } from './licensing.mjs';

const publicDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
]);
const MAX_BODY_BYTES = 64 * 1024;

function sendJson(response, status, payload, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  response.end(JSON.stringify(payload));
}

function sendError(response, error) {
  const known = error instanceof AppError;
  const status = known ? error.status : 500;
  const code = known ? error.code : 'internal_error';
  if (!known) {
    console.error('[license-admin] request failed:', error);
  }
  sendJson(response, status, { error: code });
}

async function readJson(request) {
  const mediaType = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (mediaType !== 'application/json') {
    throw new AppError(415, 'json_required', 'Content-Type must be application/json');
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new AppError(413, 'request_too_large', 'Request body is too large');
    }
    chunks.push(chunk);
  }
  try {
    const text = Buffer.concat(chunks).toString('utf8');
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Expected object');
    }
    return parsed;
  } catch {
    throw new AppError(400, 'invalid_json', 'Request body must be a JSON object');
  }
}

function setSecurityHeaders(response, { secureCookie }) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  );
  if (secureCookie) response.setHeader('Strict-Transport-Security', 'max-age=31536000');
}

function assertSameOrigin(request, expectedOrigin) {
  const origin = request.headers.origin;
  if (typeof origin !== 'string' || origin !== expectedOrigin) {
    throw new AppError(403, 'origin_rejected', 'Request origin is not allowed');
  }
}

function allowClientOrigin(request, response, allowedOrigins) {
  const origin = request.headers.origin;
  if (typeof origin !== 'string') return;
  if (!allowedOrigins.includes(origin)) {
    throw new AppError(403, 'origin_rejected', 'Request origin is not allowed');
  }
  response.setHeader('Access-Control-Allow-Origin', origin);
  response.setHeader('Vary', 'Origin');
}

function requireSession(auth, request) {
  const session = auth.getSession(request.headers.cookie);
  if (!session) throw new AppError(401, 'authentication_required', 'Sign in required');
  return session;
}

export function createApplication({ config, db, privateKey, clock = Date.now }) {
  const auth = createAuthManager(config, clock);
  const licensing = createLicensingService(db, {
    privateKey,
    signingKid: config.signingKid,
    clock,
  });
  const activation = createActivationService({
    publicKey: createPublicKey(privateKey),
    signingKid: config.signingKid,
    activateLicense: licensing.activateFromClient,
    clock,
  });

  async function handle(request, response) {
    setSecurityHeaders(response, config);
    const url = new URL(request.url || '/', config.publicOrigin);
    const isActivationPath = [
      '/api/activation/challenge',
      '/api/activation/activate',
      '/api/license/status',
    ].includes(url.pathname);

    if (isActivationPath) {
      allowClientOrigin(request, response, config.clientOrigins || [
        'https://localhost',
        'capacitor://localhost',
      ]);
      if (request.method === 'OPTIONS') {
        response.writeHead(204, {
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Max-Age': '600',
        });
        response.end();
        return;
      }
    }

    const staticFile = staticFiles.get(url.pathname);
    if (request.method === 'GET' && staticFile) {
      const [filename, contentType] = staticFile;
      const contents = fs.readFileSync(path.join(publicDirectory, filename));
      response.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
      });
      response.end(contents);
      return;
    }

    if (!url.pathname.startsWith('/api/')) {
      throw new AppError(404, 'not_found', 'Not found');
    }

    if (request.method === 'POST' && !isActivationPath) {
      assertSameOrigin(request, config.publicOrigin);
    }

    if (request.method === 'POST' && url.pathname === '/api/activation/challenge') {
      const input = await readJson(request);
      sendJson(response, 200, activation.createChallenge(
        input.publicKey,
        request.socket.remoteAddress || 'unknown',
      ));
      return;
    }

    if (request.method === 'POST' && url.pathname === '/api/activation/activate') {
      const input = await readJson(request);
      sendJson(response, 200, activation.activate(
        input,
        request.socket.remoteAddress || 'unknown',
      ));
      return;
    }

    if (request.method === 'POST' && url.pathname === '/api/license/status') {
      const input = await readJson(request);
      sendJson(response, 200, licensing.checkStatus(input));
      return;
    }

    if (request.method === 'GET' && url.pathname === '/api/session') {
      const session = auth.getSession(request.headers.cookie);
      sendJson(response, 200, { authenticated: Boolean(session), username: session?.username || null });
      return;
    }

    if (request.method === 'POST' && url.pathname === '/api/login') {
      const input = await readJson(request);
      const result = await auth.login(input, request.socket.remoteAddress || 'unknown');
      sendJson(response, 200, { authenticated: true, username: result.user }, {
        'Set-Cookie': result.setCookie,
      });
      return;
    }

    if (request.method === 'POST' && url.pathname === '/api/logout') {
      requireSession(auth, request);
      const clearCookie = auth.logout(request.headers.cookie);
      sendJson(response, 200, { authenticated: false }, { 'Set-Cookie': clearCookie });
      return;
    }

    const session = requireSession(auth, request);

    if (request.method === 'GET' && url.pathname === '/api/licenses') {
      sendJson(response, 200, { licenses: licensing.list() });
      return;
    }

    if (request.method === 'GET' && url.pathname === '/api/signing-public-key') {
      sendJson(response, 200, {
        kid: licensing.signingKid,
        publicKeyPem: licensing.publicKey(),
        publicKey: licensing.publicKeyRaw(),
      });
      return;
    }

    const eventsRequest = url.pathname.match(/^\/api\/licenses\/([0-9a-f-]{36})\/events$/i);
    if (request.method === 'GET' && eventsRequest) {
      sendJson(response, 200, {
        events: licensing.events(eventsRequest[1]),
      });
      return;
    }

    if (request.method === 'POST' && url.pathname === '/api/licenses') {
      const input = await readJson(request);
      const license = licensing.issue(input, session.username);
      sendJson(response, 201, { license });
      return;
    }

    const action = url.pathname.match(/^\/api\/licenses\/([0-9a-f-]{36})\/(activation-report|transfer|revoke)$/i);
    if (request.method === 'POST' && action) {
      const input = await readJson(request);
      const [, licenseId, operation] = action;
      if (operation === 'activation-report') {
        sendJson(response, 200, {
          license: licensing.reportActivation(licenseId, input.note, session.username),
        });
        return;
      }
      if (operation === 'transfer') {
        sendJson(response, 200, {
          transfer: licensing.transfer(licenseId, input, session.username),
        });
        return;
      }
      sendJson(response, 200, {
        license: licensing.revoke(licenseId, input.note, session.username),
      });
      return;
    }

    throw new AppError(404, 'not_found', 'Not found');
  }

  return {
    handler(request, response) {
      Promise.resolve(handle(request, response)).catch((error) => {
        if (!response.headersSent) sendError(response, error);
        else response.destroy();
      });
    },
    auth,
    licensing,
  };
}
