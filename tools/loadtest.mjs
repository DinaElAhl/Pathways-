// Roots LMS load test against the local Firebase emulators (never the live project).
// Uses the real firestore.rules / storage.rules from the branch and repeats the queries the app makes per role.
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, setDoc, updateDoc, addDoc, getDoc, getDocs, query, where, orderBy, limit, serverTimestamp, terminate } from 'firebase/firestore';
import { getStorage, connectStorageEmulator, ref as sref, uploadBytes, getBytes } from 'firebase/storage';

const PID = 'demo-roots';
const N_STUDENTS = +process.env.N || 500, N_TEACHERS = 10, N_PARENTS = +process.env.NP || 100, A = +process.env.A || 10, LESSONS = 15;
const app = initializeApp({ apiKey: 'demo', projectId: PID, storageBucket: PID + '.appspot.com', authDomain: PID + '.firebaseapp.com' });
const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);
const st = getStorage(app); connectStorageEmulator(st, '127.0.0.1', 9199);

const stats = {}; let phase = 'setup';
const bump = (k, n) => { stats[phase] = stats[phase] || { reads: 0, writes: 0, ruleReads: 0, requests: 0 }; stats[phase][k] += n; };
// Billing model: each document returned is one read; a query that returns nothing still costs one read;
// each permission-check document the rules look up (get()/exists()) costs one read, estimated per call below.
async function R(q, ruleGets = 1) { bump('requests', 1); bump('ruleReads', ruleGets); const s = await getDocs(q); bump('reads', Math.max(1, s.size)); return s.docs.map(d => ({ id: d.id, ...d.data() })); }
async function R1(r, ruleGets = 1) { bump('requests', 1); bump('ruleReads', ruleGets); const s = await getDoc(r); bump('reads', 1); return s.exists() ? { id: s.id, ...s.data() } : null; }
async function W(fn, ruleGets = 2) { bump('requests', 1); bump('ruleReads', ruleGets); bump('writes', 1); return fn(); }
const fail = []; const ok = (cond, msg) => { if (!cond) fail.push(msg); };
async function denied(fn, msg) { try { await fn(); fail.push('NOT BLOCKED: ' + msg); } catch (e) { if (!/permission|PERMISSION/i.test(String(e))) fail.push('Unexpected error for ' + msg + ': ' + e); } }

