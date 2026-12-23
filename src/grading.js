/* Fair grading: one set of rules used by the gradebook, progress pages, report cards and transcripts.
   - Work that is handed in but not marked yet does not count.
   - Work never handed in counts as zero only after its due date, and only if the teacher did not excuse it.
   - Excused work does not count at all.
   - Draft (unpublished) work never counts: students cannot see it.
   - A school can give each type of work a share of the grade (percentages). Types with nothing counted yet are
     skipped and the others are scaled up, so an empty type never pulls a student down.
   - Support and extension versions share the main rubric and total, so a mark means the same for everyone.
   - An exception lets a teacher give a student extra marks on one piece of work, up to the school's limit, with a
     reason only staff can read. The course percentage never goes above 100. */

export const CATS = ['homework', 'classwork', 'quiz', 'participation', 'exam'];
export const DEFAULT_WEIGHTS = { homework: 20, classwork: 20, quiz: 30, participation: 10, exam: 20 };
export const MAX_EXTRA_CAP = 25;

export const catOf = a => (a && CATS.includes(a.category)) ? a.category : (a && a.type === 'quiz' ? 'quiz' : 'homework');

// The school's grading setup, with safe defaults. Schools that never set it keep "every mark by its points".
export function schoolGrading(school) {
  const g = (school && school.grading) || {};
  const w = cleanWeights(g.w);
  return {
    mode: g.mode === 'weights' && w ? 'weights' : 'points',
    w: w || { ...DEFAULT_WEIGHTS },
    teacherEdit: g.teacherEdit === true,
    extraCap: Math.max(0, Math.min(MAX_EXTRA_CAP, Number.isFinite(Number(g.extraCap)) ? Number(g.extraCap) : 10))
  };
}
// Weights must be whole numbers 0-100 that add up to 100.
export function cleanWeights(w) {
  if (!w || typeof w !== 'object') return null;
  const out = {}; let sum = 0;
  for (const k of CATS) { const v = Math.round(Number(w[k]) || 0); if (v < 0 || v > 100) return null; out[k] = v; sum += v; }
  return sum === 100 ? out : null;
}
// The weights a course uses: its own (only if the school lets teachers change them), else the school's.
export function weightsFor(course, school) {
  const g = schoolGrading(school);
  if (g.mode !== 'weights') return null;
  const own = g.teacherEdit && course ? cleanWeights(course.weights) : null;
  return own || g.w;
}
// Highest mark allowed on a piece of work: its points, plus the school's extra share when an exception is ticked.
export function maxMark(a, exception, school) {
  const p = Number(a && a.points) || 0;
  return exception ? Math.floor(p * (1 + schoolGrading(school).extraCap / 100) * 10) / 10 : p;
}

// One piece of work for one student: what it counts as.
export function itemState(a, sub, asOf) {
  const poss = Number(a.points) || 0;
  if (sub && sub.status === 'excused') return { k: 'excused' };
  if (sub && sub.status === 'marked') return { k: 'marked', got: Math.max(0, Number(sub.score) || 0), poss, extra: sub.exception === true };
  if (sub) return { k: 'waiting' };
  if (a.due && asOf > a.due) return { k: 'missing', got: 0, poss };
  return { k: 'notdue' };
}

/* A student's result in one course.
   assigns: the course's assignments; subs: this student's submissions (any course is fine);
   opts: { asOf: 'YYYY-MM-DD' (missing is judged against this day), weights: null for points, from/to: optional term dates }
   Returns { pct (0-100 or null when nothing counts yet), cats, marked, missing, excused, waiting, extra } */
export function courseResult(assigns, subs, opts = {}) {
  const asOf = opts.asOf || new Date().toISOString().slice(0, 10);
  const inTerm = a => { const d = a.due || ''; if (!opts.from && !opts.to) return true; return !d || ((!opts.from || d >= opts.from) && (!opts.to || d <= opts.to)); };
  const cats = Object.fromEntries(CATS.map(c => [c, { got: 0, poss: 0 }]));
  const r = { marked: 0, missing: 0, excused: 0, waiting: 0, extra: 0, cats };
  for (const a of assigns) {
    if (a.published === false || !inTerm(a)) continue;
    const st = itemState(a, subs.find(x => x.assignmentId === a.id), asOf);
    if (st.k === 'excused') { r.excused++; continue; }
    if (st.k === 'waiting') { r.waiting++; continue; }
    if (st.k === 'notdue') continue;
    if (st.k === 'missing') r.missing++; else r.marked++;
    if (st.extra) r.extra++;
    const c = cats[catOf(a)]; c.got += st.got; c.poss += st.poss;
  }
  for (const c of CATS) cats[c].pct = cats[c].poss ? Math.min(100, cats[c].got / cats[c].poss * 100) : null;
  const w = opts.weights;
  let p = null;
  if (w) {
    let num = 0, den = 0;
    for (const c of CATS) if (cats[c].pct !== null && (w[c] || 0) > 0) { num += w[c] * cats[c].pct; den += w[c]; }
    p = den ? num / den : null;
  } else {
    let got = 0, poss = 0;
    for (const c of CATS) { got += cats[c].got; poss += cats[c].poss; }
    p = poss ? got / poss * 100 : null;
  }
  r.pct = p === null ? null : Math.min(100, Math.round(p));
  return r;
}
// Average of course percentages (each course counts the same); null when no course has a mark yet.
export function averageOf(results) {
  const v = results.map(x => x && x.pct).filter(x => x !== null && x !== undefined);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}
