// One file per counterparty, built only from what we actually hold.
// Every section either cites a source we stored or says it is unknown. Nothing is inferred into a fact.

const OFFER = {
  'Developpement immobilier': 'Gulf and diaspora buyers for their current Moroccan programmes, paid only when a sale completes.',
  'Immobilier haut standing': 'Gulf and diaspora buyers for their standing stock, introduced one to one rather than advertised.',
  'Fonds d investissement': 'Pre-filtered Moroccan deal flow, each asset with its address, its owner and its numbers, so their investment committee can decide in one meeting.',
  'Agence regionale d investissement': 'Gulf investors ready to instruct a file, with their capacity and their timetable, brought to the region rather than to a portal.',
  default: 'Gulf and diaspora buyers and investors for what they are building, introduced one to one.',
};

// A per-company line where we know enough to be specific; the sector line is the fallback.
const OFFER_BY_COMPANY = [
  { m: 'Alliances', what: 'Groupe Alliances, Casablanca (16 rue Ali Abderrazak): social housing (Alliances Darna), mid-standing (Alliances Residences), high-standing (Alliances Creations), services and Africa.' },
  { m: 'Madaëf', what: 'MADAEF, a Moroccan tourism investment company that also manages real estate assets.' },
  { m: 'Anfa Realties', what: 'A high-end property developer in Casablanca since 2006; the Renaissance Casa Anfa project is theirs.' },
  { m: 'Kasada', what: 'A private investment platform focused on African hospitality (Kasada Capital Management).' },
  { m: 'Ektar', what: 'Moroccan real estate investment and development; the developer behind the Elie Saab Casablanca Art of Living residences.' },
  { m: 'Africa Stone', what: 'An AMMC-licensed management company, a 100% subsidiary of Groupe Banque Centrale Populaire, Casablanca; manager of the Alpha Property Fund SPI.' },
  { m: 'Grand Tower', what: 'Anfa Blue District, a mixed quarter of apartments, offices and shops at Ain Diab, Casablanca.' },
  { m: 'Meinhardt', what: 'An international engineering and consulting group that has opened a presence in Morocco, announced on its own site.' },
  { m: 'Palmeraie', what: 'Palmeraie Groupe, Moroccan property; the group site presents its residential programmes.' },
  { m: 'CRI Casablanca', what: 'The Regional Investment Centre for Casablanca-Settat, a public agency that accompanies investors.' },
  { m: 'CRI Rabat', what: 'The Regional Investment Centre for Rabat-Sale-Kenitra, a public agency that accompanies investors.' },
  { m: 'Groupe Addoha', what: 'Groupe Addoha, Moroccan property development (economic and mid-standing housing).' },
  { m: 'Eagle Hills', what: 'An Abu Dhabi developer active in Morocco (Four Seasons Marrakech acquisition, Four Seasons Essaouira).' },
  { m: 'Mediterrania', what: 'A private equity fund (Malta / Morocco) launching a MAD 380 million property fund for Casablanca.' },
  { m: 'Macan', what: 'A Belgian developer; macan.group is its site, without confirmation of the Moroccan entity in what we have read.' },
  { m: 'Arena', what: 'Elie Saab branded luxury residences in Casablanca (ELIE SAAB Casablanca Art of Living), carried by Ektar.' },
  { m: 'CGI', what: 'Compagnie Generale Immobiliere, Moroccan property development; its pages refuse our reads, and nothing further is asserted.' },
];
function offerFor(company, sector) {
  const c = String(company || '').toLowerCase();
  const hit = OFFER_BY_COMPANY.find((o) => c.includes(o.m.toLowerCase()));
  return hit ? hit.what : (OFFER[sector] || OFFER.default);
}

