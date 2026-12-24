// Staff hours and pay: pure counting rules, shared by the app and the weekly email job (tools/digest/Hours.gs is
// made from this file by tools/digest/build-hours.mjs). Nothing here reads the database or the clock by itself.
// Dates are 'YYYY-MM-DD' strings and times 'HH:MM' in the school's time zone. The app only counts; it pays no one.

export const UNITS = ['hour', 'half', 'quarter', 'minutes', 'session'];
export const ROUNDING = ['exact', 'up', 'down'];

export function unitMinutes(type) {
  const u = (type && type.unit) || 'hour';
  if (u === 'half') return 30;
  if (u === 'quarter') return 15;
  if (u === 'minutes') return Math.max(1, Math.min(600, Number(type.unitMin) || 60));
  if (u === 'session') return 0;
  return 60;
}
// How many pay units one entry is worth: a session counts once; otherwise its length in units,
// exact (to 2 decimals), every started unit ('up') or whole units only ('down').
export function unitsFor(type, minutes) {
  const m = Math.max(0, Number(minutes) || 0), u = unitMinutes(type);
  if (!u) return m > 0 ? 1 : 0;
  const x = m / u, r = (type && type.round) || 'exact';
  if (r === 'up') return Math.ceil(x - 1e-9);
  if (r === 'down') return Math.floor(x + 1e-9);
  return Math.round(x * 100) / 100;
}
// A person's rate for a type: their own rate if the school set one, else the school's rate for that type.
export function rateFor(typeId, own, school) {
  const o = own && own[typeId], s = school && school[typeId];
  if (typeof o === 'number' && isFinite(o)) return o;
  if (typeof s === 'number' && isFinite(s)) return s;
  return null;
}
export const money = n => Math.round((Number(n) || 0) * 100) / 100;

