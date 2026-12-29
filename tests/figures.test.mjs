import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { EXERCISES } from '../app/plan.js';
import { FIGURES, limits, figure } from '../app/figures.js';

test('every exercise has a diagram and form tips', () => {
  for (const id of Object.keys(EXERCISES)) { assert.ok(FIGURES[id], id); assert.ok(FIGURES[id].form.length && FIGURES[id].avoid, id); assert.match(figure(id), /<svg/); }
});
test('no arm or leg is stretched past its length', () => {
  for (const [id, g] of Object.entries(FIGURES)) for (const p of g.poses) if (typeof p.pose !== 'string') for (const over of limits(p.pose)) assert.ok(over < 0.7, `${id} ${p.label}: ${over}`);
});
test('every app file is available offline', () => {
  const sw = readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');
  for (const f of readdirSync(new URL('../app', import.meta.url))) if (f !== 'sw.js') assert.ok(sw.includes(`'${f}'`), f);
});
