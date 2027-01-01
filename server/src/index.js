import { app } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';
import { migrate } from './migrate.js';
import { startEmailQueue } from './services/emailQueue.js';

try {
  await migrate({ quiet: true });
} catch (error) {
  console.error(`Can't connect to PostgreSQL (${error.message || error.code}).`);
  console.error('Check that PostgreSQL is running and that server/.env is right, or run "npm run setup" again.');
  process.exit(1);
}

const emailTimer = startEmailQueue();
const server = app.listen(config.port, (error) => {
  if (error) {
    console.error(error.code === 'EADDRINUSE' ? `Port ${config.port} is already in use.` : error.message);
    process.exit(1);
  }
  console.log(`Clinic is running: http://localhost:${config.port}`);
});

const stop = () => {
  clearInterval(emailTimer);
  server.close(() => pool.end().then(() => process.exit(0)));
  server.closeIdleConnections();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
