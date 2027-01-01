import { useState } from 'react';
import { Button, FormError, Loading, ObjectIcon, Problem } from '../components/basics.jsx';
import { Field } from '../components/Field.jsx';
import { useMessage } from '../components/Messages.jsx';
import { api } from '../lib/api.js';
import { allFields, canChange, recordName } from '../lib/objects.js';
import { goTo } from '../lib/router.jsx';
import { useSession } from '../lib/session.jsx';
import { useLoad } from '../lib/useLoad.js';

// Create or edit an account, doctor or user.
export function FormPage({ object, id }) {
  const { isAdmin } = useSession();
  const { data, error, reload } = useLoad(id ? `/${object.key}/${id}` : null);
  if (!canChange(object, isAdmin)) return <Problem error={{ message: `Only a system admin can change ${object.many.toLowerCase()}.`, status: 404 }} />;
  if (error) return <Problem error={error} onRetry={reload} />;
  if (id && !data) return <Loading />;
  return <RecordForm object={object} record={data} />;
}

// A new user needs a password. When editing, it can stay empty.
const passwordField = (field, record) => ({
  ...field,
  required: !record,
  help: record ? 'Leave empty to keep the current password.' : 'At least 10 characters. Give it to the user yourself.',
});

function RecordForm({ object, record }) {
  const say = useMessage();
  const { refresh, user } = useSession();
  const editable = allFields(object).filter((field) => !field.readOnly);
  const [values, setValues] = useState(() =>
    Object.fromEntries(editable.map((field) => [field.name, record ? record[field.name] : field.start ?? null])));
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      const saved = record
        ? await api.patch(`/${object.key}/${record.id}`, values)
        : await api.post(`/${object.key}`, values);
      say(`${object.one} saved.`);
      if (object.key === 'users' && saved.id === user.id) await refresh();
      goTo(`/${object.key}/${saved.id}`);
    } catch (error) {
      setProblem(error);
      setBusy(false);
      window.scrollTo(0, 0);
    }
  };

  return (
    <form onSubmit={save} noValidate className="mx-auto max-w-4xl">
      <div className="flex items-center gap-4">
        <ObjectIcon object={object} />
        <h1 className="text-2xl font-bold">{record ? `Edit ${recordName(object, record)}` : `New ${object.one.toLowerCase()}`}</h1>
      </div>
      <div className="mt-5"><FormError>{problem?.message}</FormError></div>
      <div className="card mt-5 divide-y divide-line">
        {object.sections.map((section) => (
          <fieldset key={section.title} className="p-5">
            <legend className="float-left mb-4 w-full text-lg font-bold">{section.title}</legend>
            <div className="clear-both grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {section.fields.filter((field) => !field.readOnly).map((field) => (
                <Field
                  key={field.name}
                  field={field.type === 'password' ? passwordField(field, record) : field}
                  value={values[field.name]}
                  error={problem?.fields?.[field.name]}
                  onChange={(value) => setValues((old) => ({ ...old, [field.name]: value }))}
                />
              ))}
            </div>
          </fieldset>
        ))}
        <div className="flex justify-end gap-3 p-5">
          <Button onClick={() => goTo(record ? `/${object.key}/${record.id}` : `/${object.key}`)}>Cancel</Button>
          <Button type="submit" look="main" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
        </div>
      </div>
    </form>
  );
}
