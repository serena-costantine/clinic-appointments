import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { requireLogin } from './middleware/auth.js';
import { handleErrors } from './middleware/handleErrors.js';
import { onlyFromOurSite, securityHeaders } from './middleware/security.js';
import { accounts } from './routes/accounts.js';
import { appointments } from './routes/appointments.js';
import { auth } from './routes/auth.js';
import { doctors } from './routes/doctors.js';
import { home } from './routes/home.js';
import { users } from './routes/users.js';

export const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);

const api = express.Router();
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
api.use(onlyFromOurSite);
api.use(express.json({ limit: '100kb' }));
api.use('/auth', auth);
api.use(requireLogin);
api.use('/home', home);
api.use('/users', users);
api.use('/doctors', doctors);
api.use('/accounts', accounts);
api.use('/appointments', appointments);
api.use((req, res) => res.status(404).json({ message: 'Not found.' }));
api.use(handleErrors);
app.use('/api', api);

// After "npm run build", this server also gives out the website itself.
const website = fileURLToPath(new URL('../../client/dist/', import.meta.url));
if (existsSync(website)) {
  app.use(express.static(website));
  app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: website }));
}
