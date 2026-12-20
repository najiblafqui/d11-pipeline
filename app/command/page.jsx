'use client';

import { useCallback, useEffect, useState } from 'react';
import Nav from '../../components/Nav';

const MODULES = [
  ['employees', 'Employees'],
  ['crm', 'CRM & Partners'],
  ['projects', 'Projects'],
  ['opportunities', 'Opportunities'],
  ['knowledge', 'Knowledge Base'],
  ['governance', 'Governance'],
  ['departments', 'Departments'],
  ['tasks', 'Tasks'],
];

export default function Command() {
  const [counts, setCounts] = useState([]);
  const [module, setModule] = useState('employees');
  const [records, setRecords] = useState(null);
  const [open, setOpen] = useState(null);
  const [err, setErr] = useState('');

  const loadCounts = useCallback(async () => {
    try {
      const res = await fetch('/api/cc', { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'failed');
      setCounts(d.counts || []);
    } catch (e) { setErr(e.message); }
  }, []);

  const loadModule = useCallback(async (m) => {
    setRecords(null);
    try {
      const res = await fetch('/api/cc?module=' + m, { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'failed');
      setRecords(d.records || []);
    } catch (e) { setErr(e.message); setRecords([]); }
  }, []);

  useEffect(() => { loadCounts(); }, [loadCounts]);
  useEffect(() => { loadModule(module); }, [module, loadModule]);

  const countOf = (m) => (counts.find((c) => c.module === m) || {}).n || 0;

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">
          <div className="mark">D11</div>
          <div>
            <h1>COMMAND CENTER</h1>
            <div className="sub">Our own build · migrated from the old platform · black and gold</div>
          </div>
        </div>
        <Nav />
      </header>

      <div className="tabs">
        {MODULES.map(([id, label]) => (
          <button key={id} className={'tab' + (module === id ? ' on' : '')} onClick={() => setModule(id)}>
            {label} <span className="muted">({countOf(id)})</span>
          </button>
        ))}
      </div>

      {err ? <div className="notice">Error: {err}</div> : null}

      <div className="stats">
        {MODULES.map(([id, label]) => (
          <div className="stat" key={id}>
            <div className="k">{label}</div>
            <div className="v">{countOf(id)}</div>
          </div>
        ))}
      </div>

      {records === null ? <p className="muted">Loading…</p> : null}
      {records && records.length === 0 ? <p className="muted">Nothing in this module yet.</p> : null}

      <div className="list">
        {(records || []).map((r) => (
          <div className="row" key={r.id}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="row-title">{r.title || r.external_id}</div>
              <div className="muted small">{r.subtitle}{r.status ? ' · ' + r.status : ''}</div>
              {open === r.id ? <pre className="draft">{JSON.stringify(r.data, null, 1)}</pre> : null}
            </div>
            <button className="btn small" onClick={() => setOpen(open === r.id ? null : r.id)}>
              {open === r.id ? 'Less' : 'Details'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
