import { useEffect, useState } from 'react';
import { objects } from '../lib/objects.js';
import { useLoad } from '../lib/useLoad.js';
import { ObjectIcon } from './basics.jsx';

const onlyActive = { accounts: 'status=Active', doctors: 'is_active=true', users: 'is_active=true' };
const detail = { accounts: 'phone', doctors: 'specialty', users: 'role' };

// A search box that finds a record of another object, like a Salesforce lookup.
export function Lookup({ id, object: key, value, onChange, invalid, describedBy }) {
  const object = objects[key];
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text), 200);
    return () => clearTimeout(timer);
  }, [text]);

  const chosen = useLoad(value ? `/${key}/${value}` : null).data;
  const results = useLoad(open ? `/${key}?${onlyActive[key]}&pageSize=8&search=${encodeURIComponent(search)}` : null);
  const rows = results.data?.rows ?? [];

  const choose = (record) => {
    onChange(record.id);
    setText('');
    setOpen(false);
  };

  const keyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (rows.length) setActive((active + step + rows.length) % rows.length);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      if (rows[active]) choose(rows[active]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  if (value) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-[#aab3c3] bg-white py-1.5 pr-1.5 pl-2" aria-invalid={invalid}>
        <ObjectIcon object={object} small />
        <span className="min-w-0 flex-1 truncate">
          {chosen ? chosen.name : '…'}
          {chosen?.[detail[key]] && <span className="text-soft"> · {chosen[detail[key]]}</span>}
        </span>
        <button id={id} type="button" className="rounded px-2 py-0.5 font-semibold text-brand hover:bg-brand-light" onClick={() => onChange(null)} aria-label={`Change ${object.one.toLowerCase()}`}>
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="relative" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <input
        id={id}
        className="input"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && rows[active] ? `${id}-${rows[active].id}` : undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        autoComplete="off"
        placeholder={`Search ${object.many.toLowerCase()}`}
        value={text}
        onChange={(event) => { setText(event.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={keyDown}
      />
      {open && (
        <ul id={`${id}-list`} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border border-line bg-white py-1 shadow-lg">
          {rows.map((record, index) => (
            <li
              key={record.id}
              id={`${id}-${record.id}`}
              role="option"
              aria-selected={index === active}
              className={`flex cursor-pointer items-center gap-2 px-3 py-2 ${index === active ? 'bg-brand-light' : ''}`}
              onMouseEnter={() => setActive(index)}
              onMouseDown={(event) => { event.preventDefault(); choose(record); }}
            >
              <ObjectIcon object={object} small />
              <span className="truncate">{record.name}<span className="text-soft"> · {record[detail[key]]}</span></span>
            </li>
          ))}
          {!rows.length && (
            <li className="px-3 py-2 text-soft">
              {results.loading ? 'Searching…' : results.error?.message ?? `No active ${object.many.toLowerCase()} found.`}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
