// 出会い（10 人スワイプ）画面：右で LIKE、左で NOPE、上で SUPER LIKE（本命強化）
// 選んだヒーローの趣味タグを上に表示し、相性◎のプロフィールが一目でわかる

import { RULES, TAGS, HERO_MAP } from '../rules.js';
import { CARD_MAP } from '../cards.js';
import { photoHTML } from '../art.js';
import { current, decide, undo as undoDraft, canSuper, remaining, finish } from '../draft.js';
import { bigCard, cardBack, thumbCard } from '../ui/cardview.js';
import { showCardDetail } from '../ui/detail.js';
import { ICON } from '../ui/icons.js';
import { anim, wait, toast, openSheet, confirmBox, el, burst, motion, esc, pressable } from '../ui/dom.js';
import { sfx } from '../audio.js';

const STAMPS = `<div class="stamp like" aria-hidden="true">LIKE</div>
<div class="stamp nope" aria-hidden="true">NOPE</div>
<div class="stamp super" aria-hidden="true">SUPER<br>LIKE</div>`;

export default function draftScreen(root, { run }, app) {
  const d = run.draft;
  const bonus = run.phase === 'bonus';
  const hero = HERO_MAP[run.heroId];
  const heroTag = hero?.tag || null;
  const heroTagInfo = heroTag ? TAGS[heroTag] : null;
  let busy = false;
  let alive = true;

  root.innerHTML = `
    <header class="dr-top">
      <button class="icon-btn" type="button" data-act="menu" aria-label="メニュー">${ICON.menu}</button>
      <div class="dr-meter">
        <div class="m"><span>${bonus ? 'ボーナス' : '出会い'}</span><b data-v="seen"></b></div>
        <div class="m"><span>マッチ</span><b data-v="got"></b></div>
        <div class="m sup"><span>SUPER</span><b data-v="stars"></b></div>
      </div>
      <button class="icon-btn" type="button" data-act="list" aria-label="マッチした相手">${ICON.grid}<i class="badge" data-v="cnt"></i></button>
    </header>
    <div class="dr-info" data-v="info"></div>
    <div class="dr-stage">
      <div class="stack"></div>
      <div class="dr-hint" data-v="hint"></div>
    </div>
    <footer class="dr-btns">
      <button class="rb undo" type="button" data-act="undo" aria-label="ひとつもどす">${ICON.undo}<i data-v="undos"></i></button>
      <button class="rb nope" type="button" data-act="nope" aria-label="NOPE：見送る">${ICON.x}<span>NOPE</span></button>
      <button class="rb super" type="button" data-act="super" aria-label="SUPER LIKE：本命強化">${ICON.star}<span>SUPER</span></button>
      <button class="rb like" type="button" data-act="like" aria-label="LIKE：マッチする">${ICON.heart}<span>LIKE</span></button>
      <button class="rb info" type="button" data-act="info" aria-label="プロフィール詳細">${ICON.info}</button>
    </footer>`;

  const stack = root.querySelector('.stack');
  const V = (k) => root.querySelector(`[data-v="${k}"]`);

  function isHeroMatch(id) {
    return !!(heroTag && CARD_MAP[id]?.tag === heroTag);
  }

  function updateMeters() {
    const idx = Math.min(d.index + 1, d.size);
    V('seen').innerHTML = `${idx}<small>/${d.size}</small>`;
    V('got').innerHTML = `${d.picks.length}<small>/${d.maxPicks}</small>`;
    V('stars').innerHTML = Array.from({ length: d.supersMax }, (_, i) => `<i class="${i < d.supers ? 'on' : ''}">${ICON.star}</i>`).join('');
    V('cnt').textContent = d.picks.length || '';
    V('undos').textContent = d.undos;
    root.querySelector('[data-act="undo"]').disabled = d.undos <= 0 || !d.log.length;
    root.querySelector('[data-act="super"]').classList.toggle('empty', !canSuper(d));

    const pool = bonus ? [...(run.pool || []), ...d.picks] : d.picks;
    const matchN = pool.filter((p) => isHeroMatch(p.id)).length;
    const left = remaining(d);
    let warn = '';
    if (!bonus && d.picks.length + left < RULES.partySize) {
      warn = `<p class="warn">このままだと ${RULES.partySize} 人に届きません（足りない分は「新人タロウ」が入ります）</p>`;
    }
    V('info').innerHTML = `<div class="dr-hero-bar" style="--hc:${hero?.color || '#ff3b6b'}">
        ${hero ? `<span class="dr-hpic">${photoHTML(hero.art, { eager: true })}</span>` : ''}
        <span class="dr-htxt">リーダー：<b>${esc(hero?.name || '')}</b></span>
        ${heroTagInfo ? `<span class="tchip hot" style="--tc:${heroTagInfo.color}">💖 相性◎ ${heroTagInfo.emoji}${heroTagInfo.name} <b>${matchN}</b></span>` : ''}
      </div>${warn}`;
  }

  function makeTop(entry) {
    const w = el(`<div class="swipe top" data-k="${esc(entry.k)}">${bigCard(entry.id, false, { superHint: canSuper(d), heroMatch: isHeroMatch(entry.id) })}</div>`);
    w.querySelector('.card').insertAdjacentHTML('beforeend', STAMPS);
    bindSwipe(w);
    return w;
  }

  function makeUnder() {
    return el(`<div class="swipe under">${cardBack()}</div>`);
  }

  function ensureUnder() {
    if (stack.querySelector('.swipe.under')) return;
    if (remaining(d) > 1) stack.prepend(makeUnder());
  }

  function markSeen(entry) {
    if (d.index >= (run.seenUpTo || 0)) {
      app.s.dex.seen[entry.id] = (app.s.dex.seen[entry.id] || 0) + 1;
      run.seenUpTo = d.index + 1;
      app.save();
    }
  }

  async function reveal(first = false) {
    const entry = current(d);
    if (!entry) return;
    markSeen(entry);
    const under = stack.querySelector('.swipe.under');
    const top = makeTop(entry);
    const card = CARD_MAP[entry.id];
    if (under && !first) {
      await anim(under, [
        { transform: 'translateY(12px) scale(.95) rotateY(0deg)' },
        { transform: 'translateY(0) scale(1) rotateY(90deg)' },
      ], { duration: 170, easing: 'ease-in', fill: 'forwards' });
      under.remove();
    } else if (under) {
      under.remove();
    }
    stack.append(top);
    ensureUnder();
    sfx('flip');
    const rare = card.rarity === 'SR' || card.rarity === 'SSR';
    if (rare) top.classList.add(`glow-${card.rarity}`);
    await anim(top, [{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0deg)' }], { duration: 200, easing: 'ease-out' });
    if (rare && alive) {
      sfx('rare');
      const r = top.getBoundingClientRect();
      const h = root.getBoundingClientRect();
      burst(root, r.left - h.left + r.width / 2, r.top - h.top + r.height * 0.3, {
        n: card.rarity === 'SSR' ? 18 : 10, cls: card.rarity === 'SSR' ? 'spark' : 'spark white', spread: r.width * 0.6,
      });
    }
  }

  // ------------------------------------------------------------ スワイプ

  function setDrag(w, dx, dy) {
    const width = w.offsetWidth || 300;
    w.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx * 0.06}deg)`;
    const like = Math.max(0, Math.min(1, dx / (width * 0.3)));
    const nope = Math.max(0, Math.min(1, -dx / (width * 0.3)));
    // SUPER LIKE のスタンプは、実際に SUPER LIKE になる向き（上へ・横の 1.05 倍より大きい）と同じ条件で出す
    const sup = -dy > Math.abs(dx) * 1.05 ? Math.max(0, Math.min(1, -dy / (width * 0.34))) : 0;
    const st = (c) => w.querySelector(`.stamp.${c}`);
    st('like').style.opacity = sup ? 0 : like;
    st('nope').style.opacity = sup ? 0 : nope;
    st('super').style.opacity = canSuper(d) ? sup : sup * 0.35;
    root.querySelector('.rb.like').style.transform = `scale(${1 + like * 0.18 * (sup ? 0 : 1)})`;
    root.querySelector('.rb.nope').style.transform = `scale(${1 + nope * 0.18 * (sup ? 0 : 1)})`;
    root.querySelector('.rb.super').style.transform = `scale(${1 + sup * 0.2})`;
  }

  function clearDrag(w) {
    for (const s of w.querySelectorAll('.stamp')) s.style.opacity = '';
    for (const b of root.querySelectorAll('.rb')) b.style.transform = '';
  }

  async function springBack(w) {
    const from = w.style.transform || 'none';
    w.style.transform = '';
    clearDrag(w);
    await anim(w, [{ transform: from }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.4,.5,1)', raw: true });
  }

  function bindSwipe(w) {
    let pid = null;
    let sx = 0;
    let sy = 0;
    let t0 = 0;
    let dx = 0;
    let dy = 0;
    let samples = [];
    w.addEventListener('pointerdown', (e) => {
      if (busy || pid !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      pid = e.pointerId;
      try { w.setPointerCapture(pid); } catch { /* noop */ }
      sx = e.clientX;
      sy = e.clientY;
      t0 = performance.now();
      dx = 0;
      dy = 0;
      samples = [{ x: sx, y: sy, t: t0 }];
      w.classList.add('drag');
    });
    w.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pid) return;
      dx = e.clientX - sx;
      dy = e.clientY - sy;
      samples.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      if (samples.length > 6) samples.shift();
      setDrag(w, dx, dy);
    });
    const end = (e, cancel = false) => {
      if (e.pointerId !== pid) return;
      pid = null;
      w.classList.remove('drag');
      const dt = performance.now() - t0;
      const dist = Math.hypot(dx, dy);
      if (cancel) { springBack(w); return; }
      if (dist < 9 && dt < 600) {
        w.style.transform = '';
        clearDrag(w);
        openDetail();
        return;
      }
      const a = samples[0];
      const b = samples[samples.length - 1];
      const span = Math.max(16, b.t - a.t);
      const vx = (b.x - a.x) / span;
      const vy = (b.y - a.y) / span;
      const width = w.offsetWidth || 300;
      let act = null;
      if (-dy > Math.abs(dx) * 1.05 && (-dy > width * 0.34 || (vy < -0.8 && -dy > 40))) act = 'super';
      else if (dx > width * 0.3 || (vx > 0.6 && dx > 36)) act = 'like';
      else if (dx < -width * 0.3 || (vx < -0.6 && dx < -36)) act = 'nope';
      if (act === 'super' && !canSuper(d)) {
        sfx('error');
        toast('SUPER LIKE はもう使えません');
        springBack(w);
        return;
      }
      if (act) commit(act, { dx, dy });
      else springBack(w);
    };
    w.addEventListener('pointerup', (e) => end(e));
    w.addEventListener('pointercancel', (e) => end(e, true));
    w.addEventListener('lostpointercapture', (e) => { if (e.pointerId === pid) end(e, true); });
  }

  // ------------------------------------------------------------ 決める

  async function superFx(top, entry) {
    const old = top.querySelector('.card');
    const neu = el(bigCard(entry.id, true, { superHint: false, heroMatch: isHeroMatch(entry.id) }));
    neu.insertAdjacentHTML('beforeend', STAMPS);
    neu.querySelector('.stamp.super').style.opacity = 1;
    top.replaceChild(neu, old);
    const flash = el('<div class="flash"></div>');
    top.append(flash);
    const r = top.getBoundingClientRect();
    const h = root.getBoundingClientRect();
    burst(root, r.left - h.left + r.width / 2, r.top - h.top + r.height / 2, { n: 22, spread: r.width * 0.75, life: 900 });
    anim(flash, [{ opacity: 0.95 }, { opacity: 0 }], { duration: 520, fill: 'forwards', raw: true });
    const base = top.style.transform || 'none';
    await anim(top, [
      { transform: base },
      { transform: `${base === 'none' ? '' : base} scale(1.07)`, offset: 0.4 },
      { transform: base },
    ], { duration: 520, easing: 'ease-out' });
    await wait(motion.reduce ? 80 : 220);
  }

  async function commit(act, from = { dx: 0, dy: 0 }) {
    if (busy || !alive || d.done) return;
    if (act === 'super' && !canSuper(d)) {
      sfx('error');
      toast('SUPER LIKE はもう使えません');
      return;
    }
    const top = stack.querySelector('.swipe.top');
    const entry = current(d);
    if (!top || !entry) return;
    busy = true;
    const res = decide(d, act);
    if (!res) { busy = false; return; }
    if (act !== 'nope') {
      app.s.dex.got[entry.id] = 1;
      if (act === 'super') app.s.dex.sup[entry.id] = 1;
    }
    app.save();
    sfx(act);
    clearDrag(top);
    if (act === 'super') await superFx(top, entry);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const tx = act === 'like' ? 1 : act === 'nope' ? -1 : 0;
    const start = top.style.transform || 'none';
    const endT = act === 'super'
      ? `translate(${from.dx * 0.3}px, ${-H * 1.05}px) rotate(${from.dx * 0.02}deg)`
      : `translate(${tx * W * 1.15}px, ${from.dy * 1.2 + 30}px) rotate(${tx * 32}deg)`;
    if (act !== 'super') {
      const st = top.querySelector(`.stamp.${act}`);
      if (st) st.style.opacity = 1;
    }
    await anim(top, [{ transform: start }, { transform: endT }], { duration: act === 'super' ? 360 : 280, easing: 'cubic-bezier(.4,.1,.8,.5)', fill: 'forwards' });
    top.remove();
    updateMeters();
    if (!alive) return;
    if (d.done) {
      await done();
      return;
    }
    await reveal();
    busy = false;
  }

  async function doUndo() {
    if (busy) return;
    if (d.undos <= 0 || !d.log.length) {
      sfx('error');
      toast(d.undos <= 0 ? 'もどせる回数がもうありません' : 'まだもどせる相手がいません');
      return;
    }
    busy = true;
    const last = undoDraft(d);
    app.save();
    sfx('undo');
    const top = stack.querySelector('.swipe.top');
    if (top) top.remove();
    ensureUnder();
    const entry = current(d);
    const w = makeTop(entry);
    stack.append(w);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const from = last.a === 'like'
      ? `translate(${W * 1.1}px, 20px) rotate(30deg)`
      : last.a === 'nope'
        ? `translate(${-W * 1.1}px, 20px) rotate(-30deg)`
        : `translate(0, ${-H}px)`;
    await anim(w, [{ transform: from }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1)' });
    updateMeters();
    busy = false;
  }

  function openDetail() {
    if (busy) return; // カードが飛んでいる途中は、次の人を先に見せない
    const entry = current(d);
    if (!entry) return;
    sfx('tap');
    showCardDetail(entry.id, false, {
      heroMatch: isHeroMatch(entry.id),
      note: 'スワイプか下のボタンで LIKE / NOPE / SUPER LIKE を選べます。',
    });
  }

  let doneShown = false;
  async function done() {
    if (doneShown) return; // 完了シートは 1 枚だけ
    doneShown = true;
    busy = true;
    const picks = d.picks;
    const sups = picks.filter((p) => p.sup);
    const n = picks.length;
    const inner = `<div class="dr-done">
      <h2>${bonus ? 'ボーナス出会い おしまい！' : 'マッチング完了！'}</h2>
      <p class="big-num"><b>${n}</b> 人 マッチ${sups.length ? ` <span class="sp">${ICON.star}${sups.length}</span>` : ''}</p>
      ${n ? `<div class="mini-grid picks-grid">${picks.map((p) => thumbCard(p.id, p.sup, { heroMatch: isHeroMatch(p.id) })).join('')}</div>` : '<p>1 人もマッチしませんでした。</p>'}
      ${!bonus && n < RULES.partySize ? `<p class="muted">足りない ${RULES.partySize - n} 人は「新人タロウ」が同行します。</p>` : `<p class="muted">この中から、相手とデート場所を見て <b>${RULES.partySize} 人</b> 連れていこう！</p>`}
      <button class="btn primary wide" type="button" data-x2>${ICON.sword}${bonus ? '次の 3 人を選ぶ' : run.mode === 'challenge' ? '3 人を選んで挑戦！' : 'ライバルをえらぶ'}</button>
    </div>`;
    sfx('unlock');
    const sh = openSheet(inner, { cls: 'done-wrap', dismissable: false, label: 'マッチング完了' });
    sh.el.querySelector('[data-x2]').addEventListener('click', () => sh.close('ok'));
    await sh.closed;
    if (alive) app.draftDone();
  }

  function openList() {
    const picks = [...d.picks].reverse();
    const inner = `<h2>マッチした相手 <small>${d.picks.length}/${d.maxPicks}</small></h2>
      ${picks.length ? `<div class="card-grid">${picks.map((p) => thumbCard(p.id, p.sup, { heroMatch: isHeroMatch(p.id), attrs: `data-id="${p.id}" data-sup="${p.sup ? 1 : 0}" role="button" tabindex="0"` })).join('')}</div>`
        : '<p class="muted">まだいません。右にスワイプで LIKE！</p>'}`;
    const sh = openSheet(inner, { cls: 'list-wrap', label: 'マッチした相手' });
    pressable(sh.el, '.card-grid .card', { tap: (t) => showCardDetail(t.dataset.id, t.dataset.sup === '1', { heroMatch: isHeroMatch(t.dataset.id) }) });
  }

  async function openMenu() {
    if (doneShown) return;
    const canEnd = !bonus && d.picks.length >= RULES.partySize;
    const inner = `<h2>メニュー</h2>
      <div class="menu-list">
        <button class="btn wide" type="button" data-m="title">${ICON.back}タイトルにもどる<small>あとで「つづきから」再開できます</small></button>
        ${canEnd ? `<button class="btn gold wide" type="button" data-m="end">${ICON.check}ここで終えて進む<small>いま ${d.picks.length} 人マッチ中</small></button>` : ''}
        <button class="btn wide" type="button" data-m="help">${ICON.question}あそびかた</button>
        <button class="btn danger wide" type="button" data-m="quit">${ICON.trash}${bonus ? 'ボーナス出会いをとばす' : 'この出会いをやめる'}</button>
      </div>`;
    const sh = openSheet(inner, { cls: 'menu-wrap', label: 'メニュー' });
    let acting = false; // 連打で 2 回動かないように
    sh.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-m]');
      if (!b || acting || sh.done) return;
      const m = b.dataset.m;
      if (m !== 'help') acting = true;
      if (m === 'title') {
        await sh.close();
        app.go('title');
      } else if (m === 'end') {
        await sh.close();
        finish(d);
        app.save();
        await done();
      } else if (m === 'help') {
        showHelpQuick();
      } else if (m === 'quit') {
        if (bonus) {
          const ok = await confirmBox('ボーナス出会いをとばしますか？', 'ここまでにマッチした相手は候補に加わります。');
          if (!ok) { acting = false; return; }
          await sh.close();
          finish(d);
          app.save();
          app.draftDone();
          return;
        }
        const ok = await confirmBox('この出会いをやめますか？', 'マッチした候補はなくなります。', 'やめる', 'つづける', true);
        if (!ok) { acting = false; return; }
        await sh.close();
        app.quitRun();
        app.go('title');
      }
    });
  }

  function showHelpQuick() {
    openSheet(`<h2>出会いのルール</h2>
      <div class="howto">
        <p><b class="c-like">右へスワイプ＝LIKE</b>：デート候補に追加（最大 ${d.maxPicks} 人まで）。</p>
        <p><b class="c-nope">左へスワイプ＝NOPE</b>：見送って次の人へ。</p>
        <p><b class="c-super">上へスワイプ＝SUPER LIKE</b>：本命として<b>魅力 +${RULES.superAtk}・ハート +${RULES.superHp}</b> 強化（${d.supersMax} 回だけ！）。</p>
        <p><b>💖 相性◎</b> がついている人は、リーダー（${esc(hero?.name || '')}）と同じ趣味！対戦で<b>魅力 +${RULES.heroMatchAtk}・ハート +${RULES.heroMatchHp}</b> のボーナスがつきます。</p>
        <p>出会いが終わったら、相手とデート場所を見て<b>マッチ候補から ${RULES.partySize} 人だけ</b>デートに連れていけます！</p>
      </div>
      <button class="btn primary wide" type="button" data-x>わかった</button>`, { label: '出会いのルール' });
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'menu') return openMenu();
    if (a === 'list') return openList();
    if (a === 'info') return openDetail();
    if (a === 'undo') return doUndo();
    if (a === 'like' || a === 'nope' || a === 'super') {
      if (busy) return;
      commit(a);
    }
  });

  const onKey = (e) => {
    if (document.querySelector('.sheet-wrap')) return;
    if (e.key === 'ArrowRight') commit('like');
    else if (e.key === 'ArrowLeft') commit('nope');
    else if (e.key === 'ArrowUp') { e.preventDefault(); commit('super'); }
    else if (e.key === 'Backspace' || e.key === 'z') doUndo();
    else if (e.key === 'i' || e.key === 'Enter') openDetail();
  };
  document.addEventListener('keydown', onKey);

  updateMeters();
  if (d.done) {
    done();
  } else {
    ensureUnder();
    reveal(true).then(() => {
      if (!app.s.tips.draft) {
        app.s.tips.draft = true;
        app.save();
        showHelpQuick();
      }
    });
  }

  return {
    unmount() {
      alive = false;
      document.removeEventListener('keydown', onKey);
    },
  };
}
