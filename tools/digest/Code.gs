/**
 * Pathways LMS weekly email (free): runs every Sunday from the Pathways owner's own Google account.
 * It reads the database as the project owner (Google's database API), finds people who switched on
 * "Send me the weekly email" in My account, and sends each one a short summary from Gmail.
 *
 * It also sends each school's weekly staff hours (weeklyHours below): each staff member their own, HR everyone's.
 *
 * Setup (once, in the owner's Google account): script.google.com → New project → paste this file, Hours.gs and
 * appsscript.json → Run setup() → allow the permissions it asks for. A free Gmail account can send about
 * 100 emails a day, so MAX_PER_RUN keeps each Sunday under that; a Google Workspace account allows more.
 */
var PROJECT = 'roots-parent-voice';
var MAX_PER_RUN = 90;
var APP = 'https://app.pathwayslearn.com';
var BASE = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';

function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('weekly').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(8).create();
  // Staff hours: every morning it checks which schools start their week today and sends last week's hours.
  ScriptApp.newTrigger('weeklyHours').timeBased().everyDays(1).atHour(7).create();
}

// ---------- reading the database ----------
function api_(path, body) {
  var opt = { method: body ? 'post' : 'get', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } };
  if (body) opt.payload = JSON.stringify(body);
  var r = UrlFetchApp.fetch(BASE + path, opt);
  if (r.getResponseCode() >= 300) throw new Error('Database ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText() || '[]');
}
function val_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val_);
  if ('mapValue' in v) { var o = {}; var f = v.mapValue.fields || {}; for (var k in f) o[k] = val_(f[k]); return o; }
  return null;
}
function doc_(d) { var o = { id: d.name.split('/').pop() }; var f = d.fields || {}; for (var k in f) o[k] = val_(f[k]); return o; }
function eq_(field, v) { var x = typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) }; return { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: x } }; }
function query_(parent, coll, filters, limit) {
  var where = filters.length === 1 ? filters[0] : { compositeFilter: { op: 'AND', filters: filters } };
  var q = { structuredQuery: { from: [{ collectionId: coll }], where: where, limit: limit || 500 } };
  return api_(parent + ':runQuery', q).filter(function (r) { return r.document; }).map(function (r) { return doc_(r.document); });
}

// ---------- what each person needs to know ----------
function ymd_(d) { return Utilities.formatDate(d, 'Africa/Cairo', 'yyyy-MM-dd'); }
function summaryFor_(schoolId, stu, cache) {
  var key = schoolId + '|' + stu.grade + '|' + stu['class'];
  if (!cache[key]) cache[key] = query_('/schools/' + schoolId, 'assignments', [eq_('grade', stu.grade), eq_('class', stu['class']), eq_('published', true)], 300);
  var as = cache[key], subs = query_('/schools/' + schoolId, 'submissions', [eq_('studentId', stu.id)], 500);
  var today = ymd_(new Date()), week = ymd_(new Date(Date.now() + 7 * 864e5)), weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  var released = function (a) { return !a.releaseOn || a.releaseOn <= today; };
  var subOf = function (a) { return subs.filter(function (s) { return s.assignmentId === a.id; })[0]; };
  var dueSoon = as.filter(function (a) { var s = subOf(a); return released(a) && a.due && a.due >= today && a.due <= week && (!s || s.status === 'retake'); });
  var missing = as.filter(function (a) { var s = subOf(a); return released(a) && a.due && a.due < today && a.due >= ymd_(new Date(Date.now() - 30 * 864e5)) && !s; });
  var marks = subs.filter(function (s) { return s.status === 'marked' && s.markedAt && s.markedAt >= weekAgo; }).map(function (s) { var a = as.filter(function (x) { return x.id === s.assignmentId; })[0]; return a ? { title: a.title, score: s.score, points: a.points } : null; }).filter(Boolean);
  return { name: stu.name, dueSoon: dueSoon, missing: missing, marks: marks };
}
function section_(s) {
  var lines = ['— ' + s.name + ' —'];
  if (s.dueSoon.length) lines.push('Due this week / مطلوب هذا الأسبوع:', s.dueSoon.map(function (a) { return '  • ' + a.title + ' (' + a.due + ')'; }).join('\n'));
  if (s.missing.length) lines.push('Not handed in / لم يُسلَّم:', s.missing.map(function (a) { return '  • ' + a.title + ' (' + a.due + ')'; }).join('\n'));
  if (s.marks.length) lines.push('New marks / درجات جديدة:', s.marks.map(function (m) { return '  • ' + m.title + ': ' + m.score + '/' + (m.points || 0); }).join('\n'));
  if (lines.length === 1) lines.push('All up to date. / كل شيء على ما يرام.');
  return lines.join('\n');
}

