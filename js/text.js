// キャラクターのスキル・掛け合い・SUPER LIKE の説明文をデータから生成する

import { RULES, SKILLS } from './rules.js';
import { CARD_MAP, cardStats } from './cards.js';

/** スキルの 1 行説明 */
export function skillLine(skill) {
  if (!skill) return '相手 1 人に直球アピール';
  const n = skill.n || 0;
  switch (skill.op) {
    case 'strike': return '相手 1 人に直球アピール';
    case 'heavy': return `アピール＋相手の次の魅力 -${n}`;
    case 'sweep': return `相手全員に ${n} ダメージの全体アピール`;
    case 'heal': return `アピール＋味方全員のハート +${n}`;
    case 'boost': return `アピール＋味方全員の魅力 +${n}`;
    case 'guard': return 'アピール＋自分に🛡️ガード（被ダメ半減＆かばう）';
    case 'combo': return `同じ趣味の味方かリーダーがいれば魅力 +${n}`;
    case 'drain': return `アピール＋自分のハート +${n}`;
    case 'snipe': return `相手の🛡️ガードを無視して +${n} アピール`;
    default: return '相手 1 人にアピール';
  }
}

/** 掛け合い（synergy）の 1 行説明 */
export function synergyLine(sy) {
  if (!sy) return '';
  const n = sy.n || 0;
  switch (sy.op) {
    case 'onSelfHealAtk': return `回復するたび自分の魅力 +${n}`;
    case 'onHealAllAtk': return `味方が回復するたび全員の魅力 +${n}`;
    case 'overhealAtk': return `満タンで回復すると自分の魅力 +${n}`;
    case 'overhealAllAtk': return `満タンの味方が回復すると魅力 +${n}`;
    case 'sameTagHealPlus': return `同じ趣味の仲間への回復 +${n}`;
    case 'tagFollow': return `同じ趣味の味方が動くと ${n} 追撃`;
    case 'onAllyActAtk':
      return sy.needGuard ? `🛡️ガード中、味方が動くたび魅力 +${n}` : `味方が動くたび自分の魅力 +${n}`;
    case 'onRestAtk': return `休憩中の味方がいるとアピール +${n}`;
    case 'boostPlus': return `味方の応援効果がすべてさらに +${n}`;
    case 'onDebuffSelf': {
      const parts = [];
      if (sy.atk) parts.push(`魅力 +${sy.atk}`);
      if (sy.heal) parts.push(`ハート +${sy.heal}`);
      return `相手を沼らせるたび自分の${parts.join('・')}`;
    }
    case 'onDebuffFollow': return `相手を沼らせるたび自動で ${n} 追撃（ガード無視）`;
    case 'debuffMult': return `沼らせ中の相手へのアピール ${sy.mult} 倍`;
    case 'perDebuffAtk': return `沼らせ中の相手 1 人につき全体 +${n}`;
    case 'copyMaxAtk': return '味方で一番高い魅力をコピーしてアピール';
    case 'onBuffSelf': return `味方の魅力が上がるたび自分の魅力 +${n}`;
    case 'sweepFollow': return `味方が全体アピールすると最小HPの敵に ${n} 追撃（ガード無視）`;
    case 'sameTagBoostDouble': return '同じ趣味の仲間への応援が 2 倍';
    case 'onSweepAtk': return `全体アピールで 2 人以上に当てると魅力 +${n}`;
    case 'onGuardHitBuff': return `🛡️ガードで受けると味方全員の魅力 +${n}`;
    case 'withGuardBonus': return `味方に🛡️ガード中がいれば +${n}・ガード無視`;
    case 'koBuffAll': return `相手をダウンさせると味方全員の魅力 +${n}`;
    case 'koEncore': return `相手をダウンさせると休憩なし＆魅力 +${n}`;
    case 'highHpSweep': return `自分のHPが半分以上なら全体 +${n}`;
    case 'skillAmp': return `場にいる間、味方全員のスキル効果 +${n}`;
    case 'onAllyBoostHeal': return `味方が応援するたび全員のハート +${n}`;
    default: return '';
  }
}

export function describe(id, sup = false) {
  const s = cardStats(id, sup);
  const meta = SKILLS[s.skill?.op] || SKILLS.strike;
  return {
    badge: meta.badge,
    name: meta.name,
    line: skillLine(s.skill),
    synLine: synergyLine(s.synergy),
  };
}

export function shortText(id, sup = false) {
  const d = describe(id, sup);
  return d.synLine ? `${d.line}／連携：${d.synLine}` : d.line;
}

const SKILL_UP_LABEL = {
  heal: '回復',
  boost: '応援',
  heavy: '沼らせ',
  sweep: '全体',
  drain: '吸収',
  snipe: '貫通',
  combo: '相性',
};

const SYN_UP_LABEL = {
  tagFollow: '追撃',
  sweepFollow: '追撃',
  onDebuffFollow: '追撃',
  onSelfHealAtk: '回復連携',
  onGuardHitBuff: 'ガード連携',
  onAllyActAtk: '行動連携',
};

export function superText(id) {
  const c = CARD_MAP[id];
  const atk = c?.sl?.atk ?? RULES.superAtk;
  const hp = c?.sl?.hp ?? RULES.superHp;
  const parts = [`魅力 +${atk}`, `ハート +${hp}`];
  if (c?.sl?.skillN) {
    const lbl = SKILL_UP_LABEL[c.skill?.op] || 'スキル';
    parts.push(`${lbl} +${c.sl.skillN}`);
  }
  if (c?.sl?.synN) {
    const lbl = SYN_UP_LABEL[c.synergy?.op] || '連携';
    parts.push(`${lbl} +${c.sl.synN}`);
  }
  return parts.join('・');
}
