import { EXERCISES, LIFT_LIMIT, WEEKS } from './plan.js';
import * as L from './logic.js';
import { FIGURES, figure, thumb, formNotes } from './figures.js';

const KEY = 'workup';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const today = () => L.iso(new Date());
const clock = () => new Date().toTimeString().slice(0, 5);
const nice = (d, o = { weekday: 'short', day: 'numeric', month: 'short' }) => L.parse(d).toLocaleDateString(undefined, o);
const mmss = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const SIZE = { full: 'Full', short: 'Short', min: 'Minimum' };
const FEEL = ['Rough', 'Meh', 'Okay', 'Good', 'Great'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

let state = load();
let view = 'today';
let note = '';
let pick = { n: 0, type: '', size: 'full' }; // what the Plan screen shows

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return s; } catch { /* start fresh */ }
  return L.freshState();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { alert('Could not save. Your phone storage may be full or blocked. Export a backup from Settings.'); }
}
const say = (m) => { note = m; };
const btn = (a, label, cls = '', data = '') => `<button type="button" class="${cls}" data-a="${a}" ${data}>${label}</button>`;
const chips = (a, items, cur) => `<div class="chips">${items.map(([v, l]) => `<button type="button" data-a="${a}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('')}</div>`;
const field = (name, label, attrs = 'type="number" inputmode="numeric"', val = '') => `<label>${label}<input name="${name}" ${attrs} value="${esc(val)}"></label>`;

// ---------- blood pressure ----------
function bpPending() { const r = state.bp.filter((b) => b.date === today()); const b = r[r.length - 1]; return b && b.retake ? b : null; }
// Has today's check been passed?
function cleared() { const g = L.bpToday(state, today()); return !bpPending() && (g ? g.level === 'ok' : state.noCuff === today()); }
const readings = `${field('s', 'Top', 'type="number" inputmode="numeric" min="60" max="260" required')}${field('d', 'Bottom', 'type="number" inputmode="numeric" min="30" max="160" required')}`;
function bpForm() {
  const p = bpPending();
  const period = L.bpPeriodNow(state, today());
  const urgent = p && L.bpUrgent(p.s, p.d) ? '<p class="alert"><b>Above 180/120.</b> If you also have chest pain, breathlessness or trouble speaking, call 911 now.</p>' : '';
  if (p) return `<form data-f="bp">${urgent}<p><b>${p.s}/${p.d}</b> is outside the training range. Sit quietly for 1 minute, then take it again. The second reading decides.</p><div class="two">${readings}</div><button class="big">Save second reading</button></form>`;
  if (period) return `<form data-f="bp2"><p><b>${period.name} readings.</b> Two readings, 1 minute apart, morning and evening. In the morning, take them before medicine, food and exercise.</p>
    <p class="lbl">First</p><div class="two">${readings}</div><p class="lbl">Second</p><div class="two">${readings.replace('"s"', '"s2"').replace('"d"', '"d2"')}</div><button class="big">Save both</button></form>`;
  return `<form data-f="bp"><p>Sit quietly for 5 minutes, then take one reading.</p><div class="two">${readings}</div><button class="big">Save reading</button></form>`;
}
function addBp(s, d, x = {}) { const h = new Date().getHours(); state.bp.push({ date: today(), time: clock(), pm: h >= 12, s, d, scheduled: !!L.bpPeriodNow(state, today()), ...x }); }
function decide(s, d, retaken) {
  const level = L.bpLevel(s, d, state.settings.limits);
  if (level !== 'ok' && !retaken) addBp(s, d, { retake: true }); else addBp(s, d, { level });
}
function gateMessage(b) {
  const again = L.bpRepeat(state, today(), b.level);
  if (b.level === 'stop') return `<div class="card alert"><h2>No exercise today</h2><p><b>${b.s}/${b.d}</b>. ${L.bpUrgent(b.s, b.d) ? 'Contact your doctor right away. If you have chest pain, breathlessness or trouble speaking, call 911.' : 'Contact your doctor today.'}</p></div>`;
  if (b.level === 'easy') return `<div class="card warn"><h2>Easy day only</h2><p><b>${b.s}/${b.d}</b>. No lifting, wall-sits or brisk rowing. An easy walk or gentle stretching is fine.</p>${again ? '<p><b>This has happened on 2 days in a week. Contact your doctor.</b></p>' : ''}</div>`;
  return `<div class="card warn"><h2>Skip today</h2><p>${b.unwell ? 'You said you feel lightheaded or unwell.' : `<b>${b.s}/${b.d}</b> is on the low side.`} Rest today.</p>${again ? '<p><b>This has happened twice in a week. Contact your doctor.</b></p>' : ''}</div>`;
}

// ---------- today ----------
function viewToday() {
  const t = today(); const S = state.settings; const st = L.weekStatus(state, t); const { wk } = st;
  const total = state.sessions.filter((s) => 'ABC'.includes(s.type)).length;
  let h = `<header><p class="lbl">${nice(t, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${wk.n < 1 ? `Starts ${nice(S.start)}` : `Week ${wk.n}${wk.light ? ', light' : ''}`}</h1>
    ${wk.n < 1 ? '' : `<p class="dots" aria-label="${st.count} of 3 done">${[0, 1, 2].map((i) => `<i class="${i < st.count ? 'on' : ''}"></i>`).join('')}<span>${Math.min(3, st.count)} of 3 done this week</span></p>`}</header>`;
  if (state.draft) {
    const d = state.draft; const name = d.type === 'bonus' ? 'Easy row' : `Core ${d.type}`; const g = L.bpToday(state, t);
    if (cleared()) return h + `<div class="card"><h2>${name} in progress</h2>${d.date === t ? '' : `<p>Started ${nice(d.date)}.</p>`}${btn('resume', 'Resume', 'big')}${btn('wrap', 'Finish and save what I did', 'quiet')}</div>`;
    return h + (g && g.level !== 'ok' ? gateMessage(g) : `<div class="card"><h2>Blood pressure first</h2><p>Check before you carry on with ${name}.</p>${bpCheck()}</div>`)
      + `<div class="card"><h2>${name} is paused</h2>${btn('wrap', 'Finish and save what I did')}</div>`;
  }

  const back = L.returnStatus(state, t);
  if (back && back.kind === 'long') return h + `<div class="card"><h2>Welcome back</h2><p>It has been ${back.gap} days. This week will be a light one. Next week repeats the last week you trained, and the end date moves to match.</p>${btn('ease', 'Ease back in', 'big')}</div>`;
  if (back) h += '<div class="card"><h2>Welcome back</h2><p>Picking it up again is the part that counts. A Short session is a good way in.</p></div>';
  if (L.needsBackoff(state) && !wk.light) h += `<div class="card"><h2>Take a light week?</h2><p>Two or more lifts have dropped for two sessions running. Seven easier days usually sorts it out.</p>${btn('lightweek', 'Start a light week')}</div>`;

  const gate = L.bpToday(state, t);
  if (gate && gate.level !== 'ok') return h + gateMessage(gate) + ptCard() + (gate.level === 'easy' ? walkCard() : '');
  const period = L.bpPeriodNow(state, t);
  if (bpPending() || (!gate && state.noCuff !== t)) {
    return h + `<div class="card"><h2>Blood pressure first</h2>${bpCheck()}</div>` + (st.next ? previewCard(st.next, wk) : '') + (bpPending() ? '' : walkCard());
  }
  if (gate) h += `<p class="ok">Blood pressure ${gate.s}/${gate.d}. Good to go.</p>`;
  if (period && new Date().getHours() >= 12 && !state.bp.some((b) => b.date === t && b.pm)) h += `<details class="card"><summary>Evening blood pressure</summary>${bpForm()}</details>`;

  if (st.next) {
    const rest = L.needsRest(state, t); const type = st.next;
    const mins = (z) => L.estimate(L.buildSteps(state, type, z, wk));
    const size = (z, cls, text) => btn('start', `<b>${SIZE[z]}</b><span>${mins(z)} min${text}</span>`, cls, `data-type="${type}" data-size="${z}"`);
    h += `<div class="card"><h2>${wk.n < 1 ? 'Try out ' : ''}Core ${type}</h2>
      ${wk.n < 1 ? '<p>A practice run. It will not be saved.</p>' : ''}
      ${rest && wk.n > 0 ? `<p>You trained yesterday or today, so this is a rest day. A walk is ideal. If the week is running out, Minimum is fine.</p>${size('min', 'size', '')}<details><summary>Do a longer one anyway</summary>${size('full', 'size', '')}${size('short', 'size', '')}</details>`
        : `${size('full', 'size main', '')}${size('short', 'size', '')}${size('min', 'size', ', still counts')}`}</div>${previewCard(type, wk)}`;
  } else h += `<div class="card"><h2>That is your week done</h2><p>Three sessions in. Anything else is extra.</p></div>`;
  h += ptCard() + walkCard();
  if (wk.n > 0) h += `<div class="card"><h2>Extra easy row</h2><p>Optional. It never counts as missed.</p>${btn('start', `Start, ${L.estimate(L.buildSteps(state, 'bonus', 'full', wk))} min`, '', 'data-type="bonus" data-size="full"')}</div>`;
  return h + `<p class="muted">${total} core session${total === 1 ? '' : 's'} so far.</p>`;
}
const bpCheck = () => `${bpForm()}<div class="row">${btn('unwell', 'I feel lightheaded or unwell', 'quiet')}${bpPending() ? '' : btn('nocuff', 'No cuff today, I feel well', 'quiet')}</div>`;
function previewCard(type, wk) {
  const lifts = L.outline(L.buildSteps(state, type, 'full', wk)).filter((x) => x.k === 'lifts');
  return `<div class="card"><h2>Exercises in Core ${type}</h2>${lifts.map((g) => g.items.map(exRow).join('')).join('')}${btn('plan', 'See the whole plan', '', `data-type="${type}"`)}</div>`;
}
function walkCard() {
  const st = L.weekStatus(state, today());
  return `<div class="card"><h2>Walks</h2><p>${st.walkMin} of ${st.wk.walks * 15} min this week</p><div class="row">${btn('walk', '+15 min walk')}${btn('go', 'Other', '', 'data-v="week"')}</div></div>`;
}
function ptCard() {
  const items = state.settings.pt.map((p, i) => ({ p, i })).filter((x) => x.p.slot === 'separate');
  if (!items.length) return '';
  return `<div class="card"><h2>PT exercises</h2>${items.map(({ p, i }) => { const d = state.ptLog.some((x) => x.date === today() && x.name === p.name); return `<p>${btn('ptdone', `${d ? 'Done: ' : ''}${esc(p.name)}<span>${esc(p.dose)}</span>`, `size${d ? ' main' : ''}`, `data-v="${i}" aria-pressed="${d}"`)}</p>`; }).join('')}</div>`;
}

