// Pure rules: no DOM, no storage. Tested in tests/logic.test.mjs
import { WEEKS, EXERCISES, FULL, SHORT, MINIMUM, PT_SLOT, BONUS, DEFAULT_START, DEFAULT_LIMITS } from './plan.js';

// ---------- dates (local, YYYY-MM-DD) ----------
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const monday = (s) => addDays(s, -((parse(s).getDay() + 6) % 7));

// ---------- which week are we in ----------
export function weekInfo(state, today) {
  const cal = Math.floor(daysBetween(state.settings.start, today) / 7) + 1;
  const n = cal < 1 ? 0 : Math.max(1, cal - (state.shift || 0));
  const light = !!state.lightUntil && today <= state.lightUntil;
  // Before the start, preview week 1. After week 12, use week 5 volume (the bike-season bridge).
  let w = WEEKS[n === 0 ? 0 : n > 12 ? 4 : n - 1];
  if (light && w.level !== 0) w = { ...w, ...WEEKS[n <= 7 ? 3 : 7], walks: w.walks };
  return { n, ...w, light: w.level === 0, start: monday(today), end: addDays(monday(today), 6) };
}

export const coreInWeek = (state, start) => {
  const end = addDays(start, 6);
  return state.sessions.filter((s) => 'ABC'.includes(s.type) && s.date >= start && s.date <= end);
};
export function weekStatus(state, today) {
  const wk = weekInfo(state, today);
  const done = coreInWeek(state, wk.start);
  const acts = state.activities.filter((a) => a.date >= wk.start && a.date <= wk.end);
  const types = new Set(done.map((s) => s.type));
  // From week 15 a ride replaces Core B.
  if (wk.n >= 15 && !types.has('B') && acts.some((a) => a.kind === 'ride')) types.add('B');
  return { wk, types, count: types.size, next: ['A', 'B', 'C'].find((t) => !types.has(t)) || null,
    bonus: state.sessions.some((s) => s.type === 'bonus' && s.date >= wk.start && s.date <= wk.end),
    walkMin: acts.reduce((t, a) => t + a.min, 0) };
}
// Full and Short sessions need a rest day between them.
export function needsRest(state, today) {
  const y = addDays(today, -1);
  return state.sessions.some((s) => 'ABC'.includes(s.type) && s.size !== 'min' && (s.date === y || s.date === today));
}
export function returnStatus(state, today) {
  const core = state.sessions.filter((s) => 'ABC'.includes(s.type)).map((s) => s.date).sort();
  if (!core.length) return null;
  const last = core[core.length - 1];
  const gap = daysBetween(last, today);
  if (state.lightUntil && today <= state.lightUntil) return null;
  if (gap >= 14) return { kind: 'long', gap, last };
  const days = Object.values(state.settings.days);
  let missed = 0;
  for (let i = 1; i < gap; i++) if (days.includes(parse(addDays(last, i)).getDay())) missed++;
  return gap >= 7 || missed >= 2 ? { kind: 'short', gap, last } : null;
}
// After 14+ days away: this week is light, next week repeats the last week trained.
export function easeBack(state, today) {
  const last = returnStatus(state, today).last;
  const lastWeek = Math.max(1, weekInfo(state, last).n);
  const cal = Math.floor(daysBetween(state.settings.start, today) / 7) + 1;
  state.shift = Math.max(0, cal + 1 - lastWeek);
  state.lightUntil = addDays(monday(today), 6);
}

// ---------- blood pressure ----------
export function bpLevel(s, d, L) {
  if (s >= L.stopS || d >= L.stopD) return 'stop';
  if (s >= L.easyS || d >= L.easyD) return 'easy';
  if (s < L.lowS) return 'low';
  return 'ok';
}
export const bpUrgent = (s, d) => s > 180 || d > 120;
const RANK = { ok: 0, low: 1, easy: 2, stop: 3 };
// The strictest decision today stands until tomorrow.
export function bpToday(state, today) {
  const r = state.bp.filter((b) => b.date === today && b.level);
  return r.length ? r.reduce((a, b) => (RANK[b.level] > RANK[a.level] ? b : a)) : null;
}
export function bpRepeat(state, today, level) {
  const from = addDays(today, -6);
  return new Set(state.bp.filter((b) => b.level === level && b.date >= from && b.date <= today).map((b) => b.date)).size >= 2;
}
export function bpPeriods(state) {
  const s = state.settings.start;
  // Follows the plan's weeks, so an extended plan moves these too.
  const wk = (n) => { const a = addDays(s, (n - 1 + (state.shift || 0)) * 7); return [a, addDays(a, 6)]; };
  return [['Baseline', addDays(s, -6), s], ['Week 4', ...wk(4)], ['Week 8', ...wk(8)], ['Week 12', ...wk(12)]]
    .map(([name, from, to]) => {
      const all = state.bp.filter((b) => b.scheduled && b.date >= from && b.date <= to && !(name === 'Baseline' && b.date === to && b.pm));
      const first = all.map((b) => b.date).sort()[0];
      const use = all.filter((b) => b.date !== first);
      const avg = (k) => Math.round(use.reduce((t, b) => t + b[k], 0) / use.length);
      return { name, from, to, count: use.length, s: use.length ? avg('s') : null, d: use.length ? avg('d') : null };
    });
}
export const bpPeriodNow = (state, today) => bpPeriods(state).find((p) => today >= p.from && today <= p.to) || null;

// ---------- session builder ----------
export const keyOf = (id) => EXERCISES[id].key || id;
export const nextWeight = (w, owned) => owned.filter((x) => x > w).sort((a, b) => a - b)[0] || null;

export function resolve(id, settings, seen = []) {
  if (id === 'floor' && settings.clear.overhead) id = 'shoulder';
  if (id === 'incline' && !settings.clear.incline) id = 'floor';
  if (id === 'legpress' && !settings.legpress) id = 'squat';
  if (seen.includes(id)) return null;
  const mode = settings.mode[id];
  if (mode === 'off') return null;
  if (mode === 'swap') { const s = EXERCISES[id].swap; return s ? resolve2(s, settings, [...seen, id]) : null; }
  return id;
}
// Swaps skip the clearance substitutions, so a floor press swap never turns into an overhead press.
function resolve2(id, settings, seen) {
  if (seen.includes(id)) return null;
  const mode = settings.mode[id];
  if (mode === 'off') return null;
  if (mode === 'swap') { const s = EXERCISES[id].swap; return s ? resolve2(s, settings, [...seen, id]) : null; }
  return id;
}

export function setOrder(type, size, wk) {
  if (size === 'min') return [...MINIMUM[type]];
  if (size === 'short') return wk.light ? [...new Set(SHORT[type])] : [...SHORT[type]];
  const col = wk.level + 1;
  return FULL[type].flatMap((block) => {
    const out = [];
    for (let i = 0; i < Math.max(...block.map((e) => e[col])); i++) for (const e of block) if (i < e[col]) out.push(e[0]);
    return out;
  });
}

export function freshTarget(id) {
  const e = EXERCISES[id];
  return { w: e.body ? 0 : e.w, reps: e.min, top: 0, easy: 0, low: 0, test: false, heavy: null, mods: 0, fails: 0 };
}

// Target for set i of n of one exercise.
export function setTarget(state, id, i, n, wk, size) {
  const e = EXERCISES[id];
  if (e.weekly) return { w: 0, reps: wk[e.weekly] };
  const t = state.targets[keyOf(id)] || freshTarget(id);
  if (wk.light) return { w: t.w, reps: Math.max(1, t.reps - 2) };
  if (size === 'full' && i === n - 1) {
    const nx = nextWeight(t.w, state.settings.owned);
    if (t.heavy) return { w: t.heavy.w, reps: t.heavy.reps };
    if (t.test && wk.n >= 3 && nx && !e.step && !e.body) return { w: nx, reps: 6, test: true };
  }
  return { w: t.w, reps: t.reps };
}

// sets: [{w, reps, test}] all done sets; rir: reps left on the hardest set (6 means 6 or more)
export function progress(t0, id, sets, rir, planned, { wk, size, pain, owned }) {
  const e = EXERCISES[id];
  if (size !== 'full' || wk.light || wk.n < 1 || e.weekly || pain || sets.length < planned) return t0;
  const t = { ...t0, heavy: t0.heavy && { ...t0.heavy } };
  const last = sets[sets.length - 1];

  if (last.test) {
    t.test = false; t.top = 0; t.easy = 0;
    if (last.reps >= 6 && rir >= 2) { t.heavy = { w: last.w, reps: 7 }; t.mods = 0; }
    else { t.reps = 10; t.fails++; t.mods = Math.min(3, t.mods + 1); }
    return t;
  }
  if (t.heavy) {
    if (last.reps >= t.heavy.reps && rir >= wk.reserve) {
      if (t.heavy.reps >= 10) return { ...freshTarget(id), w: t.heavy.w, reps: 10, fails: t.fails };
      t.heavy.reps++;
    }
    return t;
  }
  // Two sessions 2+ reps down is a sign to back off.
  t.low = sets.some((s) => s.reps <= t0.reps - 2) ? t.low + 1 : 0;
  const met = sets.every((s) => s.reps >= t0.reps && s.w >= t0.w);
  const ok = met && rir >= wk.reserve;
  if (ok) t.reps = Math.min(e.max, t.reps + (rir >= wk.reserve + 2 ? 2 : 1));
  // Early heavier test for the flat press: 45s are already familiar.
  if (id === 'flat' && wk.n === 2 && met && rir >= 4) t.test = true;
  if (wk.n < 3 || e.body) return t;

  t.top = ok && sets.every((s) => s.reps >= e.max) ? t.top + 1 : 0;
  t.easy = met && rir >= 6 ? t.easy + 1 : 0;
  if (e.step) { if (t.top >= 2) Object.assign(t, { w: t.w + e.step, reps: e.min, top: 0, easy: 0 }); return t; }
  if (t.top >= 2 || t.easy >= 2) {
    if (nextWeight(t.w, owned)) t.test = true;
    else Object.assign(t, { mods: Math.min(3, t.mods + 1), reps: 10, top: 0, easy: 0 });
  }
  return t;
}
export function modNote(id, mods) {
  if (!mods) return '';
  const tempo = EXERCISES[id].tempo || '';
  const steps = [tempo.includes('pause') ? null : 'pause 1 second', tempo.startsWith('3') ? null : 'lower for 3 seconds'].filter(Boolean);
  const out = steps.slice(0, mods);
  if (mods >= 3) out.push('try one side at a time');
  return out.length ? `Make it harder: ${out.join(', ')}.` : '';
}
export const needsBackoff = (state) => Object.values(state.targets).filter((t) => t.low >= 2).length >= 2;

const T = (title, segs, extra = {}) => ({ k: 'timer', title, segs, ...extra });
const seg = (label, sec, hint = '', kind = '') => ({ label, sec, hint, kind });
const sides = (name, hint) => [seg(`${name}: left`, 30, hint), seg(`${name}: right`, 30, hint)];
const HIP = 'Half-kneeling, tuck your hips under, mild stretch.';
const HAM = 'On your back, strap around the foot, knee soft.';
const CALF = 'Hands on the wall, knee over toes, heel down.';

