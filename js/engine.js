// 4人パーティ（リーダー応援枠＋3人デートメンバー）シンプル対戦エンジン（DOM 依存なし）
//
// ルール：
//   ・味方3人 vs 相手3人。各サイドにリーダーが応援枠としてつく
//   ・リーダーと同じ趣味タグの味方は「💖 相性マッチ」で魅力+2・ハート+3（現代美術館なら2倍）
//   ・3人の趣味タグが全員一致で「🔥トリオ（全員魅力+2）」、全員バラバラで「🌈3色編成（全員HP+4・毎ラウンド魅力+1）」
//   ・自分のターン：行動できるメンバー1人を選んで相手1人（または全体）にアピール＆スキル発動
//   ・スキルや回復・沼らせ・ガードに反応して、味方同士の「掛け合い連鎖」が左から順に発火する！
//   ・行動したメンバーは次ターンだけ「ひとやすみ（休憩）」※残り1人なら連続行動OK
//   ・試合中1回だけ、自分のターンにリーダーの「★ 必殺アピール」を追加行動として発動できる
//   ・相手3人のハートを全員0にしたら勝ち！

import { RULES, SPOTS, SPOT_MAP } from './rules.js';
import { effectiveStats, partyCombo } from './deck.js';
import { clone } from './util.js';
import { CARD_MAP } from './cards.js';

const SLOTS = [0, 1, 2];
const CHAIN_LIMIT = 16;

function emit(st, e) {
  st.ev.push(e);
}

function flush(st) {
  const out = st.ev;
  st.ev = [];
  return out;
}

export function aliveUnits(st, pi) {
  return st.players[pi].units.filter((u) => u.alive);
}

export function snapUnit(u) {
  return {
    uid: u.uid,
    k: u.k,
    id: u.id,
    sup: !!u.sup,
    owner: u.owner,
    slot: u.slot,
    name: u.name,
    tag: u.tag,
    atk: u.atk,
    baseAtk: u.baseAtk,
    hp: u.hp,
    maxHp: u.maxHp,
    skill: { ...u.skill },
    synergy: u.synergy ? { ...u.synergy } : null,
    guard: !!u.guard,
    debuff: u.debuff,
    rest: !!u.rest,
    alive: !!u.alive,
    heroMatch: !!u.heroMatch,
    spotMatch: !!u.spotMatch,
    dealt: u.dealt,
  };
}

/** 場にいる味方の「スキル数値底上げ（ユウキなど）」の合計 */
export function skillAmpOf(st, pi) {
  let amp = 0;
  for (const a of aliveUnits(st, pi)) {
    if (a.synergy?.op === 'skillAmp') amp += a.synergy.n || 1;
  }
  return amp;
}

/** 味方の応援強化（レオなど）の合計 */
function boostPlusOf(st, pi) {
  let plus = 0;
  for (const a of aliveUnits(st, pi)) {
    if (a.synergy?.op === 'boostPlus') plus += a.synergy.n || 1;
  }
  return plus;
}

/**
 * 対戦を作る
 * @param {object} o
 * @param {Array<Array<{id,sup,k}>>} o.parties [自分3人, 相手3人]
 * @param {Array<object>} o.heroes [自分のリーダー, 相手リーダー]
 * @param {string} [o.spotId] デート場所ID（省略時ランダム）
 * @param {number} [o.first] 先攻（0 か 1）
 * @param {Function} [o.rnd]
 */
