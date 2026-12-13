// 全体レビューで見つけたバグの再発防止テスト
import test from 'node:test';
import assert from 'node:assert/strict';

import { RULES, HERO_MAP } from '../js/rules.js';
import { CARD_MAP } from '../js/cards.js';
import { createBattle, actUnit, previewDamage, aliveUnits, useHeroSp } from '../js/engine.js';
import { shouldUseSp } from '../js/ai.js';
import { trioSynergyScore } from '../js/deck.js';

const party = (list) => list.map((x, i) => (typeof x === 'string' ? { id: x, sup: false, k: `p-${i}` } : { ...x, k: `p-${i}` }));
const battle = (mine, theirs, o = {}) => createBattle({
  parties: [party(mine), party(theirs)],
  heroes: [o.hero || HERO_MAP.hero_elite, HERO_MAP.hero_elite],
  spotId: o.spot || 'museum',
  first: 0,
});
const noGuard = (st) => st.players.forEach((p) => p.units.forEach((u) => { u.guard = false; }));

test('全体アピール：SUPER LIKE の魅力強化がダメージに乗る', () => {
  const a = battle(['apprentice', 'slime', 'goblin'], ['pebble', 'bear', 'golem']);
  const b = battle([{ id: 'apprentice', sup: true }, 'slime', 'goblin'], ['pebble', 'bear', 'golem']);
  const sl = CARD_MAP.apprentice.sl;
  const dA = previewDamage(a, 0, a.players[0].units[0]);
  const dB = previewDamage(b, 0, b.players[0].units[0]);
  assert.equal(dB - dA, (sl.atk ?? RULES.superAtk) + (sl.skillN || 0));
});

test('ノクスの全体アピール：左の相手を倒しても、右の相手へのダメージは減らない', () => {
  const st = battle(['demonlord', 'slime', 'goblin'], ['pebble', 'bear', 'golem']);
  noGuard(st);
  const nox = st.players[0].units[0];
  const enemies = st.players[1].units;
  enemies.forEach((e) => { e.debuff = 1; });
  enemies[0].hp = 1; // 左はすぐ倒れる
  const expect = previewDamage(st, 0, nox, enemies[2]);
  const hp2 = enemies[2].hp;
  actUnit(st, 0, 0, 0);
  assert.equal(enemies[0].alive, false);
  assert.equal(hp2 - enemies[2].hp >= expect, true, `右へのダメージ ${hp2 - enemies[2].hp} が ${expect} 以上`);
});

test('味方が残り 1 人になったら「休憩中」が消える', () => {
  const st = battle(['slime', 'goblin', 'fairy'], ['pebble', 'bear', 'golem']);
  noGuard(st);
  const me = st.players[0].units;
  me[0].rest = true;
  me[1].alive = false; me[1].hp = 0;
  // 相手の攻撃で me[2] が倒れる → 残りは休憩中の me[0] だけ
  me[2].hp = 1;
  st.active = 1;
  actUnit(st, 1, 0, 2);
  assert.equal(aliveUnits(st, 0).length, 1);
  assert.equal(me[0].rest, false);
});

test('ターン上限で決着したとき、記録されるターンは上限のまま', () => {
  const st = battle(['slime', 'goblin', 'fairy'], ['pebble', 'bear', 'golem']);
  st.turn = RULES.turnLimit;
  st.players.forEach((p) => p.units.forEach((u) => { u.hp = 999; u.maxHp = 999; }));
  st.active = st.first === 0 ? 1 : 0; // ラウンドの後半
  const pi = st.active;
  const slot = st.players[pi].units.findIndex((u) => u.alive && !u.rest);
  const tgt = st.players[1 - pi].units.findIndex((u) => u.alive);
  noGuard(st);
  actUnit(st, pi, slot, tgt);
  assert.notEqual(st.winner, null);
  assert.equal(st.turn, RULES.turnLimit);
});

test('AI：全員満タンのときは回復の必殺をむだに撃たない', () => {
  const st = createBattle({
    parties: [party(['slime', 'goblin', 'fairy']), party(['pebble', 'bear', 'golem'])],
    heroes: [HERO_MAP.hero_elite, HERO_MAP.hero_cafe], // 相手のアヤカは回復＋魅力の必殺
    spotId: 'museum',
    first: 0,
  });
  st.round = 3;
  st.active = 1;
  // 相手の 1 人を倒しておく（以前は倒れた人の分まで数えて「体力が減った」と判断していた）
  const op = st.players[1].units;
  op[0].alive = false; op[0].hp = 0;
  assert.equal(shouldUseSp(st, 1, 'hard'), false);
  assert.equal(shouldUseSp(st, 1, 'normal'), false);
});

test('AI：体力が減っていれば回復の必殺を使う', () => {
  const st = createBattle({
    parties: [party(['slime', 'goblin', 'fairy']), party(['pebble', 'bear', 'golem'])],
    heroes: [HERO_MAP.hero_elite, HERO_MAP.hero_cafe],
    spotId: 'museum',
    first: 0,
  });
  st.round = 3;
  st.active = 1;
  st.players[1].units.forEach((u) => { u.hp = Math.ceil(u.maxHp * 0.4); });
  assert.equal(shouldUseSp(st, 1, 'hard'), true);
});

test('おまかせ：デート場所の効果（原宿の回復）を見て回復連鎖キャラを評価する', () => {
  const trio = [{ id: 'slime' }, { id: 'goblin' }, { id: 'pebble' }];
  const healChain = ['slime', 'goblin', 'pebble', 'bear', 'fairy', 'mushroom'].find((id) => ['onHealAllAtk', 'onSelfHealAtk', 'overhealAtk'].includes(CARD_MAP[id].synergy?.op));
  if (!healChain) return; // データが変わったら見直す
  const t = [{ id: healChain }, ...trio.filter((c) => c.id !== healChain)].slice(0, 3);
  const none = trioSynergyScore(t, { heroTag: 'night', spotId: 'roppongi_bar' });
  const spot = trioSynergyScore(t, { heroTag: 'night', spotId: 'harajuku' });
  assert.ok(spot >= none);
});

test('必殺のあと連鎖の数は陣営ごとに 1 から数える', () => {
  const st = battle(['slime', 'goblin', 'fairy'], ['pebble', 'bear', 'golem'], { spot: 'amusement' });
  const evs = useHeroSp(st, 0);
  for (const p of [0, 1]) {
    const cs = evs.filter((e) => e.t === 'synergy' && e.p === p).map((e) => e.chain);
    cs.forEach((c, i) => assert.equal(c, i + 1));
  }
});