// ---------- dates ----------
const pad = n => String(n).padStart(2, '0');
export function addDays(day, n) { const [y, m, d] = day.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; }
export function weekdayOf(day) { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
export function daysBetween(from, to) { const out = []; if (!from || !to || from > to) return out; for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d); return out; }
export function weekRange(day, weekStart = 0, offset = 0) {
  const back = (weekdayOf(day) - (Number(weekStart) || 0) + 7) % 7, from = addDays(day, -back + 7 * offset);
  return { from, to: addDays(from, 6) };
}
export function monthRange(day, offset = 0) {
  let [y, m] = day.split('-').map(Number); m += offset; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; }
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(last)}` };
}
export const monthsIn = (from, to) => { const out = []; let k = from.slice(0, 7); while (k <= to.slice(0, 7) && out.length < 24) { out.push(k); const [y, m] = k.split('-').map(Number); k = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`; } return out; };
const toMin = hhmm => { const [h, m] = String(hhmm || '00:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const endTime = (start, minutes) => { const e = (toMin(start) + (Number(minutes) || 0)) % 1440; return `${pad(Math.floor(e / 60))}:${pad(e % 60)}`; };

// ---------- classes counted from the timetable ----------
// subs: { courseId: [{ id, name, fromDay, lastDay }] } (substitutes, by the days they cover).
// A class counts once it has ended (before 'nowDay nowTime'), for the substitute covering that day if there is one,
// otherwise for the course's main teacher.
export function timetableHours({ timetable, courses, subs, from, to, nowDay, nowTime, typeId }) {
  const out = [], byId = {}; (courses || []).forEach(c => { byId[c.id] = c; });
  (timetable || []).forEach(x => {
    if (!x || !x.start) return;
    const lo = x.repeat === 'once' ? x.date : (x.from && x.from > from ? x.from : from);
    const hi = x.repeat === 'once' ? x.date : (x.until && x.until < to ? x.until : to);
    const days = x.repeat === 'once' ? (x.date >= from && x.date <= to ? [x.date] : []) : daysBetween(lo, hi).filter(d => (x.days || []).includes(weekdayOf(d)));
    const minutes = Math.max(1, Math.min(240, Number(x.minutes) || 45)), c = byId[x.courseId] || {};
    days.forEach(date => {
      if (nowDay && (date > nowDay || (date === nowDay && toMin(x.start) + minutes > toMin(nowTime)))) return;
      const s = ((subs || {})[x.courseId] || []).find(v => v.fromDay <= date && date <= v.lastDay);
      const staffId = s ? s.id : (c.teacherId || x.teacherId), staffName = s ? s.name : (c.teacherName || x.teacherName || '');
      if (!staffId) return;
      out.push({ key: `${x.id}_${date}`, ttId: x.id, courseId: x.courseId, staffId, staffName, date, start: x.start, minutes,
        typeId, title: x.title || c.title || '', grade: x.grade || c.grade || '', class: x['class'] || c['class'] || '', source: 'timetable', status: 'approved', auto: true, cover: !!s });
    });
  });
  return out;
}
// Put the school's saved changes over the counted classes: a saved entry with the same key replaces the class
// ('skipped' = it didn't happen). Entries people added themselves are kept as they are.
export function mergeEntries(auto, saved) {
  const over = {}, out = [];
  (saved || []).forEach(e => { if (e.source === 'timetable' && e.key) over[e.key] = e; else out.push(e); });
  (auto || []).forEach(a => { const o = over[a.key]; if (o) { delete over[a.key]; out.push({ ...a, ...o, auto: true, edited: true }); } else out.push(a); });
  Object.values(over).forEach(o => out.push({ ...o, auto: true, edited: true }));
  return out.sort((a, b) => String(a.date + a.start).localeCompare(String(b.date + b.start)));
}

// ---------- totals ----------
// types: [{ id, name, unit, unitMin, round }]; rates(staffId) -> { own, school } maps of typeId -> number.
export function summarize(entries, types, rates) {
  const tById = {}; (types || []).forEach(t => { tById[t.id] = t; });
  const people = {};
  (entries || []).forEach(e => {
    if (!e || e.status === 'skipped') return;
    const p = people[e.staffId] || (people[e.staffId] = { staffId: e.staffId, name: e.staffName || '', minutes: 0, owed: 0, waitMin: 0, waitPay: 0, unpriced: 0, byType: {}, count: 0 });
    if (!p.name && e.staffName) p.name = e.staffName;
    const t = tById[e.typeId] || { id: e.typeId, unit: 'hour' }, r = rates ? rates(e.staffId) : {}, rate = rateFor(e.typeId, r.own, r.school);
    const units = unitsFor(t, e.minutes), pay = rate === null ? 0 : money(units * rate), m = Number(e.minutes) || 0;
    const bt = p.byType[e.typeId] || (p.byType[e.typeId] = { minutes: 0, units: 0, pay: 0, waitMin: 0 });
    p.count++;
    if (e.status === 'pending') { p.waitMin += m; p.waitPay = money(p.waitPay + pay); bt.waitMin += m; return; }
    p.minutes += m; bt.minutes += m; bt.units = Math.round((bt.units + units) * 100) / 100;
    if (rate === null) p.unpriced++; else { p.owed = money(p.owed + pay); bt.pay = money(bt.pay + pay); }
  });
  return Object.values(people).sort((a, b) => String(a.name).localeCompare(String(b.name)));
}
export function payOf(e, types, rates) {
  const t = (types || []).find(x => x.id === e.typeId) || { unit: 'hour' }, r = rates ? rates(e.staffId) : {}, rate = rateFor(e.typeId, r.own, r.school);
  return rate === null ? null : money(unitsFor(t, e.minutes) * rate);
}
export const hoursText = minutes => { const m = Math.round(Number(minutes) || 0), h = Math.floor(m / 60), r = m % 60; return r ? `${h}:${pad(r)}` : `${h}`; };
export const csvCell = v => { const s = String(v ?? ''); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };
