// One file per counterparty, built only from what we actually hold.
// Every section either cites a source we stored or says it is unknown. Nothing is inferred into a fact.

const OFFER = {
  'Developpement immobilier': 'un canal d acheteurs qualifies (Golfe et diaspora) sur leurs programmes en cours, sans commission avant une vente signee',
  'Immobilier haut standing': 'un canal d acheteurs qualifies (Golfe et diaspora) sur leurs programmes en cours',
  'Fonds d investissement': 'du deal flow marocain pre-filtre (bureaux, commerce, residentiel) avec l adresse et le contact de chaque actif',
  'Agence regionale d investissement': 'des investisseurs du Golfe prets a instruire un dossier, avec leur capacite et leur calendrier',
  default: 'un canal d acheteurs qualifies et une mise en relation avec des investisseurs du Golfe',
};

function sectorOffer(sector) {
  return OFFER[sector] || OFFER.default;
}

export function buildPartnerFile(lead, findings) {
  const own = findings.filter((f) => f.org && lead.company && String(f.org).toLowerCase().includes(String(lead.company).toLowerCase().split(' ')[0]));
  const f = own[0] || null;
  const src = f ? f.source_url : (lead.source_url || '');
  const srcName = f ? (f.source_name || '') : '';
  const summary = f ? (f.summary || '') : (lead.notes || '');

  const verified = [];
  if (lead.email) verified.push('mailbox ' + lead.email + ' published at ' + lead.email_source_url + ' (read ' + String(lead.email_read_at || '').slice(0, 10) + ')');
  if (lead.phone) verified.push('switchboard ' + lead.phone + ' published at ' + lead.phone_url);
  if (lead.form_url && lead.route === 'form') verified.push('contact form at ' + lead.form_url);
  if (lead.form_status === 'submitted') verified.push('form submitted ' + String(lead.form_at || '').slice(0, 10) + ' — ' + (lead.form_ref || 'accepted'));
  if (lead.site) verified.push('own site ' + lead.site);

  const unknowns = [];
  if (!lead.email && !lead.form_url && !lead.phone) unknowns.push('no way in published on its own pages');
  unknowns.push('the named decision-maker is not published in what we hold');
  if (!lead.phone) unknowns.push('no direct line published');
  unknowns.push('no financial figures verified from a primary source');

  return {
    who: summary ? summary.slice(0, 900) : 'Nothing sourced yet on what this company builds or funds.',
    whoSource: src,
    whoSourceName: srcName,
    decider: 'Not published in what we hold. No name is asserted here: the only acceptable source is the company itself naming the person and the title.',
    coming: f ? ('Signal: ' + String(f.title || '').slice(0, 200) + (f.published_at ? ' (' + String(f.published_at).slice(0, 10) + ')' : '')) : 'No dated signal stored for this counterparty yet.',
    offer: sectorOffer(lead.sector || '') + '.',
    verified,
    unknowns,
  };
}

export function fileText(lead, file) {
  const L = [];
  L.push('FILE — ' + lead.company);
  L.push('');
  L.push('1. WHO THEY ARE AND WHAT THEY BUILD OR FUND');
  L.push(file.who);
  if (file.whoSource) L.push('Source: ' + file.whoSource + (file.whoSourceName ? ' (' + file.whoSourceName + ')' : ''));
  L.push('');
  L.push('2. WHO DECIDES');
  L.push(file.decider);
  L.push('');
  L.push('3. WHAT THEY HAVE COMING THAT A PARTNER COULD HELP WITH');
  L.push(file.coming);
  L.push('');
  L.push('4. WHAT WE PUT IN FRONT OF THEM');
  L.push(file.offer);
  L.push('');
  L.push('5. VERIFIED');
  for (const v of file.verified) L.push('  + ' + v);
  if (!file.verified.length) L.push('  nothing verified yet');
  L.push('');
  L.push('UNKNOWN — still a gap');
  for (const u of file.unknowns) L.push('  ? ' + u);
  return L.join('\n');
}