export function createBattle({ parties, heroes, spotId = null, first = 0, rnd = Math.random }) {
  const chosenSpot = spotId && SPOT_MAP[spotId] ? spotId : SPOTS[Math.floor(rnd() * SPOTS.length)].id;
  let uid = 1;

  const players = [0, 1].map((pi) => {
    const hero = heroes[pi];
    const trio = parties[pi].slice(0, RULES.partySize);
    const combo = partyCombo(trio);
    const units = trio.map((c, slot) => {
      const eff = effectiveStats(c.id, c.sup, {
        heroTag: hero?.tag || null,
        spotId: chosenSpot,
        comboId: combo?.id || null,
      });
      return {
        uid: uid++,
        k: c.k || `u-${pi}-${slot}`,
        id: eff.id,
        sup: !!c.sup,
        owner: pi,
        slot,
        name: eff.name,
        tag: eff.tag,
        // 全体アピールの「上乗せ」計算用。SUPER LIKE の強化も上乗せに入るよう、強化前のカードの魅力を持つ
        cardAtk: CARD_MAP[eff.id]?.atk ?? eff.baseAtk,
        baseAtk: eff.atk,
        atk: eff.atk,
        maxHp: eff.hp,
        hp: eff.hp,
        skill: { ...eff.skill },
        synergy: eff.synergy ? { ...eff.synergy } : null,
        guard: !!eff.guard,
        debuff: 0,
        rest: false,
        alive: true,
        heroMatch: !!eff.heroMatch,
        spotMatch: !!eff.spotMatch,
        dealt: 0,
        filler: !!c.filler,
      };
    });
    return {
      hero: clone(hero),
      combo: combo ? { ...combo } : null,
      spUsed: false,
      units,
    };
  });

  return {
    spotId: chosenSpot,
    turn: 1,
    round: 1,
    active: first,
    first,
    winner: null,
    chain: 0,
    chainBy: [0, 0],
    chainGuard: 0,
    players,
    ev: [],
    stats: [0, 1].map(() => ({ dealt: 0, healed: 0, actions: 0, spUsed: false, chains: 0 })),
  };
}

/** このメンバーがいま行動できるか */
export function canAct(st, pi, slot) {
  if (st.winner !== null || st.active !== pi) return false;
  const u = st.players[pi].units[slot];
  if (!u || !u.alive) return false;
  if (u.rest && aliveUnits(st, pi).length > 1) return false;
  return true;
}

/** 行動できる味方スロット一覧 */
export function actableSlots(st, pi) {
  return SLOTS.filter((slot) => canAct(st, pi, slot));
}

function hasGuardIgnore(st, pi, u) {
  if (u.skill.op === 'snipe') return true;
  if (u.synergy?.op === 'withGuardBonus' && aliveUnits(st, pi).some((a) => a.guard)) return true;
  return false;
}

/** 指定メンバーがねらえる相手スロット一覧（ガード持ちがいれば優先、貫通・全体・ガード連携は無視） */
export function legalTargets(st, pi, slot) {
  if (!canAct(st, pi, slot)) return [];
  const u = st.players[pi].units[slot];
  const enemies = aliveUnits(st, 1 - pi);
  if (!enemies.length) return [];
  if (u.skill.op === 'sweep' || hasGuardIgnore(st, pi, u)) {
    return enemies.map((e) => e.slot);
  }
  const guarded = enemies.filter((e) => e.guard);
  return (guarded.length ? guarded : enemies).map((e) => e.slot);
}

/** 相性コンボが発動中か（リーダーか他の生存味方に同じ趣味タグがいる） */
export function hasComboBuddy(st, pi, u) {
  if (st.players[pi].hero?.tag === u.tag) return true;
  return st.players[pi].units.some((o) => o !== u && o.alive && o.tag === u.tag);
}

/** 実効ダメージ計算（UIプレビュー＆実行共通。target を渡すと沼らせ倍率も反映） */
export function previewDamage(st, pi, u, target = null) {
  const deb = u.debuff || 0;
  const amp = skillAmpOf(st, pi);
  let effAtk = u.atk;
  if (u.synergy?.op === 'copyMaxAtk') {
    for (const a of aliveUnits(st, pi)) if (a.atk > effAtk) effAtk = a.atk;
  }

  let dmg;
  if (u.skill.op === 'sweep') {
    const bonus = effAtk - u.cardAtk;
    let base = (u.skill.n || 3) + amp + bonus;
    if (u.synergy?.op === 'highHpSweep' && u.hp * 2 >= u.maxHp) {
      base += u.synergy.n || 2;
    }
    if (u.synergy?.op === 'perDebuffAtk') {
      const debCnt = aliveUnits(st, 1 - pi).filter((e) => e.debuff > 0).length;
      base += debCnt * (u.synergy.n || 2);
    }
    dmg = Math.max(1, base - deb);
  } else {
    let base = effAtk;
    if (u.skill.op === 'combo' && hasComboBuddy(st, pi, u)) base += (u.skill.n || 0) + amp;
    if (u.skill.op === 'snipe') base += (u.skill.n || 0) + amp;
    if (u.synergy?.op === 'onRestAtk' && aliveUnits(st, pi).some((a) => a !== u && a.rest)) {
      base += u.synergy.n || 3;
    }
    if (u.synergy?.op === 'withGuardBonus' && aliveUnits(st, pi).some((a) => a.guard)) {
      base += u.synergy.n || 3;
    }
    dmg = Math.max(1, base - deb);
  }

  if (target && target.debuff > 0 && u.synergy?.op === 'debuffMult') {
    dmg = Math.max(1, Math.ceil(dmg * (u.synergy.mult || 1.5)));
  }
  return dmg;
}

