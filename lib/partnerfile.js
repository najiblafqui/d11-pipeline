// One file per counterparty, built only from what we actually hold.
// Every section either cites a source we stored or says it is unknown. Nothing is inferred into a fact.

// What their own page says they build or fund, with the page it came from.
const FACTS = [
  { m: 'Alliances', what: 'Groupe Alliances, Casablanca (16 rue Ali Abderrazak): social housing (Alliances Darna), mid-standing (Alliances Residences), high-standing (Alliances Creations), services and Africa.', src: 'https://alliances.co.ma/contact' },
  { m: 'Madaëf', what: 'MADAEF, a Moroccan tourism investment company that also manages real estate assets.', src: 'https://madaef.ma' },
  { m: 'Anfa Realties', what: 'A high-end property developer in Casablanca since 2006; the Renaissance Casa Anfa project is theirs.', src: 'https://www.anfarealties.com' },
  { m: 'Kasada', what: 'A private investment platform focused on African hospitality (Kasada Capital Management).', src: 'https://www.kasada.com' },
  { m: 'Ektar', what: 'Moroccan real estate investment and development; the developer behind the Elie Saab Casablanca Art of Living residences.', src: 'https://www.ektar.ma' },
  { m: 'Africa Stone', what: 'An AMMC-licensed management company, a 100% subsidiary of Groupe Banque Centrale Populaire, Casablanca; manager of the Alpha Property Fund SPI.', src: 'https://www.africastonemanagement.com' },
  { m: 'Grand Tower', what: 'Anfa Blue District, a mixed quarter of apartments, offices and shops at Ain Diab, Casablanca.', src: 'https://anfablue.com' },
  { m: 'Meinhardt', what: 'An international engineering and consulting group that has opened a presence in Morocco, announced on its own site.', src: 'https://meinhardtgroup.com' },
  { m: 'Palmeraie', what: 'Palmeraie Groupe, Moroccan property; the group site presents its residential programmes.', src: 'https://www.palmeraieimmobilier.ma' },
  { m: 'CRI Casablanca', what: 'The Regional Investment Centre for Casablanca-Settat, a public agency that accompanies investors.', src: 'https://casainvest.ma/contact' },
  { m: 'CRI Rabat', what: 'The Regional Investment Centre for Rabat-Sale-Kenitra, a public agency that accompanies investors.', src: 'https://www.rabatinvest.ma' },
  { m: 'Groupe Addoha', what: 'Groupe Addoha, Moroccan property development (economic and mid-standing housing).', src: 'https://www.groupeaddoha.com' },
  { m: 'Eagle Hills', what: 'An Abu Dhabi developer active in Morocco (Four Seasons Marrakech acquisition, Four Seasons Essaouira).', src: 'https://www.eaglehills.com' },
  { m: 'Mediterrania', what: 'A private equity fund (Malta / Morocco) launching a MAD 380 million property fund for Casablanca.', src: 'https://mcapitalp.com' },
  { m: 'Macan', what: 'A Belgian developer; macan.group is its site, without confirmation of the Moroccan entity in what we have read.', src: 'https://www.macan.group' },
  { m: 'Arena', what: 'Elie Saab branded luxury residences in Casablanca (ELIE SAAB Casablanca Art of Living), carried by Ektar.', src: 'https://eliesaab-casablanca.artofliving.ma' },
  { m: 'CGI', what: 'Compagnie Generale Immobiliere, Moroccan property development; its pages refuse our reads, and nothing further is asserted.', src: 'https://cgi.ma' },
];

