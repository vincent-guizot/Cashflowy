import { startLocalBackend } from '../src/local-server.js';

try {
  await startLocalBackend(process.argv[2]);
  console.log('Backend Cashflowy mendengarkan di http://127.0.0.1:5576.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
