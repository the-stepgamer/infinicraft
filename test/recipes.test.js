import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { key, buildIndex } from '../src/recipes.js';

const d = JSON.parse(readFileSync(new URL('../data/recipes.json', import.meta.url)));

test('no duplicate combinations', () => assert.equal(buildIndex(d.recipes).size, d.recipes.length));

test('every element is reachable', () => {
  const have = new Set(d.base);
  for (let grew = true; grew;) {
    grew = false;
    for (const [a, b, r] of d.recipes)
      if (have.has(a) && have.has(b) && !have.has(r)) { have.add(r); grew = true; }
  }
  assert.deepEqual(Object.keys(d.elements).filter(e => !have.has(e)), []);
});

test('order does not matter', () => assert.equal(key('Fire', 'Water'), key('Water', 'Fire')));
