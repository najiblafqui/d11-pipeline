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
  atlas:    { x: 36, y: 3,  w: 28, head: true },
  sage:     { x: 3,  y: 24, w: 23 },
  forge:    { x: 26, y: 33, w: 23 },
  meridian: { x: 51, y: 25, w: 23 },
  ledger:   { x: 74, y: 36, w: 23 },
  mnemos:   { x: 5,  y: 62, w: 23 },
  vesta:    { x: 72, y: 63, w: 23 },
};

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

  // Anchor of each desk on the floor, in the SVG's 1200x640 space.
  const anchor = (d) => [((d.x + d.w / 2) / 100) * 1200, ((d.y + 11) / 100) * 640];
  const at = (id) => anchor(desks.find((d) => d.id === id));
  const byId = (id) => desks.find((d) => d.id === id);

  const segments = useMemo(() => {
    // The order of work: research -> leads -> drafts -> money -> brief.
    const pairs = [
      ['sage', 'forge'],
      ['forge', 'meridian'],
      ['meridian', 'ledger'],
      ['ledger', 'atlas'],
      ['mnemos', 'forge', true],
      ['vesta', 'atlas', true],
    ];
    return pairs.map(([from, to, thin]) => {
      const a = at(from);
      const b = at(to);
      const dest = byId(to);
      return { from, to, a, b, thin: !!thin, bright: !!(dest && dest.hot) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desks]);

  const counters = [
    ['Findings', findings.length],
    ['Leads', leads.length],
    ['Drafts', drafts.length],
    ['Notes', notes.length],
    ['Ledger', ledger.length],
    ['Gaps', hr.filter((h) => h.status !== 'filled').length],
    ['Briefs', briefs.length],
  ];

  const chevron = (a, b) => {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const len = 12;
    const p1 = [b[0] - len * Math.cos(ang - 0.4), b[1] - len * Math.sin(ang - 0.4)];
    const p2 = [b[0] - len * Math.cos(ang + 0.4), b[1] - len * Math.sin(ang + 0.4)];
    return `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} L${b[0].toFixed(1)} ${b[1].toFixed(1)} L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  };

  return (
    <section className="office">
      <div className="room">
        <div className="room-head">
          <span>THE OFFICE</span>
          <span className="room-note">every seat shows its last stored output · click a desk to open its records</span>
        </div>

        <div className="room-space">
          <svg className="floor" viewBox="0 0 1200 640" preserveAspectRatio="none" aria-hidden="true">
            {segments.map((s) => (
              <g key={s.from + s.to}>
                <path
                  d={`M${s.a[0].toFixed(1)} ${s.a[1].toFixed(1)} L${s.b[0].toFixed(1)} ${s.b[1].toFixed(1)}`}
                  className={'wire' + (s.bright ? ' hot' : '') + (s.thin ? ' thin' : '')}
                  vectorEffect="non-scaling-stroke"
                />
                <path d={chevron(s.a, s.b)} className={'wire head' + (s.bright ? ' hot' : '')} vectorEffect="non-scaling-stroke" fill="none" />
              </g>
            ))}
          </svg>

          {desks.map((d) => (
            <button
              key={d.id}
              className={'seat' + (d.head ? ' seat-head' : '') + (d.hot ? ' hot' : '')}
              style={{ left: d.x + '%', top: d.y + '%', width: d.w + '%' }}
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