/** 掛け合い連鎖の発動を記録・通知 */
function emitChain(st, u, label) {
  if (st.chainGuard >= CHAIN_LIMIT) return false;
  // 連鎖の数は陣営ごとに数える（相手のガード反撃が自分の連鎖数に混ざらないように）
  if (!Array.isArray(st.chainBy)) st.chainBy = [0, 0];
  st.chainBy[u.owner]++;
  st.chain = st.chainBy[u.owner];
  st.chainGuard++;
  st.stats[u.owner].chains++;
  emit(st, { t: 'synergy', p: u.owner, slot: u.slot, name: u.name, label, chain: st.chain });
  return true;
}

function dealDamage(st, attacker, target, rawDmg, { ignoreGuard = false } = {}) {
  if (!target || !target.alive) return { dealt: 0, ko: false, guarded: false };
  let dmg = Math.max(1, rawDmg);
  let guarded = false;
  if (target.guard && !ignoreGuard) {
    dmg = Math.max(1, Math.ceil(dmg / 2));
    target.guard = false;
    guarded = true;
    emit(st, { t: 'guardBreak', p: target.owner, slot: target.slot });
  }
  target.hp = Math.max(0, target.hp - dmg);
  if (attacker) {
    attacker.dealt += dmg;
    st.stats[attacker.owner].dealt += dmg;
  } else {
    st.stats[1 - target.owner].dealt += dmg;
  }
  emit(st, { t: 'damage', p: target.owner, slot: target.slot, n: dmg, hp: target.hp, maxHp: target.maxHp, guarded });

  let ko = false;
  if (target.hp <= 0) {
    target.alive = false;
    target.guard = false;
    target.rest = false;
    target.debuff = 0;
    ko = true;
    emit(st, { t: 'ko', p: target.owner, slot: target.slot, name: target.name });
    // 残り 1 人になったら休憩はなし（休憩中の表示も消す）
    const left = aliveUnits(st, target.owner);
    if (left.length === 1) left[0].rest = false;
  }

  // ガードで受けたときの掛け合い（ダイチ・ハヤト）
  if (guarded && target.alive && target.synergy?.op === 'onGuardHitBuff') {
    if (emitChain(st, target, 'かばい応援！')) {
      const n = target.synergy.n || 1;
      buffBatch(st, target.owner, aliveUnits(st, target.owner).map((a) => ({ u: a, n })));
    }
  }

  return { dealt: dmg, ko, guarded };
}

function applyBuffRaw(st, u, n) {
  if (!u || !u.alive || n <= 0) return false;
  u.atk += n;
  emit(st, { t: 'buff', p: u.owner, slot: u.slot, n, atk: u.atk });
  return true;
}

/** 魅力アップをまとめて適用し、注目アップ・応援いやし等の掛け合いを連鎖させる */
function buffBatch(st, pi, entries, { isBoostSkill = false } = {}) {
  const buffed = [];
  for (const { u, n } of entries) {
    if (applyBuffRaw(st, u, n)) buffed.push(u);
  }
  if (!buffed.length || st.chainGuard >= CHAIN_LIMIT) return;

  // 他の味方が魅力アップしたときの掛け合い（ミナト）。自分への上乗せは applyBuffRaw なので、ここから先へは連鎖しない
  for (const a of aliveUnits(st, pi)) {
    if (a.synergy?.op === 'onBuffSelf' && buffed.some((b) => b !== a)) {
      if (emitChain(st, a, '注目アップ！')) {
        applyBuffRaw(st, a, a.synergy.n || 1);
      }
    }
  }

  // 応援スキルを使ったときの掛け合い（ユウト・ミント：味方全員回復 → さらに回復連鎖へ！）
  if (isBoostSkill) {
    for (const a of aliveUnits(st, pi)) {
      if (a.synergy?.op === 'onAllyBoostHeal') {
        if (emitChain(st, a, '応援いやし！')) {
          const healN = a.synergy.n || 2;
          healBatch(st, pi, aliveUnits(st, pi).map((x) => ({ u: x, n: healN })));
        }
      }
    }
  }
}

