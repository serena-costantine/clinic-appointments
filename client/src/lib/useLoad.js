import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

// Loads data from the server. Pass null to load nothing.
// Old data stays on screen while new data for the same page is loading.
export function useLoad(path) {
  const [state, setState] = useState({ path: null, data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return undefined;
    let current = true;
    api.get(path).then(
      (data) => current && setState({ path, data, error: null }),
      (error) => current && setState({ path, data: null, error }),
    );
    return () => { current = false; };
  }, [path, version]);

  const reload = useCallback(() => setVersion((number) => number + 1), []);
  const loading = Boolean(path) && state.path !== path;
  return { data: path ? state.data : null, error: loading ? null : state.error, loading, reload };
}
