// Roots LMS free-plan load test against local Firebase emulators (never the live project).
// Seeds a school as it would look in late spring (months of past work), then replays one school day
// with the app's windowed queries and counts database reads per role.
// Env: N students, C courses per class, NOW assignments per course in the 30-day window, PAST older ones.
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, setDoc, addDoc, getDoc, getDocs, query, where, orderBy, limit, serverTimestamp, increment, updateDoc } from 'firebase/firestore';

const PID = 'demo-roots';
const N = +process.env.N || 250, C = +process.env.C || 3, NOW = +process.env.NOW || 8, PAST = +process.env.PAST || 50, LESSONS = 15;
const FULL = process.env.FULL === '1';
const PER_CLASS = 25, NCLASS = Math.ceil(N / PER_CLASS), NCOURSE = NCLASS * C, NT = Math.max(1, Math.ceil(N / (+process.env.TR || 10))), NP = Math.round(N / 5);
const app = initializeApp({ apiKey: 'demo', projectId: PID, authDomain: PID + '.firebaseapp.com' });
const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);

const stats = {}; let role = 'setup';
const bump = (k, n) => { stats[role] = stats[role] || { reads: 0, ruleReads: 0, writes: 0, sessions: 0 }; stats[role][k] += n; };
async function R(q, rg = 1) { bump('ruleReads', rg); const s = await getDocs(q); bump('reads', Math.max(1, s.size)); return s.docs.map(d => ({ id: d.id, ...d.data() })); }
async function R1(r, rg = 1) { bump('ruleReads', rg); const s = await getDoc(r); bump('reads', 1); return s.exists() ? { id: s.id, ...s.data() } : null; }
async function W(fn, rg = 2) { bump('ruleReads', rg); bump('writes', 1); return fn(); }
const fail = [];

