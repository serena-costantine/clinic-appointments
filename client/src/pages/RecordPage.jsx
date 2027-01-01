import { useState } from 'react';
import { AppointmentActions } from '../components/AppointmentActions.jsx';
import { Button, ButtonLink, Loading, ObjectIcon, Problem } from '../components/basics.jsx';
import { ConfirmDialog } from '../components/Dialog.jsx';
import { EmailList } from '../components/EmailList.jsx';
import { History } from '../components/History.jsx';
import { useMessage } from '../components/Messages.jsx';
import { RelatedAppointments } from '../components/RelatedAppointments.jsx';
import { Value } from '../components/Value.jsx';
import { api } from '../lib/api.js';
import { showDateTime } from '../lib/format.js';
import { allFields, canChange, recordName } from '../lib/objects.js';
import { goTo, Link } from '../lib/router.jsx';
import { useSession } from '../lib/session.jsx';
import { useLoad } from '../lib/useLoad.js';

export function RecordPage({ object, id }) {
  const { isAdmin, user } = useSession();
  const say = useMessage();
  const [deleting, setDeleting] = useState(false);
  const { data: record, error, reload } = useLoad(`/${object.key}/${id}`);
  const [version, setVersion] = useState(0);

  if (error) return <Problem error={error} onRetry={reload} />;
  if (!record) return <Loading />;

  const mayChange = canChange(object, isAdmin);
  const fields = Object.fromEntries(allFields(object).map((field) => [field.name, field]));
  const active = record.is_active ?? record.status !== 'Inactive';
  const refresh = () => { reload(); setVersion((number) => number + 1); };

  const remove = async () => {
    try {
      const result = await api.delete(`/${object.key}/${id}`);
      if (result.deactivated) {
        say(result.message);
        refresh();
      } else {
        say(`${object.one} deleted.`);
        goTo(`/${object.key}`);
      }
    } catch (problem) {
      say(problem.message, { bad: true });
    }
    setDeleting(false);
  };

  return (
    <>
      <nav aria-label="Path"><Link to={`/${object.key}`} className="text-brand hover:underline">← {object.many}</Link></nav>
      <header className="card mt-3">
        <div className="flex flex-wrap items-center gap-4 p-5">
          <ObjectIcon object={object} />
          <div className="mr-auto min-w-0">
            <p className="text-soft">{object.one}{record.name && record[object.number] ? ` · ${record[object.number]}` : ''}</p>
            <h1 className="text-2xl font-bold break-words">{recordName(object, record)}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {object.key === 'appointments' && <AppointmentActions appointment={record} onChange={refresh} />}
            {object.key === 'accounts' && active && <ButtonLink look="main" to={`/appointments/new?account_id=${id}`}>New appointment</ButtonLink>}
            {object.key === 'doctors' && active && <ButtonLink look="main" to={`/appointments/new?doctor_id=${id}`}>New appointment</ButtonLink>}
            {mayChange && <ButtonLink to={`/${object.key}/${id}/edit`}>Edit</ButtonLink>}
            {mayChange && !(object.key === 'users' && record.id === user.id) && <Button onClick={() => setDeleting(true)}>Delete</Button>}
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-3 border-t border-line bg-[#f7f8fb] px-5 py-3">
          {object.highlights.map((name) => (
            <div key={name}>
              <dt className="text-sm text-soft">{name === 'is_active' ? 'Status' : fields[name].label}</dt>
              <dd className="font-medium"><Value field={fields[name]} record={record} /></dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <div className="space-y-5">
          <div className="card divide-y divide-line">
            {object.sections.map((section) => (
              <section key={section.title} className="p-5">
                <h2 className="text-lg font-bold">{section.title}</h2>
                <dl className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2">
                  {section.fields.filter((field) => !field.formOnly).filter((field) => !field.hideEmpty || record[field.name]).map((field) => (
                    <div key={field.name} className={field.wide ? 'sm:col-span-2' : ''}>
                      <dt className="text-sm text-soft">{field.label}</dt>
                      <dd><Value field={field} record={record} /></dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
            <p className="p-5 text-sm text-soft">
              Created {showDateTime(record.created_at)}{record.created_by_name && ` by ${record.created_by_name}`}.
              {' '}Last changed {showDateTime(record.updated_at)}{record.updated_by_name && ` by ${record.updated_by_name}`}.
            </p>
          </div>
        </div>
        <div className="space-y-5">
          {object.key === 'accounts' && <RelatedAppointments filter="account_id" id={id} />}
          {object.key === 'doctors' && <RelatedAppointments filter="doctor_id" id={id} />}
          {object.key === 'appointments' && <EmailList id={id} version={version} />}
          {(object.key !== 'users' || isAdmin) && <History object={object} id={id} version={version} />}
        </div>
      </div>

      {deleting && (
        <ConfirmDialog title={`Delete ${recordName(object, record)}?`} action="Delete" onConfirm={remove} onClose={() => setDeleting(false)}>
          {object.key === 'appointments'
            ? 'This can’t be undone. If the appointment is still to come, the client and the doctor get a cancellation email. To keep a record of it, cancel it instead.'
            : `This can’t be undone. ${object.key === 'users' ? 'A user who has worked on records' : `${object.one}s with appointments`} will be made inactive instead of deleted.`}
        </ConfirmDialog>
      )}
    </>
  );
}
