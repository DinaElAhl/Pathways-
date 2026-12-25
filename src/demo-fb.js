// Preview mode: the whole app runs on sample data kept in this browser tab only.
// Opened with ?demo=student|parent|teacher|admin. Nothing here talks to Firebase, so a preview can't read or
// change any school's real records and uses none of the free daily database allowance.
// Changes made while previewing (a hand-in, a mark) stay in this tab until "Start again" or the tab closes.
import { sampleData, DEMO_USERS } from './demo-data.js';

const ROLE_KEY = 'pathways-demo-role', DB_KEY = 'pathways-demo-db';
const ROLES = ['student', 'parent', 'teacher', 'admin'];
let role = null;
try {
  const q = new URLSearchParams(location.search);
  if (q.has('demo')) { role = ROLES.includes(q.get('demo')) ? q.get('demo') : 'student'; sessionStorage.setItem(ROLE_KEY, role); }
  else if (q.has('nodemo')) sessionStorage.removeItem(ROLE_KEY);
  else role = sessionStorage.getItem(ROLE_KEY);
  if (role && !ROLES.includes(role)) role = null;
} catch (e) { role = null; }
// A stand-alone copy of the preview (no real database at all) sets PATHWAYS_FORCE_DEMO before the app loads.
export const forced = () => typeof window !== 'undefined' && !!window.PATHWAYS_FORCE_DEMO;
if (!role && forced()) role = 'student';
export const active = () => !!role;
export const demoRole = () => role;
export const DEMO_ROLES = ROLES;

/* ---------- values ---------- */
export class Timestamp {
  constructor(ms) { this._ms = ms; this.seconds = Math.floor(ms / 1000); this.nanoseconds = (ms % 1000) * 1e6; }
  toDate() { return new Date(this._ms); } toMillis() { return this._ms; } valueOf() { return this._ms; }
}
const ST = { __demo: 'st' };
export const serverTimestamp = () => ST;
export const increment = n => ({ __demo: 'inc', n });
const clone = v => v instanceof Timestamp ? new Timestamp(v._ms) : Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v;
const plain = v => v && typeof v === 'object' && !(v instanceof Timestamp) && !Array.isArray(v) && !v.__demo;
function resolve(v, old) {
  if (v === ST) return new Timestamp(Date.now());
  if (v && v.__demo === 'inc') return (typeof old === 'number' ? old : 0) + v.n;
  if (Array.isArray(v)) return v.map(x => resolve(x));
  if (plain(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x, old && old[k])]));
  return v;
}
function deepMerge(a, b) { const o = { ...(a || {}) }; for (const [k, v] of Object.entries(b)) o[k] = plain(v) && plain(o[k]) ? deepMerge(o[k], v) : resolve(v, o[k]); return o; }

/* ---------- the tab's database ---------- */
const enc = v => JSON.stringify(v, (k, x) => x instanceof Timestamp ? { __ts: x._ms } : x);
const dec = s => JSON.parse(s, (k, x) => x && typeof x === 'object' && typeof x.__ts === 'number' ? new Timestamp(x.__ts) : x);
let store = null, saveT = null;
function load() {
  if (store) return store;
  try { const raw = sessionStorage.getItem(DB_KEY); if (raw) store = new Map(Object.entries(dec(raw))); } catch (e) {}
  if (!store) store = new Map(Object.entries(sampleData(Date.now(), Timestamp)));
  return store;
}
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { sessionStorage.setItem(DB_KEY, enc(Object.fromEntries(store))); } catch (e) {} }, 300); }
// Switching person or starting again happens in place: the app sees a sign-out and a new sign-in.
const authCbs = new Set();
function fireAuth() { for (const cb of authCbs) cb(null); setTimeout(() => { for (const cb of authCbs) cb(AUTH.currentUser); }, 0); }
const userFor = r => { const u = DEMO_USERS[r] || DEMO_USERS.student; return { uid: u.uid, email: u.email, emailVerified: true, displayName: u.name, providerData: [] }; };
export function resetDemo() { try { sessionStorage.removeItem(DB_KEY); } catch (e) {} store = new Map(Object.entries(sampleData(Date.now(), Timestamp))); fireAuth(); }
export function switchRole(r) { role = ROLES.includes(r) ? r : 'student'; try { sessionStorage.setItem(ROLE_KEY, role); } catch (e) {} AUTH.currentUser = userFor(role); fireAuth(); }
export function leaveDemo() { try { sessionStorage.removeItem(ROLE_KEY); sessionStorage.removeItem(DB_KEY); } catch (e) {} }

