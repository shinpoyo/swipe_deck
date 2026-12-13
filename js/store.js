// 保存と読み込み（localStorage）
// v3: ヒーロー1人＋10人スワイプ候補＋3人選出バトル構成

import { CARD_MAP } from './cards.js';
import { HERO_MAP, SPOT_MAP } from './rules.js';
import { CPU_MAP } from './cpus.js';

const KEY = 'swipedeck.v3';
export const SLOTS = 3;

export function empty() {
  return {
    v: 3,
    current: null, // { name, heroId, pool:[{id,sup,k}], lastParty:[k,k,k], fresh:[] }
    saved: Array.from({ length: SLOTS }, () => null),
    run: null, // プレイ途中の出会い or 5人抜きチャレンジ
    beaten: [],
    unlocked: [],
    dex: { seen: {}, got: {}, sup: {} },
    rec: { drafts: 0, battles: 0, wins: 0, losses: 0, draws: 0, best: 0, clears: 0 },
    tips: { draft: false, party: false, battle: false },
    settings: { sound: true, speed: 'slow', reduce: false },
  };
}

// ---- 壊れたデータや、今はないカード・場所を読みこんでも止まらないように整える（キー名は変えない）

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

const SPEED_IDS = ['slow', 'normal', 'fast'];

/** 設定。前の「対戦をはやく（fast）」は、オンなら「はやい」、オフなら「ゆっくり」にする */
function cleanSettings(v, base) {
  const old = isObj(v) ? v : {};
  const s = { ...base, ...old };
  if (!SPEED_IDS.includes(old.speed)) s.speed = old.fast === true ? 'fast' : base.speed;
  delete s.fast;
  return s;
}

function idList(v, map) {
  return Array.isArray(v) ? [...new Set(v.filter((id) => typeof id === 'string' && map[id]))] : [];
}

function cleanPool(pool) {
  if (!Array.isArray(pool)) return [];
  const seen = new Set();
  const out = [];
  for (const c of pool) {
    if (!isObj(c) || !CARD_MAP[c.id] || c.filler) continue;
    const k = typeof c.k === 'string' && c.k ? c.k : `${c.id}-${out.length}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ id: c.id, sup: !!c.sup, k });
  }
  return out;
}

function cleanKeys(keys, pool) {
  const ks = new Set(pool.map((c) => c.k));
  return Array.isArray(keys) ? keys.filter((k) => ks.has(k)) : [];
}

function cleanTeam(t) {
  if (!isObj(t) || !HERO_MAP[t.heroId]) return null;
  const pool = cleanPool(t.pool);
  if (!pool.length) return null;
  return {
    ...t,
    name: typeof t.name === 'string' ? t.name : '',
    pool,
    lastParty: cleanKeys(t.lastParty, pool),
    fresh: cleanKeys(t.fresh, pool),
  };
}

function cleanDraft(d) {
  if (!isObj(d) || !Array.isArray(d.cards) || !Array.isArray(d.picks)) return null;
  const ok = (e) => isObj(e) && CARD_MAP[e.id];
  if (!d.cards.every(ok) || !d.picks.every(ok)) return null;
  if (!Array.isArray(d.log)) d.log = [];
  return d;
}

function cleanRun(r) {
  if (!isObj(r) || !HERO_MAP[r.heroId]) return null;
  const phases = r.mode === 'challenge' ? ['draft', 'bonus', 'party', 'battle', 'won'] : ['draft'];
  if (!phases.includes(r.phase)) return null;
  const run = { ...r };
  if (run.phase === 'draft' || run.phase === 'bonus') {
    run.draft = cleanDraft(run.draft);
    if (!run.draft) return null;
  }
  if (run.mode === 'challenge') {
    run.pool = cleanPool(run.pool);
    run.lastParty = cleanKeys(run.lastParty, run.pool);
    run.fresh = cleanKeys(run.fresh, run.pool);
    run.stage = Number.isInteger(run.stage) && run.stage >= 0 ? run.stage : 0;
    if (run.phase !== 'draft' && (!run.pool.length || run.stage >= Object.keys(CPU_MAP).length)) return null;
    if (run.spotId && !SPOT_MAP[run.spotId]) run.spotId = null;
  }
  return run;
}

export function load() {
  const base = empty();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return base;
    return {
      ...base,
      ...d,
      current: cleanTeam(d.current),
      saved: Array.from({ length: SLOTS }, (_, i) => cleanTeam(d.saved?.[i])),
      run: cleanRun(d.run),
      beaten: idList(d.beaten, CPU_MAP),
      unlocked: idList(d.unlocked, CARD_MAP),
      dex: {
        seen: { ...(d.dex?.seen || {}) },
        got: { ...(d.dex?.got || {}) },
        sup: { ...(d.dex?.sup || {}) },
      },
      rec: { ...base.rec, ...(d.rec || {}) },
      tips: { ...base.tips, ...(d.tips || {}) },
      settings: cleanSettings(d.settings, base.settings),
    };
  } catch {
    return base;
  }
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // プライベートモード等で保存できなくても続行
  }
}

export function clear() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 何もしない
  }
  return empty();
}
