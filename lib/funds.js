// The second track: investment funds, not developers.
// A candidate site is only a lead. It becomes a record when its own page names the fund, its country
// and its mandate. Nothing here asserts access, a relationship or reach.

export const FUND_SOURCES = [
  // GCC sovereign investors and their real-estate arms
  { name: 'Mubadala Investment Company', country: 'UAE', category: 'sovereign', site: 'https://www.mubadala.com' },
  { name: 'Abu Dhabi Investment Authority', country: 'UAE', category: 'sovereign', site: 'https://www.adia.ae' },
  { name: 'ADQ', country: 'UAE', category: 'sovereign', site: 'https://www.adq.ae' },
  { name: 'Investment Corporation of Dubai', country: 'UAE', category: 'sovereign', site: 'https://www.icd.gov.ae' },
  { name: 'Qatar Investment Authority', country: 'Qatar', category: 'sovereign', site: 'https://www.qia.qa' },
  { name: 'Public Investment Fund', country: 'Saudi Arabia', category: 'sovereign', site: 'https://www.pif.gov.sa' },
  { name: 'ROSHN Group', country: 'Saudi Arabia', category: 'sovereign developer', site: 'https://www.roshn.sa' },
  { name: 'Kuwait Investment Authority', country: 'Kuwait', category: 'sovereign', site: 'https://www.kia.gov.kw' },
  { name: 'Wafra', country: 'Kuwait / USA', category: 'sovereign', site: 'https://www.wafra.com' },
  { name: 'Oman Investment Authority', country: 'Oman', category: 'sovereign', site: 'https://www.oia.gov.om' },
  { name: 'Mumtalakat', country: 'Bahrain', category: 'sovereign', site: 'https://www.mumtalakat.bh' },

  // Funds that deploy into Moroccan and African real estate
  { name: 'Africa50', country: 'Morocco / pan-African', category: 'infrastructure fund', site: 'https://www.africa50.com' },
  { name: 'Actis', country: 'United Kingdom', category: 'private equity', site: 'https://www.act.is' },
  { name: 'Helios Investment Partners', country: 'United Kingdom / Africa', category: 'private equity', site: 'https://www.heliosinvestment.com' },
  { name: 'Africa Finance Corporation', country: 'Nigeria / pan-African', category: 'development finance', site: 'https://www.africafc.org' },
  { name: 'Meridiam', country: 'France', category: 'infrastructure fund', site: 'https://www.meridiam.com' },
  { name: 'STOA Infra & Energy', country: 'France / Africa', category: 'infrastructure fund', site: 'https://www.stoa.co' },
  { name: 'Mediterrania Capital Partners', country: 'Malta / Morocco', category: 'private equity', site: 'https://mcapitalp.com' },
  { name: 'Kasada Capital Management', country: 'Qatar / France / Morocco', category: 'hospitality fund', site: 'https://www.kasada.com' },

  // Moroccan and North African funds and holdings near his market
  { name: 'CDG Invest', country: 'Morocco', category: 'Moroccan investment', site: 'https://www.cdginvest.ma' },
  { name: 'Al Mada', country: 'Morocco', category: 'Moroccan holding', site: 'https://www.almada.ma' },
  { name: 'Wafa Gestion', country: 'Morocco', category: 'Moroccan asset manager', site: 'https://www.wafagestion.com' },
  { name: 'Outlierz Ventures', country: 'Morocco', category: 'venture capital', site: 'https://www.outlierz.ventures' },
  { name: 'Maroc Numeric Fund', country: 'Morocco', category: 'venture capital', site: 'https://www.marocnumericfund.com' },
  { name: 'Saham', country: 'Morocco', category: 'Moroccan holding', site: 'https://www.saham.ma' },
  { name: 'African Development Bank', country: 'Cote d Ivoire / pan-African', category: 'development finance', site: 'https://www.afdb.org' },
];

// What we would put in front of each kind of fund. Only what we hold: assets with their owners and
// addresses, and the buyers and capital we can bring. No claim of access or of an existing relationship.
const OFFER = {
  sovereign: 'Moroccan real estate assets with their owners, their addresses and their numbers, so an allocation team can screen without travelling first.',
  'sovereign developer': 'Sites and local partners for Moroccan development, each with its ownership and its planning position stated.',
  'infrastructure fund': 'Moroccan and North African real estate and infrastructure assets with their owners and their addresses, plus the local partners needed to execute.',
  'private equity': 'Moroccan and North African real estate businesses and assets with their owners, their numbers and the local partner who can execute.',
  'development finance': 'Moroccan real estate assets with their ownership and their numbers, and the developers who can deliver them.',
  'hospitality fund': 'Moroccan hotel assets and operating partners, each with its address and its owner.',
  'Moroccan investment': 'Gulf buyers and capital for the assets they hold or fund, introduced one to one.',
  'Moroccan holding': 'Gulf buyers and capital for the assets they hold, introduced one to one.',
  'Moroccan asset manager': 'Gulf and diaspora capital for the vehicles it manages, with the buyer profile stated.',
  'venture capital': 'Gulf capital for the companies it backs, introduced one to one.',
};

export function offerFor(category) {
  return OFFER[category] || 'Moroccan real estate assets with their owners and addresses, and the buyers and capital we can bring to them.';
}
