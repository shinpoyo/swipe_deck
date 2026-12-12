// 4人パーティ（ヒーロー応援枠＋3人デートメンバー）シンプル対戦画面
// 自分のターン：行動できる味方1人をタップ → ねらう相手1人をタップ！
// 試合中1回だけ、下のヒーローバーから「★ 必殺アピール」をいつでも発動できる。

import { HERO_MAP, SPOT_MAP, TAGS, SKILLS } from '../rules.js';
import { cpuParty, cpuLeader } from '../cpus.js';
import {
  createBattle,
  canAct,
  actableSlots,
  legalTargets,
  previewDamage,
  actUnit,
  useHeroSp,
  surrender,
  snapUnit,
} from '../engine.js';
import { chooseMove } from '../ai.js';
import { shortText } from '../text.js';
import { photoHTML } from '../art.js';
import { battleMemberTile } from '../ui/cardview.js';
import { showCardDetail } from '../ui/detail.js';
import { ICON } from '../ui/icons.js';
import { el, esc, anim, wait, dur, openSheet, confirmBox, burst, centerOf, motion } from '../ui/dom.js';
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
  let phase = 'intro'; // intro | me | cpu | over
  let busy = true;
  let selSlot = null; // 選択中の味方スロット (0|1|2)
  let alive = true;
  let surrendered = false;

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

    <div class="bt-sel-v3" data-sel></div>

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
  const P = (i) => vm.players[i];

  // ------------------------------------------------------------ 描画

  function tileEl(p, slot) {
    return root.querySelector(`.bm-tile[data-p="${p}"][data-slot="${slot}"]`);
  }

  function renderRows() {
    const canMe = phase === 'me' && !busy;
    const legal = canMe && selSlot !== null ? legalTargets(st, 0, selSlot) : [];
    const selUnit = selSlot !== null ? st.players[0].units[selSlot] : null;
    const isAoe = !!(selUnit && selUnit.skill.op === 'sweep');
    const ignoresGuard = !!(selUnit && (selUnit.skill.op === 'snipe' || (selUnit.synergy?.op === 'withGuardBonus' && st.players[0].units.some((a) => a.alive && a.guard))));

    // 相手 3 人
    Q('[data-row="1"]').innerHTML = SLOTS.map((slot) => {
      const u = P(1).units[slot];
      const targetable = canMe && legal.includes(slot);
      let dmgHint = null;
      if (targetable && selUnit) {
        const rawDmg = previewDamage(st, 0, selUnit, st.players[1].units[slot]);
        const eff = u.guard && !ignoresGuard ? Math.max(1, Math.ceil(rawDmg / 2)) : rawDmg;
        dmgHint = eff;
      }
      return battleMemberTile(u, { targetable, aoeTarget: targetable && isAoe, dmgHint });
    }).join('');

    // 自分 3 人
    Q('[data-row="0"]').innerHTML = SLOTS.map((slot) => {
      const u = P(0).units[slot];
      const actOk = canMe && canAct(st, 0, slot);
      return battleMemberTile(u, { canAct: actOk, selected: selSlot === slot });
    }).join('');
  }

  function renderBars() {
    const t = Q('[data-turn]');
    t.textContent = `R ${vm.round}`;
    t.classList.toggle('mine', vm.active === 0);

    const opSp = Q('[data-sp-op]');
    opSp.classList.toggle('used', P(1).spUsed);
    opSp.innerHTML = P(1).spUsed ? '<span>必殺 使用済</span>' : `<span>★ ${esc(cpu.sp.name)}</span>`;

    const spBtn = Q('[data-act="hero-sp"]');
    const canSp = phase === 'me' && !busy && !P(0).spUsed;
    spBtn.disabled = !canSp;
    spBtn.classList.toggle('used', P(0).spUsed);
    spBtn.classList.toggle('ready', canSp);
    spBtn.innerHTML = P(0).spUsed
      ? `${ICON.check}<span><b>使用済</b><small>必殺</small></span>`
      : `${ICON.star}<span><b>必殺！</b><small>${esc(hero.sp.name)}</small></span>`;
  }

  function renderPrompt(customLog = null) {
    const box = Q('[data-sel]');
    if (customLog) {
      box.innerHTML = `<div class="bt-hint-bar log-mode"><p>${esc(customLog)}</p></div>`;
      return;
    }
    if (phase === 'me' && !busy) {
      if (selSlot !== null) {
        const u = st.players[0].units[selSlot];
        const sk = SKILLS[u.skill.op] || SKILLS.strike;
        const aoe = u.skill.op === 'sweep';
        const ignoreG = u.skill.op === 'snipe' || (u.synergy?.op === 'withGuardBonus' && st.players[0].units.some((a) => a.alive && a.guard));
        const hasGuard = legalTargets(st, 0, selSlot).every((s) => st.players[1].units[s].guard) && !ignoreG && !aoe;
        box.innerHTML = `<div class="bt-hint-bar picked" style="--tc:${TAGS[u.tag]?.color || '#ff3b6b'}">
          <div class="bh-tx">
            <b>${TAGS[u.tag]?.emoji || ''}${esc(u.name)} <small>${esc(sk.badge)}</small></b>
            <span>${esc(shortText(u.id, u.sup))}</span>
          </div>
          ${aoe
            ? '<button class="btn primary sm" type="button" data-act="fire-aoe">全員へアピール！</button>'
            : `<span class="bh-cta">${hasGuard ? '🛡️ガード中の相手をタップ' : 'ねらう相手をタップ！'}</span>`}
        </div>`;
      } else {
        box.innerHTML = '<div class="bt-hint-bar"><p><b>あなたのターン！</b> 下の 3 人から行動するメンバーをタップ</p></div>';
      }
      return;
    }
    if (phase === 'cpu') {
      box.innerHTML = `<div class="bt-hint-bar"><p>${esc(cpu.name)}が考え中…</p></div>`;
    } else {
      box.innerHTML = '<div class="bt-hint-bar"><p>デート対決スタート！</p></div>';
    }
  }

  function renderAll(customLog = null) {
    renderRows();
    renderBars();
    renderPrompt(customLog);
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
        renderPrompt(`★ ${e.hero}の必殺「${e.name}」！`);
        const rr = root.getBoundingClientRect();
        burst(fx, rr.width / 2, rr.height * (e.p === 0 ? 0.65 : 0.32), { n: 22, spread: rr.width * 0.6, life: 900 });
        await banner(`★ ${esc(e.hero)}：${esc(e.name)}！`, esc(e.desc), e.p === 0 ? 'me' : 'op');
        break;
      }
      case 'act': {
        renderPrompt(`${e.name}のアピール！`);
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
        renderPrompt(`${e.name}：${text}`);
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
        renderPrompt(e.label);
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
        renderPrompt(e.label);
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

  // ------------------------------------------------------------ 進行

  function enterMyTurn() {
    phase = 'me';
    busy = false;
    // 行動できる味方が 1 人だけなら自動選択してさらに時短！
    const avail = actableSlots(st, 0);
    selSlot = avail.length === 1 ? avail[0] : null;
    renderAll();
  }

  async function doMyAct(slot, targetSlot) {
    if (phase !== 'me' || busy) return;
    busy = true;
    selSlot = null;
    renderAll();
    await runEvents(() => actUnit(st, 0, slot, targetSlot));
    if (!alive) return;
    if (st.winner !== null) return finish();
    await cpuTurn();
  }

  async function doMyHeroSp() {
    if (phase !== 'me' || busy || st.players[0].spUsed) return;
    busy = true;
    renderAll();
    await runEvents(() => useHeroSp(st, 0));
    if (!alive) return;
    if (st.winner !== null) return finish();
    busy = false;
    renderAll();
  }

  async function cpuTurn() {
    phase = 'cpu';
    busy = true;
    selSlot = null;
    renderAll();
    await wait(380);
    if (!alive) return;
    const mv = chooseMove(st, 1, cpu.level);
    if (mv.useSp) {
      await runEvents(() => useHeroSp(st, 1));
      if (!alive) return;
      if (st.winner !== null) return finish();
      await wait(240);
    }
    if (mv.slot !== null && mv.target !== null) {
      await runEvents(() => actUnit(st, 1, mv.slot, mv.target));
      if (!alive) return;
      if (st.winner !== null) return finish();
    }
    enterMyTurn();
  }

  async function finish() {
    if (phase === 'over') return;
    phase = 'over';
    busy = true;
    selSlot = null;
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
    if (!alive) return;
    app.battleDone({ cpu, heroId, mode, winner: w, st, party, spotId, surrendered });
  }

  // ------------------------------------------------------------ シート・メニュー

  function showSpotSheet() {
    openSheet(`<div class="spot-detail" style="--sc:${spot.color}">
      <div class="sd-head"><span class="sd-em">${spot.emoji}</span><div><h2>${esc(spot.name)}</h2><p>${esc(spot.desc)}</p></div></div>
      <p class="muted small">今日のデート場所の効果は、試合開始時または毎ラウンド終了時に両陣営へ適用されます。</p>
      <button class="btn primary wide" type="button" data-x>とじる</button>
    </div>`, { label: spot.name });
  }

  function showHeroSheet() {
    openSheet(`<div class="spot-detail" style="--sc:${hero.color}">
      <div class="sd-head">
        <div class="hb-face lg">${photoHTML(hero.art, { eager: true })}</div>
        <div><h2>${esc(hero.name)}（リーダー）</h2><p>${esc(hero.passive)}</p></div>
      </div>
      <div class="hsk sp">
        <span class="hsk-lbl">${ICON.star} 必殺アピール（試合中 1 回）</span>
        <b>${esc(hero.sp.name)}</b>
        <p>${esc(hero.sp.desc)}</p>
      </div>
      <p class="muted small">必殺アピールは自分のターン中、通常メンバーの行動とは別枠でいつでも使えます。</p>
      <button class="btn primary wide" type="button" data-x>とじる</button>
    </div>`, { label: hero.name });
  }

  function showRules() {
    return openSheet(`<h2>デート対決のルール（超シンプル！）</h2>
      <div class="howto">
        <p><b>相手の 3 人のハートを全員 0</b> にしたら勝ち！</p>
        <p>自分のターンにやることは <b>「下の 3 人から 1 人タップ → ねらう相手を 1 人タップ」</b> だけ！</p>
        <p>行動したメンバーは次のターンだけ<b>休憩中</b>になります（残り 1 人になったら連続行動OK）。</p>
        <p><b>🛡️ガード</b>中の相手がいるときは、その人を優先してねらいます（ダメージ半減）。<b>貫通</b>スキルなら無視できます。</p>
        <p>下のリーダーバーにある <b>★ 必殺アピール</b> は試合中 1 回だけ、自分のターンにいつでも追加発動できます！</p>
      </div>
      <button class="btn primary wide" type="button" data-x>わかった</button>`, { label: '対戦のルール' });
  }

  function openMenu() {
    const s = app.s.settings;
    const render = () => `<h2>メニュー</h2>
      <div class="menu-list">
        <button class="btn wide" type="button" data-m="fast">${ICON.fast}対戦のはやさ：${s.fast ? 'はやい' : 'ふつう'}</button>
        <button class="btn wide" type="button" data-m="sound">${s.sound ? ICON.soundOn : ICON.soundOff}効果音：${s.sound ? 'あり' : 'なし'}</button>
        <button class="btn wide" type="button" data-m="rules">${ICON.question}対戦のルール</button>
        <button class="btn danger wide" type="button" data-m="give"${phase === 'over' ? ' disabled' : ''}>${ICON.flag}こうさんする</button>
      </div>`;
    const sh = openSheet(render(), { label: 'メニュー' });
    sh.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const m = b.dataset.m;
      if (m === 'fast' || m === 'sound') {
        s[m] = !s[m];
        app.applySettings();
        app.save();
        sh.body.innerHTML = render();
      } else if (m === 'rules') {
        showRules();
      } else if (m === 'give') {
        const ok = await confirmBox('こうさんしますか？', mode === 'challenge' ? '負けになり、5人抜きチャレンジは終わります。' : 'この対戦は負けになります。', 'こうさん', 'やめる', true);
        if (!ok) return;
        await sh.close();
        if (phase === 'over') return;
        surrendered = true;
        busy = true;
        if (alive) await runEvents(() => surrender(st, 0));
        finish();
      }
    });
  }

  // ------------------------------------------------------------ 入力

  let lpTimer = 0;
  let lpFired = false;
  root.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('.bm-tile');
    if (!t) return;
    clearTimeout(lpTimer);
    lpFired = false;
    lpTimer = setTimeout(() => {
      const u = P(+t.dataset.p).units[+t.dataset.slot];
      if (u) {
        lpFired = true;
        showCardDetail(u.id, u.sup, { unit: u });
      }
    }, 520);
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(ev, () => clearTimeout(lpTimer));

  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (a) {
      const act = a.dataset.act;
      if (act === 'menu') { sfx('tap'); openMenu(); }
      else if (act === 'spot-info') { sfx('tap'); showSpotSheet(); }
      else if (act === 'hero-info') { sfx('tap'); showHeroSheet(); }
      else if (act === 'hero-sp') { doMyHeroSp(); }
      else if (act === 'fire-aoe' && selSlot !== null) {
        const tgts = legalTargets(st, 0, selSlot);
        if (tgts.length) doMyAct(selSlot, tgts[0]);
      }
      return;
    }

    const tile = e.target.closest('.bm-tile');
    if (tile) {
      if (lpFired) { lpFired = false; return; }
      const p = +tile.dataset.p;
      const slot = +tile.dataset.slot;
      const u = P(p).units[slot];
      if (!u) return;

      if (p === 0 && phase === 'me' && !busy) {
        if (canAct(st, 0, slot)) {
          selSlot = selSlot === slot ? null : slot;
          if (selSlot !== null) sfx('select');
          else sfx('tap');
          renderAll();
        } else {
          sfx('tap');
          showCardDetail(u.id, u.sup, { unit: u });
        }
        return;
      }

      if (p === 1 && phase === 'me' && !busy && selSlot !== null) {
        const tgts = legalTargets(st, 0, selSlot);
        if (tgts.includes(slot)) {
          doMyAct(selSlot, slot);
          return;
        }
        if (u.alive) {
          sfx('error');
          renderPrompt('🛡️ ガード中の相手を先にねらおう！');
          return;
        }
      }

      sfx('tap');
      showCardDetail(u.id, u.sup, { unit: u });
      return;
    }

    if (e.target.closest('[data-rival]') && phase !== 'over') {
      say(cpu.lines.start, 1800);
    }
  });

  // ------------------------------------------------------------ 開始演出

  (async () => {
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
    if (!alive) return;
    sfx('turn');
    const sub = myCombo ? `${spot.desc} ／ ${myCombo.badge}発動！` : spot.desc;
    await banner(`${spot.emoji} ${esc(spot.name)}`, esc(sub), 'me');
    if (!alive) return;
    enterMyTurn();
  })();

  return {
    unmount() {
      alive = false;
      clearTimeout(sayTimer);
    },
  };
}
