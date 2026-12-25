// Drag and drop for Pathways LMS: one small helper for mouse, touch, pen and keyboard.
// Every drag in the app also has a tap or button way to do the same thing, so nobody has to drag.
//
// Mark up:
//   something to carry  data-drag="kind" data-id="…" data-label="what it is"   (optional data-handle="1" on a child:
//                       on touch screens the drag starts from the handle, or after a short press anywhere on the item)
//   a place to drop it  data-drop="kind kind2" data-target="…" data-label="where"
//   reordering a list   data-sort="group" data-id="…" on each item (items of one group are both carried and drop places)
//   files from the computer  data-files="kind" data-target="…" (a drop zone for files dragged in from outside)
// Handlers:  onDrop(kind, (id, target, info) => …)   onSort(group, (orderedIds, movedId) => …)   onFiles(kind, (files, target) => …)
const drops = {}, sorts = {}, fileDrops = {};
let label = s => s, live = null, drag = null, kbd = null, justDragged = 0, inited = false;
export const onDrop = (k, fn) => { drops[k] = fn; };
export const onSort = (g, fn) => { sorts[g] = fn; };
export const onFiles = (k, fn) => { fileDrops[k] = fn; };
const sortPre = {};
export const onSortPrefix = (pre, fn) => { sortPre[pre] = fn; };
const sortFn = g => sorts[g] || (Object.entries(sortPre).find(([p]) => g.startsWith(p)) || [])[1];
export const dragging = () => !!(drag && drag.on) || !!kbd;
let afterDrop = () => {};
export const setAfterDrop = fn => { afterDrop = fn; };
const say = t => { if (!live) return; live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); };
const T = (en, ar, fr) => label([en, ar, fr]);

function targetsFor(src) {
  if (src.dataset.sort) return [...document.querySelectorAll(`[data-sort="${CSS.escape(src.dataset.sort)}"]`)].filter(el => el !== src);
  const k = src.dataset.drag;
  return [...document.querySelectorAll('[data-drop]')].filter(el => el.dataset.drop.split(/\s+/).includes(k) && !(el.dataset.target && el.dataset.target === src.dataset.home));
}
function targetAt(x, y, src) {
  const el = document.elementFromPoint(x, y); if (!el) return null;
  if (src.dataset.sort) { const t = el.closest(`[data-sort="${CSS.escape(src.dataset.sort)}"]`); return t && t !== src ? t : null; }
  let t = el.closest('[data-drop]');
  while (t) { if (t.dataset.drop.split(/\s+/).includes(src.dataset.drag) && !(t.dataset.target && t.dataset.target === src.dataset.home)) return t; t = t.parentElement && t.parentElement.closest('[data-drop]'); }
  return null;
}
function clearMarks() { document.querySelectorAll('.dnd-over,.dnd-before,.dnd-after,.dnd-can').forEach(el => el.classList.remove('dnd-over', 'dnd-before', 'dnd-after', 'dnd-can')); }
function pop(el) { if (!el) return; el.classList.remove('dnd-pop'); void el.offsetWidth; el.classList.add('dnd-pop'); setTimeout(() => el.classList.remove('dnd-pop'), 700); }

function finish(src, t, after) {
  clearMarks();
  if (!t) return false;
  if (src.dataset.sort) {
    const g = src.dataset.sort, items = [...document.querySelectorAll(`[data-sort="${CSS.escape(g)}"]`)].map(el => el.dataset.id);
    const from = items.indexOf(src.dataset.id); items.splice(from, 1);
    let to = items.indexOf(t.dataset.id); if (after) to++;
    items.splice(to, 0, src.dataset.id);
    const fn = sortFn(g); if (fn) fn(items, src.dataset.id);
    say(T('Moved.', 'تم النقل.', 'Déplacé.'));
  } else {
    if (drops[src.dataset.drag]) drops[src.dataset.drag](src.dataset.id, t.dataset.target, { el: t, src });
  }
  pop(t);
  return true;
}

