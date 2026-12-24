// Quiz question types and marking, kept apart from the screens so they can be tested on their own.
// A question is { q, options, kind? }:
//   multiple choice / true-false: options = choices, key = index of the right one
//   short answer / fill in the blank: options = [], key = "answer" or "answer|other accepted answer"
//   matching (kind 'match'): left = prompts, options = answers; key = "i,j,k" (the option for each prompt)
//   ordering (kind 'order'): options = items as shown; key = "i,j,k" (option indexes in the right order)
// Matching and ordering give part marks: each prompt or position counts equally.
export const kindOf = q => q && (q.kind === 'match' || q.kind === 'order') ? q.kind : (q && q.options && q.options.length ? 'mc' : 'short');
const norm = s => String(s ?? '').trim().toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة(?=\s|$)/g, 'ه').replace(/\s+/g, ' ');
const list = s => String(s ?? '').split(',').map(x => x.trim()).filter(x => x !== '').map(Number);
// 0..1 for one question
export function credit(q, given, key) {
  const k = kindOf(q);
  if (key === undefined || key === null || key === '') return 0;
  if (k === 'mc') return Number(given) === Number(key) ? 1 : 0;
  if (k === 'short') { const g = norm(given); return g !== '' && String(key).split('|').some(a => norm(a) === g) ? 1 : 0; }
  const want = list(key), got = list(given);
  if (!want.length) return 0;
  let right = 0; want.forEach((w, i) => { if (got[i] === w) right++; });
  return right / want.length;
}
export function score(questions, answers, key, points) {
  const qs = questions || []; if (!qs.length || !key || !key.answers) return null;
  let sum = 0; qs.forEach((q, i) => { sum += credit(q, answers ? answers[i] : undefined, key.answers[i]); });
  return Math.round(sum / qs.length * (points || 0) * 10) / 10;
}
// Explanations for the questions a student got wrong, written into the mark's feedback.
export function whyText(questions, answers, key, label = 'Q') {
  if (!key || !key.why) return '';
  return (questions || []).map((q, i) => credit(q, answers ? answers[i] : undefined, key.answers[i]) < 1 && key.why[i] ? `${label}${i + 1}: ${key.why[i]}` : '').filter(Boolean).join(' · ').slice(0, 900);
}
// A steady, per-student order: the same student always sees the same order, different students differ.
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function order(n, seed) {
  const a = Array.from({ length: n }, (_, i) => i); let h = hash(String(seed)) || 1;
  for (let i = n - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// How many students got each question right (for the teacher's question report).
export function itemStats(questions, subs, key) {
  return (questions || []).map((q, i) => {
    let n = 0, sum = 0;
    (subs || []).forEach(s => { if (!s.answers || s.answers[i] === undefined) return; n++; sum += credit(q, s.answers[i], key && key.answers ? key.answers[i] : undefined); });
    return { n, pct: n ? Math.round(sum / n * 100) : null };
  });
}
