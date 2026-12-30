import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../app/logic.js';
import { WEEKS, DEFAULT_START, DEFAULT_LIMITS } from '../app/plan.js';

const day = (w, d = 0) => L.addDays('2027-01-04', (w - 1) * 7 + d);
const wk = (n) => L.weekInfo(L.freshState(), day(n));
const ctx = (n, o = {}) => ({ wk: wk(n), size: 'full', owned: [10, 15, 20, 30, 45], ...o });
const run = (t, id, n, rir, reps, o) => L.progress(t, id, [{ w: t.w, reps: reps ?? t.reps }, { w: t.w, reps: reps ?? t.reps }], rir, 2, ctx(n, o));

test('sets per session match the plan table', () => {
  const n = (k) => ['A', 'B', 'C'].map((t) => L.setOrder(t, 'full', wk(k)).length);
  assert.deepEqual(n(1), [8, 8, 8]); assert.deepEqual(n(3), [10, 10, 8]); assert.deepEqual(n(4), [6, 6, 6]);
});
test('core row and row + walk minutes match the plan table', () => {
  const row = WEEKS.map((w) => 2 * w.ab + w.cSegs.reduce((a, s) => a + s[0], 0));
  assert.deepEqual(row, [18, 21, 24, 20, 25, 26, 25, 24, 25, 25, 25, 24]);
  assert.deepEqual(WEEKS.map((w, i) => row[i] + w.walks * 15), [78, 96, 99, 95, 115, 116, 130, 114, 130, 145, 145, 144]);
});
test('every session fits its minute budget', () => {
  const s = L.freshState(); s.settings.wallsit = s.settings.brisk = true;
  const budget = { A: [41, 43, 49, 40, 51, 51, 53, 43, 53, 53, 53, 52], C: [44, 46, 48, 42, 51, 52, 53, 46, 53, 53, 53, 52] };
  for (let n = 1; n <= 12; n++) for (const t of ['A', 'B', 'C']) {
    const m = L.estimate(L.buildSteps(s, t, 'full', wk(n))); const b = budget[t === 'C' ? 'C' : 'A'][n - 1];
    assert.ok(m <= b + 1, `week ${n} ${t}: ${m} vs ${b}`);
    assert.ok(L.estimate(L.buildSteps(s, t, 'short', wk(n))) <= 21); assert.ok(L.estimate(L.buildSteps(s, t, 'min', wk(n))) <= 8);
  }
});
test('reps climb by 1, or 2 with room to spare, and stop at the top', () => {
  const t = L.freshTarget('row');
  assert.equal(run(t, 'row', 1, 4).reps, 11); assert.equal(run(t, 'row', 1, 6).reps, 12); assert.equal(run(t, 'row', 1, 3).reps, 10);
  assert.equal(run({ ...t, reps: 20 }, 'row', 3, 6).reps, 20);
  assert.equal(run(t, 'row', 1, 4, 8).reps, 10);
});
test('short, light, painful or unfinished work never changes targets', () => {
  const t = L.freshTarget('row');
  assert.equal(run(t, 'row', 1, 6, 10, { size: 'short' }), t); assert.equal(run(t, 'row', 4, 6), t); assert.equal(run(t, 'row', 1, 6, 10, { pain: true }), t);
  assert.equal(L.progress(t, 'row', [{ w: 20, reps: 10 }], 6, 2, ctx(1)), t);
});
test('heavier test: earned, passed, then all sets move up', () => {
  let t = { ...L.freshTarget('row'), reps: 20 };
  t = run(t, 'row', 3, 3); assert.equal(t.test, false); t = run(t, 'row', 3, 3); assert.equal(t.test, true);
  const s = L.freshState(); s.targets.row = t;
  assert.deepEqual(L.setTarget(s, 'row', 1, 2, wk(3), 'full'), { w: 30, reps: 6, test: true });
  assert.deepEqual(L.setTarget(s, 'row', 0, 2, wk(3), 'full'), { w: 20, reps: 20 });
  assert.equal(L.setTarget(s, 'row', 1, 2, wk(3), 'short').test, undefined);
  const res = (t1, reps, rir, test) => L.progress(t1, 'row', [{ w: 20, reps: 20 }, { w: 30, reps, test }], rir, 2, ctx(5));
  const pass = res(t, 6, 2, true); assert.deepEqual(pass.heavy, { w: 30, reps: 7 });
  let h = pass; for (const r of [7, 8, 9]) h = res(h, r, 3); assert.equal(h.heavy.reps, 10);
  h = res(h, 10, 3); assert.equal(h.w, 30); assert.equal(h.reps, 10); assert.equal(h.heavy, null);
  const fail = res(t, 5, 2, true); assert.equal(fail.w, 20); assert.equal(fail.reps, 10); assert.equal(fail.mods, 1); assert.equal(fail.fails, 1);
});
test('no heavier tests in weeks 1-2, except the flat press set up for week 3', () => {
  let t = { ...L.freshTarget('row'), reps: 20 }; t = run(run(t, 'row', 1, 6), 'row', 2, 6); assert.equal(t.test, false);
  assert.equal(run(L.freshTarget('flat'), 'flat', 2, 4).test, true); assert.equal(run(L.freshTarget('flat'), 'flat', 2, 3).test, false);
});
test('leg press adds 10 lb after two sessions at 20', () => {
  let t = { ...L.freshTarget('legpress'), reps: 20 }; t = run(run(t, 'legpress', 3, 3), 'legpress', 5, 3); assert.equal(t.w, 30); assert.equal(t.reps, 12);
});
test('heaviest dumbbell gets harder tempo, not more weight', () => {
  let t = { ...L.freshTarget('flat'), w: 45, reps: 20 }; t = run(run(t, 'flat', 5, 3), 'flat', 6, 3); assert.equal(t.w, 45); assert.equal(t.mods, 1); assert.match(L.modNote('flat', 1), /pause/);
});
test('shoulder rules', () => {
  const S = L.freshState().settings;
  assert.equal(L.resolve('floor', S), 'floor'); S.clear.overhead = true; assert.equal(L.resolve('floor', S), 'shoulder');
  S.clear.incline = false; assert.equal(L.resolve('incline', S), 'floor', 'incline never becomes an overhead press');
  S.mode.shoulder = 'swap'; assert.equal(L.resolve('floor', S), 'floor');
  S.mode.row = 'off'; assert.equal(L.resolve('row', S), null);
});
test('wall-sit and brisk rowing stay hidden until confirmed', () => {
  const s = L.freshState(); let st = L.buildSteps(s, 'C', 'full', wk(9));
  assert.ok(!st.some((x) => x.wall)); assert.ok(!st.some((x) => x.segs && x.segs.some((g) => g.kind === 'brisk')));
  s.settings.wallsit = s.settings.brisk = true; st = L.buildSteps(s, 'C', 'full', wk(9));
  assert.ok(st.some((x) => x.wall)); assert.equal(st.flatMap((x) => x.segs || []).filter((g) => g.kind === 'brisk').length, 2);
});
test('blood pressure levels use the strictest row either number reaches', () => {
  const l = L.freshState().settings.limits; const f = (s, d) => L.bpLevel(s, d, l);
  assert.equal(f(180, 70), 'stop'); assert.equal(f(130, 110), 'stop'); assert.equal(f(160, 80), 'easy'); assert.equal(f(130, 100), 'easy'); assert.equal(f(99, 60), 'low'); assert.equal(f(159, 99), 'ok');
  assert.equal(L.bpUrgent(180, 120), false); assert.equal(L.bpUrgent(181, 80), true);
});
test('a stop reading holds for the day even after a better one', () => {
  const s = L.freshState(); s.bp = [{ date: day(1), s: 185, d: 90, level: 'stop' }, { date: day(1), s: 130, d: 80, level: 'ok' }];
  assert.equal(L.bpToday(s, day(1)).level, 'stop'); assert.equal(L.bpToday(s, day(1, 1)), null);
});
test('blood pressure averages drop the first day', () => {
  const s = L.freshState(); const b = (date, v) => ({ date, s: v, d: 80, scheduled: true });
  s.bp = [b('2026-12-29', 160), b('2026-12-30', 130), b('2027-01-04', 134)];
  assert.deepEqual([L.bpPeriods(s)[0].s, L.bpPeriods(s)[0].count], [132, 2]);
});
test('week numbers, rest days and next session', () => {
  const s = L.freshState(); assert.equal(L.weekInfo(s, '2026-12-29').n, 0); assert.equal(wk(12).n, 12); assert.equal(wk(13).level, 2);
  s.sessions.push({ date: day(1), type: 'A', size: 'full' }); assert.equal(L.weekStatus(s, day(1, 1)).next, 'B'); assert.equal(L.needsRest(s, day(1, 1)), true); assert.equal(L.needsRest(s, day(1, 2)), false);
});
test('coming back after 14+ days: light week, then repeat the last week', () => {
  const s = L.freshState(); s.sessions.push({ date: day(3), type: 'A', size: 'full' });
  const t = day(6, 2); assert.equal(L.returnStatus(s, t).kind, 'long'); L.easeBack(s, t);
  assert.equal(L.weekInfo(s, t).light, true); assert.equal(L.weekInfo(s, day(7)).n, 3); assert.equal(L.weekInfo(s, day(7)).light, false);
  assert.equal(L.returnStatus(s, t), null);
});
test('two missed sessions trigger a short welcome back', () => {
  const s = L.freshState(); s.sessions.push({ date: day(1), type: 'A', size: 'full' });
  assert.equal(L.returnStatus(s, day(1, 3)), null); assert.equal(L.returnStatus(s, day(1, 5)).kind, 'short');
});
test('a ride stands in for Core B from week 15', () => {
  const s = L.freshState(); s.activities.push({ date: day(14), kind: 'ride', min: 40 }, { date: day(15), kind: 'ride', min: 40 });
  assert.equal(L.weekStatus(s, day(14)).count, 0); assert.equal(L.weekStatus(s, day(15)).count, 1);
});
test('plan screen lists every exercise once with all its sets', () => {
  const s = L.freshState(); const list = (n, t) => L.outline(L.buildSteps(s, t, 'full', L.planWeek(s, n, '2026-12-29'))).filter((x) => x.k === 'lifts').map((g) => g.items.map((x) => [x.id, x.sets.length]));
  assert.deepEqual(list(1, 'A'), [[['squat', 2], ['flat', 2]], [['row', 2], ['rdl', 1]], [['plank', 1]]]);
  assert.deepEqual(list(4, 'B'), [[['incline', 1]], [['row', 2]], [['legpress', 1]], [['bug', 1]], [['rdl', 1]]]);
  assert.equal(L.planWeek(s, 3, '2026-12-29').start, day(3)); assert.equal(L.planWeek(s, 4, day(2)).light, true);
});
test('skipped rowing and wall-sit time is not credited', () => {
  const segs = [{ sec: 180, kind: '' }, { sec: 60, kind: 'brisk' }, { sec: 120, kind: '' }];
  assert.deepEqual(L.rowDone(segs, L.segTimes(segs, 360e3)), { min: 6, brisk: 1 });
  assert.deepEqual(L.rowDone(segs, L.segTimes(segs, 360e3, { 0: 60, 1: 0 })), { min: 3, brisk: 0 });
  const wall = [{ sec: 10, kind: 'rest' }, { sec: 30, kind: 'hold' }, { sec: 120, kind: 'rest' }, { sec: 30, kind: 'hold' }];
  assert.deepEqual(L.wallDone(wall, L.segTimes(wall, 190e3, { 1: 0, 3: 20 })), { sec: 20, holds: 0 });
  assert.deepEqual(L.wallDone(wall, L.segTimes(wall, 100e3)), { sec: 30, holds: 1 });
});
test('removing a session restores targets unless a later one built on them', () => {
  const s = L.freshState(); const old = { ...L.freshTarget('row'), reps: 11 };
  s.targets = { row: { ...old, reps: 13 }, squat: { ...L.freshTarget('squat'), reps: 11 } };
  s.sessions = [{ sets: [{ id: 'row' }], undo: { row: null, squat: null } }, { sets: [{ id: 'onearm' }], undo: { row: old } }];
  const two = structuredClone(s);
  assert.equal(L.removeSession(s, 1), true); assert.equal(s.targets.row.reps, 11);
  assert.equal(L.removeSession(two, 0), false); assert.equal(two.targets.row.reps, 13); assert.equal(two.targets.squat, undefined);
});
test('defaults come from plan.js', () => {
  assert.equal(L.freshState().settings.start, DEFAULT_START); assert.deepEqual(L.freshState().settings.limits, DEFAULT_LIMITS); assert.notEqual(L.freshState().settings.limits, DEFAULT_LIMITS);
});
