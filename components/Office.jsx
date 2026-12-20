'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const fmt = (n) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Number(n) || 0);
const day = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '—');
const moneyOf = (ledger) => {
  const open = (ledger || []).filter((l) => l.status !== 'paid' && l.status !== 'settled');
  if (!open.length) return '0';
  const by = {};
  open.forEach((l) => { by[l.currency || 'MAD'] = (by[l.currency || 'MAD'] || 0) + Math.abs(Number(l.amount) || 0); });
  const cur = Object.keys(by)[0];
  return fmt(by[cur]) + ' ' + cur;
};

// Room map: x/y are percentages of the room floor. Sizes vary on purpose - this is a room, not a grid.
const PLACE = {
  atlas:    { x: 36, y: 0,   w: 28, head: true },
  vesta:    { x: 4,  y: 22,  w: 17 },
  sage:     { x: 4,  y: 150, w: 18 },
  forge:    { x: 26, y: 150, w: 18 },
  meridian: { x: 48, y: 150, w: 18 },
  ledger:   { x: 30, y: 322, w: 18 },
  mnemos:   { x: 62, y: 322, w: 17 },
};

// The floor lines follow the real order of work: research -> leads -> drafts -> money -> the brief.
// Coordinates are pixels in the room's 1200x760 floor.
const WIRES = [
  { id: 'sage-forge', d: 'M216 200 L316 200', head: 'M316 194 L324 200 L316 206', hot: 'forge' },
  { id: 'forge-meridian', d: 'M540 200 L568 200', head: 'M568 194 L576 200 L568 206', hot: 'meridian' },
  { id: 'meridian-ledger', d: 'M684 258 L684 308 L540 308 L540 315', head: 'M534 315 L540 322 L546 315', hot: 'ledger' },
  { id: 'mnemos-line', d: 'M744 365 L684 365 L684 308', head: '', hot: 'mnemos' },
  { id: 'vesta-atlas', d: 'M252 62 L424 62', head: 'M424 56 L432 62 L424 68', hot: 'vesta' },
  { id: 'ledger-atlas', d: 'M450 432 L450 572 L1160 572 L1160 62 L776 62', head: 'M776 56 L768 62 L776 68', hot: 'atlas' },
];

// Same reading of an order as the API uses, so the room lights the seat that will actually run it.
const planOf = (t) => {
  const x = String(t || '').toLowerCase();
  if (/(how many|combien|count|number of|status|who has|who hasn|qui n|qui a|where do we stand|pipeline|شحال|قداش|كم|وضع)/.test(x)) return { kind: 'status', roleId: 'forge' };
  if (/(letter|draft|write|lettre|ecris|ecrire|courrier|offer|offre|بري|بريات|خطاب|كتب)/.test(x)) return { kind: 'letter', roleId: 'meridian' };
  if (/(brief|briefing|rapport du jour|daily|بريف|تقرير)/.test(x)) return { kind: 'brief', roleId: 'atlas' };
  if (/(search|find|look for|research|cherche|recherche|trouve|scan|watch|monitor|قلب|بحث|شوف|جيب)/.test(x)) return { kind: 'research', roleId: 'sage' };
  return { kind: 'unknown', roleId: 'atlas' };
};

const EXAMPLES = 'جرب: search for hotel developers in Casablanca / how many leads do we have / write the letter for CGI';

const clock = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};

