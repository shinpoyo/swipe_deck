// 3 人デート選出画面（ライバル＆今日のデート場所を見て、マッチ候補から 3 人だけ選ぶ）
// タイトルから開いたときは「マッチ候補一覧＆チーム保存」モードとして動作

import { RULES, HERO_MAP, SPOT_MAP, TAGS } from '../rules.js';
import { CARD_MAP } from '../cards.js';
import { CPUS, cpuParty } from '../cpus.js';
import { autoParty, effectiveStats, charValue, partyName, partyCombo } from '../deck.js';
import { SLOTS } from '../store.js';
import { photoHTML } from '../art.js';
import { thumbCard } from '../ui/cardview.js';
import { showCardDetail } from '../ui/detail.js';
import { ICON } from '../ui/icons.js';
import { esc, toast, openSheet, confirmBox, pressable, anim } from '../ui/dom.js';
import { fitGrid } from '../ui/fit.js';
import { sfx } from '../audio.js';
import { clone } from '../util.js';
import { cpuFace, starsHTML } from './select.js';

function fmtDate(t) {
  if (!t) return '';
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function deckScreen(root, { from, mode, cpu = null, spotId = null }, app) {
  const ctx = app.partyCtx(mode);
  if (!ctx) {
    app.go('title');
    return {};
  }

  const pickMode = !!cpu; // 対戦前の「相手＆場所を見て3人選出」モード
  const challenge = ctx.mode === 'challenge';
  const hero = HERO_MAP[ctx.heroId];
  const heroTag = hero?.tag || null;
  const spot = spotId ? SPOT_MAP[spotId] : null;
  const fresh = new Set(ctx.fresh || []);

  // 選出初期値：対戦前モードなら「この場所＆ヒーローでのおまかせ3人」を自動提案
  const initKeys = pickMode
    ? autoParty(ctx.pool, { heroTag, spotId })
    : (ctx.lastParty?.length ? ctx.lastParty.filter((k) => ctx.pool.some((c) => c.k === k)) : autoParty(ctx.pool, { heroTag }));
  let sel = new Set(initKeys);

  const sortedPool = [...ctx.pool].sort((a, b) =>
    charValue(b.id, b.sup, { heroTag, spotId }) - charValue(a.id, a.sup, { heroTag, spotId }));

  const rivalMembers = cpu ? cpuParty(cpu) : [];
  const rivalTag = cpu ? TAGS[cpu.tag] : null;

  const sub = challenge
    ? `5 人抜き ${ctx.stage + 1}/${CPUS.length} 戦目 ・ vs ${esc(cpu?.name || '')}`
    : pickMode ? `vs ${esc(cpu.name)} ・ ${RULES.partySize} 人をタップ` : `${esc(hero?.name || '')}チーム（候補 ${ctx.pool.length} 人）`;

  root.innerHTML = `
    <header class="hdr dk-hdr">
      <button class="icon-btn" type="button" data-act="back" aria-label="もどる">${ICON.back}</button>
      <h1>${pickMode ? '3 人をえらぶ' : 'マッチ候補'}<small>${sub}</small></h1>
      ${challenge || pickMode ? '' : `<button class="icon-btn" type="button" data-act="saved" aria-label="保存したチーム">${ICON.save}</button>`}
    </header>

    ${pickMode ? `
      <div class="pk-brief panel">
        ${spot ? `<button type="button" class="pk-spot" data-act="spot" style="--sc:${spot.color}">
          <span class="pk-spot-em">${spot.emoji}</span>
          <span class="pk-spot-tx"><b>${esc(spot.name)}</b><small>${esc(spot.desc)}</small></span>
        </button>` : ''}
        <div class="pk-rival" style="--cc:${cpu.color}">
          ${cpuFace(cpu, 'sm')}
          <div class="pk-rv-info">
            <div class="pk-rv-nm"><b>${esc(cpu.name)}</b>${starsHTML(cpu.stars)}${rivalTag ? `<span class="pk-rv-tag">${rivalTag.emoji}</span>` : ''}</div>
            <p class="pk-rv-sp">★ ${esc(cpu.sp.name)}：${esc(cpu.sp.desc)}</p>
          </div>
          <div class="pk-rv-pics">
            ${rivalMembers.map((m) => {
              const mc = CARD_MAP[m.id];
              const mt = TAGS[mc.tag];
              return `<button type="button" class="pk-mini" data-rv-id="${m.id}" data-rv-sup="${m.sup ? 1 : 0}" title="${esc(mc.name)}">
                ${photoHTML(mc.art, { eager: true })}<span>${mt.emoji}</span>
              </button>`;
            }).join('')}
          </div>
        </div>
      </div>
    ` : ''}

    <div class="pk-hero panel" style="--hc:${hero?.color || '#ff3b6b'}">
      <button type="button" class="pk-hbtn" data-act="hero" aria-label="リーダーの詳細">
        <span class="pk-hpic">${hero ? photoHTML(hero.art, { eager: true }) : ''}</span>
        <span class="pk-hbody">
          <span class="pk-hnm"><b>${esc(hero?.name || '')}</b><span class="pk-match-cnt" data-v="match"></span></span>
          <span class="pk-hsp">${ICON.star}${esc(hero?.sp?.name || '')}</span>
        </span>
        <span class="pk-hi">${ICON.info}</span>
      </button>
      ${pickMode ? `<div class="pk-cnt"><b data-v="count"></b><small>/${RULES.partySize}</small></div>` : ''}
    </div>

    <p class="dk-hint" data-v="hint"></p>
    <div class="card-grid pick fit" data-v="grid"></div>

    <footer class="dk-foot">
      ${pickMode
        ? `<button class="btn" type="button" data-act="auto">${ICON.swap}おまかせ</button>
           <button class="btn primary" type="button" data-act="go">${ICON.sword}デートへ出発！</button>`
        : `<button class="btn" type="button" data-act="reswipe">${ICON.heart}新しく出会う</button>
           <button class="btn primary" type="button" data-act="select">${ICON.sword}ライバルをえらぶ</button>`}
    </footer>`;

  const V = (k) => root.querySelector(`[data-v="${k}"]`);
  const grid = V('grid');
  let fit = null;

  function selectedCards() {
    return ctx.pool.filter((c) => sel.has(c.k));
  }

  function renderGrid() {
    const picked = pickMode ? selectedCards() : [];
    const combo = pickMode ? partyCombo(picked) : null;
    grid.innerHTML = sortedPool
      .map((c) => {
        const on = !pickMode || sel.has(c.k);
        const eff = effectiveStats(c.id, c.sup, { heroTag, spotId, comboId: on && combo ? combo.id : null });
        return `<div class="pick-cell${on ? ' on' : ''}${pickMode ? '' : ' browse'}" data-k="${esc(c.k)}" role="${pickMode ? 'checkbox' : 'button'}" aria-checked="${on}" tabindex="0">
          ${thumbCard(c.id, c.sup, { eff })}
          ${pickMode ? `<span class="chk">${ICON.check}</span>` : ''}
          ${fresh.has(c.k) ? '<span class="new">NEW</span>' : ''}
          <button class="ib" type="button" data-info aria-label="${esc(CARD_MAP[c.id].name)}の詳細">${ICON.info}</button>
        </div>`;
      })
      .join('');
    fit?.refit();
  }

  function renderSum() {
    const cards = pickMode ? selectedCards() : ctx.pool;
    const matchN = cards.filter((c) => CARD_MAP[c.id]?.tag === heroTag).length;
    const combo = pickMode ? partyCombo(cards) : null;
    const baseTxt = matchN > 0 ? `💖×${matchN}` : '💖 0';
    V('match').textContent = combo ? `${baseTxt}・${combo.badge}` : baseTxt;
    V('match').classList.toggle('hot', matchN > 0 || !!combo);
    const hint = V('hint');
    hint.classList.remove('warn');
    if (pickMode) {
      const n = cards.length;
      V('count').textContent = n;
      V('count').classList.toggle('short', n < RULES.partySize);
      if (n < RULES.partySize) {
        const lack = RULES.partySize - n;
        const spare = ctx.pool.length - n;
        hint.textContent = spare > 0
          ? `あと ${lack} 人えらべます（いないと「新人タロウ」が同行）`
          : `足りない ${lack} 人は「新人タロウ」が同行します`;
        hint.classList.add('warn');
      } else {
        hint.textContent = `${ctx.pool.length} 人から ${RULES.partySize} 人 ・ 長押しかⓘで詳細`;
      }
    } else {
      hint.textContent = `マッチした ${ctx.pool.length} 人 ・ タップで詳細`;
    }
  }

  function toggle(cell) {
    if (!pickMode) {
      const c = ctx.pool.find((x) => x.k === cell.dataset.k);
      if (c) showCardDetail(c.id, c.sup, { heroMatch: CARD_MAP[c.id]?.tag === heroTag });
      return;
    }
    const k = cell.dataset.k;
    if (sel.has(k)) {
      sel.delete(k);
      sfx('tap');
    } else {
      if (sel.size >= RULES.partySize) {
        sfx('error');
        toast(`連れていけるのは ${RULES.partySize} 人まで！先に外す人をタップしてね`);
        anim(V('count').parentElement, [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 240 });
        return;
      }
      sel.add(k);
      sfx('select');
    }
    renderGrid();
    renderSum();
  }

  pressable(grid, '.pick-cell', {
    tap: (cell, e) => {
      const c = ctx.pool.find((x) => x.k === cell.dataset.k);
      if (e.target.closest('[data-info]')) {
        if (c) showCardDetail(c.id, c.sup, { heroMatch: CARD_MAP[c.id]?.tag === heroTag });
        return;
      }
      toggle(cell);
    },
    long: (cell) => {
      const c = ctx.pool.find((x) => x.k === cell.dataset.k);
      if (c) showCardDetail(c.id, c.sup, { heroMatch: CARD_MAP[c.id]?.tag === heroTag });
    },
  });

  function openSaved() {
    const s = app.s;
    const render = () => `<h2>${ICON.save} 保存したチーム</h2>
      <p class="muted">いまのリーダーとマッチ候補を ${SLOTS} つまで保存できます。</p>
      <div class="slot-list">${s.saved
        .map((sv, i) => {
          if (!sv) {
            return `<div class="slot-row empty"><div class="si"><b>空き ${i + 1}</b></div>
              <button class="btn gold" type="button" data-save="${i}">ここに保存</button></div>`;
          }
          const sh = HERO_MAP[sv.heroId];
          const top3 = sv.pool.slice(0, 3);
          return `<div class="slot-row"><div class="si"><b>${esc(sv.name || partyName(sv.heroId))}</b><small>リーダー：${esc(sh?.name || '')} ・ 候補 ${sv.pool.length} 人 ・ ${fmtDate(sv.at)}</small>
              <div class="mini">${top3.map((c) => thumbCard(c.id, c.sup)).join('')}</div></div>
            <div class="sb">
              <button class="btn blue" type="button" data-load="${i}">よびだす</button>
              <button class="btn" type="button" data-save="${i}">上書き</button>
              <button class="btn plain del" type="button" data-del="${i}" aria-label="消す">${ICON.trash}</button>
            </div></div>`;
        })
        .join('')}</div>`;
    const sh = openSheet(render(), { cls: 'saved-wrap', label: '保存したチーム' });
    sh.el.addEventListener('click', async (e) => {
      const sv = e.target.closest('[data-save]');
      const ld = e.target.closest('[data-load]');
      const dl = e.target.closest('[data-del]');
      if (sv) {
        const i = +sv.dataset.save;
        if (s.saved[i] && !(await confirmBox('上書きしますか？', `「${s.saved[i].name}」は消えます。`))) return;
        s.saved[i] = {
          name: ctx.name,
          heroId: ctx.heroId,
          pool: clone(ctx.pool),
          lastParty: [...(ctx.lastParty || [])],
          at: Date.now(),
        };
        app.save();
        sfx('unlock');
        toast('保存しました');
        sh.body.innerHTML = render();
      } else if (ld) {
        const i = +ld.dataset.load;
        if (!(await confirmBox('よびだしますか？', 'いまのチームは入れかわります。', 'よびだす'))) return;
        const d = clone(s.saved[i]);
        s.current = { name: d.name, heroId: d.heroId, pool: d.pool, lastParty: d.lastParty || [], fresh: [] };
        app.save();
        await sh.close();
        toast(`「${d.name}」をよびだしました`);
        app.go('deck', { from: 'saved', mode: 'free' });
      } else if (dl) {
        const i = +dl.dataset.del;
        if (!(await confirmBox('消しますか？', `保存した「${s.saved[i].name}」を消します。`, '消す', 'やめる', true))) return;
        s.saved[i] = null;
        app.save();
        sh.body.innerHTML = render();
      }
    });
  }

  root.addEventListener('click', (e) => {
    const rv = e.target.closest('[data-rv-id]');
    if (rv) {
      sfx('tap');
      showCardDetail(rv.dataset.rvId, rv.dataset.rvSup === '1', { note: `${cpu.name}のパーティメンバーです。` });
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    sfx('tap');
    if (a === 'back') {
      // 来た画面へもどる（ライバルえらび・結果から開いたときはそこへ）
      if (pickMode && !challenge) app.go('select');
      else if (!pickMode && from === 'select') app.go('select');
      else app.go('title');
    } else if (a === 'hero') {
      openSheet(`<h2>リーダー：${esc(hero?.name || '')}</h2>
        <div class="howto">
          <p>${esc(hero?.passive || '')}</p>
          <p>${ICON.star} 必殺：<b>${esc(hero?.sp?.name || '')}</b>（${esc(hero?.sp?.desc || '')}）</p>
        </div>
        <button class="btn primary wide" type="button" data-x>とじる</button>`, { label: 'リーダーの詳細' });
    } else if (a === 'spot') {
      if (spot) toast(`${spot.emoji} ${spot.name}：${spot.desc}`);
    } else if (a === 'saved') {
      openSaved();
    } else if (a === 'auto') {
      sel = new Set(autoParty(ctx.pool, { heroTag, spotId }));
      renderGrid();
      renderSum();
      sfx('buff');
      toast('場所と相性に合う 3 人を選びました');
    } else if (a === 'go') {
      if (fresh.size) ctx.holder.fresh = [];
      const keys = ctx.pool.filter((c) => sel.has(c.k)).map((c) => c.k);
      app.toBattle(cpu, keys, spotId, ctx.mode);
    } else if (a === 'reswipe') {
      app.startNew('free');
    } else if (a === 'select') {
      app.go('select');
    }
  });

  renderGrid();
  renderSum();
  fit = fitGrid(grid, { gapX: 8, gapY: 10, maxW: 124 });
  if (pickMode && !app.s.tips.party) {
    app.s.tips.party = true;
    app.save();
    openSheet(`<h2>デートに連れていく 3 人を選ぼう</h2>
      <div class="howto">
        <p>上の<b>「今日のデート場所」</b>と<b>「相手のメンバー」</b>を見て、マッチ候補から <b>3 人だけ</b> 選んで出陣します！</p>
        <p>カードの左上についている <b>💖</b> はリーダーとの相性◎、<b>📍</b> は今日のデート場所ボーナスありのしるし。</p>
        <p>迷ったら最初に選ばれている 3 人のまま「デートへ出発！」を押してOKです。</p>
      </div>
      <button class="btn primary wide" type="button" data-x>わかった</button>`, { label: '3 人を選ぼう' });
  }
  return { unmount: () => fit?.stop() };
}
