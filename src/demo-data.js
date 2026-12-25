// Sample school for the preview (?demo=…). Dates are worked out from today, so the work, the thermometer and the
// calendar always look current. Everything is made up: no real person, school or record.
export const DEMO_SCHOOL = 'demo-school';
export const DEMO_USERS = {
  student: { uid: 'demo-yusuf', email: 'yusuf@preview.pathways', name: 'Yusuf Adel' },
  parent: { uid: 'demo-parent', email: 'adel@preview.pathways', name: 'Adel Mahmoud' },
  teacher: { uid: 'demo-teacher', email: 'ahmed@preview.pathways', name: 'Mr. Ahmed Saleh' },
  admin: { uid: 'demo-head', email: 'huda@preview.pathways', name: 'Ms. Huda Kamal' }
};
export function sampleData(now, TS) {
  const S = DEMO_SCHOOL, o = {}, day = n => new Date(now + n * 864e5).toISOString().slice(0, 10), at = n => new TS(now + n * 864e5);
  const put = (path, d) => { o[path] = d; };
  const sc = (c, id, d) => put(`schools/${S}/${c}/${id}`, d);
  put(`schools/${S}`, { name: 'Pathways Demo School', code: 'DEMO01', kind: 'school', grades: ['Grade 5', 'Grade 6'], classes: ['A', 'B'], status: 'active', createdBy: 'demo-head', country: 'EG', city: 'Cairo' });
  const user = (uid, d) => put(`users/${uid}`, { schoolId: S, approved: true, email: uid.replace('demo-', '') + '@preview.pathways', createdAt: at(-60), grade: '', class: '', seen: day(-1), ...d });
  user('demo-head', { role: 'admin', name: 'Ms. Huda Kamal', addr: 'f' });
  user('demo-teacher', { role: 'teacher', name: 'Mr. Ahmed Saleh', addr: 'm' });
  user('demo-teacher2', { role: 'teacher', name: 'Ms. Sarah Ali', addr: 'f' });
  user('demo-parent', { role: 'parent', name: 'Adel Mahmoud', children: ['demo-yusuf', 'demo-maryam'], addr: 'm' });
  user('demo-parent2', { role: 'parent', name: 'Rania Fouad', children: ['demo-mona'], addr: 'f' });
  const g5a = [['demo-yusuf', 'Yusuf Adel', 'm'], ['demo-mona', 'Mona Ali', 'f'], ['demo-omar', 'Omar Hassan', 'm'], ['demo-laila', 'Laila Samir', 'f'], ['demo-adam', 'Adam Youssef', 'm'], ['demo-nour', 'Nour Ibrahim', 'f'], ['demo-karim', 'Karim Tarek', 'm'], ['demo-salma', 'Salma Fathy', 'f']];
  g5a.forEach(([u, n, a]) => user(u, { role: 'student', name: n, grade: 'Grade 5', class: 'A', addr: a }));
  user('demo-maryam', { role: 'student', name: 'Maryam Adel', grade: 'Grade 6', class: 'A', addr: 'f' });
  user('demo-ziad', { role: 'student', name: 'Ziad Mostafa', grade: 'Grade 6', class: 'A', addr: 'm' });
  user('demo-hana', { role: 'student', name: 'Hana Gamal', grade: 'Grade 5', class: 'B', addr: 'f' });
  // two new sign-ups waiting for the school to approve them
  user('demo-new1', { role: 'student', name: 'Tamer Nabil', grade: 'Grade 5', class: 'A', approved: false, createdAt: at(-1) });
  user('demo-new2', { role: 'parent', name: 'Dalia Hosny', children: [], approved: false, createdAt: at(-2) });
  const T1 = ['demo-teacher', 'Mr. Ahmed Saleh'], T2 = ['demo-teacher2', 'Ms. Sarah Ali'];
  const courses = [['ar', 'Arabic Language', T1], ['qr', 'Qur’an and Tajweed', T1], ['is', 'Islamic Studies', T1], ['en', 'English', T2], ['sc', 'Science', T2]];
  courses.forEach(([id, title, t]) => sc('courses', 'c-' + id, { title, grade: 'Grade 5', class: 'A', teacherId: t[0], teacherName: t[1], published: true, credits: 0, createdAt: at(-60) }));
  sc('courses', 'c-6ar', { title: 'Arabic Language', grade: 'Grade 6', class: 'A', teacherId: T2[0], teacherName: T2[1], published: true, createdAt: at(-60) });
  // lessons built with the E² blueprint
  const e2 = (hook, teach, practice, connect, reflect) => ({ hook, teach, practice, connect, reflect });
  const lesson = (cid, id, order, title, objective, steps, extra = {}) => sc('lessons', id, { courseId: cid, grade: 'Grade 5', class: 'A', title, unit: 'Unit 2', objective, e2: steps, criteria: ['I can explain the idea in my own words', 'I can give one example'], diff: { support: 'Use the word cards on the board.', extension: 'Write two more examples of your own.' }, levers: ['curiosity', 'participation', 'feedback'], video: '', body: '', links: '', order, published: true, releaseOn: '', ...extra });
  lesson('c-ar', 'l-ar1', 1, 'The sun and moon letters', 'Read words that start with sun and moon letters correctly.', e2('Say “ash-shams” and “al-qamar”. What do you notice about the “l”?', 'Model five words of each kind and sort them on the board.', 'In pairs, sort twelve word cards into sun and moon letters.', 'Find three sun-letter words on the classroom walls.', 'Which letter was hardest to sort? Why?'));
  lesson('c-ar', 'l-ar2', 2, 'Describing my family', 'Use five adjectives to describe family members.', e2('Show a family photo and ask: who is kind? who is tall?', 'Teach five adjectives with actions.', 'Write three sentences about your family.', 'Share one sentence with your family at dinner.', 'Which adjective will you use tomorrow?'));
  lesson('c-ar', 'l-ar3', 3, 'Reading a short story', 'Answer questions about a short story.', e2('Show the cover and guess the story.', 'Read aloud and stop at three key moments.', 'Answer four questions in your notebook.', 'Tell the story to a younger brother or sister.', 'What was the most important moment?'), { releaseOn: day(4) });
  lesson('c-qr', 'l-qr1', 1, 'Surat Al-Asr: meaning and recitation', 'Recite Surat Al-Asr with correct madd and explain its message.', e2('What is the most valuable thing you own? Is time valuable?', 'Recite slowly and mark each madd together.', 'Recite in pairs and give one kind correction.', 'Plan one good use of your time this evening.', 'Which verse will you remember this week?'));
  lesson('c-qr', 'l-qr2', 2, 'Rules of noon sakinah: idh-har', 'Spot idh-har in five verses.', e2('Listen to two recitations: what is different?', 'Show the six throat letters with a song.', 'Find idh-har in the given verses.', 'Listen for idh-har in Fajr prayer.', 'Rate your confidence from 1 to 5.'));
  lesson('c-is', 'l-is1', 1, 'Kindness to neighbours', 'Give three ways the Prophet ﷺ taught kindness to neighbours.', e2('Who is your neighbour? Draw your street.', 'Tell the hadith and its story.', 'Plan a small kind act in groups.', 'Do your kind act this week and tell us.', 'How did your neighbour react?'));
  lesson('c-en', 'l-en1', 1, 'Past simple: my weekend', 'Write five sentences in the past simple.', e2('What did you do last Friday? Mime it.', 'Regular and irregular verbs with a timeline.', 'Write about your weekend.', 'Tell a friend at break.', 'Which verb was new for you?'));
  lesson('c-sc', 'l-sc1', 1, 'States of matter', 'Name the three states of matter with examples.', e2('Ice, water and steam: what is the same?', 'Particles model with students as particles.', 'Sort pictures into solid, liquid and gas.', 'Find each state in your kitchen.', 'What surprised you?'));
  sc('lessons', 'l-ar-mat', { courseId: 'c-ar', grade: 'Grade 5', class: 'A', kind: 'material', title: 'Unit 2 word cards', unit: 'Unit 2', body: 'Print these for practice at home.', links: '', published: true, order: 900 });
  // work: late, due today, quiz tomorrow, this week, marked, later
  const work = (cid, id, d) => sc('assignments', id, { courseId: cid, grade: 'Grade 5', class: 'A', type: 'task', questions: [], points: 10, published: true, rubric: [], versions: {}, category: 'homework', instructions: 'Answer in full sentences.', unit: 'Unit 2', releaseOn: '', createdBy: 'demo-teacher', createdAt: at(-20), ...d, dueKey: d.due || '9999-12-31' });
  work('c-ar', 'a-ar-late', { title: 'Write about your family', due: day(-3), instructions: 'Write five sentences about your family. Use at least three adjectives from the lesson.' });
  work('c-ar', 'a-ar-today', { title: 'Sun and moon letters worksheet', due: day(0), instructions: 'Sort the twenty words into sun and moon letters. Read each one aloud.' });
  work('c-ar', 'a-ar-old', { title: 'Reading log, week 1', due: day(-14), category: 'classwork' });
  work('c-qr', 'a-qr-quiz', { type: 'quiz', title: 'Noon sakinah quiz', due: day(1), category: 'quiz', attempts: 2, timeLimit: 0, shuffle: false, instructions: 'Choose or write the best answer.',
    questions: [{ q: 'How many throat letters make idh-har?', options: ['Four', 'Six', 'Eight'] }, { q: 'Which letter is a throat letter?', options: ['ب', 'ع', 'م'] }, { q: 'Write the name of the rule when noon sakinah meets a throat letter.', options: [] }, { kind: 'match', q: 'Match each rule to its meaning.', left: ['Idh-har', 'Idgham', 'Iqlab'], options: ['Clear', 'Merge', 'Change to meem'] }] });
  sc('answerKeys', 'a-qr-quiz', { answers: [1, 1, 'idh-har|izhar|الإظهار', '0,1,2'], why: ['ء ه ع ح غ خ', 'ع is pronounced from the throat', '', ''] });
  work('c-qr', 'a-qr-recite', { title: 'Recite Surat Al-Asr', due: day(3), record: true, reciteText: 'وَالْعَصْرِ إِنَّ الْإِنسَانَ لَفِي خُسْرٍ إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ', instructions: 'Record yourself reciting the whole surah slowly.', category: 'project' });
  work('c-is', 'a-is-week', { title: 'My kind act for a neighbour', due: day(5), instructions: 'Write what you did, how your neighbour felt and what you learned.' });
  work('c-is', 'a-is-later', { title: 'Poster: rights of neighbours', due: day(12), category: 'project' });
  work('c-en', 'a-en-marked', { title: 'My weekend in the past simple', due: day(-6), createdBy: 'demo-teacher2' });
  work('c-sc', 'a-sc-marked', { title: 'States of matter at home', due: day(-9), createdBy: 'demo-teacher2' });
  work('c-sc', 'a-sc-week', { title: 'Ice melting experiment', due: day(4), createdBy: 'demo-teacher2' });
  sc('assignments', 'a-6ar', { courseId: 'c-6ar', grade: 'Grade 6', class: 'A', type: 'task', title: 'Summary of chapter 3', due: day(2), dueKey: day(2), points: 10, published: true, questions: [], rubric: [], versions: {}, category: 'homework', instructions: 'Write a short summary.', createdAt: at(-5) });
  // hand-ins: Yusuf's marked work, and classmates' work for the teacher to mark
  const sub = (aid, cid, [u, n], d) => sc('submissions', aid + '_' + u, { assignmentId: aid, courseId: cid, studentId: u, studentName: n, grade: 'Grade 5', class: 'A', dueKey: d.dueKey, text: d.text || 'My answer.', link: '', feedback: '', score: null, status: 'submitted', submittedOn: d.dueKey, ...d });
  const Y = g5a[0];
  sub('a-en-marked', 'c-en', Y, { dueKey: day(-6), status: 'marked', score: 8, feedback: 'Great verbs, Yusuf! Check the spelling of “went”.', submittedOn: day(-7) });
  sub('a-sc-marked', 'c-sc', Y, { dueKey: day(-9), status: 'marked', score: 9, feedback: 'Excellent examples from your kitchen.', submittedOn: day(-9) });
  sub('a-ar-old', 'c-ar', Y, { dueKey: day(-14), status: 'marked', score: 7, feedback: 'Good effort. Read a little more each day.', submittedOn: day(-15) });
  g5a.slice(1).forEach((s, i) => {
    sub('a-ar-old', 'c-ar', s, { dueKey: day(-14), status: 'marked', score: 6 + (i % 4), submittedOn: day(-15) });
    sub('a-en-marked', 'c-en', s, { dueKey: day(-6), status: 'marked', score: 5 + (i % 5), submittedOn: day(-7) });
    if (i < 5) sub('a-ar-late', 'c-ar', s, { dueKey: day(-3), text: 'My family is kind. My father is tall. My mother is patient.', submittedOn: day(-4 + (i % 2)) });
    if (i < 3) sub('a-ar-today', 'c-ar', s, { dueKey: day(0), text: 'Sun: ash-shams, at-tuffah. Moon: al-qamar, al-kitab.', submittedOn: day(0) });
  });
  sub('a-qr-quiz', 'c-qr', g5a[2], { dueKey: day(1), text: '', answers: { 0: 1, 1: 1, 2: 'idh-har', 3: '0,1,2' }, submittedOn: day(0) });
  // attendance for the last school days (Sunday to Thursday)
  for (let k = -7; k <= 0; k++) { const d = day(k), wd = new Date(d + 'T12:00:00').getDay(); if (wd === 5 || wd === 6) continue;
    for (const [cid] of [['c-ar'], ['c-qr']]) g5a.forEach(([u], i) => sc('attendance', `${cid}_${d}_${u}`, { courseId: cid, studentId: u, date: d, status: (u === 'demo-yusuf' && k === -2 && cid === 'c-ar') || (i === 5 && k === -1) ? 'absent' : i === 3 && k === -3 ? 'late' : 'present', grade: 'Grade 5', class: 'A', markedBy: 'demo-teacher' })); }
  // weekly timetable (Sunday to Thursday)
  const tt = (id, cid, title, t, days, start, mode = 'room', d = {}) => sc('timetable', id, { courseId: cid, grade: 'Grade 5', class: 'A', title, teacherId: t[0], teacherName: t[1], repeat: 'weekly', days, from: day(-60), until: '', date: '', start, minutes: 45, mode, link: '', room: mode === 'room' ? 'Room 5A' : '', ...d });
  tt('tt-ar', 'c-ar', 'Arabic Language', T1, [0, 1, 2, 3, 4], '08:00');
  tt('tt-qr', 'c-qr', 'Qur’an and Tajweed', T1, [0, 2, 4], '08:50');
  tt('tt-is', 'c-is', 'Islamic Studies', T1, [1, 3], '08:50');
  tt('tt-en', 'c-en', 'English', T2, [0, 1, 2, 3], '10:00');
  tt('tt-sc', 'c-sc', 'Science', T2, [1, 4], '11:00');
  sc('timetable', 'tt-6ar', { courseId: 'c-6ar', grade: 'Grade 6', class: 'A', title: 'Arabic Language', teacherId: T2[0], teacherName: T2[1], repeat: 'weekly', days: [0, 2], from: day(-60), until: '', date: '', start: '12:00', minutes: 45, mode: 'room', link: '', room: 'Room 6A' });
  // news, messages, class questions, Parent Voice
  sc('news', 'n1', { title: 'School trip to the Science Museum', body: 'Grade 5 visits the museum next week. Please send the signed form and a packed lunch.', audience: 'school', grade: '', class: '', date: day(-1), createdAt: at(-1), authorId: 'demo-head', authorName: 'Ms. Huda Kamal' });
  sc('news', 'n2', { title: 'Qur’an competition', body: 'Students who want to take part can record their recitation by Thursday.', audience: 'class', grade: 'Grade 5', class: 'A', date: day(-2), createdAt: at(-2), authorId: 'demo-teacher', authorName: 'Mr. Ahmed Saleh' });
  sc('news', 'n3', { title: 'Parents’ evening', body: 'Book a ten-minute talk with each teacher from the Calendar page.', audience: 'school', grade: '', class: '', date: day(-5), createdAt: at(-5), authorId: 'demo-head', authorName: 'Ms. Huda Kamal' });
  const roleOf = u => u === 'demo-head' ? 'admin' : /teacher/.test(u) ? 'teacher' : /parent/.test(u) ? 'parent' : 'student';
  const msg = (id, from, fromName, to, toName, body, ago) => sc('messages', id, { from, fromName, fromRole: roleOf(from), to, toName, body, date: day(-Math.floor(ago)), createdAt: at(-ago), read: ago > 1 });
  msg('m1', 'demo-parent', 'Adel Mahmoud', 'demo-teacher', 'Mr. Ahmed Saleh', 'Salam Mr. Ahmed, Yusuf was ill on Tuesday. Could you tell me what he missed in Arabic?', 2);
  msg('m2', 'demo-teacher', 'Mr. Ahmed Saleh', 'demo-parent', 'Adel Mahmoud', 'Wa alaykum assalam. He missed the family lesson. The task is on his Home page, due a few days ago.', 1.5);
  msg('m3', 'demo-teacher', 'Mr. Ahmed Saleh', 'demo-yusuf', 'Yusuf Adel', 'Well done on your reading log, Yusuf. Keep going!', 0.5);
  msg('m4', 'demo-head', 'Ms. Huda Kamal', 'demo-teacher', 'Mr. Ahmed Saleh', 'Could you send me the Grade 5 Qur’an competition list by Thursday?', 0.3);
  sc('posts', 'p1', { courseId: 'c-ar', grade: 'Grade 5', class: 'A', parentId: '', text: 'Is “ash-shams” a sun letter word because of the shadda?', authorId: 'demo-mona', authorName: 'Mona Ali', role: 'student', answer: false, at: at(-1) });
  sc('posts', 'p2', { courseId: 'c-ar', grade: 'Grade 5', class: 'A', parentId: 'p1', text: 'Yes! The shadda on the sun letter shows the “l” is not said.', authorId: 'demo-teacher', authorName: 'Mr. Ahmed Saleh', role: 'teacher', answer: true, at: at(-0.8) });
  sc('issues', 'i1', { title: 'Too much homework on Thursdays', description: 'Three subjects set homework for the weekend at the same time.', category: categoryFirst(), priority: 'Medium', grade: 'Grade 5', class: 'A', status: 'reported', visibility: 'classSummary', owner: '', due: '', schoolResponse: '', created: day(-4), createdBy: 'demo-parent', createdAt: at(-4) });
  sc('issues', 'i2', { title: 'Water fountain broken on floor 2', description: 'Children have no water near their class.', category: categoryFirst(), priority: 'High', grade: 'Grade 5', class: 'A', status: 'verified', visibility: 'schoolOnly', owner: 'Facilities', due: day(3), schoolResponse: 'A plumber is coming this week.', created: day(-6), createdBy: 'demo-parent2', createdAt: at(-6) });
  sc('meetings', 'mt1', { title: 'Class parents’ meeting', date: day(6), grade: 'Grade 5', class: 'A', agenda: 'Homework plan\nTrip\nQur’an competition', minutes: '', actions: '', createdBy: 'demo-head' });
  sc('consents', 'demo-yusuf', { studentId: 'demo-yusuf', studentName: 'Yusuf Adel', by: 'demo-parent', byName: 'Adel Mahmoud', method: 'app', version: '2026-12', at: at(-30) });
  // school building: rooms with who's in right now
  const room = (id, d) => sc('rooms', id, { audience: 'all', status: 'open', link: '', shelf: '', courseId: '', courseTitle: '', knock: true, colorSet: true, updatedAt: at(-1), ...d });
  room('r-head', { name: 'Ms. Huda · Head’s office', kind: 'office', ownerId: 'demo-head', ownerName: 'Ms. Huda Kamal', color: '#e06470', order: 0 });
  room('r-ahmed', { name: 'Mr. Ahmed · Office', kind: 'office', ownerId: 'demo-teacher', ownerName: 'Mr. Ahmed Saleh', color: '#f08a3c', status: 'busy', order: 1 });
  room('r-5a', { name: 'Grade 5 · A classroom', kind: 'classroom', ownerId: 'demo-teacher', ownerName: 'Mr. Ahmed Saleh', color: '#3d8bd9', knock: false, order: 2, shelf: 'Sun and moon letters game | https://wordwall.net/\nWord cards | https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit' });
  room('r-lib', { name: 'Library', kind: 'library', ownerId: 'demo-teacher2', ownerName: 'Ms. Sarah Ali', color: '#8b6cd8', knock: false, order: 3, shelf: 'Reading log | https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit\nStory of the week | https://www.storyweaver.org.in/\nScience facts | https://www.khanacademy.org/science' });
  room('r-study', { name: 'Quiet study hall', kind: 'study', audience: 'students', ownerId: 'demo-teacher2', ownerName: 'Ms. Sarah Ali', color: '#2f8f5b', knock: false, order: 4 });
  room('r-staff', { name: 'Staff room', kind: 'staff', audience: 'staff', ownerId: 'demo-head', ownerName: 'Ms. Huda Kamal', color: '#f5c518', knock: false, order: 5 });
  room('r-help', { name: 'Help desk', kind: 'help', ownerId: 'demo-head', ownerName: 'Ms. Huda Kamal', color: '#22a39a', knock: false, status: 'away', order: 6 });
  const here = (u, n, r, role) => sc('presence', u, { room: r, name: n, role, at: new TS(now - 2 * 6e4) });
  here('demo-mona', 'Mona Ali', 'r-lib', 'student'); here('demo-omar', 'Omar Hassan', 'r-lib', 'student'); here('demo-laila', 'Laila Samir', 'r-lib', 'student');
  here('demo-karim', 'Karim Tarek', 'r-study', 'student'); here('demo-teacher2', 'Ms. Sarah Ali', 'r-staff', 'teacher'); here('demo-salma', 'Salma Fathy', 'r-5a', 'student');
  return o;
}
function categoryFirst() { return 'Academics'; }