export default function Office({ engine, onOpen, onRefresh }) {
  const [text, setText] = useState('');
  const [running, setRunning] = useState(null);
  const [answer, setAnswer] = useState(null);
  const [log, setLog] = useState([]);
  const [err, setErr] = useState('');
  const seatRefs = useRef({});

  const loadLog = useCallback(async () => {
    try {
      const res = await fetch('/api/order', { cache: 'no-store' });
      const d = await res.json();
      if (res.ok) setLog(d.orders || []);
    } catch (e) {}
  }, []);

  useEffect(() => { loadLog(); }, [loadLog]);

  const submit = useCallback(async (ev) => {
    ev.preventDefault();
    const order = text.trim();
    if (running) return;
    if (!order) {
      setErr('كتب الأمر أولا. ' + EXAMPLES);
      return;
    }
    setErr('');
    setAnswer(null);
    const plan = planOf(order);
    setRunning({ roleId: plan.roleId, text: order, kind: plan.kind });
    setText('');

    // Put the desk that owns the order on screen before anything else happens.
    const el = seatRefs.current[plan.roleId];
    if (el && el.scrollIntoView) {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      catch (e2) { el.scrollIntoView(); }
    }

    // An order no seat can run is answered at once, in words, with an example that works.
    if (plan.kind === 'unknown') {
      setAnswer({
        ok: false, roleId: plan.roleId, intent: 'unknown', sheet: { big: '0', line: 'order not understood' },
        result: 'أطلس ما فهمش الأمر: "' + order + '". ' + EXAMPLES,
      });
      setRunning(null);
      try {
        const res = await fetch('/api/order', {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: order }),
        });
        if (res.ok) await loadLog();
      } catch (e2) {}
      return;
    }

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      const post = fetch('/api/order', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: order }),
      }).then(async (res) => {
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'the order failed');
        return d;
      });
      // keep the working light up long enough to be seen, never shorter than the work itself
      const [d] = await Promise.all([post, wait(900)]);
      setAnswer(d);
      await loadLog();
      if (onRefresh) onRefresh();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setRunning(null);
    }
  }, [text, running, loadLog, onRefresh]);

  const e = engine || {};
  const cycleDone = e.lastCycle && e.lastCycle.status === 'done' ? e.lastCycle : null;
  const findings = e.findings || [];
  const leads = e.leads || [];
  const drafts = e.drafts || [];
  const ledger = e.ledger || [];
  const notes = e.notes || [];
  const hr = e.hr || [];
  const briefs = e.briefs || [];
  const tasks = e.tasks || [];

  const fresh = (iso) => {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return Date.now() - t < 36 * 3600 * 1000;
  };

  const desks = useMemo(() => {
    const openTasks = tasks.filter((t) => t.status !== 'done' && t.status !== 'failed').length;
    const nextLead = leads.find((l) => l.nextDate);
    const waiting = drafts.filter((d) => d.status !== 'sent' && d.status !== 'approved').length;
    const sendable = leads.filter((l) => l.emailStatus === 'verified').length;
    const gaps = hr.filter((h) => h.status !== 'filled');
    const list = [
      {
        id: 'atlas', name: 'Atlas', role: 'Chief of Staff', module: 'tasks',
        big: openTasks ? openTasks + (openTasks === 1 ? ' open task' : ' open tasks') : 'idle',
        line: briefs[0] ? 'Brief of ' + day(briefs[0].createdAt) + ' · ' + tasks.length + ' tasks on the board' : 'No brief stored yet',
        hot: fresh(briefs[0] && briefs[0].createdAt),
      },
      {
        id: 'sage', name: 'Sage', role: 'Research', module: 'knowledge',
        big: fmt(findings.length),
        line: findings[0] ? findings[0].title.slice(0, 60) + ' · ' + day(findings[0].createdAt) : 'No findings stored yet',
        hot: fresh(findings[0] && findings[0].createdAt),
      },
      {
        id: 'forge', name: 'Forge', role: 'Operations', module: 'crm',
        big: fmt(leads.length),
        line: nextLead ? nextLead.company + ' · next ' + day(nextLead.nextDate) : 'No lead carries a next date',
        hot: fresh(nextLead && nextLead.createdAt),
      },
      {
        id: 'meridian', name: 'Meridian', role: 'Marketing', module: 'opportunities',
        big: fmt(drafts.length),
        line: drafts[0] ? waiting + ' waiting · ' + drafts[0].title.slice(0, 42) : 'No draft stored yet',
        held: waiting ? waiting + ' drafted · ' + sendable + ' with a verified address' : null,
        hot: fresh(drafts[0] && drafts[0].createdAt),
      },
      {
        id: 'ledger', name: 'Ledger', role: 'Accountant', module: 'governance',
        big: moneyOf(ledger),
        line: ledger.length + ' entries · ' + ledger.filter((l) => l.status !== 'paid').length + ' not settled',
        hot: fresh(ledger[0] && ledger[0].createdAt),
      },
      {
        id: 'mnemos', name: 'Mnemos', role: 'Memory', module: 'knowledge',
        big: fmt(notes.length),
        line: notes[0] ? notes[0].key + ' · ' + day(notes[0].updatedAt) : 'No note stored yet',
        hot: fresh(notes[0] && notes[0].updatedAt),
      },
      {
        id: 'vesta', name: 'Vesta', role: 'HR', module: 'departments',
        big: fmt(gaps.length),
        line: gaps[0] ? gaps[0].roleTitle + ' · ' + gaps[0].priority : 'No gap recorded',
        hot: fresh(gaps[0] && gaps[0].createdAt),
      },
    ];
    return list.map((d) => ({ ...d, ...PLACE[d.id] }));
  }, [findings, leads, drafts, ledger, notes, hr, briefs, tasks]);

  const counters = [
    ['Findings', findings.length],
    ['Leads', leads.length],
    ['Drafts', drafts.length],
    ['Notes', notes.length],
    ['Ledger', ledger.length],
    ['Gaps', hr.filter((h) => h.status !== 'filled').length],
    ['Briefs', briefs.length],
  ];

  return (
    <section className="office">
      <div className="room">
        <div className="room-head">
          <span>THE OFFICE</span>
          <span className="room-note">
            {cycleDone
              ? 'ronde du ' + new Date(cycleDone.finishedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) + ' ' +
                new Date(cycleDone.finishedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + ' · ' +
                (cycleDone.steps || []).length + ' steps stored · click a desk to open its records'
              : 'every seat shows its last stored output · click a desk to open its records'}
          </span>
        </div>

        <div className="room-space">
          <div className="command">
            <form className="command-form" onSubmit={submit}>
              <span className="command-mark" aria-hidden="true">&rsaquo;</span>
              <input
                className="command-input"
                value={text}
                onChange={(e) => { setText(e.target.value); if (answer) setAnswer(null); if (err) setErr(''); }}
                placeholder="Give an order: search for developers in Marrakech / how many leads do we have / write the letter for CGI"
                aria-label="Order"
                disabled={!!running}
              />
              <button className="command-go" type="submit" disabled={!!running || !text.trim()}>
                {running ? 'working' : 'run'}
              </button>
            </form>
            <div className="command-state">
              {err ? <span className="command-err">{err}</span> : null}
              {running && !answer ? <span className="command-run">{running.text} · the floor is working</span> : null}
              {answer ? (
                <span className={answer.ok ? 'command-ok' : 'command-err'}>
                  {answer.ok ? '' : 'Not run: '}
                  {answer.result}
                  {answer.held ? <em className="command-held"> {answer.held}</em> : null}
                </span>
              ) : null}
              {!running && !answer && !err ? (
                <span className="command-hint">أطلس كيقرا الأمر و كيعطيه للديسك اللي كيملكو، و النتيجة كتطيح على داك الديسك.</span>
              ) : null}
            </div>
          </div>

          <svg className="floor" viewBox="0 0 1200 620" preserveAspectRatio="none" aria-hidden="true">
            {WIRES.map((w) => {
              const dest = desks.find((d) => d.id === w.hot);
              const busyNow = !!(running && running.roleId === w.hot);
              const litNow = busyNow || !!(answer && answer.roleId === w.hot);
              const cls = 'wire' + ((dest && dest.hot) || litNow ? ' hot' : '') + (busyNow ? ' busy' : '');
              return (
                <g key={w.id}>
                  <path d={w.d} className={cls} vectorEffect="non-scaling-stroke" />
                  <path d={w.head} className={cls + ' head'} vectorEffect="non-scaling-stroke" fill="none" />
                </g>
              );
            })}
          </svg>

          {desks.map((d) => (
            <button
              key={d.id}
              ref={(node) => { seatRefs.current[d.id] = node; }}
              className={'seat' + (d.head ? ' seat-head' : '') + (d.hot ? ' hot' : '') +
                (running && running.roleId === d.id ? ' busy' : '') +
                (answer && answer.roleId === d.id ? ' answered' : '')}
              style={{ left: d.x + '%', top: d.y + 'px', width: d.w + '%' }}
              onClick={() => onOpen(d.module)}
              title={'Open ' + d.role + ' records'}
            >
              <span className="plate">
                <span className="plate-role">
                  {d.role}
                  {!running && answer && answer.roleId === d.id ? (
                    <em className={'plate-tag ' + (answer.ok ? 'ok' : 'no')}>{answer.ok ? 'fait' : 'pas fait'}</em>
                  ) : null}
                </span>
                <span className="plate-name">{d.name}</span>
                {running && running.roleId === d.id ? (
                  <span className="plate-status"><i className="pulse" aria-hidden="true" />en cours · {running.text.length > 40 ? running.text.slice(0, 40) + '…' : running.text}</span>
                ) : null}
              </span>
              <span className="desk-edge" />
              <span className={'sheet' + (answer && answer.roleId === d.id ? ' flash' : '')}>
                <span className="sheet-big">{answer && answer.roleId === d.id && answer.sheet ? answer.sheet.big : d.big}</span>
                <span className="sheet-line">{answer && answer.roleId === d.id && answer.sheet ? answer.sheet.line : d.line}</span>
                {(() => {
                  const last = log.find((o) => o.roleId === d.id && o.status !== 'refused');
                  if (!last) return null;
                  return (
                    <span className="desk-log">
                      {clock(last.createdAt)} · {last.text.length > 38 ? last.text.slice(0, 38) + '…' : last.text} · {last.status}
                    </span>
                  );
                })()}
                {(answer && answer.roleId === d.id && answer.held) || d.held ? (
                  <span className="desk-held">{answer && answer.roleId === d.id && answer.held ? answer.held : d.held}</span>
                ) : null}
              </span>
            </button>
          ))}

          <div className="threshold" aria-hidden="true"><span>ENTRANCE</span></div>
        </div>
      </div>

      <div className="floor-counters">
        {counters.map(([label, n]) => (
          <span className="engraved" key={label}>
            <b>{fmt(n)}</b> {label}
          </span>
        ))}
      </div>
    </section>
  );
}
