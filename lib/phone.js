// A number a person might dial has to read like a number. Grouped by country, never one long run of digits.
const GROUPS = {
  '212': [3, 3, 2, 2], '971': [2, 3, 4], '966': [2, 3, 4], '973': [4, 4], '965': [4, 4],
  '974': [4, 4], '968': [4, 4], '33': [1, 2, 2, 2, 2], '44': [4, 3, 4], '352': [3, 3, 3],
  '20': [2, 4, 4], '221': [2, 3, 2, 2], '225': [2, 2, 2, 2],
};

export function formatPhone(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const plus = s.startsWith('+') || s.startsWith('00');
  let digits = s.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (!plus && digits.length > 10) return s; // not clearly international, leave as given
  const codes = Object.keys(GROUPS).sort((a, b) => b.length - a.length);
  const code = codes.find((c) => digits.startsWith(c));
  if (!code) return plus ? '+' + digits : s;
  let rest = digits.slice(code.length);
  const groups = GROUPS[code];
  const parts = [];
  for (const g of groups) {
    if (!rest.length) break;
    parts.push(rest.slice(0, g));
    rest = rest.slice(g);
  }
  if (rest) parts.push(rest);
  return '+' + code + ' ' + parts.join(' ');
}