export function buildSteps(state, type, size, wk) {
  const S = state.settings;
  const steps = [];
  const erg = S.clear.rowing ? 'rowing' : 'walking';
  const strokes = (b) => (S.clear.rowing ? (b ? '11-13 strokes per 30 seconds, effort 5-6' : '9-11 strokes per 30 seconds, effort 3') : b ? 'Brisk walk, effort 5-6' : 'Easy walk, full sentences');

  if (type === 'bonus') {
    // bonusStep = steps completed so far. Light weeks repeat the last one.
    const [n, m] = BONUS[Math.min(wk.light ? Math.max(0, state.bonusStep - 1) : state.bonusStep, BONUS.length - 1)];
    const main = [];
    for (let j = 0; j < n; j++) { if (j) main.push(seg('Rest', 120, 'Sit tall and breathe.', 'rest')); main.push(seg(`Easy piece ${j + 1} of ${n}`, m * 60, strokes(0))); }
    steps.push(T(`Warm-up`, [seg(`Very easy ${erg}`, 300)]), T('Easy row', main, { row: true }), T('Cool-down', [seg('Slow right down', 300, 'Never stop suddenly.')]), stretchAll(S));
    return steps;
  }

  steps.push(size === 'full'
    ? T('Warm-up', [seg(`Easy ${erg}`, 180), seg('Loosen up', 120, '8 hip hinges, 8 squats, 8 small arm circles, 6 cat-cows')])
    : T('Warm-up', [seg(`Easy ${erg}`, size === 'short' ? 240 : 120)]));

  const ptIn = size === 'full' ? S.pt.filter((p) => p.slot === type) : [];
  const drop = ptIn.length ? PT_SLOT[type] : [];
  const order = setOrder(type, size, wk).filter((x) => !drop.includes(x)).map((x) => ({ from: x, id: resolve(x, S) })).filter((x) => x.id);
  steps.push(...setSteps(state, order, wk, size));
  for (const p of ptIn) steps.push({ k: 'pt', name: p.name, dose: p.dose, notes: p.notes });

  const wall = size === 'full' && S.wallsit;
  if (wall) {
    const rests = [['Rest: calf stretch left, then right', CALF], ['Rest: calf stretch left, then right', CALF], ['Rest: slow upper-back turns', 'Arms crossed on chest, 5 each side.']];
    const segs = [seg('Get in position', 10, 'Back flat, shallow bend: about 135 degrees at the knee.', 'rest')];
    for (let i = 0; i < 4; i++) {
      segs.push(seg(`Hold ${i + 1} of 4`, wk.sec, 'Keep breathing out steadily. Stop if effort reaches 7.', 'hold'));
      if (i < 3) segs.push(seg(rests[i][0], 120, rests[i][1] + (i < 2 && S.clear.chest ? ' Then doorway chest stretch, 30 seconds.' : ''), 'rest'));
    }
    steps.push(T('Wall-sit', segs, { wall: true }));
  }

  if (size === 'full') {
    const segs = (type === 'C' ? wk.cSegs : [[wk.ab, 0]]).map(([m, b]) => [m, b && S.brisk ? 1 : 0]);
    const merged = segs.every((s) => !s[1]) ? [[segs.reduce((t, s) => t + s[0], 0), 0]] : segs;
    steps.push(T(S.clear.rowing ? 'Row' : 'Walk', merged.map(([m, b]) => seg(b ? 'Brisk' : 'Easy', m * 60, strokes(b), b ? 'brisk' : '')), { row: true, check: type === 'A' && [3, 7, 11].includes(wk.n) }));
    steps.push(T('Cool-down', [seg('Slow right down', 300, 'Easy rowing or walking. Never stop suddenly.')]));
    const st = [...sides('Hip flexor', HIP), ...sides('Hip flexor', HIP), ...sides('Hamstring', HAM), ...sides('Hamstring', HAM)];
    if (!wall) st.push(...sides('Calf', CALF), seg('Upper-back turns', 60, 'Arms crossed on chest, 5 slow turns each side.'));
    steps.push(T('Stretch', st));
  } else if (size === 'short') {
    steps.push(T('Cool-down', [seg(`Easy ${erg}, slowing down`, 300)], { row: true }), T('Stretch', sides('Hamstring', HAM)));
  } else steps.push(T(S.clear.rowing ? 'Easy row' : 'Easy walk', [seg('Easy, slowing at the end', 180)], { row: true }));
  return steps;
}
function stretchAll(S) {
  const s = [...sides('Hip flexor', HIP), ...sides('Hip flexor', HIP), ...sides('Hamstring', HAM), ...sides('Hamstring', HAM), ...sides('Calf', CALF), ...sides('Calf', CALF), seg('Upper-back turns', 60, 'Arms crossed on chest, 5 slow turns each side.')];
  if (S.clear.chest) s.push(seg('Doorway chest stretch', 30, 'Mild stretch only.'), seg('Doorway chest stretch', 30, 'Mild stretch only.'));
  return T('Stretch', s);
}
export function setSteps(state, order, wk, size) {
  const total = {}; const seen = {};
  order.forEach((o) => { total[o.id] = (total[o.id] || 0) + 1; });
  return order.map((o, i) => {
    const n = (seen[o.id] = (seen[o.id] || 0) + 1);
    const t = setTarget(state, o.id, n - 1, total[o.id], wk, size);
    return { k: 'set', from: o.from, id: o.id, n, of: total[o.id], ...t, rest: i === order.length - 1 ? 60 : order[i + 1].id === o.id ? 90 : 60 };
  });
}

export const stepSeconds = (s) => (s.k === 'timer' ? s.segs.reduce((t, g) => t + g.sec, 0) : s.k === 'pt' ? 180 : 0);
export function estimate(steps) {
  const sets = steps.filter((s) => s.k === 'set').length;
  return Math.round((steps.reduce((t, s) => t + stepSeconds(s), 0) + sets * 50 + Math.max(0, sets - 1) * 60) / 60);
}

