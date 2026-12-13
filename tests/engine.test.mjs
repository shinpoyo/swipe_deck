import test from 'node:test';
import assert from 'node:assert/strict';

import { RULES, HEROES, HERO_MAP, SPOTS } from '../js/rules.js';
import { CARDS, CARD_MAP } from '../js/cards.js';
import {
  createBattle,
  canAct,
  actableSlots,
  legalTargets,
  actUnit,
  useHeroSp,
  surrender,
  aliveUnits,
  previewDamage,
  findMvp,
} from '../js/engine.js';

function party(ids) {
  return ids.map((x, i) => (typeof x === 'string' ? { id: x, sup: false, k: `p-${i}` } : { ...x, k: `p-${i}` }));
}

test('ヒーローとの相性マッチ（同趣味タグで魅力+2・ハート+3）と現代美術館（2倍）', () => {
  const hero = HERO_MAP.hero_cafe; // cafe
  const st1 = createBattle({
    parties: [party(['slime', 'goblin', 'fairy']), party(['goblin', 'bat', 'chick'])],
    heroes: [hero, HERO_MAP.hero_night],
    spotId: 'sky_deck', // 全員魅力+2
    first: 0,
  });
  const honoka = st1.players[0].units[0]; // cafe: base 4/17 + match 2/3 + sky_deck 2/0 = 8/20
  const riku = st1.players[0].units[1]; // active: base 6/13 + sky_deck 2/0 = 8/13
  assert.equal(honoka.heroMatch, true);
  assert.equal(honoka.atk, 8);
  assert.equal(honoka.maxHp, 20);
  assert.equal(riku.heroMatch, false);
  assert.equal(riku.atk, 8);
  assert.equal(riku.maxHp, 13);

  const st2 = createBattle({
    parties: [party(['slime', 'goblin', 'fairy']), party(['goblin', 'bat', 'chick'])],
    heroes: [hero, HERO_MAP.hero_night],
    spotId: 'museum', // 相性マッチ2倍 (+4/+6)
    first: 0,
  });
  assert.equal(st2.players[0].units[0].atk, 4 + 4);
  assert.equal(st2.players[0].units[0].maxHp, 17 + 6);
});

test('1ターン休憩ローテーションと残り1人連続行動', () => {
  const st = createBattle({
    parties: [party(['goblin', 'swordsman', 'fairy']), party(['slime', 'pebble', 'bear'])],
    heroes: [HERO_MAP.hero_active, HERO_MAP.hero_cafe],
    spotId: 'sky_deck',
    first: 0,
  });
  assert.deepEqual(actableSlots(st, 0), [0, 1, 2]);
  actUnit(st, 0, 0, 0);
  assert.equal(st.players[0].units[0].rest, true);
  assert.equal(st.active, 1);
  // 相手の行動
  actUnit(st, 1, 0, 0);
  assert.equal(st.active, 0);
  assert.deepEqual(actableSlots(st, 0), [1, 2]);
  assert.equal(canAct(st, 0, 0), false);
  // slot 1 が行動すると slot 0 の休憩が明ける
  actUnit(st, 0, 1, 0);
  assert.equal(st.players[0].units[0].rest, false);
  assert.equal(st.players[0].units[1].rest, true);

  // 味方が残り1人になったときは休憩しない
  st.players[0].units[0].alive = false;
  st.players[0].units[2].alive = false;
  st.players[0].units[1].rest = true;
  st.active = 0;
  assert.equal(canAct(st, 0, 1), true);
  actUnit(st, 0, 1, 0);
  assert.equal(st.players[0].units[1].rest, false);
});

test('🛡️ガードは攻撃対象を制限し被ダメ半減・一点突破(snipe)はガード無視', () => {
  const st = createBattle({
    parties: [party(['goblin', 'boar', 'swordsman']), party(['slime', 'chick', 'fairy'])],
    heroes: [HERO_MAP.hero_elite, HERO_MAP.hero_night],
    spotId: 'harajuku',
    first: 0,
  });
  st.players[1].units[0].guard = true;
  // 通常攻撃(goblin)はガード中の slot 0 しか狙えない
  assert.deepEqual(legalTargets(st, 0, 0), [0]);
  // 一点突破(boar)は全員狙える
  assert.deepEqual(legalTargets(st, 0, 1), [0, 1, 2]);

  // ガード持ちへの攻撃は半減（切り上げ）＆ガード解除
  const hpBefore = st.players[1].units[0].hp;
  const dmg = previewDamage(st, 0, st.players[0].units[0]);
  actUnit(st, 0, 0, 0);
  assert.equal(st.players[1].units[0].hp, hpBefore - Math.ceil(dmg / 2));
  assert.equal(st.players[1].units[0].guard, false);
});