// ---------- the weekly run ----------
function weekly() {
  var people = query_('', 'users', [eq_('digest', true)], MAX_PER_RUN);
  var schools = {}, cache = {}, sent = 0;
  people.forEach(function (u) {
    if (sent >= MAX_PER_RUN || MailApp.getRemainingDailyQuota() < 5 || !u.email || /@students\.pathwayslearn\.com$/i.test(u.email) || u.approved !== true) return;
    if (!(u.schoolId in schools)) { try { schools[u.schoolId] = doc_(api_('/schools/' + u.schoolId)); } catch (e) { schools[u.schoolId] = null; } }
    var sc = schools[u.schoolId]; if (!sc || (sc.status && sc.status !== 'active')) return;
    var parts = [];
    try {
      if (u.role === 'student') parts.push(section_(summaryFor_(u.schoolId, u, cache)));
      else if (u.role === 'parent') (u.children || []).forEach(function (cid) { var k = doc_(api_('/users/' + cid)); if (k.schoolId === u.schoolId) parts.push(section_(summaryFor_(u.schoolId, k, cache))); });
      else if (u.role === 'teacher' || u.role === 'admin') {
        var courses = query_('/schools/' + u.schoolId, 'courses', [eq_('teacherId', u.id)], 50);
        var waiting = 0; courses.forEach(function (c) { waiting += query_('/schools/' + u.schoolId, 'submissions', [eq_('courseId', c.id), eq_('status', 'submitted')], 500).length; });
        parts.push(waiting ? waiting + ' hand-ins are waiting for your mark. / ' + waiting + ' تسليمات تنتظر التصحيح.' : 'Nothing is waiting for your mark. / لا توجد أعمال تنتظر التصحيح.');
      }
    } catch (e) { console.warn('skipped ' + u.id + ': ' + e); return; }
    if (!parts.length) return;
    var body = 'Pathways LMS · ' + sc.name + '\n\n' + parts.join('\n\n') + '\n\nOpen Pathways: ' + APP + '\n\nYou get this because you switched on the weekly email in My account. Switch it off there at any time.\nتصلك هذه الرسالة لأنك فعّلت الرسالة الأسبوعية في «حسابي»، ويمكنك إيقافها من هناك.';
    MailApp.sendEmail(u.email, 'Pathways LMS: your week · أسبوعك', body, { name: 'Pathways LMS' });
    sent++;
  });
  console.log('weekly emails sent: ' + sent);
  return sent;
}

