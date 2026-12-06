import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { createCommandHttpHandler } from './command-http.js';
import { createCommandService } from './service.js';

const host = '127.0.0.1';
const port = 5576;
const browserOrigins = new Set(['http://127.0.0.1:5575', 'http://localhost:5575']);
const loopbackEmulator = /^(127\.0\.0\.1|localhost):\d+$/;

function sendJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

export function createLocalServer({ executeCommand, verifyIdToken }) {
  const handle = createCommandHttpHandler({ executeCommand, verifyIdToken });
  return createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (request, response) => {
    const origin = request.headers.origin;
    if (request.headers.host !== `${host}:${port}` || (origin && !browserOrigins.has(origin))) {
      return sendJson(response, 403, { error: { status: 'PERMISSION_DENIED' } });
    }
    if (origin) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Vary', 'Origin');
    }
    if (request.url !== '/cashflowyCommand') {
      return sendJson(response, 404, { error: { status: 'NOT_FOUND' } });
    }
    if (request.method === 'OPTIONS') {
      response.writeHead(204, {
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      });
      return response.end();
    }
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST, OPTIONS');
      return sendJson(response, 405, { error: { status: 'INVALID_ARGUMENT' } });
    }
    const result = await handle(new Request(`http://${host}:${port}/cashflowyCommand`, {
      method: 'POST',
      headers: request.headers,
      body: Readable.toWeb(request),
      duplex: 'half',
    }));
    request.resume();
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(await result.text());
  });
}

export async function startLocalBackend(projectId) {
  const authEmulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const firestoreEmulator = process.env.FIRESTORE_EMULATOR_HOST;
  const demo = projectId === 'demo-cashflowy';
  if (demo && !(loopbackEmulator.test(authEmulator) && loopbackEmulator.test(firestoreEmulator))) {
    throw new Error('Demo membutuhkan emulator Auth dan Firestore lokal.');
  }
  if (!demo && (projectId !== 'privatestack-prod' || authEmulator || firestoreEmulator)) {
    throw new Error('TownHall membutuhkan proyek privatestack-prod dan SDK produksi.');
  }
  const options = { projectId };
  if (!demo) {
    try {
      options.credential = applicationDefault();
      await options.credential.getAccessToken();
    } catch {
      throw new Error('Kredensial Google untuk backend lokal belum siap. Siapkan Application Default Credentials terlebih dahulu.');
    }
  }
  const app = initializeApp(options, 'cashflowy-local-backend');
  const server = createLocalServer({
    executeCommand: createCommandService(getFirestore(app)),
    verifyIdToken: (token) => getAuth(app).verifyIdToken(token, !demo),
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  return server;
}