// ---------- plan ----------
// "2 sets of 10 reps, pair of 20s". Sets with different targets are listed separately.
function dose(id, sets) {
  const e = EXERCISES[id]; const runs = [];
  sets.forEach((s) => { const r = runs[runs.length - 1]; if (r && r.w === s.w && r.reps === s.reps) r.n++; else runs.push({ n: 1, w: s.w, reps: s.reps }); });
  return runs.map((r) => `${r.n} set${r.n > 1 ? 's' : ''} of ${r.reps} ${e.hold ? 'seconds' : e.weekly || id === 'onearm' ? 'reps each side' : 'reps'}${e.weekly ? '' : `, ${load1(id, r.w).toLowerCase()}`}`).join(', then ');
}
const row1 = (fig, title, sub, body) => `<details class="ex"><summary>${thumb(fig)}<span><b>${title}</b><small>${sub}</small></span></summary>${body}</details>`;
function exRow({ id, sets }) {
  const e = EXERCISES[id]; const t = state.targets[L.keyOf(id)];
  return row1(id, e.name, dose(id, sets), `${figure(id)}<p>${e.cue}</p>${e.tempo ? `<p class="muted">Seconds: ${e.tempo}. ${t ? L.modNote(id, t.mods) : ''}</p>` : ''}${formNotes(id)}${e.swap ? `<p class="muted">Swap: ${EXERCISES[e.swap].name.toLowerCase()}.</p>` : ''}`);
}
function timerRow(s) {
  const parts = []; const figs = [];
  for (const g of s.segs) {
    const p = parts.find((x) => x.label === g.label && x.sec === g.sec); if (p) p.n++; else parts.push({ ...g, n: 1 });
    const k = figFor(s, g); if (k && !figs.includes(k)) figs.push(k);
  }
  return row1(figs[0], s.title, `${Math.round(L.stepSeconds(s) / 60)} min`, `<ul class="list">${parts.map((p) => `<li><span>${p.label}<small> ${p.hint}</small></span><span>${p.n > 1 ? `${p.n} x ` : ''}${mmss(p.sec)}</span></li>`).join('')}</ul>${figs.map((k) => figure(k) + formNotes(k)).join('')}`);
}
function viewPlan() {
  const t = today(); const S = state.settings; const now = L.weekInfo(state, t).n; const max = Math.max(12, now);
  const n = Math.min(max, pick.n || Math.max(1, now)); const type = pick.type || L.weekStatus(state, t).next || 'A';
  const wk = L.planWeek(state, n, t); const steps = L.buildSteps(state, type, pick.size, wk);
  const off = [S.wallsit ? '' : 'wall-sits', S.brisk ? '' : 'brisk rowing'].filter(Boolean).join(' and ');
  const step = (by, label, sign) => `<button type="button" data-a="planweek" data-v="${n + by}" aria-label="${label}" ${n + by < 1 || n + by > max ? 'disabled' : ''}>${sign}</button>`;
  const sets = (w, x) => L.setOrder(x, 'full', w).length;
  return `<div class="weekpick">${step(-1, 'Previous week', '&lsaquo;')}<div><h1>Week ${n}${wk.light ? ', light' : ''}</h1><span class="muted">${nice(wk.start, { day: 'numeric', month: 'short' })} to ${nice(wk.end, { day: 'numeric', month: 'short' })}${n === now ? ', this week' : ''}</span></div>${step(1, 'Next week', '&rsaquo;')}</div>
    ${chips('plantype', ['A', 'B', 'C'].map((x) => [x, `Core ${x}`]), type)}${chips('plansize', Object.entries(SIZE), pick.size)}
    <div class="card"><h2>${DAYS[S.days[type]]}: Core ${type}</h2><p>About ${L.estimate(steps)} min. Tap anything to see how to do it.</p>
      ${L.outline(steps).map((g) => (g.k === 'lifts' ? `${g.items.length > 1 ? '<p class="lbl">Take turns: one set of each, then repeat</p>' : ''}${g.items.map(exRow).join('')}` : g.k === 'pt' ? row1('', esc(g.name), esc(g.dose), `<p>${esc(g.notes) || 'From your PT.'}</p>`) : timerRow(g))).join('')}</div>
    <p class="muted">Rest 60 seconds between sets. Stop each set with about ${wk.reserve} good reps left. Weights and reps are your current targets and go up as you log Full sessions.</p>
    ${off ? `<div class="card"><h2>Not in your plan yet</h2><p>${off.charAt(0).toUpperCase()}${off.slice(1)} stay off until your doctor says yes.</p>${btn('go', 'Turn on in Settings', '', 'data-v="settings"')}</div>` : ''}
    <div class="card"><h2>All 12 weeks</h2><table><tr><th>Week</th><th>Sets A/B/C</th><th>Row</th><th>Walks</th></tr>${WEEKS.map((w, i) => { const q = { ...w, light: w.level === 0 }; return `<tr class="${i + 1 === n ? 'now' : ''}"><td>${i + 1}${q.light ? ', light' : ''}</td><td>${['A', 'B', 'C'].map((x) => sets(q, x)).join('/')}</td><td>${2 * w.ab + w.cSegs.reduce((a, s) => a + s[0], 0)} min</td><td>${w.walks} x 15 min</td></tr>`; }).join('')}</table></div>`;
}

