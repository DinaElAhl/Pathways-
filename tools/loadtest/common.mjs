// Shared settings for the Pathways LMS load test (local emulators only, never the live project).
export const P = process.env.PROJ || 'demo-load';
export const FS_PORT = +(process.env.FS_PORT || 8180), AU_PORT = +(process.env.AU_PORT || 9199);
export const AU = `http://127.0.0.1:${AU_PORT}/identitytoolkit.googleapis.com/v1`;
export const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
export const GRADES = ['Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9'];
export const CLASSES = ['A', 'B', 'C', 'D'];
export const SUBJECTS = ['Arabic', 'Qur’an', 'Islamic Studies', 'English', 'Maths', 'Science'];
// Builds a plan of one school: students spread evenly over grades x classes.
export function plan(sch, nStudents) {
  const perGrade = Math.max(1, Math.min(CLASSES.length * 2, Math.ceil(nStudents / 25 / GRADES.length))); // about 25 students a class
  const classes = []; for (const g of GRADES) for (let k = 0; k < perGrade; k++) classes.push({ g, c: String.fromCharCode(65 + k) });
  const perClass = Math.ceil(nStudents / classes.length);
  const nTeach = Math.max(4, Math.ceil(classes.length * SUBJECTS.length / 6)); // each teacher ~6 courses
  const st = [], teach = [], par = [], courses = [];
  for (let i = 0; i < nStudents; i++) { const k = classes[Math.floor(i / perClass) % classes.length]; st.push({ uid: `${sch}-s${i}`, email: `${sch}-s${i}@load.test`, grade: k.g, class: k.c, name: `Student ${i}` }); }
  for (let i = 0; i < nTeach; i++) teach.push({ uid: `${sch}-t${i}`, email: `${sch}-t${i}@load.test`, name: `Teacher ${i}` });
  let ci = 0; for (const k of classes) for (const subj of SUBJECTS) { courses.push({ id: `${sch}-c${ci}`, title: subj, grade: k.g, class: k.c, teacherId: teach[ci % nTeach].uid, teacherName: teach[ci % nTeach].name }); ci++; }
  for (let i = 0; i < Math.round(nStudents * 0.8); i++) par.push({ uid: `${sch}-p${i}`, email: `${sch}-p${i}@load.test`, name: `Parent ${i}`, children: [st[i].uid].concat(i % 4 === 0 && st[i + 1] ? [st[i + 1].uid] : []) });
  return { sch, st, teach, par, courses, admin: { uid: `${sch}-admin`, email: `${sch}-admin@load.test`, name: 'Head' } };
}
