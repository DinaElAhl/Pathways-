/* The work thermometer on Home: one look tells each person whether anything waits for them.
   Four steps, from cool to hot:
     0 green  · All clear      nothing waits
     1 lemon  · Coming up      something is due within a week, or new work to look at
     2 orange · Due soon       due today or tomorrow, or work waiting a few days
     3 red    · Act now        late, missing, or waiting too long
   Colour is never the only sign: each step has its own icon and words, the mercury rises step by step,
   the red step is striped, and screen readers hear the step as a meter value.
   Everything here works from data the app has already loaded, so it adds no database reads. */

export const COLORS = ['#277a4d', '#f5d547', '#f39a3d', '#c8323f'];
export const ICONS = ['✓', '🗓', '⏳', '⚠'];
const FILL = [18, 44, 70, 96];

// Whole days from a to b ('YYYY-MM-DD' strings). Positive when b is later.
export function days(a, b) {
  const x = Date.parse(String(a).slice(0, 10) + 'T00:00:00Z'), y = Date.parse(String(b).slice(0, 10) + 'T00:00:00Z');
  return Number.isFinite(x) && Number.isFinite(y) ? Math.round((y - x) / 864e5) : null;
}
export const levelOf = items => items.reduce((m, x) => Math.max(m, x.lvl), 0);

// A student's work (also used for each child in the parent view).
// assigns: work the student can see; subs: their own hand-ins.
export function studentWork(assigns, subs, asOf) {
  const out = [];
  for (const a of assigns) {
    const s = subs.find(x => x.assignmentId === a.id);
    if (s && s.status !== 'retake') continue;
    const d = a.due ? days(asOf, a.due) : null;
    let lvl = 0, kind = '';
    if (d !== null && d < 0) { lvl = 3; kind = 'late'; }
    else if (s && s.status === 'retake') { lvl = 2; kind = 'retake'; }
    else if (d !== null && d <= 1) { lvl = 2; kind = d === 0 ? 'today' : 'tomorrow'; }
    else if (d !== null && d <= 7) { lvl = 1; kind = 'week'; }
    if (lvl) out.push({ lvl, kind, a, d });
  }
  return out.sort((x, y) => y.lvl - x.lvl || String(x.a.due || '9').localeCompare(String(y.a.due || '9')));
}

// Work handed in and waiting for a teacher: 7+ days is red, 3-6 orange, newer lemon.
export const markLevel = age => age >= 7 ? 3 : age >= 3 ? 2 : 1;

// Free database use for the Pathways owner: 85% red, 70% orange, 50% lemon.
export const usageLevel = p => p >= 85 ? 3 : p >= 70 ? 2 : p >= 50 ? 1 : 0;

// Draw it. names: the four step names in the reader's language; items: [{ lvl, text, act }] where act is an onclick.
export function draw({ items, names, title, summary, more, esc }) {
  const lvl = levelOf(items), shown = items.slice(0, 6);
  const scale = [3, 2, 1, 0].map(i => `<span class="th-tick ${i === lvl ? 'on' : ''}" aria-hidden="true">${ICONS[i]} ${esc(names[i])}</span>`).join('');
  const rows = shown.map(x => `<div class="th-item th-l${x.lvl}"${x.act ? ` onclick="${x.act}"` : ''}><span class="th-dot" aria-hidden="true">${ICONS[x.lvl]}</span><span class="grow">${esc(x.text)}</span>${x.act ? '<span class="th-go" aria-hidden="true">›</span>' : ''}</div>`).join('');
  return `<section class="panel thermo th-l${lvl}" aria-label="${esc(title)}">
  <div class="th-wrap">
    <div class="th-meter" role="meter" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${lvl}" aria-valuetext="${esc(names[lvl])}" aria-label="${esc(title)}">
      <div class="th-tube"><div class="th-fill" style="height:${FILL[lvl]}%;background:${COLORS[lvl]}"></div></div>
      <div class="th-bulb" style="background:${COLORS[lvl]}"><span aria-hidden="true">${ICONS[lvl]}</span></div>
    </div>
    <div class="th-scale">${scale}</div>
    <div class="th-body">
      <div class="th-title">${esc(title)}</div>
      <div class="th-state"><span class="th-badge" style="background:${COLORS[lvl]}">${ICONS[lvl]} ${esc(names[lvl])}</span></div>
      <p class="th-sum">${esc(summary)}</p>
      ${rows ? `<div class="th-list">${rows}</div>` : ''}${items.length > shown.length ? `<p class="hint">+${items.length - shown.length} ${esc(more)}</p>` : ''}
    </div>
  </div></section>`;
}
