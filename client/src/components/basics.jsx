import { Link } from '../lib/router.jsx';

const looks = {
  main: 'bg-brand text-white hover:bg-brand-dark',
  plain: 'border border-[#aab3c3] bg-white text-brand hover:bg-brand-light',
  danger: 'bg-danger text-white hover:bg-[#8f1d17]',
  quiet: 'text-brand hover:bg-brand-light',
};
const shape = 'inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 font-semibold whitespace-nowrap transition-colors disabled:opacity-55';

export const Button = ({ look = 'plain', className = '', type = 'button', ...rest }) => (
  <button type={type} className={`${shape} ${looks[look]} ${className}`} {...rest} />
);
export const ButtonLink = ({ look = 'plain', className = '', ...rest }) => (
  <Link className={`${shape} ${looks[look]} ${className}`} {...rest} />
);

const badgeColors = {
  Scheduled: 'bg-[#e3e9fc] text-[#24409f]',
  Confirmed: 'bg-[#d9f1e4] text-[#14603c]',
  Completed: 'bg-[#e4e8ee] text-[#404b5e]',
  Cancelled: 'bg-[#fbe3e1] text-[#94221b]',
  'No-show': 'bg-[#fdeccb] text-[#7a4b05]',
  Active: 'bg-[#d9f1e4] text-[#14603c]',
  Inactive: 'bg-[#e4e8ee] text-[#404b5e]',
  Sent: 'bg-[#d9f1e4] text-[#14603c]',
  Saved: 'bg-[#e4e8ee] text-[#404b5e]',
  Waiting: 'bg-[#fdeccb] text-[#7a4b05]',
  Sending: 'bg-[#fdeccb] text-[#7a4b05]',
  Failed: 'bg-[#fbe3e1] text-[#94221b]',
};
export const Badge = ({ children }) => (
  <span className={`inline-block rounded px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap ${badgeColors[children] ?? 'bg-page'}`}>
    {children}
  </span>
);

const paths = {
  account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7.5 8c0-3.6 3.4-6 7.500-6s7.500 2.400 7.500 6',
  doctor: 'M6 3v5a4.500 4.500 0 0 0 9 0V3M10.500 12.500V15a5 5 0 0 0 9.500 1.500M20 12.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  appointment: 'M4 6h16v14H4zM4 10.500h16M8.500 3v4M15.500 3v4M8.500 15l2.300 2.300 4.700-4.600',
  user: 'M3.500 5.500h17v13h-17zM8.500 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-3 4c0-1.500 1.300-2.500 3-2.500s3 1 3 2.500M14 9.500h4M14 13h4',
};
export const ObjectIcon = ({ object, small }) => (
  <span className={`${object.color} inline-flex shrink-0 items-center justify-center rounded-md text-white ${small ? 'size-6' : 'size-11'}`}>
    <svg viewBox="0 0 24 24" className={small ? 'size-4' : 'size-7'} fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[object.icon]} />
    </svg>
  </span>
);

export const Loading = () => <p role="status" className="p-6 text-soft">Loading…</p>;

export const Problem = ({ error, onRetry }) => (
  <div role="alert" className="card m-4 p-6">
    <p className="font-semibold">{error.message}</p>
    {onRetry && error.status !== 404 && <Button className="mt-3" onClick={onRetry}>Try again</Button>}
  </div>
);

export const FormError = ({ children }) =>
  children ? <p role="alert" className="rounded-md bg-[#fbe3e1] px-4 py-3 font-medium text-[#7d1b15]">{children}</p> : null;
