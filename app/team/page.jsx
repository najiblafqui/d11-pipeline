'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Nav from '../../components/Nav';

const TABS = [
  ['org', 'Org chart'],
  ['research', 'Research'],
  ['leads', 'Leads'],
  ['drafts', 'Drafts'],
  ['money', 'Money'],
  ['hr', 'HR'],
  ['memory', 'Memory'],
  ['brief', 'Daily brief'],
];

const STAGES = ['New', 'Contacted', 'Qualified', 'Offer sent', 'Negotiation', 'Won', 'Lost'];

function todayISO() { return new Date().toISOString().slice(0, 10); }
function days(iso) {
  if (!iso) return null;
  return Math.round((new Date(iso + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 86400000);
}
function Pill({ status }) {
  const map = { live: ['LIVE', 'ok'], agent: ['AGENT-RUN', 'gold'], blocked: ['BLOCKED', 'bad'] };
  const [label, cls] = map[status] || [String(status || '').toUpperCase(), ''];
  return <span className={'pill ' + cls}>{label}</span>;
}
function Due({ iso }) {
  const d = days(iso);
  if (d === null) return <span className="muted">no date</span>;
  if (d < 0) return <span className="bad-text">late {Math.abs(d)}d</span>;
  if (d === 0) return <span className="gold-text">today</span>;
  return <span className="muted">in {d}d</span>;
}

export default function Team() {
  const [tab, setTab] = useState('org');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Could not load');
      setData(d);
      setErr('');
    } catch (e) { setErr(e.message); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = useCallback(async (payload, label) => {
    setBusy(label || payload.type); setMsg('');
    try {
      const res = await fetch('/api/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      const d = await res.json();
      if (res.status === 202 && d.needsAgent) setMsg(d.message);
      else if (!res.ok) setMsg('Error: ' + (d.error || res.status));
      else setMsg(d.summary || 'Saved.');
      await load();
    } catch (e) { setMsg('Error: ' + e.message); }
    setBusy('');
  }, [load]);

  if (err) return <div className="wrap"><Nav /><p className="bad-text">Could not load: {err}</p></div>;
  if (!data) return <div className="wrap"><Nav /><p className="muted">Loading…</p></div>;

  const { roles, targets, tasks, findings, leads, notes, ledger, hr, briefs, drafts } = data;
  const counts = {
    findings: findings.filter((f) => f.status === 'new').length,
    leads: leads.length,
    drafts: drafts.length,
    ledger: ledger.length,
    hr: hr.length,
    notes: notes.length,
    briefs: briefs.length,
    tasks: tasks.length,
  };

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">
          <div className="mark">D11</div>
          <div>
            <h1>AI WORKFORCE</h1>
            <div className="sub">Command Center engine · every role stores its output in Postgres</div>
          </div>
        </div>
        <Nav />
      </header>

      <div className="tabs">
        {TABS.map(([id, label]) => (
          <button key={id} className={'tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {msg ? <div className="notice">{msg}</div> : null}

      {tab === 'org' && <Org roles={roles} counts={counts} tasks={tasks} onRun={(t) => act({ type: 'task.run', id: t.id }, 'run')} busy={busy} />}
      {tab === 'research' && <Research targets={targets} tasks={tasks} findings={findings} act={act} busy={busy} />}
      {tab === 'leads' && <Leads leads={leads} act={act} busy={busy} />}
      {tab === 'drafts' && <Drafts drafts={drafts} />}
      {tab === 'money' && <Money ledger={ledger} act={act} busy={busy} />}
      {tab === 'hr' && <Hr hr={hr} act={act} busy={busy} />}
      {tab === 'memory' && <Memory notes={notes} act={act} busy={busy} />}
      {tab === 'brief' && <Brief briefs={briefs} act={act} busy={busy} />}
    </div>
  );
}

function Org({ roles, counts, tasks, onRun, busy }) {
  const top = roles.filter((r) => !r.reports_to);
  const rest = roles.filter((r) => r.reports_to);
  const tableCount = (t) => counts[t] ?? 0;
  return (
    <section>
      <p className="muted intro">
        Ten seats. Green runs inside this app on a button, with no API key and no paid service. Gold runs when the
        Instinct agent executes it and writes the result back here. Nothing is simulated.
      </p>
      {top.map((r) => (
        <div className="role-top" key={r.id}>
          <div className="role-head">
            <div>
              <div className="role-name">{r.name} <span className="muted">· {r.title}</span></div>
              <p className="muted small">{r.purpose}</p>
            </div>
            <Pill status={r.status} />
          </div>
          <div className="meta">Output: {r.output_label} → <code>{r.output_table}</code> · {r.source}</div>
        </div>
      ))}
      <div className="role-grid">
        {rest.map((r) => (
          <div className="role-card" key={r.id}>
            <div className="role-head">
              <div>
                <div className="role-name">{r.name}</div>
                <div className="role-title">{r.title}</div>
              </div>
              <Pill status={r.status} />
            </div>
            <p className="muted small">{r.purpose}</p>
            <div className="meta">Output → <code>{r.output_table}</code> · {tableCount(r.output_table)} stored</div>
          </div>
        ))}
      </div>
      <h3 className="h3">Work queue</h3>
      <TaskList tasks={tasks} onRun={onRun} busy={busy} />
    </section>
  );
}

function TaskList({ tasks, onRun, busy }) {
  if (!tasks.length) return <p className="muted">No tasks yet.</p>;
  return (
    <div className="list">
      {tasks.map((t) => (
        <div className="row" key={t.id}>
          <div>
            <div className="row-title">{t.title}</div>
            <div className="muted small">
              {t.roleId} · {t.status}{t.items ? ` · ${t.items} stored` : ''} {t.summary ? '· ' + t.summary : ''} {t.error ? '· ' + t.error : ''}
            </div>
          </div>
          {t.status === 'queued' || t.status === 'failed' ? (
            <button className="btn small" disabled={!!busy} onClick={() => onRun(t)}>Run</button>
          ) : <span className="muted small">{t.status}</span>}
        </div>
      ))}
    </div>
  );
}

function Research({ targets, tasks, findings, act, busy }) {
  const [targetId, setTargetId] = useState('');
  const [keywords, setKeywords] = useState('');
  const [extra, setExtra] = useState('');
  const [limit, setLimit] = useState('15');
  const [open, setOpen] = useState(null);

  useEffect(() => { if (!targetId && targets.length) setTargetId(targets[0].id); }, [targets, targetId]);
  const target = targets.find((t) => t.id === targetId);

  async function run() {
    if (!target) return;
    const params = JSON.parse(JSON.stringify(target.params || {}));
    if (keywords.trim()) params.keywords = keywords.split(',').map((s) => s.trim()).filter(Boolean);
    params.max = Number(limit) || 15;
    if (extra.trim()) params.pages = [{ name: extra.trim(), url: extra.trim(), keywords: params.keywords || [] }];
    await act({ type: 'task.create', roleId: 'researcher', title: 'Research: ' + target.name, target: target.name, params, runNow: true }, 'research');
  }

  const researchTasks = tasks.filter((t) => t.roleId === 'researcher');

  return (
    <section>
      <div className="panel">
        <h3 className="h3">Give the researcher a target</h3>
        <div className="toolbar">
          <div className="field">
            <label>Target</label>
            <select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
              {targets.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Keywords (optional)</label>
            <input type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="developer, tender, port" />
          </div>
          <div className="field">
            <label>Also read a page (optional)</label>
            <input type="text" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="https://…" />
          </div>
          <div className="field">
            <label>Max items</label>
            <input type="number" value={limit} onChange={(e) => setLimit(e.target.value)} style={{ width: 80 }} />
          </div>
          <button className="btn primary" onClick={run} disabled={busy === 'research'}>{busy === 'research' ? 'Reading sources…' : 'Run now'}</button>
        </div>
        <p className="muted small">
          Sources used by this target: {(target?.params?.feeds || []).map((f) => f.name).join(', ') || 'none'}.
          Real feeds only; each finding keeps its URL and date.
        </p>
      </div>

      <h3 className="h3">Runs</h3>
      <TaskList tasks={researchTasks} onRun={(t) => act({ type: 'task.run', id: t.id }, 'run')} busy={busy} />

      <h3 className="h3">Findings ({findings.length})</h3>
      {!findings.length ? <p className="muted">Nothing found yet. Run a target above.</p> : null}
      <div className="list">
        {findings.map((f) => (
          <div className={'finding ' + f.status} key={f.id}>
            <div className="finding-main">
              <a className="finding-title" href={f.sourceUrl} target="_blank" rel="noreferrer">{f.title}</a>
              <div className="muted small">
                {f.sourceName} {f.publishedAt ? '· ' + f.publishedAt : ''} · {f.status}
              </div>
              {open === f.id && f.summary ? <p className="small">{f.summary}</p> : null}
            </div>
            <div className="finding-actions">
              <button className="btn small" onClick={() => setOpen(open === f.id ? null : f.id)}>{open === f.id ? 'Less' : 'More'}</button>
              {f.status === 'new' ? (
                <>
                  <button className="btn small primary" disabled={!!busy} onClick={() => act({ type: 'finding.promote', id: f.id }, 'promote')}>→ Lead</button>
                  <button className="btn small" disabled={!!busy} onClick={() => act({ type: 'finding.reject', id: f.id }, 'reject')}>Reject</button>
                </>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Leads({ leads, act, busy }) {
  const [form, setForm] = useState({ company: '', contact: '', roleTitle: '', country: '', stage: 'New', nextAction: '', nextDate: '', notes: '' });
  const [editing, setEditing] = useState(null);
  const late = leads.filter((l) => l.nextDate && days(l.nextDate) < 0).length;

  function submit() {
    if (!form.company.trim()) return;
    act({ type: 'lead.save', ...form, id: editing || undefined }, 'lead');
    setForm({ company: '', contact: '', roleTitle: '', country: '', stage: 'New', nextAction: '', nextDate: '', notes: '' });
    setEditing(null);
  }

  return (
    <section>
      <div className="stats">
        <div className="stat"><div className="k">Leads</div><div className="v">{leads.length}</div></div>
        <div className="stat"><div className="k">Late</div><div className={'v ' + (late ? 'warn' : '')}>{late}</div></div>
        <div className="stat"><div className="k">Without next step</div><div className="v">{leads.filter((l) => !l.nextAction || !l.nextDate).length}</div></div>
        <div className="stat"><div className="k">Won</div><div className="v gold">{leads.filter((l) => l.stage === 'Won').length}</div></div>
      </div>

      <div className="panel">
        <h3 className="h3">{editing ? 'Edit lead' : 'Add a lead'}</h3>
        <div className="toolbar">
          <div className="field"><label>Company</label><input type="text" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></div>
          <div className="field"><label>Contact</label><input type="text" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></div>
          <div className="field"><label>Seat / role</label><input type="text" value={form.roleTitle} onChange={(e) => setForm({ ...form, roleTitle: e.target.value })} /></div>
          <div className="field"><label>Country</label><input type="text" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
          <div className="field"><label>Stage</label>
            <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          <div className="field"><label>Next action</label><input type="text" value={form.nextAction} onChange={(e) => setForm({ ...form, nextAction: e.target.value })} /></div>
          <div className="field"><label>Date</label><input type="date" value={form.nextDate} onChange={(e) => setForm({ ...form, nextDate: e.target.value })} /></div>
          <button className="btn primary" onClick={submit} disabled={!!busy}>{editing ? 'Save' : 'Add'}</button>
        </div>
      </div>

      <div className="list">
        {leads.map((l) => (
          <div className="row" key={l.id}>
            <div>
              <div className="row-title">{l.company} {l.stage === 'Won' ? <span className="pill ok">WON</span> : null}</div>
              <div className="muted small">
                {l.stage}{l.contact ? ' · ' + l.contact : ''}{l.country ? ' · ' + l.country : ''} · next: {l.nextAction || '—'} <Due iso={l.nextDate} />
                {l.sourceUrl ? <> · <a href={l.sourceUrl} target="_blank" rel="noreferrer">source</a></> : null}
              </div>
            </div>
            <button className="btn small" onClick={() => { setEditing(l.id); setForm({ company: l.company, contact: l.contact, roleTitle: l.roleTitle, country: l.country, stage: l.stage, nextAction: l.nextAction, nextDate: l.nextDate, notes: l.notes }); }}>Edit</button>
          </div>
        ))}
        {!leads.length ? <p className="muted">No leads yet. Promote a finding from the Research tab.</p> : null}
      </div>
    </section>
  );
}

function Drafts({ drafts }) {
  return (
    <section>
      <p className="muted intro">Meridian (marketing), Vela (design) and Kite (technical) write here. Drafts are stored for the founder; nothing is sent.</p>
      {!drafts.length ? <p className="muted">No drafts yet. These roles run when the Instinct agent executes them.</p> : null}
      <div className="list">
        {drafts.map((d) => (
          <div className="row" key={d.id}>
            <div>
              <div className="row-title">{d.title} <span className="pill gold">{String(d.kind).toUpperCase()}</span></div>
              <div className="muted small">{d.roleId} · {d.language} · {d.status}</div>
              <pre className="draft">{d.body}</pre>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Money({ ledger, act, busy }) {
  const [form, setForm] = useState({ kind: 'expense', label: '', amount: '', currency: 'USD', counterparty: '', dueDate: '', source: '' });
  const totals = useMemo(() => {
    const t = { income: 0, expense: 0, owed: 0 };
    ledger.forEach((l) => { t[l.kind] = (t[l.kind] || 0) + l.amount; });
    return t;
  }, [ledger]);
  return (
    <section>
      <div className="stats">
        <div className="stat"><div className="k">Income</div><div className="v gold">{totals.income.toFixed(2)}</div></div>
        <div className="stat"><div className="k">Expenses</div><div className="v">{totals.expense.toFixed(2)}</div></div>
        <div className="stat"><div className="k">Owed</div><div className="v warn">{totals.owed.toFixed(2)}</div></div>
        <div className="stat"><div className="k">Entries</div><div className="v">{ledger.length}</div></div>
      </div>
      <div className="panel">
        <h3 className="h3">Record an entry</h3>
        <div className="toolbar">
          <div className="field"><label>Kind</label><select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}><option>income</option><option>expense</option><option>owed</option></select></div>
          <div className="field"><label>Label</label><input type="text" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></div>
          <div className="field"><label>Amount</label><input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} style={{ width: 110 }} /></div>
          <div className="field"><label>Currency</label><input type="text" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} style={{ width: 80 }} /></div>
          <div className="field"><label>Counterparty</label><input type="text" value={form.counterparty} onChange={(e) => setForm({ ...form, counterparty: e.target.value })} /></div>
          <div className="field"><label>Due</label><input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></div>
          <button className="btn primary" disabled={!!busy || !form.label} onClick={() => { act({ type: 'ledger.save', ...form }, 'ledger'); setForm({ ...form, label: '', amount: '' }); }}>Add</button>
        </div>
      </div>
      <div className="list">
        {ledger.map((l) => (
          <div className="row" key={l.id}>
            <div><div className="row-title">{l.label}</div><div className="muted small">{l.kind} · {l.counterparty || '—'} · due {l.dueDate || '—'} · {l.status}</div></div>
            <div className="amount">{l.amount.toFixed(2)} {l.currency}</div>
          </div>
        ))}
        {!ledger.length ? <p className="muted">Nothing recorded yet.</p> : null}
      </div>
    </section>
  );
}

function Hr({ hr, act, busy }) {
  const [form, setForm] = useState({ roleTitle: '', why: '', costNote: '', priority: 'medium' });
  return (
    <section>
      <div className="panel">
        <h3 className="h3">Register a missing seat</h3>
        <div className="toolbar">
          <div className="field"><label>Seat</label><input type="text" value={form.roleTitle} onChange={(e) => setForm({ ...form, roleTitle: e.target.value })} /></div>
          <div className="field"><label>Why it is needed</label><input type="text" value={form.why} onChange={(e) => setForm({ ...form, why: e.target.value })} style={{ minWidth: 280 }} /></div>
          <div className="field"><label>Cost</label><input type="text" value={form.costNote} onChange={(e) => setForm({ ...form, costNote: e.target.value })} /></div>
          <div className="field"><label>Priority</label><select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option>high</option><option>medium</option><option>low</option></select></div>
          <button className="btn primary" disabled={!!busy || !form.roleTitle} onClick={() => { act({ type: 'hr.save', ...form }, 'hr'); setForm({ roleTitle: '', why: '', costNote: '', priority: 'medium' }); }}>Add</button>
        </div>
      </div>
      <div className="list">
        {hr.map((h) => (
          <div className="row" key={h.id}>
            <div><div className="row-title">{h.roleTitle}</div><div className="muted small">{h.why} {h.costNote ? '· ' + h.costNote : ''}</div></div>
            <span className={'pill ' + (h.priority === 'high' ? 'bad' : 'gold')}>{String(h.priority).toUpperCase()}</span>
          </div>
        ))}
        {!hr.length ? <p className="muted">No gaps registered yet.</p> : null}
      </div>
    </section>
  );
}

function Memory({ notes, act, busy }) {
  const [form, setForm] = useState({ key: '', value: '', tags: '' });
  return (
    <section>
      <div className="panel">
        <h3 className="h3">Write to the shared record</h3>
        <div className="toolbar">
          <div className="field"><label>Key</label><input type="text" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} /></div>
          <div className="field"><label>Value</label><input type="text" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} style={{ minWidth: 340 }} /></div>
          <div className="field"><label>Tags</label><input type="text" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></div>
          <button className="btn primary" disabled={!!busy || !form.key || !form.value} onClick={() => { act({ type: 'note.save', ...form }, 'note'); setForm({ key: '', value: '', tags: '' }); }}>Save</button>
        </div>
      </div>
      <div className="list">
        {notes.map((n) => (
          <div className="row" key={n.id}>
            <div><div className="row-title">{n.key}</div><div className="muted small">{n.value} {n.tags ? '· ' + n.tags : ''}</div></div>
            <span className="muted small">{n.updatedBy}</span>
          </div>
        ))}
        {!notes.length ? <p className="muted">Nothing stored yet.</p> : null}
      </div>
    </section>
  );
}

function Brief({ briefs, act, busy }) {
  return (
    <section>
      <div className="panel">
        <h3 className="h3">Ada — daily brief</h3>
        <p className="muted small">Built from the real records: leads, dates, findings, queue and money. No model involved.</p>
        <button className="btn primary" disabled={!!busy} onClick={() => act({ type: 'brief.generate' }, 'brief')}>Generate now</button>
      </div>
      <div className="list">
        {briefs.map((b) => (
          <div className="row" key={b.id}><pre className="brief">{b.body}</pre></div>
        ))}
        {!briefs.length ? <p className="muted">No brief generated yet.</p> : null}
      </div>
    </section>
  );
}
