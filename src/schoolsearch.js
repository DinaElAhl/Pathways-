// Finding a school by name when someone signs up. Forgiving on purpose: capitals, accents, spaces
// ("Green Land" and "Greenland"), Arabic letter forms (أ إ آ ا, ة ه, ى ي), "the"/"school"/"مدرسة",
// and one or two typing mistakes all still find the school.

const AR = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ة': 'ه', 'ى': 'ي', 'ؤ': 'و', 'ئ': 'ي' };
// Words that say nothing about which school it is.
const FILLER = new Set(['the', 'of', 'and', 'school', 'schools', 'international', 'intl', 'language', 'languages', 'lang',
  'ecole', 'lycee', 'mdrsh', 'مدرسه', 'مدارس', 'دوليه', 'الدوليه', 'لغات', 'اللغات', 'ال', 'و']);

export function norm(s) {
  return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '').toLowerCase()
    .replace(/[أإآٱةىؤئ]/g, ch => AR[ch]).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
export function tokens(s) {
  return norm(s).split(' ').filter(Boolean)
    .map(t => (t.length > 4 && t.startsWith('ال') ? t.slice(2) : t))
    .filter(t => !FILLER.has(t));
}
// Edit distance with an early stop: true when a and b differ by at most max letters.
function near(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < best) best = cur[j];
    }
    if (best > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}
function tokenHit(q, words) {
  const max = q.length >= 8 ? 2 : q.length >= 4 ? 1 : 0;
  return words.some(w => w.startsWith(q) || (q.length >= 3 && w.includes(q)) || (max && (near(q, w, max) || near(q, w.slice(0, q.length), max))));
}
// How well a school matches what was typed: 0 no match, higher is better. An empty search matches everything.
export function matchScore(query, s) {
  const q = tokens(query);
  if (!q.length) return norm(query) ? 0 : 1;
  const nameW = [...tokens(s.name), ...tokens(s.alt)], cityW = tokens(s.city);
  const cq = q.join('');
  const names = [tokens(s.name).join(''), tokens(s.alt).join('')].filter(Boolean);
  if (names.some(n => n.includes(cq))) return 4;
  if (cq.length >= 5 && names.some(n => near(cq, n, cq.length >= 8 ? 2 : 1) || near(cq, n.slice(0, cq.length), 1))) return 3;
  if (q.every(t => tokenHit(t, nameW))) return 2;
  // Some words found in the name and the rest in the city ("Greenland Zayed").
  if (q.some(t => tokenHit(t, nameW)) && q.every(t => tokenHit(t, nameW) || tokenHit(t, cityW))) return 1;
  return 0;
}
// Best matches first; a school in the city typed above comes first among equals.
export function findSchools(query, list, city = '', max = 20) {
  const c = tokens(city).join('');
  return (list || []).map(s => ({ s, m: matchScore(query, s) })).filter(x => x.m > 0)
    .map(x => ({ ...x, inCity: c && tokens(x.s.city).join('').includes(c) ? 1 : 0 }))
    .sort((a, b) => b.m - a.m || b.inCity - a.inCity || String(a.s.name).localeCompare(String(b.s.name)))
    .slice(0, max).map(x => x.s);
}
// A school code is 6 to 8 letters and numbers with no spaces (the app makes 6).
export const looksLikeCode = v => /^[A-Za-z0-9]{6,8}$/.test(String(v || '').trim());
