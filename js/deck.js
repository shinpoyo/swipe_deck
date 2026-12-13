// パーティ選出（マッチ候補から 3 人を選ぶ）のヘルパー

import { RULES, RARITIES, UNIT_TAGS, HERO_MAP, SPOT_MAP, PARTY_COMBOS } from './rules.js';
import { CARD_MAP, cardStats } from './cards.js';

/** 3 人のタグ組み合わせからパーティ相性（トリオ／オールスター／なし）を判定 */
export function partyCombo(cards) {
  if (!cards || cards.length < RULES.partySize) return null;
  const tags = cards.slice(0, RULES.partySize).map((c) => c.tag || CARD_MAP[c.id]?.tag).filter(Boolean);
  if (tags.length < RULES.partySize) return null;
  const uniq = new Set(tags).size;
  if (uniq === 1) return PARTY_COMBOS.trio;
  if (uniq === RULES.partySize) return PARTY_COMBOS.rainbow;
  return null;
}

/** 指定したヒーロー・デート場所でのキャラクター 1 人の強さ目安 */
export function charValue(id, sup = false, { heroTag = null, spotId = null } = {}) {
  const s = cardStats(id, sup);
  let atk = s.atk;
  let hp = s.hp;
  let extra = 0;

  const spot = spotId ? SPOT_MAP[spotId] : null;
  const r = spot?.rule;
  const matchMul = r?.op === 'doubleMatch' ? 2 : 1;

  if (heroTag && s.tag === heroTag) {
    atk += RULES.heroMatchAtk * matchMul;
    hp += RULES.heroMatchHp * matchMul;
  }
  if (r) {
    if (r.op === 'tagAtk' && s.tag === r.tag) atk += r.atk;
    else if (r.op === 'tagAtkHp' && s.tag === r.tag) { atk += r.atk; hp += r.hp; }
    else if (r.op === 'tagAtkHeal' && s.tag === r.tag) { atk += r.atk; extra += r.heal * 1.4; }
    else if (r.op === 'tagAtkGuard' && s.tag === r.tag) { atk += r.atk; extra += 2.2; }
  }

  switch (s.skill?.op) {
    case 'heal': extra += (s.skill.n || 0) * 1.8; break;
    case 'boost': extra += (s.skill.n || 0) * 2.4; break;
    case 'sweep': extra += (s.skill.n || 0) * 1.6; break;
    case 'heavy': extra += (s.skill.n || 0) * 1.1; break;
    case 'guard': extra += 2.4; break;
    case 'drain': extra += (s.skill.n || 0) * 1.0; break;
    case 'snipe': extra += (s.skill.n || 0) * 1.2 + 1; break;
    case 'combo': extra += heroTag && s.tag === heroTag ? (s.skill.n || 0) * 1.8 : (s.skill.n || 0) * 0.7; break;
    default: break;
  }

  // 掛け合い（synergy）の基礎評価
  if (s.synergy) {
    switch (s.synergy.op) {
      case 'skillAmp': extra += 5.5; break;
      case 'onHealAllAtk': extra += 4.2; break;
      case 'debuffMult': extra += 3.5; break;
      case 'copyMaxAtk': extra += 3.0; break;
      case 'koEncore': extra += 4.0; break;
      case 'tagFollow': extra += (s.synergy.n || 2) * 1.2; break;
      case 'sweepFollow': extra += (s.synergy.n || 3) * 0.9; break;
      case 'onBuffSelf': extra += 3.2; break;
      case 'boostPlus': extra += 3.2; break;
      default: extra += 2.2; break;
    }
  }

  return atk * 2.4 + hp * 0.75 + extra + (sup ? 1 : 0) + RARITIES[s.rarity].rank * 0.5;
}

