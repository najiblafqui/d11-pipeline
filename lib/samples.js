export function isoPlus(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function sampleRows() {
  const note = 'Sample row. Delete it and add a real opportunity.';
  return [
    { company: 'Northwind Metals (sample)', contact: 'Demo contact — A. Example', email: 'demo@example.com', phone: '', brand: 'Omega Seventh', stage: 'Proposal', value: 240000, source: 'Referral (sample)', nextAction: 'Send revised bitumen 50/70 offer', nextDate: isoPlus(2), notes: note },
    { company: 'Atlas Commodities (sample)', contact: 'Demo contact — B. Example', email: 'demo@example.com', phone: '', brand: 'Omega Seventh', stage: 'Negotiation', value: 480000, source: 'LinkedIn (sample)', nextAction: 'Agree payment terms and shipping window', nextDate: isoPlus(-1), notes: note },
    { company: 'Meridian Property Partners (sample)', contact: 'Demo contact — C. Example', email: 'demo@example.com', phone: '', brand: 'D11', stage: 'Qualified', value: 1200000, source: 'Event (sample)', nextAction: 'Book discovery call', nextDate: isoPlus(5), notes: note },
    { company: 'Cedar Trade House (sample)', contact: 'Demo contact — D. Example', email: 'demo@example.com', phone: '', brand: 'Omega Seventh', stage: 'Discovery', value: 90000, source: 'Inbound email (sample)', nextAction: 'Qualify volume and destination port', nextDate: isoPlus(1), notes: note },
    { company: 'Horizon Industrial Supply (sample)', contact: 'Demo contact — E. Example', email: 'demo@example.com', phone: '', brand: 'D11', stage: 'Founder Decision', value: 650000, source: 'Supplier intro (sample)', nextAction: 'Founder review of JV terms', nextDate: isoPlus(4), notes: note },
    { company: 'Sahel Logistics (sample)', contact: 'Demo contact — F. Example', email: 'demo@example.com', phone: '', brand: 'D11', stage: 'Outreach', value: 75000, source: 'Cold outreach (sample)', nextAction: 'Follow up after first email', nextDate: isoPlus(-3), notes: note },
    { company: 'Blue Harbor Trading (sample)', contact: 'Demo contact — G. Example', email: 'demo@example.com', phone: '', brand: 'Omega Seventh', stage: 'Won', value: 150000, source: 'Referral (sample)', nextAction: 'Invoice and schedule first shipment', nextDate: isoPlus(7), notes: note },
  ];
}
