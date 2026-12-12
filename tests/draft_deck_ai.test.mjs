import test from 'node:test';
import assert from 'node:assert/strict';

import { RULES, DRAFT, BONUS_DRAFT, HEROES, SPOTS } from '../js/rules.js';
import { COLLECTIBLE, CARD_MAP, cardStats } from '../js/cards.js';
import { CPUS, cpuParty, cpuLeader } from '../js/cpus.js';
import { createDraft, current, decide, undo, canSuper } from '../js/draft.js';
import { autoParty, buildParty, partyCombo } from '../js/deck.js';
import { createBattle, actUnit, useHeroSp } from '../js/engine.js';
import { chooseMove } from '../js/ai.js';
import { describe, superText } from '../js/text.js';
import { mulberry32 } from '../js/util.js';

test('10人スワイプ：同じseedなら同じ順、重複キャラなし、上限6人・SUPER 1回・もどす2回', () => {
  const a = createDraft(DRAFT, { seed: 202604, heroTag: 'cafe' });
  const b = createDraft(DRAFT, { seed: 202604, heroTag: 'cafe' });
  assert.deepEqual(a.cards.map((x) => x.id), b.cards.map((x) => x.id));
  assert.equal(a.cards.length, DRAFT.size);
  assert.equal(new Set(a.cards.map((x) => x.id)).size, DRAFT.size, '10人すべて異なるプロフィール');

  // SUPER 1回 + LIKE 5回で maxPicks(6) 到達
  assert.equal(canSuper(a), true);
  decide(a, 'super');
  assert.equal(canSuper(a), false);
  for (let i = 0; i < 5; i++) decide(a, 'like');
  assert.equal(a.picks.length, DRAFT.maxPicks);
  assert.equal(a.done, true);

  // Undo で 1 つ戻せる
  const c = createDraft(DRAFT, { seed: 99, heroTag: 'night' });
  const firstId = current(c).id;
  decide(c, 'super');
  assert.equal(c.supers, 0);
  undo(c);
  assert.equal(current(c).id, firstId);
  assert.equal(c.supers, 1);
  assert.equal(c.undos, DRAFT.undos - 1);
});

test('ボーナス出会いはすでに持っている人を避ける＆報酬キャラは解放まで出ない', () => {
  const rewardIds = new Set(COLLECTIBLE.filter((c) => c.reward).map((c) => c.id));
  for (let s = 1; s <= 15; s++) {
    const d = createDraft(DRAFT, { seed: s, unlocked: [] });
    for (const c of d.cards) assert.equal(rewardIds.has(c.id), false);
  }
  const owned = [{ id: 'slime' }, { id: 'goblin' }, { id: 'fairy' }];
  const bd = createDraft(BONUS_DRAFT, { seed: 123, owned });
  assert.equal(bd.cards.length, BONUS_DRAFT.size);
  for (const c of bd.cards) assert.equal(owned.some((o) => o.id === c.id), false);
});

test('おまかせ3人選出と新人タロウ補充', () => {
  const pool = [
    { id: 'slime', sup: false, k: 'a' },
    { id: 'goblin', sup: false, k: 'b' },
    { id: 'fairy', sup: true, k: 'c' },
    { id: 'bat', sup: false, k: 'd' },
    { id: 'swordsman', sup: false, k: 'e' },
  ];
  const keys = autoParty(pool, { heroTag: 'cafe', spotId: 'daikanyama_cafe' });
  assert.equal(keys.length, RULES.partySize);
  assert.ok(keys.includes('c'), 'SUPER LIKE かつ相性◎のミオが優先される');
  assert.ok(keys.includes('a'), 'カフェ相性のほのかも選ばれる');

  const short = buildParty(pool.slice(0, 1), ['a']);
  assert.equal(short.length, RULES.partySize);
  assert.equal(short.filter((x) => x.filler).length, 2);
});