/** 3 人組のパーティ相性・掛け合いシナジーの合計ボーナス（おまかせ選出用）。デート場所の効果も見る */
export function trioSynergyScore(trio, { heroTag = null, spotId = null } = {}) {
  let score = 0;
  const combo = partyCombo(trio);
  if (combo?.id === 'trio') score += 9.5;
  else if (combo?.id === 'rainbow') score += 7.0;

  const rule = spotId ? SPOT_MAP[spotId]?.rule : null;
  const stats = trio.map((c) => cardStats(c.id, c.sup));
  const tagCounts = {};
  for (const s of stats) tagCounts[s.tag] = (tagCounts[s.tag] || 0) + 1;
  const others = (s) => stats.filter((o) => o !== s);

  // 味方全員にかかる効果があるか（本人以外のスキル・リーダー必殺・デート場所・3色編成）
  const teamHealFrom = (list) => list.some((o) => o.skill.op === 'heal')
    || heroTag === 'cafe' || heroTag === 'elite'
    || rule?.op === 'endHealAll'
    || combo?.id === 'rainbow';
  const buffFrom = (list) => list.some((o) => o.skill.op === 'boost')
    || heroTag === 'cafe' || heroTag === 'active'
    || rule?.op === 'endGrowAll';
  const boostSkillFrom = (list) => list.some((o) => o.skill.op === 'boost');
  const hasDebuff = stats.some((s) => s.skill.op === 'heavy') || heroTag === 'night';
  const hasGuard = stats.some((s) => s.skill.op === 'guard') || heroTag === 'style'
    || rule?.op === 'startGuardAll'
    || (rule?.op === 'tagAtkGuard' && stats.some((s) => s.tag === rule.tag));

  for (const s of stats) {
    const sy = s.synergy;
    if (!sy) continue;
    const oth = others(s);
    // 自分が回復を受けると強くなる：自分の吸収・カフェ場所の回復も数える
    const selfHealed = teamHealFrom(oth) || s.skill.op === 'heal' || s.skill.op === 'drain'
      || (rule?.op === 'tagAtkHeal' && s.tag === rule.tag);
    if (sy.op === 'onSelfHealAtk' && selfHealed) score += 3.5;
    if ((sy.op === 'onHealAllAtk' || sy.op === 'overhealAtk' || sy.op === 'overhealAllAtk') && (teamHealFrom(oth) || s.skill.op === 'heal')) score += 3.5;
    if ((sy.op === 'debuffMult' || sy.op === 'onDebuffSelf' || sy.op === 'onDebuffFollow' || sy.op === 'perDebuffAtk') && hasDebuff) score += 4.2;
    if (sy.op === 'onBuffSelf' && buffFrom(oth)) score += 3.5;
    // 応援スキルにだけ反応する掛け合い（リーダー必殺では動かない）
    if ((sy.op === 'onAllyBoostHeal' || sy.op === 'boostPlus') && boostSkillFrom(stats)) score += 3.5;
    if (sy.op === 'withGuardBonus' && hasGuard) score += 3.5;
    if ((sy.op === 'onGuardHitBuff' || (sy.op === 'onAllyActAtk' && sy.needGuard)) && (s.skill.op === 'guard' || hasGuard)) score += 2.0;
    if (sy.op === 'sweepFollow' && oth.some((o) => o.skill.op === 'sweep')) score += 4.0;
    if (sy.op === 'tagFollow' && (tagCounts[s.tag] || 0) >= 2) score += 4.5;
    if (sy.op === 'sameTagBoostDouble' && (tagCounts[s.tag] || 0) >= 2) score += 2.5;
    if (sy.op === 'sameTagHealPlus' && (tagCounts[s.tag] || 0) >= 2) score += 2.5;
    if (sy.op === 'copyMaxAtk' && buffFrom(oth)) score += 3.0;
  }
  return score;
}

/** 趣味タグごとの人数 */
export function tagsOf(cards) {
  const out = Object.fromEntries(UNIT_TAGS.map((t) => [t, 0]));
  for (const c of cards) {
    const tag = CARD_MAP[c.id]?.tag;
    if (tag && tag in out) out[tag]++;
  }
  return out;
}

