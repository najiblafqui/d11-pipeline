// The D11 AI workforce: one record per role, with the table its work lands in.
// status: 'live'   = runs inside this app on a button, no API key, no server of its own
//         'agent'  = runs when the Instinct agent (Atlas) executes it; output stored here
//         'blocked'= needs something paid (never faked)
export const ROLES = [
  {
    id: 'atlas', name: 'Atlas', title: 'Chief of Staff', reports_to: null, position: 0,
    purpose: 'Runs the operating cycle: gives each role a task, checks that every role produced its stored output, and reports to the founder.',
    output_label: 'Task queue + daily brief', output_table: 'tasks', runs_where: 'agent', status: 'agent',
    source: 'Command Center employee (existing)',
  },
  {
    id: 'researcher', name: 'Sage', title: 'Researcher', reports_to: 'atlas', position: 1,
    purpose: 'Takes a target (sector, country, company type), reads real sources, and stores every item it finds with its source URL and date.',
    output_label: 'Findings with sources', output_table: 'findings', runs_where: 'in-app + agent', status: 'live',
    source: 'Command Center employee Sage',
  },
  {
    id: 'operations', name: 'Forge', title: 'Operations', reports_to: 'atlas', position: 2,
    purpose: 'Turns a finding into a tracked lead, gives it a stage, a next action and a date, and never lets a lead sit without a next step.',
    output_label: 'Leads with next action', output_table: 'leads', runs_where: 'in-app', status: 'live',
    source: 'Command Center employee Forge',
  },
  {
    id: 'marketing', name: 'Meridian', title: 'Marketing', reports_to: 'atlas', position: 3,
    purpose: 'Writes the offer, the letter and the post for a lead, in the language of the market, and stores the draft for the founder to approve.',
    output_label: 'Drafts (offers, letters, posts)', output_table: 'drafts', runs_where: 'agent', status: 'agent',
    source: 'Command Center employee Meridian',
  },
  {
    id: 'accountant', name: 'Ledger', title: 'Accountant', reports_to: 'atlas', position: 4,
    purpose: 'Records what comes in, what goes out and what is owed, with the date it is due and the document it came from.',
    output_label: 'Income / expense / owed', output_table: 'ledger', runs_where: 'in-app', status: 'live',
    source: 'Command Center employee Ledger',
  },
  {
    id: 'secretary', name: 'Ada', title: 'Secretary', reports_to: 'atlas', position: 5,
    purpose: 'Builds the daily brief from the real records: what is due, what is late, what was found, what needs the founder.',
    output_label: 'Daily brief', output_table: 'briefs', runs_where: 'in-app', status: 'live',
    source: 'New (not in the Command Center)',
  },
  {
    id: 'memory', name: 'Mnemos', title: 'Memory', reports_to: 'atlas', position: 6,
    purpose: 'Keeps the shared record every other role reads and writes: decisions, rules, contacts, what was tried and what it cost.',
    output_label: 'Shared notes', output_table: 'notes', runs_where: 'in-app', status: 'live',
    source: 'New (not in the Command Center)',
  },
  {
    id: 'hr', name: 'Vesta', title: 'HR', reports_to: 'atlas', position: 7,
    purpose: 'Keeps the register of what the company is missing: which seat is empty, why it is needed and what filling it costs.',
    output_label: 'Hiring gaps', output_table: 'hr_needs', runs_where: 'in-app', status: 'live',
    source: 'New (not in the Command Center)',
  },
  {
    id: 'designer', name: 'Vela', title: 'Designer', reports_to: 'atlas', position: 8,
    purpose: 'Turns a brief into a visual direction and copy for a page, deck or offer, in the black-and-gold identity, and stores the brief.',
    output_label: 'Design briefs', output_table: 'drafts', runs_where: 'agent', status: 'agent',
    source: 'New (from the video he sent)',
  },
  {
    id: 'technical', name: 'Kite', title: 'Technical Director', reports_to: 'atlas', position: 9,
    purpose: 'Owns what is running and what is broken: the build log of this platform, what is live, what is blocked and on what.',
    output_label: 'Build log', output_table: 'notes', runs_where: 'agent', status: 'agent',
    source: 'New (from the video he sent)',
  },
];

export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r]));
