import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ENV_FILE = fileURLToPath(new URL('../.env', import.meta.url));

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const env = process.env;

export const config = {
  port: Number(env.PORT) || 4000,
  appUrl: (env.APP_URL || 'http://localhost:4000').replace(/\/$/, ''),
  db: {
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT) || 5432,
    user: env.DB_USER || 'postgres',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'clinic',
  },
  clinicName: env.CLINIC_NAME || 'Clinic',
  timezone: env.CLINIC_TIMEZONE || 'Asia/Beirut',
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 587,
    user: env.SMTP_USER || '',
    password: env.SMTP_PASSWORD || '',
  },
  mailFrom: env.MAIL_FROM || 'clinic@example.com',
};
