import { useState } from 'react';
import { Button, FormError } from '../components/basics.jsx';
import { api } from '../lib/api.js';
import { goTo, Link } from '../lib/router.jsx';
import { useSession } from '../lib/session.jsx';

function Page({ title, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-8">
        <img src="/icon.svg" alt="" className="size-11" />
        <h1 className="mt-5 text-2xl font-bold">{title}</h1>
        {children}
      </div>
    </main>
  );
}

const TextInput = ({ label, ...rest }) => (
  <label className="block font-semibold">
    {label}
    <input className="input mt-1 font-normal" required {...rest} />
  </label>
);

// Sends a small form and keeps track of errors.
function useForm(send) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await send(Object.fromEntries(new FormData(event.target)));
    } catch (problem) {
      setError(Object.values(problem.fields ?? {})[0] ?? problem.message);
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, submit };
}

export function Login() {
  const { refresh, problem } = useSession();
  const { error, busy, submit } = useForm(async (values) => {
    await api.post('/auth/login', values);
    await refresh();
  });
  return (
    <Page title="Log in to the clinic">
      <form onSubmit={submit} className="mt-6 space-y-4">
        <FormError>{error || problem}</FormError>
        <TextInput label="Email" name="email" type="email" autoComplete="username" autoFocus />
        <TextInput label="Password" name="password" type="password" autoComplete="current-password" />
        <Button type="submit" look="main" className="w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</Button>
        <p className="text-center"><Link to="/forgot-password" className="text-brand hover:underline">Forgot your password?</Link></p>
      </form>
    </Page>
  );
}

export function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const { error, busy, submit } = useForm(async (values) => {
    await api.post('/auth/forgot-password', values);
    setSent(true);
  });
  return (
    <Page title="Reset your password">
      {sent ? (
        <p className="mt-4">If this email has an account, a link is on its way. It works for 1 hour.</p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <FormError>{error}</FormError>
          <TextInput label="Email" name="email" type="email" autoComplete="username" autoFocus />
          <Button type="submit" look="main" className="w-full" disabled={busy}>Send me a link</Button>
        </form>
      )}
      <p className="mt-5 text-center"><Link to="/" className="text-brand hover:underline">Back to log in</Link></p>
    </Page>
  );
}

export function SetPassword() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [done, setDone] = useState(false);
  const { error, busy, submit } = useForm(async ({ password, again }) => {
    if (password !== again) throw new Error("The passwords don't match.");
    await api.post('/auth/set-password', { token, password });
    setDone(true);
  });
  return (
    <Page title="Choose a password">
      {done ? (
        <>
          <p className="mt-4">Your password is saved. You can log in now.</p>
          <Button look="main" className="mt-5 w-full" onClick={() => goTo('/')}>Log in</Button>
        </>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <FormError>{error}</FormError>
          <TextInput label="New password (at least 10 characters)" name="password" type="password" minLength={10} autoComplete="new-password" autoFocus />
          <TextInput label="Type it again" name="again" type="password" autoComplete="new-password" />
          <Button type="submit" look="main" className="w-full" disabled={busy}>Save password</Button>
        </form>
      )}
    </Page>
  );
}
