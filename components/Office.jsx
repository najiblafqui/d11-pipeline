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

  const desks = useMemo(() => {
    const openTasks = tasks.filter((t) => t.status !== 'done' && t.status !== 'failed').length;
    const nextLead = leads.find((l) => l.nextDate);
    const waiting = drafts.filter((d) => d.status !== 'sent' && d.status !== 'approved').length;
    const gaps = hr.filter((h) => h.status !== 'filled');
    return [
      {
        id: 'atlas', name: 'Atlas', role: 'Chief of Staff', module: 'tasks', seat: 'head',
        big: openTasks ? openTasks + (openTasks === 1 ? ' open task' : ' open tasks') : 'idle',
        line: briefs[0] ? 'Brief of ' + day(briefs[0].createdAt) + ' · ' + (e.tasks || []).length + ' tasks on the board' : 'No brief stored yet',
      },
      {
        id: 'sage', name: 'Sage', role: 'Research', module: 'knowledge', seat: 'flow',
        big: fmt(findings.length),
        line: findings[0] ? findings[0].title.slice(0, 64) + ' · ' + day(findings[0].createdAt) : 'No findings stored yet',
      },
      {
        id: 'forge', name: 'Forge', role: 'Operations', module: 'crm', seat: 'flow',
        big: fmt(leads.length),
        line: nextLead ? nextLead.company + ' · next ' + day(nextLead.nextDate) : 'No lead carries a next date',
      },
      {
        id: 'meridian', name: 'Meridian', role: 'Marketing', module: 'opportunities', seat: 'flow',
        big: fmt(drafts.length),
        line: drafts[0] ? waiting + ' waiting for approval · ' + drafts[0].title.slice(0, 46) : 'No draft stored yet',
      },
      {
        id: 'ledger', name: 'Ledger', role: 'Accountant', module: 'governance', seat: 'flow',
        big: moneyOf(ledger),
        line: ledger.length + ' entries · ' + ledger.filter((l) => l.status !== 'paid').length + ' not settled',
      },
      {
        id: 'mnemos', name: 'Mnemos', role: 'Memory', module: 'knowledge', seat: 'back',
        big: fmt(notes.length),
        line: notes[0] ? notes[0].key + ' · ' + day(notes[0].updatedAt) : 'No note stored yet',
      },
      {
        id: 'vesta', name: 'Vesta', role: 'HR', module: 'departments', seat: 'back',
        big: fmt(gaps.length),
        line: gaps[0] ? gaps[0].roleTitle + ' · ' + gaps[0].priority : 'No gap recorded',
      },
    ];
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

        <div className="desk-grid">
          {desks.map((d) => (
            <button
              key={d.id}
              className={'desk seat-' + d.seat + ' desk-' + d.id}
              onClick={() => onOpen(d.module)}
              title={'Open ' + d.role + ' records'}
            >
              <span className="desk-role">{d.role}</span>
              <span className="desk-name">{d.name}</span>
              <span className="desk-big">{d.big}</span>
              <span className="desk-line">{d.line}</span>
            </button>
          ))}
        </div>

        <div className="floor-line" aria-hidden="true" />
      </div>

      <div className="counters">
        {counters.map(([label, n]) => (
          <span className="counter" key={label}>
            <span className="counter-n">{fmt(n)}</span>
            <span className="counter-l">{label}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