// ---------- plan screen ----------
// Week n of the plan as it stands now, for looking ahead or back.
export function planWeek(state, n, today) {
  const now = weekInfo(state, today);
  if (n === now.n) return now;
  const start = addDays(monday(state.settings.start), (n - 1 + (state.shift || 0)) * 7);
  const w = WEEKS[n > 12 ? 4 : n - 1];
  return { n, ...w, light: w.level === 0, start, end: addDays(start, 6) };
}
// Steps grouped for reading: each run of lifts becomes groups of exercises done in turn.
export function outline(steps) {
  const out = [];
  for (let i = 0; i < steps.length; i++) {
    if (steps[i].k !== 'set') { out.push(steps[i]); continue; }
    const run = []; while (steps[i] && steps[i].k === 'set') run.push(steps[i++]);
    i--;
    const last = {}; run.forEach((s, j) => { last[s.id] = j; });
    let group = null; let end = -1;
    run.forEach((s, j) => {
      if (j > end) { group = { k: 'lifts', items: [] }; out.push(group); }
      end = Math.max(end, last[s.id]);
      const it = group.items.find((x) => x.id === s.id);
      if (it) it.sets.push(s); else group.items.push({ id: s.id, sets: [s] });
    });
  }
  return out;
}

// ---------- what was really done ----------
// Seconds done in each part of a timer. done holds the true seconds for parts that were skipped.
export function segTimes(segs, ms, done = {}) {
  let t = ms / 1000;
  return segs.map((g, i) => { const u = Math.min(g.sec, Math.max(0, t)); t -= g.sec; return done[i] ?? u; });
}
export const rowDone = (segs, times) => ({
  min: Math.round(segs.reduce((a, g, i) => a + (g.kind === 'rest' ? 0 : times[i]), 0) / 60),
  brisk: segs.filter((g, i) => g.kind === 'brisk' && times[i] >= g.sec - 1).length,
});
export function wallDone(segs, times) {
  const holds = segs.map((g, i) => ({ g, u: times[i] })).filter((x) => x.g.kind === 'hold');
  return { sec: Math.round(Math.max(0, ...holds.map((x) => x.u))), holds: holds.filter((x) => x.u >= x.g.sec - 1).length };
}
// Removes a session and puts back the targets it changed, unless a later session already built on them.
export function removeSession(state, i) {
  const [s] = state.sessions.splice(i, 1); let restored = true;
  for (const [k, t0] of Object.entries(s.undo || {})) {
    if (state.sessions.slice(i).some((x) => (x.sets || []).some((z) => keyOf(z.id) === k))) restored = false;
    else if (t0) state.targets[k] = t0; else delete state.targets[k];
  }
  if (s.bonusUp) state.bonusStep = Math.max(0, state.bonusStep - 1);
  return restored;
}

// ---------- equipment check ----------
export function equipmentCheck(state, today) {
  const from = addDays(state.settings.start, (4 + (state.shift || 0)) * 7);
  const to = addDays(from, 55);
  const core = state.sessions.filter((s) => 'ABC'.includes(s.type) && s.date >= from && s.date <= to);
  const full = core.filter((s) => s.size === 'full').length;
  const dates = [from, ...core.map((s) => s.date).sort(), today < to ? today : to];
  const gapOk = today >= from && dates.every((d, i) => !i || daysBetween(dates[i - 1], d) <= 7);
  const rowWeeks = new Set(state.sessions.filter((s) => s.date >= from && s.date <= to && s.row && s.row.min > 0 && !s.row.walk).map((s) => monday(s.date))).size;
  const habit = [...state.body].filter((b) => b.habit).sort((a, b) => a.date.localeCompare(b.date)).pop();
  const stuck = Object.values(state.targets).filter((t) => t.fails > 0).length;
  return { ready: today >= to, date: to, items: [
    [`${core.length} of 24 core sessions in weeks 5-12 (need 20, two-thirds Full)`, core.length >= 20 && full >= (core.length * 2) / 3],
    ['Never more than 7 days between sessions', gapOk],
    [`Rowed in ${rowWeeks} of 8 weeks (need 6)`, rowWeeks >= 6],
    [`Habit rating ${habit ? habit.habit : 'not logged'} (need 4 or 5)`, !!habit && habit.habit >= 4],
    [`${stuck} lifts have outgrown your dumbbells (need 2)`, stuck >= 2],
  ] };
}

export function freshState() {
  return { v: 1, settings: { start: DEFAULT_START, days: { A: 1, B: 3, C: 5 }, time: '06:30', where: '', backup: '', owned: [10, 15, 20, 30, 45], legpress: true,
    wallsit: false, brisk: false, clear: { overhead: false, incline: true, chest: false, rowing: true }, mode: {}, pt: [], limits: { ...DEFAULT_LIMITS } },
  sessions: [], activities: [], bp: [], body: [], ptLog: [], targets: {}, bonusStep: 0, shift: 0, lightUntil: null, draft: null };
}