test('全キャラ・全ライバル・全ヒーローのデータ整合性チェック', () => {
  assert.equal(HEROES.length, 5);
  for (const c of COLLECTIBLE) {
    assert.ok(c.name && c.quote && c.art?.img && c.tag && c.atk > 0 && c.hp > 0);
    const d = describe(c.id, false);
    assert.ok(d.badge && d.line);
    assert.ok(d.synLine && d.synLine.length > 0, `${c.id} has synergy text`);
    assert.ok(superText(c.id).includes('魅力'));
    const sup = cardStats(c.id, true);
    assert.ok(sup.atk > c.atk && sup.hp > c.hp);
    if (c.sl?.skillN) assert.equal(sup.skill.n, c.skill.n + c.sl.skillN, `${c.id} super skillN`);
    if (c.sl?.synN) assert.equal(sup.synergy.n, c.synergy.n + c.sl.synN, `${c.id} super synN`);
  }
  assert.equal(partyCombo([{ id: 'slime' }, { id: 'pebble' }, { id: 'fairy' }])?.id, 'trio');
  assert.equal(partyCombo([{ id: 'slime' }, { id: 'goblin' }, { id: 'bat' }])?.id, 'rainbow');
  assert.equal(partyCombo([{ id: 'slime' }, { id: 'pebble' }, { id: 'goblin' }]), null);
  for (const cpu of CPUS) {
    const p = cpuParty(cpu);
    assert.equal(p.length, RULES.partySize);
    for (const m of p) assert.ok(CARD_MAP[m.id], `${cpu.id} missing ${m.id}`);
    assert.ok(CARD_MAP[cpu.reward], `${cpu.id} reward missing`);
  }
});

test('AI どうしの 3人パーティ対戦が最後まで確実に決着する（50 試合）', () => {
  const rnd = mulberry32(424242);
  for (let g = 0; g < 50; g++) {
    const hero = HEROES[g % HEROES.length];
    const cpu = CPUS[g % CPUS.length];
    const d = createDraft(DRAFT, { seed: g + 100, heroTag: hero.tag });
    while (!d.done) decide(d, canSuper(d) && d.index === 2 ? 'super' : 'like');
    const spotId = SPOTS[g % SPOTS.length].id;
    const myKeys = autoParty(d.picks, { heroTag: hero.tag, spotId });
    const st = createBattle({
      parties: [buildParty(d.picks, myKeys), cpuParty(cpu)],
      heroes: [hero, cpuLeader(cpu)],
      spotId,
      first: g % 2,
      rnd,
    });
    for (let guard = 0; guard < 40 && st.winner === null; guard++) {
      const pi = st.active;
      const mv = chooseMove(st, pi, pi === 0 ? 'normal' : cpu.level, rnd);
      if (mv.useSp) useHeroSp(st, pi);
      if (st.winner !== null) break;
      assert.ok(mv.slot !== null && mv.target !== null);
      actUnit(st, pi, mv.slot, mv.target);
    }
    assert.ok(st.winner === 0 || st.winner === 1 || st.winner === 'draw', `game ${g} ended`);
  }
});

test('オートバトル用 AI：allowSp:false で必殺を勝手に使わず最適行動を返す', () => {
  const rnd = mulberry32(777);
  const st = createBattle({
    parties: [
      [{ id: 'bat', sup: false, k: 'a' }, { id: 'ghost', sup: false, k: 'b' }, { id: 'mermaid', sup: false, k: 'c' }],
      cpuParty(CPUS[0]),
    ],
    heroes: [HEROES[1], cpuLeader(CPUS[0])],
    spotId: 'roppongi_bar',
    first: 0,
    rnd,
  });
  st.round = 4; // 本来なら必殺を使うラウンドでも allowSp:false なら使わない
  const mv = chooseMove(st, 0, 'hard', rnd, { allowSp: false });
  assert.equal(mv.useSp, false);
  assert.ok(mv.slot !== null && mv.target !== null);
});
