import { HttpsError } from 'firebase-functions/v2/https';
import { createCallableHandler } from './callable-handler.js';
import { keys } from './domain.js';

const maxBodyBytes = 64 * 1024;

export function commandErrorResponse(error) {
  return Response.json({ error: error.toJSON() }, {
    status: error.httpErrorCode.status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

async function readData(request) {
  const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    throw new HttpsError('invalid-argument', 'Gunakan request JSON.');
  }
  const tooLarge = () => new HttpsError('resource-exhausted', 'Ukuran permintaan terlalu besar.');
  if (Number(request.headers.get('content-length')) > maxBodyBytes) throw tooLarge();

  const chunks = [];
  let size = 0;
  for await (const chunk of request.body?.values({ preventCancel: true }) || []) {
    size += chunk.length;
    if (size > maxBodyBytes) throw tooLarge();
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    keys(body, ['data'], ['data']);
    return body.data;
  } catch {
    throw new HttpsError('invalid-argument', 'Format permintaan tidak valid.');
  }
}

export function createCommandHttpHandler({ executeCommand, verifyIdToken }) {
  const handle = createCallableHandler(executeCommand);
  return async request => {
    if (request.method !== 'POST') {
      return Response.json({ error: { status: 'INVALID_ARGUMENT' } }, {
        status: 405,
        headers: { Allow: 'POST', 'Cache-Control': 'no-store' },
      });
    }

    try {
      const data = await readData(request);
      const bearer = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') || '');
      const token = bearer ? await verifyIdToken(bearer[1]).catch(() => null) : null;
      if (!token) throw new HttpsError('unauthenticated', 'Masuk kembali ke akun Cashflowy.');
      const result = await handle({ data, auth: { uid: token.uid, token } });
      return Response.json({ result }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (cause) {
      const error = cause instanceof HttpsError
        ? cause
        : new HttpsError('internal', 'Operasi belum berhasil. Coba lagi.');
      return commandErrorResponse(error);
    }
  };
}
