// The second track: investment funds, not developers.
// A candidate site is only a lead. It becomes a record when its own page names the fund, its country
// and its mandate. Nothing here asserts access, a relationship or reach.

export const FUND_SOURCES = [
  // GCC sovereign investors and their real-estate arms
  { name: 'Mubadala Investment Company', country: 'UAE', category: 'sovereign', track: 'sovereign', group: 'GCC sovereign', site: 'https://www.mubadala.com' },
  { name: 'Abu Dhabi Investment Authority', track: 'sovereign', group: 'GCC sovereign', country: 'UAE', category: 'sovereign', site: 'https://www.adia.ae' },
  { name: 'ADQ', track: 'sovereign', group: 'GCC sovereign', country: 'UAE', category: 'sovereign', site: 'https://www.adq.ae' },
  { name: 'Investment Corporation of Dubai', track: 'sovereign', group: 'GCC sovereign', country: 'UAE', category: 'sovereign', site: 'https://www.icd.gov.ae' },
  { name: 'Qatar Investment Authority', track: 'sovereign', group: 'GCC sovereign', country: 'Qatar', category: 'sovereign', site: 'https://www.qia.qa' },
  { name: 'Public Investment Fund', track: 'sovereign', group: 'GCC sovereign', country: 'Saudi Arabia', category: 'sovereign', site: 'https://www.pif.gov.sa' },
  { name: 'ROSHN Group', track: 'sovereign', group: 'GCC sovereign', country: 'Saudi Arabia', category: 'sovereign developer', site: 'https://www.roshn.sa' },
  { name: 'Kuwait Investment Authority', track: 'sovereign', group: 'GCC sovereign', country: 'Kuwait', category: 'sovereign', site: 'https://www.kia.gov.kw' },
  { name: 'Wafra', track: 'sovereign', group: 'GCC sovereign', country: 'Kuwait / USA', category: 'sovereign', site: 'https://www.wafra.com' },
  { name: 'Oman Investment Authority', track: 'sovereign', group: 'GCC sovereign', country: 'Oman', category: 'sovereign', site: 'https://www.oia.gov.om' },
  { name: 'Mumtalakat', track: 'sovereign', group: 'GCC sovereign', country: 'Bahrain', category: 'sovereign', site: 'https://www.mumtalakat.bh' },

  // Funds that deploy into Moroccan and African real estate
  { name: 'Africa50', track: 'private', group: 'Africa / international funds', country: 'Morocco / pan-African', category: 'infrastructure fund', site: 'https://www.africa50.com' },
  { name: 'Actis', track: 'private', group: 'Africa / international funds', country: 'United Kingdom', category: 'private equity', site: 'https://www.act.is' },
  { name: 'Helios Investment Partners', track: 'private', group: 'Africa / international funds', country: 'United Kingdom / Africa', category: 'private equity', site: 'https://www.heliosinvestment.com' },
  { name: 'Africa Finance Corporation', track: 'private', group: 'Africa / international funds', country: 'Nigeria / pan-African', category: 'development finance', site: 'https://www.africafc.org' },
  { name: 'Meridiam', track: 'private', group: 'Africa / international funds', country: 'France', category: 'infrastructure fund', site: 'https://www.meridiam.com' },
  { name: 'STOA Infra & Energy', track: 'private', group: 'Africa / international funds', country: 'France / Africa', category: 'infrastructure fund', site: 'https://www.stoa.co' },
  { name: 'Mediterrania Capital Partners', track: 'private', group: 'Morocco / diaspora', country: 'Malta / Morocco', category: 'private equity', site: 'https://mcapitalp.com' },
  { name: 'Kasada Capital Management', track: 'private', group: 'Morocco / diaspora', country: 'Qatar / France / Morocco', category: 'hospitality fund', site: 'https://www.kasada.com' },

  // Moroccan and North African funds and holdings near his market
  { name: 'CDG Invest', track: 'private', group: 'Morocco / diaspora', country: 'Morocco', category: 'Moroccan investment', site: 'https://www.cdginvest.ma' },
  { name: 'Al Mada', track: 'private', group: 'Morocco / diaspora', country: 'Morocco', category: 'Moroccan holding', site: 'https://www.almada.ma' },
  { name: 'Wafa Gestion', track: 'private', group: 'Morocco / diaspora', country: 'Morocco', category: 'Moroccan asset manager', site: 'https://www.wafagestion.com' },
  { name: 'Outlierz Ventures', track: 'private', group: 'Morocco / diaspora', country: 'Morocco', category: 'venture capital', site: 'https://www.outlierz.ventures' },
  { name: 'Maroc Numeric Fund', track: 'private', group: 'Morocco / diaspora', country: 'Morocco', category: 'venture capital', site: 'https://www.marocnumericfund.com' },
  { name: 'Saham', track: 'private', group: 'Morocco / diaspora', country: 'Morocco', category: 'Moroccan holding', site: 'https://www.saham.ma' },
  { name: 'African Development Bank', track: 'private', group: 'Africa / international funds', country: 'Cote d Ivoire / pan-African', category: 'development finance', site: 'https://www.afdb.org' },
  // Private capital: the ones who decide on their own. Morocco and the diaspora first.
  { name: 'Ekuity Capital', country: 'Morocco', category: 'private equity', track: 'private', group: 'Morocco / diaspora', site: 'https://www.ekuity.com' },
  { name: 'Azur Innovation Management', country: 'Morocco', category: 'private equity', track: 'private', group: 'Morocco / diaspora', site: 'https://www.azurinnovation.com' },
  { name: 'Aksal Group', country: 'Morocco', category: 'family holding', track: 'private', group: 'Morocco / diaspora', site: 'https://www.aksal.com' },
  { name: 'Ynna Holding', country: 'Morocco', category: 'family holding', track: 'private', group: 'Morocco / diaspora', site: 'https://www.ynna.ma' },
  { name: 'Palmeraie Industries', country: 'Morocco', category: 'family holding', track: 'private', group: 'Morocco / diaspora', site: 'https://www.palmeraieindustries.com' },
  { name: 'Zellidja', country: 'Morocco', category: 'family holding', track: 'private', group: 'Morocco / diaspora', site: 'https://www.zellidja.ma' },
  { name: 'Daba Finance', country: 'Morocco / diaspora', category: 'investment platform', track: 'private', group: 'Morocco / diaspora', site: 'https://www.dabafinance.com' },

  // Gulf family offices and private groups
  { name: 'Al Futtaim Group', country: 'UAE', category: 'family holding', track: 'private', group: 'Gulf family offices', site: 'https://www.alfuttaim.com' },
  { name: 'Al Ghurair Investment', country: 'UAE', category: 'family holding', track: 'private', group: 'Gulf family offices', site: 'https://www.alghurair.com' },
  { name: 'Al Habtoor Group', country: 'UAE', category: 'family holding', track: 'private', group: 'Gulf family offices', site: 'https://www.habtoor.com' },
  { name: 'Olayan Financing Company', country: 'Saudi Arabia', category: 'family holding', track: 'private', group: 'Gulf family offices', site: 'https://www.olayan.com' },
  { name: 'Al Faisaliah Group', country: 'Saudi Arabia', category: 'family holding', track: 'private', group: 'Gulf family offices', site: 'https://www.alfaisaliah.com' },
  { name: 'Al Dabbagh Group', country: 'Saudi Arabia', category: 'family holding', track: 'private', group: 'Gulf family offices', site: 'https://www.aldabbagh.com' },
  { name: 'SEDCO Holding', country: 'Saudi Arabia', category: 'family office', track: 'private', group: 'Gulf family offices', site: 'https://www.sedco.com.sa' },
  { name: 'Alghanim Industries', country: 'Kuwait', category: 'family holding', track: 'private', group: 'Gulf family offices', site: 'https://www.alghanim.com' },
  { name: 'Kanoo Group', country: 'Bahrain / UAE', category: 'family holding', track: 'private', group: 'Gulf family offices', site: 'https://www.kanoo.com' },
  { name: 'Gulf Islamic Investments', country: 'UAE', category: 'private real estate fund', track: 'private', group: 'Gulf family offices', site: 'https://www.gii.ae' },
  { name: 'Al Nowais Investments', country: 'UAE', category: 'family holding', track: 'private', group: 'Gulf family offices', site: 'https://www.alnowais.com' },

  // European private funds and family offices
  { name: 'M7 Real Estate', country: 'United Kingdom', category: 'private real estate fund', track: 'private', group: 'Europe', site: 'https://www.m7re.com' },
  { name: 'Europa Capital', country: 'United Kingdom', category: 'private real estate fund', track: 'private', group: 'Europe', site: 'https://www.europacapital.com' },
  { name: 'Henderson Park', country: 'United Kingdom', category: 'private real estate fund', track: 'private', group: 'Europe', site: 'https://www.hendersonpark.com' },
  { name: 'Aermont Capital', country: 'United Kingdom', category: 'private real estate fund', track: 'private', group: 'Europe', site: 'https://www.aermont.com' },
  { name: 'Wendel', country: 'France', category: 'family investment company', track: 'private', group: 'Europe', site: 'https://www.wendelgroup.com' },
  { name: 'Cromwell Property Group', country: 'Europe / Australia', category: 'private real estate fund', track: 'private', group: 'Europe', site: 'https://www.cromwellpropertygroup.com' },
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
