import { useEffect, useRef, useState } from 'react';
import { Button } from './basics.jsx';

// Asks the user to confirm something. onConfirm may be async.
export function ConfirmDialog({ title, children, action, danger = true, onConfirm, onClose }) {
  const dialog = useRef();
  const [busy, setBusy] = useState(false);

  useEffect(() => { dialog.current.showModal(); }, []);

  const confirm = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog ref={dialog} onClose={onClose} aria-label={title} className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-lg p-0 text-ink shadow-xl backdrop:bg-ink/50">
      <form onSubmit={confirm} className="p-6">
        <h2 className="text-lg font-bold">{title}</h2>
        <div className="mt-2 text-soft">{children}</div>
        <div className="mt-6 flex justify-end gap-3">
          <Button onClick={() => dialog.current.close()}>Go back</Button>
          <Button type="submit" look={danger ? 'danger' : 'main'} disabled={busy}>{action}</Button>
        </div>
      </form>
    </dialog>
  );
}
