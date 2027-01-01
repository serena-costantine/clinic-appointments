import { useSyncExternalStore } from 'react';

const listen = (callback) => {
  window.addEventListener('popstate', callback);
  return () => window.removeEventListener('popstate', callback);
};

export function goTo(url, { replace = false } = {}) {
  window.history[replace ? 'replaceState' : 'pushState'](null, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
  if (!replace) window.scrollTo(0, 0);
}

export function useUrl() {
  const url = useSyncExternalStore(listen, () => window.location.pathname + window.location.search);
  const [path, search = ''] = url.split('?');
  return { path, params: new URLSearchParams(search) };
}

export function Link({ to, ...rest }) {
  const click = (event) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    goTo(to);
  };
  return <a href={to} onClick={click} {...rest} />;
}
