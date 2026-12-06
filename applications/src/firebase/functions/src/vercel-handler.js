import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { commandErrorResponse, createCommandHttpHandler } from './command-http.js';
import { createCommandService } from './service.js';

const projectId = 'privatestack-prod';
let handle;

function createHandler() {
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Endpoint Vercel menggunakan Firebase TownHall.');
  }
  const account = JSON.parse(process.env.CASHFLOWY_FIREBASE_SERVICE_ACCOUNT_JSON || 'null');
  if (account?.type !== 'service_account' || account.project_id !== projectId) {
    throw new Error('Kredensial Firebase TownHall diperlukan.');
  }
  const app = initializeApp({ projectId, credential: cert(account) }, 'cashflowy-vercel');
  return createCommandHttpHandler({
    executeCommand: createCommandService(getFirestore(app)),
    verifyIdToken: token => getAuth(app).verifyIdToken(token, true),
  });
}

export async function handleVercelCommand(request) {
  try {
    handle ??= createHandler();
  } catch {
    return commandErrorResponse(new HttpsError('unavailable', 'Layanan simpan Cashflowy belum siap.'));
  }
  return handle(request);
}
