/* ---------- school building: offices and rooms with who's in (an original Roots floor plan; video opens in Google Meet) ---------- */
let S_rooms = [], S_pres = [], roomKey = '', myRoom = null, presTimer = null;
const ROOM_KINDS = { office: '🚪', staff: '☕', classroom: '📚', study: '🌱', help: '🙋', meeting: '🤝' };
const ROOM_COLORS = ['#2f8f5b', '#1e365f', '#e0705a', '#c9971c', '#2f73a8', '#7a5ea8'];
const PRES_FRESH = 12 * 6e4; // someone counts as "in" for 12 minutes after their last check-in
function ensureRoomSub() {
  if (roomKey === 'on') return; roomKey = 'on';
  viewSub(F.query(scol('rooms'), F.limit(60)), s => { S_rooms = list(s); });
  viewSub(F.query(scol('presence'), F.limit(300)), s => { S_pres = list(s); });
}
const canSeeRoom = r => r.audience === 'all' || canTeach();
const peopleIn = id => S_pres.filter(p => p.room === id && p.at && (Date.now() - (p.at.toMillis ? p.at.toMillis() : 0)) < PRES_FRESH);
const initials = n => String(n || '?').split(/\s+/).filter(w => !/^(ustadh|ustadha|mr|mrs|ms|dr|sheikh)\.?$/i.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const statusPill = st => ({ open: `<span class="door open">● ${L('Open', 'مفتوح', 'Ouvert')}</span>`, busy: `<span class="door busy">● ${L('Busy', 'مشغول', 'Occupé')}</span>`, away: `<span class="door away">● ${L('Away', 'غير موجود', 'Absent')}</span>` }[st || 'open']);
function officesPage() {
  ensureRoomSub();
  const rooms = S_rooms.filter(canSeeRoom).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name)));
  const here = myRoom ? rooms.find(r => r.id === myRoom) : null;
  const tile = r => { const ppl = peopleIn(r.id), mine = r.ownerId === uid() || isAdmin(), inHere = myRoom === r.id;
    return `<div class="room ${inHere ? 'here' : ''}" style="--rc:${esc(r.color || ROOM_COLORS[0])}"><div class="roomtop"><span class="roomicon">${ROOM_KINDS[r.kind] || '🚪'}</span><div><b>${esc(r.name)}</b><div class="hint">${r.audience === 'all' ? L('Everyone', 'الجميع', 'Tous') : L('Staff only', 'للمعلمين والإدارة', 'Personnel')}${r.ownerName ? ' · ' + esc(r.ownerName) : ''}</div></div>${statusPill(r.status)}</div>
      <div class="people">${ppl.map(p => `<span class="avatar" title="${esc(p.name)}">${esc(initials(p.name))}</span>`).join('') || `<span class="hint">${L('Nobody in yet', 'لا أحد الآن', 'Personne')}</span>`}</div>
      <div class="row">${inHere ? `<button class="secondary" onclick="leaveRoom()">${L('Leave', 'خروج', 'Sortir')}</button>${r.link ? `<a class="dlbtn" href="${esc(r.link)}" target="_blank" rel="noopener">🎥 ${L('Open video', 'افتح الفيديو', 'Vidéo')}</a>` : ''}`
        : r.status === 'away' && !mine ? `<span class="hint">${L('Come back later', 'عُد لاحقاً', 'Revenez plus tard')}</span>`
        : `<button onclick="enterRoom('${esc(r.id)}')">${r.status === 'busy' && !mine ? '✊ ' + L('Knock', 'اطرق الباب', 'Frapper') : '→ ' + L('Walk in', 'ادخل', 'Entrer')}</button>`}
      ${mine ? `<button class="tablebtn secondary" onclick="editRoom('${esc(r.id)}')">${t('edit')}</button>` : ''}</div></div>`; };
  return viewTitle(L('School building', 'مبنى المدرسة', 'Bâtiment'), L('Offices and rooms. See who’s in, walk in, and talk on video with one tap.', 'المكاتب والغرف: شاهد من بالداخل، وادخل، وتحدّث بالفيديو بلمسة.', 'Bureaux et salles : qui est là, entrer, parler en vidéo.'),
      canTeach() ? `<div class="row"><button onclick="editRoom()">＋ ${L('Add a room', 'إضافة غرفة', 'Ajouter une salle')}</button>${!S_rooms.some(r => r.ownerId === uid() && r.kind === 'office') ? `<button class="secondary" onclick="editRoom(null,'office')">🚪 ${L('Open my office', 'افتح مكتبي', 'Ouvrir mon bureau')}</button>` : ''}</div>` : '')
    + (here ? `<div class="livebar"><div><b>📍 ${L('You’re in', 'أنت في', 'Vous êtes dans')} ${esc(here.name)}</b><div class="hint">${peopleIn(here.id).map(p => esc(p.name)).join(L(', ', '، ', ', ')) || '—'}</div></div><div class="row">${here.link ? `<a class="dlbtn big" href="${esc(here.link)}" target="_blank" rel="noopener">🎥 ${L('Open video', 'افتح الفيديو', 'Vidéo')}</a>` : ''}<button class="secondary" onclick="leaveRoom()">${L('Leave', 'خروج', 'Sortir')}</button></div></div>` : '')
    + (rooms.length ? `<div class="floor">${rooms.map(tile).join('')}</div>` : `<div class="panel empty">${canTeach() ? L('No rooms yet. Tap “Open my office” or “Add a room”, for example a staff room, a help desk or a study hall.', 'لا توجد غرف بعد. اضغطي «افتح مكتبي» أو «إضافة غرفة» مثل غرفة المعلمين أو مكتب المساعدة أو قاعة المذاكرة.', 'Aucune salle. Touchez « Ouvrir mon bureau » ou « Ajouter une salle ».') : L('No rooms are open yet.', 'لا توجد غرف مفتوحة بعد.', 'Aucune salle ouverte.')}</div>`)
    + `<p class="hint">${L('Each room keeps one Google Meet link, so walking in opens the same video room every time. Names show for 12 minutes after someone walks in while their Roots LMS is open.', 'لكل غرفة رابط Google Meet ثابت، فيفتح الدخول غرفة الفيديو نفسها كل مرة. يظهر الاسم ١٢ دقيقة بعد الدخول طالما Roots LMS مفتوح.', 'Chaque salle garde un lien Meet. Les noms restent 12 minutes tant que Roots LMS est ouvert.')}</p>`;
}
async function enterRoom(id) {
  const r = S_rooms.find(x => x.id === id); if (!r) return;
  myRoom = id;
  await guard(() => F.setDoc(sdoc('presence', uid()), { room: id, name: me.name || '', role: me.role, at: F.serverTimestamp() }));
  if (r.link && /^https:\/\//.test(r.link)) window.open(r.link, '_blank', 'noopener');
  if (!presTimer) presTimer = setInterval(() => { if (myRoom) F.setDoc(sdoc('presence', uid()), { room: myRoom, name: me.name || '', role: me.role, at: F.serverTimestamp() }).catch(() => {}); }, 5 * 6e4);
  render();
}
async function leaveRoom() { myRoom = null; if (presTimer) { clearInterval(presTimer); presTimer = null; } try { await F.deleteDoc(sdoc('presence', uid())); } catch (e) {} render(); }
function editRoom(id, kind) {
  const r = id ? S_rooms.find(x => x.id === id) : null; editingRoom = id || null;
  const k = r ? r.kind : kind || 'staff', mineOffice = !r && kind === 'office';
  modal(`<h2>${r ? L('Edit room', 'تعديل الغرفة', 'Modifier la salle') : mineOffice ? L('Open my office', 'افتح مكتبي', 'Ouvrir mon bureau') : L('Add a room', 'إضافة غرفة', 'Ajouter une salle')}</h2>
  ${formInput(L('Room name', 'اسم الغرفة', 'Nom'), 'rmName', r ? r.name : mineOffice ? `${me.name || ''} · ${L('Office', 'المكتب', 'Bureau')}` : '', 'text', 'maxlength="60"')}
  <div class="formgrid">${formSelect(L('Kind', 'النوع', 'Type'), 'rmKind', Object.keys(ROOM_KINDS), k, v => ROOM_KINDS[v] + ' ' + ({ office: L('Office', 'مكتب', 'Bureau'), staff: L('Staff room', 'غرفة المعلمين', 'Salle des profs'), classroom: L('Classroom', 'فصل', 'Classe'), study: L('Study hall', 'قاعة مذاكرة', 'Salle d’étude'), help: L('Help desk', 'مكتب المساعدة', 'Accueil'), meeting: L('Meeting room', 'غرفة اجتماعات', 'Réunion') }[v]))}
  ${formSelect(L('Who can walk in', 'من يمكنه الدخول', 'Qui peut entrer'), 'rmAud', ['staff', 'all'], r ? r.audience : mineOffice ? 'all' : 'staff', v => v === 'all' ? L('Everyone: staff, students and parents', 'الجميع: المعلمون والطلاب والأهل', 'Tous') : L('Staff only', 'المعلمون والإدارة فقط', 'Personnel'))}</div>
  ${formSelect(L('Door', 'الباب', 'Porte'), 'rmStatus', ['open', 'busy', 'away'], r ? r.status || 'open' : 'open', v => ({ open: L('Open: walk in', 'مفتوح: ادخل', 'Ouvert'), busy: L('Busy: knock first', 'مشغول: اطرق أولاً', 'Occupé'), away: L('Away', 'غير موجود', 'Absent') }[v]))}
  <div class="field"><label for="rmLink">${L('Google Meet link for this room', 'رابط Google Meet لهذه الغرفة', 'Lien Meet de la salle')}</label><div class="row"><input id="rmLink" value="${esc(r ? r.link || '' : '')}" placeholder="https://meet.google.com/…" style="flex:1;min-width:0"><a class="dlbtn" href="https://meet.google.com/new" target="_blank" rel="noopener">＋ ${L('New Google Meet link', 'رابط Google Meet جديد', 'Nouveau lien Meet')}</a></div></div>
  <div class="field"><label>${L('Colour', 'اللون', 'Couleur')}</label><div class="swatches">${ROOM_COLORS.map((c, i) => `<label><input type="radio" name="rmColor" value="${c}" ${(r ? r.color : ROOM_COLORS[0]) === c ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</div></div>
  <div class="row"><button onclick="saveRoom()">${t('save')}</button>${r ? `<button class="warn" onclick="deleteRoom('${esc(r.id)}')">${L('Delete', 'حذف', 'Supprimer')}</button>` : ''}<button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
let editingRoom = null;
async function saveRoom() {
  const name = val('rmName').trim(); if (!name) return notify(t('titleReq'));
  const link = val('rmLink').trim(); if (link && !/^https:\/\/[^\s]+$/.test(link)) return notify(L('The video link must start with https://', 'يجب أن يبدأ رابط الفيديو بـ https://', 'Le lien doit commencer par https://'));
  const c = (document.querySelector('input[name=rmColor]:checked') || {}).value || ROOM_COLORS[0];
  const d = { name: name.slice(0, 60), kind: val('rmKind') || 'staff', audience: val('rmAud') === 'all' ? 'all' : 'staff', status: val('rmStatus') || 'open', link: link.slice(0, 500), color: ROOM_COLORS.includes(c) ? c : ROOM_COLORS[0], updatedAt: F.serverTimestamp() };
  closeModal();
  if (editingRoom) await guard(() => F.updateDoc(sdoc('rooms', editingRoom), d));
  else await guard(() => F.addDoc(scol('rooms'), { ...d, ownerId: uid(), ownerName: me.name || '', order: S_rooms.length }));
}
function deleteRoom(id) { closeModal(); ask(L('Delete this room?', 'حذف هذه الغرفة؟', 'Supprimer cette salle ?'), () => guard(() => F.deleteDoc(sdoc('rooms', id)))); }
