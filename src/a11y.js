// Accessibility helpers that run after every redraw (WCAG 2.2 AA work):
// - anything clickable that is not a real button or link becomes reachable by keyboard and announced as a button
// - buttons that show only a symbol get a spoken name
// - dialogs are announced, take focus, close with Escape, keep Tab inside, and give focus back when they close
const NATIVE = 'button,a,input,select,textarea,label,summary,option,details';
const SYMBOLS = {
  '✕': ['Close', 'إغلاق', 'Fermer'], '×': ['Close', 'إغلاق', 'Fermer'], '✖': ['Close', 'إغلاق', 'Fermer'],
  '✎': ['Edit', 'تعديل', 'Modifier'], '✏': ['Edit', 'تعديل', 'Modifier'], '🗑': ['Delete', 'حذف', 'Supprimer'],
  '▶': ['Play', 'تشغيل', 'Lire'], '⋯': ['More', 'المزيد', 'Plus'], '…': ['More', 'المزيد', 'Plus'], '⋮': ['More', 'المزيد', 'Plus'],
  '←': ['Back', 'رجوع', 'Retour'], '→': ['Next', 'التالي', 'Suivant'], '‹': ['Previous', 'السابق', 'Précédent'], '›': ['Next', 'التالي', 'Suivant'],
  '↑': ['Move up', 'تحريك لأعلى', 'Monter'], '↓': ['Move down', 'تحريك لأسفل', 'Descendre'], '+': ['Add', 'إضافة', 'Ajouter'],
  '⧉': ['Copy', 'نسخ', 'Copier'], '📋': ['Copy', 'نسخ', 'Copier'], '🔍': ['Search', 'بحث', 'Rechercher'], '🖨': ['Print', 'طباعة', 'Imprimer'],
  '⬇': ['Download', 'تنزيل', 'Télécharger'], '✓': ['Done', 'تم', 'Fait'], '?': ['Help', 'مساعدة', 'Aide']
};
let getLang = () => 'en';
const pick = a => { const l = getLang(); return l === 'ar' ? a[1] : l === 'fr' ? a[2] : a[0]; };
const hasWords = s => /[\p{L}\p{N}]/u.test(s.replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/gu, ''));

export function enhance(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[onclick]').forEach(el => {
    if (el.matches(NATIVE) || el.id === 'cvModal' || el.closest('#cvModal') === el) return;
    if (el.classList.contains('cvalert')) return;
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
  });
  root.querySelectorAll('button:not([aria-label]),a[href]:not([aria-label])').forEach(el => {
    const txt = (el.textContent || '').trim();
    if (hasWords(txt) || el.querySelector('img[alt]:not([alt=""])')) return;
    const title = el.getAttribute('title');
    if (title) { el.setAttribute('aria-label', title); return; }
    const sym = Object.keys(SYMBOLS).find(k => txt.includes(k));
    if (sym) el.setAttribute('aria-label', pick(SYMBOLS[sym]));
  });
  root.querySelectorAll('img:not([alt])').forEach(el => el.setAttribute('alt', ''));
  root.querySelectorAll('textarea:not([aria-label]):not([id]),input:not([type=hidden]):not([aria-label]):not([id])').forEach(el => {
    const ph = el.getAttribute('placeholder'); if (ph) el.setAttribute('aria-label', ph);
  });
}

let lastFocus = null;
function focusables(box) { return [...box.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(e => e.offsetParent !== null || e === document.activeElement); }
function dialogOpened(m) {
  const box = m.querySelector('.cvbox'); if (!box) return;
  box.setAttribute('role', box.querySelector('.cvnote') ? 'alertdialog' : 'dialog'); box.setAttribute('aria-modal', 'true');
  const h = box.querySelector('h1,h2,h3'); if (h) { if (!h.id) h.id = 'dlgT' + Math.random().toString(36).slice(2, 8); box.setAttribute('aria-labelledby', h.id); }
  if (!box.contains(document.activeElement)) {
    if (!lastFocus && document.activeElement && document.activeElement !== document.body) lastFocus = document.activeElement;
    const f = box.querySelector('input:not([type=hidden]),textarea,select') || focusables(box)[0];
    if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
}
export function setup(opts) {
  getLang = opts.lang || getLang;
  const watch = (id, fn) => {
    const el = document.getElementById(id); if (!el || typeof MutationObserver === 'undefined') return;
    let q = false; new MutationObserver(() => { if (q) return; q = true; queueMicrotask(() => { q = false; fn(el); }); }).observe(el, { childList: true, subtree: true });
  };
  watch('root', el => enhance(el));
  watch('cvModal', el => {
    enhance(el);
    if (el.style.display === 'flex' && el.innerHTML.trim()) dialogOpened(el);
    else if (lastFocus) { const f = lastFocus; lastFocus = null; if (document.contains(f)) try { f.focus({ preventScroll: true }); } catch (e) {} }
  });
  document.addEventListener('keydown', e => {
    const m = document.getElementById('cvModal'), open = m && m.style.display === 'flex' && m.innerHTML.trim();
    const a = document.getElementById('cvAlert'), alertOpen = a && a.style.display === 'flex';
    if (e.key === 'Escape') {
      if (alertOpen && opts.closeAlert) { opts.closeAlert(); e.preventDefault(); return; }
      if (open && opts.closeModal) { opts.closeModal(); e.preventDefault(); return; }
    }
    if (e.key === 'Tab' && open && !alertOpen) {
      const f = focusables(m); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
      else if (!m.contains(document.activeElement)) { first.focus(); e.preventDefault(); }
    }
    const t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t && t.getAttribute && t.getAttribute('role') === 'button' && !t.matches(NATIVE)) {
      e.preventDefault(); t.click();
    }
  });
}
