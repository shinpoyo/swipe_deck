// バランス確認：ヒーロー選択 → 10人スワイプ → 相手＆場所を見て3人選出 → CPU 5人との勝率を測る
// 使い方: node tools/simulate.mjs [試合数]

import { DRAFT, HEROES, SPOTS } from '../js/rules.js';
import { CPUS, cpuParty, cpuLeader } from '../js/cpus.js';
import { createDraft, current, decide, canSuper } from '../js/draft.js';
import { charValue, autoParty, buildParty } from '../js/deck.js';
import { createBattle, actUnit, useHeroSp } from '../js/engine.js';
import { chooseMove } from '../js/ai.js';
import { mulberry32 } from '../js/util.js';

const N = Math.max(10, Number(process.argv[2]) || 60);

function simDraft(hero, seed) {
  const d = createDraft(DRAFT, { seed, heroTag: hero.tag });
  while (!d.done) {
    const e = current(d);
    const v = charValue(e.id, false, { heroTag: hero.tag });
    const left = d.size - d.index;
    const need = Math.max(0, 3 - d.picks.length);
    if (canSuper(d) && (v >= 32 || left <= 2)) decide(d, 'super');
    else if (v >= 26 || left <= need) decide(d, 'like');
    else decide(d, 'nope');
  }
  return d.picks;
}

function playOne(hero, pool, cpu, seed) {
  const rnd = mulberry32(seed);
  const spotId = SPOTS[Math.floor(rnd() * SPOTS.length)].id;
  const myKeys = autoParty(pool, { heroTag: hero.tag, spotId });
  const st = createBattle({
    parties: [buildParty(pool, myKeys), cpuParty(cpu)],
    heroes: [hero, cpuLeader(cpu)],
    spotId,
    first: seed % 2,
    rnd,
  });
  let guard = 0;
  while (st.winner === null && guard++ < 40) {
    const pi = st.active;
    const mv = chooseMove(st, pi, pi === 0 ? 'normal' : cpu.level, rnd);
    if (mv.useSp) useHeroSp(st, pi);
    if (st.winner !== null) break;
    actUnit(st, pi, mv.slot, mv.target);
  }
  return { winner: st.winner, turns: st.turn, chains: st.stats[0].chains + st.stats[1].chains };
}

console.log(`== ヒーロー＋10人スワイプ→3人選出（操作: normal） vs CPU ×${N} ==`);
for (const cpu of CPUS) {
  let w = 0;
  let dr = 0;
  let turns = 0;
  let chains = 0;
  for (let i = 0; i < N; i++) {
    const hero = HEROES[i % HEROES.length];
    const pool = simDraft(hero, 10000 + i * 31 + cpu.stars * 7);
    const r = playOne(hero, pool, cpu, 50000 + i * 17 + cpu.stars * 13);
    if (r.winner === 0) w++;
    else if (r.winner === 'draw') dr++;
    turns += r.turns;
    chains += r.chains;
  }
  const pct = ((w / N) * 100).toFixed(1).padStart(5);
  const dpct = ((dr / N) * 100).toFixed(1).padStart(4);
  const avgT = (turns / N).toFixed(1);
  const avgC = (chains / N).toFixed(1);
  console.log(`${cpu.name.padEnd(6, '　')} (${cpu.level.padEnd(6)}) 勝率 ${pct}%  引分 ${dpct}%  平均 ${avgT}T  連鎖 ${avgC}回`);
}
