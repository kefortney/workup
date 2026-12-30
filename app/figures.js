// Exercise diagrams, drawn from joint positions so every figure keeps the same proportions.
// Side view, facing right. x right, y down, floor at y = 112. Angles: 0 = right, 90 = up.
const LEN = { torso: 36, head: 12, upper: 17, fore: 16, thigh: 25, shin: 25 };
const rad = (a) => (a * Math.PI) / 180;
const along = ([x, y], a, l) => [x + Math.cos(rad(a)) * l, y - Math.sin(rad(a)) * l];
// Middle joint of a two-part limb. side picks which way the elbow or knee points.
export function joint(a, b, l1, l2, side) {
  const dx = b[0] - a[0]; const dy = b[1] - a[1]; const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const m = (l1 * l1 - l2 * l2 + d * d) / (2 * d); const h = Math.sqrt(Math.max(0, l1 * l1 - m * m)); const u = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
  return [a[0] + u[0] * m - u[1] * h * side, a[1] + u[1] * m + u[0] * h * side];
}
const f = (n) => Math.round(n * 10) / 10;
const path = (pts, c) => `<polyline class="${c}" points="${pts.map((p) => `${f(p[0])},${f(p[1])}`).join(' ')}"/>`;
const bell = ([x, y], t) => {
  if (t === 'o') return `<circle class="bell" cx="${x}" cy="${y}" r="6"/>`;
  const p = t === 'v' ? [[x, y - 7], [x, y + 7]] : [[x - 7, y], [x + 7, y]];
  return path(p, 'handle') + p.map(([a, b]) => (t === 'v' ? `<rect class="bell" x="${a - 5}" y="${b - 2.5}" width="10" height="5" rx="1.5"/>` : `<rect class="bell" x="${a - 2.5}" y="${b - 5}" width="5" height="10" rx="1.5"/>`)).join('');
};
export function limits(p) { // used by the tests: how far each hand and foot is from its shoulder or hip
  const s = along(p.hip, p.torso, LEN.torso); const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  return [[p.hand, s, LEN.upper + LEN.fore], [p.hand2, s, LEN.upper + LEN.fore], [p.foot, p.hip, LEN.thigh + LEN.shin], [p.foot2, p.hip, LEN.thigh + LEN.shin]].filter((x) => x[0]).map(([a, b, max]) => d(a, b) - max);
}
function person(p) {
  const s = along(p.hip, p.torso, LEN.torso); const h = along(s, p.head ?? p.torso, LEN.head);
  const leg = (ft, k, toe, c) => path([p.hip, joint(p.hip, ft, LEN.thigh, LEN.shin, k), ft, along(ft, toe, 8)], c);
  const arm = (hd, e, c) => { const pts = [s, joint(s, hd, LEN.upper, LEN.fore, e), hd]; return path(pts, 'halo') + path(pts, c); };
  return (p.foot2 ? leg(p.foot2, p.knee2 ?? p.knee ?? -1, p.toe2 ?? p.toe ?? 0, 'far') : '') + (p.hand2 ? arm(p.hand2, p.elbow2 ?? p.elbow ?? 1, 'far') : '')
    + path([p.hip, s], 'torso') + `<circle class="head" cx="${f(h[0])}" cy="${f(h[1])}" r="7.5"/>`
    + leg(p.foot, p.knee ?? -1, p.toe ?? 0, 'limb') + arm(p.hand, p.elbow ?? 1, 'limb') + (p.bell ? bell(p.bellAt || p.hand, p.bell) : '');
}
const line = (...pts) => path(pts, 'prop');
const FLAT = line([32, 81], [98, 81]) + line([42, 81], [42, 112]) + line([88, 81], [88, 112]);
const INCL = line([40, 58], [88, 86], [104, 86]) + line([60, 70], [60, 112]) + line([94, 86], [94, 112]);
const PRONE = line([48, 90], [92, 65]) + line([66, 80], [66, 112]) + line([50, 112], [84, 112]);
const SEAT = line([22, 86], [52, 86]) + line([28, 86], [28, 112]) + line([46, 86], [46, 112]);
const RIGHTBENCH = line([88, 84], [132, 84]) + line([96, 84], [96, 112]) + line([124, 84], [124, 112]);
const WALL = (x) => line([x, 6], [x, 112]);

