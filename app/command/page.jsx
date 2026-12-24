'use client';

import { useCallback, useEffect, useState } from 'react';
import Nav from '../../components/Nav';
import Office from '../../components/Office';
import Brief from '../../components/Brief';
import Letters from '../../components/Letters';
import Addresses from '../../components/Addresses';
import Editor from '../../components/Editor';
import PartnerFiles from '../../components/PartnerFiles';
import Funds from '../../components/Funds';
import Contacts from '../../components/Contacts';

const MODULES = [
  ['employees', 'Employees'],
  ['crm', 'CRM & Partners'],
  ['contacts', 'People'],
  ['projects', 'Projects'],
  ['opportunities', 'Opportunities'],
  ['knowledge', 'Knowledge Base'],
  ['governance', 'Governance'],
  ['departments', 'Departments'],
  ['tasks', 'Tasks'],
];

const ENGINE_TABS = ['engine'];

export default function Command() {
  const [counts, setCounts] = useState(null);
  const [engine, setEngine] = useState(null);
  const [module, setModule] = useState('employees');
  const [view, setView] = useState('office');
  const [records, setRecords] = useState(null);
  const [open, setOpen] = useState(null);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(null); // {module, record|null}
  const [history, setHistory] = useState({});
  const [people, setPeople] = useState({});

  const loadCounts = useCallback(async () => {
    try {
      const res = await fetch('/api/cc', { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'failed');
      setCounts(d.counts || []);
    } catch (e) { setErr(e.message); }
    try {
      const res = await fetch('/api/contacts?counts=1', { cache: 'no-store' });
      const d = await res.json();
      const map = {};
      (d.counts || []).forEach((c) => { map[c.company_id] = c.n; });
      setPeople(map);
    } catch (e) { /* the People counts are a nicety; the module still loads */ }
  }, []);

  const loadModule = useCallback(async (m) => {
    setRecords(null);
    try {
      if (m === 'contacts') {
        const res = await fetch('/api/contacts', { cache: 'no-store' });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'failed');
        setRecords((d.contacts || []).map((c) => ({
          id: c.id,
          module: 'contacts',
          title: c.name,
          subtitle: [c.company, c.roleTitle].filter(Boolean).join(' · '),
          status: c.status || '',
          data: { email: c.email, phone: c.phone, company: c.company, notes: c.notes },
        })));
        return;
      }
      const res = await fetch('/api/cc?module=' + m, { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'failed');
      setRecords(d.records || []);
    } catch (e) { setErr(e.message); setRecords([]); }
  }, []);

  const loadEngine = useCallback(async () => {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      const d = await res.json();
      if (res.ok) setEngine(d);
    } catch (e) {}
  }, []);

  const loadHistory = useCallback(async (id) => {
    try {
      const res = await fetch('/api/cc?history=' + id, { cache: 'no-store' });
      const d = await res.json();
      setHistory((p) => ({ ...p, [id]: d.history || [] }));
    } catch (e) {}
  }, []);

  const setStatus = useCallback(async (id, status) => {
    await fetch('/api/cc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, status }) });
    loadModule(module);
  }, [module, loadModule]);

  useEffect(() => { loadCounts(); loadEngine(); }, [loadCounts, loadEngine]);
  useEffect(() => { loadModule(module); }, [module, loadModule]);

  const countOf = (m) => {
    if (m === 'contacts') {
      if (counts === null) return '—';
      return Object.values(people).reduce((s, n) => s + Number(n || 0), 0);
    }
    return counts === null ? '—' : ((counts.find((c) => c.module === m) || {}).n || 0);
  };
  const peopleOf = (id) => Number(people[id] || 0);

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">
          <div className="mark">D11</div>
          <div>
            <h1>COMMAND CENTER</h1>
            <div className="sub">What we found, what we chase, what we owe. The whole company in one room.</div>
          </div>
        </div>
        <Nav />
      </header>

      {view === 'office' ? (
        <Brief brief={(engine && engine.briefs && engine.briefs[0]) || null} cycle={engine && engine.lastCycle} />
      ) : null}

      {view === 'office' ? (
        <Office engine={engine} onOpen={(m) => { setModule(m); setView('records'); }} onRefresh={loadEngine} />
      ) : null}

      {view === 'office' ? <Letters letters={engine && engine.sentLetters} /> : null}
      {view === 'office' ? <Addresses leads={engine && engine.leads} /> : null}
      {view === 'office' ? <Funds /> : null}
      {view === 'office' ? <PartnerFiles /> : null}

      <div className="records-strip">
        <span className="rs-label">{view === 'office' ? 'Records' : 'Back to office'}</span>
        {view === 'office' ? null : (
          <button onClick={() => setView('office')} className="on">The office</button>
        )}
        {MODULES.map(([id, label]) => (
          <button
            key={id}
            className={view === 'records' && module === id ? 'on' : ''}
            onClick={() => { setView('records'); setModule(id); }}
          >
            {label} <span className="muted">({countOf(id)})</span>
          </button>
        ))}
        <button
          className={view === 'records' && module === 'engine' ? 'on' : ''}
          onClick={() => { setView('records'); setModule('engine'); loadEngine(); }}
        >
          Engine
        </button>
      </div>

      {err ? <div className="notice">Error: {err}</div> : null}

      {editing ? (
        <Editor
          module={editing.module}
          record={editing.record}
          onClose={() => setEditing(null)}
          onSaved={() => { loadModule(module); loadCounts(); }}
        />
      ) : null}

      {view === 'records' && module === 'engine' ? <Engine data={engine} /> : null}

      {view === 'records' && module !== 'engine' && module !== 'contacts' ? (
        <div className="add-row">
          <button className="btn gold" onClick={() => setEditing({ module, record: null })}>+ Add {(MODULES.find(([id]) => id === module) || [,'record'])[1]}</button>
        </div>
      ) : null}

      {view === 'records' && module !== 'engine' ? <div className="stats">
        {MODULES.map(([id, label]) => (
          <div className="stat" key={id}>
            <div className="k">{label}</div>
            <div className="v">{countOf(id)}</div>
          </div>
        ))}
      </div> : null}

      {view === 'records' && module !== 'engine' && records === null ? <p className="muted">Loading…</p> : null}
      {view === 'records' && module !== 'engine' && records && records.length === 0 ? <p className="muted">Nothing in this module yet.</p> : null}

      <div className="list">
        {view === 'records' && module !== 'engine' && (records || []).map((r) => (
          <div className="row" key={r.id}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="row-title">{r.title || r.external_id}</div>
              <div className="muted small">
                {(r.data && (r.data.code || '')) ? r.data.code + ' · ' : ''}
                <span className={r.status === 'active' ? 'gold-text' : 'muted'}>{r.status || 'unknown'}</span>
                {r.module === 'employees' ? ' · engine: ' + ((r.data && r.data.runtime_provider) || 'not connected') : (r.subtitle ? ' · ' + r.subtitle : '')}
              </div>
              {module === 'crm' ? (
                <div className="muted small">
                  {peopleOf(r.id)} {peopleOf(r.id) === 1 ? 'person' : 'people'} under this company
                </div>
              ) : null}
              {module === 'crm' && open === r.id ? <Contacts companyId={r.id} /> : null}
              {open === r.id && module !== 'crm' ? <pre className="draft">{JSON.stringify(r.data, null, 1)}</pre> : null}
              {open === r.id && (history[r.id] || []).length ? (
                <div className="hist">
                  {(history[r.id] || []).map((h) => (
                    <div className="hist-row" key={h.id}>
                      <span className="gold-text">{h.action}</span> · {new Date(h.at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      {h.changed && h.changed.length ? ' · changed: ' + h.changed.join(', ') : ''}
                      <span className="muted"> · by {h.by_who}</span>
                      {h.action === 'edited' ? (
                        <button className="btn small" style={{ marginLeft: 8 }} onClick={async () => {
                          await fetch('/api/cc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: r.id, restore: true }) });
                          loadModule(module); loadHistory(r.id);
                        }}>Undo</button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="finding-actions">
              {r.module === 'employees' ? (
                <button className="btn small" onClick={() => setStatus(r.id, r.status === 'active' ? 'standby' : 'active')}>
                  {r.status === 'active' ? 'Set standby' : 'Activate'}
                </button>
              ) : null}
              {module !== 'engine' && module !== 'contacts' ? (
                <button className="btn small" onClick={() => setEditing({ module: r.module || module, record: r })}>Edit</button>
              ) : null}
              <button className="btn small" onClick={() => { const n = open === r.id ? null : r.id; setOpen(n); if (n) loadHistory(r.id); }}>
                {open === r.id ? 'Less' : 'Details'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


function Engine({ data }) {
  if (!data) return <p className="muted">Loading engine…</p>;
  const { findings = [], leads = [], drafts = [], briefs = [] } = data;
  const today = new Date().toISOString().slice(0, 10);
  const late = leads.filter((l) => l.nextDate && l.nextDate < today).length;
  return (
    <section>
      <div className="stats">
        <div className="stat"><div className="k">New findings</div><div className="v gold">{findings.filter((f) => f.status === 'new').length}</div></div>
        <div className="stat"><div className="k">Leads</div><div className="v">{leads.length}</div></div>
        <div className="stat"><div className="k">Late</div><div className={'v ' + (late ? 'warn' : '')}>{late}</div></div>
        <div className="stat"><div className="k">Drafts waiting</div><div className="v">{drafts.length}</div></div>
      </div>

      <h3 className="h3">Leads with next action</h3>
      <div className="list">
        {leads.map((l) => (
          <div className="row" key={l.id}>
            <div>
              <div className="row-title">{l.company}</div>
              <div className="muted small">
                {l.stage} · {l.nextAction || 'no next action'} · {l.nextDate || 'no date'}
                {l.nextDate && l.nextDate < today ? <span className="bad-text"> · late</span> : null}
              </div>
            </div>
          </div>
        ))}
        {!leads.length ? <p className="muted">No leads yet.</p> : null}
      </div>

      <h3 className="h3">Latest findings</h3>
      <div className="list">
        {findings.slice(0, 8).map((f) => (
          <div className="row" key={f.id}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <a className="finding-title" href={f.sourceUrl} target="_blank" rel="noreferrer">{f.title}</a>
              <div className="muted small">{f.sourceName} · {f.publishedAt || 'undated'} · {f.status}</div>
            </div>
          </div>
        ))}
        {!findings.length ? <p className="muted">Nothing found yet.</p> : null}
      </div>

      <h3 className="h3">Drafts waiting</h3>
      <div className="list">
        {drafts.slice(0, 5).map((d) => (
          <div className="row" key={d.id}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="row-title">{d.title}</div>
              <div className="muted small">{d.roleId} · {d.language} · {d.status}</div>
              <pre className="draft">{d.body}</pre>
            </div>
          </div>
        ))}
        {!drafts.length ? <p className="muted">No drafts.</p> : null}
      </div>

      <h3 className="h3">Daily brief</h3>
      {briefs[0] ? <pre className="brief">{briefs[0].body}</pre> : <p className="muted">No brief yet.</p>}
    </section>
  );
}
