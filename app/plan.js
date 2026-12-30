// The 12-week plan as data. Change numbers here; the app follows.
// Source: docs/Three month home workout plan.md

// Defaults for a new install. On a phone already in use, change these in Settings.
export const DEFAULT_START = '2027-01-04'; // a Monday

// sec = wall-sit hold, ab / c = main row minutes, cSegs = [minutes, isBrisk] pieces for Row C
const easy = (m) => [[m, 0]];
const rep = (n, ...segs) => Array.from({ length: n }, () => segs).flat();
export const WEEKS = [
  { level: 1, reserve: 4, sec: 30, ab: 5, cSegs: easy(8), walks: 4, plank: 20, bug: 6 },
  { level: 1, reserve: 4, sec: 45, ab: 6, cSegs: easy(9), walks: 5, plank: 20, bug: 6 },
  { level: 2, reserve: 3, sec: 60, ab: 7, cSegs: easy(10), walks: 5, plank: 25, bug: 8 },
  { level: 0, reserve: 4, sec: 60, ab: 6, cSegs: easy(8), walks: 5, plank: 20, bug: 6 },
  { level: 2, reserve: 3, sec: 90, ab: 7, cSegs: easy(11), walks: 6, plank: 30, bug: 8 },
  { level: 2, reserve: 3, sec: 90, ab: 7, cSegs: [[3, 0], ...rep(3, [1, 1], [2, 0])], walks: 6, plank: 30, bug: 8 },
  { level: 2, reserve: 3, sec: 120, ab: 7, cSegs: [[3, 0], ...rep(4, [1, 1], [1, 0])], walks: 7, plank: 35, bug: 8 },
  { level: 0, reserve: 4, sec: 90, ab: 7, cSegs: easy(10), walks: 6, plank: 30, bug: 6 },
  { level: 2, reserve: 2, sec: 120, ab: 7, cSegs: [[3, 0], ...rep(2, [2, 1], [2, 0])], walks: 7, plank: 40, bug: 10 },
  { level: 2, reserve: 2, sec: 120, ab: 7, cSegs: [[2, 0], ...rep(3, [2, 1], [1, 0])], walks: 8, plank: 40, bug: 10 },
  { level: 2, reserve: 2, sec: 120, ab: 7, cSegs: [[2, 0], ...rep(3, [2, 1], [1, 0])], walks: 8, plank: 45, bug: 10 },
  { level: 1, reserve: 3, sec: 120, ab: 8, cSegs: easy(8), walks: 8, plank: 45, bug: 8 },
];