/* ---------- references and queries ---------- */
const FS = { __demoFs: true };
const join = (base, segs) => [base && base.path ? base.path : '', ...segs].filter(Boolean).join('/');
const mkDoc = path => ({ type: 'document', path, id: path.split('/').pop(), parentPath: path.split('/').slice(0, -1).join('/') });
let autoN = 0;
const autoId = () => 'd' + Date.now().toString(36) + (autoN++).toString(36) + Math.random().toString(36).slice(2, 6);
export function doc(base, ...segs) { if (base && base.type === 'collection' && !segs.length) segs = [autoId()]; return mkDoc(join(base, segs)); }
export function collection(base, ...segs) { return { type: 'collection', path: join(base, segs), id: segs[segs.length - 1] }; }
export const where = (f, op, v) => ({ k: 'where', f, op, v });
export const or = (...fs) => ({ k: 'or', fs });
export const and = (...fs) => ({ k: 'and', fs });
export const orderBy = (f, dir = 'asc') => ({ k: 'order', f, dir });
export const limit = n => ({ k: 'limit', n });
export function query(base, ...cs) { const b = base.type === 'query' ? base : { type: 'query', path: base.path, cs: [] }; return { type: 'query', path: b.path, cs: [...b.cs, ...cs] }; }
const get = (o, f) => f.split('.').reduce((x, k) => x == null ? undefined : x[k], o);
const cmp = (a, b) => { const x = a instanceof Timestamp ? a._ms : a, y = b instanceof Timestamp ? b._ms : b; return x < y ? -1 : x > y ? 1 : 0; };
const eq = (a, b) => cmp(a, b) === 0 && typeof (a instanceof Timestamp ? 0 : a) === typeof (b instanceof Timestamp ? 0 : b);
function match(d, w) {
  if (w.k === 'or') return w.fs.some(x => match(d, x));
  if (w.k === 'and') return w.fs.every(x => match(d, x));
  const v = get(d, w.f);
  if (w.op === '!=' ) return v !== undefined && !eq(v, w.v);
  if (w.op === 'not-in') return v !== undefined && !w.v.some(x => eq(v, x));
  if (v === undefined) return false;
  switch (w.op) {
    case '==': return eq(v, w.v);
    case 'in': return w.v.some(x => eq(v, x));
    case 'array-contains': return Array.isArray(v) && v.some(x => eq(x, w.v));
    case 'array-contains-any': return Array.isArray(v) && v.some(x => w.v.some(y => eq(x, y)));
    case '<': return cmp(v, w.v) < 0; case '<=': return cmp(v, w.v) <= 0;
    case '>': return cmp(v, w.v) > 0; case '>=': return cmp(v, w.v) >= 0;
  }
  return false;
}
function run(q) {
  const s = load(), cs = q.cs || [], ws = cs.filter(c => c.k === 'where' || c.k === 'or' || c.k === 'and'), os = cs.filter(c => c.k === 'order'), lim = cs.find(c => c.k === 'limit');
  let rows = [];
  for (const [p, d] of s) { const i = p.lastIndexOf('/'); if (p.slice(0, i) === q.path && ws.every(w => match(d, w))) rows.push([p, d]); }
  if (os.length) rows = rows.filter(([, d]) => os.every(o => get(d, o.f) !== undefined)).sort((a, b) => { for (const o of os) { const c = cmp(get(a[1], o.f), get(b[1], o.f)); if (c) return o.dir === 'desc' ? -c : c; } return 0; });
  else rows.sort((a, b) => a[0] < b[0] ? -1 : 1);
  if (lim) rows = rows.slice(0, lim.n);
  return rows;
}
// The real security rules only let the Pathways owner list every school or the whole directory.
const denied = r => (r.type === 'collection' || r.type === 'query') && (r.path === 'schools' || r.path === 'directory' || r.path === 'usageAll');
const META = { fromCache: false, hasPendingWrites: false };
const docSnap = (path, d) => ({ id: path.split('/').pop(), ref: mkDoc(path), metadata: META, exists: () => d !== undefined, data: () => d === undefined ? undefined : clone(d), get: f => clone(get(d || {}, f)) });
function qSnap(rows, prev) {
  const docs = rows.map(([p, d]) => docSnap(p, d)), before = prev || new Map();
  const changes = []; const now = new Map(rows);
  rows.forEach(([p, d], i) => { if (!before.has(p)) changes.push({ type: 'added', doc: docs[i], newIndex: i, oldIndex: -1 }); else if (enc(before.get(p)) !== enc(d)) changes.push({ type: 'modified', doc: docs[i], newIndex: i }); });
  for (const [p, d] of before) if (!now.has(p)) changes.push({ type: 'removed', doc: docSnap(p, d), oldIndex: 0, newIndex: -1 });
  return { docs, size: docs.length, empty: !docs.length, metadata: META, forEach: f => docs.forEach(f), docChanges: () => changes, _rows: new Map(rows.map(([p, d]) => [p, clone(d)])) };
}
const perm = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
const listeners = new Set();
function notifyAll() { for (const l of [...listeners]) l(); }
export function onSnapshot(ref, next, err) {
  load();
  if (denied(ref)) { setTimeout(() => err && err(perm()), 0); return () => {}; }
  let prev = null, last = null, off = false;
  const fire = () => {
    if (off) return;
    try {
      if (ref.type === 'document') { const d = store.get(ref.path), k = d === undefined ? '∅' : enc(d); if (k === last) return; last = k; next(docSnap(ref.path, d === undefined ? undefined : clone(d))); }
      else { const rows = run(ref), k = enc(rows); if (k === last) return; last = k; const s = qSnap(rows, prev); prev = s._rows; next(s); }
    } catch (e) { console.warn('preview', e); }
  };
  listeners.add(fire); setTimeout(fire, 0);
  return () => { off = true; listeners.delete(fire); };
}
const tick = () => new Promise(r => setTimeout(r, 0));
export async function getDoc(ref) { await tick(); load(); const d = store.get(ref.path); return docSnap(ref.path, d === undefined ? undefined : clone(d)); }
export async function getDocs(q) { await tick(); if (denied(q)) throw perm(); return qSnap(run(q.type === 'query' ? q : query(q))); }
// count() and average('field') for the roll-up, worked out on the sample data.
export const count = () => ({ kind: 'count' });
export const average = f => ({ kind: 'avg', f });
export async function getAggregateFromServer(q, spec) {
  await tick(); const rows = run(q.type === 'query' ? q : query(q)), out = {};
  for (const [k, a] of Object.entries(spec || {})) {
    if (a.kind === 'count') out[k] = rows.length;
    else { const v = rows.map(r => Number(r[1][a.f])).filter(Number.isFinite); out[k] = v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; }
  }
  return { data: () => out };
}
export async function getCountFromServer(q) { await tick(); const n = run(q.type === 'query' ? q : query(q)).length; return { data: () => ({ count: n }) }; }
function write(fn) { load(); fn(); save(); setTimeout(notifyAll, 0); }
export async function setDoc(ref, data, opt) { await tick(); write(() => { const old = store.get(ref.path); store.set(ref.path, opt && opt.merge ? deepMerge(old, data) : resolve(data)); }); }
export async function updateDoc(ref, data) {
  await tick(); load();
  if (!store.has(ref.path)) throw Object.assign(new Error('No document to update'), { code: 'not-found' });
  write(() => { const o = clone(store.get(ref.path)); for (const [k, v] of Object.entries(data)) { const parts = k.split('.'); let t = o; parts.slice(0, -1).forEach(p => { t[p] = plain(t[p]) ? t[p] : {}; t = t[p]; }); const last = parts[parts.length - 1]; t[last] = resolve(v, t[last]); } store.set(ref.path, o); });
}
export async function addDoc(coll, data) { const r = doc(coll); await setDoc(r, data); return r; }
export async function deleteDoc(ref) { await tick(); write(() => store.delete(ref.path)); }
export function writeBatch() { const ops = []; return { set: (r, d, o) => { ops.push(() => setDoc(r, d, o)); }, update: (r, d) => { ops.push(() => updateDoc(r, d)); }, delete: r => { ops.push(() => deleteDoc(r)); }, commit: async () => { for (const f of ops) await f(); } }; }

/* ---------- sign-in: one sample person per role ---------- */
const AUTH = { __demoAuth: true, currentUser: null };
export function init() { load(); AUTH.currentUser = userFor(role); return { auth: AUTH, fs: FS, st: null }; }
export function onAuthStateChanged(auth, cb) { authCbs.add(cb); setTimeout(() => cb(AUTH.currentUser), 0); return () => authCbs.delete(cb); }
export async function signOut() { if (forced()) return switchRole(role); leaveDemo(); location.href = location.pathname; }
const off = async () => { throw Object.assign(new Error('Not available in the preview'), { code: 'demo/preview' }); };
export const createUserWithEmailAndPassword = off, signInWithEmailAndPassword = off, sendEmailVerification = off, sendPasswordResetEmail = off,
  updatePassword = off, signInWithPopup = off, signInWithRedirect = off, uploadBytes = off, getDownloadURL = off;
export function GoogleAuthProvider() {} export function OAuthProvider() {}
export const sref = () => null;
export async function clearCache() {}
