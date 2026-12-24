// One deal, one record: the board and the Command Center's Opportunities module read and write
// the same cc_records rows. These helpers translate between the board's shape and the record.

export const STAGE_BY_STATUS = {
  discovery: 'Discovery',
  qualified: 'Qualified',
  outreach: 'Outreach',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  founder_decision: 'Founder Decision',
  won: 'Won',
  lost: 'Lost',
  rejected: 'Rejected',
};

export const STATUS_BY_STAGE = Object.fromEntries(
  Object.entries(STAGE_BY_STATUS).map(([status, label]) => [label.toLowerCase(), status])
);

const iso = (v) => (v ? String(v).slice(0, 10) : '');

export function toBoard(r) {
  const d = r.data || {};
  return {
    id: r.id,
    company: r.title || '',
    contact: r.subtitle || '',
    market: d.market || '',
    stage: STAGE_BY_STATUS[r.status] || 'Discovery',
    value: Number(d.value || 0),
    source: d.source || '',
    nextAction: d.next_action || '',
    nextDate: iso(d.next_date),
    notes: d.description || '',
  };
}

export function boardPayload(b) {
  const status = STATUS_BY_STAGE[String(b.stage || '').toLowerCase()] || 'discovery';
  return {
    title: String(b.company || ''),
    subtitle: String(b.contact || ''),
    status,
    market: String(b.market || ''),
    value: b.value === '' || b.value === null || b.value === undefined ? '' : Number(b.value),
    next_action: String(b.nextAction || ''),
    next_date: b.nextDate ? String(b.nextDate).slice(0, 10) : '',
    description: String(b.notes || ''),
  };
}
