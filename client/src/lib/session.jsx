import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ADMIN } from '../../../shared/options.js';
import { api } from './api.js';

const SessionContext = createContext(null);
export const useSession = () => useContext(SessionContext);

export function SessionProvider({ children }) {
  const [session, setSession] = useState({ loading: true });

  const refresh = useCallback(async () => {
    try {
      const { user, clinic } = await api.get('/auth/me');
      setSession({ user, clinic, isAdmin: user.role === ADMIN });
      document.title = clinic.name;
    } catch (error) {
      setSession(error.status === 401 ? {} : { problem: error.message });
    }
  }, []);

  useEffect(() => {
    refresh();
    const loggedOut = () => setSession({});
    window.addEventListener('logged-out', loggedOut);
    return () => window.removeEventListener('logged-out', loggedOut);
  }, [refresh]);

  const logOut = async () => {
    await api.post('/auth/logout');
    setSession({});
  };

  // Until an SMTP account is set up, emails are only saved in a folder on the server.
  const emailNote = (text) =>
    (session.clinic?.sendsEmail ? text : 'The email was saved in server/sent-emails, because sending is not set up yet.');

  return <SessionContext value={{ ...session, emailNote, refresh, logOut }}>{children}</SessionContext>;
}