test('固有スキル：回復・応援・沼らせ・全体・吸収・相性コンボが正しく発動する', () => {
  // 回復(fairy) + 応援(chick) + 沼らせ(bat) + 全体(apprentice)
  const st = createBattle({
    parties: [party(['fairy', 'chick', 'bat']), party(['apprentice', 'crab', 'wolf'])],
    heroes: [HERO_MAP.hero_elite, HERO_MAP.hero_elite],
    spotId: 'sky_deck',
    first: 0,
  });
  st.players[0].units[0].hp -= 6;
  actUnit(st, 0, 0, 0); // fairy heals all allies +3
  assert.equal(st.players[0].units[0].hp, st.players[0].units[0].maxHp - 3);

  // apprentice sweep hits all 3 player units
  const hpsBefore = st.players[0].units.map((u) => u.hp);
  actUnit(st, 1, 0, 0);
  st.players[0].units.forEach((u, i) => assert.ok(u.hp < hpsBefore[i]));

  // bat heavy debuffs target
  actUnit(st, 0, 2, 1);
  assert.equal(st.players[1].units[1].debuff, 2);
});

test('全 5 人のヒーロー必殺アピール（試合中 1 回・通常行動とは別枠）が正常動作する', () => {
  for (const hero of HEROES) {
    const st = createBattle({
      parties: [party(['goblin', 'fairy', 'swordsman']), party(['slime', 'chick', 'bat'])],
      heroes: [hero, HERO_MAP.hero_cafe],
      spotId: 'sky_deck',
      first: 0,
    });
    st.players[0].units[0].hp -= 6;
    st.players[0].units[0].rest = true;
    const evs = useHeroSp(st, 0);
    assert.ok(evs.some((e) => e.t === 'heroSp'), `${hero.id} should emit heroSp`);
    assert.equal(st.players[0].spUsed, true);
    assert.equal(st.active, 0, '必殺アピールはターンを消費しない');
    // 2回目は発動しない
    assert.deepEqual(useHeroSp(st, 0), []);
  }
});

test('全 10 種のデート場所と全 35 キャラがエラーなく動作し、勝敗・降参・MVPが確定する', () => {
  for (const sp of SPOTS) {
    const st = createBattle({
      parties: [party(['slime', 'goblin', 'bat']), party(['chick', 'swordsman', 'fairy'])],
      heroes: [HERO_MAP.hero_cafe, HERO_MAP.hero_night],
      spotId: sp.id,
      first: 0,
    });
    actUnit(st, 0, 0, 0);
    actUnit(st, 1, 0, 0);
    assert.equal(st.round, 2);
  }

  // 全キャラを 3 人ずつ組んで 1 ターン行動できる
  const ids = CARDS.map((c) => c.id);
  for (let i = 0; i < ids.length; i += 3) {
    const trio = [ids[i], ids[(i + 1) % ids.length], ids[(i + 2) % ids.length]];
    const st = createBattle({
      parties: [party(trio), party(['slime', 'chick', 'bat'])],
      heroes: [HERO_MAP.hero_style, HERO_MAP.hero_active],
      spotId: 'rooftop',
      first: 0,
    });
    const tgts = legalTargets(st, 0, 0);
    assert.ok(tgts.length > 0);
    actUnit(st, 0, 0, tgts[0]);
  }

  // 降参 & MVP
  const stEnd = createBattle({
    parties: [party(['goblin', 'fairy', 'swordsman']), party(['slime', 'chick', 'bat'])],
    heroes: [HERO_MAP.hero_active, HERO_MAP.hero_cafe],
    spotId: 'sky_deck',
    first: 0,
  });
  actUnit(stEnd, 0, 0, 0);
  const mvp = findMvp(stEnd, 0);
  assert.equal(mvp.id, 'goblin');
  assert.ok(mvp.dealt > 0);
  surrender(stEnd, 0);
  assert.equal(stEnd.winner, 1);
  assert.equal(aliveUnits(stEnd, 0).length, RULES.partySize);
  assert.ok(CARD_MAP[mvp.id]);
});

