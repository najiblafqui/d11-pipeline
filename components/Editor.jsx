'use client';

import { useEffect, useState } from 'react';
import { MODULES } from '../lib/schema';

// One form for every record type, built from the same schema the API validates against.
// Written for a phone: full-width sheet, 16px fields, one clear action at the bottom.
export default function Editor({ module, record, onClose, onSaved }) {
  const def = MODULES[module];
  const editing = !!record;
  const [v, setV] = useState({});
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const start = {};
    for (const f of def.fields) {
      const raw = record ? (f.in === 'data' ? (record.data || {})[f.k] : record[f.k]) : '';
      start[f.k] = raw == null ? '' : String(raw);
    }
    setV(start);
    setErrs({});
    setMsg('');
  }, [module, record, def]);

  const set = (k, val) => { setV((p) => ({ ...p, [k]: val })); setErrs((p) => { const n = { ...p }; delete n[k]; return n; }); };

  async function save() {
    setBusy(true); setMsg('');
    try {
      const body = editing ? { id: record.id, update: { ...v } } : { create: { module, ...v } };
      const res = await fetch('/api/cc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const d = await res.json();
      if (!res.ok) {
        if (d.fields) { setErrs(d.fields); setMsg('Nothing saved. Fix the fields marked.'); }
        else setMsg(d.error || 'Could not save.');
        return;
      }
      onSaved && onSaved(d.record);
      onClose();
    } catch (e) {
      setMsg(e.message);
    } finally { setBusy(false); }
  }

  return (
    <div className="sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-label={(editing ? 'Edit ' : 'Add ') + def.label}>
        <div className="sheet-head">
          <span>{editing ? 'EDIT' : 'ADD'} · {def.label.toUpperCase()}</span>
          <button className="btn small" onClick={onClose}>Close</button>
        </div>
        <div className="sheet-body">
          {def.fields.map((f) => (
            <label className="field" key={f.k}>
              <span>{f.label}{f.required ? ' *' : ''}</span>
              {f.type === 'select' ? (
                <select value={v[f.k] || ''} onChange={(e) => set(f.k, e.target.value)}>
                  <option value="">—</option>
                  {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea rows={4} value={v[f.k] || ''} maxLength={f.max} onChange={(e) => set(f.k, e.target.value)} />
              ) : (
                <input
                  type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : 'text'}
                  value={v[f.k] || ''} maxLength={f.max} inputMode={f.type === 'number' ? 'decimal' : undefined}
                  onChange={(e) => set(f.k, e.target.value)}
                />
              )}
              {errs[f.k] ? <em className="field-err">{errs[f.k]}</em> : null}
            </label>
          ))}
          {msg ? <div className="notice">{msg}</div> : null}
        </div>
        <div className="sheet-actions">
          <button className="btn gold" disabled={busy} onClick={save}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add record'}</button>
          {editing ? <span className="muted small">The previous version is kept in history.</span> : null}
        </div>
      </div>
    </div>
  );
}