const FACTS = [
  { m: 'Alliances', what: 'Groupe Alliances, Casablanca (16 rue Ali Abderrazak): social housing (Alliances Darna), mid-standing (Alliances Residences), high-standing (Alliances Creations), services and Africa.', src: 'https://alliances.co.ma/contact' },
  { m: 'Madaëf', what: 'MADAEF, societe d investissement touristique et gestion d actifs immobiliers au Maroc.', src: 'https://madaef.ma' },
  { m: 'Anfa Realties', what: 'Promoteur immobilier haut de gamme a Casablanca depuis 2006; projet Renaissance Casa Anfa.', src: 'https://www.anfarealties.com' },
  { m: 'Kasada', what: 'Plateforme d investissement prive dans l hotellerie africaine (Kasada Capital Management).', src: 'https://www.kasada.com' },
  { m: 'Ektar', what: 'Investissement et developpement immobilier au Maroc; developpeur derriere les residences Elie Saab Casablanca Art of Living.', src: 'https://www.ektar.ma' },
  { m: 'Africa Stone', what: 'Societe de gestion agreee par l AMMC, filiale a 100% du Groupe Banque Centrale Populaire, Casablanca; gestionnaire du fonds Alpha Property Fund SPI.', src: 'https://www.africastonemanagement.com' },
  { m: 'Grand Tower', what: 'Anfa Blue District, quartier mixte (appartements, bureaux, commerces) a Ain Diab, Casablanca.', src: 'https://anfablue.com' },
  { m: 'Meinhardt', what: 'Groupe international d ingenierie et de conseil; a ouvert une presence au Maroc (annonce sur son propre site).', src: 'https://meinhardtgroup.com' },
  { m: 'Palmeraie', what: 'Palmeraie Groupe, immobilier au Maroc; le site du groupe presente ses programmes residentiels.', src: 'https://www.palmeraieimmobilier.ma' },
  { m: 'CRI Casablanca', what: 'Centre Regional d Investissement de Casablanca-Settat: agence publique d accompagnement des investisseurs.', src: 'https://casainvest.ma/contact' },
  { m: 'CRI Rabat', what: 'Centre Regional d Investissement de Rabat-Sale-Kenitra: agence publique d accompagnement des investisseurs.', src: 'https://www.rabatinvest.ma' },
  { m: 'Groupe Addoha', what: 'Groupe Addoha, developpement immobilier au Maroc (logement economique et moyen standing).', src: 'https://www.groupeaddoha.com' },
  { m: 'Eagle Hills', what: 'Developpeur immobilier d Abu Dhabi actif au Maroc (acquisition du Four Seasons Marrakech, Four Seasons Essaouira).', src: 'https://www.eaglehills.com' },
  { m: 'Mediterrania', what: 'Fonds de private equity (Malte / Maroc) lancant un fonds immobilier de 380 millions de dirhams pour Casablanca.', src: 'https://mcapitalp.com' },
  { m: 'Macan', what: 'Developpeur belge; macan.group est son site, sans confirmation de l entite marocaine dans ce que nous avons lu.', src: 'https://www.macan.group' },
  { m: 'Arena', what: 'Residences de luxe brandees Elie Saab a Casablanca (ELIE SAAB Casablanca Art of Living), portees par Ektar.', src: 'https://eliesaab-casablanca.artofliving.ma' },
  { m: 'CGI', what: 'Compagnie Generale Immobiliere, developpement immobilier au Maroc; ses pages refusent nos lectures, rien de plus n est affirme.', src: 'https://cgi.ma' },
];
function factFor(company) {
  const c = String(company || '').toLowerCase();
  return FACTS.find((f) => c.includes(f.m.toLowerCase())) || null;
}

function sectorOffer(sector) {
  return OFFER[sector] || OFFER.default;
}

export function buildPartnerFile(lead, findings) {
  const own = findings.filter((f) => f.org && lead.company && String(f.org).toLowerCase().includes(String(lead.company).toLowerCase().split(' ')[0]));
  const f = own[0] || null;
  const src = f ? f.source_url : (lead.source_url || '');
  const srcName = f ? (f.source_name || '') : '';
  const summary = f ? (f.summary || '') : (lead.notes || '');
  const fact = factFor(lead.company);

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
    who: (fact ? fact.what : (summary ? summary.slice(0, 900) : 'Nothing sourced yet on what this company builds or funds.')),
    whoSource: fact ? fact.src : src,
    whoSourceName: srcName,
    decider: 'Not published in what we hold. No name is asserted here: the only acceptable source is the company itself naming the person and the title.',
    coming: f ? ('Signal: ' + String(f.title || '').slice(0, 200) + (f.published_at ? ' (' + String(f.published_at).slice(0, 10) + ')' : '')) : 'No dated signal stored for this counterparty yet.',
    offer: offerFor(lead.company, lead.sector),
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