const STAND = { hip: [62, 58.3], torso: 90, foot: [62, 108], knee: -1 };
const LIE = { hip: [88, 74], torso: 180, foot: [112, 108], knee: -1, elbow: 1 };
const LEAN = { hip: [86, 78], torso: 150, foot: [112, 108], knee: -1, elbow: 1 };
const FLOOR = { hip: [88, 105], torso: 180, foot: [110, 108], knee: -1, elbow: 1 };
const FACE = { hip: [46, 81], torso: 30, foot: [10, 106], knee: 1, toe: -60, elbow: 1 };
const BACK = { hip: [80, 105], torso: 180, knee: -1, elbow: -1 };
const HIGH = { hip: [69.7, 71.4], torso: 47.3, foot: [35.8, 108.1], knee: 1, toe: -40, elbow: 1 };
const LOWP = { ...HIGH, hip: [77, 80], torso: 34.4, hand: [98, 77], elbow: 1 };
// Looking from the front
const front = (l, r, x = '') => `${line([70, 78], [70, 112])}${line([54, 112], [86, 112])}<line class="torso" x1="60" x2="80" y1="68" y2="68"/>${path([[58, 66], ...l], 'limb')}${path([[82, 66], ...r], 'limb')}<circle class="head" cx="70" cy="58" r="8.5"/>${x}`;
const over = (pts) => path(pts, 'halo') + path(pts, 'limb');
const bust = (arms, x = '') => `${path([[62, 90], [60, 112]], 'limb')}${path([[78, 90], [80, 112]], 'limb')}${path([[70, 52], [70, 84]], 'torso wide')}<circle class="head" cx="70" cy="31" r="8.5"/>${arms}${x}`;
const CROSSED = over([[80, 49], [88, 66], [62, 58]]) + over([[60, 49], [52, 66], [78, 58]]);

