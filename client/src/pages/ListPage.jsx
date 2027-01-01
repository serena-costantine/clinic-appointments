import { useEffect, useState } from 'react';
import { Button, ButtonLink, Loading, ObjectIcon, Problem } from '../components/basics.jsx';
import { Value } from '../components/Value.jsx';
import { canChange } from '../lib/objects.js';
import { goTo, Link, useUrl } from '../lib/router.jsx';
import { useSession } from '../lib/session.jsx';
import { useLoad } from '../lib/useLoad.js';

const defaultSort = { appointments: 'starts_at:desc' };

export function ListPage({ object }) {
  const { isAdmin } = useSession();
  const { params } = useUrl();
  const query = params.toString();
  const { data, error, loading, reload } = useLoad(`/${object.key}${query ? `?${query}` : ''}`);
  const [search, setSearch] = useState(params.get('search') ?? '');

  // Search, filters, sorting and page live in the address, so they survive a refresh or the back button.
  const change = (changes) => {
    const next = new URLSearchParams(window.location.search);
    if (!('page' in changes)) next.delete('page');
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    const text = next.toString();
    goTo(`/${object.key}${text ? `?${text}` : ''}`, { replace: true });
  };

  useEffect(() => {
    if (search === (new URLSearchParams(window.location.search).get('search') ?? '')) return undefined;
    const timer = setTimeout(() => change({ search }), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const [sortName, sortDirection] = (params.get('sort') ?? defaultSort[object.key] ?? 'name:asc').split(':');
  const filtered = [...params.keys()].some((name) => !['sort', 'page'].includes(name));
  const pages = data ? Math.max(Math.ceil(data.total / data.pageSize), 1) : 1;

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <ObjectIcon object={object} />
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">{object.many}</h1>
          <p className="text-soft">{data ? `${data.total} ${data.total === 1 ? 'record' : 'records'}` : '…'}</p>
        </div>
        {canChange(object, isAdmin) && <ButtonLink look="main" to={`/${object.key}/new`}>New {object.one.toLowerCase()}</ButtonLink>}
      </div>

      <div className="card mt-5">
        <div className="flex flex-wrap items-end gap-3 border-b border-line p-4">
          <label className="min-w-56 flex-1 text-sm font-semibold">
            Search
            <input className="input mt-1 text-[15px] font-normal" type="search" placeholder={object.searchHint} value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          {object.filters.map((filter) => (
            <label key={filter.name} className="text-sm font-semibold">
              {filter.label}
              {filter.type === 'date' ? (
                <input type="date" className="input mt-1 text-[15px] font-normal" value={params.get(filter.name) ?? ''} onChange={(event) => change({ [filter.name]: event.target.value })} />
              ) : (
                <select className="input mt-1 min-w-36 text-[15px] font-normal" value={params.get(filter.name) ?? ''} onChange={(event) => change({ [filter.name]: event.target.value })}>
                  <option value="">All</option>
                  {filter.options.map((option) => {
                    const [value, label] = Array.isArray(option) ? option : [option, option];
                    return <option key={value} value={value}>{label}</option>;
                  })}
                </select>
              )}
            </label>
          ))}
          {filtered && <Button look="quiet" onClick={() => { setSearch(''); goTo(`/${object.key}`, { replace: true }); }}>Clear</Button>}
        </div>

        {error && <Problem error={error} onRetry={reload} />}
        {!data && !error && <Loading />}
        {data && (
          <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="w-full text-left">
              <thead className="border-b border-line bg-[#f7f8fb] text-sm">
                <tr>
                  {object.columns.map((column) => {
                    const sorted = column.sort && column.sort === sortName;
                    const nextDirection = sorted && sortDirection !== 'desc' ? 'desc' : 'asc';
                    return (
                      <th key={column.name} scope="col" className="px-4 py-2.5 font-semibold whitespace-nowrap" aria-sort={sorted ? (sortDirection === 'desc' ? 'descending' : 'ascending') : undefined}>
                        {column.sort ? (
                          <button type="button" className="hover:text-brand" onClick={() => change({ sort: `${column.sort}:${nextDirection}` })}>
                            {column.label} <span aria-hidden="true" className={sorted ? '' : 'text-[#aab3c3]'}>{sorted ? (sortDirection === 'desc' ? '↓' : '↑') : '↕'}</span>
                          </button>
                        ) : column.label}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((record) => (
                  <tr key={record.id} className="border-b border-line last:border-0 hover:bg-[#f7f8fb]">
                    {object.columns.map((column) => (
                      <td key={column.name} className="px-4 py-3">
                        {column.link
                          ? <Link to={`/${object.key}/${record.id}`} className="font-semibold text-brand hover:underline">{record[column.name]}</Link>
                          : <Value field={column} record={record} />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.rows.length && (
              <p className="px-4 py-10 text-center text-soft">
                {filtered ? `No ${object.many.toLowerCase()} match. Try another search or clear the filters.` : `There are no ${object.many.toLowerCase()} yet.`}
              </p>
            )}
          </div>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-end gap-3 border-t border-line p-3">
            <span className="text-soft">Page {data.page} of {pages}</span>
            <Button disabled={data.page <= 1} onClick={() => change({ page: data.page - 1 })}>Previous</Button>
            <Button disabled={data.page >= pages} onClick={() => change({ page: data.page + 1 })}>Next</Button>
          </div>
        )}
      </div>
    </>
  );
}
