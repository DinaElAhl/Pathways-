/* ---------- apps inside lessons (free embeds, no keys) ---------- */
function appFor(raw) {
  const parts = String(raw || '').split('|'), url = safeUrl((parts.length > 1 ? parts[1] : parts[0]).trim()), name = parts.length > 1 ? parts[0].trim() : '';
  if (!url) return null;
  let u; try { u = new URL(url); } catch (e) { return null; }
  const h = u.hostname.replace(/^www\./, ''), p = u.pathname, m = (re) => (url.match(re) || [])[1];
  const yt = youtubeId(url);
  if (yt) return { app: 'YouTube', icon: '▶', url, name, embed: `https://www.youtube-nocookie.com/embed/${yt}` };
  if (h === 'vimeo.com' && m(/vimeo\.com\/(\d+)/)) return { app: 'Vimeo', icon: '▶', url, name, embed: `https://player.vimeo.com/video/${m(/vimeo\.com\/(\d+)/)}` };
  if (h === 'drive.google.com' && driveId(url)) return { app: 'Google Drive', icon: '📁', url, name, embed: `https://drive.google.com/file/d/${driveId(url)}/preview` };
  const gd = url.match(/docs\.google\.com\/(document|presentation|spreadsheets|forms)\/d\/(e\/)?([\w-]{20,})/);
  if (gd) { const kind = gd[1], id = (gd[2] || '') + gd[3];
    const embed = kind === 'presentation' ? `https://docs.google.com/presentation/d/${id}/embed` : kind === 'forms' ? `https://docs.google.com/forms/d/${id}/viewform?embedded=true` : `https://docs.google.com/${kind}/d/${id}/preview`;
    return { app: { document: 'Google Docs', presentation: 'Google Slides', spreadsheets: 'Google Sheets', forms: 'Google Forms' }[kind], icon: { document: '📄', presentation: '🖼', spreadsheets: '▦', forms: '☑' }[kind], url, name, embed }; }
  if (h === 'canva.com' && /\/design\//.test(p)) return { app: 'Canva', icon: '🎨', url, name, embed: url.split('?')[0].replace(/\/(edit|view)$/, '') + '/view?embed' };
  if (h === 'geogebra.org' && m(/geogebra\.org\/m\/(\w+)/)) return { app: 'GeoGebra', icon: '📐', url, name, embed: `https://www.geogebra.org/material/iframe/id/${m(/geogebra\.org\/m\/(\w+)/)}` };
  if (h === 'desmos.com' && /\/calculator/.test(p)) return { app: 'Desmos', icon: '📈', url, name, embed: url.split('?')[0] + '?embed' };
  const cards = [['wordwall.net', 'Wordwall', '🧩'], ['quizizz.com', 'Quizizz', '❓'], ['wayground.com', 'Quizizz', '❓'], ['kahoot.it', 'Kahoot!', '🎯'], ['kahoot.com', 'Kahoot!', '🎯'], ['create.kahoot.it', 'Kahoot!', '🎯'], ['padlet.com', 'Padlet', '📌'], ['khanacademy.org', 'Khan Academy', '🎓'], ['blooket.com', 'Blooket', '🎲'], ['nearpod.com', 'Nearpod', '🖥'], ['quizlet.com', 'Quizlet', '🃏'], ['liveworksheets.com', 'Liveworksheets', '✏'], ['genial.ly', 'Genially', '✨'], ['flip.com', 'Flip', '🎬'], ['quran.com', 'Quran.com', '📖']];
  const c = cards.find(([d]) => h === d || h.endsWith('.' + d));
  return { app: c ? c[1] : h, icon: c ? c[2] : '🔗', url, name, embed: '' };
}
function appsBlock(text) {
  const apps = String(text || '').split('\n').map(s => s.trim()).filter(Boolean).map(appFor).filter(Boolean);
  if (!apps.length) return '';
  return `<div class="apps">${apps.map(a => a.embed ? `<div class="appembed"><div class="apphead"><span>${a.icon} <b>${esc(a.name || a.app)}</b>${a.name ? ` <span class="hint">· ${esc(a.app)}</span>` : ''}</span><a href="${esc(a.url)}" target="_blank" rel="noopener" class="hint">${L('Open in a new tab', 'افتح في نافذة جديدة', 'Ouvrir dans un onglet')} ↗</a></div><div class="video"><iframe src="${esc(a.embed)}" title="${esc(a.app)}" loading="lazy" allow="autoplay; fullscreen; clipboard-write" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></div>`
    : `<a class="appcard" href="${esc(a.url)}" target="_blank" rel="noopener"><span class="appicon">${a.icon}</span><span><b>${esc(a.name || a.app)}</b><span class="hint">${esc(a.app)} · ${L('opens in a new tab', 'يفتح في نافذة جديدة', 'nouvel onglet')}</span></span><span class="go">↗</span></a>`).join('')}</div>`;
}
const urlsIn = text => (String(text || '').match(/https?:\/\/[^\s<>"')]+/g) || []).join('\n');

/* ---------- import: Canvas course export (.imscc) and quiz questions from a sheet ---------- */
async function unzipFiles(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), out = {};
  let e = buf.byteLength - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip');
  let n = dv.getUint16(e + 10, true), off = dv.getUint32(e + 16, true);
  const td = new TextDecoder();
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(off, true) !== 0x02014b50) break;
    const method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), nlen = dv.getUint16(off + 28, true), xlen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true), loff = dv.getUint32(off + 42, true);
    const name = td.decode(u8.subarray(off + 46, off + 46 + nlen));
    off += 46 + nlen + xlen + clen;
    if (name.endsWith('/') || !/\.(xml|html?|qti)$/i.test(name)) continue;
    const ds = loff + 30 + dv.getUint16(loff + 26, true) + dv.getUint16(loff + 28, true), data = u8.subarray(ds, ds + csize);
    if (method === 0) out[name] = td.decode(data);
    else if (method === 8) out[name] = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  return out;
}
const xmlDoc = s => new DOMParser().parseFromString(s, 'text/xml');
const kids = (el, tag) => [...(el ? el.children : [])].filter(c => c.localName === tag);
const first = (el, tag) => el ? [...el.getElementsByTagName('*')].find(c => c.localName === tag) : null;
const allTags = (el, tag) => el ? [...el.getElementsByTagName('*')].filter(c => c.localName === tag) : [];
function htmlToText(html) {
  const d = new DOMParser().parseFromString(String(html || ''), 'text/html');
  d.querySelectorAll('script,style').forEach(x => x.remove());
  d.querySelectorAll('br').forEach(x => x.replaceWith('\n'));
  d.querySelectorAll('p,div,li,h1,h2,h3,h4,tr').forEach(x => x.append('\n'));
  d.querySelectorAll('li').forEach(x => x.prepend('• '));
  const links = [...d.querySelectorAll('a[href],iframe[src]')].map(a => { const u = a.getAttribute('href') || a.getAttribute('src'); return /^https?:\/\//.test(u) ? ((a.textContent || '').trim() && a.tagName === 'A' ? `${a.textContent.trim().slice(0, 60)} | ${u}` : u) : ''; }).filter(Boolean);
  return { text: (d.body ? d.body.textContent : '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), links: [...new Set(links)] };
}
function parseQti(xml) {
  const d = xmlDoc(xml), qs = [], key = [];
  allTags(d, 'item').forEach(it => {
    const qt = htmlToText((first(first(it, 'presentation'), 'mattext') || {}).textContent || '').text;
    if (!qt) return;
    const lid = first(it, 'response_lid');
    if (lid) {
      const labels = allTags(lid, 'response_label');
      const opts = labels.map(l => htmlToText((first(l, 'mattext') || {}).textContent || '').text.slice(0, 200));
      const right = allTags(it, 'respcondition').find(rc => /^(100|[1-9]\d*(\.\d+)?)$/.test(((first(rc, 'setvar') || {}).textContent || '').trim()));
      const rid = right ? ((first(right, 'varequal') || {}).textContent || '').trim() : '';
      const k = labels.findIndex(l => l.getAttribute('ident') === rid);
      if (opts.length >= 2 && k >= 0) { qs.push({ q: qt.slice(0, 500), options: opts.slice(0, 8) }); key.push(k); }
      return;
    }
    const ans = allTags(it, 'varequal').map(v => v.textContent.trim()).filter(Boolean)[0];
    if (ans) { qs.push({ q: qt.slice(0, 500), options: [] }); key.push(ans.slice(0, 200)); }
  });
  return { questions: qs.slice(0, 100), key: key.slice(0, 100) };
}
async function readCanvasExport(file) {
  const files = await unzipFiles(await file.arrayBuffer());
  const man = files['imsmanifest.xml']; if (!man) throw new Error('no manifest');
  const md = xmlDoc(man), res = {};
  allTags(md, 'resource').forEach(r => { res[r.getAttribute('identifier')] = { type: r.getAttribute('type') || '', href: r.getAttribute('href') || '', files: allTags(r, 'file').map(f => f.getAttribute('href')) }; });
  const unitOf = {};
  const org = first(md, 'organization');
  (org ? allTags(org, 'item') : []).forEach(it => { const ref = it.getAttribute('identifierref'); if (ref) { const mod = it.parentElement && it.parentElement.localName === 'item' ? it.parentElement : null; unitOf[ref] = { unit: mod ? ((kids(mod, 'title')[0] || {}).textContent || '').trim() : '', title: ((kids(it, 'title')[0] || {}).textContent || '').trim() }; } });
  const items = [];
  for (const [id, r] of Object.entries(res)) {
    const u = unitOf[id] || {}, path = r.href || r.files[0] || '';
    if (/assessment/.test(r.type) || r.files.some(f => /\.xml\.qti$|assessment_qti\.xml$/.test(f))) {
      const qf = r.files.find(f => /non_cc_assessments\/.*\.qti$/.test(f)) || Object.keys(files).find(f => f.startsWith('non_cc_assessments/' + id)) || r.files.find(f => /assessment_qti\.xml$/.test(f)) || path;
      if (!files[qf]) continue;
      const qz = parseQti(files[qf]), title = u.title || ((first(xmlDoc(files[qf]), 'assessment') || { getAttribute: () => '' }).getAttribute('title')) || 'Quiz';
      if (qz.questions.length) items.push({ kind: 'quiz', title, unit: u.unit, ...qz });
      continue;
    }
    if (/learning-application-resource/.test(r.type) && files[id + '/assignment_settings.xml']) {
      const ad = xmlDoc(files[id + '/assignment_settings.xml']), html = r.files.find(f => /\.html?$/.test(f));
      const body = htmlToText(files[html] || '');
      items.push({ kind: 'task', title: ((first(ad, 'title') || {}).textContent || u.title || 'Assignment').trim(), unit: u.unit, points: Number((first(ad, 'points_possible') || {}).textContent) || 10, due: ((first(ad, 'due_at') || {}).textContent || '').slice(0, 10), text: body.text, links: body.links });
      continue;
    }
    if (/webcontent/.test(r.type) && /^wiki_content\/.*\.html?$/.test(path) && files[path]) {
      const t = (files[path].match(/<title>([\s\S]*?)<\/title>/i) || [])[1];
      const body = htmlToText(files[path]);
      items.push({ kind: 'lesson', title: (u.title || htmlToText(t || '').text || 'Page').trim(), unit: u.unit, text: body.text, links: body.links });
    }
  }
  return items;
}
let importItems = [];
function openImport() {
  importItems = [];
  modal(`<h2>⇪ ${L('Import into this course', 'استيراد إلى هذا المقرر', 'Importer dans ce cours')}</h2>
  <div class="panel"><h3>${L('A course from Canvas', 'مقرر من Canvas', 'Un cours Canvas')}</h3><p class="hint">${L('In Canvas: Settings › Export Course Content › Course › Create Export, then download the .imscc file and choose it here. Pages become lessons, assignments become homework and quizzes come with their questions and answers. Everything comes in hidden from students so you can check it first.', 'في Canvas: الإعدادات › تصدير محتوى المقرر › المقرر › إنشاء التصدير، ثم نزّلي ملف ‎.imscc واختاريه هنا. تصبح الصفحات دروساً والتكليفات واجبات، وتأتي الاختبارات بأسئلتها وإجاباتها. كل شيء يأتي مخفياً عن الطلاب حتى تراجعيه.', 'Dans Canvas : Paramètres › Exporter › Cours, puis choisissez le fichier .imscc. Tout arrive masqué pour vérification.')}</p>
  <input type="file" id="impFile" accept=".imscc,.zip" onchange="readImport(this)"><div id="impList"></div></div>
  <div class="panel"><h3>${L('Quiz questions from a sheet', 'أسئلة اختبار من جدول', 'Questions depuis un tableur')}</h3><p class="hint">${L('Copy rows from Excel or Google Sheets: question, then the options, with * before the right one. A question with one answer and no * becomes a short-answer question.', 'انسخي صفوفاً من Excel أو Google Sheets: السؤال ثم الخيارات، وضعي * قبل الصحيح. السؤال بإجابة واحدة بلا * يصبح سؤال إجابة قصيرة.', 'Copiez des lignes : question puis options, * devant la bonne réponse.')}</p>
  <textarea id="impSheet" placeholder="${esc('What is 2 + 2?\t3\t*4\t5')}"></textarea>
  ${formInput(L('Quiz title', 'عنوان الاختبار', 'Titre du quiz'), 'impQuizTitle', '', 'text', 'maxlength="160"')}
  <button class="secondary" onclick="importSheetQuiz()">${L('Make the quiz', 'أنشئي الاختبار', 'Créer le quiz')}</button></div>
  <div class="row"><button class="secondary" onclick="closeModal()">${L('Close', 'إغلاق', 'Fermer')}</button></div>`);
}
async function readImport(inp) {
  const box = document.getElementById('impList'), f = inp.files && inp.files[0]; if (!f || !box) return;
  if (f.size > 60 * 1024 * 1024) { box.innerHTML = `<div class="notice">${L('This file is over 60 MB. Export the course without its files and try again.', 'الملف أكبر من ٦٠ ميجابايت. صدّري المقرر بلا الملفات وحاولي مجدداً.', 'Fichier trop volumineux.')}</div>`; return; }
  box.innerHTML = `<p class="hint">${t('loading')}</p>`;
  try { importItems = await readCanvasExport(f); } catch (e) { console.warn(e); importItems = []; box.innerHTML = `<div class="notice">${L('This doesn’t look like a Canvas course export (.imscc). Check the file and try again.', 'لا يبدو هذا ملف تصدير مقرر من Canvas (‎.imscc). راجعي الملف وحاولي مجدداً.', 'Ce fichier n’est pas un export Canvas (.imscc).')}</div>`; return; }
  if (!importItems.length) { box.innerHTML = `<div class="notice">${L('No pages, assignments or quizzes were found in this file.', 'لم يُعثر على صفحات أو تكليفات أو اختبارات في هذا الملف.', 'Rien à importer dans ce fichier.')}</div>`; return; }
  const cnt = k => importItems.filter(x => x.kind === k).length;
  box.innerHTML = `<p><b>${L('Found', 'وُجد', 'Trouvé')}:</b> ${cnt('lesson')} ${L('lessons', 'دروس', 'leçons')} · ${cnt('task')} ${L('assignments', 'تكليفات', 'devoirs')} · ${cnt('quiz')} ${L('quizzes', 'اختبارات', 'quiz')}</p>
  <div class="scroll" style="max-height:220px">${importItems.map((x, i) => `<label class="checkline"><input type="checkbox" class="impPick" data-i="${i}" checked> ${x.kind === 'quiz' ? '📝' : x.kind === 'task' ? '📄' : '▶'} ${esc(x.title)}${x.unit ? ` <span class="hint">· ${esc(x.unit)}</span>` : ''}${x.kind === 'quiz' ? ` <span class="hint">· ${x.questions.length} ${L('questions', 'أسئلة', 'questions')}</span>` : ''}</label>`).join('')}</div>
  <button onclick="runImport()">⇪ ${L('Import the ticked items', 'استيراد المحدد', 'Importer la sélection')}</button>`;
}
async function runImport() {
  const c = S.courses.find(x => x.id === openCourse); if (!c) return;
  const pick = [...document.querySelectorAll('.impPick')].filter(x => x.checked).map(x => importItems[Number(x.dataset.i)]).filter(Boolean);
  if (!pick.length) return;
  closeModal(); notify(L(`Importing ${pick.length} items…`, `جارٍ استيراد ${pick.length} عنصراً…`, `Import de ${pick.length} éléments…`));
  let ok = 0, bad = 0, order = (S_lessons || []).length;
  for (const x of pick) {
    try {
      const base = { courseId: c.id, grade: c.grade, class: c.class, title: String(x.title).slice(0, 160), unit: String(x.unit || '').slice(0, 80), published: false, updatedBy: uid(), updatedAt: F.serverTimestamp() };
      if (x.kind === 'lesson') await F.addDoc(scol('lessons'), { ...base, objective: '', e2: {}, criteria: [], diff: { support: '', extension: '' }, levers: [], video: '', body: String(x.text || '').slice(0, 20000), links: (x.links || []).join('\n').slice(0, 4000), order: ++order, createdBy: uid(), createdAt: F.serverTimestamp() });
      else {
        const due = /^\d{4}-\d{2}-\d{2}$/.test(x.due || '') ? x.due : '';
        const ref = await F.addDoc(scol('assignments'), { ...base, type: x.kind, instructions: [String(x.text || ''), ...(x.links || [])].join('\n').slice(0, 8000), due, dueKey: dueKeyOf(due), points: x.kind === 'quiz' ? x.questions.length : Math.max(0, Math.min(1000, Number(x.points) || 10)), skill: '', rubric: [], versions: { support: '', extension: '' }, questions: x.kind === 'quiz' ? x.questions : [], createdBy: uid(), createdAt: F.serverTimestamp() });
        if (x.kind === 'quiz') await F.setDoc(F.doc(fb.fs, 'schools', sid(), 'answerKeys', ref.id), { courseId: c.id, answers: x.key, updatedBy: uid(), updatedAt: F.serverTimestamp() });
      }
      ok++;
    } catch (e) { console.warn(e); bad++; }
  }
  notify(L(`Imported ${ok}. They are hidden from students until you open each one and set it to Published.`, `تم استيراد ${ok}. كلها مخفية عن الطلاب حتى تفتحي كل عنصر وتجعليه «منشوراً».`, `${ok} importés, masqués jusqu’à publication.`) + (bad ? ' ' + L(`${bad} could not be imported.`, `تعذّر استيراد ${bad}.`, `${bad} non importés.`) : ''));
}
function parseSheetQuiz(text) {
  const qs = [], key = [], bad = [];
  String(text || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach((line, i) => {
    const f = line.split(/\t|;|,(?=\s*\*?[^,]*$)|,/).map(x => x.trim()).filter(x => x !== '');
    if (i === 0 && /^(question|السؤال)/i.test(f[0] || '')) return;
    const q = f.shift(); if (!q) return;
    if (f.length === 1 && !f[0].startsWith('*')) { qs.push({ q: q.slice(0, 500), options: [] }); key.push(f[0].slice(0, 200)); return; }
    const k = f.findIndex(x => x.startsWith('*'));
    if (f.length < 2 || k < 0) { bad.push(i + 1); return; }
    qs.push({ q: q.slice(0, 500), options: f.map(x => x.replace(/^\*\s*/, '').slice(0, 200)).slice(0, 8) }); key.push(k);
  });
  return { questions: qs.slice(0, 100), key: key.slice(0, 100), bad };
}
async function importSheetQuiz() {
  const c = S.courses.find(x => x.id === openCourse); if (!c) return;
  const p = parseSheetQuiz(val('impSheet')), title = val('impQuizTitle').trim() || L('Imported quiz', 'اختبار مستورد', 'Quiz importé');
  if (p.bad.length) return notify(L(`Check rows ${p.bad.slice(0, 10).join(', ')}: each needs a question, at least two options and * before the right one.`, `راجعي الصفوف ${p.bad.slice(0, 10).join('، ')}: يلزم سؤال وخياران على الأقل و* قبل الصحيح.`, `Vérifiez les lignes ${p.bad.slice(0, 10).join(', ')}.`));
  if (!p.questions.length) return notify(L('Paste at least one question.', 'الصقي سؤالاً واحداً على الأقل.', 'Collez au moins une question.'));
  closeModal();
  await guard(async () => {
    const ref = await F.addDoc(scol('assignments'), { courseId: c.id, grade: c.grade, class: c.class, type: 'quiz', title: title.slice(0, 160), unit: '', instructions: '', due: '', dueKey: dueKeyOf(''), points: p.questions.length, published: false, skill: '', rubric: [], versions: { support: '', extension: '' }, questions: p.questions, createdBy: uid(), createdAt: F.serverTimestamp(), updatedBy: uid(), updatedAt: F.serverTimestamp() });
    await F.setDoc(F.doc(fb.fs, 'schools', sid(), 'answerKeys', ref.id), { courseId: c.id, answers: p.key, updatedBy: uid(), updatedAt: F.serverTimestamp() });
  });
  notify(L(`Quiz made with ${p.questions.length} questions. It’s hidden until you set it to Published.`, `تم إنشاء الاختبار بـ${p.questions.length} أسئلة، وهو مخفي حتى تجعليه «منشوراً».`, `Quiz créé (${p.questions.length} questions), masqué jusqu’à publication.`));
}

/* ---------- AI helper: builds an E² prompt for any AI chat; the answer is pasted back (no keys, no cost) ---------- */
function aiLessonPrompt() {
  const c = S.courses.find(x => x.id === openCourse) || {};
  const title = val('lTitle').trim() || '[topic]', obj = val('lObj').trim();
  return `You are helping a teacher plan one lesson using the E² (Engaging & Effective) Teaching Framework.
Course: ${c.title || ''}, ${c.grade || ''}. Lesson topic: ${title}.${obj ? ` Learning objective: ${obj}.` : ''}
Write the lesson in ${lang === 'ar' ? 'Arabic' : lang === 'fr' ? 'French' : 'English'}, simple enough for this age, and answer ONLY in this exact format, keeping the labels in English:
OBJECTIVE: one sentence
HOOK: 2-3 sentences
TEACH: 3-5 sentences
PRACTICE: 3-5 sentences (guided, then partner, then independent)
CONNECT: 1-2 sentences linking to real life
REFLECT: 1-2 sentences
CRITERIA: 3 "I can..." statements, one per line
SUPPORT: how to help struggling learners
EXTENSION: a challenge for advanced learners`;
}
function aiQuizPrompt() {
  const c = S.courses.find(x => x.id === openCourse) || {};
  const title = val('aTitle').trim() || '[topic]';
  return `Write 8 quiz questions for ${c.grade || 'students'} on "${title}" (course: ${c.title || ''}) in ${lang === 'ar' ? 'Arabic' : lang === 'fr' ? 'French' : 'English'}.
Answer ONLY in this exact format, one block per question:
Q: the question
A) option
*B) the correct option, marked with a star
C) option
D) option`;
}
function openAI(kind) {
  const prompt = kind === 'quiz' ? aiQuizPrompt() : aiLessonPrompt();
  const box = document.getElementById('aiBox' + kind); if (!box) return;
  box.innerHTML = `<div class="aibox"><b>✨ ${L('Draft with AI', 'مسودة بالذكاء الاصطناعي', 'Brouillon avec l’IA')}</b>
  <ol class="hint steps"><li>${L('Copy the prompt.', 'انسخي الطلب.', 'Copiez la demande.')}</li><li>${L('Open an AI chat and paste it.', 'افتحي محادثة ذكاء اصطناعي والصقيه.', 'Collez-la dans une IA.')}</li><li>${L('Copy its whole answer back here and tap Fill in. Check everything before you save.', 'انسخي الرد كاملاً هنا واضغطي «املئي»، وراجعي كل شيء قبل الحفظ.', 'Recollez la réponse ici et touchez Remplir. Vérifiez avant d’enregistrer.')}</li></ol>
  <textarea id="aiPrompt${kind}" readonly style="min-height:90px">${esc(prompt)}</textarea>
  <div class="row wrap"><button type="button" class="secondary" onclick="copyText(document.getElementById('aiPrompt${kind}').value,this)">⧉ ${L('Copy prompt', 'انسخي الطلب', 'Copier')}</button><a class="dlbtn" href="https://chatgpt.com/" target="_blank" rel="noopener">ChatGPT ↗</a><a class="dlbtn" href="https://gemini.google.com/app" target="_blank" rel="noopener">Gemini ↗</a><a class="dlbtn" href="https://claude.ai/new" target="_blank" rel="noopener">Claude ↗</a></div>
  <textarea id="aiAnswer${kind}" placeholder="${esc(L('Paste the AI’s answer here', 'الصقي رد الذكاء الاصطناعي هنا', 'Collez la réponse ici'))}" style="min-height:110px"></textarea>
  <button type="button" onclick="fillFromAI('${kind}')">✓ ${L('Fill in', 'املئي', 'Remplir')}</button></div>`;
}
function fillFromAI(kind) {
  const txt = val('aiAnswer' + kind).replace(/\*\*/g, '').replace(/\r/g, '');
  if (kind === 'quiz') {
    const blocks = txt.split(/\n(?=\s*(?:\d+[.)]\s*)?Q\s*[:：])/i).map(b => b.trim()).filter(b => /^(\d+[.)]\s*)?Q\s*[:：]/i.test(b));
    let n = 0; const qb = document.getElementById('qb');
    blocks.forEach(b => {
      const ls = b.split('\n').map(x => x.trim()).filter(Boolean), q = ls[0].replace(/^(\d+[.)]\s*)?Q\s*[:：]\s*/i, '');
      const opts = ls.slice(1).filter(x => /^\*?\s*[A-Ha-h][).:]\s*/.test(x)).map(x => ({ star: x.startsWith('*') || /\*\s*$/.test(x), o: x.replace(/^\*?\s*[A-Ha-h][).:]\s*/, '').replace(/\s*\*\s*$/, '') }));
      if (!q || opts.length < 2 || !opts.some(o => o.star)) return;
      const k = opts.findIndex(o => o.star);
      if (qb) { const empty = [...qb.querySelectorAll('.qcard')].find(cd => !cd.querySelector('.qq').value.trim()); if (empty) empty.remove(); qb.insertAdjacentHTML('beforeend', qCard({ q, options: opts.map(o => o.o) }, k)); n++; }
    });
    return notify(n ? L(`Added ${n} questions. Check them before you save.`, `أُضيف ${n} سؤالاً، راجعيها قبل الحفظ.`, `${n} questions ajoutées.`) : L('No questions were found. The answer needs lines like “Q:” and “*B)”.', 'لم تُوجد أسئلة. يلزم أن يحتوي الرد على أسطر مثل «Q:» و«*B)».', 'Aucune question trouvée.'));
  }
  const grab = lab => { const m = txt.match(new RegExp('(?:^|\\n)\\s*' + lab + '\\s*[:：]\\s*([\\s\\S]*?)(?=\\n\\s*(?:OBJECTIVE|HOOK|TEACH|PRACTICE|CONNECT|REFLECT|CRITERIA|SUPPORT|EXTENSION)\\s*[:：]|$)', 'i')); return m ? m[1].trim() : ''; };
  const set = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
  set('lObj', grab('OBJECTIVE').split('\n')[0].slice(0, 300));
  ['hook', 'teach', 'practice', 'connect', 'reflect'].forEach(k => set('e2_' + k, grab(k.toUpperCase())));
  set('lCrit', grab('CRITERIA').split('\n').map(x => x.replace(/^[-•*\d.)\s]+/, '').trim()).filter(Boolean).slice(0, 8).join('\n'));
  set('lSupport', grab('SUPPORT')); set('lExtend', grab('EXTENSION'));
  const got = ['OBJECTIVE', 'HOOK', 'TEACH', 'PRACTICE'].filter(grab).length;
  notify(got ? L('Filled in. Read it through and change anything before you save.', 'تمّ الملء. اقرئي كل شيء وعدّلي قبل الحفظ.', 'Rempli. Relisez avant d’enregistrer.') : L('Nothing was filled in. The answer needs the labels HOOK:, TEACH: and so on.', 'لم يُملأ شيء. يلزم أن يحتوي الرد على العناوين HOOK: و TEACH: وغيرها.', 'Rien rempli : il manque les étiquettes HOOK:, TEACH:…'));
}
