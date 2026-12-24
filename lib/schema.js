// One schema, used by the API to validate a write and by the form to know what to ask for.
// A field is either required or not; nothing is saved that the schema does not name.

export const MODULES = {
  employees: {
    label: 'Employees',
    fields: [
      { k: 'title', label: 'Name', type: 'text', required: true, max: 120 },
      { k: 'subtitle', label: 'Role', type: 'text', max: 120 },
      { k: 'status', label: 'Status', type: 'select', options: ['active', 'standby', 'draft'] },
      { k: 'code', label: 'Code', type: 'text', max: 40, in: 'data' },
      { k: 'runtime_provider', label: 'Engine', type: 'text', max: 60, in: 'data' },
    ],
  },
  crm: {
    label: 'CRM & Partners',
    fields: [
      { k: 'title', label: 'Company', type: 'text', required: true, max: 140 },
      { k: 'subtitle', label: 'Contact', type: 'text', max: 140 },
      { k: 'status', label: 'Status', type: 'select', options: ['active', 'prospect', 'dormant', 'closed'] },
      { k: 'code', label: 'Reference', type: 'text', max: 40, in: 'data' },
      { k: 'country', label: 'Country', type: 'text', max: 60, in: 'data' },
      { k: 'email', label: 'Email', type: 'email', max: 120, in: 'data' },
      { k: 'phone', label: 'Phone', type: 'text', max: 40, in: 'data' },
      { k: 'notes', label: 'Notes', type: 'textarea', max: 2000, in: 'data' },
    ],
  },
  projects: {
    label: 'Projects',
    fields: [
      { k: 'title', label: 'Project', type: 'text', required: true, max: 140 },
      { k: 'subtitle', label: 'Location', type: 'text', max: 140 },
      { k: 'status', label: 'Status', type: 'select', options: ['active', 'paused', 'done'] },
      { k: 'notes', label: 'Notes', type: 'textarea', max: 2000, in: 'data' },
    ],
  },
  opportunities: {
    label: 'Opportunities',
    fields: [
      { k: 'title', label: 'Opportunity', type: 'text', required: true, max: 140 },
      { k: 'subtitle', label: 'Counterparty', type: 'text', max: 140 },
      { k: 'status', label: 'Stage', type: 'select', options: ['discovery', 'qualified', 'outreach', 'proposal', 'negotiation', 'founder_decision', 'won', 'lost', 'rejected'] },
      { k: 'market', label: 'Market', type: 'text', max: 60, in: 'data' },
      { k: 'value', label: 'Value', type: 'number', in: 'data' },
      { k: 'next_action', label: 'Next action', type: 'text', max: 200, in: 'data' },
      { k: 'next_date', label: 'Next date', type: 'date', in: 'data' },
    ],
  },
  knowledge: {
    label: 'Knowledge Base',
    fields: [
      { k: 'title', label: 'Title', type: 'text', required: true, max: 140 },
      { k: 'subtitle', label: 'Tag', type: 'text', max: 60 },
      { k: 'status', label: 'Status', type: 'select', options: ['active', 'archived'] },
      { k: 'notes', label: 'What it says', type: 'textarea', max: 4000, in: 'data' },
      { k: 'source_url', label: 'Source URL', type: 'url', max: 400, in: 'data' },
    ],
  },
  governance: {
    label: 'Governance',
    fields: [
      { k: 'title', label: 'Item', type: 'text', required: true, max: 140 },
      { k: 'subtitle', label: 'Owner', type: 'text', max: 120 },
      { k: 'status', label: 'Status', type: 'select', options: ['open', 'decided', 'closed'] },
      { k: 'notes', label: 'Decision or note', type: 'textarea', max: 4000, in: 'data' },
    ],
  },
  departments: {
    label: 'Departments',
    fields: [
      { k: 'title', label: 'Department', type: 'text', required: true, max: 120 },
      { k: 'subtitle', label: 'Head', type: 'text', max: 120 },
      { k: 'status', label: 'Status', type: 'select', options: ['active', 'standby'] },
      { k: 'notes', label: 'Charter', type: 'textarea', max: 2000, in: 'data' },
    ],
  },
  tasks: {
    label: 'Tasks',
    fields: [
      { k: 'title', label: 'Task', type: 'text', required: true, max: 160 },
      { k: 'subtitle', label: 'Owner', type: 'text', max: 120 },
      { k: 'status', label: 'Status', type: 'select', options: ['queued', 'running', 'done', 'failed'] },
      { k: 'due', label: 'Due', type: 'date', in: 'data' },
      { k: 'notes', label: 'Notes', type: 'textarea', max: 2000, in: 'data' },
    ],
  },
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Returns { values, data, errors } — errors is a field->message map, and nothing is written when it is not empty.
export function validate(module, body, keep = {}) {
  const def = MODULES[module];
  if (!def) return { errors: { module: 'unknown module' } };
  const errors = {};
  const values = {};
  const data = {};
  for (const f of def.fields) {
    const raw = body[f.k];
    const has = raw !== undefined && raw !== null && String(raw).trim() !== '';
    if (f.required && !has) { errors[f.k] = f.label + ' is required'; continue; }
    if (!has) { if (f.in === 'data') data[f.k] = ''; else values[f.k] = ''; continue; }
    let v = String(raw).trim();
    if (f.max && v.length > f.max) errors[f.k] = f.label + ' is longer than ' + f.max + ' characters';
    if (f.type === 'email' && !EMAIL.test(v)) errors[f.k] = 'Not a valid email address';
    if (f.type === 'url' && !/^https?:\/\/[^\s]+\.[^\s]+/i.test(v)) errors[f.k] = 'Not a valid URL (start with https://)';
    if (f.type === 'number' && isNaN(Number(v))) errors[f.k] = 'Not a number';
    if (f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) errors[f.k] = 'Use a date like 2026-12-20';
    if (f.type === 'select' && !f.options.includes(v) && keep[f.k] !== v) errors[f.k] = 'Choose one of: ' + f.options.join(', ');
    if (f.in === 'data') data[f.k] = v; else values[f.k] = v;
  }
  return { values, data, errors: Object.keys(errors).length ? errors : null };
}

export function describeChange(before, after) {
  const out = [];
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  for (const k of keys) {
    const a = before ? before[k] : undefined;
    const b = after ? after[k] : undefined;
    if (JSON.stringify(a ?? '') !== JSON.stringify(b ?? '')) out.push(k);
  }
  return out;
}