/* ---------- pointer (mouse, touch, pen) ---------- */
function down(e) {
  if (e.button > 0 || kbd) return;
  const src = e.target.closest('[data-drag],[data-sort]'); if (!src || src.dataset.dragOff) return;
  const onHandle = !!e.target.closest('[data-handle]');
  // Buttons, links and fields inside an item keep working as taps.
  const ia = e.target.closest('button,a,input,select,textarea,label,[role=button]');
  if (!onHandle && ia && ia !== src && src.contains(ia)) return;
  const touch = e.pointerType !== 'mouse';
  drag = { src, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, touch, ready: !touch || onHandle, timer: null };
  if (touch && !onHandle) drag.timer = setTimeout(() => { if (drag && !drag.on) { drag.ready = true; start(drag.x, drag.y); try { navigator.vibrate && navigator.vibrate(15); } catch (er) {} } }, 380);
}
function start(x, y) {
  const d = drag; if (!d || d.on) return; d.on = true;
  const r = d.src.getBoundingClientRect(), g = d.src.cloneNode(true);
  g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  g.className += ' dnd-ghost'; g.setAttribute('aria-hidden', 'true');
  g.style.width = Math.min(r.width, 320) + 'px'; d.dx = Math.min(x - r.left, Math.min(r.width, 320) / 2); d.dy = Math.min(y - r.top, 40);
  document.body.appendChild(g); d.ghost = g; d.src.classList.add('dnd-src'); document.body.classList.add('dnd-on');
  targetsFor(d.src).forEach(el => el.classList.add('dnd-can'));
  move(x, y);
}
function move(x, y) {
  const d = drag; if (!d || !d.on) return;
  d.ghost.style.transform = `translate(${x - d.dx}px,${y - d.dy}px) rotate(-2deg)`;
  document.querySelectorAll('.dnd-over,.dnd-before,.dnd-after').forEach(el => el.classList.remove('dnd-over', 'dnd-before', 'dnd-after'));
  const t = targetAt(x, y, d.src); d.t = t; d.after = false;
  if (t) {
    if (d.src.dataset.sort) { const r = t.getBoundingClientRect(), wide = r.width > r.height * 2.2; d.after = wide ? y > r.top + r.height / 2 : (document.dir === 'rtl' ? x < r.left + r.width / 2 : x > r.left + r.width / 2); t.classList.add(d.after ? 'dnd-after' : 'dnd-before'); }
    else t.classList.add('dnd-over');
  }
  // scroll the page when the item is carried near the top or bottom edge
  const hd = document.querySelector('header'), top = Math.max(0, hd && getComputedStyle(hd).position === 'sticky' ? hd.getBoundingClientRect().bottom : 0) + 70;
  d.scroll = y < top ? -1 : y > innerHeight - 70 ? 1 : 0;
  if (d.scroll && !d.raf) { const step = () => { if (!drag || !drag.on || !drag.scroll) { if (drag) drag.raf = 0; return; } window.scrollBy(0, drag.scroll * 12); drag.raf = requestAnimationFrame(step); }; d.raf = requestAnimationFrame(step); }
}
function pmove(e) {
  const d = drag; if (!d || e.pointerId !== d.id) return;
  const far = Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 6;
  if (!d.on) {
    if (!far) return;
    if (!d.ready) { clearTimeout(d.timer); drag = null; return; } // a finger moving straight away is a scroll, not a drag
    start(e.clientX, e.clientY);
  }
  e.preventDefault(); move(e.clientX, e.clientY);
}
function up(e) {
  const d = drag; if (!d || (e.pointerId !== undefined && e.pointerId !== d.id)) return;
  clearTimeout(d.timer); drag = null;
  if (!d.on) return;
  if (d.ghost) d.ghost.remove(); d.src.classList.remove('dnd-src'); document.body.classList.remove('dnd-on');
  justDragged = Date.now();
  if (e.type !== 'pointercancel') finish(d.src, d.t, d.after); else clearMarks();
  afterDrop();
}
function cancelPointer() { if (!drag) return; const d = drag; clearTimeout(d.timer); drag = null; if (d.ghost) d.ghost.remove(); if (d.src) d.src.classList.remove('dnd-src'); document.body.classList.remove('dnd-on'); clearMarks(); afterDrop(); }

