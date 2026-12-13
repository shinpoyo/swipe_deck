import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
const { load } = await import('../js/store.js');

test('こわれたセーブデータでも止まらずに読める', () => {
  mem.set('swipedeck.v3', JSON.stringify({
    beaten: 'mint',
    unlocked: ['witch', 'nai-card', 3],
    current: { heroId: 'hero_cafe', pool: [{ id: 'slime', k: 'a' }, { id: 'old-card', k: 'b' }, null], lastParty: ['a', 'b'] },
    saved: [{ heroId: 'old-hero', pool: [{ id: 'slime', k: 'x' }] }, 'broken'],
    run: { mode: 'challenge', phase: 'party', heroId: 'hero_cafe', stage: 1, pool: [{ id: 'slime', k: 'a' }], spotId: 'old-spot' },
  }));
  const s = load();
  assert.deepEqual(s.beaten, []);
  assert.deepEqual(s.unlocked, ['witch']);
  assert.deepEqual(s.current.pool.map((c) => c.id), ['slime']);
  assert.deepEqual(s.current.lastParty, ['a']);
  assert.equal(s.saved[0], null);
  assert.equal(s.saved[1], null);
  assert.equal(s.run.spotId, null);
  assert.equal(s.run.stage, 1);
});

test('JSON でないデータは空のセーブにもどる', () => {
  mem.set('swipedeck.v3', '{oops');
  const s = load();
  assert.equal(s.current, null);
  assert.deepEqual(s.beaten, []);
});

test('前の「対戦をはやく」の設定を、新しいスピードに引きつぐ', () => {
  mem.set('swipedeck.v3', JSON.stringify({ settings: { sound: false, fast: true } }));
  let s = load();
  assert.equal(s.settings.speed, 'fast');
  assert.equal(s.settings.sound, false);
  assert.equal('fast' in s.settings, false);

  mem.set('swipedeck.v3', JSON.stringify({ settings: { fast: false } }));
  assert.equal(load().settings.speed, 'slow');

  mem.set('swipedeck.v3', JSON.stringify({ settings: { speed: 'normal' } }));
  assert.equal(load().settings.speed, 'normal');

  mem.set('swipedeck.v3', JSON.stringify({ settings: { speed: 'warp' } }));
  assert.equal(load().settings.speed, 'slow');

  mem.delete('swipedeck.v3');
  assert.equal(load().settings.speed, 'slow');
});
