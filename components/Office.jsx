'use client';

import { useMemo } from 'react';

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
  ledger:   { x: 30, y: 285, w: 18 },
  mnemos:   { x: 62, y: 285, w: 17 },
};

// The floor lines follow the real order of work: research -> leads -> drafts -> money -> the brief.
// Coordinates are pixels in the room's 1200x760 floor.
const WIRES = [
  { id: 'sage-forge', d: 'M216 200 L316 200', head: 'M316 194 L324 200 L316 206', hot: 'forge' },
  { id: 'forge-meridian', d: 'M540 200 L568 200', head: 'M568 194 L576 200 L568 206', hot: 'meridian' },
  { id: 'meridian-ledger', d: 'M684 258 L684 272 L540 272 L540 278', head: 'M534 278 L540 285 L546 278', hot: 'ledger' },
  { id: 'mnemos-line', d: 'M744 330 L684 330 L684 272', head: '', hot: 'mnemos' },
  { id: 'vesta-atlas', d: 'M252 62 L424 62', head: 'M424 56 L432 62 L424 68', hot: 'vesta' },
  { id: 'ledger-atlas', d: 'M450 400 L450 452 L1160 452 L1160 62 L776 62', head: 'M776 56 L768 62 L776 68', hot: 'atlas' },
];

export default function Office({ engine, onOpen }) {
  const e = engine || {};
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
          <span className="room-note">every seat shows its last stored output · click a desk to open its records</span>
        </div>

        <div className="room-space">
          <svg className="floor" viewBox="0 0 1200 520" preserveAspectRatio="none" aria-hidden="true">
            {WIRES.map((w) => {
              const dest = desks.find((d) => d.id === w.hot);
              const cls = 'wire' + (dest && dest.hot ? ' hot' : '');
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
              className={'seat' + (d.head ? ' seat-head' : '') + (d.hot ? ' hot' : '')}
              style={{ left: d.x + '%', top: d.y + 'px', width: d.w + '%' }}
              onClick={() => onOpen(d.module)}
              title={'Open ' + d.role + ' records'}
            >
              <span className="plate">
                <span className="plate-role">{d.role}</span>
                <span className="plate-name">{d.name}</span>
              </span>
              <span className="desk-edge" />
              <span className="sheet">
                <span className="sheet-big">{d.big}</span>
                <span className="sheet-line">{d.line}</span>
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
