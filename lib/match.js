// Finding a counterparty in the pipeline from an order typed in Latin or Arabic script,
// with or without the legal suffix, in any case. No fuzzy guessing beyond the name itself.

const SUFFIX = new Set(['sa', 'sarl', 'sas', 'sasu', 'spa', 'srl', 'plc', 'ltd', 'limited', 'llc', 'inc', 'gmbh',
  'ag', 'group', 'groupe', 'holding', 'corp', 'co', 'company', 'cie', 'et', 'and', 'de', 'du', 'des', 'la', 'le',
  'les', 'the', 'of', 'with', 'pour', 'for']);

const AR2LAT = { 'ا': 'a', 'أ': 'a', 'إ': 'a', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 't', 'ج': 'j', 'ح': 'h', 'خ': 'k',
  'د': 'd', 'ذ': 'd', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a',
  'غ': 'g', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y', 'ى': 'y',
  'ة': 'h', 'ء': '', 'ئ': 'y', 'ؤ': 'w' };

// How Arabic writes Latin letters when spelling an acronym: CGI -> سي جي آي
const LETTER_NAMES = { 'سي': 'c', 'جي': 'g', 'آي': 'i', 'اي': 'i', 'بي': 'b', 'دي': 'd', 'إي': 'e', 'اي ': 'e',
  'إف': 'f', 'اف': 'f', 'إتش': 'h', 'كاي': 'k', 'إل': 'l', 'إم': 'm', 'إن': 'n', 'أن': 'n', 'أو': 'o', 'بي ': 'p',
  'كي': 'q', 'آر': 'r', 'ار': 'r', 'إس': 's', 'اس': 's', 'تي': 't', 'يو': 'u', 'في': 'v', 'دبليو': 'w',
  'إكس': 'x', 'اكس': 'x', 'واي': 'y', 'زد': 'z', 'أر': 'r' };

export function normalize(s) {
  return String(s || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function latinize(s) {
  let out = '';
  for (const ch of s) out += AR2LAT[ch] !== undefined ? AR2LAT[ch] : ch;
  return out;
}

function skeleton(s) {
  return latinize(normalize(s))
    .replace(/ph/g, 'f')
    .replace(/c/g, 'k')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/[aeiouwh\s]/g, '');
}

// Acronyms typed in Arabic letter names become the Latin letters they spell.
function expandLetterNames(tokens) {
  return tokens.map((t) => (LETTER_NAMES[t] !== undefined ? LETTER_NAMES[t] : t));
}

export function scoreLead(company, text) {
  const rawTokens = normalize(text).split(' ').filter(Boolean);
  const tTokens = expandLetterNames(rawTokens);
  const joined = tTokens.join(' ');
  const letters = rawTokens.map((t) => (LETTER_NAMES[t] !== undefined ? LETTER_NAMES[t] : (/^[a-z]$/.test(t) ? t : ''))).join('');
  const cTokens = normalize(company).split(' ').filter((w) => w.length > 1 && !SUFFIX.has(w));
  let score = 0;
  const cFull = normalize(company);
  if (cFull && joined.includes(cFull)) score += 6;
  for (const w of cTokens) {
    if (tTokens.includes(w)) score += w.length >= 4 ? 3 : 2;
    else if (w.length >= 4 && tTokens.some((x) => x.length >= 4 && (x.startsWith(w.slice(0, 4)) || w.startsWith(x.slice(0, 4))))) score += 1;
  }
  // An acronym, typed in Latin or spelled out in Arabic letter names (CGI -> سي جي آي)
  const acronym = cTokens.map((w) => w[0]).join('');
  if (acronym.length >= 2 && acronym.length <= 5 && tTokens.includes(acronym)) score += 4;
  if (letters.length >= 2 && letters.length <= 5 && (letters === acronym || letters === cTokens[0])) score += 5;
  // Same name in the other script: compare consonant skeletons token by token (ماكان / Macan)
  const cSkeletons = cTokens.map((w) => skeleton(w)).filter((w) => w.length >= 3);
  for (const t of rawTokens) {
    const ts = skeleton(t);
    if (ts.length < 3) continue;
    if (cSkeletons.some((cs) => cs === ts || (ts.length >= 4 && cs.length >= 4 && (cs.startsWith(ts) || ts.startsWith(cs))))) { score += 3; break; }
  }
  return score;
}

export function pickLead(leads, text) {
  let best = null;
  let bestScore = 0;
  for (const l of leads || []) {
    const s = scoreLead(l.company, text);
    if (s > bestScore) { bestScore = s; best = l; }
  }
  return bestScore >= 2 ? best : null;
}
