// A number a person might dial has to read like a number, grouped by country, never one long run of digits.
const GROUPS = {
  '212': [3, 2, 2, 2], '971': [2, 3, 4], '966': [2, 3, 4], '973': [4, 4], '965': [4, 4],
  '974': [4, 4], '968': [4, 4], '33': [1, 2, 2, 2, 2], '44': [4, 3, 3], '352': [3, 3, 3],
  '20': [2, 4, 4], '221': [2, 3, 2, 2], '225': [2, 2, 2, 2], '39': [3, 3, 4], '34': [3, 3, 3],
};

export function formatPhone(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  let digits = s.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  const codes = Object.keys(GROUPS).sort((a, b) => b.length - a.length);
  const code = codes.find((c) => digits.startsWith(c));
  if (!code) return s.startsWith('+') ? s : (digits.length >= 9 ? '+' + digits : s);
  let rest = digits.slice(code.length);
  const groups = GROUPS[code];
  const expected = groups.reduce((a, b) => a + b, 0);
  const parts = [];
  if (rest.length === expected) {
    for (const g of groups) { parts.push(rest.slice(0, g)); rest = rest.slice(g); }
  } else {
    // Unknown length: keep the country code clear, then read the rest in fours.
    while (rest.length > 4) { parts.push(rest.slice(0, 4)); rest = rest.slice(4); }
    if (rest) parts.push(rest);
  }
  return '+' + code + ' ' + parts.join(' ');
}
