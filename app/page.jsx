'use client';

import { useEffect, useMemo, useState } from 'react';

const STAGES = [
  'Discovery',
  'Qualified',
  'Outreach',
  'Proposal',
  'Negotiation',
  'Founder Decision',
  'Won',
  'Lost',
];

const BRANDS = ['D11', 'Omega Seventh'];

const STORAGE_KEY = 'd11-pipeline-v1';

function isoPlus(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function seedRows() {
  return [
    {
      id: 's1',
      company: 'Northwind Metals (sample)',
      contact: 'Demo contact — A. Example',
      email: 'demo@example.com',
      phone: '',
      brand: 'Omega Seventh',
      stage: 'Proposal',
      value: 240000,
      source: 'Referral (sample)',
      nextAction: 'Send revised bitumen 50/70 offer',
      nextDate: isoPlus(2),
      notes: 'Sample row. Replace with a real opportunity.',
      sample: true,
    },
    {
      id: 's2',
      company: 'Atlas Commodities (sample)',
      contact: 'Demo contact — B. Example',
      email: 'demo@example.com',
      phone: '',
      brand: 'Omega Seventh',
      stage: 'Negotiation',
      value: 480000,
      source: 'LinkedIn (sample)',
      nextAction: 'Agree payment terms and shipping window',
      nextDate: isoPlus(-1),
      notes: 'Sample row. Replace with a real opportunity.',
      sample: true,
    },
    {
      id: 's3',
      company: 'Meridian Property Partners (sample)',
      contact: 'Demo contact — C. Example',
      email: 'demo@example.com',
      phone: '',
      brand: 'D11',
      stage: 'Qualified',
      value: 1200000,
      source: 'Event (sample)',
      nextAction: 'Book discovery call',
      nextDate: isoPlus(5),
      notes: 'Sample row. Replace with a real opportunity.',
      sample: true,
    },
    {
      id: 's4',
      company: 'Cedar Trade House (sample)',
      contact: 'Demo contact — D. Example',
      email: 'demo@example.com',
      phone: '',
      brand: 'Omega Seventh',
      stage: 'Discovery',
      value: 90000,
      source: 'Inbound email (sample)',
      nextAction: 'Qualify volume and destination port',
      nextDate: isoPlus(1),
      notes: 'Sample row. Replace with a real opportunity.',
      sample: true,
    },
    {
      id: 's5',
      company: 'Horizon Industrial Supply (sample)',
      contact: 'Demo contact — E. Example',
      email: 'demo@example.com',
      phone: '',
      brand: 'D11',
      stage: 'Founder Decision',
      value: 650000,
      source: 'Supplier intro (sample)',
      nextAction: 'Founder review of JV terms',
      nextDate: isoPlus(4),
      notes: 'Sample row. Replace with a real opportunity.',
      sample: true,
    },
    {
      id: 's6',
      company: 'Sahel Logistics (sample)',
      contact: 'Demo contact — F. Example',
      email: 'demo@example.com',
      phone: '',
      brand: 'D11',
      stage: 'Outreach',
      value: 75000,
      source: 'Cold outreach (sample)',
      nextAction: 'Follow up after first email',
      nextDate: isoPlus(-3),
      notes: 'Sample row. Replace with a real opportunity.',
      sample: true,
    },
    {
      id: 's7',
      company: 'Blue Harbor Trading (sample)',
      contact: 'Demo contact — G. Example',
      email: 'demo@example.com',
      phone: '',
      brand: 'Omega Seventh',
      stage: 'Won',
      value: 150000,
      source: 'Referral (sample)',
      nextAction: 'Invoice and schedule first shipment',
      nextDate: isoPlus(7),
      notes: 'Sample row. Replace with a real opportunity.',
      sample: true,
    },
  ];
}

function money(n) {
  if (!n && n !== 0) return '—';
  return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function daysFromToday(iso) {
  if (!iso) return null;
  const a = new Date(iso + 'T00:00:00');
  const b = new Date(todayISO() + 'T00:00:00');
  return Math.round((a - b) / 86400000);
}

function emptyForm() {
  return {
    company: '',
    contact: '',
    email: '',
    phone: '',
    brand: 'D11',
    stage: 'Discovery',
    value: '',
    source: '',
    nextAction: '',
    nextDate: '',
    notes: '',
  };
}

export default function Page() {
  const [rows, setRows] = useState(null);
  const [brand, setBrand] = useState('All');
  const [stage, setStage] = useState('All');
  const [q, setQ] = useState('');
  const [view, setView] = useState('board');
  const [editing, setEditing] = useState(null); // null | {id?} 
  const [form, setForm] = useState(emptyForm());
  const [err, setErr] = useState('');

  useEffect(() => {
    let initial = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) initial = JSON.parse(raw);
    } catch (e) {
      initial = null;
    }
    if (!Array.isArray(initial)) initial = seedRows();
    setRows(initial);
  }, []);

  useEffect(() => {
    if (rows) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
      } catch (e) {}
    }
  }, [rows]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (brand !== 'All' && r.brand !== brand) return false;
      if (stage !== 'All' && r.stage !== stage) return false;
      if (!needle) return true;
      return [r.company, r.contact, r.email, r.source, r.nextAction, r.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [rows, brand, stage, q]);

  const stats = useMemo(() => {
    const open = filtered.filter((r) => r.stage !== 'Won' && r.stage !== 'Lost');
    const pipeline = open.reduce((s, r) => s + (Number(r.value) || 0), 0);
    const dueWeek = open.filter((r) => {
      const d = daysFromToday(r.nextDate);
      return d !== null && d >= 0 && d <= 7;
    }).length;
    const overdue = open.filter((r) => {
      const d = daysFromToday(r.nextDate);
      return d !== null && d < 0;
    }).length;
    return { pipeline, openCount: open.length, dueWeek, overdue };
  }, [filtered]);

  function openNew() {
    setForm(emptyForm());
    setEditing({});
    setErr('');
  }

  function openEdit(row) {
    setForm({ ...emptyForm(), ...row, value: row.value ?? '' });
    setEditing({ id: row.id });
    setErr('');
  }

  function save() {
    if (!form.company.trim()) {
      setErr('Company is required.');
      return;
    }
    const clean = {
      ...form,
      company: form.company.trim(),
      value: form.value === '' ? 0 : Number(form.value),
      sample: false,
    };
    if (editing && editing.id) {
      setRows((rs) => rs.map((r) => (r.id === editing.id ? { ...r, ...clean, id: r.id } : r)));
    } else {
      setRows((rs) => [{ ...clean, id: 'o' + Date.now().toString(36) }, ...rs]);
    }
    setEditing(null);
  }

  function remove() {
    if (!editing || !editing.id) return;
    if (!window.confirm('Delete this opportunity?')) return;
    setRows((rs) => rs.filter((r) => r.id !== editing.id));
    setEditing(null);
  }

  function resetSamples() {
    if (!window.confirm('Replace everything on the board with the sample rows?')) return;
    setRows(seedRows());
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(rows || [], null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'd11-pipeline.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  const byStage = useMemo(() => {
    const map = {};
    STAGES.forEach((s) => (map[s] = []));
    filtered.forEach((r) => {
      const s = map[r.stage] ? r.stage : 'Discovery';
      map[s].push(r);
    });
    return map;
  }, [filtered]);

  const sampleCount = (rows || []).filter((r) => r.sample).length;

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">
          <div className="mark">D11</div>
          <div>
            <h1>D11 PIPELINE</h1>
            <div className="sub">Opportunities &amp; contacts — D11 Group · Omega Seventh</div>
          </div>
        </div>
        <span className="badge-proto">Prototype v0.1</span>
      </header>

      {sampleCount > 0 && (
        <div className="sample-banner">
          <span>
            <strong>Sample data only.</strong> {sampleCount} demo rows marked
            &quot;sample&quot; so you can see the board working. Edit or delete them and add
            your real companies. Nothing here was verified.
          </span>
        </div>
      )}

      <section className="stats">
        <div className="stat">
          <div className="k">Open pipeline</div>
          <div className="v gold">{money(stats.pipeline)}</div>
        </div>
        <div className="stat">
          <div className="k">Open opportunities</div>
          <div className="v">{stats.openCount}</div>
        </div>
        <div className="stat">
          <div className="k">Next actions in 7 days</div>
          <div className="v">{stats.dueWeek}</div>
        </div>
        <div className="stat">
          <div className="k">Overdue next actions</div>
          <div className="v warn">{stats.overdue}</div>
        </div>
      </section>

      <div className="toolbar">
        <div className="field">
          <label>Search</label>
          <input
            className="search"
            type="text"
            placeholder="Company, contact, source, next action…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="field">
          <label>Brand</label>
          <select value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option>All</option>
            {BRANDS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Stage</label>
          <select value={stage} onChange={(e) => setStage(e.target.value)}>
            <option>All</option>
            {STAGES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>View</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className={'btn small ' + (view === 'board' ? 'primary' : '')}
              onClick={() => setView('board')}
            >
              Board
            </button>
            <button
              className={'btn small ' + (view === 'list' ? 'primary' : '')}
              onClick={() => setView('list')}
            >
              List
            </button>
          </div>
        </div>
        <div className="spacer" />
        <div className="field">
          <label>&nbsp;</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn ghost" onClick={exportJson}>
              Export JSON
            </button>
            <button className="btn ghost" onClick={resetSamples}>
              Reset samples
            </button>
            <button className="btn primary" onClick={openNew}>
              + New opportunity
            </button>
          </div>
        </div>
      </div>

      {rows === null ? (
        <div className="empty">Loading…</div>
      ) : view === 'board' ? (
        <div className="board">
          {STAGES.map((s) => (
            <div className="col" key={s}>
              <div className="col-head">
                <span className="name">{s}</span>
                <span className="count">{byStage[s].length}</span>
              </div>
              <div className="col-body">
                {byStage[s].length === 0 && <div className="col-empty">Empty</div>}
                {byStage[s].map((r) => {
                  const d = daysFromToday(r.nextDate);
                  return (
                    <div className="card" key={r.id} onClick={() => openEdit(r)}>
                      <div className="co">
                        {r.company}
                        {r.sample && <span className="tag sample">sample</span>}
                      </div>
                      {r.contact && <div className="contact">{r.contact}</div>}
                      <div className="row">
                        <span className={'tag ' + (r.brand === 'D11' ? 'd11' : 'omega')}>
                          {r.brand}
                        </span>
                        <span className="val">{money(r.value)}</span>
                      </div>
                      <div className="next">
                        {r.nextAction || 'No next action set'}
                        {r.nextDate && (
                          <>
                            {' · '}
                            <span className={'date' + (d !== null && d < 0 ? ' overdue' : '')}>
                              {r.nextDate}
                              {d !== null && d < 0 ? ' (overdue)' : ''}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Company</th>
                <th>Contact</th>
                <th>Brand</th>
                <th>Stage</th>
                <th>Value</th>
                <th>Source</th>
                <th>Next action</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty">
                    Nothing matches these filters.
                  </td>
                </tr>
              )}
              {filtered.map((r) => {
                const d = daysFromToday(r.nextDate);
                return (
                  <tr key={r.id} onClick={() => openEdit(r)}>
                    <td>
                      {r.company} {r.sample && <span className="tag sample">sample</span>}
                    </td>
                    <td>{r.contact || '—'}</td>
                    <td>{r.brand}</td>
                    <td>{r.stage}</td>
                    <td className="num">{money(r.value)}</td>
                    <td>{r.source || '—'}</td>
                    <td>{r.nextAction || '—'}</td>
                    <td className={d !== null && d < 0 ? 'overdue' : ''}>
                      {r.nextDate || '—'}
                      {d !== null && d < 0 ? ' (overdue)' : ''}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="overlay" onClick={() => setEditing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editing.id ? 'Edit opportunity' : 'New opportunity'}</h2>
            <div className="hint">
              Saved in this browser only. Nothing is sent anywhere.
            </div>

            <div className="grid2">
              <div className="field">
                <label>Company *</label>
                <input
                  type="text"
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  placeholder="Company name"
                />
              </div>
              <div className="field">
                <label>Contact name</label>
                <input
                  type="text"
                  value={form.contact}
                  onChange={(e) => setForm({ ...form, contact: e.target.value })}
                  placeholder="Who you deal with"
                />
              </div>
              <div className="field">
                <label>Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@company.com"
                />
              </div>
              <div className="field">
                <label>Phone</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+..."
                />
              </div>
              <div className="field">
                <label>Brand</label>
                <select
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                >
                  {BRANDS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Stage</label>
                <select
                  value={form.stage}
                  onChange={(e) => setForm({ ...form, stage: e.target.value })}
                >
                  {STAGES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Value (USD)</label>
                <input
                  type="number"
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                  placeholder="0"
                />
              </div>
              <div className="field">
                <label>Source</label>
                <input
                  type="text"
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value })}
                  placeholder="Referral, LinkedIn, inbound…"
                />
              </div>
              <div className="field">
                <label>Next action</label>
                <input
                  type="text"
                  value={form.nextAction}
                  onChange={(e) => setForm({ ...form, nextAction: e.target.value })}
                  placeholder="What happens next"
                />
              </div>
              <div className="field">
                <label>Next action date</label>
                <input
                  type="date"
                  value={form.nextDate}
                  onChange={(e) => setForm({ ...form, nextDate: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label>Notes</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Context, terms, history…"
              />
            </div>

            {err && <div className="err">{err}</div>}

            <div className="modal-actions">
              <button className="btn primary" onClick={save}>
                Save
              </button>
              <button className="btn" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <div className="spacer" />
              {editing.id && (
                <button className="btn danger" onClick={remove}>
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <footer style={{ marginTop: 28, color: '#6b675f', fontSize: 12.5 }}>
        D11 Pipeline · prototype · data stored locally in this browser (localStorage) ·
        black &amp; gold
      </footer>
    </div>
  );
}