async function verify(uid) {
  await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PID}/accounts:update`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ localId: uid, emailVerified: true }) });
  await auth.currentUser.getIdToken(true);
}
async function newUser(email) { const c = await createUserWithEmailAndPassword(auth, email, 'pass1234'); return c.user.uid; }
async function login(email) { if (auth.currentUser) await signOut(auth); await signInWithEmailAndPassword(auth, email, 'pass1234'); await auth.currentUser.getIdToken(true); return auth.currentUser.uid; }

const GRADES = ['Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7'], CLASSES = ['A', 'B', 'C', 'D'];
const classes = GRADES.flatMap(g => CLASSES.map(c => [g, c]));
const t0 = Date.now(); const today = new Date().toISOString().slice(0, 10);

// ---------- setup: school, admin, teachers ----------
const admin = await newUser('admin@school.test'); await verify(admin);
const sid = doc(collection(db, 'schools')).id;
await W(() => setDoc(doc(db, 'schools', sid), { name: 'Load Test Academy', code: 'LOADT1', grades: GRADES, classes: CLASSES, country: 'US', city: 'Test', createdBy: admin, createdAt: serverTimestamp() }));
await W(() => setDoc(doc(db, 'schoolCodes', 'LOADT1'), { schoolId: sid, name: 'Load Test Academy', grades: GRADES, classes: CLASSES }));
await W(() => setDoc(doc(db, 'users', admin), { name: 'Admin', email: 'admin@school.test', schoolId: sid, role: 'admin', grade: '', class: '', approved: true, createdAt: serverTimestamp() }));
const scol = n => collection(db, 'schools', sid, n), sdoc = (n, id) => doc(db, 'schools', sid, n, id);

const teachers = [];
for (let i = 0; i < N_TEACHERS; i++) { const u = await newUser(`t${i}@school.test`); await verify(u); await W(() => setDoc(doc(db, 'users', u), { name: 'Teacher ' + i, email: `t${i}@school.test`, schoolId: sid, role: 'teacher', grade: '', class: '', approved: false, createdAt: serverTimestamp() })); teachers.push(u); }
await login('admin@school.test');
for (const u of teachers) await W(() => updateDoc(doc(db, 'users', u), { approved: true }));

// ---------- roster import: admin lists 500 students (and parents) ----------
phase = 'roster import + sign-up';
const roster = Array.from({ length: N_STUDENTS }, (_, i) => ({ email: `s${i}@school.test`, name: 'Student ' + i, grade: classes[i % 20][0], cls: classes[i % 20][1] }));
for (let i = 0; i < roster.length; i += 25) await Promise.all(roster.slice(i, i + 25).map(r => W(() => setDoc(sdoc('invites', r.email), { name: r.name, role: 'student', grade: r.grade, class: r.cls, createdBy: admin, createdAt: serverTimestamp() }))));
const tImport = Date.now();
// students sign up with their invited email: the app reads the invite and joins approved
const studentIds = [];
for (const r of roster) {
  if (auth.currentUser) await signOut(auth);
  const u = await newUser(r.email);
  const inv = await R1(sdoc('invites', r.email), 0);
  await W(() => setDoc(doc(db, 'users', u), { name: r.name, email: r.email, schoolId: sid, role: inv.role, grade: inv.grade, class: inv.class, approved: true, createdAt: serverTimestamp() }), 5);
  await verify(u);
  const code = 'C' + String(studentIds.length).padStart(5, '0');
  await W(() => setDoc(sdoc('studentCodes', code), { uid: u, name: r.name, grade: r.grade, class: r.cls }));
  await W(() => updateDoc(doc(db, 'users', u), { studentCode: code }));
  studentIds.push({ uid: u, ...r, code });
}
const tSignup = Date.now();
// 20 students who were not on the list wait, then a teacher approves them all at once
await signOut(auth);
const late = [];
for (let i = 0; i < 20; i++) { const u = await newUser(`x${i}@school.test`); await denied(() => setDoc(doc(db, 'users', u), { name: 'X', email: `x${i}@school.test`, schoolId: sid, role: 'student', grade: 'Grade 5', class: 'A', approved: true, createdAt: serverTimestamp() }), 'self-approval without invite'); await W(() => setDoc(doc(db, 'users', u), { name: 'Late ' + i, email: `x${i}@school.test`, schoolId: sid, role: 'student', grade: 'Grade 5', class: 'A', approved: false, createdAt: serverTimestamp() }), 3); await verify(u); late.push(u); }
await login('t0@school.test');
const waiting = await R(query(collection(db, 'users'), where('schoolId', '==', sid), where('role', '==', 'student')));
const toApprove = waiting.filter(u => !u.approved).map(u => u.id);
for (let i = 0; i < toApprove.length; i += 20) await Promise.all(toApprove.slice(i, i + 20).map(id => W(() => updateDoc(doc(db, 'users', id), { approved: true }))));
ok(toApprove.length === 20, 'bulk approve found ' + toApprove.length + ' waiting (expected 20)');

// parents: sign up and link a child with the student code; admin approves
const parents = [];
await signOut(auth);
for (let i = 0; i < N_PARENTS; i++) { const kid = studentIds[i]; const u = await newUser(`p${i}@school.test`); await W(() => setDoc(doc(db, 'users', u), { name: 'Parent ' + i, email: `p${i}@school.test`, schoolId: sid, role: 'parent', grade: kid.grade, class: kid.cls, approved: false, createdAt: serverTimestamp() }), 3); await verify(u); parents.push({ uid: u, kid, email: `p${i}@school.test` }); }
await login('admin@school.test');
for (const p of parents) await W(() => updateDoc(doc(db, 'users', p.uid), { approved: true }));
for (const p of parents) { await login(p.email); const c = await R1(sdoc('studentCodes', p.kid.code)); await W(() => updateDoc(doc(db, 'users', p.uid), { children: [c.uid] }), 1); }

// ---------- teaching content: 20 courses (one per class), lessons, assignments ----------
phase = 'content setup';
const courses = [];
for (let k = 0; k < classes.length; k++) {
  const tIdx = k % N_TEACHERS; await login(`t${tIdx}@school.test`);
  const [g, c] = classes[k];
  const cref = await W(() => addDoc(scol('courses'), { title: `Qur'an ${g}${c}`, description: '', grade: g, class: c, published: true, teacherId: teachers[tIdx], teacherName: 'Teacher ' + tIdx, createdAt: serverTimestamp(), updatedBy: teachers[tIdx], updatedAt: serverTimestamp() }), 2);
  for (let l = 0; l < LESSONS; l++) await W(() => addDoc(scol('lessons'), { courseId: cref.id, grade: g, class: c, title: 'Lesson ' + l, objective: 'Goal', e2: { hook: 'h', teach: 't', practice: 'p', connect: 'c', reflect: 'r' }, video: 'https://youtu.be/dQw4w9WgXcQ', body: 'x'.repeat(800), links: '', order: l, published: true, updatedBy: teachers[tIdx], updatedAt: serverTimestamp() }), 3);
  const as = [];
  for (let a = 0; a < A; a++) {
    const quiz = a % 2 === 0, due = new Date(Date.now() + (a - A / 2) * 864e5 * 3).toISOString().slice(0, 10);
    const aref = await W(() => addDoc(scol('assignments'), { courseId: cref.id, grade: g, class: c, type: quiz ? 'quiz' : 'task', title: (quiz ? 'Quiz ' : 'Task ') + a, points: 10, due, published: true, questions: quiz ? Array.from({ length: 10 }, (_, q) => ({ q: 'Q' + q, options: ['a', 'b', 'c'] })) : [], createdAt: serverTimestamp() }), 3);
    if (quiz) await W(() => setDoc(sdoc('answerKeys', aref.id), { courseId: cref.id, answers: Array.from({ length: 10 }, () => 1) }), 3);
    as.push({ id: aref.id, quiz, due });
  }
  courses.push({ id: cref.id, g, c, teacher: tIdx, as });
}
await login('admin@school.test');
for (let n = 0; n < 60; n++) await W(() => addDoc(scol('news'), { title: 'News ' + n, body: 'b', audience: 'school', grade: '', class: '', date: today, authorId: admin, authorName: 'Admin', createdAt: serverTimestamp() }), 2);

