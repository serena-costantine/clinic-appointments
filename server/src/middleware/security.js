import { ApiError } from '../lib/errors.js';

export function securityHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy':
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  next();
}

// Other websites can't add this header, so they can't make changes using someone's login.
export function onlyFromOurSite(req, res, next) {
  if (!['GET', 'HEAD'].includes(req.method) && req.get('X-Requested-With') !== 'clinic') {
    throw new ApiError(403, 'Request blocked.');
  }
  next();
}

// Allows a number of tries per time window. Kept in memory, which is enough for one server.
export function limitTries({ max, minutes, key }) {
  const tries = new Map();
  const windowMs = minutes * 60 * 1000;
  setInterval(() => {
    for (const [name, entry] of tries) if (entry.until < Date.now()) tries.delete(name);
  }, windowMs).unref();

  return (req, res, next) => {
    const name = key(req);
    let entry = tries.get(name);
    if (!entry || entry.until < Date.now()) entry = { count: 0, until: Date.now() + windowMs };
    entry.count += 1;
    tries.set(name, entry);
    if (entry.count > max) throw new ApiError(429, `Too many tries. Please wait ${minutes} minutes.`);
    req.clearTries = () => tries.delete(name);
    next();
  };
}
