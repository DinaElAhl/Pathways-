import { JSDOM } from 'jsdom';
import fs from 'fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection } from 'firebase/firestore';
import * as G from '/home/claude/fg/src/grading.js';
const P = 'demo-grading', S = 'sch1';
const html = fs.readFileSync('/home/claude/fg/public/index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { url: 'https://app.pathwayslearn.com/', pretendToBeVisual: true });
const w = dom.window;
w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} });
w.ROOTS_CONFIG = { files: false, firebase: { apiKey: 'demo-key', authDomain: 'x', projectId: P, appId: 'x' } };
for (const k of ['window', 'document', 'localStorage', 'sessionStorage', 'HTMLElement', 'Node', 'location', 'getComputedStyle', 'requestAnimationFrame', 'CustomEvent', 'Event', 'KeyboardEvent', 'history', 'innerWidth', 'matchMedia', 'scrollTo'])
  try { Object.defineProperty(globalThis, k, { value: k === 'window' ? w : (typeof w[k] === 'function' && !/^[A-Z]/.test(k) ? w[k].bind(w) : w[k]), configurable: true, writable: true }); } catch (e) {}
try { Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true }); } catch (e) {}
w.alert = () => {}; w.confirm = () => true; w.open = () => null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await sleep(150); } return false; };
const snap = (name, h) => fs.writeFileSync('/home/claude/tools/ui/snaps/' + name + '.html', h ?? root());
let n = 0, f = 0; const ok = (c, m) => { n++; if (!c) { f++; console.log('FAIL', m); } else console.log('ok  ', m); };
const $ = id => w.document.getElementById(id), root = () => w.document.getElementById('root').innerHTML, modalHtml = () => (w.document.getElementById('cvModal') || {}).innerHTML || '';
const setVal = (id, v) => { const el = $(id); if (!el) throw new Error('no #' + id); try { el.focus(); } catch (e) {} if (el.type === 'checkbox') el.checked = !!v; else el.value = v; };
const notes = []; const realSetTimeout = setTimeout;

// --- accounts in the auth emulator
const AU = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
async function mkUser(email) {
  const r = await fetch(`${AU}/accounts:signUp?key=demo-key`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'pass1234', returnSecureToken: true }) }).then(r => r.json());
  await fetch(`${AU}/projects/${P}/accounts:update`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ localId: r.localId, emailVerified: true }) });
  return r.localId;
}
const ids = {};
for (const k of ['admin', 'teach', 'yusuf', 'mona', 'omar']) ids[k] = await mkUser(k + '@demo.test');
{ const OW = 'VpkEMcuBcAMyOexNGE8plcFJDkm2';
  const r = await fetch(`${AU}/projects/${P}/accounts`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ localId: OW, email: 'owner@demo.test', password: 'pass1234', emailVerified: true }) }).then(r => r.json());
  ids.owner = r.localId || OW; }
