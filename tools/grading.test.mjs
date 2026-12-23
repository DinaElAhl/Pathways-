import * as G from '../src/grading.js';
let n = 0, f = 0; const ok = (c, m) => { n++; if (!c) { f++; console.log('FAIL', m); } };
const A = (id, cat, pts, due, extra = {}) => ({ id, category: cat, points: pts, due, ...extra });
const as = [A('h1', 'homework', 10, '2026-12-01'), A('h2', 'homework', 10, '2026-12-30'), A('q1', 'quiz', 20, '2026-12-05', { type: 'quiz', category: undefined }), A('e1', 'exam', 50, '2026-12-10'), A('d1', 'homework', 10, '2026-12-01', { published: false }), A('p1', 'participation', 10, '')];
const sub = (aid, o) => ({ assignmentId: aid, ...o });
// 1. points mode, unmarked doesn't count, not-due doesn't count, draft doesn't count, missing counts 0
let r = G.courseResult(as, [sub('h1', { status: 'marked', score: 8 }), sub('q1', { status: 'submitted' })], { asOf: '2026-12-23', weights: null });
ok(r.pct === Math.round(8 / 60 * 100), 'points: h1 8/10 + e1 missing 0/50 => ' + r.pct); ok(r.missing === 1 && r.waiting === 1 && r.marked === 1, 'counts ' + JSON.stringify(r));
// 2. excused leaves it out
r = G.courseResult(as, [sub('h1', { status: 'marked', score: 8 }), sub('e1', { status: 'excused', score: null })], { asOf: '2026-12-23', weights: null });
ok(r.pct === Math.round(8 / 30 * 100) && r.excused === 1 && r.missing === 1, 'excused ' + r.pct);
// 3. before due date, nothing missing
r = G.courseResult(as, [], { asOf: '2026-11-01', weights: null }); ok(r.pct === null, 'nothing counts yet');
// 4. weights: empty types skipped and rescaled
const W = { homework: 20, classwork: 20, quiz: 30, participation: 10, exam: 20 };
r = G.courseResult(as, [sub('h1', { status: 'marked', score: 10 }), sub('q1', { status: 'marked', score: 10 }), sub('e1', { status: 'excused', score: null })], { asOf: '2026-12-23', weights: W });
ok(r.pct === Math.round((20 * 100 + 30 * 50) / 50), 'weights rescale => ' + r.pct);
// 5. exception extra marks capped at 100 per type and overall
r = G.courseResult([A('x', 'homework', 10, '2026-12-01')], [sub('x', { status: 'marked', score: 12, exception: true })], { asOf: '2026-12-23', weights: null });
ok(r.pct === 100 && r.extra === 1, 'cap 100 ' + r.pct);
// 6. quiz type defaults
ok(G.catOf({ type: 'quiz' }) === 'quiz' && G.catOf({ type: 'task' }) === 'homework' && G.catOf({ category: 'exam' }) === 'exam', 'catOf');
// 7. weights validation
ok(G.cleanWeights(W) && !G.cleanWeights({ ...W, exam: 25 }) && !G.cleanWeights({ ...W, exam: -5, quiz: 55 }), 'cleanWeights');
// 8. school grading defaults and teacher override
ok(G.schoolGrading(null).mode === 'points' && G.schoolGrading(null).extraCap === 10, 'defaults');
const sch = { grading: { mode: 'weights', w: W, teacherEdit: false, extraCap: 20 } };
ok(G.weightsFor({ weights: { ...W, quiz: 40, exam: 10 } }, sch).quiz === 30, 'teacher override ignored when not allowed');
ok(G.weightsFor({ weights: { ...W, quiz: 40, exam: 10 } }, { grading: { ...sch.grading, teacherEdit: true } }).quiz === 40, 'teacher override used');
ok(G.weightsFor({}, { grading: { mode: 'points', w: W } }) === null, 'points mode -> null');
ok(G.maxMark({ points: 7 }, true, sch) === 8.4 && G.maxMark({ points: 7 }, false, sch) === 7, 'maxMark ' + G.maxMark({ points: 7 }, true, sch));
ok(G.schoolGrading({ grading: { extraCap: 90 } }).extraCap === 25, 'cap clamp');
// 9. same total for versions: support vs extension students with same score get same pct
const v = [A('t', 'homework', 20, '2026-12-01', { versions: { support: 's', extension: 'e' } })];
ok(G.courseResult(v, [sub('t', { status: 'marked', score: 15, extraGoal: true })], { asOf: '2026-12-23' }).pct === G.courseResult(v, [sub('t', { status: 'marked', score: 15, extraGoal: false })], { asOf: '2026-12-23' }).pct, 'extra goal never changes mark');
// 10. term window
r = G.courseResult(as, [sub('h1', { status: 'marked', score: 5 })], { asOf: '2026-12-23', from: '2026-12-01', to: '2026-12-02' }); ok(r.pct === 50, 'term ' + r.pct);
// 11. average of courses
ok(G.averageOf([{ pct: 80 }, { pct: null }, { pct: 61 }]) === 71 && G.averageOf([]) === null, 'average');
console.log(`${n - f}/${n} grading checks pass`); process.exit(f ? 1 : 0);