// ---------- one school day ----------
// Each of the app's listeners returns its documents once when a person opens the app.
async function studentSession(s) {
  const me = await R1(doc(db, 'users', s.uid), 0); await R1(doc(db, 'schools', sid));
  await R(query(collection(db, 'users'), where('schoolId', '==', sid), where('role', '==', 'rep')));
  await R(query(scol('news'), orderBy('createdAt', 'desc'), limit(20)));
  const ms = collection(db, 'schools', sid, 'messages');
  await R(query(ms, where('to', '==', s.uid), orderBy('createdAt', 'desc'), limit(150)));
  await R(query(ms, where('from', '==', s.uid), orderBy('createdAt', 'desc'), limit(150)));
  const pub = [where('grade', '==', me.grade), where('class', '==', me.class), where('published', '==', true)];
  const cs = await R(query(scol('courses'), ...pub)); await R(query(scol('assignments'), ...pub));
  await R(query(scol('submissions'), where('studentId', '==', s.uid)));
  const since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  await R(query(scol('attendance'), where('studentId', '==', s.uid), where('date', '>=', since)));
  await R(query(scol('lessons'), where('courseId', '==', cs[0].id), where('published', '==', true)));
  return cs[0];
}
async function teacherSession(i) {
  const uid = teachers[i];
  await R1(doc(db, 'users', uid), 0); await R1(doc(db, 'schools', sid));
  await R(query(collection(db, 'users'), where('schoolId', '==', sid), where('role', '==', 'rep')));
  await R(query(scol('news'), orderBy('createdAt', 'desc'), limit(20)));
  const ms = collection(db, 'schools', sid, 'messages');
  await R(query(ms, where('to', '==', uid), orderBy('createdAt', 'desc'), limit(150)));
  await R(query(ms, where('from', '==', uid), orderBy('createdAt', 'desc'), limit(150)));
  const cs = await R(query(scol('courses')));
  const mine = cs.filter(c => c.teacherId === uid).map(c => c.id);
  await R(query(scol('assignments'), where('courseId', 'in', mine)));
  const subs = await R(query(scol('submissions'), where('courseId', 'in', mine)));
  const gs = [...new Set(cs.filter(c => c.teacherId === uid).map(c => c.grade))];
  await R(query(collection(db, 'users'), where('schoolId', '==', sid), where('role', '==', 'student'), where('grade', 'in', gs)));
  return subs;
}
async function parentSession(p) {
  await R1(doc(db, 'users', p.uid), 0); await R1(doc(db, 'schools', sid));
  await R(query(collection(db, 'users'), where('schoolId', '==', sid), where('role', '==', 'rep')));
  await R(query(scol('news'), orderBy('createdAt', 'desc'), limit(20)));
  const ms = collection(db, 'schools', sid, 'messages');
  await R(query(ms, where('to', '==', p.uid), orderBy('createdAt', 'desc'), limit(150)));
  await R(query(ms, where('from', '==', p.uid), orderBy('createdAt', 'desc'), limit(150)));
  const kid = await R1(doc(db, 'users', p.kid.uid));
  const pub = [where('grade', '==', kid.grade), where('class', '==', kid.class), where('published', '==', true)];
  await R(query(scol('courses'), ...pub)); await R(query(scol('assignments'), ...pub));
  await R(query(scol('submissions'), where('studentId', '==', p.kid.uid)));
  const since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  await R(query(scol('attendance'), where('studentId', '==', p.kid.uid), where('date', '>=', since)));
  // Parent Voice listeners for parents
  await R(query(scol('issues'), where('createdBy', '==', p.uid)), 1);
  await R(query(scol('issues'), where('grade', '==', kid.grade), where('class', '==', kid.class), where('visibility', '==', 'classSummary')));
  await R(query(scol('meetings'), where('grade', '==', kid.grade), where('class', '==', kid.class)));
}