/** 回復をまとめて適用し、回復連鎖・満タン変換を発火させる */
function healBatch(st, pi, entries) {
  const healed = [];
  const overhealed = [];
  for (const { u, n } of entries) {
    if (!u || !u.alive || n <= 0) continue;
    const before = u.hp;
    if (before >= u.maxHp) {
      overhealed.push(u);
      continue;
    }
    u.hp = Math.min(u.maxHp, u.hp + n);
    const diff = u.hp - before;
    if (diff > 0) {
      st.stats[pi].healed += diff;
      emit(st, { t: 'heal', p: u.owner, slot: u.slot, n: diff, hp: u.hp, maxHp: u.maxHp });
      healed.push(u);
    }
  }
  if ((!healed.length && !overhealed.length) || st.chainGuard >= CHAIN_LIMIT) return;

  const touched = new Set([...healed, ...overhealed]);
  for (const a of aliveUnits(st, pi)) {
    const sy = a.synergy;
    if (!sy) continue;
    if (sy.op === 'onSelfHealAtk' && touched.has(a)) {
      if (emitChain(st, a, 'いやしパワー！')) {
        buffBatch(st, pi, [{ u: a, n: sy.n || 1 }]);
      }
    } else if (sy.op === 'overhealAtk' && overhealed.includes(a)) {
      if (emitChain(st, a, '満タン変換！')) {
        buffBatch(st, pi, [{ u: a, n: sy.n || 2 }]);
      }
    } else if (sy.op === 'overhealAllAtk' && overhealed.length > 0) {
      if (emitChain(st, a, 'スイーツ変換！')) {
        const n = sy.n || 1;
        buffBatch(st, pi, overhealed.filter((x) => x.alive).map((x) => ({ u: x, n })));
      }
    } else if (sy.op === 'onHealAllAtk') {
      if (emitChain(st, a, 'いやし連鎖！')) {
        const n = sy.n || 1;
        buffBatch(st, pi, aliveUnits(st, pi).map((x) => ({ u: x, n })));
      }
    }
  }
}

/** 沼らせ（デバフ）を適用し、沼らせ連動の掛け合いを発火させる */
function debuffBatch(st, actorPi, targets, n) {
  if (n <= 0) return { anyKo: false };
  const applied = [];
  for (const t of targets) {
    if (!t || !t.alive) continue;
    t.debuff += n;
    emit(st, { t: 'debuff', p: t.owner, slot: t.slot, n, debuff: t.debuff });
    applied.push(t);
  }
  let anyKo = false;
  if (!applied.length || st.chainGuard >= CHAIN_LIMIT) return { anyKo };

  for (const a of aliveUnits(st, actorPi)) {
    const sy = a.synergy;
    if (!sy) continue;
    if (sy.op === 'onDebuffSelf') {
      if (emitChain(st, a, '沼らせブースト！')) {
        if (sy.atk) buffBatch(st, actorPi, [{ u: a, n: sy.atk }]);
        if (sy.heal) healBatch(st, actorPi, [{ u: a, n: sy.heal }]);
      }
    } else if (sy.op === 'onDebuffFollow') {
      const tgt = applied.find((t) => t.alive) || aliveUnits(st, 1 - actorPi)[0];
      if (tgt && emitChain(st, a, '沼らせ追撃！')) {
        const res = dealDamage(st, a, tgt, sy.n || 2, { ignoreGuard: true });
        if (res.ko) anyKo = true;
      }
    }
  }
  return { anyKo };
}

function checkWin(st) {
  if (st.winner !== null) return true;
  const a0 = aliveUnits(st, 0).length;
  const a1 = aliveUnits(st, 1).length;
  if (a1 === 0 && a0 === 0) {
    st.winner = 'draw';
    emit(st, { t: 'end', winner: 'draw' });
    return true;
  }
  if (a1 === 0) {
    st.winner = 0;
    emit(st, { t: 'end', winner: 0 });
    return true;
  }
  if (a0 === 0) {
    st.winner = 1;
    emit(st, { t: 'end', winner: 1 });
    return true;
  }
  return false;
}

