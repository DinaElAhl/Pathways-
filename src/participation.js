/* Live class participation and the attendance/participation roll-up (week, quarter, mid-term, final).
   Pure functions only, so they can be tested without a browser.

   What a suggested score is built from (all of it is what the teacher saw or the app recorded, never video analysis):
   - joined: the app records when a student taps Join (online classes). The teacher can correct it.
   - on time: joined within 5 minutes of the start.
   - camera: on / part of the class / off, as the teacher ticks it (optional for in-school classes).
   - took part: how many times the student answered, asked, spoke or wrote in the chat (teacher taps +).
   - class rules and focus: yes / partly / no, as the teacher ticks it.
   A student who did not join gets no participation score at all: the absence already counts in attendance. */

export const PART_POINTS = 10;
// Share of the 10 points. Camera is left out (and the rest scaled up) when the class does not need cameras.
export const PART_WEIGHTS = { time: 2, cam: 2, part: 3, rules: 1.5, focus: 1.5 };
export const LATE_AFTER_MIN = 5;
const LEVEL = { yes: 1, on: 1, some: 0.5, part: 0.5, no: 0, off: 0 };
const PART_CREDIT = [0, 0.5, 0.8, 1]; // 0, 1, 2, 3+ contributions

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const roundHalf = v => Math.round(v * 2) / 2;

// row: { joined, lateMin, cam, part, rules, focus }; opts: { camReq }
// Returns { score, max, parts } or { score: null } when the student did not join.
export function suggestScore(row, opts = {}) {
  if (!row || !row.joined) return { score: null, max: PART_POINTS, parts: null };
  const camReq = opts.camReq !== false;
  const lvl = (v, dflt) => (v in LEVEL ? LEVEL[v] : dflt);
  const late = Number(row.lateMin) || 0;
  const parts = {
    time: late > LATE_AFTER_MIN ? 0.5 : 1,
    cam: camReq ? lvl(row.cam, 1) : null,
    part: PART_CREDIT[clamp(Math.floor(Number(row.part) || 0), 0, 3)],
    rules: lvl(row.rules, 1),
    focus: lvl(row.focus, 1)
  };
  let got = 0, den = 0;
  for (const k of Object.keys(PART_WEIGHTS)) { if (parts[k] === null) continue; got += PART_WEIGHTS[k] * parts[k]; den += PART_WEIGHTS[k]; }
  return { score: roundHalf(clamp(got / den * PART_POINTS, 0, PART_POINTS)), max: PART_POINTS, parts };
}

// Minutes after the start that a student joined (null if unknown). joinedAt: Date or ms; start: 'HH:MM' on dateStr.
export function lateMinutes(joinedAt, dateStr, start) {
  if (!joinedAt || !dateStr) return null;
  const ms = joinedAt instanceof Date ? joinedAt.getTime() : Number(joinedAt);
  if (!Number.isFinite(ms)) return null;
  const s = new Date(dateStr + 'T' + (start || '08:00') + ':00').getTime();
  return Math.max(0, Math.round((ms - s) / 6e4));
}

/* ---------- school year: quarters, mid-term, final ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = s => new Date(s + 'T12:00:00');
const addDays = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
const isDay = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

// A school's own quarters, if they are valid: four { from, to } in order, not overlapping.
export function cleanCalendar(cal) {
  const q = cal && Array.isArray(cal.q) ? cal.q : null;
  if (!q || q.length !== 4) return null;
  for (let i = 0; i < 4; i++) {
    if (!isDay(q[i].from) || !isDay(q[i].to) || q[i].from > q[i].to) return null;
    if (i && q[i].from <= q[i - 1].to) return null;
  }
  return { q: q.map(x => ({ from: x.from, to: x.to })) };
}
// Default school year: Sept 1 to June 30 in four quarters.
export function defaultCalendar(todayStr) {
  const t = day(todayStr), y = t.getMonth() >= 7 ? t.getFullYear() : t.getFullYear() - 1, n = y + 1;
  return { q: [{ from: `${y}-09-01`, to: `${y}-11-15` }, { from: `${y}-11-16`, to: `${n}-01-31` }, { from: `${n}-02-01`, to: `${n}-04-15` }, { from: `${n}-04-16`, to: `${n}-06-30` }] };
}
// Weeks run Sunday to Saturday.
export function weekOf(dateStr) { const d = day(dateStr); const from = addDays(dateStr, -d.getDay()); return { from, to: addDays(from, 6) }; }
export function lastWeeks(todayStr, n) { const out = []; let w = weekOf(todayStr); for (let i = 0; i < n; i++) { out.unshift(w); w = { from: addDays(w.from, -7), to: addDays(w.from, -1) }; } return out; }

// Every period the roll-up shows. "to" never goes past today, so a period in progress reads "so far".
export function periods(cal, todayStr) {
  const c = cleanCalendar(cal) || defaultCalendar(todayStr), q = c.q;
  const cut = p => ({ ...p, to: p.to > todayStr ? todayStr : p.to, done: p.to <= todayStr, started: p.from <= todayStr });
  const quarters = q.map((x, i) => cut({ key: 'q' + (i + 1), n: i + 1, from: x.from, to: x.to }));
  const cur = quarters.find(x => x.from <= todayStr && todayStr <= q[x.n - 1].to) || null;
  return {
    week: cut({ key: 'week', ...weekOf(todayStr) }),
    quarters, current: cur,
    mid: cut({ key: 'mid', from: q[0].from, to: q[1].to }),
    final: cut({ key: 'final', from: q[0].from, to: q[3].to }),
    custom: !!cleanCalendar(cal)
  };
}
// Which quarter a date falls in (1-4), or 0 if none (holidays outside the quarters).
export function quarterOf(cal, dateStr) {
  const c = cleanCalendar(cal) || defaultCalendar(dateStr);
  const i = c.q.findIndex(x => x.from <= dateStr && dateStr <= x.to);
  return i + 1;
}

// Colour step like the work thermometer: 0 green (90%+), 1 lemon (75%+), 2 orange (60%+), 3 red. null = nothing yet.
export function tone(pct) { if (pct === null || pct === undefined || !Number.isFinite(pct)) return null; return pct >= 90 ? 0 : pct >= 75 ? 1 : pct >= 60 ? 2 : 3; }
export const pctOf = (a, b) => (b ? Math.round(a / b * 100) : null);
// How many of the latest weeks in a row were at 100% attendance (weeks with no classes are skipped).
export function fullWeeks(weeks) {
  let n = 0;
  for (let i = weeks.length - 1; i >= 0; i--) { const w = weeks[i]; if (!w.total) continue; if (w.present === w.total) n++; else break; }
  return n;
}
