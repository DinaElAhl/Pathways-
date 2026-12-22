/* ---------- class recordings (the school owns the video account; Roots LMS keeps the links) ---------- */
let S_rec = [], recKey = '';
function ensureRecSub() {
  const k = [me.role, me.grade, me.class].join('|'); if (k === recKey) return; recKey = k;
  const q = canTeach() ? F.query(scol('recordings'), F.orderBy('date', 'desc'), F.limit(100))
    : F.query(scol('recordings'), F.where('grade', '==', me.grade), F.where('class', '==', me.class), F.orderBy('date', 'desc'), F.limit(60));
  viewSub(q, s => { S_rec = list(s); });
}
const myRecs = () => isTeacher() ? S_rec.filter(r => r.teacherId === uid() || myCourses().some(c => c.id === r.courseId)) : canTeach() ? filtered(S_rec) : S_rec;
const recFor = (ttId, d) => S_rec.find(r => r.id === `${ttId}_${d}`);
const driveId = u => { const m = String(u || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=download&)?id=)([\w-]{20,})/); return m ? m[1] : ''; };
function recButtons(r) {
  const did = driveId(r.link);
  return `<button class="tablebtn" onclick="watchRec('${esc(r.id)}')">▶ ${L('Watch recording', 'شاهد التسجيل', 'Voir l’enregistrement')}</button><a class="dlbtn" href="${esc(did ? `https://drive.google.com/uc?export=download&id=${did}` : r.link)}" target="_blank" rel="noopener">⤓ ${L('Download', 'تحميل', 'Télécharger')}</a>`;
}
function slotRecording(x, d, st) {
  if (x.mode === 'room') return '';
  const r = recFor(x.id, d);
  if (r) return recButtons(r);
  if (canTeach() && (st === 'over' || st === 'live')) return `<button class="tablebtn secondary" onclick="addRec('${esc(x.id)}','${d}')">＋ ${L('Recording', 'التسجيل', 'Enregistrement')}</button>`;
  return '';
}
function addRec(ttId, d) {
  const x = (S.timetable || []).find(y => y.id === ttId); if (!x) return; const r = recFor(ttId, d);
  modal(`<h2>${L('Class recording', 'تسجيل الحصة', 'Enregistrement du cours')}</h2><p class="hint">${esc(ttTitle(x))} · ${fmtDate(d)} · ${esc(x.grade)} ${esc(x.class)}</p>
  ${formInput(L('Recording link', 'رابط التسجيل', 'Lien de l’enregistrement'), 'recLink', r ? r.link : '', 'url', 'placeholder="https://"')}
  <p class="hint">${L('Paste the share link from the school’s Zoom or Google Drive. Turn on viewing and downloading for the class in that share setting, so students and parents can watch and download it. The school’s account keeps the file.', 'الصقي رابط المشاركة من حساب Zoom أو Google Drive الخاص بالمدرسة، وفعّلي المشاهدة والتحميل للفصل في إعداد المشاركة ليتمكن الطلاب والأهل من المشاهدة والتحميل. يبقى الملف في حساب المدرسة.', 'Collez le lien de partage du Zoom ou Google Drive de l’école, avec lecture et téléchargement activés. Le fichier reste sur le compte de l’école.')}</p>
  <div class="row"><button onclick="saveRec('${esc(ttId)}','${d}')">${t('save')}</button>${r ? `<button class="warn" onclick="deleteRec('${esc(r.id)}')">${L('Remove', 'إزالة', 'Retirer')}</button>` : ''}<button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function saveRec(ttId, d) {
  const x = (S.timetable || []).find(y => y.id === ttId); if (!x) return;
  const link = val('recLink').trim();
  if (!/^https:\/\/[^\s]+$/.test(link)) return notify(L('Paste a link that starts with https://', 'الصقي رابطاً يبدأ بـ https://', 'Collez un lien https://'));
  closeModal();
  if (await guard(() => F.setDoc(sdoc('recordings', `${ttId}_${d}`), { ttId, courseId: x.courseId, grade: x.grade, class: x.class, date: d, title: ttTitle(x).slice(0, 160), link: link.slice(0, 500), teacherId: x.teacherId || uid(), teacherName: x.teacherName || '', addedBy: uid(), updatedAt: F.serverTimestamp() }))) notify(L('Saved. Students and parents in this class can now watch and download it.', 'تم الحفظ. يمكن لطلاب الفصل وأهلهم الآن المشاهدة والتحميل.', 'Enregistré. La classe peut le voir et le télécharger.'));
}
function deleteRec(id) { closeModal(); ask(L('Remove this recording link from Roots LMS? The video stays in the school’s account.', 'إزالة رابط التسجيل من Roots LMS؟ يبقى الفيديو في حساب المدرسة.', 'Retirer ce lien ? La vidéo reste sur le compte de l’école.'), () => guard(() => F.deleteDoc(sdoc('recordings', id)))); }
function watchRec(id) {
  const r = S_rec.find(y => y.id === id); if (!r) return; const did = driveId(r.link);
  modal(`<h2>${esc(r.title || '')}</h2><p class="hint">${fmtDate(r.date)} · ${esc(r.grade)} ${esc(r.class)} · ${esc(r.teacherName || '')}</p>
  ${did ? `<div class="vidwrap"><iframe src="https://drive.google.com/file/d/${did}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe></div>` : `<p>${L('This recording opens on the school’s video account.', 'يفتح هذا التسجيل على حساب الفيديو الخاص بالمدرسة.', 'Cet enregistrement s’ouvre sur le compte vidéo de l’école.')}</p><p><a class="dlbtn big" href="${esc(r.link)}" target="_blank" rel="noopener">▶ ${L('Open recording', 'افتح التسجيل', 'Ouvrir')}</a></p>`}
  <div class="row">${recButtons(r).replace(/<button[^>]*watchRec[^>]*>.*?<\/button>/, '')}<button class="secondary" onclick="closeModal()">${L('Close', 'إغلاق', 'Fermer')}</button></div>`);
}
function recordingsPage() {
  ensureRecSub();
  const rs = myRecs();
  return viewTitle(L('Recordings', 'التسجيلات', 'Enregistrements'), canTeach() ? L('Every recorded class. The school’s video account owns the files; teachers, students and parents can watch and download their own classes.', 'كل الحصص المسجّلة. الملفات ملك حساب الفيديو الخاص بالمدرسة، ويمكن للمعلمين والطلاب والأهل مشاهدة وتحميل حصصهم.', 'Tous les cours enregistrés. Les fichiers appartiennent au compte de l’école.') : L('Recorded classes to watch again or download', 'الحصص المسجّلة للمشاهدة أو التحميل', 'Cours enregistrés à revoir ou télécharger'))
    + (rs.length ? `<div class="panel">${rs.map(r => `<div class="ttslot"><span class="tttime">${esc(new Date(r.date + 'T12:00:00').toLocaleDateString(lang, { day: 'numeric', month: 'short' }))}</span><div class="ttbody"><b>🎥 ${esc(r.title || '')}</b><div class="hint">${esc(r.grade)} ${esc(r.class)} · ${esc(r.teacherName || '')}</div></div><div class="row">${recButtons(r)}</div></div>`).join('')}</div>`
      : `<div class="panel empty">${canTeach() ? L('No recordings yet. After a live class, open Timetable and tap “＋ Recording” on that class to add its link.', 'لا توجد تسجيلات بعد. بعد الحصة المباشرة افتحي «الجدول» واضغطي «＋ التسجيل» على الحصة لإضافة رابطها.', 'Aucun enregistrement. Après un cours, ouvrez l’emploi du temps et touchez « ＋ Enregistrement ».') : L('No recordings yet.', 'لا توجد تسجيلات بعد.', 'Aucun enregistrement.')}</div>`);
}
