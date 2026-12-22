/* ---------- timetable and live classes (free plan: video runs on a free Jitsi room or the school's own Meet/Zoom link) ---------- */
let ttWeek = 0, ttEdit = null, ttMode = 'online', ttRepeat = 'weekly';
const DAY_KEYS = [0, 1, 2, 3, 4, 5, 6];
const dayName = (i, len = 'long') => new Date(2026, 0, 4 + i).toLocaleDateString(lang, { weekday: len }); // Jan 4 2026 is a Sunday
const ttAll = () => {
  if (isParent()) { const seen = new Set(); return Object.values(S.kidTT || {}).flat().filter(x => !seen.has(x.id) && seen.add(x.id)); }
  if (isStudent()) return S.timetable || [];
  if (isTeacher()) { const mine = new Set(myCourses().map(c => c.id)); return (S.timetable || []).filter(x => mine.has(x.courseId) || x.teacherId === uid()); }
  return filtered(S.timetable || []);
};
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const localToday = () => ymd(new Date());
function slotsOn(dateStr) {
  const wd = new Date(dateStr + 'T12:00:00').getDay();
  return ttAll().filter(x => x.repeat === 'once' ? x.date === dateStr
    : (x.days || []).includes(wd) && (!x.from || x.from <= dateStr) && (!x.until || dateStr <= x.until))
    .sort((a, b) => String(a.start).localeCompare(String(b.start)));
}
function slotTimes(x, dateStr) { const s = new Date(dateStr + 'T' + (x.start || '08:00') + ':00'); return { s, e: new Date(s.getTime() + (Number(x.minutes) || 45) * 6e4) }; }
function slotState(x, dateStr) {
  const { s, e } = slotTimes(x, dateStr), n = Date.now();
  if (n > e.getTime()) return 'over';
  if (n >= s.getTime()) return 'live';
  if (s.getTime() - n <= 15 * 6e4) return 'soon';
  return 'later';
}
const fmtTime = (hhmm) => { const [h, m] = String(hhmm || '00:00').split(':').map(Number); return new Date(2026, 0, 1, h, m).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' }); };
const ttCourse = x => (isParent() ? Object.values(S.kidCourses).flat() : S.courses).find(c => c.id === x.courseId) || {};
const ttTitle = x => x.title || ttCourse(x).title || L('Class', 'حصة', 'Cours');
function liveNow() {
  const d = localToday();
  return slotsOn(d).map(x => ({ x, d, st: slotState(x, d) })).filter(o => o.st === 'live' || o.st === 'soon');
}
function liveBanner() {
  const l = liveNow(); if (!l.length) return '';
  return l.map(({ x, d, st }) => `<div class="livebar ${st}"><div><b>${st === 'live' ? '🔴 ' + L('Live now', 'مباشر الآن', 'En direct') : '⏰ ' + L('Starting soon', 'تبدأ قريباً', 'Bientôt')}: ${esc(ttTitle(x))}</b><div class="hint">${fmtTime(x.start)} · ${esc(x.grade)} ${esc(x.class)} · ${esc(x.teacherName || '')}${x.mode === 'room' && x.room ? ' · ' + esc(x.room) : ''}</div></div>${joinButton(x, d, st)}</div>`).join('');
}
function joinButton(x, d, st) {
  if (x.mode === 'room') return `<span class="pill">🏫 ${esc(x.room || L('In school', 'في المدرسة', 'En classe'))}</span>`;
  if (!x.link) return '';
  if (st === 'live' || st === 'soon') return `<button class="joinbtn" onclick="joinLive('${esc(x.id)}','${d}')">▶ ${canTeach() ? L('Start class', 'ابدئي الحصة', 'Démarrer') : L('Join class', 'ادخل الحصة', 'Rejoindre')}</button>`;
  if (st === 'over') return `<span class="hint">${L('Finished', 'انتهت', 'Terminé')}</span>`;
  return `<span class="hint">${L('Join opens 15 min before', 'يفتح الدخول قبلها بـ١٥ دقيقة', 'Ouvre 15 min avant')}</span>`;
}
async function joinLive(id, d) {
  const x = ttAll().find(y => y.id === id); if (!x || !/^https:\/\//.test(x.link || '')) return;
  window.open(x.link, '_blank', 'noopener');
  if (isStudent()) { try { await F.setDoc(sdoc('joins', `${id}_${d}_${uid()}`), { ttId: id, courseId: x.courseId, date: d, studentId: uid(), studentName: me.name || '', at: F.serverTimestamp() }); } catch (e) { console.warn(e); } }
}
function weekDates() { const b = new Date(); b.setHours(12, 0, 0, 0); b.setDate(b.getDate() + ttWeek * 7); return DAY_KEYS.map(i => { const d = new Date(b); d.setDate(b.getDate() + i); return ymd(d); }); }
function timetablePage() {
  const dates = weekDates(), now = localToday();
  const head = viewTitle(navLabel('timetable'), L('Live classes and your weekly timetable', 'الحصص المباشرة وجدولك الأسبوعي', 'Cours en direct et emploi du temps'),
    `<div class="row">${canTeach() ? `<button onclick="scheduleClass()">＋ ${L('Schedule a class', 'جدولة حصة', 'Planifier un cours')}</button>` : ''}<button class="secondary" onclick="downloadIcs()">⤓ ${L('Add to my phone calendar', 'إضافة إلى تقويم هاتفي', 'Ajouter à mon agenda')}</button><button class="secondary" onclick="enableReminders()">🔔 ${L('Turn on reminders', 'تفعيل التنبيهات', 'Activer les rappels')}</button></div>`);
  const nav = `<div class="tabs"><button class="${ttWeek === 0 ? 'active' : ''}" onclick="setTtWeek(0)">${L('Next 7 days', 'الأيام السبعة القادمة', '7 prochains jours')}</button><button class="${ttWeek === 1 ? 'active' : ''}" onclick="setTtWeek(1)">${L('The week after', 'الأسبوع التالي', 'Semaine suivante')}</button></div>`;
  const days = dates.map(d => { const sl = slotsOn(d); if (!sl.length) return '';
    return `<div class="panel ttday"><h3>${d === now ? L('Today', 'اليوم', 'Aujourd’hui') + ' · ' : ''}${esc(new Date(d + 'T12:00:00').toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }))}</h3>
      ${sl.map(x => { const st = slotState(x, d), c = ttCourse(x); return `<div class="ttslot"><span class="tttime" style="border-color:${courseColor(c.id ? c : { id: x.courseId })}">${fmtTime(x.start)}<small>${Number(x.minutes) || 45} ${L('min', 'د', 'min')}</small></span>
        <div class="ttbody"><b>${x.mode === 'room' ? '🏫' : '🎥'} ${esc(ttTitle(x))}</b><div class="hint">${esc(x.grade)} ${esc(x.class)} · ${esc(x.teacherName || '')}${x.mode === 'room' && x.room ? ' · ' + esc(x.room) : ''}${x.repeat === 'once' ? '' : ' · ' + L('every week', 'كل أسبوع', 'chaque semaine')}</div></div>
        <div class="row">${joinButton(x, d, st)}${canTeach() ? `${x.mode !== 'room' ? `<button class="tablebtn secondary" onclick="whoJoined('${esc(x.id)}','${d}')">${L('Who joined', 'من حضر', 'Présents')}</button>` : ''}<button class="tablebtn secondary" onclick="scheduleClass('${esc(x.id)}')">${t('edit')}</button>` : ''}</div></div>`; }).join('')}</div>`; }).join('');
  return head + liveBanner() + nav + (days || `<div class="panel empty">${canTeach() ? L('No classes scheduled yet. Tap “Schedule a class” to add your first one.', 'لا توجد حصص مجدولة بعد. اضغطي «جدولة حصة» لإضافة أول حصة.', 'Aucun cours planifié. Touchez « Planifier un cours ».') : L('No classes scheduled for these days.', 'لا توجد حصص في هذه الأيام.', 'Aucun cours ces jours-ci.')}</div>`)
    + `<p class="hint">${L('Reminders: “Add to my phone calendar” puts every class in your phone’s calendar with an alert 10 minutes before. “Turn on reminders” also alerts you while Roots LMS is open.', 'التنبيهات: «إضافة إلى تقويم هاتفي» تضع كل حصة في تقويم الهاتف مع تنبيه قبلها بـ١٠ دقائق. و«تفعيل التنبيهات» ينبّهك أيضاً أثناء فتح Roots LMS.', 'Rappels : « Ajouter à mon agenda » place chaque cours dans l’agenda du téléphone avec une alerte 10 min avant. « Activer les rappels » vous alerte aussi quand Roots LMS est ouvert.')}</p>`;
}
function setTtWeek(w) { ttWeek = w; render(); }
function scheduleClass(id) {
  const x = id ? (S.timetable || []).find(y => y.id === id) : null; ttEdit = id || null;
  const cs = myCourses(); if (!cs.length) return notify(L('Create a course first.', 'أنشئي مقرراً أولاً.', 'Créez d’abord un cours.'));
  ttMode = x ? x.mode || 'online' : 'online'; ttRepeat = x ? x.repeat || 'weekly' : 'weekly';
  const days = x ? x.days || [] : [new Date().getDay()];
  modal(`<h2>${x ? L('Edit class', 'تعديل الحصة', 'Modifier le cours') : L('Schedule a class', 'جدولة حصة', 'Planifier un cours')}</h2>
  ${formSelect(navLabel('courses'), 'ttCourse', cs.map(c => c.id), x ? x.courseId : cs[0].id, cid => { const c = cs.find(y => y.id === cid); return c ? `${c.title} — ${c.grade} ${c.class}` : cid; })}
  ${formInput(L('Title (optional)', 'العنوان (اختياري)', 'Titre (facultatif)'), 'ttTitle', x ? x.title || '' : '', 'text', `maxlength="120" placeholder="${esc(L('e.g. Tajweed revision', 'مثال: مراجعة التجويد', 'ex. Révision'))}"`)}
  <div class="tabs"><button type="button" id="ttRw" class="${ttRepeat === 'weekly' ? 'active' : ''}" onclick="setTtRepeat('weekly')">${L('Every week', 'كل أسبوع', 'Chaque semaine')}</button><button type="button" id="ttRo" class="${ttRepeat === 'once' ? 'active' : ''}" onclick="setTtRepeat('once')">${L('One time', 'مرة واحدة', 'Une fois')}</button></div>
  <div id="ttWeekly" style="display:${ttRepeat === 'weekly' ? 'block' : 'none'}"><div class="field"><label>${L('Days', 'الأيام', 'Jours')}</label><div class="daypick">${DAY_KEYS.map(i => `<label><input type="checkbox" id="ttD${i}" ${days.includes(i) ? 'checked' : ''}> ${esc(dayName(i, 'short'))}</label>`).join('')}</div></div>
  <div class="formgrid">${formInput(L('From', 'من', 'Du'), 'ttFrom', x ? x.from || localToday() : localToday(), 'date')}${formInput(L('Until (optional)', 'حتى (اختياري)', 'Jusqu’au (facultatif)'), 'ttUntil', x ? x.until || '' : '', 'date')}</div></div>
  <div id="ttOnce" style="display:${ttRepeat === 'once' ? 'block' : 'none'}">${formInput(t('date'), 'ttDate', x ? x.date || localToday() : localToday(), 'date')}</div>
  <div class="formgrid">${formInput(L('Starts at', 'تبدأ الساعة', 'Début'), 'ttStart', x ? x.start : '09:00', 'time')}${formSelect(L('Length', 'المدة', 'Durée'), 'ttMin', ['30', '40', '45', '50', '60', '90'], String(x ? x.minutes || 45 : 45), v => v + ' ' + L('minutes', 'دقيقة', 'minutes'))}</div>
  <div class="tabs"><button type="button" id="ttMo" class="${ttMode === 'online' ? 'active' : ''}" onclick="setTtMode('online')">🎥 ${L('Online class', 'حصة أونلاين', 'En ligne')}</button><button type="button" id="ttMr" class="${ttMode === 'room' ? 'active' : ''}" onclick="setTtMode('room')">🏫 ${L('In school', 'في المدرسة', 'En classe')}</button></div>
  <div id="ttOnline" style="display:${ttMode === 'online' ? 'block' : 'none'}"><div class="field"><label for="ttLink">${L('Video link', 'رابط الفيديو', 'Lien vidéo')}</label><div class="row"><input id="ttLink" value="${esc(x ? x.link || '' : '')}" placeholder="https://meet.google.com/…" style="flex:1;min-width:0"><button type="button" class="secondary" onclick="makeRoom()">✨ ${L('Make a free video room', 'إنشاء غرفة فيديو مجانية', 'Créer une salle gratuite')}</button></div>
  <span class="hint">${L('Paste your Google Meet, Zoom or Teams link, or tap the button for a free Jitsi room. Jitsi may ask the teacher to sign in with Google when starting the room.', 'الصقي رابط Google Meet أو Zoom أو Teams، أو اضغطي الزر لغرفة Jitsi مجانية. قد يطلب Jitsi من المعلم تسجيل الدخول بحساب Google عند بدء الغرفة.', 'Collez votre lien Meet, Zoom ou Teams, ou créez une salle Jitsi gratuite. Jitsi peut demander à l’enseignant de se connecter avec Google.')}</span></div></div>
  <div id="ttRoom" style="display:${ttMode === 'room' ? 'block' : 'none'}">${formInput(L('Room', 'القاعة', 'Salle'), 'ttRoomName', x ? x.room || '' : '', 'text', 'maxlength="40"')}</div>
  ${x ? '' : `<label class="checkline"><input type="checkbox" id="ttTell" checked> ${L('Tell the class in Announcements', 'إبلاغ الفصل في الإعلانات', 'Prévenir la classe dans les annonces')}</label>`}
  <div class="row"><button onclick="saveClass()">${t('save')}</button>${x ? `<button class="warn" onclick="deleteClass('${esc(x.id)}')">${L('Delete', 'حذف', 'Supprimer')}</button>` : ''}<button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
function setTtRepeat(r) { ttRepeat = r; const w = document.getElementById('ttWeekly'), o = document.getElementById('ttOnce'); if (w) w.style.display = r === 'weekly' ? 'block' : 'none'; if (o) o.style.display = r === 'once' ? 'block' : 'none'; document.getElementById('ttRw').className = r === 'weekly' ? 'active' : ''; document.getElementById('ttRo').className = r === 'once' ? 'active' : ''; }
function setTtMode(m) { ttMode = m; document.getElementById('ttOnline').style.display = m === 'online' ? 'block' : 'none'; document.getElementById('ttRoom').style.display = m === 'room' ? 'block' : 'none'; document.getElementById('ttMo').className = m === 'online' ? 'active' : ''; document.getElementById('ttMr').className = m === 'room' ? 'active' : ''; }
function makeRoom() {
  const c = S.courses.find(y => y.id === val('ttCourse')) || {};
  const slug = String(c.title || 'Class').normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '').slice(0, 20) || 'Class';
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  const el = document.getElementById('ttLink'); if (el) el.value = `https://meet.jit.si/RootsLMS-${slug}-${rnd}`;
}
async function saveClass() {
  const c = S.courses.find(y => y.id === val('ttCourse')); if (!c) return;
  const days = DAY_KEYS.filter(i => { const el = document.getElementById('ttD' + i); return el && el.checked; });
  const link = val('ttLink').trim(), start = val('ttStart');
  if (!/^\d{2}:\d{2}$/.test(start)) return notify(L('Choose a start time.', 'اختاري وقت البدء.', 'Choisissez l’heure.'));
  if (ttRepeat === 'weekly' && !days.length) return notify(L('Tick at least one day.', 'اختاري يوماً واحداً على الأقل.', 'Cochez au moins un jour.'));
  if (ttMode === 'online' && !/^https:\/\/[^\s]+$/.test(link)) return notify(L('Add a video link that starts with https://, or tap “Make a free video room”.', 'أضيفي رابط فيديو يبدأ بـ https:// أو اضغطي «إنشاء غرفة فيديو مجانية».', 'Ajoutez un lien https:// ou créez une salle gratuite.'));
  const d = { courseId: c.id, grade: c.grade, class: c.class, title: val('ttTitle').trim().slice(0, 120), teacherId: c.teacherId || uid(), teacherName: c.teacherName || me.name || '',
    repeat: ttRepeat, days: ttRepeat === 'weekly' ? days : [], from: ttRepeat === 'weekly' ? val('ttFrom') || localToday() : '', until: ttRepeat === 'weekly' ? val('ttUntil') || '' : '', date: ttRepeat === 'once' ? val('ttDate') || localToday() : '',
    start, minutes: Number(val('ttMin')) || 45, mode: ttMode, link: ttMode === 'online' ? link.slice(0, 500) : '', room: ttMode === 'room' ? val('ttRoomName').trim().slice(0, 40) : '', updatedBy: uid(), updatedAt: F.serverTimestamp() };
  const tell = !ttEdit && document.getElementById('ttTell') && document.getElementById('ttTell').checked;
  closeModal();
  const ok = await guard(() => ttEdit ? F.updateDoc(sdoc('timetable', ttEdit), d) : F.addDoc(scol('timetable'), d));
  if (ok && tell) {
    const when = d.repeat === 'once' ? `${fmtDate(d.date)} ${fmtTime(d.start)}` : `${d.days.map(i => dayName(i)).join(L(', ', '، ', ', '))} ${fmtTime(d.start)}`;
    const body = (d.mode === 'online' ? L('Live online class', 'حصة مباشرة أونلاين', 'Cours en ligne') : L('Class in school', 'حصة في المدرسة', 'Cours en classe') + (d.room ? ' · ' + d.room : '')) + ': ' + when + '. ' + L('Open Timetable in Roots LMS to join and add it to your phone calendar.', 'افتح «الجدول» في Roots LMS للدخول وإضافتها إلى تقويم هاتفك.', 'Ouvrez l’emploi du temps dans Roots LMS pour rejoindre et l’ajouter à votre agenda.');
    await guard(() => F.addDoc(scol('news'), { title: ('📅 ' + (d.title || c.title)).slice(0, 160), body: body.slice(0, 4000), audience: 'class', grade: c.grade, class: c.class, date: today(), authorId: uid(), authorName: me.name || '', createdAt: F.serverTimestamp() }));
  }
}
function deleteClass(id) { closeModal(); ask(L('Delete this class from the timetable?', 'حذف هذه الحصة من الجدول؟', 'Supprimer ce cours ?'), () => guard(() => F.deleteDoc(sdoc('timetable', id)))); }
async function whoJoined(id, d) {
  const x = (S.timetable || []).find(y => y.id === id); if (!x) return;
  let js = [];
  try { js = list(await F.getDocs(F.query(scol('joins'), F.where('ttId', '==', id), F.where('date', '==', d)))); } catch (e) { return notify(t('loadErr')); }
  const roster = rosterFor(x.grade, x.class), inn = new Set(js.map(j => j.studentId));
  liveAtt = { x, d, inn: [...inn] };
  modal(`<h2>${L('Who joined', 'من حضر', 'Présents')}: ${esc(ttTitle(x))}</h2><p class="hint">${fmtDate(d)} · ${fmtTime(x.start)} · ${js.length}/${roster.length || '—'}</p>
  <div class="scroll" style="max-height:50vh">${roster.map(s => `<div class="row space item"><span>${esc(s.name)}</span>${inn.has(s.id) ? `<span class="pill">✓ ${L('Joined', 'دخل', 'Présent')}</span>` : `<span class="pill gold">${L('Not yet', 'لم يدخل', 'Pas encore')}</span>`}</div>`).join('') || js.map(j => `<div class="item">✓ ${esc(j.studentName)}</div>`).join('') || '<p class="hint">—</p>'}</div>
  ${roster.length ? `<div class="row"><button onclick="markJoinedPresent()">✓ ${L('Save as attendance', 'حفظها كحضور', 'Enregistrer comme présences')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div><p class="hint">${L('Students who joined are marked present, the others absent. You can still change any of them on the Attendance page.', 'يُسجَّل من دخل حاضراً والباقون غائبين، ويمكنك تعديل أي منهم في صفحة الحضور.', 'Les élèves présents sont notés présents, les autres absents. Modifiable dans Présences.')}</p>` : ''}`);
}
let liveAtt = null;
async function markJoinedPresent() {
  if (!liveAtt) return; const { x, d, inn } = liveAtt; closeModal();
  const ok = await guard(async () => { for (const s of rosterFor(x.grade, x.class)) await F.setDoc(sdoc('attendance', `${x.courseId}_${d}_${s.id}`), { courseId: x.courseId, date: d, studentId: s.id, studentName: s.name || '', grade: x.grade, class: x.class, status: inn.includes(s.id) ? 'present' : 'absent', markedBy: uid(), updatedAt: F.serverTimestamp() }); });
  if (ok) notify(t('saved'));
}
/* Reminders while the app is open (closed-app push needs the paid plan's server). */
let remindTimer = null; const reminded = new Set();
async function enableReminders() {
  if (!('Notification' in window)) return notify(L('This browser can’t show reminders. Use “Add to my phone calendar” instead.', 'هذا المتصفح لا يعرض التنبيهات. استخدمي «إضافة إلى تقويم هاتفي».', 'Ce navigateur ne peut pas afficher de rappels. Utilisez l’agenda.'));
  const p = await Notification.requestPermission();
  try { localStorage.setItem('roots-remind', p === 'granted' ? '1' : '0'); } catch (e) {}
  if (p === 'granted') { startReminders(); notify(L('Reminders are on. You’ll get an alert 10 minutes before each class while Roots LMS is open. For alerts when it’s closed, also tap “Add to my phone calendar”.', 'التنبيهات مفعّلة: يصلك تنبيه قبل كل حصة بـ١٠ دقائق أثناء فتح Roots LMS. وللتنبيه وهو مغلق اضغطي أيضاً «إضافة إلى تقويم هاتفي».', 'Rappels activés pendant que Roots LMS est ouvert. Ajoutez aussi les cours à votre agenda.')); }
  else notify(L('Reminders are blocked in this browser’s settings.', 'التنبيهات محظورة في إعدادات المتصفح.', 'Les rappels sont bloqués dans le navigateur.'));
}
function startReminders() {
  if (remindTimer) return;
  const tick = () => {
    if (!me || !(window.Notification && Notification.permission === 'granted')) return;
    const d = localToday();
    slotsOn(d).forEach(x => { const { s } = slotTimes(x, d), left = s.getTime() - Date.now(), k = x.id + d;
      if (left <= 10 * 6e4 && left > -5 * 6e4 && !reminded.has(k)) { reminded.add(k);
        const title = `${ttTitle(x)} · ${fmtTime(x.start)}`, body = x.mode === 'room' ? (x.room || L('In school', 'في المدرسة', 'En classe')) : L('Your live class starts soon. Open Roots LMS to join.', 'حصتك المباشرة تبدأ قريباً. افتح Roots LMS للدخول.', 'Votre cours commence bientôt.');
        const show = r => r && r.showNotification ? r.showNotification(title, { body, icon: 'icons/roots-sprout.svg', tag: k }) : new Notification(title, { body });
        if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(show).catch(() => new Notification(title, { body })); else show(null);
        softRender(); } });
  };
  remindTimer = setInterval(tick, 30000); tick();
}
function ttIcsLines(clean) {
  const out = [], pad = n => String(n).padStart(2, '0'), BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  ttAll().forEach(x => {
    const first = x.repeat === 'once' ? x.date : (() => { const b = new Date((x.from || localToday()) + 'T12:00:00'); for (let i = 0; i < 7; i++) { if ((x.days || []).includes(b.getDay())) break; b.setDate(b.getDate() + 1); } return ymd(b); })();
    if (!first) return;
    const { s, e } = slotTimes(x, first), f = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    out.push('BEGIN:VEVENT', 'UID:tt-' + x.id + '@roots-lms', 'DTSTART:' + f(s), 'DTEND:' + f(e), 'SUMMARY:' + clean(ttTitle(x)), 'DESCRIPTION:' + clean((x.mode === 'online' ? L('Join from Roots LMS > Timetable', 'الدخول من Roots LMS > الجدول', 'Rejoindre depuis Roots LMS') : (x.room || '')) + (x.link ? ' ' + x.link : '')));
    if (x.link) out.push('URL:' + x.link);
    if (x.repeat !== 'once' && (x.days || []).length) out.push('RRULE:FREQ=WEEKLY;BYDAY=' + x.days.map(i => BY[i]).join(',') + (x.until ? ';UNTIL=' + x.until.replace(/-/g, '') + 'T235959' : ''));
    out.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + clean(ttTitle(x)), 'TRIGGER:-PT10M', 'END:VALARM', 'END:VEVENT');
  });
  return out;
}
function todayClasses() {
  const d = localToday(), sl = slotsOn(d); if (!sl.length) return '';
  return `<div class="panel"><h2>${L('Today’s classes', 'حصص اليوم', 'Cours du jour')}</h2>${sl.map(x => { const st = slotState(x, d); return `<div class="mini row space"><span><b>${fmtTime(x.start)}</b> ${x.mode === 'room' ? '🏫' : '🎥'} ${esc(ttTitle(x))}</span>${st === 'live' || st === 'soon' ? joinButton(x, d, st) : st === 'over' ? `<span class="hint">✓</span>` : ''}</div>`; }).join('')}<p><a href="#" onclick="go('timetable');return false">${navLabel('timetable')} →</a></p></div>`;
}

/* ---------- report cards (term, all courses, teacher comments, attendance) ---------- */
let rcClass = null, rcTerm = '', rcFrom = '', rcTo = '', rcData = null, rcLoading = false;
const termSlug = s => String(s || 'term').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'term';
function defaultTerm() { const n = new Date(), y = n.getMonth() >= 7 ? n.getFullYear() : n.getFullYear() - 1; return { from: `${y}-09-01`, to: localToday(), name: L(`Term ${y}-${String(y + 1).slice(2)}`, `فصل ${y}-${String(y + 1).slice(2)}`, `Trimestre ${y}-${String(y + 1).slice(2)}`) }; }
function openReportCards(g, c) { rcClass = { g, c }; const d = defaultTerm(); rcTerm = rcTerm || d.name; rcFrom = rcFrom || d.from; rcTo = rcTo || d.to; rcData = null; page = 'reportcards'; render(); loadReportCards(); window.scrollTo(0, 0); }
async function loadReportCards() {
  if (!rcClass || rcLoading) return; rcLoading = true;
  const cs = S.courses.filter(x => x.grade === rcClass.g && x.class === rcClass.c && (isAdmin() || x.teacherId === uid())).slice(0, 10);
  const ids = cs.map(x => x.id);
  try {
    const [as, subs, att, cm] = ids.length ? await Promise.all([
      F.getDocs(F.query(scol('assignments'), F.where('courseId', 'in', ids))),
      F.getDocs(F.query(scol('submissions'), F.where('courseId', 'in', ids), F.where('status', '==', 'marked'))),
      F.getDocs(F.query(scol('attendance'), F.where('courseId', 'in', ids), F.where('date', '>=', rcFrom))),
      F.getDocs(F.query(scol('comments'), F.where('term', '==', termSlug(rcTerm)), F.where('courseId', 'in', ids)))
    ]) : [null, null, null, null];
    rcData = { cs, as: as ? list(as) : [], subs: subs ? list(subs) : [], att: att ? list(att).filter(a => a.date <= rcTo) : [], cm: cm ? list(cm) : [] };
  } catch (e) { console.warn(e); rcData = { error: true }; }
  rcLoading = false; render();
}
function reportCardsPage() {
  if (!rcClass) return `<div class="panel empty">—</div>`;
  const ctl = `<div class="panel no-print"><div class="row space"><button class="secondary" onclick="go('gradebook')">← ${navLabel('gradebook')}</button><button onclick="window.print()">🖨 ${L('Print all or save as PDF', 'طباعة الكل أو حفظ PDF', 'Tout imprimer ou PDF')}</button></div>
    <div class="formgrid">${formInput(L('Term name', 'اسم الفصل الدراسي', 'Nom du trimestre'), 'rcTerm', rcTerm, 'text', 'maxlength="40"')}${formInput(L('From', 'من', 'Du'), 'rcFrom', rcFrom, 'date')}${formInput(L('To', 'إلى', 'Au'), 'rcTo', rcTo, 'date')}</div>
    <button class="secondary" onclick="setRcTerm()">↻ ${L('Update', 'تحديث', 'Actualiser')}</button> <span class="hint">${L('Teachers write one short comment per student for their course. Comments save as you leave each box.', 'يكتب كل معلم تعليقاً قصيراً لكل طالب في مقرره، ويُحفظ عند الخروج من الخانة.', 'Chaque enseignant écrit un court commentaire par élève. Enregistré automatiquement.')}</span></div>`;
  if (!rcData) return viewTitle(L('Report cards', 'الشهادات', 'Bulletins'), `${esc(rcClass.g)} · ${esc(rcClass.c)}`) + ctl + `<div class="panel empty">${t('loading')}</div>`;
  if (rcData.error) return viewTitle(L('Report cards', 'الشهادات', 'Bulletins'), '') + ctl + `<div class="notice">${t('loadErr')}</div>`;
  const roster = rosterFor(rcClass.g, rcClass.c), inTerm = a => { const k = a.due || ''; return !k || (k >= rcFrom && k <= rcTo); };
  const cards = roster.map(s => {
    const rows = rcData.cs.map(c => { const as = rcData.as.filter(a => a.courseId === c.id && inTerm(a)), m = rcData.subs.filter(x => x.studentId === s.id && as.find(a => a.id === x.assignmentId));
      const got = m.reduce((x, y) => x + (Number(y.score) || 0), 0), poss = m.reduce((x, y) => x + ((as.find(a => a.id === y.assignmentId) || {}).points || 0), 0);
      const cm = rcData.cm.find(x => x.studentId === s.id && x.courseId === c.id), mine = isAdmin() || c.teacherId === uid();
      return `<tr><td><b>${esc(c.title)}</b><div class="hint">${esc(c.teacherName || '')}</div></td><td class="rcmark">${poss ? pct(got, poss) + '%' : '—'}</td><td>${mine ? `<textarea class="rccomment" maxlength="600" onchange="saveRcComment('${esc(s.id)}','${esc(c.id)}',this.value)" placeholder="${esc(L('Comment', 'تعليق', 'Commentaire'))}">${esc(cm ? cm.text : '')}</textarea><div class="print-only">${esc(cm ? cm.text : '')}</div>` : esc(cm ? cm.text : '')}</td></tr>`; }).join('');
    const at = rcData.att.filter(a => a.studentId === s.id), pres = at.filter(a => a.status === 'present' || a.status === 'late').length;
    return `<div class="reportcard"><div class="reporthead"><img src="icons/roots-sprout.svg" width="40" height="40" alt=""><div><h2>${L('Report card', 'الشهادة', 'Bulletin')} · ${esc(rcTerm)}</h2><div><b>${esc(s.name)}</b> · ${esc(s.grade)} ${esc(s.class)} · ${esc(school ? school.name : '')}</div><div class="hint">${fmtDate(rcFrom)} – ${fmtDate(rcTo)}</div></div></div>
      <table><thead><tr><th>${navLabel('courses')}</th><th>${L('Mark', 'الدرجة', 'Note')}</th><th>${L('Teacher comment', 'تعليق المعلم', 'Commentaire')}</th></tr></thead><tbody>${rows || '<tr><td colspan="3">—</td></tr>'}</tbody></table>
      <p><b>${navLabel('attendance')}:</b> ${at.length ? `${pct(pres, at.length)}% (${pres}/${at.length})` : '—'}</p>
      <div class="rcsign"><span>${L('Class teacher', 'معلم الفصل', 'Professeur principal')}: ____________</span><span>${L('Principal', 'مدير المدرسة', 'Direction')}: ____________</span><span>${L('Parent', 'ولي الأمر', 'Parent')}: ____________</span></div></div>`; }).join('');
  return viewTitle(L('Report cards', 'الشهادات', 'Bulletins'), `${esc(rcClass.g)} · ${esc(rcClass.c)} · ${roster.length} ${L('students', 'طالب', 'élèves')}`) + ctl + (cards || `<div class="panel empty">${L('No approved students in this class yet', 'لا يوجد طلاب معتمدون بعد', 'Aucun élève approuvé')}</div>`);
}
function setRcTerm() { rcTerm = val('rcTerm').trim() || defaultTerm().name; rcFrom = val('rcFrom') || rcFrom; rcTo = val('rcTo') || rcTo; rcData = null; render(); loadReportCards(); }
async function saveRcComment(sidv, cid, text) {
  const term = termSlug(rcTerm);
  const ok = await guard(() => F.setDoc(sdoc('comments', `${term}_${sidv}_${cid}`), { term, termName: rcTerm.slice(0, 40), studentId: sidv, courseId: cid, text: String(text || '').slice(0, 600), by: uid(), updatedAt: F.serverTimestamp() }));
  if (ok && rcData && rcData.cm) { const i = rcData.cm.findIndex(x => x.studentId === sidv && x.courseId === cid), d = { studentId: sidv, courseId: cid, text }; if (i >= 0) rcData.cm[i] = { ...rcData.cm[i], ...d }; else rcData.cm.push(d); }
}

/* ---------- student records (admin: the office file PowerSchool usually keeps) ---------- */
let recCache = {};
async function editRecord(id) {
  const u = S.users.find(x => x.id === id); if (!u) return;
  let r = recCache[id];
  if (!r) { try { const d = await F.getDoc(sdoc('records', id)); r = d.exists() ? d.data() : {}; recCache[id] = r; } catch (e) { r = {}; } }
  modal(`<h2>${L('Student record', 'ملف الطالب', 'Dossier élève')}: ${esc(u.name)}</h2><p class="hint">${esc(u.email)} · ${esc(u.grade)} ${esc(u.class)}</p>
  <div class="formgrid">${formInput(L('Student number', 'رقم الطالب', 'N° élève'), 'rNo', r.studentNo || '', 'text', 'maxlength="30"')}${formInput(L('Enrolled on', 'تاريخ الالتحاق', 'Inscrit le'), 'rJoined', r.enrolled || '', 'date')}</div>
  ${formSelect(t('status'), 'rStatus', ['active', 'left', 'graduated'], r.status || 'active', v => ({ active: L('Enrolled', 'ملتحق', 'Inscrit'), left: L('Left the school', 'غادر المدرسة', 'Parti'), graduated: L('Graduated', 'تخرّج', 'Diplômé') }[v]))}
  <div class="formgrid">${formInput(L('Parent or guardian', 'ولي الأمر', 'Parent ou tuteur'), 'rGuardian', r.guardian || '', 'text', 'maxlength="100"')}${formInput(L('Guardian phone', 'هاتف ولي الأمر', 'Téléphone du tuteur'), 'rPhone', r.phone || '', 'tel', 'maxlength="30"')}</div>
  <div class="field"><label for="rNotes">${L('Office notes', 'ملاحظات الإدارة', 'Notes administratives')}</label><textarea id="rNotes" maxlength="1000">${esc(r.notes || '')}</textarea><span class="hint">${L('Only the school admin sees this record.', 'هذا الملف يراه مدير المدرسة فقط.', 'Visible uniquement par l’administration.')}</span></div>
  <div class="row"><button onclick="saveRecord('${esc(id)}')">${t('save')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function saveRecord(id) {
  const d = { studentNo: val('rNo').trim().slice(0, 30), enrolled: val('rJoined'), status: val('rStatus') || 'active', guardian: val('rGuardian').trim().slice(0, 100), phone: val('rPhone').trim().slice(0, 30), notes: val('rNotes').slice(0, 1000), updatedBy: uid(), updatedAt: F.serverTimestamp() };
  closeModal();
  if (await guard(() => F.setDoc(sdoc('records', id), d))) { recCache[id] = d; notify(t('saved')); }
}
async function exportRecords() {
  let recs = {};
  try { (await F.getDocs(scol('records'))).forEach(d => { recs[d.id] = d.data(); }); } catch (e) { return notify(t('loadErr')); }
  const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const rows = [['Name', 'Email', 'Grade', 'Class', 'Student number', 'Enrolled', 'Status', 'Guardian', 'Guardian phone', 'Approved'].map(q).join(',')];
  filtered(S.users).filter(u => u.role === 'student').sort((a, b) => String(a.grade + a.class + a.name).localeCompare(String(b.grade + b.class + b.name))).forEach(u => { const r = recs[u.id] || {}; rows.push([u.name, u.email, u.grade, u.class, r.studentNo, r.enrolled, r.status || 'active', r.guardian, r.phone, u.approved ? 'yes' : 'no'].map(q).join(',')); });
  download('roots-student-records.csv', rows.join('\r\n'), 'text/csv');
}
