import { useId, useState } from 'react';
import { Lookup } from './Lookup.jsx';

const inputTypes = { email: 'email', phone: 'tel', date: 'date', number: 'number' };

// One form field: label, input, help text and error message.
export function Field({ field, value, error, onChange }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const note = error || field.help;
  const noteId = note ? `${id}-note` : undefined;
  const common = {
    id,
    className: 'input',
    'aria-invalid': Boolean(error),
    'aria-describedby': noteId,
    value: value ?? '',
    onChange: (event) => onChange(event.target.value),
  };

  let input;
  if (field.type === 'lookup') {
    input = <Lookup id={id} object={field.object} value={value} onChange={onChange} invalid={Boolean(error)} describedBy={noteId} />;
  } else if (field.type === 'choice') {
    input = (
      <select {...common}>
        {(!field.required || !value) && <option value="">{field.required ? 'Choose…' : 'Not set'}</option>}
        {field.options.map((option) => <option key={option}>{option}</option>)}
      </select>
    );
  } else if (field.type === 'active') {
    input = (
      <select {...common} value={String(value)} onChange={(event) => onChange(event.target.value === 'true')}>
        <option value="true">Active</option>
        <option value="false">Inactive</option>
      </select>
    );
  } else if (field.type === 'password') {
    input = (
      <div className="flex gap-2">
        <input {...common} type={shown ? 'text' : 'password'} autoComplete="new-password" />
        <button type="button" className="rounded-md border border-[#aab3c3] px-3 font-semibold text-brand hover:bg-brand-light" aria-pressed={shown} onClick={() => setShown(!shown)}>
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
    );
  } else if (field.type === 'long') {
    input = <textarea {...common} rows={field.wide ? 4 : 2} />;
  } else {
    input = <input {...common} type={inputTypes[field.type] ?? 'text'} step={field.step} min={field.type === 'number' ? 0 : undefined} />;
  }

  return (
    <div className={field.wide ? 'sm:col-span-2' : ''}>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {field.label}
        {field.required && <span className="text-danger" title="Required"> *</span>}
      </label>
      {input}
      {note && <p id={noteId} className={`mt-1 text-sm ${error ? 'font-medium text-danger' : 'text-soft'}`}>{note}</p>}
    </div>
  );
}
