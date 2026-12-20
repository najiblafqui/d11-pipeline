// Where a lead actually comes from. Every source here is the official page of a named
// organisation - a developer, a fund, an investment agency, a public buyer - so each item
// it returns carries an entity and a verifiable official address (its own site).
// News feeds are not listed: a headline is a signal, never a lead.

export const COUNTERPARTY_SOURCES = [
  { name: 'Groupe Addoha', country: 'Maroc', sector: 'Developpement immobilier', official: 'groupeaddoha.com',
    pages: ['https://www.groupeaddoha.com/fr/nos-projets/'], contact: 'https://www.groupeaddoha.com/fr/contact/' },
  { name: 'Alliances Immobilier', country: 'Maroc', sector: 'Immobilier haut standing', official: 'alliances.co.ma',
    pages: ['https://www.alliances.co.ma/'], contact: 'https://www.alliances.co.ma/' },
  { name: 'Palmeraie Developpement', country: 'Maroc', sector: 'Developpement immobilier', official: 'pdev.ma',
    pages: ['https://www.pdev.ma/fr'], contact: 'https://www.pdev.ma/fr' },
  { name: 'CGI — Compagnie Generale Immobiliere', country: 'Maroc', sector: 'Developpement immobilier', official: 'cgi.ma',
    pages: ['https://www.cgi.ma/'], contact: 'https://www.cgi.ma/' },
  { name: 'Eagle Hills', country: 'Emirats', sector: 'Developpement immobilier', official: 'eaglehills.com',
    pages: ['https://www.eaglehills.com/'], contact: 'https://www.eaglehills.com/contact' },
  { name: 'Mediterrania Capital Partners', country: 'Maroc / Malta', sector: 'Fonds d investissement', official: 'mcapitalp.com',
    pages: ['https://www.mcapitalp.com/'], contact: 'https://www.mcapitalp.com/contact/' },
  { name: 'AMIC — investisseurs en capital', country: 'Maroc', sector: 'Annuaire de fonds', kind: 'directory', official: 'amic.org.ma',
    pages: ['https://amic.org.ma/membres/'], contact: 'https://amic.org.ma/' },
  { name: 'CRI Casablanca-Settat', country: 'Maroc', sector: 'Agence regionale d investissement', kind: 'institution', official: 'casainvest.ma',
    pages: ['https://casainvest.ma/fr'], contact: 'https://casainvest.ma/fr/contact' },
  { name: 'CRI Rabat-Sale-Kenitra', country: 'Maroc', sector: 'Agence regionale d investissement', kind: 'institution', official: 'rabatinvest.ma',
    pages: ['https://www.rabatinvest.ma/'], contact: 'https://www.rabatinvest.ma/' },
  { name: 'Marches publics — portail officiel', country: 'Maroc', sector: 'Acheteurs publics', kind: 'tender', official: 'marchespublics.gov.ma',
    pages: ['https://www.marchespublics.gov.ma/?lang=fr'], contact: 'https://www.marchespublics.gov.ma/' },
];