const P = (label, props, pose) => ({ label, props, pose });
export const FIGURES = {
  squat: { poses: [P('Stand tall', SEAT, { ...STAND, hand: [73, 37], bell: 'v' }), P('Sit back to the bench', SEAT, { hip: [44, 80], torso: 68, foot: [64, 108], knee: -1, hand: [69, 60], bell: 'v' })],
    form: ['Whole foot stays on the floor', 'Knees point the same way as your toes'], avoid: 'Dropping onto the bench or rounding your back' },
  flat: { poses: [P('Lower with control', FLAT, { ...LIE, hand: [66, 57], bell: 'h' }), P('Press straight up', FLAT, { ...LIE, hand: [52, 42], bell: 'h' })],
    form: ['Feet flat, shoulder blades gently back', 'Stop when upper arms are level with your body'], avoid: 'Sinking into a deep stretch or flaring elbows wide' },
  incline: { poses: [P('Lower with control', INCL, { ...LEAN, hand: [66, 44], bell: 'h' }), P('Press straight up', INCL, { ...LEAN, hand: [55, 28], bell: 'h' })],
    form: ['Bench back at about 30 degrees', 'Forearms stay vertical'], avoid: 'Arching your lower back off the pad' },
  floor: { poses: [P('Upper arms touch the floor', '', { ...FLOOR, hand: [67, 90], bell: 'h' }), P('Press straight up', '', { ...FLOOR, hand: [52, 73], bell: 'h' })],
    form: ['Knees bent, feet flat', 'Pause with your upper arms resting lightly'], avoid: 'Bouncing your elbows off the floor' },
  shoulder: { poses: [P('Start at your shoulders', line([48, 34], [52, 86], [76, 86]) + line([64, 86], [64, 112]), { hip: [60, 80], torso: 94, foot: [84, 108], knee: -1, hand: [71, 39], elbow: 1, bell: 'h' }), P('Press overhead', line([48, 34], [52, 86], [76, 86]) + line([64, 86], [64, 112]), { hip: [60, 80], torso: 94, foot: [84, 108], knee: -1, hand: [64, 12], elbow: 1, bell: 'h' })],
    form: ['Only if your PT has cleared it', 'Ribs down, back against the pad'], avoid: 'Any pinching or pain at the top' },
  row: { poses: [P('Arms hang straight', PRONE, { ...FACE, hand: [79, 95], bell: 'h' }), P('Pull to your lower ribs', PRONE, { ...FACE, hand: [64, 80], bell: 'h' })],
    form: ['Chest stays on the pad', 'Elbows slide back, close to your sides'], avoid: 'Shrugging up toward your ears' },
  rdl: { poses: [P('Stand tall', '', { ...STAND, hand: [66, 54], bell: 'o' }), P('Push your hips back', '', { hip: [48, 62], torso: 20, foot: [62, 108], knee: -1, hand: [72, 80], bell: 'o' })],
    form: ['Knees bend a little, then stay put', 'Dumbbells slide close to your legs', 'Go down only until your hamstrings feel tight'], avoid: 'Rounding your back or turning it into a squat' },
  legpress: { note: 'Your bench attachment may look different.', poses: [P('Knees bent', line([12, 52], [38, 95], [62, 95]) + line([48, 95], [48, 112]) + line([78, 52], [78, 88]), { hip: [44, 87], torso: 125, foot: [76, 74], knee: -1, toe: 80, hand: [38, 87], elbow: -1 }), P('Press, knees stay soft', line([12, 52], [38, 95], [62, 95]) + line([48, 95], [48, 112]) + line([92, 48], [92, 84]), { hip: [44, 87], torso: 125, foot: [90, 72], knee: -1, toe: 80, hand: [38, 87], elbow: -1 })],
    form: ['Lower back stays on the pad', 'Push through your whole foot'], avoid: 'Locking your knees or holding your breath' },
  bridge: { poses: [P('Hips on the floor', '', { hip: [66, 105], torso: 180, foot: [90, 108], knee: -1, elbow: -1, hand: [58, 98], bell: 'o', bellAt: [64, 96] }), P('Squeeze and lift', '', { hip: [64, 86], torso: 211, head: 180, foot: [90, 108], knee: -1, elbow: -1, hand: [57, 82], bell: 'o', bellAt: [63, 77] })],
    form: ['Push through your heels', 'Shoulders, hips and knees make one line'], avoid: 'Arching your lower back at the top' },
  fly: { note: 'Seen from the front, lying chest-down on the bench.', poses: [P('Arms hang down', '', front([[55, 82], [55, 98]], [[85, 82], [85, 98]], bell([55, 98], 'o') + bell([85, 98], 'o'))), P('Open out to the sides', '', front([[41, 68], [25, 70]], [[99, 68], [115, 70]], bell([25, 70], 'o') + bell([115, 70], 'o')))],
    form: ['Elbows slightly bent the whole time', 'Stop at shoulder height'], avoid: 'Swinging the weights' },
  triceps: { poses: [P('Arms straight up', FLAT, { ...LIE, hand: [52, 42], elbow: 1, bell: 'h' }), P('Bend only at the elbow', FLAT, { ...LIE, hand: [38, 62], elbow: 1, bell: 'h' })],
    form: ['Upper arms stay still and vertical', 'Lower beside your head, slowly'], avoid: 'Letting your elbows drift or flare' },
  curl: { poses: [P('Arms straight', '', { ...STAND, hand: [64, 55], bell: 'o' }), P('Curl up', '', { ...STAND, hand: [76, 32], bell: 'o' })],
    form: ['Elbows stay by your sides', 'Lower all the way, slowly'], avoid: 'Leaning back or swinging' },
  plank: { poses: [P('Hold a straight line', '', { hip: [71, 95], torso: 8, foot: [21.6, 101.9], knee: 1, toe: -70, hand: [122, 108], elbow: 1 })],
    form: ['Elbows under your shoulders', 'Squeeze your glutes, keep breathing'], avoid: 'Sagging hips or a dropped head' },
  bug: { poses: [P('Knees over hips, arms up', '', { ...BACK, hand: [44, 73], foot: [104, 80], toe: 80 }), P('Opposite arm and leg out', '', { ...BACK, hand: [24, 79], hand2: [46, 73], foot2: [104, 80], toe2: 80, foot: [129.4, 98], toe: 70 })],
    form: ['Lower back stays pressed down', 'Move slowly, then switch sides'], avoid: 'Reaching so far that your back lifts' },
  sitstand: { poses: [P('Sit at the front edge', SEAT, { hip: [44, 80], torso: 72, foot: [62, 108], knee: -1, hand: [76, 66] }), P('Stand tall', SEAT, { ...STAND, hand: [88, 42] })],
    form: ['Lean forward, then push the floor away', 'Sit back down slowly'], avoid: 'Rocking for momentum' },
  pushup: { poses: [P('Body in one line', RIGHTBENCH, { ...HIGH, hand: [98, 77] }), P('Chest toward the bench', RIGHTBENCH, LOWP)],
    form: ['Hands just wider than your shoulders', 'Go only as low as feels fine'], avoid: 'Sagging hips' },
  onearm: { poses: [P('Arm hangs straight', RIGHTBENCH, { hip: [48, 62], torso: 14, foot: [54, 108], knee: -1, hand: [80, 85], bell: 'h', hand2: [98, 80], elbow2: 1 }), P('Pull to your hip', RIGHTBENCH, { hip: [48, 62], torso: 14, foot: [54, 108], knee: -1, hand: [66, 66], bell: 'h', hand2: [98, 80], elbow2: 1 })],
    form: ['Other hand on the bench, back flat', 'Elbow brushes your side'], avoid: 'Twisting your body to lift' },
  bwbridge: { poses: [P('Hips on the floor', '', { hip: [66, 105], torso: 180, foot: [90, 108], knee: -1, elbow: -1, hand: [62, 108] }), P('Squeeze and lift', '', { hip: [64, 86], torso: 211, head: 180, foot: [90, 108], knee: -1, elbow: -1, hand: [65, 109] })],
    form: ['Push through your heels', 'Pause for a second at the top'], avoid: 'Arching your lower back at the top' },
  hammer: { poses: [P('Arms straight', '', { ...STAND, hand: [64, 55], bell: 'h' }), P('Curl up, thumbs on top', '', { ...STAND, hand: [76, 32], bell: 'v' })],
    form: ['Palms face each other throughout', 'Elbows stay by your sides'], avoid: 'Leaning back or swinging' },
  benchplank: { poses: [P('Hold a straight line', RIGHTBENCH, { ...HIGH, hand: [98, 77] })],
    form: ['Hands under your shoulders', 'Squeeze your glutes, keep breathing'], avoid: 'Sagging hips' },
  legbug: { poses: [P('Knees over hips, arms up', '', { ...BACK, hand: [44, 73], foot: [104, 80], toe: 80 }), P('One leg out, arms still', '', { ...BACK, hand: [44, 73], foot2: [104, 80], toe2: 80, foot: [129.4, 98], toe: 70 })],
    form: ['Lower back stays pressed down', 'Move slowly, then switch legs'], avoid: 'Letting your back lift' },
  wallsit: { name: 'Wall-sit', poses: [P('Hold: a shallow bend', WALL(40), { hip: [48, 65.5], torso: 90, foot: [66, 108], knee: -1, hand: [58, 60] })],
    form: ['Back flat, shins vertical', 'Knees bent only a little, about 135 degrees'], avoid: 'Sliding down to a right angle, or holding your breath' },
  erg: { name: 'Rowing stroke', poses: [P('Legs push first', line([16, 98], [118, 98]) + line([20, 98], [20, 112]) + line([112, 98], [112, 112]) + line([102, 78], [108, 98]) + '<circle class="prop" cx="124" cy="84" r="11"/>' + path([[108, 60], [122, 74]], 'handle'), { hip: [66, 90], torso: 68, foot: [100, 90], knee: -1, toe: 60, hand: [108, 62], elbow: 1 }), P('Then lean back and pull', line([16, 98], [118, 98]) + line([20, 98], [20, 112]) + line([112, 98], [112, 112]) + line([102, 78], [108, 98]) + '<circle class="prop" cx="124" cy="84" r="11"/>' + path([[66, 72], [121, 74]], 'handle'), { hip: [52, 90], torso: 105, foot: [100, 90], knee: -1, toe: 60, hand: [58, 72], elbow: 1 })],
    form: ['Legs, then body, then arms', 'Coming back: arms, then body, then legs'], avoid: 'Rounding your back or gripping hard' },
  hipflexor: { name: 'Hip flexor stretch', poses: [P('Tuck your hips under', '', { hip: [64, 84], torso: 90, foot: [91, 108], knee: -1, foot2: [34, 109], knee2: -1, toe2: 180, hand: [80, 72], elbow: 1 })],
    form: ['Back knee on something soft', 'Feel it at the front of the back leg'], avoid: 'Leaning forward or arching your back' },
  hamstring: { name: 'Hamstring stretch', poses: [P('Strap around your foot', path([[88, 58], [66, 80]], 'handle'), { ...BACK, foot: [89, 58], toe: 100, foot2: [129, 107], toe2: 80, hand: [66, 82] })],
    form: ['Keep the knee a little soft', 'Pull gently until you feel a mild stretch'], avoid: 'Bouncing or lifting your hips' },
  calf: { name: 'Calf stretch', poses: [P('Knee over toes', WALL(104), { hip: [62, 66], torso: 78, foot: [84, 108], knee: -1, foot2: [36, 107], knee2: -1, hand: [101, 40], elbow: 1 })],
    form: ['Stretch the front leg', 'Front heel stays down'], avoid: 'Letting the heel lift' },
  turns: { name: 'Upper-back turns', note: 'Seen from the front.', poses: [P('Arms crossed', '', bust(CROSSED)), P('Turn slowly each way', '', bust(CROSSED, '<path class="arrow" d="M40 24Q70 0 100 24M40 24l1 -10M40 24l10 -1M100 24l-1 -10M100 24l-10 -1"/>'))],
    form: ['Hips stay facing forward', 'Turn only as far as is easy'], avoid: 'Forcing the end of the turn' },
  chest: { name: 'Doorway chest stretch', note: 'Seen from the front.', poses: [P('Forearm on the frame', line([30, 8], [30, 112]), bust(over([[60, 50], [38, 52], [36, 30]]) + over([[80, 49], [90, 66], [87, 84]])))],
    form: ['Only if your PT has cleared it', 'Step through gently until you feel a mild stretch'], avoid: 'Pushing into shoulder pain' },
};
export function figure(id) {
  const g = FIGURES[id]; if (!g) return '';
  const two = g.poses.length > 1;
  return `<figure class="fig"><svg viewBox="0 0 ${two ? 290 : 145} 118" role="img" aria-label="${g.poses.map((p) => p.label).join(', then ')}">${g.poses.map((p, i) => `<g transform="translate(${i * 145} 0)"><line class="floor" x1="4" x2="138" y1="114" y2="114"/>${p.props}${typeof p.pose === 'string' ? p.pose : person(p.pose)}</g>`).join('')}</svg>
    <figcaption>${g.poses.map((p, i) => `<span>${two ? `<b>${i + 1}</b> ` : ''}${p.label}</span>`).join('')}</figcaption></figure>`;
}
// Small picture for lists: the working position only.
export function thumb(id) {
  const g = FIGURES[id]; if (!g) return '<span class="thumb"></span>';
  const p = g.poses[g.poses.length - 1];
  return `<span class="thumb fig"><svg viewBox="0 0 145 118" aria-hidden="true"><line class="floor" x1="4" x2="138" y1="114" y2="114"/>${p.props}${typeof p.pose === 'string' ? p.pose : person(p.pose)}</svg></span>`;
}
export const formNotes = (id) => { const g = FIGURES[id]; return g ? `<ul class="form">${g.form.map((x) => `<li>${x}</li>`).join('')}<li><b>Avoid:</b> ${g.avoid.charAt(0).toLowerCase()}${g.avoid.slice(1)}</li></ul>${g.note ? `<p class="muted">${g.note}</p>` : ''}` : ''; };