// ---------- session ----------
let lock = null;
async function wake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen'); } catch { /* not supported */ } }
let audio = null;
function initAudio() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* silent */ } }
function beep(n = 1) {
  if (navigator.vibrate) navigator.vibrate(Array(n).fill([180, 100]).flat());
  if (!audio) return;
  for (let i = 0; i < n; i++) { const o = audio.createOscillator(); const g = audio.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g).connect(audio.destination); const at = audio.currentTime + i * 0.25; o.start(at); o.stop(at + 0.15); }
}
function start(type, size) {
  const t = today(); const wk = L.weekInfo(state, t);
  const steps = L.buildSteps(state, type, size, wk); const planned = {};
  steps.forEach((s) => { if (s.k === 'set') planned[s.id] = s.of; });
  state.draft = { type, size, date: t, wk, steps, planned, i: 0, touched: Date.now(), active: 0, sets: [], rir: {}, pain: {}, row: { min: 0, level: state.lastLevel || 2 }, wall: {}, back: !!L.returnStatus(state, t), practice: wk.n < 1 };
  enter(0); view = 'session'; wake(); initAudio();
}
function enter(i) {
  const d = state.draft; d.i = i; const s = d.steps[i];
  d.timer = { el: 0, at: null, done: {} }; d.cur = s && s.k === 'set' ? { w: s.w, reps: s.reps } : null;
  if (s && s.k === 'set' && !d.liftStart) d.liftStart = Date.now();
  cueSeg = 0;
}
const elapsed = (tm) => tm.el + (tm.at ? Date.now() - tm.at : 0);
function segAt(s, ms) {
  let t = ms / 1000;
  for (let i = 0; i < s.segs.length; i++) { if (t < s.segs[i].sec) return { i, left: Math.ceil(s.segs[i].sec - t) }; t -= s.segs[i].sec; }
  return { i: s.segs.length, left: 0 };
}
const load1 = (id, w) => (EXERCISES[id].body || EXERCISES[id].weekly ? 'Bodyweight' : EXERCISES[id].two ? `Pair of ${w}s` : id === 'legpress' ? `${w} lb total` : `One ${w} lb`);

// Which diagram goes with a timed part, by its label.
const FIG = [[/^Hold|^Get in/, 'wallsit'], [/hip flexor/i, 'hipflexor'], [/hamstring/i, 'hamstring'], [/calf/i, 'calf'], [/upper-back/i, 'turns'], [/doorway/i, 'chest']];
const figFor = (s, g) => (!g ? '' : s.row && g.kind !== 'rest' && state.settings.clear.rowing ? 'erg' : (FIG.find(([r]) => r.test(g.label)) || [])[1] || '');
function upNext(d) {
  const s = d.steps[d.i + 1];
  return `Next: ${!s ? 'finish' : s.k === 'set' ? `${EXERCISES[s.id].name.toLowerCase()}, set ${s.n} of ${s.of}` : s.k === 'pt' ? esc(s.name) : s.title.toLowerCase()}`;
}
function viewGuide() {
  const names = Object.keys(FIGURES).map((k) => [k, FIGURES[k].name || EXERCISES[k].name]);
  return `<header>${btn('go', 'Back to settings', 'quiet back', 'data-v="settings"')}<h1>How to do each one</h1><p>Your PT's advice comes first.</p></header>${names.map(([k, n]) => `<div class="card"><h2>${n}</h2>${figure(k)}${formNotes(k)}</div>`).join('')}`;
}

function viewSession() {
  const d = state.draft; const s = d.steps[d.i];
  const top = `<div class="top">${btn('leave', 'Pause', 'quiet')}<span>${d.type === 'bonus' ? 'Easy row' : `Core ${d.type}, ${SIZE[d.size]}`}</span>${s ? btn('finishnow', 'Finish', 'quiet') : ''}</div><progress max="${d.steps.length}" value="${d.i}"></progress>`;
  if (!s) return top + viewFinish();
  if (s.k === 'pt') return `${top}<main class="step"><p class="lbl">PT exercise</p><h1>${esc(s.name)}</h1><p class="huge">${esc(s.dose)}</p><p>${esc(s.notes)}</p></main><div class="dock">${btn('next', 'Done', 'big')}${btn('prev', 'Back', 'quiet')}</div>`;
  if (s.k === 'timer') {
    const extra = s.row ? `<details class="card" ${d.showRow ? 'open' : ''}><summary>Log this ${state.settings.clear.rowing ? 'row' : 'walk'}</summary>
      ${state.settings.clear.rowing ? `${stepper('level', 'Resistance level', d.row.level)}
      ${btn('count', 'Count strokes for 30 seconds')}<p id="count" class="muted"></p>${stepper('strokes', 'Strokes in 30 seconds', d.row.strokes || 10)}` : ''}
      <p class="lbl">Effort, 0 to 10</p>${chips('roweffort', [2, 3, 4, 5, 6, 7, 8].map((x) => [x, x]), d.row.effort)}
      ${s.check ? `<label>Distance on this machine, for your own comparison<input id="dist" type="number" inputmode="decimal" value="${esc(d.row.dist || '')}"></label>` : ''}</details>` : '';
    const wall = s.wall ? `<details class="card"><summary>Log wall-sit</summary><p class="lbl">Effort, 0 to 10</p>${chips('walleffort', [3, 4, 5, 6, 7, 8].map((x) => [x, x]), d.wall.effort)}<p class="muted">Aim for ${d.wk.n <= 4 ? '4-5' : '5-6'}. Below that all week? Slide 2 cm lower, never past 120 degrees. Above it? Slide 2 cm higher.</p></details>` : '';
    return `${top}<main class="step"><p class="lbl">${s.title}</p><h1 id="seg"></h1><p class="huge" id="left"></p><p id="hint"></p><div id="fig"></div><p class="muted" id="nextseg"></p>${extra}${wall}</main>
      <div class="dock">${btn('toggle', d.timer.at ? 'Pause timer' : 'Start', 'big', 'id="tog"')}<div class="row">${btn('prev', 'Back', 'quiet')}${btn('skipseg', 'Skip part', 'quiet')}${btn('next', 'Next', '', 'id="nx"')}</div></div>`;
  }
  const e = EXERCISES[s.id]; const c = d.cur; const tgt = state.targets[L.keyOf(s.id)];
  const last = s.n === s.of;
  return `${top}<div id="rest" class="rest" hidden></div><main class="step"><p class="lbl">Set ${s.n} of ${s.of}<span id="lift"></span></p><h1>${e.name}</h1>
    ${s.test ? '<p class="tag">Heavier test: aim for 6 smooth reps</p>' : ''}
    ${figure(s.id)}<p class="muted">${e.tempo ? `Seconds: ${e.tempo}. ` : ''}Breathe out on the hard part.${tgt && !d.wk.light ? ` ${L.modNote(s.id, tgt.mods)}` : ''}</p>
    ${e.weekly || e.body ? '' : stepper('w', load1(s.id, c.w), c.w, 'lb')}
    ${stepper('reps', e.hold ? 'Seconds' : `Reps${e.weekly ? ' each side' : ''}, target ${s.reps}`, c.reps)}
    ${e.hold ? btn('hold', 'Start hold timer') : ''}
    ${last && !e.weekly ? `<p class="lbl">Reps you had left on your hardest set (aim for ${d.wk.reserve})</p>${chips('rir', [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, '6+']], d.rir[s.id] ?? d.wk.reserve)}` : ''}
    <p class="muted">${upNext(d)}</p>
    <details class="card"><summary>Form tips</summary><p>${e.cue}</p>${formNotes(s.id)}</details>
    <details class="card"><summary>Swap, skip or it hurts</summary>
      ${e.swap ? btn('swap', `Swap for ${EXERCISES[e.swap].name.toLowerCase()} today`) : ''}${btn('skipex', 'Skip it today')}
      ${btn('hurts', 'It hurts: stop this one')}${btn('off', 'Turn it off until I turn it back on')}</details></main>
    <div class="dock">${btn('doneset', 'Set done', 'big')}<div class="row">${btn('prev', 'Back', 'quiet')}${btn('skipset', 'Skip set', 'quiet')}${btn('endlift', 'End lifting', 'quiet')}</div></div>`;
}
const stepper = (k, label, v, unit = '') => `<div class="stepper"><button type="button" data-a="dec" data-k="${k}" aria-label="Less">&minus;</button><div><b>${v}</b>${unit ? ` ${unit}` : ''}<span>${label}</span></div><button type="button" data-a="inc" data-k="${k}" aria-label="More">+</button></div>`;
function viewFinish() {
  const d = state.draft;
  return `<main class="step"><h1>Nice work</h1>${d.practice ? '<p>Practice run finished. Nothing will be saved.</p>' : ''}
    <p class="lbl">How hard was it overall? 0 to 10</p>${chips('effort', [2, 3, 4, 5, 6, 7, 8, 9].map((x) => [x, x]), d.effort)}
    <p class="lbl">How did it feel?</p>${chips('feel', FEEL.map((f, i) => [i + 1, f]), d.feel)}</main>
    <div class="dock">${btn('savesession', d.practice ? 'Close' : 'Save session', 'big')}<div class="row">${btn('prev', 'Back', 'quiet')}${btn('discard', 'Discard', 'quiet')}</div></div>`;
}
// Logs only the time really spent rowing or holding. Going back to a part never lowers it.
function credit() {
  const d = state.draft; const s = d.steps[d.i];
  if (!s || s.k !== 'timer') return;
  const times = L.segTimes(s.segs, elapsed(d.timer), d.timer.done);
  if (s.wall) { const w = L.wallDone(s.segs, times); d.wall.sec = Math.max(d.wall.sec || 0, w.sec); d.wall.holds = Math.max(d.wall.holds || 0, w.holds); }
  if (!s.row) return;
  const r = L.rowDone(s.segs, times); const was = (d.row.parts || {})[s.title] || { min: 0, brisk: 0 };
  d.row.parts = { ...d.row.parts, [s.title]: { min: Math.max(was.min, r.min), brisk: Math.max(was.brisk, r.brisk) } };
  const all = Object.values(d.row.parts);
  d.row.min = all.reduce((a, b) => a + b.min, 0); d.row.brisk = all.reduce((a, b) => a + b.brisk, 0);
}
// Active minutes: time spent on the session screen, not time paused.
function touch() {
  const d = state.draft; if (!d || view !== 'session') return;
  const now = Date.now(); d.active = (d.active || 0) + Math.min(now - (d.touched || now), 45 * 6e4); d.touched = now;
}
function swapTo(from, to) {
  const d = state.draft; const rest = d.steps.slice(d.i).filter((s) => s.k === 'set' && s.id === from);
  const order = rest.map((s) => ({ from: s.from, id: to }));
  const made = to ? L.setSteps(state, order, d.wk, d.size) : [];
  let k = 0;
  d.steps = d.steps.flatMap((s, i) => (i < d.i || s.k !== 'set' || s.id !== from ? [s] : to ? [{ ...made[k++], rest: s.rest }] : []));
  if (to) d.planned[to] = (d.planned[to] || 0) + rest.length;
  enter(d.i);
}
function finish() {
  const d = state.draft;
  if (!d.practice) {
    // Ended before the main row? Credit what was actually done.
    let size = d.size;
    const rowAt = d.steps.findIndex((s) => s.k === 'timer' && s.row);
    if (d.early !== undefined && d.type !== 'bonus' && size === 'full' && d.early < rowAt) size = d.sets.length >= 6 ? 'short' : 'min';
    const keys = new Set(); const undo = {};
    for (const id of new Set(d.sets.map((s) => s.id))) {
      const k = L.keyOf(id); if (keys.has(k)) continue; keys.add(k);
      if (EXERCISES[id].weekly) continue;
      const t0 = state.targets[k] || L.freshTarget(id);
      undo[k] = state.targets[k] || null;
      state.targets[k] = L.progress(t0, id, d.sets.filter((s) => s.id === id), d.rir[id] ?? d.wk.reserve, d.planned[id], { wk: d.wk, size, pain: d.pain[id], owned: state.settings.owned });
    }
    const { parts, ...row } = d.row; const bonusUp = d.type === 'bonus' && !d.wk.light && d.early === undefined && state.bonusStep < 6;
    state.lastLevel = row.level;
    state.sessions.push({ date: d.date, week: d.wk.n, type: d.type, size, undo, bonusUp, min: Math.round((d.active || 0) / 6e4), effort: d.effort, feel: d.feel, back: d.back,
      sets: d.sets, rir: d.rir, pain: Object.keys(d.pain), row: { ...row, walk: !state.settings.clear.rowing }, wall: d.wall.sec ? d.wall : null });
    if (bonusUp) state.bonusStep++;
    const n = state.sessions.filter((s) => 'ABC'.includes(s.type)).length;
    say(d.back ? 'Saved. Good to have you back.' : d.type !== 'bonus' && n % 10 === 0 ? `Saved. That is ${n} sessions.` : 'Saved.');
  }
  state.draft = null; view = 'today';
  if (lock) { lock.release().catch(() => {}); lock = null; }
}

