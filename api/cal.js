// Pathways LMS linked calendar: joins the secret class feeds named in ?f=id1.id2 into one calendar
// that Google, Outlook and Apple calendars can subscribe to. Feeds hold class times and due work only.
const BASE = process.env.PW_FIRESTORE_BASE || 'https://firestore.googleapis.com/v1/projects/roots-parent-voice/databases/(default)/documents';
const ID = /^[A-Za-z0-9]{20}$/;
const pad = n => String(n).padStart(2, '0');
// Calendar lines longer than 75 bytes are folded, as the calendar standard asks (Arabic titles can be long).
function fold(line) {
  const out = []; let cur = '', bytes = 0;
  for (const ch of line) { const b = Buffer.byteLength(ch); if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; } cur += ch; bytes += b; }
  out.push(cur); return out.join('\r\n ');
}

function validZone(tz) { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch (e) { return false; } }
function offsetMin(tz, ms) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date(ms)).find(x => x.type === 'timeZoneName');
  const m = /GMT(?:([+-])(\d{1,2})(?::?(\d{2}))?)?/.exec(p ? p.value : 'GMT');
  return m && m[1] ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
}
const fmtOff = m => (m < 0 ? '-' : '+') + pad(Math.floor(Math.abs(m) / 60)) + pad(Math.abs(m) % 60);
const localStamp = (ms, off) => { const d = new Date(ms + off * 60000); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00`; };
// A VTIMEZONE built from the zone's real changes over last year to two years ahead, so daylight saving is right everywhere.
function vtimezone(tz) {
  const y = new Date().getUTCFullYear(), start = Date.UTC(y - 1, 0, 1), end = Date.UTC(y + 3, 0, 1), H = 3600000;
  const changes = []; let prev = offsetMin(tz, start);
  for (let t = start + 24 * H; t <= end; t += 24 * H) {
    const o = offsetMin(tz, t); if (o === prev) continue;
    let lo = t - 24 * H, hi = t; while (hi - lo > 60000) { const mid = lo + Math.floor((hi - lo) / 2); if (offsetMin(tz, mid) === prev) lo = mid; else hi = mid; }
    changes.push({ at: hi, from: prev, to: o }); prev = o;
  }
  const out = ['BEGIN:VTIMEZONE', 'TZID:' + tz, 'X-LIC-LOCATION:' + tz];
  if (!changes.length) { const o = offsetMin(tz, start); out.push('BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:' + fmtOff(o), 'TZOFFSETTO:' + fmtOff(o), 'END:STANDARD'); }
  else {
    const base = Math.min(...changes.map(c => Math.min(c.from, c.to)));
    const first = changes[0];
    out.push(first.from > base ? 'BEGIN:DAYLIGHT' : 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:' + fmtOff(first.from), 'TZOFFSETTO:' + fmtOff(first.from), first.from > base ? 'END:DAYLIGHT' : 'END:STANDARD');
    changes.forEach(c => { const k = c.to > base ? 'DAYLIGHT' : 'STANDARD'; out.push('BEGIN:' + k, 'DTSTART:' + localStamp(c.at, c.from), 'TZOFFSETFROM:' + fmtOff(c.from), 'TZOFFSETTO:' + fmtOff(c.to), 'END:' + k); });
  }
  out.push('END:VTIMEZONE');
  return out;
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.status(405).end(); return; }
  const raw = String((req.query && req.query.f) || '');
  const ids = [...new Set(raw.split('.').filter(x => ID.test(x)))].slice(0, 30);
  if (!ids.length) { res.status(404).send('Calendar link not found'); return; }
  const parts = await Promise.all(ids.map(async id => {
    try {
      const r = await fetch(`${BASE}/calfeeds/${id}`);
      if (!r.ok) return '';
      const j = await r.json();
      const ics = j && j.fields && j.fields.ics && j.fields.ics.stringValue;
      return typeof ics === 'string' ? ics : '';
    } catch (e) { return ''; }
  }));
  const now = new Date(), stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const zones = new Set(), body = [];
  parts.filter(Boolean).join('\r\n').split(/\r?\n/).forEach(l => {
    if (!l || /^(BEGIN|END):VCALENDAR|^VERSION:|^PRODID:|^DTSTAMP:/.test(l)) return;
    const z = /^DT(?:START|END);TZID=([^:;]+):/.exec(l);
    if (z) { if (validZone(z[1])) zones.add(z[1]); else l = l.replace(/;TZID=[^:;]+:/, ':'); }
    body.push(l);
    if (l === 'BEGIN:VEVENT') body.push('DTSTAMP:' + stamp);
  });
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pathways LMS//Linked calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Pathways LMS', 'X-PUBLISHED-TTL:PT3H', 'REFRESH-INTERVAL;VALUE=DURATION:PT3H',
    ...[...zones].flatMap(vtimezone), ...body, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="pathways-lms.ics"');
  res.setHeader('Cache-Control', 'public, max-age=900, s-maxage=1800');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.status(200).send(out);
}
