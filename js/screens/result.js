// リザルト画面：勝敗・ランク・3人の残りハート・MVP・ごほうび

import { BONUS_DRAFT, SPOT_MAP, HERO_MAP } from '../rules.js';
import { CPU_MAP } from '../cpus.js';
import { CARD_MAP } from '../cards.js';
import { partyName } from '../deck.js';
import { bigCard, thumbCard } from '../ui/cardview.js';
import { showCardDetail } from '../ui/detail.js';
import { ICON } from '../ui/icons.js';
import { esc, anim, burst, pressable, toast, confirmBox, openSheet } from '../ui/dom.js';
import { fitGrid } from '../ui/fit.js';
import { sfx } from '../audio.js';
import { cpuFace } from './select.js';

function rankOf(r) {
  if (!r.win) return null;
  const ratio = r.maxHp ? r.hpLeft / r.maxHp : 0;
  if (r.alive === 3 && ratio >= 0.55) return 'S';
  if (r.alive >= 2) return 'A';
  if (ratio >= 0.2) return 'B';
  return 'C';
}

export default function resultScreen(root, r, app) {
  const cpu = CPU_MAP[r.cpu];
  const spot = SPOT_MAP[r.spotId];
  const hero = HERO_MAP[r.heroId];
  const rank = rankOf(r);
  const ch = r.challenge;
  const kind = r.win ? 'win' : r.draw ? 'draw' : 'lose';

  let chBlock = '';
  if (ch) {
    if (ch.clear) {
      chBlock = `<div class="rs-ch clear panel"><b>${ICON.trophy}5 人抜きチャレンジ クリア！</b><p>${ch.total} 人ぜんいんに勝ちました！</p></div>`;
    } else if (ch.over) {
      chBlock = `<div class="rs-ch over panel"><b>記録：${ch.stage} 連勝</b><p>ベスト記録 ${app.s.rec.best} 連勝</p></div>`;
    } else {
      const nx = CPU_MAP[ch.next];
      chBlock = `<div class="rs-ch panel"><b>${ch.stage} 連勝！</b><p>次は <b>${esc(nx.name)}</b>。ボーナス出会い（${BONUS_DRAFT.size} 人から ${BONUS_DRAFT.maxPicks} 人まで）へ</p></div>`;
    }
  }

  // ごほうび解放は別のシートで見せる（結果画面を 1 画面に収めるため）。画面にはもう一度見るためのボタンだけ置く
  let reward = '';
  let rewardSheet = '';
  if (r.unlockedCard) {
    const c = CARD_MAP[r.unlockedCard];
    reward = `<button type="button" class="rs-reward-chip" data-act="reward">${ICON.trophy}<span>ごほうび：「${esc(c.name)}」が出会いに登場！</span><b>見る</b></button>`;
    rewardSheet = `<div class="rs-reward">
      <h3>${ICON.trophy}ごほうび解放</h3>
      <div class="rw-card">${bigCard(c.id, false, { quote: false })}</div>
      <p>「${esc(c.name)}」が出会いに出るようになった！</p>
      ${r.nextCpu ? `<div class="rw-next">${cpuFace(CPU_MAP[r.nextCpu], 'sm')}<p>次のライバル <b>${esc(CPU_MAP[r.nextCpu].name)}</b> に挑戦できる！</p></div>` : ''}
      <button class="btn primary wide" type="button" data-x>OK</button>
    </div>`;
  }

  const mvpIdx = r.mvp && r.units?.length ? r.units.findIndex((u) => u.id === r.mvp.id && !!u.sup === !!r.mvp.sup) : -1;
  const membersBlock = r.units?.length
    ? `<div class="rs-party panel">
        <div class="rs-party-hd">
          <span>${spot ? `${spot.emoji} ${esc(spot.name)}` : 'デート結果'}</span>
          <small>${r.mvp ? `MVP：<b>${esc(CARD_MAP[r.mvp.id].name)}</b>（${r.mvp.dealt} アピール）` : `リーダー：${esc(hero?.name || '')}`}</small>
        </div>
        <div class="rs-party-grid" data-v="party">
          ${r.units.map((u, i) => {
            const pct = u.maxHp ? Math.round((u.hp / u.maxHp) * 100) : 0;
            return `<div class="rs-mem${u.alive ? '' : ' ko'}${i === mvpIdx ? ' mvp' : ''}" data-id="${u.id}" data-sup="${u.sup ? 1 : 0}">
              ${thumbCard(u.id, u.sup)}
              ${i === mvpIdx ? '<span class="rs-mvp-badge">MVP</span>' : ''}
              <div class="rs-mem-hp"><i style="width:${pct}%"></i><span>${u.alive ? `♥ ${u.hp}/${u.maxHp}` : 'DOWN'}</span></div>
            </div>`;
          }).join('')}
        </div>
      </div>`
    : '';

  let buttons = '';
  if (ch && !ch.clear && !ch.over) {
    buttons = `<button class="btn primary wide xl" type="button" data-act="bonus">${ICON.heart}ボーナス出会いへ</button>`;
  } else if (ch) {
    buttons = `<button class="btn gold wide" type="button" data-act="keep">${ICON.save}このチームを「いまの候補」にする</button>
      <div class="row2">
        <button class="btn" type="button" data-act="title">${ICON.back}タイトル</button>
        <button class="btn primary" type="button" data-act="again-ch">${ICON.flag}もう一度挑戦</button>
      </div>`;
  } else {
    buttons = `<button class="btn primary wide xl" type="button" data-act="${r.win ? 'select' : 'rematch'}">${r.win ? `${ICON.sword}次のライバルをえらぶ` : `${ICON.sword}3 人を選びなおして再戦`}</button>
      <div class="row3">
        <button class="btn" type="button" data-act="${r.win ? 'rematch' : 'select'}">${r.win ? 'もう一度' : '相手一覧'}</button>
        <button class="btn" type="button" data-act="deck">候補一覧</button>
        <button class="btn" type="button" data-act="swipe">新しく出会う</button>
      </div>
`;
  }

  root.innerHTML = `
    <div class="rs">
      <div class="rs-head ${kind}">
        ${ch ? '' : `<button class="icon-btn rs-home" type="button" data-act="title" aria-label="タイトルへ">${ICON.back}</button>`}
        <p class="rs-big">${r.win ? 'WIN!' : r.draw ? 'DRAW' : 'LOSE…'}</p>
        ${rank ? `<div class="rank rk-${rank}"><span>ランク</span><b>${rank}</b></div>` : ''}
        ${r.surrendered ? '<p class="muted rs-sur">こうさんしました</p>' : ''}
      </div>
      <div class="rs-cpu" style="--cc:${cpu.color}">${cpuFace(cpu, 'sm')}<p class="bubble left">${esc(r.win ? cpu.lines.lose : r.draw ? 'いい勝負だったね！' : cpu.lines.win)}</p></div>
      ${chBlock}
      ${reward}
      ${membersBlock}
      <div class="rs-stats panel">
        <div><span>生き残り</span><b>${r.alive ?? 0}<small>/3</small></b></div>
        <div><span>アピール</span><b>${r.dealt ?? 0}</b></div>
        <div><span>回復</span><b>+${r.healed ?? 0}</b></div>
        <div><span>ターン</span><b>${r.turns ?? 1}</b></div>
      </div>
    </div>
    <footer class="rs-foot">${buttons}</footer>`;

  const partyGrid = root.querySelector('[data-v="party"]');
  const fit = partyGrid ? fitGrid(partyGrid, { gapX: 10, gapY: 0, extraH: 22, maxW: 120, minCols: 3, maxCols: 3 }) : null;

  function showReward() {
    if (!rewardSheet) return;
    sfx('unlock');
    const sh = openSheet(rewardSheet, { cls: 'reward-wrap', label: 'ごほうび解放' });
    const rc = sh.el.querySelector('.rw-card');
    if (rc) anim(rc, [{ transform: 'rotateY(90deg) scale(.6)', opacity: 0 }, { transform: 'rotateY(0) scale(1)', opacity: 1 }], { duration: 500, delay: 120, fill: 'backwards', easing: 'ease-out', raw: true });
    pressable(sh.el, '.rw-card .card', { tap: (t) => showCardDetail(t.dataset.id, false) });
  }
  let rewardTimer = 0;

  const head = root.querySelector('.rs-big');
  anim(head, [{ transform: 'scale(.3) rotate(-10deg)', opacity: 0 }, { transform: 'scale(1.1) rotate(-3deg)', opacity: 1, offset: 0.7 }, { transform: 'scale(1) rotate(-3deg)', opacity: 1 }], { duration: 500, easing: 'ease-out', raw: true });
  if (r.win) {
    const rr = root.getBoundingClientRect();
    setTimeout(() => burst(root, rr.width / 2, 90, { n: 24, spread: rr.width * 0.5, life: 1200 }), 200);
  }
  if (r.unlockedCard) rewardTimer = setTimeout(showReward, 900);

  pressable(root, '.rs-mem', {
    tap: (t) => showCardDetail(t.dataset.id, t.dataset.sup === '1'),
  });

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    sfx('tap');
    switch (b.dataset.act) {
      case 'reward': clearTimeout(rewardTimer); showReward(); break;
      case 'bonus': app.startBonus(); break;
      case 'select': app.go('select'); break;
      case 'rematch': app.toPartyPick(cpu, 'free'); break;
      case 'deck': app.go('deck', { from: 'result', mode: 'free' }); break;
      case 'swipe': app.startNew('free'); break;
      case 'title': app.go('title'); break;
      case 'again-ch': app.startNew('challenge'); break;
      case 'keep': {
        if (app.s.current) {
          const ok = await confirmBox('いまの候補を入れかえますか？', `「${esc(app.s.current.name)}」は消えます（保存したチームは残ります）。`, '入れかえる');
          if (!ok) return;
        }
        const d = ch.keep;
        app.s.current = { name: partyName(d.heroId), heroId: d.heroId, pool: d.pool, lastParty: d.lastParty || [], fresh: [] };
        app.save();
        b.disabled = true;
        toast('「いまの候補」にしました。「マッチ候補」から対戦できます');
        break;
      }
      default: break;
    }
  });
  return {
    unmount() {
      clearTimeout(rewardTimer);
      fit?.stop();
    },
  };
}