let cueSeg = 0; let count = null; let hold = null;
function tick() {
  if (view !== 'session' || !state.draft) return;
  const d = state.draft; const s = d.steps[d.i];
  if (s && s.k === 'timer') {
    const { i, left } = segAt(s, elapsed(d.timer)); const g = s.segs[i];
    if (d.timer.at && i > cueSeg) { beep(g ? 1 : 3); cueSeg = i; } else if (!d.timer.at) cueSeg = i;
    $('#seg').textContent = g ? g.label : 'Finished'; $('#left').textContent = g ? mmss(left) : 'Tap Next'; $('#hint').textContent = g ? g.hint : '';
    const fg = figFor(s, g); if ($('#fig').dataset.f !== fg) { $('#fig').dataset.f = fg; $('#fig').innerHTML = figure(fg); }
    const nx = s.segs[i + 1]; $('#nextseg').textContent = nx ? `Then: ${nx.label}, ${mmss(nx.sec)}` : '';
    $('.step').dataset.kind = g ? g.kind : '';
    $('#nx').className = g ? '' : 'main'; $('#tog').hidden = !g;
    if (count && $('#count')) {
      const c = Math.ceil(30 - (Date.now() - count) / 1000);
      if (c <= 0) { count = null; beep(2); $('#count').textContent = 'Stop counting. Enter your strokes below. Double it for strokes a minute.'; } else $('#count').textContent = `Counting: ${c} seconds left`;
    }
  }
  if (s && s.k === 'set') {
    const r = $('#rest'); const left = Math.ceil(((d.restEnd || 0) - Date.now()) / 1000);
    if (left > 0) { r.hidden = false; r.textContent = `Rest ${mmss(left)}`; } else { if (!r.hidden) beep(1); r.hidden = true; }
    const lim = LIFT_LIMIT[d.type]; const m = Math.floor((Date.now() - d.liftStart) / 6e4);
    $('#lift').textContent = d.size !== 'full' ? '' : m >= lim ? `, lifting time is up: tap End lifting` : `, ${m} of ${lim} min lifting`;
    if (hold) { const h = Math.floor((Date.now() - hold) / 1000); const b = $('[data-a=hold]'); if (b) b.textContent = `${h} seconds, tap to stop`; if (h === d.cur.reps && !hold.done) { beep(2); hold = null; if (b) b.textContent = `Held ${h} seconds`; } }
  }
}

