import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { CommandError, keys } from './domain.js';
import { createCommandService } from './service.js';

/** Shared by the real callable and transport tests; no client-selected UID. */
export function createCallableHandler(executeCommand) {
  return async request => {
    try {
      keys(request.data, ['requestId', 'action', 'payload', 'expectedUid'], ['requestId', 'action']);
      const { expectedUid, ...command } = request.data;
      if (Object.hasOwn(request.data, 'expectedUid')) {
        if (typeof expectedUid !== 'string' || !expectedUid || expectedUid.length > 128 || expectedUid.includes('/') || ['.', '..'].includes(expectedUid)) {
          throw new CommandError('invalid-argument', 'UID sesi yang diharapkan tidak valid.');
        }
        if (!request.auth?.uid) throw new CommandError('unauthenticated', 'Masuk ke akun terlebih dahulu.');
        if (request.auth.uid !== expectedUid) throw new CommandError('failed-precondition', 'Sesi akun berubah. Muat ulang halaman sebelum menyimpan data.');
      }
      return await executeCommand({ auth: request.auth, ...command });
    } catch (error) {
      if (error instanceof CommandError) throw new HttpsError(error.code, error.message);
      if (error instanceof HttpsError) throw error;
      throw new HttpsError('internal', 'Operasi belum berhasil. Coba lagi dengan ID permintaan yang sama.');
    }
  };
}

const app = getApps()[0] || initializeApp();
export const cashflowyCommand = onCall(
  { region: 'asia-southeast2', maxInstances: 10 },
  createCallableHandler(createCommandService(getFirestore(app))),
);
