// Seeds N schools of M students into the local emulator. Usage: node seed.mjs <schools> <studentsPerSchool>
import fs from 'fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, writeBatch } from 'firebase/firestore';
import { P, FS_PORT, AU, day, SUBJECTS, plan } from './common.mjs';
const nS = +process.argv[2] || 1, nSt = +process.argv[3] || 500;
const env = await initializeTestEnvironment({ projectId: P, firestore: { rules: fs.readFileSync('/home/user/pathways/firestore.rules', 'utf8'), host: '127.0.0.1', port: FS_PORT } });
for (let i = 0; ; i++) { try { await env.clearFirestore(); break; } catch (e) { if (i > 8) throw e; await new Promise(r => setTimeout(r, 2000)); } }
await fetch(`${AU.replace('/identitytoolkit.googleapis.com/v1', '')}/emulator/v1/projects/${P}/accounts`, { method: 'DELETE' });
const t0 = Date.now();
let docs = 0; const plans = [];
for (let s = 0; s < nS; s++) plans.push(plan('sch' + s, nSt));
// accounts (auth emulator)
const accts = plans.flatMap(p => [p.admin, ...p.teach, ...p.st, ...p.par]);
async function mk(a) {
  const r = await fetch(`${AU}/projects/${P}/accounts`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ localId: a.uid, email: a.email, password: 'pass1234', emailVerified: true }) });
  if (!r.ok) throw new Error(await r.text());
}
for (let i = 0; i < accts.length; i += 50) await Promise.all(accts.slice(i, i + 50).map(mk));
console.log('accounts', accts.length, ((Date.now() - t0) / 1000).toFixed(1) + 's');
await env.withSecurityRulesDisabled(async c => {
  const db = c.firestore();
  let b = writeBatch(db), n = 0;
  const put = async (path, data) => { b.set(doc(db, ...path), data); n++; docs++; if (n >= 450) { await b.commit(); b = writeBatch(db); n = 0; } };
  for (const p of plans) {
    const S = p.sch, grades = [...new Set(p.st.map(x => x.grade))], classes = [...new Set(p.st.map(x => x.class))];
    await put(['schools', S], { name: 'Load School ' + S, code: S.toUpperCase().padEnd(6, 'X'), kind: 'school', grades, classes, status: 'active', createdBy: p.admin.uid });
    const u = (a, d) => put(['users', a.uid], { schoolId: S, approved: true, email: a.email, name: a.name, createdAt: new Date(), grade: '', class: '', ...d });
    await u(p.admin, { role: 'admin' });
    for (const a of p.teach) await u(a, { role: 'teacher' });
    for (const a of p.st) await u(a, { role: 'student', grade: a.grade, class: a.class });
    for (const a of p.par) await u(a, { role: 'parent', children: a.children });
    for (const c of p.courses) await put(['schools', S, 'courses', c.id], { title: c.title, grade: c.grade, class: c.class, teacherId: c.teacherId, teacherName: c.teacherName, published: true });
    // 2 pieces of work a week per course: 8 in the last 30 days, 4 coming up in the next 2 weeks
    const asg = [];
    for (const c of p.courses) for (let k = -8; k < 4; k++) { const due = day(k * 3.5 + 1 | 0), id = `${c.id}-a${k + 8}`;
      asg.push({ id, c, due }); await put(['schools', S, 'assignments', id], { courseId: c.id, grade: c.grade, class: c.class, title: `${c.title} work ${k + 8}`, due, dueKey: due, published: true, type: 'task', points: 10, category: 'homework', questions: [], rubric: [], versions: {}, instructions: 'Do the exercise.', createdAt: new Date() }); }
    // hand-ins for past work: 60% marked, 25% waiting, 15% missing
    for (const st of p.st) for (const a of asg) { if (a.c.grade !== st.grade || a.c.class !== st.class || a.due >= day(0)) continue;
      const r = Math.random(); if (r < 0.15) continue;
      await put(['schools', S, 'submissions', a.id + '_' + st.uid], { assignmentId: a.id, courseId: a.c.id, studentId: st.uid, studentName: st.name, grade: st.grade, class: st.class, dueKey: a.due, text: 'My answer', link: '', submittedOn: a.due, status: r < 0.75 ? 'marked' : 'submitted', score: r < 0.75 ? 7 : null, feedback: '' }); }
    // attendance: last 5 school days, every course
    for (const st of p.st) for (const c of p.courses) { if (c.grade !== st.grade || c.class !== st.class) continue;
      for (let d = -6; d <= 0; d++) { const dt = day(d), wd = new Date(dt).getUTCDay(); if (wd === 5 || wd === 6) continue; await put(['schools', S, 'attendance', `${c.id}_${dt}_${st.uid}`], { courseId: c.id, studentId: st.uid, date: dt, status: Math.random() < 0.94 ? 'present' : 'absent', grade: st.grade, class: st.class }); } }
    for (let i = 0; i < 20; i++) await put(['schools', S, 'news', 'n' + i], { title: 'News ' + i, body: 'Text', audience: 'school', grade: '', class: '', createdAt: new Date(Date.now() - i * 864e5), date: day(-i), authorId: p.admin.uid, authorName: 'Head' });
    for (const c of p.courses) await put(['schools', S, 'timetable', `${c.id}-tt`], { courseId: c.id, grade: c.grade, class: c.class, title: c.title, teacherId: c.teacherId, teacherName: c.teacherName, repeat: 'weekly', days: [0, 2, 4], from: day(-60), until: '', date: '', start: '08:00', minutes: 45, mode: 'room', link: '', room: '' }); // one record per class slot, repeated weekly
    for (let i = 0; i < p.par.length; i += 3) { const par = p.par[i], c = p.courses.find(x => x.grade === p.st[i].grade && x.class === p.st[i].class);
      await put(['schools', S, 'messages', 'm' + i], { from: par.uid, to: c.teacherId, fromName: par.name, toName: c.teacherName, text: 'Hello teacher', createdAt: new Date() }); }
  }
  if (n) await b.commit();
});
console.log('docs', docs, 'total', ((Date.now() - t0) / 1000).toFixed(1) + 's');
fs.writeFileSync('/home/user/work/load/plan.json', JSON.stringify({ nS, nSt }));
await env.cleanup(); process.exit(0);