// ---------- week ----------
function viewWeek() {
  const t = today(); const st = L.weekStatus(state, t); const { wk } = st; const S = state.settings;
  const done = L.coreInWeek(state, wk.start);
  const rowMin = state.sessions.filter((s) => s.date >= wk.start && s.date <= wk.end).reduce((a, s) => a + ((s.row && s.row.min) || 0), 0);
  const plan = 2 * wk.ab + wk.cSegs.reduce((a, s) => a + s[0], 0) + wk.walks * 15;
  const list = ['A', 'B', 'C'].map((x) => { const s = done.find((q) => q.type === x); return `<li><b>Core ${x}</b><span>${s ? `${SIZE[s.size]}, ${nice(s.date)}` : st.types.has(x) ? 'Ride' : `Planned ${DAYS[S.days[x]]}`}</span>${btn('plan', 'View', 'quiet', `data-type="${x}"`)}</li>`; }).join('');
  const missing = ['A', 'B', 'C'].filter((x) => !st.types.has(x));
  const acts = state.activities.map((a, i) => ({ ...a, i })).filter((a) => a.date >= wk.start && a.date <= wk.end);
  const w = state.body; const wkBody = w.some((b) => b.weight && b.date >= wk.start); const needWaist = [1, 4, 8, 12].includes(wk.n) && !w.some((b) => b.waist && b.date >= wk.start);
  const needHabit = wk.n > 0 && wk.n % 4 === 0 && !w.some((b) => b.habit && b.date >= wk.start);
  return `<header><p class="lbl">${nice(wk.start)} to ${nice(wk.end)}</p><h1>${wk.n < 1 ? 'Before week 1' : `${Math.min(3, st.count)} of 3 done`}</h1></header>
    <div class="card"><ul class="list">${list}${st.bonus ? '<li><b>Extra row</b><span>Done</span></li>' : ''}</ul></div>
    <div class="card"><h2>Rowing and walking</h2><p>${rowMin + st.walkMin} of ${plan} min this week</p>
      <form data-f="act"><div class="two"><label>What<select name="kind"><option value="walk">Walk</option><option value="ride">Bike ride</option></select></label>${field('min', 'Minutes', 'type="number" inputmode="numeric" min="1" max="600" required', 15)}</div>
      ${field('date', 'Date', `type="date" max="${t}" required`, t)}<button>Add</button></form>
      ${acts.length ? `<ul class="list">${acts.map((a) => `<li><span>${nice(a.date)}: ${a.kind}, ${a.min} min</span>${btn('delact', 'Remove', 'quiet', `data-v="${a.i}"`)}</li>`).join('')}</ul>` : ''}</div>
    ${wk.n > 0 && missing.length ? `<details class="card"><summary>I did a session but did not log it</summary><form data-f="did"><div class="two"><label>Session<select name="type">${missing.map((x) => `<option>${x}</option>`).join('')}</select></label><label>Size<select name="size"><option value="full">Full</option><option value="short">Short</option><option value="min">Minimum</option></select></label></div>${field('date', 'Date', `type="date" min="${wk.start}" max="${t}" required`, t)}<button>I did it</button></form></details>` : ''}
    <details class="card" ${wkBody && !needWaist && !needHabit ? '' : 'open'}><summary>Weekly check-in</summary><form data-f="body">${field('date', 'Date', `type="date" max="${t}" required`, t)}${field('weight', 'Weight, lb', 'type="number" inputmode="decimal" step="0.1" min="60" max="700"')}
      ${needWaist ? field('waist', 'Waist, inches', 'type="number" inputmode="decimal" step="0.1" min="15" max="100"') : ''}
      ${needHabit ? '<label>"I do this without having to talk myself into it"<select name="habit"><option value="">Choose</option><option value="1">1, not at all</option><option>2</option><option>3</option><option>4</option><option value="5">5, completely</option></select></label>' : ''}<button>Save</button></form></details>
    <details class="card"><summary>Plan my week</summary><form data-f="plan">${['A', 'B', 'C'].map((x) => `<label>Core ${x}<select name="${x}">${DAYS.map((n, i) => `<option value="${i}" ${S.days[x] === i ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}
      ${field('time', 'Time', 'type="time" required', S.time)}${field('where', 'Where', 'type="text"', S.where)}${field('backup', 'If the morning goes wrong, I will', 'type="text" placeholder="do Short after work"', S.backup)}<button>Save plan</button></form>
      ${S.backup ? `<p>Backup: ${esc(S.backup)}</p>` : ''}<p>${btn('ics', 'Add reminders to my calendar')}</p></details>`;
}

// ---------- progress ----------
let charts = [];
function chart(title, pts, series, unit) {
  if (!pts.length) return '';
  const id = charts.push({ pts, series, unit }) - 1;
  const last = pts[pts.length - 1];
  const now = series.map((s) => last[s.k]).join('/');
  const W = 320; const H = 120; const P = { l: 34, r: 10, t: 10, b: 20 };
  const vals = pts.flatMap((p) => series.map((s) => p[s.k])); let lo = Math.min(...vals); let hi = Math.max(...vals);
  const pad = Math.max(1, (hi - lo) * 0.15); lo = Math.floor(lo - pad); hi = Math.ceil(hi + pad);
  const t0 = L.parse(pts[0].date).getTime(); const span = L.parse(last.date).getTime() - t0;
  const x = (p, i) => P.l + (W - P.l - P.r) * (span ? (L.parse(p.date) - t0) / span : pts.length > 1 ? i / (pts.length - 1) : 0.5);
  const y = (v) => P.t + (H - P.t - P.b) * (1 - (v - lo) / (hi - lo));
  charts[id].xs = pts.map(x);
  const grid = [lo, Math.round((lo + hi) / 2), hi].map((v) => `<line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${P.l - 5}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  const lines = series.map((s, j) => `<path class="s${j + 1}" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(p, i).toFixed(1)} ${y(p[s.k]).toFixed(1)}`).join('')}"/><circle class="d${j + 1}" r="4" cx="${x(last, pts.length - 1)}" cy="${y(last[s.k])}"/>`).join('');
  const legend = series.length > 1 ? `<p class="legend">${series.map((s, j) => `<span><i class="k${j + 1}"></i>${s.name}</span>`).join('')}</p>` : '';
  return `<div class="card"><h2>${title}</h2><p><b>${now}</b> ${unit}, ${nice(last.date)}</p>${legend}<svg viewBox="0 0 ${W} ${H}" data-chart="${id}" role="img" aria-label="${esc(title)} trend">${grid}${lines}<line class="cross" y1="${P.t}" y2="${H - P.b}" visibility="hidden"/>
    <text x="${P.l}" y="${H - 4}">${nice(pts[0].date, { day: 'numeric', month: 'short' })}</text>${pts.length > 1 ? `<text x="${W - P.r}" y="${H - 4}" text-anchor="end">${nice(last.date, { day: 'numeric', month: 'short' })}</text>` : ''}</svg><p class="tip muted" aria-live="polite">Tap the chart for a value</p>
    <details><summary>Table</summary><table><tr><th>Date</th>${series.map((s) => `<th>${s.name}</th>`).join('')}</tr>${pts.map((p) => `<tr><td>${nice(p.date)}</td>${series.map((s) => `<td>${p[s.k]}</td>`).join('')}</tr>`).join('')}</table></details></div>`;
}
function liftPoints(key) {
  return state.sessions.flatMap((s) => { const q = (s.sets || []).filter((z) => L.keyOf(z.id) === key); if (!q.length) return [];
    const b = q.reduce((a, z) => (z.w > a.w || (z.w === a.w && z.reps > a.reps) ? z : a)); return [{ date: s.date, v: EXERCISES[key].body ? b.reps : b.w * b.reps, w: b.w, reps: b.reps }]; });
}
function viewProgress() {
  charts = []; const core = state.sessions.filter((s) => 'ABC'.includes(s.type));
  const keys = [...new Set(state.sessions.flatMap((s) => (s.sets || []).map((z) => L.keyOf(z.id))))].filter((k) => EXERCISES[k] && !EXERCISES[k].weekly);
  const pick = keys.includes(state.liftPick) ? state.liftPick : keys[0];
  const val = [{ k: 'v', name: 'Value' }];
  const daily = {}; state.bp.filter((b) => b.scheduled && b.s).forEach((b) => { (daily[b.date] = daily[b.date] || []).push(b); });
  const bp = Object.keys(daily).sort().map((date) => ({ date, s: Math.round(daily[date].reduce((a, b) => a + b.s, 0) / daily[date].length), d: Math.round(daily[date].reduce((a, b) => a + b.d, 0) / daily[date].length) }));
  const per = L.bpPeriods(state).filter((p) => p.count);
  const body = (k) => state.body.filter((b) => b[k]).map((b) => ({ date: b.date, v: b[k] })).sort((a, b) => a.date.localeCompare(b.date));
  const wall = state.sessions.filter((s) => s.wall).map((s) => ({ date: s.date, v: s.wall.sec }));
  const dist = state.sessions.filter((s) => s.row && s.row.dist).map((s) => ({ date: s.date, v: s.row.dist }));
  const eq = L.equipmentCheck(state, today());
  return `<header><p class="lbl">Core sessions</p><p class="hero">${core.length}</p></header>
    <p>${btn('go', 'History: see or fix entries', '', 'data-v="history"')}</p>
    ${keys.length ? `<label class="pick">Lift<select id="lift-pick">${keys.map((k) => `<option value="${k}" ${k === pick ? 'selected' : ''}>${EXERCISES[k].name}</option>`).join('')}</select></label>${chart(EXERCISES[pick].name, liftPoints(pick), val, EXERCISES[pick].body ? 'reps, best set' : 'lb x reps, best set')}` : '<div class="card"><p>Your trends will appear here after your first session.</p></div>'}
    ${chart('Blood pressure', bp, [{ k: 's', name: 'Top' }, { k: 'd', name: 'Bottom' }], 'daily average, planned readings')}
    ${per.length ? `<div class="card"><h2>Blood pressure averages</h2><ul class="list">${per.map((p) => `<li><b>${p.name}</b><span>${p.s}/${p.d} from ${p.count} readings</span></li>`).join('')}</ul><p class="muted">The first day of each period is left out. Changes under 5 points may be noise.</p></div>` : ''}
    ${chart('Weight', body('weight'), val, 'lb')}${chart('Waist', body('waist'), val, 'in')}${chart('Wall-sit hold', wall, val, 'seconds')}${chart('7-minute row', dist, val, 'distance, this machine only')}
    <details class="card"><summary>Ready to buy more equipment?</summary><p>${eq.ready ? 'Yes, if all five are met.' : `Check on ${nice(eq.date)}. Here is where things stand.`}</p><ul class="list">${eq.items.map(([t, ok]) => `<li><span>${t}</span><b>${ok ? 'Met' : 'Not yet'}</b></li>`).join('')}</ul><p class="muted">This is a rule of thumb. Buy smaller dumbbell steps before a barbell.</p></details>`;
}

// ---------- history ----------
// Today's readings stay put while they limit training, so removing one cannot unlock a workout.
const bpFixed = (b) => { const g = L.bpToday(state, today()); return b.date === today() && (!!bpPending() || (!!g && g.level !== 'ok')); };
function viewHistory() {
  const newest = (list) => list.map((x, i) => ({ x, i })).sort((a, b) => b.x.date.localeCompare(a.x.date) || b.i - a.i);
  const del = (what, i) => btn('del', 'Remove', 'quiet', `data-k="${what}" data-v="${i}"`);
  const session = ({ x: s, i }) => {
    const ids = [...new Set((s.sets || []).map((z) => z.id))].filter((id) => EXERCISES[id]);
    const facts = [s.min ? `${s.min} min` : '', s.effort ? `effort ${s.effort}` : '', s.feel ? `felt ${FEEL[s.feel - 1].toLowerCase()}` : '', s.filled ? 'added by hand' : ''].filter(Boolean).join(', ');
    return `<details class="ex"><summary><span><b>${s.type === 'bonus' ? 'Easy row' : `Core ${s.type}, ${SIZE[s.size]}`}</b><small>${nice(s.date)}${facts ? `: ${facts}` : ''}</small></span></summary>
      <ul class="list">${ids.map((id) => `<li><span>${EXERCISES[id].name}<small> ${dose(id, s.sets.filter((z) => z.id === id))}</small></span></li>`).join('')}${s.row && s.row.min ? `<li><span>${s.row.walk ? 'Walk' : 'Row'}</span><span>${s.row.min} min</span></li>` : ''}${s.wall ? `<li><span>Wall-sit, longest hold</span><span>${s.wall.sec} seconds</span></li>` : ''}</ul>${del('sessions', i)}</details>`;
  };
  const list = (title, rows) => `<div class="card"><h2>${title}</h2>${rows.length ? rows.join('') : '<p class="muted">Nothing yet.</p>'}</div>`;
  const li = (what, i, text, date, fixed) => `<ul class="ex list"><li><span>${text}<small> ${nice(date)}</small></span>${fixed ? '<small>Locked today</small>' : del(what, i)}</li></ul>`;
  return `<header>${btn('go', 'Back to progress', 'quiet back', 'data-v="progress"')}<h1>History</h1><p>To fix a mistake, remove the entry and add it again.</p></header>
    ${list('Sessions', newest(state.sessions).map(session))}
    ${list('Blood pressure', newest(state.bp).map(({ x: b, i }) => li('bp', i, b.s ? `${b.s}/${b.d}` : 'Felt unwell', b.date, bpFixed(b))))}
    ${list('Weekly check-ins', newest(state.body).map(({ x: b, i }) => li('body', i, [b.weight ? `${b.weight} lb` : '', b.waist ? `${b.waist} in waist` : '', b.habit ? `habit ${b.habit} of 5` : ''].filter(Boolean).join(', '), b.date)))}
    ${list('Walks and rides', newest(state.activities).map(({ x: a, i }) => li('activities', i, `${a.kind === 'ride' ? 'Ride' : 'Walk'}, ${a.min} min`, a.date)))}`;
}

// ---------- settings ----------
function viewSettings() {
  const S = state.settings; const tg = (k, label, on, hint = '') => `<label class="tog"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" data-set="${k}" ${on ? 'checked' : ''}></label>`;
  const main = Object.keys(EXERCISES).filter((k) => !['sitstand', 'pushup', 'onearm', 'bwbridge', 'hammer', 'benchplank', 'legbug'].includes(k));
  return `<header><h1>Settings</h1></header>
    <div class="card"><h2>After your PT visit</h2><p>Your PT's advice overrides this plan.</p>
      ${tg('clear.overhead', 'Overhead pressing cleared', S.clear.overhead, 'Off: floor press instead')}${tg('clear.incline', 'Incline press is fine', S.clear.incline, 'Off: floor press instead')}${tg('clear.chest', 'Doorway chest stretch cleared', S.clear.chest)}${tg('clear.rowing', 'Rowing is fine', S.clear.rowing, 'Off: walk instead. Turn off dumbbell rows below.')}</div>
    <div class="card"><h2>After your doctor replies</h2>${tg('wallsit', 'Wall-sits confirmed', S.wallsit, 'Hidden until you turn this on')}${tg('brisk', 'Brisk rowing confirmed', S.brisk, 'Starts in week 6')}
      <details><summary>Blood pressure limits</summary><form data-f="limits"><div class="two">${field('stopS', 'No exercise, top', 'type="number" min="120" max="200" required', S.limits.stopS)}${field('stopD', 'No exercise, bottom', 'type="number" min="80" max="120" required', S.limits.stopD)}${field('easyS', 'Easy only, top', 'type="number" min="110" max="200" required', S.limits.easyS)}${field('easyD', 'Easy only, bottom', 'type="number" min="70" max="120" required', S.limits.easyD)}${field('lowS', 'Too low, top', 'type="number" min="70" max="120" required', S.limits.lowS)}</div><p class="muted">Change these only to match what your doctor tells you.</p><button>Save limits</button></form></details></div>
    <div class="card"><h2>PT exercises</h2>${S.pt.length ? `<ul class="list">${S.pt.map((p, i) => `<li><span>${esc(p.name)}, ${esc(p.dose)} (${p.slot === 'separate' ? 'any day' : `Core ${p.slot}`})</span>${btn('delpt', 'Remove', 'quiet', `data-v="${i}"`)}</li>`).join('')}</ul>` : ''}
      <details><summary>Add one</summary><form data-f="pt">${field('name', 'Exercise', 'type="text" required')}${field('dose', 'How much', 'type="text" placeholder="2 sets of 10" required')}${field('notes', 'Notes', 'type="text"')}<label>When<select name="slot"><option value="separate">On its own, any day</option><option value="A">In Core A, replacing the plank</option><option value="B">In Core B, replacing the dead bug</option><option value="C">In Core C, replacing curls and triceps</option></select></label><button>Add</button></form></details></div>
    <div class="card"><h2>Exercises</h2>${btn('go', 'See diagrams and form tips', '', 'data-v="guide"')}${main.map((k) => `<label class="tog"><span>${EXERCISES[k].name}</span><select data-mode="${k}"><option value="">On</option>${EXERCISES[k].swap ? `<option value="swap" ${S.mode[k] === 'swap' ? 'selected' : ''}>Use swap</option>` : ''}<option value="off" ${S.mode[k] === 'off' ? 'selected' : ''}>Off</option></select></label>`).join('')}</div>
    <div class="card"><h2>Setup</h2><form data-f="setup">${field('start', 'Start date (moves to that Monday)', 'type="date" required', S.start)}${field('owned', 'Dumbbells you own, lb', 'type="text" required', S.owned.join(', '))}<button>Save</button></form>${tg('legpress', 'Leg press is usable', S.legpress, 'Off: goblet squat instead')}</div>
    <div class="card"><h2>Your data</h2><p>Everything stays on this phone. Back it up now and then, because deleting the app deletes it.</p>${btn('export', 'Back up')}${btn('summary', 'Summary for doctor or PT')}<label class="file">Restore a backup<input type="file" id="import" accept="application/json,.json"></label></div>`;
}
async function give(name, text, type) {
  const f = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function summary() {
  const core = state.sessions.filter((s) => 'ABC'.includes(s.type)); const per = L.bpPeriods(state).filter((p) => p.count);
  const w = state.body.filter((b) => b.weight).sort((a, b) => a.date.localeCompare(b.date)); const pain = {}; core.forEach((s) => (s.pain || []).forEach((p) => { pain[p] = (pain[p] || 0) + 1; }));
  return [`Workout summary, ${nice(today(), { dateStyle: 'long' })}`, '', `Core sessions: ${core.length} (${core.filter((s) => s.size === 'full').length} full)`, `Rowing: ${state.sessions.reduce((a, s) => a + (s.row && !s.row.walk ? s.row.min : 0), 0)} min. Walks and rides: ${state.activities.reduce((a, s) => a + s.min, 0)} min.`, '',
    'Home blood pressure averages:', ...(per.length ? per.map((p) => `  ${p.name}: ${p.s}/${p.d} (${p.count} readings)`) : ['  None yet']), `Readings that stopped or limited training: ${state.bp.filter((b) => b.s && b.level && b.level !== 'ok').map((b) => `${b.date} ${b.s}/${b.d}`).join(', ') || 'none'}`, '',
    ...(w.length ? [`Weight: ${w[0].weight} to ${w[w.length - 1].weight} lb`] : []), `Exercises that hurt: ${Object.entries(pain).map(([k, n]) => `${EXERCISES[k].name} (${n})`).join(', ') || 'none logged'}`, '', 'Current working weights:', ...Object.entries(state.targets).map(([k, t]) => `  ${EXERCISES[k].name}: ${load1(k, t.w)}, ${t.reps} reps`)].join('\n');
}
function ics() {
  const S = state.settings; const day = (s) => s.replace(/-/g, ''); const from = today() > S.start ? L.addDays(L.monday(today()), 7) : S.start; const left = Math.max(1, 12 - Math.round(L.daysBetween(S.start, from) / 7) + (state.shift || 0));
  const ev = ['A', 'B', 'C'].map((x) => { const d = L.addDays(from, (S.days[x] + 6) % 7); return ['BEGIN:VEVENT', `UID:core-${x}-${from}@workup`, `DTSTAMP:${day(today())}T000000Z`, `DTSTART:${day(d)}T${S.time.replace(':', '')}00`, 'DURATION:PT1H', `RRULE:FREQ=WEEKLY;COUNT=${left}`, `SUMMARY:Core ${x}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:Core ${x}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].join('\r\n'); });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//workup//EN', ...ev, 'END:VCALENDAR', ''].join('\r\n');
}

// ---------- render and events ----------
const VIEWS = { today: viewToday, plan: viewPlan, history: viewHistory, week: viewWeek, progress: viewProgress, settings: viewSettings, guide: viewGuide };
function render(keep) {
  const y = scrollY; const inS = view === 'session' && state.draft;
  if (view === 'session' && !state.draft) view = 'today';
  $('#app').innerHTML = (note ? `<p class="note" role="status">${esc(note)}</p>` : '') + (inS ? viewSession() : VIEWS[view]()); note = '';
  document.body.classList.toggle('insession', !!inS);
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-current', b.dataset.v === ({ history: 'progress', guide: 'settings' }[view] || view) ? 'page' : 'false'));
  tick(); scrollTo(0, keep ? y : 0);
}
const num = (f, k) => { const v = parseFloat(f.get(k)); return Number.isFinite(v) ? v : null; };

const act = {
  go: (b) => { view = b.dataset.v; if (view === 'plan') pick = { n: 0, type: '', size: 'full' }; },
  plan: (b) => { pick = { n: 0, type: b.dataset.type, size: 'full' }; view = 'plan'; },
  planweek: (b) => { pick.n = +b.dataset.v; return 1; },
  plantype: (b) => { pick.type = b.dataset.v; return 1; },
  plansize: (b) => { pick.size = b.dataset.v; return 1; },
  del: (b) => {
    const k = b.dataset.k; const i = +b.dataset.v;
    if (k === 'bp' && bpFixed(state.bp[i])) return 1;
    if (!confirm('Remove this entry? This cannot be undone.')) return 1;
    if (k !== 'sessions') { state[k].splice(i, 1); say('Removed.'); } else say(L.removeSession(state, i) ? 'Removed. Your targets are back to what they were before it.' : 'Removed. Later sessions built on it, so some targets stay as they are.');
    return 1;
  },
  start: (b) => start(b.dataset.type, b.dataset.size),
  resume: () => { const d = state.draft; if (!cleared()) return; const now = Date.now(); if (d.liftStart && d.touched) d.liftStart += now - d.touched; d.touched = now; view = 'session'; wake(); initAudio(); },
  leave: () => { const d = state.draft; hold = null; if (d.timer.at) d.timer = { ...d.timer, el: elapsed(d.timer), at: null }; view = 'today'; },
  wrap: () => { act.finishnow(); state.draft.touched = Date.now(); view = 'session'; },
  ease: () => { L.easeBack(state, today()); say('This week is light. Start with Short if you like.'); },
  lightweek: () => { state.lightUntil = L.addDays(today(), 6); Object.values(state.targets).forEach((t) => { t.low = 0; }); },
  unwell: () => { state.bp.push({ date: today(), time: clock(), level: 'low', unwell: true }); },
  nocuff: () => { state.noCuff = today(); },
  walk: () => { state.activities.push({ date: today(), kind: 'walk', min: 15 }); say('Walk added.'); return 1; },
  delact: (b) => { state.activities.splice(+b.dataset.v, 1); return 1; },
  ptdone: (b) => { const n = state.settings.pt[+b.dataset.v].name; const i = state.ptLog.findIndex((x) => x.date === today() && x.name === n); if (i >= 0) state.ptLog.splice(i, 1); else state.ptLog.push({ date: today(), name: n }); return 1; },
  delpt: (b) => { state.settings.pt.splice(+b.dataset.v, 1); return 1; },
  toggle: () => { const t = state.draft.timer; if (t.at) { t.el = elapsed(t); t.at = null; } else t.at = Date.now(); initAudio(); return 1; },
  skipseg: () => { const d = state.draft; const s = d.steps[d.i]; const { i, left } = segAt(s, elapsed(d.timer)); if (i < s.segs.length) { const done = { ...d.timer.done, [i]: L.segTimes(s.segs, elapsed(d.timer), d.timer.done)[i] }; d.timer = { done, el: s.segs.slice(0, i + 1).reduce((a, g) => a + g.sec, 0) * 1000, at: d.timer.at && Date.now() }; } return left && 1; },
  next: () => { credit(); enter(state.draft.i + 1); },
  prev: () => { const d = state.draft; if (!d.steps[d.i] && !cleared()) return say('Check your blood pressure on Today before carrying on.'); if (d.i > 0) { credit(); const s = d.steps[d.i - 1]; if (s.k === 'set' && d.sets.length && d.sets[d.sets.length - 1].at === d.i - 1) d.sets.pop(); d.restEnd = 0; delete d.early; enter(d.i - 1); } },
  finishnow: () => { const d = state.draft; if (!d.steps[d.i]) return; credit(); d.early = d.i; enter(d.steps.length); },
  endlift: () => { const d = state.draft; let i = d.i; while (d.steps[i] && d.steps[i].k === 'set') i++; enter(i); },
  dec: (b) => bump(b.dataset.k, -1), inc: (b) => bump(b.dataset.k, 1),
  rir: (b) => { const d = state.draft; d.rir[d.steps[d.i].id] = +b.dataset.v; return 1; },
  effort: (b) => { state.draft.effort = +b.dataset.v; return 1; },
  feel: (b) => { state.draft.feel = +b.dataset.v; return 1; },
  roweffort: (b) => { state.draft.row.effort = +b.dataset.v; state.draft.showRow = true; return 1; },
  walleffort: (b) => { state.draft.wall.effort = +b.dataset.v; return 1; },
  count: () => { count = Date.now(); initAudio(); return 'none'; },
  hold: () => { if (hold) { state.draft.cur.reps = Math.max(1, Math.floor((Date.now() - hold) / 1000)); hold = null; return 1; } hold = Date.now(); initAudio(); return 'none'; },
  doneset: () => { const d = state.draft; const s = d.steps[d.i]; hold = null; d.sets.push({ id: s.id, w: d.cur.w, reps: d.cur.reps, test: !!s.test && d.cur.w === s.w, at: d.i }); d.restEnd = Date.now() + s.rest * 1000; initAudio(); enter(d.i + 1); },
  skipset: () => enter(state.draft.i + 1),
  swap: () => { const s = state.draft.steps[state.draft.i]; swapTo(s.id, EXERCISES[s.id].swap); },
  skipex: () => swapTo(state.draft.steps[state.draft.i].id, null),
  hurts: () => { const d = state.draft; const id = d.steps[d.i].id; d.pain[id] = true; const sw = EXERCISES[id].swap; swapTo(id, sw); say(sw ? `Stopped. Try ${EXERCISES[sw].name.toLowerCase()} instead, and skip that too if it hurts. Take shoulder pain to your PT.` : 'Stopped. Take shoulder pain to your PT.'); },
  off: () => { const id = state.draft.steps[state.draft.i].id; state.settings.mode[id] = 'off'; swapTo(id, null); say(`${EXERCISES[id].name} is off. Turn it back on, or choose its swap, in Settings.`); },
  savesession: () => finish(),
  discard: () => { if (confirm('Discard this session? Nothing from it will be saved.')) { state.draft = null; view = 'today'; } },
  export: () => { give(`workup-backup-${today()}.json`, JSON.stringify(state), 'application/json'); return 1; },
  summary: () => { give(`workout-summary-${today()}.txt`, summary(), 'text/plain'); return 1; },
  ics: () => { give('workouts.ics', ics(), 'text/calendar'); return 1; },
};
function bump(k, by) {
  const d = state.draft;
  if (k === 'level') { d.row.level = Math.max(1, d.row.level + by); d.showRow = true; return 1; }
  if (k === 'strokes') { d.row.strokes = Math.max(1, (d.row.strokes || 10) + by); d.showRow = true; return 1; }
  const e = EXERCISES[d.steps[d.i].id];
  if (k === 'reps') d.cur.reps = Math.max(1, d.cur.reps + by * (e.hold ? 5 : 1));
  else if (e.step) d.cur.w = Math.max(0, d.cur.w + by * e.step);
  else { const o = [...state.settings.owned].sort((a, b) => a - b); const nx = by > 0 ? o.find((x) => x > d.cur.w) : o.filter((x) => x < d.cur.w).pop(); if (nx) d.cur.w = nx; }
  return 1;
}
const submit = {
  bp: (f) => { const s = num(f, 's'); const d = num(f, 'd'); if (s <= d) return say('The top number should be larger than the bottom one.'); const p = bpPending(); if (p) p.retake = false; decide(s, d, !!p); },
  bp2: (f) => { const [s, d, s2, d2] = ['s', 'd', 's2', 'd2'].map((k) => num(f, k)); if (s <= d || s2 <= d2) return say('The top number should be larger than the bottom one.'); addBp(s, d); decide(s2, d2, L.bpLevel(s, d, state.settings.limits) !== 'ok'); say('Both readings saved.'); },
  act: (f) => { state.activities.push({ date: f.get('date'), kind: f.get('kind'), min: num(f, 'min') }); say('Added.'); },
  did: (f) => { const type = f.get('type'); const size = f.get('size'); const date = f.get('date'); const wk = L.weekInfo(state, date); const min = size === 'full' ? (type === 'C' ? wk.cSegs.reduce((a, s) => a + s[0], 0) : wk.ab) : size === 'short' ? 5 : 3; state.sessions.push({ date, week: wk.n, type, size, filled: true, sets: [], row: { min, walk: !state.settings.clear.rowing } }); say('Logged.'); },
  body: (f) => { const b = { date: f.get('date') }; for (const k of ['weight', 'waist', 'habit']) { const v = num(f, k); if (v) b[k] = v; } if (Object.keys(b).length > 1) { state.body.push(b); say('Saved.'); } },
  plan: (f) => { const S = state.settings; for (const x of 'ABC') S.days[x] = +f.get(x); S.time = f.get('time'); S.where = f.get('where'); S.backup = f.get('backup'); say('Plan saved.'); },
  limits: (f) => { const n = {}; for (const k of Object.keys(state.settings.limits)) n[k] = num(f, k); if (n.easyS > n.stopS || n.easyD > n.stopD || n.lowS >= n.easyS) return say('Not saved: the easy limits must be below the no-exercise limits.'); state.settings.limits = n; say('Limits saved.'); },
  pt: (f) => { state.settings.pt.push({ name: f.get('name'), dose: f.get('dose'), notes: f.get('notes'), slot: f.get('slot') }); say('Added.'); },
  setup: (f) => { const o = [...new Set(f.get('owned').split(/[^\d.]+/).map(Number).filter((x) => x > 0))].sort((a, b) => a - b); if (!o.length) return say('List at least one dumbbell weight.'); state.settings.owned = o; state.settings.start = L.monday(f.get('start')); say('Saved.'); },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  touch(); const r = act[b.dataset.a](b); save(); if (r !== 'none') render(r === 1);
});
document.addEventListener('submit', (e) => { e.preventDefault(); submit[e.target.dataset.f](new FormData(e.target)); save(); render(true); if (view === 'today') scrollTo(0, 0); });
document.addEventListener('change', (e) => {
  const t = e.target; const S = state.settings;
  if (t.dataset.set) { const [a, b] = t.dataset.set.split('.'); if (b) S[a][b] = t.checked; else S[a] = t.checked; save(); }
  else if (t.dataset.mode) { if (t.value) S.mode[t.dataset.mode] = t.value; else delete S.mode[t.dataset.mode]; save(); }
  else if (t.id === 'lift-pick') { state.liftPick = t.value; save(); render(true); }
  else if (t.id === 'dist') { state.draft.row.dist = parseFloat(t.value) || null; save(); }
  else if (t.id === 'import' && t.files[0]) t.files[0].text().then((x) => {
    let s = null; try { s = JSON.parse(x); } catch { /* handled below */ }
    if (!s || s.v !== 1 || !Array.isArray(s.sessions) || !s.settings) return alert('That file is not a backup from this app.');
    if (confirm(`Replace what is on this phone with the backup (${s.sessions.length} sessions)?`)) { state = { ...L.freshState(), ...s }; save(); say('Backup restored.'); view = 'today'; render(); }
  });
});
function tip(e) {
  const svg = e.target.closest && e.target.closest('[data-chart]'); if (!svg) return;
  const c = charts[+svg.dataset.chart]; const r = svg.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * 320;
  let i = 0; c.xs.forEach((x, j) => { if (Math.abs(x - px) < Math.abs(c.xs[i] - px)) i = j; });
  const p = c.pts[i]; const l = svg.querySelector('.cross'); l.setAttribute('x1', c.xs[i]); l.setAttribute('x2', c.xs[i]); l.setAttribute('visibility', 'visible');
  svg.parentNode.querySelector('.tip').textContent = `${nice(p.date)}: ${p.w ? `${p.w} lb x ${p.reps}` : c.series.map((s) => p[s.k]).join('/')}`;
}
document.addEventListener('pointerdown', tip); document.addEventListener('pointermove', tip);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (view === 'session') {
  const d = state.draft;
  // Left open since another day: pause it and ask for a new reading. A timer left running does not count.
  if (d && d.steps[d.i] && d.date !== today() && !cleared()) { hold = null; if (d.timer.at) d.timer = { el: 0, at: null, done: {} }; view = 'today'; save(); render(); } else wake();
} else if (view === 'today' && !document.activeElement.matches('input')) render(true); } });
setInterval(tick, 250);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
