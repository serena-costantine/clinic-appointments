import { ApiError } from './errors.js';

const isRealDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

// Each check returns [clean value, error message].
const checks = {
  text(value, { max = 200 }) {
    if (typeof value !== 'string') return [null, 'Must be text.'];
    const clean = value.trim();
    return clean.length > max ? [null, `Use at most ${max} characters.`] : [clean];
  },
  email(value) {
    const clean = String(value).trim().toLowerCase();
    const ok = clean.length <= 254 && /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(clean);
    return ok ? [clean] : [null, 'Enter a valid email address.'];
  },
  phone(value) {
    const clean = String(value).trim();
    const digits = clean.replace(/\D/g, '').length;
    const ok = /^\+?[\d\s()./-]+$/.test(clean) && digits >= 6 && digits <= 15;
    return ok ? [clean] : [null, 'Enter a valid phone number.'];
  },
  date(value, { past }) {
    if (!isRealDate(String(value))) return [null, 'Enter a valid date.'];
    if (past && value > new Date().toISOString().slice(0, 10)) return [null, "Can't be in the future."];
    if (value < '1900-01-01') return [null, 'Enter a valid date.'];
    return [value];
  },
  time(value) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value)) ? [value] : [null, 'Enter a valid time.'];
  },
  number(value, { min = 0, max = 1000000, whole }) {
    const number = Number(value);
    if (!Number.isFinite(number) || (whole && !Number.isInteger(number))) {
      return [null, whole ? 'Enter a whole number.' : 'Enter a number.'];
    }
    return number < min || number > max ? [null, `Must be between ${min} and ${max}.`] : [number];
  },
  password(value) {
    // Spaces count in a password, so it is not trimmed.
    const ok = typeof value === 'string' && value.length >= 10 && value.length <= 200;
    return ok ? [value] : [null, 'Use between 10 and 200 characters.'];
  },
  yesno(value) {
    return typeof value === 'boolean' ? [value] : [null, 'Must be yes or no.'];
  },
  choice(value, { options }) {
    return options.includes(value) ? [value] : [null, 'Choose one of the options.'];
  },
  id(value) {
    const number = Number(value);
    return Number.isInteger(number) && number > 0 && number < 2 ** 31 ? [number] : [null, 'Choose a record.'];
  },
};

// Keeps only the known fields. With partial, fields that were not sent are left alone.
export function validate(body, fields, { partial = false } = {}) {
  const values = {};
  const errors = {};
  for (const [name, rule] of Object.entries(fields)) {
    const raw = body?.[name];
    if (raw === undefined && partial) continue;
    const empty = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
    if (empty) {
      if (raw === undefined && rule.default !== undefined) values[name] = rule.default;
      else if (rule.required) errors[name] = 'This field is required.';
      else values[name] = null;
      continue;
    }
    const [clean, error] = checks[rule.type](raw, rule);
    if (error) errors[name] = error;
    else values[name] = clean;
  }
  if (Object.keys(errors).length) throw new ApiError(400, 'Please fix the highlighted fields.', errors);
  return values;
}

export function readId(value) {
  const [id] = checks.id(value);
  if (!id) throw new ApiError(404, 'Record not found.');
  return id;
}