for (const k of ['ulec', 'ustu']) ids[k] = await mkUser(k + '@demo.test');
const env = await initializeTestEnvironment({ projectId: P, firestore: { rules: fs.readFileSync('/home/claude/fg/firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
const W = { homework: 20, classwork: 20, quiz: 30, participation: 10, exam: 20 };
const past = '2026-12-01', future = '2027-03-01';
await env.withSecurityRulesDisabled(async c => {
  const db = c.firestore();
  const u = (k, d) => setDoc(doc(db, 'users', ids[k]), { schoolId: S, approved: true, name: d.name, email: k + '@demo.test', createdAt: new Date(), ...d });
  await u('admin', { role: 'admin', name: 'Mrs. Head', grade: 'Grade 5', class: 'A' }); await u('teach', { role: 'teacher', name: 'Mr. Teacher', grade: 'Grade 5', class: 'A' });
  await u('yusuf', { role: 'student', name: 'Yusuf Adel', grade: 'Grade 5', class: 'A' }); await u('mona', { role: 'student', name: 'Mona Ali', grade: 'Grade 5', class: 'A' }); await u('omar', { role: 'student', name: 'Omar Said', grade: 'Grade 5', class: 'A' });
  await u('owner', { role: 'admin', name: 'Roots Owner', schoolId: 'own1' });
  await setDoc(doc(db, 'schools', 'own1'), { name: 'Owner Test School', code: 'OWNR01', kind: 'school', grades: ['Grade 5'], classes: ['A'], status: 'active', createdBy: ids.owner });
  await setDoc(doc(db, 'schools', 'uni1'), { name: 'Secret Pending University', code: 'UNIV01', kind: 'university', grades: ['Year 1'], classes: ['General'], status: 'active', createdBy: ids.ulec });
  await setDoc(doc(db, 'users', ids.ulec), { schoolId: 'uni1', approved: true, name: 'Dr. Lecturer', email: 'ulec@demo.test', role: 'admin', grade: '', class: '', createdAt: new Date() });
  await setDoc(doc(db, 'schools', S), { name: 'Sample School', code: 'SAMPL1', kind: 'school', grades: ['Grade 5'], classes: ['A'], status: 'active', createdBy: ids.admin });
  await setDoc(doc(db, 'schools', S, 'courses', 'c1'), { title: 'Arabic Language', grade: 'Grade 5', class: 'A', teacherId: ids.teach, teacherName: 'Mr. Teacher', published: true, skills: ['Reading'] });
  const a = (id, d) => setDoc(doc(db, 'schools', S, 'assignments', id), { courseId: 'c1', grade: 'Grade 5', class: 'A', type: 'task', questions: [], published: true, rubric: [], skill: '', versions: {}, unit: '', instructions: 'Do it', ...d, dueKey: d.due || '9999-12-31' });
  await a('hw1', { title: 'Homework 1', points: 10, due: past, category: 'homework', skill: 'Reading', versions: { support: 'Read 3 lines', extension: 'Read and explain' } });
  await a('ex1', { title: 'Paper exam', points: 50, due: past, category: 'exam' });
  await a('qz1', { title: 'Quiz 1', type: 'quiz', points: 20, due: past, questions: [{ q: 'x', options: ['a', 'b'] }] });
  await a('hw2', { title: 'Homework 2', points: 10, due: future, category: 'homework' });
  await a('dr1', { title: 'Draft task', points: 10, due: past, category: 'homework', published: false });
  const sub = (aid, k, d) => setDoc(doc(db, 'schools', S, 'submissions', aid + '_' + ids[k]), { assignmentId: aid, courseId: 'c1', studentId: ids[k], studentName: k, grade: 'Grade 5', class: 'A', dueKey: past, text: 'my work', link: '', answers: {}, submittedOn: '2026-11-30', feedback: '', ...d });
  await sub('hw1', 'yusuf', { status: 'submitted', score: null });
  await sub('hw1', 'mona', { status: 'marked', score: 9 });
  await sub('qz1', 'mona', { status: 'marked', score: 20 });
});
const readDoc = async (...p) => { let out; await env.withSecurityRulesDisabled(async c => { const s = await getDoc(doc(c.firestore(), ...p)); out = s.exists() ? s.data() : null; }); return out; };

await import('./app.test.mjs');
const A = w;
async function signIn(k) {
  await until(() => $('aEmail'), 10000);
  setVal('aEmail', k + '@demo.test'); setVal('aPass', 'pass1234'); A.doSignIn();
  return until(() => /userchip|Sign out|⚙/.test(root()) && !$('aEmail'), 15000);
}
// ===== Admin: grading settings
ok(await signIn('admin'), 'admin signs in');
A.go('schoolSettings'); await until(() => $('grMode'));
ok(/Grading/.test(root()) && $('grMode') && $('grw_homework') && $('grCap'), 'school settings show the Grading panel');
setVal('grMode', 'weights'); setVal('grw_quiz', 40); A.saveGrading(); await sleep(600);
ok(!(await readDoc('schools', S)).grading, 'percentages that add up to 110 are not saved');
A.closeModal(); setVal('grMode', 'weights'); setVal('grw_quiz', 30); setVal('grTeach', false); setVal('grCap', 20); A.saveGrading();
await sleep(300); A.closeModal(); snap('1-grading');
ok(await until(async () => { const g = (await readDoc('schools', S)).grading; return g && g.mode === 'weights' && g.w.quiz === 30 && g.extraCap === 20; }), 'admin saves weights 20/20/30/10/20 and a 20% exception limit');

A.doSignOut(); await until(() => $('aEmail'), 10000);
ok(!/Grading/.test(root()), 'signed out cleanly');
// ===== Teacher
ok(await signIn('teach'), 'teacher signs in');
await until(() => /Arabic Language/.test(root()), 10000);
A.openCourseView('c1'); await sleep(400);
A.editAssign('new', 'task'); await sleep(100);
ok($('aCat') && [...$('aCat').options].map(o => o.value).join() === G.CATS.join(), 'new assignment has a Type of work choice with the five types');
A.closeModal();
A.editCourse('c1'); await sleep(100);
ok(/Grading set by the school/.test(modalHtml()) && !$('cOwnW'), 'teacher sees the school percentages and cannot change them');
A.closeModal();
A.showAssign('ex1'); await until(() => $('sc_' + ids.omar));
const rowHtml = root();
ok($('sc_' + ids.omar) && /Excuse/.test(rowHtml), 'paper exam: teacher can type a mark for a student who handed nothing in, or excuse them');
setVal('sc_' + ids.omar, 45); setVal('fb_' + ids.omar, 'Good paper'); await A.markOne('ex1', ids.omar);
ok(await until(async () => (await readDoc('schools', S, 'submissions', 'ex1_' + ids.omar))?.score === 45), 'mark saved without a hand-in (45/50)');
await A.excuseOne('ex1', ids.mona, true);
ok(await until(async () => (await readDoc('schools', S, 'submissions', 'ex1_' + ids.mona))?.status === 'excused'), 'Mona excused from the paper exam');
// exception
await until(() => $('ex_' + ids.yusuf));
setVal('sc_' + ids.yusuf, 58); setVal('ex_' + ids.yusuf, true); A.exToggle(ids.yusuf, 50, 60); setVal('exr_' + ids.yusuf, '');
await A.markOne('ex1', ids.yusuf); await sleep(500);
ok(!(await readDoc('schools', S, 'submissions', 'ex1_' + ids.yusuf)), 'exception without a reason is not saved');
setVal('exr_' + ids.yusuf, 'Missed two weeks in hospital; did an extra oral test');
setVal('sc_' + ids.yusuf, 70); await A.markOne('ex1', ids.yusuf);
ok(await until(async () => { const d = await readDoc('schools', S, 'submissions', 'ex1_' + ids.yusuf); return d && d.score === 60 && d.exception === true; }), 'exception mark of 70/50 is lowered to the 20% limit: 60');
ok(await until(async () => (await readDoc('schools', S, 'exceptionNotes', 'ex1_' + ids.yusuf))?.reason?.startsWith('Missed')), 'reason kept as a staff-only note');
// handed-in homework with versions: extra goal tick
A.showAssign('hw1'); await until(() => $('sc_' + ids.yusuf));
setVal('sc_' + ids.yusuf, 6); if ($('xg_' + ids.yusuf)) setVal('xg_' + ids.yusuf, 'met'); await A.markOne('hw1', ids.yusuf);
ok(await until(async () => (await readDoc('schools', S, 'submissions', 'hw1_' + ids.yusuf))?.score === 6), 'handed-in homework marked 6/10');
A.showAssign('ex1'); await sleep(1200); snap('2-marking');
// gradebook
A.go('gradebook'); await until(() => /Exceptions in this course/.test(root()), 10000);
const gb = root(); snap('3-gradebook');
ok(/EX/.test(gb) && /✱/.test(gb) && /Exceptions in this course/.test(gb) && /Missed two weeks/.test(gb), 'gradebook shows EX, ✱ and the staff exceptions list with the reason');
ok(/draft/.test(gb), 'draft work is marked as draft in the gradebook');
// expected percentages
const asAll = [{ id: 'hw1', category: 'homework', points: 10, due: past }, { id: 'ex1', category: 'exam', points: 50, due: past }, { id: 'qz1', type: 'quiz', points: 20, due: past }, { id: 'hw2', category: 'homework', points: 10, due: future }, { id: 'dr1', category: 'homework', points: 10, due: past, published: false }];
const exp = subs => G.courseResult(asAll, subs, { asOf: '2026-12-23', weights: W }).pct;
const eY = exp([{ assignmentId: 'hw1', status: 'marked', score: 6 }, { assignmentId: 'ex1', status: 'marked', score: 60, exception: true }]);
const eM = exp([{ assignmentId: 'hw1', status: 'marked', score: 9 }, { assignmentId: 'qz1', status: 'marked', score: 20 }, { assignmentId: 'ex1', status: 'excused' }]);
const eO = exp([{ assignmentId: 'ex1', status: 'marked', score: 45 }]);
const rowPct = name => { const m = gb.match(new RegExp(name + '[\\s\\S]*?<b>(\\d+|—)%?</b>')); return m && m[1]; };
ok(rowPct('Yusuf Adel') == eY, `Yusuf's course percentage ${rowPct('Yusuf Adel')}% matches the rule (${eY}%)`);
ok(rowPct('Mona Ali') == eM, `Mona's course percentage ${rowPct('Mona Ali')}% matches the rule (${eM}%) with the exam excused`);
ok(rowPct('Omar Said') == eO, `Omar's course percentage ${rowPct('Omar Said')}% matches the rule (${eO}%): missing homework and quiz count 0`);
// report card uses the same number
A.openReportCards('Grade 5', 'A'); await until(() => /Report card/.test(root()) && !/Loading/.test(root()), 10000); await sleep(800);
const rc = root(); snap('4-reportcard');
ok(rc.includes(eY + '%') && rc.includes(eM + '%') && rc.includes(eO + '%'), 'report cards show the same percentages as the gradebook');
ok(/✱ /.test(rc) && /exception/.test(rc) && !/Missed two weeks/.test(rc), 'report card shows ✱ with a footnote, never the reason');
// undo excuse
A.go('gradebook'); A.openCourseView('c1'); A.showAssign('ex1'); await until(() => /Undo excuse/.test(root()));
await A.excuseOne('ex1', ids.mona, false);
ok(await until(async () => !(await readDoc('schools', S, 'submissions', 'ex1_' + ids.mona))), 'teacher can undo the excuse');
await A.excuseOne('ex1', ids.mona, true); await sleep(300);
// school lets teachers set their own percentages
await env.withSecurityRulesDisabled(async c => { const { updateDoc } = await import('firebase/firestore'); await updateDoc(doc(c.firestore(), 'schools', S), { 'grading.teacherEdit': true }); });
await sleep(800); A.editCourse('c1'); await until(() => $('cOwnW'));
snap('5-course', modalHtml()); ok(!!$('cOwnW'), 'when the school allows it, the teacher sees "Use different percentages for this course"');
setVal('cOwnW', true); setVal('cw_quiz', 40); setVal('cw_exam', 20); setVal('cw_participation', 0); await A.saveCourse('c1');
ok(await until(async () => (await readDoc('schools', S, 'courses', 'c1'))?.weights?.quiz === 40), 'teacher saves course percentages 20/20/40/0/20');
await A.excuseOne('ex1', ids.mona, false); await sleep(300); await A.excuseOne('ex1', ids.mona, true); await sleep(300);
A.doSignOut(); await until(() => $('aEmail'), 10000);
// ===== Student
ok(await signIn('yusuf'), 'student signs in');
A.go('progress'); await until(() => /Average mark/.test(root()), 10000); await sleep(800);
const pr = root(); snap('6-student');
const W2 = { homework: 20, classwork: 20, quiz: 40, participation: 0, exam: 20 }, eY2 = G.courseResult(asAll, [{ assignmentId: 'hw1', status: 'marked', score: 6 }, { assignmentId: 'ex1', status: 'marked', score: 60, exception: true }], { asOf: '2026-12-23', weights: W2 }).pct;
ok(pr.includes(eY2 + '%'), `student's average shows ${eY2}%, using the course's own percentages`);
ok(!/Missed two weeks/.test(pr), 'student never sees the exception reason');
ok(/60\/50 ✱/.test(pr), 'student sees 60/50 ✱ on the exam');
A.doSignOut(); await until(() => $('aEmail'), 10000);
ok(await signIn('mona'), 'second student signs in');
A.openCourseView('c1'); A.showAssign('ex1'); await sleep(800);
ok(/excused you from this work/.test(root()), 'excused student sees a clear message instead of a hand-in box');
A.doSignOut(); await until(() => $('aEmail'), 10000);
// ===== Sign-in error keeps what was typed
setVal('aEmail', 'yusuf@demo.test'); setVal('aPass', 'wrongpass'); await A.doSignIn(); await sleep(300);
ok($('aEmail') && $('aEmail').value === 'yusuf@demo.test' && $('aPass').value === 'wrongpass', 'a wrong password keeps the email and password in the boxes');
setVal('aEmail', ''); setVal('aPass', '');
// ===== Privacy: owner signs out, next person in the same tab sees nothing of the owner's
ok(await signIn('owner'), 'Roots owner signs in');
ok(await until(() => /go\('schools'\)/.test(root()), 10000), 'owner sees the Schools menu');
A.go('schools'); await until(() => /Secret Pending University/.test(root()), 8000);
ok(/Secret Pending University/.test(root()), 'owner sees the list of schools');
A.doSignOut(); await until(() => $('aEmail'), 10000);
ok(await signIn('teach'), 'teacher signs in on the same tab after the owner');
await sleep(2500);
ok(!/go\('schools'\)/.test(root()) && !/Secret Pending University|Owner Test School/.test(root()), 'teacher after the owner: no Schools menu and no school list');
A.go('schools'); await sleep(300);
ok(!/Secret Pending University/.test(root()), 'teacher cannot open the school list by going to its page');
// ===== Schedule a class from a course page picks that course; Next skips times already past
await env.withSecurityRulesDisabled(async c => { const db = c.firestore();
  await setDoc(doc(db, 'schools', S, 'courses', 'c2'), { title: 'Quran Studies', grade: 'Grade 5', class: 'A', teacherId: ids.teach, teacherName: 'Mr. Teacher', published: true, skills: [] });
  const d = new Date(), hm = h => String(h).padStart(2, '0') + ':00';
  await setDoc(doc(db, 'schools', S, 'courses', 'c3'), { title: 'Old Class Course', grade: 'Grade 5', class: 'Z', teacherId: ids.teach, teacherName: 'Mr. Teacher', published: true, skills: [] });
  await setDoc(doc(db, 'schools', S, 'timetable', 't1'), { courseId: 'c2', grade: 'Grade 5', class: 'A', ownerId: ids.teach, teacherName: 'Mr. Teacher', repeat: 'weekly', days: [0,1,2,3,4,5,6], start: '00:01', minutes: 30, mode: 'room', room: 'Room 4', title: '' });
});
await until(() => /Quran Studies/.test(root()), 10000);
A.openCourseView('c2'); await sleep(600);
A.scheduleClass(null, null, 'c2'); await sleep(100);
ok($('ttCourse') && $('ttCourse').value === 'c2', 'Schedule a class from the Quran Studies page picks Quran Studies');
A.closeModal();
A.go('courses'); A.openCourseView('c2'); await sleep(200); A.scheduleClass(); await sleep(100);
ok($('ttCourse') && $('ttCourse').value === 'c2', 'Schedule a class opened while a course is open picks that course');
A.closeModal();
A.setCourseTab('stream'); await until(() => /Next: /.test(root()), 8000); snap('7b-course'); const cs = root(), nx = (cs.match(/Next: ([^<]*)/) || [])[1] || '';
const todayShort = new Date(new Date().toISOString().slice(0,10) + 'T12:00:00').toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' });
ok(nx && !nx.startsWith(todayShort), `"Next" leaves out today's 12:01 AM class that has passed (${nx.slice(0, 40)}…)`);
A.go('calendar'); await until(() => /Quran Studies/.test(root()), 5000); snap('7-calendar');
ok(/🏫 [^<]*Quran Studies/.test(root()) && !/🎥 [^<]*Quran Studies/.test(root()), 'in-school class shows a school icon, not a camera, in the calendar day list');
// ===== Idle screen: how often it redraws by itself
A.go('home'); await sleep(8000);
let redraws = 0; const mo = new w.MutationObserver(m => { if (m.some(r => r.type === 'childList' && r.target === $('root'))) redraws++; }); mo.observe($('root'), { childList: true });
await sleep(20000); mo.disconnect();
ok(redraws <= 1, `teacher home page left alone for 20 seconds redraws ${redraws} times`);
A.doSignOut(); await until(() => $('aEmail'), 10000);
// ===== University mode
ok(await signIn('ulec'), 'university admin signs in');
await sleep(800); const un = root(); snap('8-university');
ok(!/go\('(concerns|checklist|meetings|representatives)'\)/.test(un), 'university menu has no Concerns, Class checklist, Meetings or Representatives');
A.go('schoolSettings'); await sleep(800);
ok(!/Awaiting Roots accreditation/.test(root()), 'university settings no longer say "Awaiting Roots accreditation"');
A.doSignOut(); await until(() => $('aEmail'), 10000);
// ===== Sign-up form: labelled selects, one-line tabs
A.setAuthMode('signup'); await sleep(200);
const su = root();
ok(!/<label>(?!<)/.test(su.replace(/<label>[^<]*<input/g, '')), 'sign-up form has no label that is not tied to its box');
await env.cleanup();
console.log(`\n${n - f}/${n} screen checks pass`);
process.exit(f ? 1 : 0);
