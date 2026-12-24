'use client';

import { useCallback, useEffect, useState } from 'react';

const EMPTY = { name: '', role_title: '', email: '', phone: '' };

// The people under one company. Two or three people can sit here; the company is the link.
export default function Contacts({ companyId }) {
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/contacts?company=' + companyId, { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Could not load people.');
      setRows(d.contacts || []);
    } catch (e) {
      setRows([]);
      setErr(e.message);
    }
  }, [companyId]);

  useEffect(() => { load(); }, [load]);

  async function save() {
    if (!form.name.trim()) { setErr('A name is required.'); return; }
    setBusy(true); setErr('');
    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...form, company_id: companyId }),
      });
      const d = await res.json();
      if (!res.ok) {
        throw new Error(d.error === 'validation'
          ? Object.values(d.fields || {}).join(' · ')
          : (d.error || 'Could not save this person.'));
      }
      setForm(EMPTY);
      setAdding(false);
      await load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="people">
      <div className="people-head">
        <span className="people-label">PEOPLE{rows ? ' · ' + rows.length : ''}</span>
        <button className="btn small" onClick={() => { setAdding((v) => !v); setErr(''); }}>
          {adding ? 'Cancel' : '+ Add person'}
        </button>
      </div>

      {rows === null ? <div className="muted small">Loading people…</div> : null}
      {rows && rows.length === 0 && !adding ? (
        <div className="muted small">Nobody recorded under this company yet.</div>
      ) : null}

      {rows && rows.map((c) => (
        <div className="person" key={c.id}>
          <div className="person-name">{c.name}</div>
          <div className="muted small">
            {[c.roleTitle, c.status, c.email, c.phone].filter(Boolean).join(' · ')
              || 'No role or contact details recorded'}
          </div>
        </div>
      ))}

      {adding ? (
        <div className="person-form">
          <input placeholder="Full name *" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input placeholder="Role or title" value={form.role_title}
            onChange={(e) => setForm({ ...form, role_title: e.target.value })} />
          <input placeholder="Email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input placeholder="Phone" value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          {err ? <div className="notice">{err}</div> : null}
          <button className="btn gold" disabled={busy} onClick={save}>
            {busy ? 'Saving…' : 'Save person'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