function applyEndOfRound(st) {
  st.chain = 0;
  st.chainBy = [0, 0];
  st.chainGuard = 0;
  const spot = SPOT_MAP[st.spotId];
  if (spot) {
    const r = spot.rule;
    if (r.op === 'endHealAll') {
      emit(st, { t: 'spotTick', label: `${spot.name}：全員HP +${r.heal}` });
      for (const pi of [0, 1]) {
        healBatch(st, pi, aliveUnits(st, pi).map((u) => ({ u, n: r.heal })));
      }
    } else if (r.op === 'tagAtkHeal') {
      const any = [0, 1].some((pi) => aliveUnits(st, pi).some((u) => u.tag === r.tag));
      if (any) {
        emit(st, { t: 'spotTick', label: `${spot.name}：カフェHP +${r.heal}` });
        for (const pi of [0, 1]) {
          const list = aliveUnits(st, pi).filter((u) => u.tag === r.tag).map((u) => ({ u, n: r.heal }));
          if (list.length) healBatch(st, pi, list);
        }
      }
    } else if (r.op === 'endGrowAll') {
      emit(st, { t: 'spotTick', label: `${spot.name}：全員魅力 +${r.atk}` });
      for (const pi of [0, 1]) {
        buffBatch(st, pi, aliveUnits(st, pi).map((u) => ({ u, n: r.atk })));
      }
    }
  }

  // パーティ相性「🌈3色編成」の毎ラウンド回復（回復シナジーとも連動！）
  for (const pi of [0, 1]) {
    if (st.players[pi].combo?.id === 'rainbow') {
      const alive = aliveUnits(st, pi);
      if (alive.length) {
        emit(st, { t: 'comboTick', p: pi, label: `🌈 3色編成：全員HP +${RULES.rainbowHeal}` });
        healBatch(st, pi, alive.map((u) => ({ u, n: RULES.rainbowHeal })));
      }
    }
  }
}