phase = 'school day (reads per sign-in)';
const tDay = Date.now();
// students: sign in, open a course, hand in 1 quiz and 1 task with a file, message their teacher (1 in 5)
let uploads = 0;
for (const s of studentIds) {
  await login(s.email);
  const c = await studentSession(s);
  const course = courses.find(x => x.id === c.id);
  const q = course.as.find(a => a.quiz), tk = course.as.find(a => !a.quiz);
  await W(() => setDoc(sdoc('submissions', q.id + '_' + s.uid), { assignmentId: q.id, courseId: course.id, studentId: s.uid, studentName: s.name, grade: s.grade, class: s.cls, status: 'submitted', score: null, feedback: '', text: '', link: '', answers: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, i % 3])), submittedOn: today, submittedAt: serverTimestamp() }), 3);
  const path = `schools/${sid}/submissions/${tk.id}/${s.uid}/${Date.now()}-work.pdf`;
  const withUpload = uploads < 50;
  if (withUpload) { await uploadBytes(sref(st, path), new Uint8Array(200 * 1024), { contentType: 'application/pdf' }); uploads++; }
  await W(() => setDoc(sdoc('submissions', tk.id + '_' + s.uid), { assignmentId: tk.id, courseId: course.id, studentId: s.uid, studentName: s.name, grade: s.grade, class: s.cls, status: 'submitted', score: null, feedback: '', text: 'my answer', link: '', answers: {}, ...(withUpload ? { file: { name: 'work.pdf', path, size: 204800 } } : {}), submittedOn: today, submittedAt: serverTimestamp() }), 3);
  if (studentIds.indexOf(s) % 5 === 0) await W(() => addDoc(collection(db, 'schools', sid, 'messages'), { from: s.uid, fromName: s.name, fromRole: 'student', to: teachers[course.teacher], toName: 'Teacher ' + course.teacher, body: 'Question about the task', date: today, read: false, createdAt: serverTimestamp() }), 3);
}
// a second sign-in later in the day (reads only)
phase = 'school day (2nd sign-in)';
for (const s of studentIds) { await login(s.email); await studentSession(s); }
phase = 'school day (reads per sign-in)';
// teachers: sign in 3 times, auto-mark quizzes, take attendance for each class, reply to messages
for (let i = 0; i < N_TEACHERS; i++) {
  await login(`t${i}@school.test`);
  let subs; for (let k = 0; k < 3; k++) subs = await teacherSession(i);
  for (const sb of subs.filter(x => x.status === 'submitted' && Object.keys(x.answers || {}).length)) await W(() => updateDoc(sdoc('submissions', sb.id), { score: 7, feedback: '', status: 'marked', markedBy: teachers[i], markedAt: serverTimestamp() }), 3);
  for (const c of courses.filter(x => x.teacher === i)) for (const s of studentIds.filter(x => x.grade === c.g && x.cls === c.c)) await W(() => setDoc(sdoc('attendance', `${c.id}_${today}_${s.uid}`), { courseId: c.id, date: today, studentId: s.uid, studentName: s.name, grade: c.g, class: c.c, status: 'present', markedBy: teachers[i], updatedAt: serverTimestamp() }), 2);
  const inbox = await R(query(collection(db, 'schools', sid, 'messages'), where('to', '==', teachers[i]), orderBy('createdAt', 'desc'), limit(150)));
  for (const m of inbox.slice(0, 10)) await W(() => addDoc(collection(db, 'schools', sid, 'messages'), { from: teachers[i], fromName: 'Teacher ' + i, fromRole: 'teacher', to: m.from, toName: m.fromName, body: 'Answer', date: today, read: false, createdAt: serverTimestamp() }), 3);
  // teacher opens a student's uploaded file
  const withFile = subs.find(x => x.file); if (withFile) { try { await getBytes(sref(st, withFile.file.path)); } catch (e) { fail.push('teacher could not open a student file: ' + e); } }
}
for (const p of parents) { await login(p.email); await parentSession(p); }
await login('admin@school.test');
await R1(doc(db, 'users', admin), 0); await R(query(collection(db, 'users'), where('schoolId', '==', sid))); await R(query(scol('submissions'))); await R(query(scol('assignments')));
const tEnd = Date.now();