// --- seeding through the emulator's admin REST door (bypasses rules, not counted) ---
const val = v => v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : Array.isArray(v) ? { arrayValue: { values: v.map(val) } } : typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } } : { stringValue: String(v) };
const base = `projects/${PID}/databases/(default)/documents`;
let queue = [];
async function put(path, data) { queue.push({ update: { name: `${base}/${path}`, fields: Object.fromEntries(Object.entries(data).map(([k, x]) => [k, val(x)])) } }); if (queue.length >= 400) await flush(); }
async function flush() { if (!queue.length) return; const w = queue; queue = [];
  const r = await fetch(`http://127.0.0.1:8080/v1/${base}:commit`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ writes: w }) });
  if (!r.ok) throw new Error('seed failed ' + r.status + ' ' + (await r.text()).slice(0, 300)); }
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const today = day(0);
async function newUser(email) { if (auth.currentUser) await signOut(auth); const c = await createUserWithEmailAndPassword(auth, email, 'pass1234'); const uid = c.user.uid;
  await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PID}/accounts:update`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ localId: uid, emailVerified: true }) });
  return uid; }
async function login(email) { if (auth.currentUser) await signOut(auth); await signInWithEmailAndPassword(auth, email, 'pass1234'); }

// --- school as it looks in May ---
const sid = 'school' + Date.now();
const GR = Array.from({ length: Math.ceil(NCLASS / 2) }, (_, i) => 'Grade ' + (i + 3)), CL = ['A', 'B'];
const classes = Array.from({ length: NCLASS }, (_, i) => [GR[Math.floor(i / 2)], CL[i % 2]]);
const admin = await newUser('admin@x.test');
await put(`schools/${sid}`, { name: 'Free Plan Academy', code: 'FREE01', grades: GR, classes: CL, createdBy: admin });
await put(`users/${admin}`, { name: 'Admin', email: 'admin@x.test', schoolId: sid, role: 'admin', grade: '', class: '', approved: true });
const teachers = [];
for (let i = 0; i < NT; i++) { const u = await newUser(`t${i}@x.test`); teachers.push(u); await put(`users/${u}`, { name: 'T' + i, email: `t${i}@x.test`, schoolId: sid, role: 'teacher', grade: '', class: '', approved: true }); }
const students = [];
for (let i = 0; i < N; i++) { const [g, c] = classes[i % NCLASS]; const u = await newUser(`s${i}@x.test`); students.push({ uid: u, g, c, email: `s${i}@x.test` });
  await put(`users/${u}`, { name: 'S' + i, email: `s${i}@x.test`, schoolId: sid, role: 'student', grade: g, class: c, approved: true }); }
const parents = [];
for (let i = 0; i < NP; i++) { const kid = students[i * 5]; const u = await newUser(`p${i}@x.test`); parents.push({ uid: u, kid, email: `p${i}@x.test` });
  await put(`users/${u}`, { name: 'P' + i, email: `p${i}@x.test`, schoolId: sid, role: 'parent', grade: kid.g, class: kid.c, approved: true, children: [kid.uid] }); }
const courses = [];
classes.forEach(([g, c], k) => { for (let j = 0; j < C; j++) courses.push({ id: `c${k}_${j}`, g, c, teacher: (k * C + j) % NT }); });
for (const co of courses) {
  await put(`schools/${sid}/courses/${co.id}`, { title: co.id, grade: co.g, class: co.c, teacherId: teachers[co.teacher], published: true });
  for (let l = 0; l < LESSONS; l++) await put(`schools/${sid}/lessons/${co.id}_l${l}`, { courseId: co.id, title: 'L' + l, body: 'x', links: '', published: true });
  co.as = [];
  for (let a = 0; a < NOW + PAST; a++) {
    const due = a < NOW ? day(-25 + a * 4) : day(-31 - (a - NOW) * 2);
    const id = `${co.id}_a${a}`; co.as.push({ id, due });
    await put(`schools/${sid}/assignments/${id}`, { courseId: co.id, grade: co.g, class: co.c, type: a % 2 ? 'quiz' : 'task', title: 'A' + a, due, dueKey: due, points: 10, published: true, questions: [] });
  }
}
// every student has handed in every assignment due so far, and has attendance for the past 100 school days
for (const s of students) for (const co of courses.filter(x => x.g === s.g && x.c === s.c)) {
  for (const a of co.as.filter(a => a.due <= today)) await put(`schools/${sid}/submissions/${a.id}_${s.uid}`, { assignmentId: a.id, courseId: co.id, studentId: s.uid, grade: s.g, class: s.c, status: 'marked', score: 8, feedback: '', text: 't', link: '', dueKey: a.due, submittedOn: a.due });
  for (let d = 1; d <= 25; d++) await put(`schools/${sid}/attendance/${co.id}_${day(-d)}_${s.uid}`, { courseId: co.id, date: day(-d), studentId: s.uid, grade: s.g, class: s.c, status: 'present' });
}
for (let n = 0; n < 80; n++) await put(`schools/${sid}/news/n${n}`, { title: 'News ' + n, body: 'b', audience: 'school', date: day(-n), createdAt: new Date(Date.now() - n * 864e5).toISOString() });
// a term's worth of messages: each student wrote 6 times, each got 6 replies
for (const s of students) { const t = teachers[courses.find(x => x.g === s.g && x.c === s.c).teacher];
  for (let m = 0; m < 6; m++) { await put(`schools/${sid}/messages/m${s.uid}_${m}`, { from: s.uid, to: t, body: 'q', read: true, createdAt: new Date(Date.now() - m * 864e5) .toISOString() });
    await put(`schools/${sid}/messages/r${s.uid}_${m}`, { from: t, to: s.uid, body: 'a', read: true, createdAt: new Date(Date.now() - m * 864e5).toISOString() }); } }
await flush();
console.error('seeded', { N, C, NCLASS, NCOURSE, NT, NP, NOW, PAST });

// --- the app's queries, as on branch lms/bayaan-trial-ready ---
const scol = n => collection(db, 'schools', sid, n), since = day(-30), attSince = day(FULL ? -400 : -7);
const win = () => FULL ? [] : [where('dueKey', '>=', since)];
async function common(u) {
  await R1(doc(db, 'users', u), 0); await R1(doc(db, 'schools', sid));
  await R(query(collection(db, 'users'), where('schoolId', '==', sid), where('role', '==', 'rep')));
  await R(query(scol('news'), orderBy('createdAt', 'desc'), limit(5)));
  const ms = scol('messages');
  await R(query(ms, where('to', '==', u), orderBy('createdAt', 'desc'), limit(40)));
  await R(query(ms, where('from', '==', u), orderBy('createdAt', 'desc'), limit(40)));
  await R1(doc(db, 'schools', sid, 'usage', 'today'));
}
async function pv(u, g, c) { // Parent Voice listeners for students and parents
  await R(query(scol('issues'), where('createdBy', '==', u)));
  await R(query(scol('issues'), where('grade', '==', g), where('class', '==', c), where('visibility', '==', 'classSummary')));
  await R(query(scol('meetings'), where('grade', '==', g), where('class', '==', c)));
}
async function studentSession(s) {
  bump('sessions', 1); await common(s.uid);
  const pub = [where('grade', '==', s.g), where('class', '==', s.c), where('published', '==', true)];
  const cs = await R(query(scol('courses'), ...pub)); await R(query(scol('assignments'), ...pub, ...win()));
  await R(query(scol('submissions'), where('studentId', '==', s.uid), ...win()));
  await R(query(scol('attendance'), where('studentId', '==', s.uid), where('date', '>=', attSince)));
  await pv(s.uid, s.g, s.c);
  await R(query(scol('lessons'), where('courseId', '==', cs[0].id), where('published', '==', true))); // opens one course
}
async function teacherSession(i) {
  bump('sessions', 1); const u = teachers[i]; await common(u);
  const cs = await R(query(scol('courses')));
  const mine = cs.filter(c => c.teacherId === u);
  if (mine.length) await R(query(scol('assignments'), where('courseId', 'in', mine.map(c => c.id)), ...win()));
  if (mine.length) await R(query(collection(db, 'users'), where('schoolId', '==', sid), where('role', '==', 'student'), where('grade', 'in', [...new Set(mine.map(c => c.grade))])));
  await pv(u, '', '');
  if (!mine.length) return;
  await R(query(scol('lessons'), where('courseId', '==', mine[0].id))); // opens one course
  await R(query(scol('submissions'), where('courseId', '==', mine[0].id), ...win())); // its submissions only
  await R(query(scol('attendance'), where('courseId', '==', mine[0].id), where('date', '==', today))); // takes attendance once
}
async function parentSession(p) {
  bump('sessions', 1); await common(p.uid);
  const k = await R1(doc(db, 'users', p.kid.uid));
  const pub = [where('grade', '==', k.grade), where('class', '==', k.class), where('published', '==', true)];
  await R(query(scol('courses'), ...pub)); await R(query(scol('assignments'), ...pub, ...win()));
  await R(query(scol('submissions'), where('studentId', '==', p.kid.uid), ...win()));
  await R(query(scol('attendance'), where('studentId', '==', p.kid.uid), where('date', '>=', attSince)));
  await pv(p.uid, k.grade, k.class);
}
async function adminSession() {
  bump('sessions', 1); await common(admin);
  await R(query(collection(db, 'users'), where('schoolId', '==', sid)));
  await R(query(scol('invites'))); await R(query(scol('courses')));
  await R(query(scol('assignments'), ...win())); await R(query(scol('submissions'), where('courseId', '==', courses[0].id), ...win()));
  await R(query(scol('issues'), where('visibility', '==', 'schoolOnly'))); await R(query(scol('issues'), where('visibility', '==', 'classSummary')));
  await R(query(scol('meetings'))); await R(query(scol('checks')));
}

// --- one school day: students sign in twice, teachers 3 times, parents once, admin twice ---
const t0 = Date.now();
role = 'student';
for (const s of students) { await login(s.email); await studentSession(s); await studentSession(s);
  const co = courses.find(x => x.g === s.g && x.c === s.c), a = co.as[NOW - 1];
  await W(() => setDoc(doc(db, 'schools', sid, 'submissions', a.id + '_' + s.uid), { assignmentId: a.id, courseId: co.id, studentId: s.uid, studentName: 'S', grade: s.g, class: s.c, status: 'submitted', score: null, feedback: '', text: 'x', link: '', answers: {}, dueKey: a.due, submittedOn: today }), 3);
  await W(() => updateDoc(doc(db, 'schools', sid, 'submissions', a.id + '_' + s.uid), { text: 'y' }), 3);
  // the usage counter: about 2 small writes per device per day
  await W(() => setDoc(doc(db, 'schools', sid, 'usage', 'today'), { reads: increment(200) }, { merge: true }), 1); await W(() => setDoc(doc(db, 'schools', sid, 'usage', 'today'), { reads: increment(50) }, { merge: true }), 1);
}
role = 'teacher';
for (let i = 0; i < NT; i++) { await login(`t${i}@x.test`); for (let k = 0; k < 3; k++) await teacherSession(i);
  const myC = courses.filter(c => c.teacher === i);
  for (const co of myC) for (const s of students.filter(x => x.g === co.g && x.c === co.c)) {
    await W(() => setDoc(doc(db, 'schools', sid, 'attendance', `${co.id}_${today}_${s.uid}`), { courseId: co.id, date: today, studentId: s.uid, studentName: 'S', grade: co.g, class: co.c, status: 'present', markedBy: teachers[i], updatedAt: serverTimestamp() }), 2);
    if (co.id.endsWith('_0')) await W(() => updateDoc(doc(db, 'schools', sid, 'submissions', co.as[NOW - 1].id + '_' + s.uid), { score: 9, feedback: '', status: 'marked', markedBy: teachers[i], markedAt: serverTimestamp() }), 3);
  } }
role = 'parent';
for (const p of parents) { await login(p.email); await parentSession(p); }
role = 'admin';
await login('admin@x.test'); await adminSession(); await adminSession();
const secs = (Date.now() - t0) / 1000;

// live updates: each write is pushed to whoever has a matching screen open; count 2 reads per write to be safe
const tot = Object.fromEntries(['student', 'teacher', 'parent', 'admin'].map(r => [r, stats[r]]));
const writes = Object.values(tot).reduce((a, x) => a + x.writes, 0);
const reads = Object.values(tot).reduce((a, x) => a + x.reads + x.ruleReads, 0) + writes * 2;
const per = Object.fromEntries(Object.entries(tot).map(([r, x]) => [r, Math.round((x.reads + x.ruleReads) / x.sessions)]));
console.log(JSON.stringify({ N, C, NOW, PAST, FULL, classes: NCLASS, courses: NCOURSE, teachers: NT, parents: NP, readsPerSessionByRole: per, byRole: tot, liveUpdateReadsEstimate: writes * 2, dayReads: reads, dayWrites: writes, freeReads: 50000, freeWrites: 20000, seconds: secs, failures: fail }, null, 2));
process.exit(0);