/** 補充メンバー（LIKE が 3 人未満のとき） */
export function fillers(n, start = 0) {
  return Array.from({ length: n }, (_, i) => ({ id: 'recruit', sup: false, k: `fill-${start + i}`, filler: true }));
}

/** マッチ候補から、ヒーロー・デート場所・シナジーに合うベスト 3 人（k 配列）をおまかせ選出 */
export function autoParty(pool, opts = {}) {
  const clean = [];
  const usedIds = new Set();
  for (const c of pool) {
    if (c.filler || usedIds.has(c.id)) continue;
    usedIds.add(c.id);
    clean.push(c);
  }
  if (clean.length <= RULES.partySize) return clean.map((c) => c.k);

  // 候補は最大 6〜12 人程度なので、上位 10 人から全 3 人組を比較してベストシナジーを選ぶ
  const ranked = clean
    .map((c) => ({ c, v: charValue(c.id, c.sup, opts) }))
    .sort((a, b) => b.v - a.v)
    .slice(0, 10);

  let bestKeys = ranked.slice(0, RULES.partySize).map((x) => x.c.k);
  let bestScore = -Infinity;
  for (let i = 0; i < ranked.length; i++) {
    for (let j = i + 1; j < ranked.length; j++) {
      for (let k = j + 1; k < ranked.length; k++) {
        const trio = [ranked[i].c, ranked[j].c, ranked[k].c];
        const sc = ranked[i].v + ranked[j].v + ranked[k].v + trioSynergyScore(trio, opts);
        if (sc > bestScore) {
          bestScore = sc;
          bestKeys = trio.map((c) => c.k);
        }
      }
    }
  }
  return bestKeys;
}

/** 選んだ k 配列から 3 人パーティを構築（足りなければ新人タロウで補充） */
export function buildParty(pool, keys, size = RULES.partySize) {
  const byK = new Map(pool.map((c) => [c.k, c]));
  const party = (keys || []).map((k) => byK.get(k)).filter(Boolean).slice(0, size);
  if (party.length < size) party.push(...fillers(size - party.length));
  return party;
}

/** このデート場所・ヒーロー・パーティ相性下での実効ステータス（選出画面プレビュー用） */
export function effectiveStats(id, sup, { heroTag = null, spotId = null, comboId = null } = {}) {
  const s = cardStats(id, sup);
  let atk = s.atk;
  let hp = s.hp;
  let guard = false;
  let heroMatch = false;
  let spotMatch = false;

  const spot = spotId ? SPOT_MAP[spotId] : null;
  const r = spot?.rule;
  const matchMul = r?.op === 'doubleMatch' ? 2 : 1;

  if (heroTag && s.tag === heroTag) {
    heroMatch = true;
    atk += RULES.heroMatchAtk * matchMul;
    hp += RULES.heroMatchHp * matchMul;
  }
  if (r) {
    if (r.op === 'tagAtk' && s.tag === r.tag) { atk += r.atk; spotMatch = true; }
    else if (r.op === 'tagAtkHp' && s.tag === r.tag) { atk += r.atk; hp += r.hp; spotMatch = true; }
    else if (r.op === 'tagAtkHeal' && s.tag === r.tag) { atk += r.atk; spotMatch = true; }
    else if (r.op === 'tagAtkGuard' && s.tag === r.tag) { atk += r.atk; guard = true; spotMatch = true; }
    else if (r.op === 'allAtk') { atk += r.atk; }
    else if (r.op === 'startGuardAll') { guard = true; }
  }
  if (comboId === 'trio') atk += RULES.trioAtk;
  else if (comboId === 'rainbow') hp += RULES.rainbowHp;

  return { ...s, atk, hp, baseAtk: s.atk, baseHp: s.hp, guard, heroMatch, spotMatch };
}

/** チーム名（ヒーロー名ベース） */
export function partyName(heroId) {
  const h = HERO_MAP[heroId];
  return h ? `${h.name}チーム` : 'マイチーム';
}