// ---------- safety checks ----------
phase = 'checks';
await login(studentIds[0].email);
const other = studentIds[1];
await denied(() => getDoc(sdoc('submissions', courses.find(c => c.g === other.grade && c.c === other.cls).as[0].id + '_' + other.uid)), 'student reading another student\'s submission');
await denied(() => addDoc(collection(db, 'schools', sid, 'messages'), { from: studentIds[0].uid, fromName: 'S', fromRole: 'student', to: other.uid, toName: 'O', body: 'hi', date: today, read: false, createdAt: serverTimestamp() }), 'student messaging another student');
await denied(() => getDocs(query(collection(db, 'schools', sid, 'messages'), where('to', '==', teachers[0]))), 'student reading a teacher\'s messages');
await denied(() => getDocs(query(scol('invites'))), 'student listing the imported roster');
await denied(() => getDoc(sdoc('answerKeys', courses[0].as[0].id)), 'student reading a quiz answer key');
await denied(() => getBytes(sref(st, `schools/${sid}/submissions/x/${other.uid}/f.pdf`)), 'student opening another student\'s file');
await login(parents[0].email);
const kidSubs = await getDocs(query(scol('submissions'), where('studentId', '==', parents[0].kid.uid)));
ok(kidSubs.size >= 1, 'parent sees their child\'s work');
const anyFile = kidSubs.docs.map(d => d.data()).find(x => x.file);
if (anyFile) { try { await getBytes(sref(st, anyFile.file.path)); } catch (e) { fail.push('parent could not open child file: ' + e); } }

// ---------- report ----------
const day = ['school day (reads per sign-in)', 'school day (2nd sign-in)'].map(k => stats[k]).reduce((a, b) => ({ reads: a.reads + b.reads + b.ruleReads, writes: a.writes + b.writes }), { reads: 0, writes: 0 });
day.reads += stats['school day (reads per sign-in)'].ruleReads * 0; // already counted
const out = { students: N_STUDENTS, teachers: N_TEACHERS, parents: N_PARENTS, assignmentsPerCourse: A, phases: stats,
  dayReadsIncludingRuleChecks: day.reads, dayWrites: day.writes, freeReadsPerDay: 50000, freeWritesPerDay: 20000,
  seconds: { setup: (tImport - t0) / 1000, signup500: (tSignup - tImport) / 1000, schoolDay: (tEnd - tDay) / 1000 }, uploads, failures: fail };
console.log(JSON.stringify(out, null, 2));
process.exit(0);