/* ---------- keyboard: Space picks up, arrows choose, Space drops, Escape cancels ---------- */
function key(e) {
  if (kbd) {
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); endKbd(); say(T('Cancelled.', 'تم الإلغاء.', 'Annulé.')); return; }
    if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(k)) {
      e.preventDefault(); const n = kbd.ts.length; if (!n) return;
      const fwd = k === 'ArrowDown' || (k === 'ArrowRight') !== (document.dir === 'rtl');
      kbd.i = kbd.i < 0 ? (fwd ? 0 : n - 1) : (kbd.i + (fwd ? 1 : -1) + n) % n;
      document.querySelectorAll('.dnd-over').forEach(el => el.classList.remove('dnd-over'));
      const t = kbd.ts[kbd.i]; t.classList.add('dnd-over'); t.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      say((t.dataset.label || '') + ` (${kbd.i + 1}/${n})`);
      return;
    }
    if (k === ' ' || k === 'Enter') {
      e.preventDefault(); const t = kbd.i >= 0 ? kbd.ts[kbd.i] : null, src = kbd.src;
      if (!t) { say(T('Choose a place with the arrow keys first, or press Escape.', 'اختر مكاناً بمفاتيح الأسهم أولاً، أو اضغط Escape.', 'Choisissez un endroit avec les flèches, ou Échap.')); return; }
      // in a list, moving down puts it after the chosen item, moving up puts it before
      const after = src.dataset.sort ? kbd.ts.indexOf(t) >= kbd.self : false;
      endKbd(true); finish(src, t, after); afterDrop();
      return;
    }
    if (k === 'Tab') { endKbd(); }
    return;
  }
  if (e.key !== ' ' && e.key !== 'Enter') return;
  const h = e.target.closest('[data-kbd-drag]'); if (!h) return;
  const src = h.closest('[data-drag],[data-sort]'); if (!src) return;
  e.preventDefault();
  let ts = targetsFor(src), self = -1;
  if (src.dataset.sort) { const all = [...document.querySelectorAll(`[data-sort="${CSS.escape(src.dataset.sort)}"]`)]; self = all.indexOf(src); ts = all.filter(el => el !== src); }
  if (!ts.length) { say(T('There is nowhere to move it right now.', 'لا يوجد مكان لنقله الآن.', 'Aucun endroit disponible.')); return; }
  kbd = { src, ts, i: -1, self, h };
  src.classList.add('dnd-src'); src.setAttribute('aria-grabbed', 'true'); ts.forEach(el => el.classList.add('dnd-can'));
  say(T(`Picked up ${src.dataset.label || ''}. ${ts.length} places. Use the arrow keys to choose, Space to drop, Escape to cancel.`, `تم حمل ${src.dataset.label || ''}. ${ts.length} أماكن. استخدم الأسهم للاختيار، والمسافة للإفلات، وEscape للإلغاء.`, `${src.dataset.label || ''} saisi. ${ts.length} endroits. Flèches pour choisir, Espace pour déposer, Échap pour annuler.`));
}
function endKbd(quiet) {
  if (!kbd) return; const { src, h } = kbd; kbd = null;
  src.classList.remove('dnd-src'); src.removeAttribute('aria-grabbed'); clearMarks();
  if (!quiet) { try { h.focus(); } catch (e) {} afterDrop(); }
}

/* ---------- files dragged in from the computer ---------- */
function fileZone(e) { const z = e.target.closest && e.target.closest('[data-files]'); const ty = e.dataTransfer ? [...(e.dataTransfer.types || [])] : []; return z && (ty.includes('Files') || ty.includes('text/uri-list')) ? z : null; }
function fover(e) { const z = fileZone(e); if (!z) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; document.querySelectorAll('.dnd-files').forEach(el => el !== z && el.classList.remove('dnd-files')); z.classList.add('dnd-files'); }
function fleave(e) { const z = fileZone(e); if (z && !z.contains(e.relatedTarget)) z.classList.remove('dnd-files'); }
function fdrop(e) {
  const z = fileZone(e); if (!z) return; e.preventDefault(); z.classList.remove('dnd-files');
  const fs = [...(e.dataTransfer.files || [])], url = fs.length ? '' : String(e.dataTransfer.getData('text/uri-list') || '').split('\n').find(x => x && !x.startsWith('#')) || '';
  if ((fs.length || url) && fileDrops[z.dataset.files]) { pop(z); fileDrops[z.dataset.files](fs, z.dataset.target, z, url.trim()); }
}

export function initDnd(labelFn) {
  if (labelFn) label = labelFn;
  if (inited || typeof document === 'undefined') return; inited = true;
  live = document.createElement('div'); live.id = 'dndLive'; live.setAttribute('aria-live', 'assertive'); live.className = 'sr-only'; document.body.appendChild(live);
  document.addEventListener('pointerdown', down);
  document.addEventListener('pointermove', pmove, { passive: false });
  document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  // on touch screens, stop the page scrolling while something is being carried
  document.addEventListener('touchmove', e => { if (drag && (drag.on || (drag.ready && drag.touch))) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (drag && drag.touch) e.preventDefault(); });
  // the click that ends a drag must not also open the item
  document.addEventListener('click', e => { if (Date.now() - justDragged < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('keydown', key, true);
  document.addEventListener('keyup', e => { if (e.key === 'Escape') cancelPointer(); });
  window.addEventListener('blur', cancelPointer);
  document.addEventListener('dragover', fover); document.addEventListener('dragleave', fleave); document.addEventListener('drop', fdrop);
}
// For tests: let a script check the pieces without a real pointer.
export const _dnd = { finish, targetsFor };