// What we would put in front of them: what that counterparty would actually gain.
const OFFER_BY_COMPANY = [
  { m: 'Alliances', what: 'Gulf and diaspora buyers for Alliances Creations and Alliances Residences, introduced one to one, with no fee until a sale completes.' },
  { m: 'Madaëf', what: 'A Gulf partner for the hotel and resort assets it manages, introduced as an operator or a co-investor rather than as a broker.' },
  { m: 'Anfa Realties', what: 'Gulf and diaspora buyers for Renaissance Casa Anfa, introduced one to one, with the payment route explained before they visit.' },
  { m: 'Kasada', what: 'Moroccan hotel assets and local operating partners, each with its address and its owner, so their investment team can screen without travelling first.' },
  { m: 'Ektar', what: 'Gulf buyers for the Elie Saab branded residences in Casablanca, plus diaspora buyers who already know the brand.' },
  { m: 'Africa Stone', what: 'Gulf and diaspora capital for the Alpha Property Fund, introduced as prospective subscribers with their capacity stated, and Casablanca assets that fit the fund strategy.' },
  { m: 'Grand Tower', what: 'Gulf and diaspora buyers for Anfa Blue District apartments, offices and shops, introduced before the public launch.' },
  { m: 'Meinhardt', what: 'Introductions to Moroccan developers and public agencies that need engineering and supervision capacity, where our pipeline already reaches the decision-maker.' },
  { m: 'Palmeraie', what: 'Gulf and diaspora buyers for the group residential programmes, introduced one to one and followed to signature.' },
  { m: 'CRI Casablanca', what: 'Gulf investors ready to instruct a file in Casablanca-Settat, with their capacity and timetable, brought to the region directly.' },
  { m: 'CRI Rabat', what: 'Gulf investors ready to instruct a file in Rabat-Sale-Kenitra, with their capacity and timetable, brought to the region directly.' },
  { m: 'Groupe Addoha', what: 'Diaspora buyers for its economic and mid-standing programmes, introduced through the channels they already trust.' },
  { m: 'Eagle Hills', what: 'Gulf buyers and local partners for its Moroccan hospitality assets, introduced at the level of the acquisition and development team.' },
  { m: 'Mediterrania', what: 'Casablanca office and retail assets with their owners, their addresses and their numbers, so the new fund can screen real deals rather than listings.' },
  { m: 'Macan', what: 'A Moroccan entry point: local partners, sites and buyers, once its Belgian entity is confirmed as the same company.' },
  { m: 'Arena', what: 'Gulf buyers for the Elie Saab branded residences, introduced one to one through the developer Ektar.' },
  { m: 'CGI', what: 'Gulf and diaspora buyers for its Moroccan programmes, once its own pages allow us to reach it.' },
];

const OFFER_BY_SECTOR = {
  'Developpement immobilier': 'Gulf and diaspora buyers for their current Moroccan programmes, paid only when a sale completes.',
  'Immobilier haut standing': 'Gulf and diaspora buyers for their standing stock, introduced one to one rather than advertised.',
  'Fonds d investissement': 'Pre-filtered Moroccan deal flow, each asset with its address, its owner and its numbers, so their investment committee can decide in one meeting.',
  'Agence regionale d investissement': 'Gulf investors ready to instruct a file, with their capacity and their timetable, brought to the region rather than to a portal.',
};

function matchBy(list, company) {
  const c = String(company || '').toLowerCase();
  return list.find((x) => c.includes(x.m.toLowerCase())) || null;
}

export function buildPartnerFile(lead, findings) {
  const own = findings.filter((f) => f.org && lead.company &&
    String(f.org).toLowerCase().includes(String(lead.company).toLowerCase().split(' ')[0]));
  const f = own[0] || null;
  const fact = matchBy(FACTS, lead.company);
  const offer = matchBy(OFFER_BY_COMPANY, lead.company);
  const src = f ? f.source_url : (lead.source_url || '');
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
    who: fact ? fact.what : (summary ? summary.slice(0, 900) : 'Nothing sourced yet on what this company builds or funds.'),
    whoSource: fact ? fact.src : src,
    whoSourceName: f ? (f.source_name || '') : '',
    decider: 'Not published in what we hold. No name is asserted here: the only acceptable source is the company itself naming the person and the title.',
    coming: f ? ('Signal: ' + String(f.title || '').slice(0, 200) + (f.published_at ? ' (' + String(f.published_at).slice(0, 10) + ')' : '')) : 'No dated signal stored for this counterparty yet.',
    offer: offer ? offer.what : (OFFER_BY_SECTOR[lead.sector] || 'Gulf and diaspora buyers and investors for what they are building, introduced one to one.'),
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
