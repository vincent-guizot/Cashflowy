import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { seedSystemTemplates } from '../src/seeding.js';

const args = process.argv.slice(2);
const projectIndex = args.indexOf('--project');
const projectId = projectIndex >= 0 ? args[projectIndex + 1] : '';
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!projectId.startsWith('demo-') || !/^(127\.0\.0\.1|localhost):\d+$/.test(host || '')) {
  throw new Error('This seed runner only permits a demo-* project and a local Firestore emulator. Production seeding requires a separately reviewed trusted administrator operation.');
}
const app = initializeApp({ projectId });
const db = getFirestore(app);
try {
  console.log(JSON.stringify(await seedSystemTemplates(db, { apply: args.includes('--apply') }), null, 2));
} finally {
  await db.terminate();
}