/** メンバー 1 人の行動を実行する */
export function actUnit(st, pi, slot, targetSlot) {
  if (!canAct(st, pi, slot)) return [];
  const legal = legalTargets(st, pi, slot);
  if (!legal.includes(targetSlot)) return [];

  st.chain = 0;
  st.chainBy = [0, 0];
  st.chainGuard = 0;

  const u = st.players[pi].units[slot];
  const aoe = u.skill.op === 'sweep';
  const ignoreGuard = hasGuardIgnore(st, pi, u);
  const amp = skillAmpOf(st, pi);

  st.stats[pi].actions++;
  emit(st, { t: 'act', p: pi, slot, target: targetSlot, aoe, skill: u.skill.op, name: u.name });

  // コピー掛け合い発動演出（他の味方のより高い魅力をコピーしたとき）
  if (u.synergy?.op === 'copyMaxAtk') {
    const maxA = Math.max(...aliveUnits(st, pi).map((a) => a.atk));
    if (maxA > u.atk) emitChain(st, u, `魅力コピー(${maxA})！`);
  }

  let mainKo = false;
  let sweepHits = 0;

  // アピール（ダメージ）
  if (aoe) {
    const enemies = aliveUnits(st, 1 - pi);
    const hitDebuffed = u.synergy?.op === 'debuffMult' && enemies.some((e) => e.debuff > 0);
    if (hitDebuffed) emitChain(st, u, `沼ブレイク ×${u.synergy.mult}！`);
    // 先に全員分のダメージを決めてから当てる（途中でだれかが倒れても、残りへのダメージが変わらないように）
    const plan = enemies.map((e) => ({ e, dmg: previewDamage(st, pi, u, e) }));
    for (const { e, dmg } of plan) {
      const res = dealDamage(st, u, e, dmg, { ignoreGuard: false });
      if (res.dealt > 0) sweepHits++;
      if (res.ko) mainKo = true;
    }
    u.debuff = 0;
  } else {
    const tgt = st.players[1 - pi].units[targetSlot];
    if (tgt && tgt.debuff > 0 && u.synergy?.op === 'debuffMult') {
      emitChain(st, u, `沼ブレイク ×${u.synergy.mult}！`);
    }
    const dmg = previewDamage(st, pi, u, tgt);
    u.debuff = 0;
    const res = dealDamage(st, u, tgt, dmg, { ignoreGuard });
    if (res.ko) mainKo = true;
    if (u.skill.op === 'heavy' && tgt.alive) {
      debuffBatch(st, pi, [tgt], (u.skill.n || 2) + amp);
    }
  }

  // 固有スキル効果
  if (u.skill.op === 'heal') {
    const baseN = (u.skill.n || 3) + amp;
    const sameBonus = u.synergy?.op === 'sameTagHealPlus' ? (u.synergy.n || 2) : 0;
    healBatch(st, pi, aliveUnits(st, pi).map((a) => ({
      u: a,
      n: baseN + (sameBonus && a !== u && a.tag === u.tag ? sameBonus : 0),
    })));
  } else if (u.skill.op === 'boost') {
    const baseN = (u.skill.n || 1) + amp + boostPlusOf(st, pi);
    const sameDouble = u.synergy?.op === 'sameTagBoostDouble';
    buffBatch(
      st,
      pi,
      aliveUnits(st, pi).map((a) => ({ u: a, n: sameDouble && a !== u && a.tag === u.tag ? baseN * 2 : baseN })),
      { isBoostSkill: true },
    );
  } else if (u.skill.op === 'guard') {
    u.guard = true;
    emit(st, { t: 'guard', p: pi, slot });
  } else if (u.skill.op === 'drain') {
    healBatch(st, pi, [{ u, n: (u.skill.n || 3) + amp }]);
  }

  // 全体アピール連動（ユイ：2人以上に当てて成長 / サキ：最小HP敵へ自動追撃）
  if (aoe && sweepHits >= 2 && u.alive && u.synergy?.op === 'onSweepAtk') {
    if (emitChain(st, u, '注目アップ！')) {
      buffBatch(st, pi, [{ u, n: u.synergy.n || 1 }]);
    }
  }
  if (aoe && aliveUnits(st, 1 - pi).length > 0) {
    for (const a of aliveUnits(st, pi)) {
      if (a !== u && a.synergy?.op === 'sweepFollow') {
        const low = aliveUnits(st, 1 - pi).reduce((best, e) => (!best || e.hp < best.hp ? e : best), null);
        if (low && emitChain(st, a, '狙い撃ち追撃！')) {
          dealDamage(st, a, low, a.synergy.n || 4, { ignoreGuard: true });
        }
      }
    }
  }

  // 味方行動に反応する掛け合い（左から右の順：同趣味追撃・気合アップ）
  for (const a of aliveUnits(st, pi)) {
    if (a === u) continue;
    const sy = a.synergy;
    if (!sy) continue;
    if (sy.op === 'tagFollow' && a.tag === u.tag) {
      const enemies = aliveUnits(st, 1 - pi);
      if (enemies.length) {
        const prefer = st.players[1 - pi].units[targetSlot];
        // ねらった相手が倒れていたら、ほかの相手へ（ガード持ちがいればそちらを優先）
        const tgt = prefer && prefer.alive ? prefer : (enemies.find((e) => e.guard) || enemies[0]);
        if (emitChain(st, a, '息ぴったり追撃！')) {
          dealDamage(st, a, tgt, sy.n || 2, { ignoreGuard: false });
        }
      }
    } else if (sy.op === 'onAllyActAtk' && (!sy.needGuard || a.guard)) {
      if (emitChain(st, a, '気合アップ！')) {
        buffBatch(st, pi, [{ u: a, n: sy.n || 1 }]);
      }
    }
  }

  // ダウン時の掛け合い（タクヤ：全員魅力+2 / キョウコ：魅力+1＆連続行動）
  let noRest = false;
  if (mainKo && u.alive) {
    if (u.synergy?.op === 'koBuffAll') {
      if (emitChain(st, u, '決めポーズ！')) {
        const n = u.synergy.n || 2;
        buffBatch(st, pi, aliveUnits(st, pi).map((a) => ({ u: a, n })));
      }
    } else if (u.synergy?.op === 'koEncore') {
      if (emitChain(st, u, 'アンコール連撃！')) {
        noRest = true;
        buffBatch(st, pi, [{ u, n: u.synergy.n || 1 }]);
      }
    }
  }

  // 1ターン休憩ローテーション（前の休憩を解除し、行動した人だけ1ターン休憩。アンコール時は休憩なし）
  for (const a of st.players[pi].units) a.rest = false;
  if (!noRest && aliveUnits(st, pi).length > 1) u.rest = true;

  if (checkWin(st)) return flush(st);

  // ターン交代・ラウンド終了時のデート場所＆3色編成効果
  const finishedRound = st.active !== st.first;
  st.turn++;
  st.active = 1 - pi;
  if (finishedRound) {
    applyEndOfRound(st);
    st.round++;
    if (checkWin(st)) return flush(st);
  }

  if (st.turn > RULES.turnLimit) {
    const a0 = aliveUnits(st, 0);
    const a1 = aliveUnits(st, 1);
    const hp0 = a0.reduce((acc, x) => acc + x.hp, 0);
    const hp1 = a1.reduce((acc, x) => acc + x.hp, 0);
    st.winner = a0.length !== a1.length
      ? (a0.length > a1.length ? 0 : 1)
      : (hp0 !== hp1 ? (hp0 > hp1 ? 0 : 1) : 'draw');
    st.turn = RULES.turnLimit; // 記録するターン数は上限のまま（25 にしない）
    emit(st, { t: 'end', winner: st.winner, byLimit: true });
    return flush(st);
  }

  emit(st, { t: 'turn', p: st.active, turn: st.turn, round: st.round });
  return flush(st);
}