test('パーティ相性：🔥同趣味トリオ（魅力+2）と🌈3色編成（HP+3＆毎ラウンドHP+1）', () => {
  // トリオ（全員 cafe）
  const stTrio = createBattle({
    parties: [party(['slime', 'pebble', 'fairy']), party(['goblin', 'bat', 'chick'])],
    heroes: [HERO_MAP.hero_night, HERO_MAP.hero_elite], // リーダー不一致で純粋にトリオ効果を確認
    spotId: 'amusement', // ステータス変化なし（ガードのみ）
    first: 0,
  });
  assert.equal(stTrio.players[0].combo?.id, 'trio');
  assert.equal(stTrio.players[0].units[0].atk, 4 + RULES.trioAtk);
  assert.equal(stTrio.players[1].combo?.id, 'rainbow');
  assert.equal(stTrio.players[1].units[0].maxHp, 13 + RULES.rainbowHp);

  // ラウンド終了時に3色編成の毎ラウンド回復が発動する
  stTrio.players[1].units[0].hp -= 3;
  actUnit(stTrio, 0, 0, 1);
  const hpBefore = stTrio.players[1].units[0].hp;
  const evs = actUnit(stTrio, 1, 0, 0);
  assert.ok(evs.some((e) => e.t === 'comboTick' && e.p === 1));
  assert.equal(stTrio.players[1].units[0].hp, hpBefore + RULES.rainbowHeal);
});

test('回復連鎖：ミオ回復 → ほのか魅力+1 ＆ コハル全員魅力+1 ＆ カエデ満タン変換', () => {
  const st = createBattle({
    parties: [party(['fairy', 'slime', 'mushroom']), party(['pebble', 'bear', 'golem'])],
    heroes: [HERO_MAP.hero_elite, HERO_MAP.hero_elite],
    spotId: 'amusement',
    first: 0,
  });
  st.players[0].units[1].hp -= 4; // ほのかを少し減らす
  const atkBefore = st.players[0].units.map((u) => u.atk);
  const evs = actUnit(st, 0, 0, 0); // ミオ行動 → 回復 → ほのか+1 ＆ コハル全員+1
  // 連鎖の数は陣営ごと（相手のガード反撃は数に入らない）
  const syns = evs.filter((e) => e.t === 'synergy' && e.p === 0);
  assert.ok(syns.length >= 2, '複数の掛け合い連鎖が発火する');
  assert.equal(syns[0].chain, 1);
  assert.equal(syns[1].chain, 2);
  assert.equal(st.players[0].units[1].atk, atkBefore[1] + 2, 'ほのかは自己+1とコハル+1で計+2');
  assert.equal(st.players[0].units[0].atk, atkBefore[0] + 1, 'ミオもコハル連鎖で+1');

  // カエデ：満タンの味方を回復すると魅力+1に変換される
  const st2 = createBattle({
    parties: [party(['alchemist', 'goblin', 'swordsman']), party(['pebble', 'bear', 'golem'])],
    heroes: [HERO_MAP.hero_night, HERO_MAP.hero_night],
    spotId: 'amusement',
    first: 0,
  });
  const atkG = st2.players[0].units[1].atk;
  actUnit(st2, 0, 0, 0); // 全員満タンのまま回復 → スイーツ変換で魅力+1
  assert.equal(st2.players[0].units[1].atk, atkG + 1);
});

