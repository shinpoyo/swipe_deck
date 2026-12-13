// CPU の思考（3人パーティ＋リーダー必殺用）
// easy は素直＆ランダム寄り、normal は堅実、hard は撃破・回復・必殺タイミングまで読む

import { actableSlots, legalTargets, actUnit, useHeroSp, aliveUnits, cloneState } from './engine.js';

function evalState(st, pi) {
  if (st.winner === pi) return 1000;
  if (st.winner === 1 - pi) return -1000;
  const my = aliveUnits(st, pi);
  const op = aliveUnits(st, 1 - pi);
  const myHp = my.reduce((a, u) => a + u.hp, 0);
  const opHp = op.reduce((a, u) => a + u.hp, 0);
  const myAtk = my.reduce((a, u) => a + u.atk - u.debuff * 0.5, 0);
  const opAtk = op.reduce((a, u) => a + u.atk - u.debuff * 0.5, 0);
  const myGuard = my.filter((u) => u.guard).length;
  const opGuard = op.filter((u) => u.guard).length;
  const hasDebuffPayoff = my.some((u) => u.synergy?.op === 'debuffMult' || u.synergy?.op === 'perDebuffAtk');
  const opDebuff = hasDebuffPayoff ? op.reduce((a, u) => a + (u.debuff > 0 ? 4 : 0), 0) : 0;
  const hasGuardSynergy = my.some((u) =>
    u.synergy?.op === 'withGuardBonus' || u.synergy?.op === 'onGuardHitBuff' || (u.synergy?.op === 'onAllyActAtk' && u.synergy?.needGuard));
  const guardBonus = hasGuardSynergy ? myGuard * 2 : 0;
  const readyBonus = my.filter((u) => !u.rest).length * 1.5;
  return (my.length - op.length) * 28 + (myHp - opHp) * 2.2 + (myAtk - opAtk) * 2.0 + (myGuard - opGuard) * 4 + opDebuff + guardBonus + readyBonus;
}

/** リーダー必殺を今切るべきか判断 */
export function shouldUseSp(st, pi, level = 'normal', rnd = Math.random) {
  if (st.winner !== null || st.active !== pi || st.players[pi].spUsed) return false;
  const my = aliveUnits(st, pi);
  const op = aliveUnits(st, 1 - pi);
  // 体力の割合は「生きている味方」だけで見る（倒れた味方の分まで数えると、満タンでも減っているように見えるため）
  const hpRatio = my.reduce((a, u) => a + u.hp, 0) / Math.max(1, my.reduce((a, u) => a + u.maxHp, 0));

  if (level === 'easy') {
    return st.round >= 3 && (hpRatio < 0.65 || rnd() < 0.35);
  }
  // 必殺で誰か落とせるなら即切る
  const sim = cloneState(st);
  useHeroSp(sim, pi);
  if (sim.winner === pi || aliveUnits(sim, 1 - pi).length < op.length) return true;
  // 盤面がどれだけ良くなるか（全員満タンで回復必殺を撃っても、ほとんど増えない）
  const gain = evalState(sim, pi) - evalState(st, pi);
  // 最後の 1 人になったり、試合が長引いたら出し惜しみしない
  if (my.length === 1 || st.round >= 7) return gain > 0;
  if (level === 'normal') return st.round >= 2 && ((hpRatio < 0.72 && gain >= 6) || (st.round >= 3 && gain >= 12));
  // hard: 2ラウンド目以降、盤面得が大きいか、体力が減っていて効果があるときに発動
  return st.round >= 2 && (gain >= 22 || (hpRatio < 0.75 && gain >= 8) || (st.round >= 4 && gain >= 14));
}

/**
 * このターンに行う行動を返す
 * @param {object} [opts]
 * @param {boolean} [opts.allowSp] リーダー必殺も自動判断に含めるか（既定 true）
 * @returns {{ useSp:boolean, slot:number|null, target:number|null }}
 */
export function chooseMove(st, pi, level = 'normal', rnd = Math.random, opts = {}) {
  if (st.winner !== null || st.active !== pi) return { useSp: false, slot: null, target: null };

  const useSp = opts.allowSp === false ? false : shouldUseSp(st, pi, level, rnd);
  const base = useSp ? cloneState(st) : st;
  if (useSp) {
    useHeroSp(base, pi);
    if (base.winner !== null) return { useSp: true, slot: null, target: null };
  }

  const cands = [];
  for (const slot of actableSlots(base, pi)) {
    const tgts = legalTargets(base, pi, slot);
    const u = base.players[pi].units[slot];
    // 全体アピールはターゲットによる差がないので 1 候補で十分
    const pickTgts = u.skill.op === 'sweep' ? tgts.slice(0, 1) : tgts;
    for (const target of pickTgts) {
      const sim = cloneState(base);
      actUnit(sim, pi, slot, target);
      let score = evalState(sim, pi);
      if (level === 'easy') score += (rnd() - 0.5) * 28;
      else if (level === 'normal') score += (rnd() - 0.5) * 6;
      else score += (rnd() - 0.5) * 1.2;
      cands.push({ slot, target, score });
    }
  }
  if (!cands.length) return { useSp, slot: null, target: null };
  cands.sort((a, b) => b.score - a.score);
  if (level === 'easy' && cands.length > 1 && rnd() < 0.45) {
    const pick = cands[Math.min(cands.length - 1, 1 + Math.floor(rnd() * 2))];
    return { useSp, slot: pick.slot, target: pick.target };
  }
  return { useSp, slot: cands[0].slot, target: cands[0].target };
}
