// 4人パーティ（リーダー応援枠＋3人デートメンバー）オートバトル画面
// 通常行動は AI がシナジーを活かして自動進行！
// 試合中 1 回の「★ 必殺アピール」だけ、好きなタイミングで押せる（演出中でも予約OK）。

import { HERO_MAP, SPOT_MAP, TAGS } from '../rules.js';
import { cpuParty, cpuLeader } from '../cpus.js';
import {
  createBattle,
  actUnit,
  useHeroSp,
  surrender,
  snapUnit,
} from '../engine.js';
import { chooseMove } from '../ai.js';
import { photoHTML } from '../art.js';
import { battleMemberTile } from '../ui/cardview.js';
import { showCardDetail } from '../ui/detail.js';
import { ICON } from '../ui/icons.js';
import { el, esc, anim, wait, dur, openSheet, confirmBox, burst, centerOf, motion, speedOf, nextSpeed } from '../ui/dom.js';
import { sfx } from '../audio.js';
import { cpuFace } from './select.js';

const SLOTS = [0, 1, 2];

function vmFrom(st) {
  return {
    turn: st.turn,
    round: st.round,
    active: st.active,
    players: st.players.map((p) => ({
      spUsed: p.spUsed,
      units: p.units.map((u) => snapUnit(u)),
    })),
  };
}