/** 試合中 1 回だけの「リーダー必殺アピール」を発動（通常行動とは別枠！掛け合いも連鎖する） */
export function useHeroSp(st, pi) {
  if (st.winner !== null || st.active !== pi) return [];
  const pl = st.players[pi];
  if (pl.spUsed || !pl.hero?.sp) return [];

  st.chain = 0;
  st.chainBy = [0, 0];
  st.chainGuard = 0;

  pl.spUsed = true;
  st.stats[pi].spUsed = true;
  const sp = pl.hero.sp;
  emit(st, { t: 'heroSp', p: pi, hero: pl.hero.name, name: sp.name, desc: sp.desc, color: pl.hero.color });

  const allies = aliveUnits(st, pi);
  const enemies = aliveUnits(st, 1 - pi);

  switch (sp.op) {
    case 'healBoost':
      if (sp.heal) healBatch(st, pi, allies.map((a) => ({ u: a, n: sp.heal })));
      if (sp.atk) buffBatch(st, pi, allies.map((a) => ({ u: a, n: sp.atk })));
      break;
    case 'aoeDebuff':
      for (const e of enemies) {
        if (sp.dmg) dealDamage(st, null, e, sp.dmg);
      }
      if (sp.debuff) debuffBatch(st, pi, aliveUnits(st, 1 - pi), sp.debuff);
      break;
    case 'aoeRefresh':
      for (const e of enemies) {
        if (sp.dmg) dealDamage(st, null, e, sp.dmg);
      }
      for (const a of allies) a.rest = false;
      emit(st, { t: 'refresh', p: pi });
      if (sp.atk) buffBatch(st, pi, allies.map((a) => ({ u: a, n: sp.atk })));
      break;
    case 'snipeGuard': {
      const top = enemies.reduce((best, e) => (!best || e.hp > best.hp ? e : best), null);
      if (top && sp.dmg) dealDamage(st, null, top, sp.dmg, { ignoreGuard: true });
      for (const a of allies) {
        a.guard = true;
        emit(st, { t: 'guard', p: pi, slot: a.slot });
      }
      break;
    }
    case 'aoeHeal':
      for (const e of enemies) {
        if (sp.dmg) dealDamage(st, null, e, sp.dmg);
      }
      if (sp.heal) healBatch(st, pi, allies.map((a) => ({ u: a, n: sp.heal })));
      break;
    default:
      break;
  }

  checkWin(st);
  return flush(st);
}

/** 降参 */
export function surrender(st, pi) {
  if (st.winner !== null) return [];
  st.winner = 1 - pi;
  emit(st, { t: 'end', winner: st.winner, surrendered: true });
  return flush(st);
}

export function cloneState(st) {
  return clone(st);
}

/** MVP メンバー（合計アピールダメージ最大、生存優先） */
export function findMvp(st, pi = 0) {
  let best = null;
  for (const u of st.players[pi].units) {
    if (u.filler) continue;
    const score = u.dealt + (u.alive ? 3 : 0);
    if (!best || score > best.score) {
      best = { id: u.id, sup: u.sup, dealt: u.dealt, alive: u.alive, score };
    }
  }
  return best;
}
