'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

const STAGES = [
  'Discovery',
  'Qualified',
  'Outreach',
  'Proposal',
  'Negotiation',
  'Founder Decision',
  'Won',
  'Lost',
  'Rejected',
];

const MARKETS = ['Morocco', 'Africa', 'Dubai & UAE', 'International Markets'];

function money(n) {
  if (!n && n !== 0) return '—';
  if (!n) return '—';
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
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
    market: '',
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
  const [loadError, setLoadError] = useState('');
  const [market, setMarket] = useState('All');
  const [stage, setStage] = useState('All');
  const [q, setQ] = useState('');
  const [view, setView] = useState('board');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/opportunities', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load the board.');
      setRows(data.opportunities);
      setLoadError('');
    } catch (e) {
      setRows([]);
      setLoadError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (market !== 'All' && r.market !== market) return false;
      if (stage !== 'All' && r.stage !== stage) return false;
      if (!needle) return true;
      return [r.company, r.contact, r.market, r.source, r.nextAction, r.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [rows, market, stage, q]);

  const stats = useMemo(() => {
    const open = filtered.filter((r) => r.stage !== 'Won' && r.stage !== 'Lost' && r.stage !== 'Rejected');
    const valued = open.filter((r) => Number(r.value) > 0);
    const pipeline = valued.reduce((s, r) => s + Number(r.value), 0);
    const dueWeek = open.filter((r) => {
      const d = daysFromToday(r.nextDate);
      return d !== null && d >= 0 && d <= 7;
    }).length;
    const overdue = open.filter((r) => {
      const d = daysFromToday(r.nextDate);
      return d !== null && d < 0;
    }).length;
    return { pipeline, valuedCount: valued.length, openCount: open.length, dueWeek, overdue };
  }, [filtered]);

  function openNew() {
    setForm(emptyForm());
    setEditing({});
    setErr('');
  }

  function openEdit(row) {
    setForm({ ...emptyForm(), ...row, value: row.value || '' });
    setEditing({ id: row.id });
    setErr('');
  }

  async function save() {
    if (!form.company.trim()) {
      setErr('Company is required.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const payload = { ...form, value: form.value === '' ? 0 : Number(form.value) };
      const isEdit = Boolean(editing && editing.id);
      const res = await fetch(
        isEdit ? '/api/opportunities/' + editing.id : '/api/opportunities',
        {
          method: isEdit ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error === 'validation'
          ? Object.values(data.fields || {}).join(' · ')
          : (data.error || 'Could not save.'));
      }
      setEditing(null);
      await load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing || !editing.id) return;
    if (!window.confirm('Delete this opportunity? It is the same record the Command Center holds.')) return;
    setBusy(true);
    try {
      const res = await fetch('/api/opportunities/' + editing.id, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Could not delete.');
      }
      setEditing(null);
      await load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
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
        <span className="badge-proto">v0.3 · the Command Center&apos;s own records</span>
      </header>

      {loadError && (
        <div className="sample-banner" style={{ borderColor: 'rgba(217,83,79,.5)' }}>
          <span>
            <strong>Could not reach the database.</strong> {loadError}
          </span>
        </div>
      )}

      <section className="stats">
        <div className="stat">
          <div className="k">Open pipeline</div>
          <div className="v gold">{stats.valuedCount ? money(stats.pipeline) : '—'}</div>
          <div className="muted small">
            {stats.valuedCount
              ? stats.valuedCount + ' deal' + (stats.valuedCount === 1 ? '' : 's') + ' with a recorded value'
              : 'no value recorded on any open deal'}
          </div>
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
            placeholder="Search…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="field">
          <label>Market</label>
          <select value={market} onChange={(e) => setMarket(e.target.value)}>
            <option>All</option>
            {MARKETS.map((m) => (
              <option key={m}>{m}</option>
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
            <button className="btn primary" onClick={openNew}>
              + New opportunity
            </button>
          </div>
        </div>
      </div>

      {rows === null ? (
        <div className="empty">Loading the board…</div>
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
                      <div className="co">{r.company}</div>
                      {r.contact && <div className="contact">{r.contact}</div>}
                      <div className="row">
                        {r.market ? <span className="tag d11">{r.market}</span> : <span />}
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
                <th>Opportunity</th>
                <th>Counterparty</th>
                <th>Market</th>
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
                    <td>{r.company}</td>
                    <td>{r.contact || '—'}</td>
                    <td>{r.market || '—'}</td>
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
              One record, shared: what you save here is the same opportunity the Command Center shows.
            </div>

            <div className="grid2">
              <div className="field">
                <label>Opportunity *</label>
                <input
                  type="text"
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  placeholder="What the deal is"
                />
              </div>
              <div className="field">
                <label>Counterparty</label>
                <input
                  type="text"
                  value={form.contact}
                  onChange={(e) => setForm({ ...form, contact: e.target.value })}
                  placeholder="Company or person on the other side"
                />
              </div>
              <div className="field">
                <label>Market</label>
                <input
                  type="text"
                  value={form.market}
                  onChange={(e) => setForm({ ...form, market: e.target.value })}
                  placeholder="Morocco, Africa, Dubai & UAE…"
                  list="markets"
                />
                <datalist id="markets">
                  {MARKETS.map((m) => <option key={m} value={m} />)}
                </datalist>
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
                <label>Value (recorded)</label>
                <input
                  type="number"
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                  placeholder="Leave empty when no value is agreed"
                />
              </div>
              <div className="field">
                <label>Source</label>
                <input
                  type="text"
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value })}
                  placeholder="Tender notice, referral, research…"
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
              <button className="btn primary" onClick={save} disabled={busy}>
                {busy ? 'Saving…' : 'Save'}
              </button>
              <button className="btn" onClick={() => setEditing(null)} disabled={busy}>
                Cancel
              </button>
              <div className="spacer" />
              {editing.id && (
                <button className="btn danger" onClick={remove} disabled={busy}>
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <footer style={{ marginTop: 28, color: '#6b675f', fontSize: 12.5 }}>
        D11 Pipeline · v0.3 · every row is a Command Center record in Postgres, so phone and
        laptop show the same board · black &amp; gold
      </footer>
    </div>
  );
}
