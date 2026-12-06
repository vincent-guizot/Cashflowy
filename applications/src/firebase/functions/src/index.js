import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { createCallableHandler } from './callable-handler.js';
import { createCommandService } from './service.js';

const app = getApps()[0] || initializeApp();
export const cashflowyCommand = onCall(
  { region: 'asia-southeast2', maxInstances: 10 },
  createCallableHandler(createCommandService(getFirestore(app))),
);