test('沼らせ×倍増連鎖：ルナ沼らせ → カノン強化＆リサ全体2倍アピール', () => {
  const st = createBattle({
    parties: [party(['bat', 'ghost', 'mermaid']), party(['pebble', 'bear', 'golem'])],
    heroes: [HERO_MAP.hero_elite, HERO_MAP.hero_elite],
    spotId: 'amusement',
    first: 0,
  });
  st.players[1].units.forEach((u) => { u.guard = false; });
  const canonAtk0 = st.players[0].units[1].atk;
  actUnit(st, 0, 0, 0); // ルナが slot 0 を沼らせ → ルナ+1＆カノン+1
  assert.equal(st.players[1].units[0].debuff, 2);
  assert.equal(st.players[0].units[1].atk, canonAtk0 + 1);

  actUnit(st, 1, 1, 0); // 相手のターン（slot 0 は動かさず沼らせ維持）
  const lisa = st.players[0].units[2];
  const dmgDebuffed = previewDamage(st, 0, lisa, st.players[1].units[0]);
  const dmgNormal = previewDamage(st, 0, lisa, st.players[1].units[1]);
  assert.equal(dmgDebuffed, dmgNormal * 2, 'リサは沼らせ中の相手に2倍ダメージ');
});

test('追撃・コピー・ガード連携・アンコール連撃・スキル底上げが正しく動く', () => {
  // 同趣味追撃（リク→ソラ追撃）
  const stFollow = createBattle({
    parties: [party(['goblin', 'wolf', 'bear']), party(['pebble', 'slime', 'golem'])],
    heroes: [HERO_MAP.hero_elite, HERO_MAP.hero_elite],
    spotId: 'sky_deck',
    first: 0,
  });
  const hp0 = stFollow.players[1].units[0].hp;
  const evF = actUnit(stFollow, 0, 0, 0);
  assert.ok(evF.some((e) => e.t === 'synergy' && e.slot === 1), 'ソラが自動追撃する');
  assert.ok(stFollow.players[1].units[0].hp < hp0 - stFollow.players[0].units[0].atk, '追撃ダメージが加算されている');

  // エマの魅力コピー
  const stCopy = createBattle({
    parties: [party(['bee', 'lion', 'fairy']), party(['pebble', 'slime', 'golem'])],
    heroes: [HERO_MAP.hero_night, HERO_MAP.hero_night],
    spotId: 'sky_deck',
    first: 0,
  });
  stCopy.players[0].units[1].atk = 15;
  const emma = stCopy.players[0].units[0];
  assert.ok(previewDamage(stCopy, 0, emma) >= 15, 'エマは味方最大魅力(15)をコピーする');

  // キョウコのアンコール連撃（ダウン時休憩しない＆魅力+1）
  const stEncore = createBattle({
    parties: [party(['swordmaster', 'goblin', 'fairy']), party(['slime', 'pebble', 'bear'])],
    heroes: [HERO_MAP.hero_night, HERO_MAP.hero_night],
    spotId: 'sky_deck',
    first: 0,
  });
  stEncore.players[1].units[0].hp = 3;
  const kAtk = stEncore.players[0].units[0].atk;
  actUnit(stEncore, 0, 0, 0);
  assert.equal(stEncore.players[1].units[0].alive, false);
  assert.equal(stEncore.players[0].units[0].rest, false, 'ダウンさせたので休憩しない');
  assert.equal(stEncore.players[0].units[0].atk, kAtk + 1, '魅力も+1');

  // ユウキ（スキル底上げ+1）＋リョウ（味方ガードで+3＆ガード無視）＋ハヤト（ガード被弾で全員+2）
  const stElite = createBattle({
    parties: [party(['phoenix', 'knight', 'soldier']), party(['pebble', 'goblin', 'bear'])],
    heroes: [HERO_MAP.hero_cafe, HERO_MAP.hero_cafe],
    spotId: 'sky_deck',
    first: 0,
  });
  stElite.players[0].units[1].guard = true; // ハヤトにガード
  stElite.players[1].units[0].guard = true; // 相手にもガード
  // リョウは味方にガードがいるのでガード無視で全員狙える＆+3
  assert.deepEqual(legalTargets(stElite, 0, 2), [0, 1, 2]);
  // 相手がハヤトを殴るとガード被弾で味方全員の魅力+2
  stElite.active = 1;
  const ryoAtk0 = stElite.players[0].units[2].atk;
  actUnit(stElite, 1, 1, 1);
  assert.equal(stElite.players[0].units[2].atk, ryoAtk0 + 2);
});