// two: true = one dumbbell in each hand. min/max = rep range. hold = seconds instead of reps.
export const EXERCISES = {
  squat: { name: 'Goblet squat to bench', w: 20, min: 10, max: 15, tempo: '2 down, 1 pause, 1 up', cue: 'Hold one dumbbell at your chest. Sit back to the bench, then stand.', swap: 'sitstand' },
  flat: { name: 'Flat dumbbell press', w: 30, two: true, min: 10, max: 20, tempo: '2 down, 1 up', cue: 'Palms facing. Stop when upper arms are level with your body.', swap: 'floor' },
  incline: { name: 'Incline dumbbell press', w: 20, two: true, min: 10, max: 20, tempo: '2 down, 1 up', cue: 'Bench at 30 degrees, palms facing, pain-free range.', swap: 'floor' },
  floor: { name: 'Floor press', w: 20, two: true, min: 10, max: 20, tempo: '2 down, 1 pause, 1 up', cue: 'Lie on the floor, palms facing. Upper arms rest lightly, then press.', swap: 'pushup' },
  shoulder: { name: 'Seated shoulder press', w: 15, two: true, min: 10, max: 20, tempo: '2 down, 1 up', cue: 'Only if your PT cleared it and it is pain-free.', swap: 'floor' },
  row: { name: 'Chest-supported row', w: 20, two: true, min: 10, max: 20, tempo: '2 down, 1 up', cue: 'Bench at 30 degrees, chest on the pad, elbows low.', swap: 'onearm' },
  rdl: { name: 'Romanian deadlift', w: 20, two: true, min: 10, max: 15, tempo: '3 down, 1 up', cue: 'Push hips back, back flat, dumbbells close to your legs.', swap: 'bridge' },
  legpress: { name: 'Leg press', w: 20, step: 10, min: 12, max: 20, tempo: '2 down, 1 up', cue: 'Total weight. Never near a maximum effort.', swap: 'squat' },
  bridge: { name: 'Glute bridge', w: 20, min: 10, max: 15, tempo: '2 down, 1 pause, 1 up', cue: 'One dumbbell across your hips. Squeeze at the top.', swap: 'bwbridge' },
  fly: { name: 'Chest-supported reverse fly', w: 10, two: true, min: 10, max: 20, tempo: '2 down, 1 up', cue: 'Arms out to the sides, not above shoulder height.', swap: 'onearm' },
  triceps: { name: 'Lying triceps extension', w: 10, two: true, min: 10, max: 20, tempo: '2 down, 1 up', cue: 'Palms facing. Keep elbows still.', swap: null },
  curl: { name: 'Dumbbell curl', w: 30, two: true, min: 10, max: 20, tempo: '2 down, 1 up', cue: 'Elbows by your sides, no swinging.', swap: 'hammer' },
  plank: { name: 'Front plank', hold: true, weekly: 'plank', cue: 'Straight line, keep breathing.', swap: 'benchplank' },
  bug: { name: 'Dead bug', weekly: 'bug', tempo: '3 seconds per rep', cue: 'Reps on each side. Arms only as far back as comfortable.', swap: 'legbug' },
  // swaps
  sitstand: { name: 'Bodyweight sit-to-stand', body: true, min: 10, max: 15, cue: 'Stand up from the bench without using your hands.' },
  pushup: { name: 'Incline push-up', body: true, min: 10, max: 20, cue: 'Hands on the bench, pain-free depth.' },
  onearm: { name: 'One-arm row', key: 'row', w: 20, min: 10, max: 20, tempo: '2 down, 1 up', cue: 'One dumbbell. Same reps each side.' },
  bwbridge: { name: 'Bodyweight bridge', body: true, min: 10, max: 15, cue: 'Squeeze at the top for a second.' },
  hammer: { name: 'Hammer curl', key: 'curl', w: 30, two: true, min: 10, max: 20, tempo: '2 down, 1 up', cue: 'Palms facing each other.' },
  benchplank: { name: 'Plank, hands on bench', hold: true, weekly: 'plank', cue: 'Straight line, keep breathing.' },
  legbug: { name: 'Dead bug, legs only', weekly: 'bug', tempo: '3 seconds per rep', cue: 'Reps on each side. Arms stay still.' },
};

// Blocks of alternating exercises: [id, sets in a light week, sets at level 1, sets at level 2]
export const FULL = {
  A: [[['squat', 1, 2, 2], ['flat', 1, 2, 2]], [['row', 2, 2, 2], ['rdl', 1, 1, 2]], [['plank', 1, 1, 2]]],
  B: [[['incline', 1, 2, 2], ['row', 2, 2, 2]], [['legpress', 1, 2, 2], ['bug', 1, 1, 2]], [['rdl', 1, 1, 2]]],
  C: [[['row', 1, 2, 2], ['bridge', 1, 2, 2]], [['floor', 1, 1, 1], ['fly', 1, 1, 1]], [['triceps', 1, 1, 1], ['curl', 1, 1, 1]]],
};
export const SHORT = {
  A: ['squat', 'flat', 'row', 'rdl', 'row', 'rdl'],
  B: ['incline', 'row', 'incline', 'row', 'legpress', 'rdl'],
  C: ['row', 'bridge', 'row', 'bridge', 'floor', 'fly'],
};
export const MINIMUM = { A: ['squat', 'row'], B: ['legpress', 'row'], C: ['bridge', 'row'] };
export const PT_SLOT = { A: ['plank'], B: ['bug'], C: ['triceps', 'curl'] };
export const LIFT_LIMIT = { A: 18, B: 18, C: 14 };

export const BONUS = [[2, 6], [2, 8], [2, 10], [3, 8], [2, 13], [2, 15]]; // pieces x minutes

export const DEFAULT_LIMITS = { stopS: 180, stopD: 110, easyS: 160, easyD: 100, lowS: 100 };