export default function battleScreen(root, { cpu, heroId, party, spotId, mode, stage }, app) {
  const hero = HERO_MAP[heroId];
  const rivalLeader = cpuLeader(cpu);
  const spot = SPOT_MAP[spotId];
  const st = createBattle({
    parties: [party, cpuParty(cpu)],
    heroes: [hero, rivalLeader],
    spotId,
    first: 0, // プレイヤー先行で気持ちよく開始
  });
  let vm = vmFrom(st);
  let phase = 'intro'; // intro | auto | over
  let actingSide = null;
  let actingSlot = null;
  let spQueued = false;
  let spWake = null;
  let alive = true;
  let surrendered = false;
  let reported = false;
  let pauseCount = 0;
  let pauseWaiters = [];

  const myMatchCount = st.players[0].units.filter((u) => u.heroMatch).length;
  const myCombo = st.players[0].combo;
  const heroTag = TAGS[hero.tag];
  const matchLabel = myCombo
    ? `💖 相性×${myMatchCount}・${myCombo.badge}`
    : `💖 相性×${myMatchCount}`;

  root.innerHTML = `
  <div class="bt bt-v3">
    <header class="bt-bar op">
      <div class="bt-op-who" data-rival>${cpuFace(cpu, 'sm')}<div class="pn"><b>${esc(cpu.name)}</b>${mode === 'challenge' ? `<small>${stage + 1}/5戦目</small>` : `<small>${esc(cpu.title)}</small>`}</div></div>
      <div class="bt-rv-sp" data-sp-op>
        <span>★ ${esc(cpu.sp.name)}</span>
      </div>
      <button class="icon-btn sm" type="button" data-act="menu" aria-label="メニュー">${ICON.menu}</button>
      <p class="say" data-say hidden></p>
    </header>

    <div class="arena-v3">
      <div class="party-row op" data-row="1"></div>

      <div class="bt-spot-strip" style="--sc:${spot.color}" data-act="spot-info" role="button" tabindex="0">
        <span class="bs-em">${spot.emoji}</span>
        <div class="bs-tx">
          <b>${esc(spot.name)}</b>
          <span>${esc(spot.desc)}</span>
        </div>
        <span class="bs-turn" data-turn>R 1</span>
      </div>

      <div class="party-row me" data-row="0"></div>
    </div>

    <div class="bt-sel-v3">
      <div class="bt-hint-bar auto-bar">
        <span class="auto-pill">AUTO</span>
        <p data-log>デート対決スタート！</p>
        <button class="speed-btn" type="button" data-act="speed" aria-label="対戦スピード切替">1x</button>
      </div>
    </div>

    <footer class="hero-bar" style="--hc:${hero.color};--tc:${heroTag?.color || '#ff3b6b'}">
      <div class="hb-face" data-act="hero-info" role="button" tabindex="0">
        ${photoHTML(hero.art, { eager: true })}
        <span class="hb-em">${heroTag?.emoji || ''}</span>
      </div>
      <div class="hb-info" data-act="hero-info">
        <div class="hb-nm"><b>${esc(hero.name)}</b><span class="hb-match${myMatchCount || myCombo ? ' on' : ''}">${esc(matchLabel)}</span></div>
        <p>${esc(hero.sp.desc)}</p>
      </div>
      <button class="btn sp-btn" type="button" data-act="hero-sp" disabled>
        ${ICON.star}<span><b>必殺</b><small>${esc(hero.sp.name)}</small></span>
      </button>
    </footer>

    <div class="fxl" data-fx></div>
  </div>`;

  const Q = (s) => root.querySelector(s);
  const fx = Q('[data-fx]');
  const logEl = Q('[data-log]');
  const P = (i) => vm.players[i];

  // ------------------------------------------------------------ ポーズ管理（シート閲覧中は自動一時停止）

  function waitIfPaused() {
    if (pauseCount <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      pauseWaiters.push(resolve);
    });
  }

  function resumeCheck() {
    if (pauseCount > 0) return;
    const list = pauseWaiters;
    pauseWaiters = [];
    for (const r of list) r();
  }

  function trackSheet(sh) {
    if (!sh?.closed) return sh;
    pauseCount++;
    sh.closed.finally(() => {
      pauseCount = Math.max(0, pauseCount - 1);
      resumeCheck();
    });
    return sh;
  }

  /** 必殺予約が入ったら即座に切り上げられるウェイト */
  function waitWithSpCheck(ms) {
    if (spQueued && !st.players[0].spUsed) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finishWait = () => {
        if (done) return;
        done = true;
        if (spWake === finishWait) spWake = null;
        clearTimeout(tid);
        resolve();
      };
      spWake = finishWait;
      const tid = setTimeout(finishWait, dur(ms));
    });
  }

  // ------------------------------------------------------------ 描画

  function tileEl(p, slot) {
    return root.querySelector(`.bm-tile[data-p="${p}"][data-slot="${slot}"]`);
  }

  function setLog(text) {
    if (logEl) logEl.textContent = text;
  }

  // タイルは作りなおさず、変わったところだけ書きかえる（動いている演出が途中で消えないように）
  function patchRow(row, htmls) {
    const tiles = [...row.children];
    if (tiles.length !== htmls.length) {
      row.innerHTML = htmls.join('');
      return;
    }
    htmls.forEach((h, i) => {
      const old = tiles[i];
      const neu = el(h);
      if (!neu || old.outerHTML === neu.outerHTML) return;
      if (old.tagName !== neu.tagName) {
        old.replaceWith(neu);
        return;
      }
      for (const at of [...old.attributes]) if (!neu.hasAttribute(at.name)) old.removeAttribute(at.name);
      for (const at of [...neu.attributes]) if (old.getAttribute(at.name) !== at.value) old.setAttribute(at.name, at.value);
      if (old.innerHTML !== neu.innerHTML) old.innerHTML = neu.innerHTML;
    });
  }

  function renderRows() {
    for (const p of [1, 0]) {
      patchRow(Q(`[data-row="${p}"]`), SLOTS.map((slot) =>
        battleMemberTile(P(p).units[slot], { selected: actingSide === p && actingSlot === slot })));
    }
  }

  function renderBars() {
    const t = Q('[data-turn]');
    t.textContent = `R ${vm.round}`;
    t.classList.toggle('mine', vm.active === 0);

    const opSp = Q('[data-sp-op]');
    opSp.classList.toggle('used', P(1).spUsed);
    opSp.innerHTML = P(1).spUsed ? '<span>必殺 使用済</span>' : `<span>★ ${esc(cpu.sp.name)}</span>`;

    const speedBtn = Q('[data-act="speed"]');
    const sp = speedOf(app.s.settings.speed);
    speedBtn.textContent = sp.label;
    speedBtn.classList.toggle('on', sp.id !== 'slow');
    speedBtn.setAttribute('aria-label', `対戦のスピード：${sp.name}（タップで切り替え）`);

    const spBtn = Q('[data-act="hero-sp"]');
    const used = P(0).spUsed || st.players[0].spUsed;
    const canTapSp = phase === 'auto' && !used;
    spBtn.disabled = !canTapSp;
    spBtn.classList.toggle('used', used);
    spBtn.classList.toggle('ready', canTapSp && !spQueued);
    spBtn.classList.toggle('queued', canTapSp && spQueued);
    if (used) {
      spBtn.innerHTML = `${ICON.check}<span><b>使用済</b><small>必殺</small></span>`;
    } else if (spQueued) {
      spBtn.innerHTML = `${ICON.star}<span><b>発動予約！</b><small>次の番で発動</small></span>`;
    } else {
      spBtn.innerHTML = `${ICON.star}<span><b>必殺！</b><small>${esc(hero.sp.name)}</small></span>`;
    }
  }

  function renderAll(customLog = null) {
    renderRows();
    renderBars();
    if (customLog) setLog(customLog);
  }

  let sayTimer = 0;
  function say(text, ms = 2200) {
    const b = Q('[data-say]');
    b.textContent = text;
    b.hidden = false;
    anim(b, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.2,.9,.3,1.4)', raw: true });
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { b.hidden = true; }, ms);
  }

  // ------------------------------------------------------------ 演出

  function popupOn(elm, html, cls) {
    if (!elm) return;
    const c = centerOf(elm, root);
    const p = el(`<div class="pop ${cls}">${html}</div>`);
    p.style.left = `${c.x}px`;
    p.style.top = `${c.y}px`;
    fx.append(p);
    anim(p, [
      { transform: 'translate(-50%, -20%) scale(.5)', opacity: 0 },
      { transform: 'translate(-50%, -70%) scale(1.16)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%, -90%) scale(1)', opacity: 1, offset: 0.72 },
      { transform: 'translate(-50%, -130%) scale(.95)', opacity: 0 },
    ], { duration: 880 }).then(() => p.remove());
  }

  function shake(elm, n = 6) {
    if (!elm || motion.reduce) return;
    anim(elm, [
      { transform: 'translate(0,0)' },
      { transform: `translate(${-n}px, 2px)` },
      { transform: `translate(${n}px, -2px)` },
      { transform: `translate(${-n / 2}px, 0)` },
      { transform: 'translate(0,0)' },
    ], { duration: 260 });
  }

  function flash(elm, cls) {
    if (!elm) return;
    elm.classList.remove(cls);
    void elm.offsetWidth;
    elm.classList.add(cls);
    setTimeout(() => elm.classList.remove(cls), dur(520));
  }

  async function lunge(fromP, fromSlot, toP, toSlot, aoe = false) {
    const a = tileEl(fromP, fromSlot);
    if (!a) return;
    let dx = 0;
    let dy = fromP === 0 ? -42 : 42;
    if (!aoe) {
      const b = tileEl(toP, toSlot);
      if (b) {
        const ca = centerOf(a, root);
        const cb = centerOf(b, root);
        dx = (cb.x - ca.x) * 0.45;
        dy = (cb.y - ca.y) * 0.45;
      }
    }
    a.classList.add('attacking');
    await anim(a, [
      { transform: 'none' },
      { transform: `translate(${-dx * 0.1}px, ${-dy * 0.1}px) scale(1.05)`, offset: 0.3 },
      { transform: `translate(${dx}px, ${dy}px) scale(1.1)` },
    ], { duration: 220, easing: 'cubic-bezier(.5,0,.9,.6)' });
    sfx(aoe ? 'spell' : 'hit');
    anim(a, [{ transform: `translate(${dx}px, ${dy}px) scale(1.1)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' })
      .then(() => a.classList.remove('attacking'));
  }

  async function banner(text, sub = '', cls = '') {
    const b = el(`<div class="banner ${cls}"><span>${text}</span>${sub ? `<small>${sub}</small>` : ''}</div>`);
    fx.append(b);
    await anim(b, [{ transform: 'translate(-50%, -50%) scaleY(0)', opacity: 0 }, { transform: 'translate(-50%, -50%) scaleY(1)', opacity: 1 }], { duration: 150, easing: 'ease-out' });
    await wait(sub ? 640 : 420);
    await anim(b, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
    b.remove();
  }

  // ------------------------------------------------------------ イベント再生

  let lastChain = 0;

  async function show(e) {
    switch (e.t) {
      case 'heroSp': {
        P(e.p).spUsed = true;
        renderBars();
        sfx('super');
        setLog(`★ ${e.hero}の必殺「${e.name}」！`);
        const rr = root.getBoundingClientRect();
        burst(fx, rr.width / 2, rr.height * (e.p === 0 ? 0.65 : 0.32), { n: 22, spread: rr.width * 0.6, life: 900 });
        await banner(`★ ${esc(e.hero)}：${esc(e.name)}！`, esc(e.desc), e.p === 0 ? 'me' : 'op');
        break;
      }
      case 'act': {
        setLog(`${e.name}のアピール！`);
        await lunge(e.p, e.slot, 1 - e.p, e.target, e.aoe);
        break;
      }
      case 'guardBreak': {
        const u = P(e.p).units[e.slot];
        u.guard = false;
        renderRows();
        const elm = tileEl(e.p, e.slot);
        sfx('block');
        popupOn(elm, '🛡️半減！', 'tag blue');
        await wait(140);
        break;
      }
      case 'damage': {
        const u = P(e.p).units[e.slot];
        u.hp = e.hp;
        renderRows();
        const elm = tileEl(e.p, e.slot);
        shake(elm);
        flash(elm, 'hurt');
        popupOn(elm, `-${e.n}`, 'dmg');
        await wait(180);
        break;
      }
      case 'ko': {
        const elm = tileEl(e.p, e.slot);
        sfx('death');
        popupOn(elm, 'DOWN!', 'tag purple');
        if (elm) {
          await anim(elm, [
            { transform: 'scale(1)', filter: 'brightness(1.4)' },
            { transform: 'scale(.92)', filter: 'grayscale(1) brightness(.7)' },
          ], { duration: 280 });
        }
        P(e.p).units[e.slot].alive = false;
        P(e.p).units[e.slot].guard = false;
        renderRows();
        await wait(160);
        break;
      }
      case 'heal': {
        const u = P(e.p).units[e.slot];
        u.hp = e.hp;
        renderRows();
        const elm = tileEl(e.p, e.slot);
        flash(elm, 'glow');
        sfx('heal');
        popupOn(elm, `+${e.n}`, 'heal');
        await wait(160);
        break;
      }
      case 'buff': {
        const u = P(e.p).units[e.slot];
        u.atk = e.atk;
        renderRows();
        const elm = tileEl(e.p, e.slot);
        flash(elm, 'glow');
        sfx('buff', lastChain);
        popupOn(elm, `魅力+${e.n}`, 'buff');
        await wait(lastChain >= 2 ? 120 : 155);
        break;
      }
      case 'synergy': {
        const elm = tileEl(e.p, e.slot);
        const c = e.chain || 1;
        lastChain = c;
        flash(elm, 'glow');
        if (elm && !motion.reduce) {
          anim(elm, [
            { transform: 'none' },
            { transform: 'translateY(-7px) scale(1.08)', offset: 0.42 },
            { transform: 'none' },
          ], { duration: 200, easing: 'ease-out' });
        }
        sfx('chain', c);
        const text = c >= 2 ? `${e.label} ×${c}` : e.label;
        const cls = c >= 3 ? 'tag chain hi' : 'tag chain';
        setLog(`${e.name}：${text}`);
        popupOn(elm, esc(text), cls);
        if (c >= 3 && elm && !motion.reduce) {
          const pt = centerOf(elm, root);
          burst(fx, pt.x, pt.y, { n: 8, spread: 48, life: 520 });
        }
        await wait(Math.max(135, 220 - c * 15));
        break;
      }
      case 'comboTick': {
        const row = Q(`[data-row="${e.p}"]`);
        sfx('chain', 2);
        setLog(e.label);
        popupOn(row, esc(e.label), 'tag chain');
        await wait(220);
        break;
      }
      case 'debuff': {
        const u = P(e.p).units[e.slot];
        u.debuff = e.debuff;
        renderRows();
        const elm = tileEl(e.p, e.slot);
        sfx('freeze');
        popupOn(elm, `魅力-${e.n}`, 'tag purple');
        await wait(160);
        break;
      }
      case 'guard': {
        const u = P(e.p).units[e.slot];
        u.guard = true;
        renderRows();
        const elm = tileEl(e.p, e.slot);
        sfx('block');
        popupOn(elm, '🛡️ガード', 'tag blue');
        await wait(150);
        break;
      }
      case 'refresh': {
        for (const u of P(e.p).units) u.rest = false;
        renderRows();
        popupOn(Q(`[data-row="${e.p}"]`), '全員行動OK！', 'tag gold');
        await wait(180);
        break;
      }
      case 'spotTick': {
        const strip = Q('.bt-spot-strip');
        flash(strip, 'glow');
        setLog(e.label);
        popupOn(strip, esc(e.label), 'tag gold');
        await wait(240);
        break;
      }
      case 'turn': {
        vm.turn = e.turn;
        vm.round = e.round;
        vm.active = e.p;
        renderBars();
        break;
      }
      case 'end':
        break;
      default:
        break;
    }
  }

  async function runEvents(fn) {
    lastChain = 0;
    const evs = fn();
    for (const e of evs) {
      if (!alive) return;
      await show(e);
    }
    if (!alive) return;
    vm = vmFrom(st);
    renderAll();
  }

  // ------------------------------------------------------------ オートバトル進行

  async function fireQueuedSp() {
    if (!spQueued || st.players[0].spUsed || st.active !== 0 || st.winner !== null) return false;
    spQueued = false;
    renderBars();
    await runEvents(() => useHeroSp(st, 0));
    return true;
  }

  async function runAutoLoop() {
    if (phase === 'over' || st.winner !== null) return; // 開始演出のあいだに降参していたら始めない
    phase = 'auto';
    renderAll('オート進行中！好きなタイミングで★必殺をタップ');

    while (alive && phase === 'auto' && st.winner === null) {
      await waitIfPaused();
      if (!alive || phase !== 'auto' || st.winner !== null) break;

      const pi = st.active;
      if (pi === 0) {
        if (await fireQueuedSp()) {
          if (!alive || st.winner !== null) break;
          await wait(220);
          await waitIfPaused();
          if (!alive || phase !== 'auto' || st.winner !== null) break;
        }

        await waitWithSpCheck(320);
        await waitIfPaused();
        if (!alive || phase !== 'auto' || st.winner !== null) break;

        if (await fireQueuedSp()) {
          if (!alive || st.winner !== null) break;
          await wait(220);
          await waitIfPaused();
          if (!alive || phase !== 'auto' || st.winner !== null) break;
        }

        const mv = chooseMove(st, 0, 'hard', Math.random, { allowSp: false });
        if (mv.slot === null || mv.target === null) break;

        actingSide = 0;
        actingSlot = mv.slot;
        renderRows();
        const actor = st.players[0].units[mv.slot];
        setLog(`あなた：${actor.name}のアピール！`);
        await wait(190);
        if (!alive || phase !== 'auto') break;

        await runEvents(() => actUnit(st, 0, mv.slot, mv.target));
        actingSide = null;
        actingSlot = null;
        renderRows();
      } else {
        setLog(`${cpu.name}のターン…`);
        await wait(320);
        await waitIfPaused();
        if (!alive || phase !== 'auto' || st.winner !== null) break;

        const mv = chooseMove(st, 1, cpu.level);
        if (mv.useSp) {
          await runEvents(() => useHeroSp(st, 1));
          if (!alive || st.winner !== null) break;
          await wait(220);
          await waitIfPaused();
          if (!alive || phase !== 'auto' || st.winner !== null) break;
        }
        if (mv.slot !== null && mv.target !== null) {
          actingSide = 1;
          actingSlot = mv.slot;
          renderRows();
          const actor = st.players[1].units[mv.slot];
          setLog(`${cpu.name}：${actor.name}のアピール！`);
          await wait(170);
          if (!alive || phase !== 'auto') break;

          await runEvents(() => actUnit(st, 1, mv.slot, mv.target));
          actingSide = null;
          actingSlot = null;
          renderRows();
        }
      }

      if (!alive || st.winner !== null) break;
      await wait(170);
    }

    if (alive && st.winner !== null && phase !== 'over') {
      await finish();
    }
  }

  function toggleSpQueue() {
    if (phase !== 'auto' || st.players[0].spUsed) return;
    spQueued = !spQueued;
    sfx(spQueued ? 'select' : 'tap');
    renderBars();
    if (spQueued) {
      setLog(`★ ${hero.name}の必殺を予約！次の自分の番で発動`);
      if (spWake) spWake();
    } else {
      setLog('必殺の予約をキャンセルしました');
    }
  }

  /** バトル中の動きの長さを、スピード設定に合わせる */
  function applyPace() {
    motion.scale = speedOf(app.s.settings.speed).pace;
  }

  function toggleSpeed() {
    app.s.settings.speed = nextSpeed(app.s.settings.speed);
    app.applySettings();
    applyPace();
    app.save();
    sfx('tap');
    renderBars();
  }

  async function finish() {
    if (phase === 'over') return;
    phase = 'over';
    spQueued = false;
    actingSide = null;
    actingSlot = null;
    renderAll();
    const w = st.winner;
    if (!alive) return;
    await wait(280);
    if (w === 0) {
      sfx('win');
      say(cpu.lines.lose, 2600);
    } else {
      sfx('lose');
      if (w === 1) say(cpu.lines.win, 2600);
    }
    const box = el(`<div class="end-banner ${w === 0 ? 'win' : w === 1 ? 'lose' : 'draw'}"><b>${w === 0 ? 'WIN!' : w === 1 ? 'LOSE…' : 'DRAW'}</b></div>`);
    fx.append(box);
    await anim(box, [
      { transform: 'translate(-50%, -50%) scale(.3) rotate(-8deg)', opacity: 0 },
      { transform: 'translate(-50%, -50%) scale(1) rotate(-4deg)', opacity: 1 },
    ], { duration: 360, easing: 'cubic-bezier(.2,.9,.3,1.4)', raw: true });
    if (w === 0) {
      const r = root.getBoundingClientRect();
      burst(fx, r.width / 2, r.height / 2, { n: 26, spread: r.width * 0.55, life: 1100 });
    }
    await new Promise((r) => setTimeout(r, 1450));
    if (!alive || reported) return;
    reported = true; // 結果を記録するのは 1 回だけ
    app.battleDone({ cpu, heroId, mode, winner: w, st, party, spotId, surrendered });
  }

  // ------------------------------------------------------------ シート・メニュー

  function showSpotSheet() {
    return trackSheet(openSheet(`<div class="spot-detail" style="--sc:${spot.color}">
      <div class="sd-head"><span class="sd-em">${spot.emoji}</span><div><h2>${esc(spot.name)}</h2><p>${esc(spot.desc)}</p></div></div>
      <p class="muted small">今日のデート場所の効果は、試合開始時または毎ラウンド終了時に両陣営へ適用されます。</p>
      <button class="btn primary wide" type="button" data-x>とじる</button>
    </div>`, { label: spot.name }));
  }

  function showHeroSheet() {
    return trackSheet(openSheet(`<div class="spot-detail" style="--sc:${hero.color};--hc:${hero.color}">
      <div class="sd-head">
        <div class="hb-face lg">${photoHTML(hero.art, { eager: true })}</div>
        <div><h2>${esc(hero.name)}（リーダー）</h2><p>${esc(hero.passive)}</p></div>
      </div>
      <div class="hsk sp">
        <span class="hsk-lbl">${ICON.star} 必殺アピール（試合中 1 回）</span>
        <b>${esc(hero.sp.name)}</b>
        <p>${esc(hero.sp.desc)}</p>
      </div>
      <p class="muted small">オート進行中でもいつでもボタンを押して発動予約できます。次の自分のターン頭に最優先で発動します。</p>
      <button class="btn primary wide" type="button" data-x>とじる</button>
    </div>`, { label: hero.name }));
  }

  function showRules() {
    return trackSheet(openSheet(`<h2>オートデート対決のルール</h2>
      <div class="howto">
        <p><b>相手の 3 人のハートを全員 0</b> にしたら勝ち！</p>
        <p>バトルは<b>オート進行</b>！あなたが選んだ 3 人が、掛け合いシナジーを活かして自動でアピールします。</p>
        <p>下のリーダーバーにある <b>★ 必殺アピール</b> は試合中 1 回だけ、好きなタイミングでタップ可能！演出中に押しても予約され、次の自分の番で最優先発動します。</p>
        <p>メンバーをタップすると進行を一時停止して詳しいスキル・連携を確認できます。右の <b>1x / 2x / 3x</b> でスピードも切り替えOK（1x がいちばんゆっくり）！</p>
      </div>
      <button class="btn primary wide" type="button" data-x>わかった</button>`, { label: '対戦のルール' }));
  }

  function openMenu() {
    const s = app.s.settings;
    const render = () => `<h2>メニュー</h2>
      <div class="menu-list">
        <button class="btn wide" type="button" data-m="fast">${ICON.fast}対戦のスピード：${speedOf(s.speed).label}（${speedOf(s.speed).name}）</button>
        <button class="btn wide" type="button" data-m="sound">${s.sound ? ICON.soundOn : ICON.soundOff}効果音：${s.sound ? 'あり' : 'なし'}</button>
        <button class="btn wide" type="button" data-m="rules">${ICON.question}対戦のルール</button>
        <button class="btn danger wide" type="button" data-m="give"${phase === 'over' ? ' disabled' : ''}>${ICON.flag}こうさんする</button>
      </div>`;
    const sh = trackSheet(openSheet(render(), { label: 'メニュー' }));
    sh.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const m = b.dataset.m;
      if (m === 'fast' || m === 'sound') {
        if (m === 'fast') s.speed = nextSpeed(s.speed);
        else s.sound = !s.sound;
        app.applySettings();
        applyPace();
        app.save();
        renderBars();
        sh.body.innerHTML = render();
      } else if (m === 'rules') {
        showRules();
      } else if (m === 'give') {
        const ok = await confirmBox('こうさんしますか？', mode === 'challenge' ? '負けになり、5人抜きチャレンジは終わります。' : 'この対戦は負けになります。', 'こうさん', 'やめる', true);
        if (!ok || !alive || phase === 'over' || st.winner !== null) return;
        // シートを閉じる前に勝敗を決めておく（閉じた瞬間にオート進行が動き出さないように）
        surrendered = true;
        surrender(st, 0);
        await sh.close();
        finish();
      }
    });
  }

  // ------------------------------------------------------------ 入力

  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (a) {
      const act = a.dataset.act;
      if (act === 'menu') { sfx('tap'); openMenu(); }
      else if (act === 'spot-info') { sfx('tap'); showSpotSheet(); }
      else if (act === 'hero-info') { sfx('tap'); showHeroSheet(); }
      else if (act === 'hero-sp') { toggleSpQueue(); }
      else if (act === 'speed') { toggleSpeed(); }
      return;
    }

    const tile = e.target.closest('.bm-tile');
    if (tile) {
      const p = +tile.dataset.p;
      const slot = +tile.dataset.slot;
      const u = P(p).units[slot];
      if (!u) return;
      sfx('tap');
      trackSheet(showCardDetail(u.id, u.sup, { unit: u }));
      return;
    }

    if (e.target.closest('[data-rival]') && phase !== 'over') {
      say(cpu.lines.start, 1800);
    }
  });

  // ------------------------------------------------------------ 開始演出

  (async () => {
    applyPace();
    renderAll();
    say(cpu.lines.start, 2400);
    if (!app.s.tips.battle) {
      app.s.tips.battle = true;
      app.save();
      const sh = showRules();
      await sh.closed;
    } else {
      await wait(420);
    }
    if (!alive || phase === 'over') return;
    sfx('turn');
    const sub = myCombo ? `${spot.desc} ／ ${myCombo.badge}発動！` : spot.desc;
    await banner(`${spot.emoji} ${esc(spot.name)}`, esc(sub), 'me');
    if (!alive || phase === 'over') return;
    runAutoLoop();
  })();

  return {
    unmount() {
      alive = false;
      app.applySettings(); // バトル以外の画面の動きの長さにもどす
      clearTimeout(sayTimer);
      if (spWake) spWake();
      pauseCount = 0;
      resumeCheck();
    },
  };
}
