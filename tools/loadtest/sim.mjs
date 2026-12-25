// One worker: signs in a slice of pretend users with the real Firebase web SDK, opens the same live queries the
// app opens for each role (src/app.js startData), then hands in work. Prints JSON stats.
// Usage: node sim.mjs <school> <studentsPerSchool> <role> <from> <to> <spreadSeconds> [handIn]
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache, connectFirestoreEmulator, doc, collection, query, where, orderBy, limit, onSnapshot, getDoc, setDoc, getCountFromServer, increment, serverTimestamp } from 'firebase/firestore';
import { P, FS_PORT, AU_PORT, day, plan } from './common.mjs';
import { setLogLevel } from 'firebase/firestore';
setLogLevel('silent');
const [sch, nSt, role, from, to, spread, handIn] = [process.argv[2], +process.argv[3], process.argv[4], +process.argv[5], +process.argv[6], +process.argv[7] || 0, process.argv[8] === 'handin'];
const pl = plan(sch, nSt);
const pool = role === 'student' ? pl.st : role === 'teacher' ? pl.teach : role === 'parent' ? pl.par : [pl.admin];
const users = pool.slice(from, to);
const cfg = { apiKey: 'demo-key', authDomain: 'x', projectId: P, appId: 'x' };
const win = () => [where('dueKey', '>=', day(-30))];
const stats = { role, n: users.length, ready: [], reads: [], kb: [], byQ: {}, errors: {}, writeMs: [], writeErr: {}, updReads: 0, counterMs: [], counterErr: {} };
const err = (bag, e) => { const k = (e && e.code) || String(e).slice(0, 60); bag[k] = (bag[k] || 0) + 1; };
async function client(u, idx) {
  await new Promise(r => setTimeout(r, Math.random() * spread * 1000));
  const app = initializeApp(cfg, u.uid);
  const db = initializeFirestore(app, { localCache: memoryLocalCache() }); connectFirestoreEmulator(db, '127.0.0.1', FS_PORT);
  const auth = getAuth(app); connectAuthEmulator(auth, `http://127.0.0.1:${AU_PORT}`, { disableWarnings: true });
  const t0 = Date.now(); let reads = 0, bytes = 0, pending = [], loaded = false;
  try { await signInWithEmailAndPassword(auth, u.email, 'pass1234'); } catch (e) { err(stats.errors, e); return; }
  const scol = c => collection(db, 'schools', sch, c);
  const lab = q => { try { return q._query ? q._query.path.lastSegment() + '[' + q._query.filters.map(f => f.field ? f.field.toString() : 'or').join(',') + ']' : q.path.split('/').slice(-2, -1)[0] + '/doc'; } catch (e) { return '?'; } };
  const L = (q, expectDenied) => pending.push(new Promise(res => { let first = true; const lb = lab(q);
    onSnapshot(q, { includeMetadataChanges: true }, s => { if (first && s.metadata.fromCache) return; if (!first && s.metadata.fromCache) return; if (!first && !s.docChanges().length) return; const n = first ? Math.max(1, s.size || 0) : s.docChanges().length; if (first && !loaded && idx === 0) stats.byQ[lb] = (stats.byQ[lb] || 0) + n; if (first && !loaded) bytes += s.docs ? s.docs.reduce((t, d) => t + JSON.stringify(d.data()).length + 60, 0) : JSON.stringify(s.data() || {}).length; if (loaded) stats.updReads += n; else reads += n; if (first) { first = false; res(s); } },
      e => { if (!expectDenied) err(stats.errors, e); res(null); }); }));
  // every role: profile, school, owner check (refused for everyone but the owner), reps, news, messages
  const profile = await new Promise(res => { L(doc(db, 'users', u.uid)); pending[0].then(res); });
  const me = profile.data();
  L(doc(db, 'schools', sch)); L(collection(db, 'schools'), true);
  const inSchool = where('schoolId', '==', sch), mine = [where('grade', '==', me.grade), where('class', '==', me.class)];
  L(query(collection(db, 'users'), inSchool, where('role', '==', 'rep')));
  L(query(scol('news'), orderBy('createdAt', 'desc'), limit(5)));
  L(query(scol('messages'), where('to', '==', u.uid), orderBy('createdAt', 'desc'), limit(40)));
  L(query(scol('messages'), where('from', '==', u.uid), orderBy('createdAt', 'desc'), limit(40)));
  const users_ = collection(db, 'users');
  if (role === 'admin' || role === 'teacher') {
    const HL = role === 'admin' && process.env.HEAD === '1';
    if (HL) { L(query(scol('timetable'), where('days', 'array-contains', new Date().getDay()))); L(query(scol('timetable'), where('date', '==', day(0)))); }
    else L(query(scol('timetable'), limit(300)));
    const cs = await (L(scol('courses')), pending[pending.length - 1]);
    if (role === 'teacher') {
      const own = cs.docs.filter(d => d.data().teacherId === u.uid); const ids = own.map(d => d.id).sort();
      const gs = [...new Set(own.map(d => d.data().grade))].sort().slice(0, 30);
      L(query(users_, inSchool, where('role', '==', 'student'), ...(gs.length ? [where('grade', 'in', gs)] : [])));
      for (let i = 0; i < ids.length; i += 30) { const ch = ids.slice(i, i + 30);
        L(query(scol('assignments'), where('courseId', 'in', ch), ...win()));
        L(query(scol('submissions'), where('courseId', 'in', ch), where('status', '==', 'submitted'))); }
    } else {
      L(query(scol('assignments'), ...(HL ? [where('dueKey', '>=', day(0))] : win()))); L(scol('invites'));
      L(query(users_, inSchool, ...(HL ? [where('approved', '==', false)] : [])));
      if (HL) { const st = [inSchool, where('role', '==', 'student'), where('approved', '==', true)];
        try { await Promise.all([getCountFromServer(query(users_, ...st)), getCountFromServer(query(users_, ...st, where('seen', '<', day(-14))))]); reads += 2; } catch (e) { err(stats.errors, e); } }
      L(query(scol('issues'), where('visibility', '==', 'schoolOnly'))); L(query(scol('issues'), where('visibility', '==', 'classSummary')));
      L(scol('meetings')); L(scol('checks'));
      try { const wk = day(-7); const q = [where('status', '==', 'submitted')];
        await Promise.all([getCountFromServer(query(scol('submissions'), ...q)), getCountFromServer(query(scol('submissions'), ...q, where('submittedOn', '<=', wk)))]); reads += 2; } catch (e) { err(stats.errors, e); }
    }
  }
  if (role === 'student') {
    const pub = [...mine, where('published', '==', true)];
    L(query(scol('timetable'), ...mine)); L(query(scol('courses'), ...pub)); L(query(scol('assignments'), ...pub, ...win()));
    L(query(scol('submissions'), where('studentId', '==', u.uid), ...win()));
    L(query(scol('attendance'), where('studentId', '==', u.uid), where('date', '>=', day(-7))));
  }
  if (role === 'parent') for (const cid of (me.children || []).slice(0, 6)) {
    const k = await (L(doc(db, 'users', cid)), pending[pending.length - 1]); const kd = k && k.data(); if (!kd) continue;
    const pub = [where('grade', '==', kd.grade), where('class', '==', kd.class), where('published', '==', true)];
    L(query(scol('courses'), ...pub)); L(query(scol('assignments'), ...pub, ...win()));
    L(query(scol('timetable'), where('grade', '==', kd.grade), where('class', '==', kd.class)));
    L(query(scol('submissions'), where('studentId', '==', cid), ...win()));
    L(query(scol('attendance'), where('studentId', '==', cid), where('date', '>=', day(-7))));
  }
  if (role !== 'admin') {
    if (role === 'student' || role === 'parent') { L(query(scol('issues'), where('createdBy', '==', u.uid))); L(query(scol('issues'), ...mine, where('visibility', '==', 'classSummary'))); L(query(scol('meetings'), ...mine)); }
  }
  await Promise.all(pending);
  // checkUsage: two reads
  try { await getDoc(doc(db, 'schools', sch, 'usage', day(0))); await getDoc(doc(db, 'usageAll', day(0))); reads += 2; } catch (e) { err(stats.errors, e); }
  stats.ready.push(Date.now() - t0); stats.reads.push(reads); stats.kb.push(Math.round(bytes / 1024)); loaded = true;
  // flushReads: every device adds to its school's counter and the shared counter
  { const t1 = Date.now(); try { await setDoc(doc(db, 'schools', sch, 'usage', day(0)), { reads: increment(reads) }, { merge: true }); await setDoc(doc(db, 'usageAll', day(0)), { reads: increment(reads) }, { merge: true }); stats.counterMs.push(Date.now() - t1); } catch (e) { err(stats.counterErr, e); } }
  if (handIn && role === 'student') {
    const a = pl.courses.find(c => c.grade === me.grade && c.class === me.class && c.title === 'Arabic'); const aid = `${a.id}-a10`; // due in a few days
    await new Promise(r => setTimeout(r, Math.random() * 5000));
    const t2 = Date.now();
    try { await setDoc(doc(db, 'schools', sch, 'submissions', aid + '_' + u.uid), { text: 'My answer for the load test', link: '', answers: {}, submittedOn: day(0), submittedAt: serverTimestamp(), dueKey: day(5), assignmentId: aid, courseId: a.id, studentId: u.uid, studentName: me.name, grade: me.grade, class: me.class, status: 'submitted', score: null, feedback: '' }); stats.writeMs.push(Date.now() - t2); }
    catch (e) { err(stats.writeErr, e); }
  }
}
const T = Date.now(), DEADLINE = +(process.env.DEADLINE || 0) * 1000;
const all = Promise.all(users.map(c => client(c).catch(e => err(stats.errors, e))));
await (DEADLINE ? Promise.race([all, new Promise(r => setTimeout(r, DEADLINE))]) : all);
stats.notReadyByDeadline = users.length - stats.ready.length;
await new Promise(r => setTimeout(r, +(process.env.HOLD || 12000))); // keep listening to count live updates
stats.wall = Date.now() - T;
console.log(JSON.stringify(stats));
process.exit(0);