// ---------- staff hours (the school's own work types and rates; Hours.gs counts exactly as the app does) ----------
function list_(parent, coll) {
  var out = [], token = '';
  do {
    var r = api_(parent + '/' + coll + '?pageSize=300' + (token ? '&pageToken=' + encodeURIComponent(token) : ''));
    (r.documents || []).forEach(function (d) { out.push(doc_(d)); }); token = r.nextPageToken || '';
  } while (token && out.length < 3000);
  return out;
}
function between_(parent, coll, field, from, to) {
  var s = function (v) { return { stringValue: v }; };
  var q = { structuredQuery: { from: [{ collectionId: coll }], where: { compositeFilter: { op: 'AND', filters: [
    { fieldFilter: { field: { fieldPath: field }, op: 'GREATER_THAN_OR_EQUAL', value: s(from) } },
    { fieldFilter: { field: { fieldPath: field }, op: 'LESS_THAN_OR_EQUAL', value: s(to) } }] } }, limit: 3000 } };
  return api_(parent + ':runQuery', q).filter(function (r) { return r.document; }).map(function (r) { return doc_(r.document); });
}
function cash_(n, cur) { return (Math.round((Number(n) || 0) * 100) / 100).toFixed(2) + ' ' + cur; }
function staffLines_(p, types) {
  return types.map(function (t) { var b = p.byType[t.id]; return b && (b.minutes || b.waitMin) ? '  • ' + t.name + ': ' + hoursText(b.minutes) + ' h' + (b.pay ? ' · ' + b.pay.toFixed(2) : '') + (b.waitMin ? ' (+' + hoursText(b.waitMin) + ' h waiting / بانتظار الاعتماد)' : '') : null; }).filter(Boolean).join('\n');
}
function weeklyHours() {
  var schools = query_('', 'schools', [eq_('hours.email', true)], 300), sent = 0, props = PropertiesService.getScriptProperties();
  schools.forEach(function (sc) {
    try {
      if (sc.status && sc.status !== 'active') return;
      var h = sc.hours || {}, tz = h.tz || 'Africa/Cairo', cur = h.currency || 'USD', ws = Number(h.weekStart) || 0;
      var todayKey = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
      if (weekdayOf(todayKey) !== ws) return;
      var wk = weekRange(todayKey, ws, -1), done = 'hours|' + sc.id + '|' + wk.from;
      if (props.getProperty(done)) return;
      var P = '/schools/' + sc.id, types = list_(P, 'workTypes').sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      if (!types.length) return;
      var pay = {}; list_(P, 'staffPay').forEach(function (x) { pay[x.id] = x; });
      var courses = list_(P, 'courses'), subs = {};
      courses.forEach(function (c) { var l = []; for (var id in (c.subs || {})) { var s = c.subs[id]; l.push({ id: id, name: s.name || '', fromDay: Utilities.formatDate(new Date(s.from), tz, 'yyyy-MM-dd'), lastDay: Utilities.formatDate(new Date(new Date(s.until).getTime() - 1), tz, 'yyyy-MM-dd') }); } if (l.length) subs[c.id] = l; });
      var auto = types.filter(function (t) { return t.auto; })[0];
      var counted = auto ? timetableHours({ timetable: list_(P, 'timetable'), courses: courses, subs: subs, from: wk.from, to: wk.to, nowDay: todayKey, nowTime: '00:00', typeId: auto.id }) : [];
      var entries = mergeEntries(counted, between_(P, 'hours', 'date', wk.from, wk.to)).filter(function (e) { return e.date >= wk.from && e.date <= wk.to; });
      var rates = function (id) { return { own: (pay[id] || {}).rates, school: (pay._school || {}).rates }; };
      var sum = summarize(entries, types, rates);
      var staff = query_('', 'users', [eq_('schoolId', sc.id), eq_('role', 'teacher')], 500).concat(query_('', 'users', [eq_('schoolId', sc.id), eq_('role', 'admin')], 50));
      var byId = {}; staff.forEach(function (u) { byId[u.id] = u; });
      var head = 'Pathways LMS · ' + sc.name + '\n' + wk.from + ' – ' + wk.to + '\n\n', foot = '\n\nOpen Pathways: ' + APP + '\nYour school approves and pays; Pathways only counts. / المدرسة تعتمد وتدفع، وPathways يحسب فقط.';
      sum.forEach(function (p) {
        var u = byId[p.staffId];
        if (!u || u.approved !== true || !u.email || /@students\.pathwayslearn\.com$/i.test(u.email) || MailApp.getRemainingDailyQuota() < 5) return;
        var body = head + 'Your hours last week / ساعاتك في الأسبوع الماضي:\n' + staffLines_(p, types) + '\n\nCounted / المحتسب: ' + hoursText(p.minutes) + ' h' + ((pay[p.staffId] || {}).eff ? '\nYour pay for these hours / أجرك عن هذه الساعات: ' + cash_(p.owed, cur) : '') + (p.waitMin ? '\nWaiting for approval / بانتظار الاعتماد: ' + hoursText(p.waitMin) + ' h' : '') + foot;
        MailApp.sendEmail(u.email, 'Pathways LMS: your hours last week · ساعاتك الأسبوعية', body, { name: 'Pathways LMS' }); sent++;
      });
      var hr = (h.hr || []).map(function (id) { return byId[id] && byId[id].approved === true ? byId[id].email : null; }).concat(h.hrEmails || []).filter(Boolean);
      if (!hr.length) hr = staff.filter(function (u) { return u.role === 'admin' && u.approved === true && u.email; }).map(function (u) { return u.email; }); // no HR chosen yet: the school admins
      var nm = function (p) { return (byId[p.staffId] || {}).name || p.name || 'Staff'; };
      var lines = sum.map(function (p) { return '  • ' + nm(p) + ': ' + hoursText(p.minutes) + ' h · ' + cash_(p.owed, cur) + (p.waitMin ? ' (+' + hoursText(p.waitMin) + ' h waiting)' : '') + (p.unpriced ? ' (rate missing)' : ''); });
      var tot = sum.reduce(function (x, p) { return { m: x.m + p.minutes, o: x.o + p.owed }; }, { m: 0, o: 0 });
      var csv = ['Staff member,Hours,Owed (' + cur + '),Waiting hours'].concat(sum.map(function (p) { return [csvCell(nm(p)), (p.minutes / 60).toFixed(2), p.owed.toFixed(2), (p.waitMin / 60).toFixed(2)].join(','); })).join('\r\n');
      var hrBody = head + 'All staff hours last week / ساعات كل العاملين في الأسبوع الماضي:\n' + (lines.join('\n') || '  —') + '\n\nTotal / الإجمالي: ' + hoursText(tot.m) + ' h · ' + cash_(tot.o, cur) + '\nThe file attached has the same table. / الملف المرفق فيه الجدول نفسه.' + foot;
      hr.slice(0, 13).forEach(function (to) {
        if (MailApp.getRemainingDailyQuota() < 5) return;
        MailApp.sendEmail(to, 'Pathways LMS: staff hours last week · ساعات العاملين الأسبوعية', hrBody, { name: 'Pathways LMS', attachments: [Utilities.newBlob('\ufeff' + csv, 'text/csv', 'staff-hours-' + wk.from + '.csv')] }); sent++;
      });
      props.setProperty(done, '1');
    } catch (e) { console.warn('hours skipped ' + sc.id + ': ' + e); }
  });
  console.log('weekly hours emails sent: ' + sent);
  return sent;
}
