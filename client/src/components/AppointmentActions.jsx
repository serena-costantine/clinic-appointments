import { useState } from 'react';
import { api } from '../lib/api.js';
import { Button } from './basics.jsx';
import { ConfirmDialog } from './Dialog.jsx';
import { useMessage } from './Messages.jsx';

// Quick buttons to move an appointment to its next status.
export function AppointmentActions({ appointment, onChange }) {
  const say = useMessage();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const { status } = appointment;
  if (!['Scheduled', 'Confirmed'].includes(status)) return null;

  const setStatus = async (next, more) => {
    try {
      await api.patch(`/appointments/${appointment.id}`, { status: next, ...more });
      say(`Appointment marked as ${next.toLowerCase()}.`);
      onChange();
    } catch (error) {
      say(error.message, { bad: true });
    }
    setCancelling(false);
  };

  return (
    <>
      {status === 'Scheduled' && <Button look="main" onClick={() => setStatus('Confirmed')}>Confirm</Button>}
      {status === 'Confirmed' && <Button look="main" onClick={() => setStatus('Completed')}>Complete</Button>}
      {status === 'Confirmed' && <Button onClick={() => setStatus('No-show')}>No-show</Button>}
      <Button onClick={() => setCancelling(true)}>Cancel appointment</Button>
      {cancelling && (
        <ConfirmDialog title="Cancel this appointment?" action="Cancel appointment" onConfirm={() => setStatus('Cancelled', { cancellation_reason: reason })} onClose={() => setCancelling(false)}>
          <p>The time becomes free again. If it is still to come, the client and the doctor get an email.</p>
          <label className="mt-4 block font-semibold text-ink">
            Reason (optional, not in the email)
            <input className="input mt-1 font-normal" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
          </label>
        </ConfirmDialog>
      )}
    </>
  );
}
