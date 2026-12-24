// Summarises sim JSON lines from stdin
import fs from 'fs';
const lines = fs.readFileSync(0, 'utf8').split('\n').filter(l => l.startsWith('{')).map(JSON.parse);
const by = {}; for (const s of lines) { const b = by[s.role] ||= { n: 0, ready: [], reads: [], kb: [], errors: {}, writeMs: [], writeErr: {}, counterMs: [], counterErr: {}, updReads: 0 };
  b.n += s.n; for (const k of ['ready', 'reads', 'kb', 'writeMs', 'counterMs']) b[k].push(...(s[k] || [])); b.updReads += s.updReads; b.notReady = (b.notReady || 0) + (s.notReadyByDeadline || 0); if (s.byQ && Object.keys(s.byQ).length && !b.byQ) b.byQ = s.byQ;
  for (const k of ['errors', 'writeErr', 'counterErr']) for (const [e, c] of Object.entries(s[k] || {})) b[k][e] = (b[k][e] || 0) + c; }
const q = (a, p) => { if (!a.length) return '-'; const x = [...a].sort((m, n) => m - n); return x[Math.min(x.length - 1, Math.floor(p * x.length))]; };
const avg = a => a.length ? Math.round(a.reduce((m, n) => m + n, 0) / a.length) : '-';
const out = {};
for (const [r, b] of Object.entries(by)) out[r] = { users: b.n, signedInAndLoaded: b.ready.length, readsAvg: avg(b.reads), kbAvg: avg(b.kb), readyMedianS: q(b.ready, .5) / 1000, readyP95S: q(b.ready, .95) / 1000, readyMaxS: q(b.ready, 1) / 1000,
  handIns: b.writeMs.length, handInMedianS: q(b.writeMs, .5) / 1000, handInP95S: q(b.writeMs, .95) / 1000, counterMedianS: q(b.counterMs, .5) / 1000, counterMaxS: q(b.counterMs, 1) / 1000, notLoadedByDeadline: b.notReady || 0, liveUpdateReads: b.updReads, oneUserReadsByQuery: b.byQ, errors: b.errors, handInErrors: b.writeErr, counterErrors: b.counterErr };
console.log(JSON.stringify(out, null, 1));
