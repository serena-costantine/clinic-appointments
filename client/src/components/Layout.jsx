import { objects } from '../lib/objects.js';
import { Link, useUrl } from '../lib/router.jsx';
import { useSession } from '../lib/session.jsx';

const tabs = [
  { to: '/', label: 'Home' },
  { to: '/calendar', label: 'Calendar' },
  ...['appointments', 'accounts', 'doctors', 'users'].map((key) => ({ to: `/${key}`, label: objects[key].many })),
];

export function Layout({ children }) {
  const { user, clinic, logOut } = useSession();
  const { path } = useUrl();
  const isOpen = (to) => (to === '/' ? path === '/' : path.startsWith(to));

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-[84rem] flex-wrap items-center gap-x-6 px-4 pt-3 lg:pt-0">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold">
            <img src="/icon.svg" alt="" className="size-8" />
            {clinic.name}
          </Link>
          <nav aria-label="Main" className="order-last -mx-4 flex w-[calc(100%+2rem)] overflow-x-auto px-2 lg:order-none lg:mx-0 lg:w-auto lg:flex-1 lg:px-0">
            {tabs.map((tab) => (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={isOpen(tab.to) ? 'page' : undefined}
                className={`border-b-[3px] px-3 py-4 font-medium whitespace-nowrap transition-colors ${isOpen(tab.to) ? 'border-[#ff8a5c] text-white' : 'border-transparent text-white/75 hover:text-white'}`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4">
            <Link to={`/users/${user.id}`} className="text-right leading-tight hover:underline">
              <span className="block font-medium">{user.first_name} {user.last_name}</span>
              <span className="block text-[13px] text-white/70">{user.role}</span>
            </Link>
            <button type="button" onClick={logOut} className="rounded-md border border-white/35 px-3 py-1.5 font-medium hover:bg-white/10">Log out</button>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-[84rem] px-4 py-6">{children}</main>
    </div>
  );
}
