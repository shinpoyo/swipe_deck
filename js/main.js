// SWIPE DECK — 画面遷移とゲームの流れ（ヒーロー選択 → 10人スワイプ → ライバル＆デート場所を見て3人選出 → バトル → リザルト）

import { DRAFT, BONUS_DRAFT, HERO_MAP, SPOTS } from './rules.js';
import { CPUS } from './cpus.js';
import { createDraft } from './draft.js';
import { autoParty, buildParty, partyName } from './deck.js';
import { aliveUnits, findMvp } from './engine.js';
import { randomSeed } from './util.js';
import * as store from './store.js';
import * as audio from './audio.js';
import { motion, toast, openSheet, confirmBox, closeAllSheets, SPEEDS, speedOf } from './ui/dom.js';
import { ICON } from './ui/icons.js';

import titleScreen from './screens/title.js';
import heroScreen from './screens/hero.js';
import draftScreen from './screens/draft.js';
import deckScreen from './screens/deck.js';
import selectScreen from './screens/select.js';
import battleScreen from './screens/battle.js';
import resultScreen from './screens/result.js';
import dexScreen from './screens/dex.js';
import helpScreen from './screens/help.js';

const SCREENS = {
  title: titleScreen,
  hero: heroScreen,
  draft: draftScreen,
  deck: deckScreen,
  select: selectScreen,
  battle: battleScreen,
  result: resultScreen,
  dex: dexScreen,
  help: helpScreen,
};

const reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

function randomSpotId() {
  return SPOTS[Math.floor(Math.random() * SPOTS.length)].id;
}

export const app = {
  s: store.load(),
  cur: null,

  save() {
    store.save(this.s);
  },

  applySettings() {
    const st = this.s.settings;
    audio.setSound(st.sound);
    motion.scale = speedOf(st.speed).outside;
    motion.reduce = !!st.reduce || !!reduceQuery?.matches;
    document.documentElement.classList.toggle('reduce', motion.reduce);
  },

  navId: 0,

  go(name, params = {}) {
    const root = document.getElementById('app');
    const prev = this.cur;
    this.cur = null;
    if (prev?.unmount) {
      try {
        prev.unmount();
      } catch (e) {
        console.error(e);
      }
    }
    closeAllSheets(); // 前の画面で開いていたシートを残さない
    const id = ++this.navId;
    root.textContent = '';
    const sec = document.createElement('section');
    sec.className = `screen scr-${name}`;
    root.append(sec);
    const cur = SCREENS[name](sec, params, this) || {};
    // 画面をつくっている途中で別の画面へ移ったときは、あとから上書きしない
    if (id !== this.navId) {
      try {
        cur.unmount?.();
      } catch (e) {
        console.error(e);
      }
      return;
    }
    cur.name = name;
    this.cur = cur;
    window.scrollTo(0, 0);
  },

  // ------------------------------------------------------------ 進み具合

  isUnlocked(cpu) {
    const i = CPUS.indexOf(cpu);
    return i <= 0 || this.s.beaten.includes(CPUS[i - 1].id);
  },

  partyCtx(prefer) {
    const r = this.s.run;
    if (prefer !== 'free' && r?.mode === 'challenge' && (r.phase === 'party' || r.phase === 'battle')) {
      return {
        mode: 'challenge',
        name: partyName(r.heroId),
        heroId: r.heroId,
        pool: r.pool,
        lastParty: r.lastParty || [],
        fresh: r.fresh || [],
        stage: r.stage,
        spotId: r.spotId,
        holder: r,
      };
    }
    const c = this.s.current;
    if (!c) return null;
    return {
      mode: 'free',
      name: c.name || partyName(c.heroId),
      heroId: c.heroId,
      pool: c.pool,
      lastParty: c.lastParty || [],
      fresh: c.fresh || [],
      holder: c,
    };
  },

  // ------------------------------------------------------------ ヒーロー選択 → 出会い

  async startNew(mode = 'free') {
    if (this.s.run) {
      const ok = await confirmBox('はじめからにしますか？', `${this.runLabel()}は消えます。`, 'はじめから', 'やめる', true);
      if (!ok) return;
      this.s.run = null;
      this.save();
    }
    this.go('hero', { mode });
  },

  startDraftWithHero(heroId, mode = 'free') {
    const hero = HERO_MAP[heroId];
    const d = createDraft(DRAFT, { seed: randomSeed(), unlocked: this.s.unlocked, heroTag: hero?.tag });
    this.s.run = mode === 'challenge'
      ? { mode: 'challenge', phase: 'draft', heroId, stage: 0, draft: d, pool: [], lastParty: [], fresh: [], spotId: null, seenUpTo: 0 }
      : { mode: 'free', phase: 'draft', heroId, draft: d, seenUpTo: 0 };
    this.save();
    this.go('draft', { run: this.s.run });
  },

  runLabel() {
    const r = this.s.run;
    if (!r) return '';
    const at = r.draft ? `${Math.min(r.draft.index + 1, r.draft.size)}/${r.draft.size}` : '';
    if (r.mode === 'challenge') {
      if (r.phase === 'draft') return `5人抜き：出会い ${at}`;
      if (r.phase === 'bonus') return `5人抜き：ボーナス出会い ${at}`;
      return `5人抜き：${r.stage} 連勝中`;
    }
    return `スワイプ：出会い ${at}`;
  },

  resume() {
    const r = this.s.run;
    if (!r) return this.go('title');
    if (r.phase === 'draft' || r.phase === 'bonus') return this.go('draft', { run: r });
    if (r.phase === 'battle') {
      this.s.rec.best = Math.max(this.s.rec.best, r.stage);
      this.s.rec.losses++;
      this.s.rec.battles++;
      this.s.run = null;
      this.save();
      toast(`対戦のとちゅうでやめたので、5人抜きは ${r.stage} 連勝で終わりました`, 3200);
      return this.go('title');
    }
    if (r.phase === 'won') return this.startBonus();
    const cpu = CPUS[r.stage];
    if (!r.spotId) {
      r.spotId = randomSpotId();
      this.save();
    }
    return this.go('deck', { mode: 'challenge', cpu, spotId: r.spotId });
  },

  draftDone() {
    const r = this.s.run;
    const d = r?.draft;
    if (!d) return; // 連打などで 2 回目に来たときは何もしない
    const picks = d.picks.map((p) => ({ id: p.id, sup: p.sup, k: p.k }));
    if (r.mode === 'challenge' && r.phase === 'bonus') {
      r.pool.push(...picks);
      r.fresh = picks.map((p) => p.k);
      r.phase = 'party';
      r.draft = null;
      r.spotId = randomSpotId();
      this.save();
      this.go('deck', { mode: 'challenge', cpu: CPUS[r.stage], spotId: r.spotId, from: 'bonus' });
      return;
    }
    this.s.rec.drafts++;
    const hero = HERO_MAP[r.heroId];
    if (r.mode === 'challenge') {
      r.pool = picks;
      r.lastParty = autoParty(picks, { heroTag: hero?.tag });
      r.fresh = [];
      r.phase = 'party';
      r.draft = null;
      r.spotId = randomSpotId();
      this.save();
      this.go('deck', { mode: 'challenge', cpu: CPUS[0], spotId: r.spotId, from: 'draft' });
    } else {
      this.s.current = {
        name: partyName(r.heroId),
        heroId: r.heroId,
        pool: picks,
        lastParty: autoParty(picks, { heroTag: hero?.tag }),
        fresh: [],
      };
      this.s.run = null;
      this.save();
      toast(`${picks.length}人とマッチ！ライバルを選んで3人を連れていこう`);
      this.go('select');
    }
  },

  quitRun() {
    this.s.run = null;
    this.save();
  },

  // ------------------------------------------------------------ 3人選出 → 対戦

  toPartyPick(cpu, mode = 'free') {
    const ctx = this.partyCtx(mode);
    if (!ctx) return this.go('title');
    const spotId = ctx.mode === 'challenge' ? (ctx.spotId || randomSpotId()) : randomSpotId();
    this.go('deck', { mode: ctx.mode, cpu, spotId, from: 'select' });
  },

  toBattle(cpu, partyKeys, spotId, mode = 'free') {
    const ctx = this.partyCtx(mode);
    if (!ctx) return this.go('title');
    const party = buildParty(ctx.pool, partyKeys);
    ctx.holder.lastParty = [...partyKeys];
    if (ctx.mode === 'challenge') {
      ctx.holder.phase = 'battle';
    }
    this.save();
    this.go('battle', { cpu, heroId: ctx.heroId, party, spotId, mode: ctx.mode, stage: ctx.stage });
  },

  battleDone({ cpu, heroId, mode, winner, st, party, spotId, surrendered }) {
    const s = this.s;
    const win = winner === 0;
    const draw = winner === 'draw';
    s.rec.battles++;
    if (win) s.rec.wins++;
    else if (draw) s.rec.draws++;
    else s.rec.losses++;
    let firstWin = false;
    let unlockedCard = null;
    let nextCpu = null;
    if (win && !s.beaten.includes(cpu.id)) {
      firstWin = true;
      s.beaten.push(cpu.id);
      if (cpu.reward && !s.unlocked.includes(cpu.reward)) {
        s.unlocked.push(cpu.reward);
        unlockedCard = cpu.reward;
      }
      const i = CPUS.indexOf(cpu);
      if (CPUS[i + 1]) nextCpu = CPUS[i + 1].id;
    }
    let challenge = null;
    if (mode === 'challenge' && s.run?.mode === 'challenge') {
      const r = s.run;
      if (win) {
        r.stage++;
        s.rec.best = Math.max(s.rec.best, r.stage);
        if (r.stage >= CPUS.length) {
          s.rec.clears++;
          challenge = {
            stage: r.stage,
            total: CPUS.length,
            clear: true,
            keep: { heroId: r.heroId, pool: r.pool, lastParty: r.lastParty },
          };
          s.run = null;
        } else {
          r.phase = 'won';
          challenge = { stage: r.stage, total: CPUS.length, next: CPUS[r.stage].id };
        }
      } else {
        s.rec.best = Math.max(s.rec.best, r.stage);
        challenge = {
          stage: r.stage,
          total: CPUS.length,
          over: true,
          keep: { heroId: r.heroId, pool: r.pool, lastParty: r.lastParty },
        };
        s.run = null;
      }
    }
    this.save();
    const myUnits = st.players[0].units;
    const alive = aliveUnits(st, 0).length;
    const hpLeft = myUnits.reduce((a, u) => a + (u.alive ? u.hp : 0), 0);
    const maxHp = myUnits.reduce((a, u) => a + u.maxHp, 0);
    this.go('result', {
      cpu: cpu.id,
      heroId,
      spotId,
      mode,
      win,
      draw,
      surrendered: !!surrendered,
      alive,
      hpLeft,
      maxHp,
      turns: st.turn,
      dealt: st.stats[0].dealt,
      healed: st.stats[0].healed,
      units: myUnits.map((u) => ({ id: u.id, sup: u.sup, hp: u.hp, maxHp: u.maxHp, alive: u.alive })),
      mvp: findMvp(st, 0),
      party,
      firstWin,
      unlockedCard,
      nextCpu,
      challenge,
    });
  },

  startBonus() {
    const r = this.s.run;
    if (!r || r.mode !== 'challenge') return this.go('title');
    const hero = HERO_MAP[r.heroId];
    r.phase = 'bonus';
    r.draft = createDraft(BONUS_DRAFT, {
      seed: randomSeed(),
      unlocked: this.s.unlocked,
      owned: r.pool,
      heroTag: hero?.tag,
    });
    r.seenUpTo = 0;
    this.save();
    this.go('draft', { run: r });
  },

  // ------------------------------------------------------------ 設定

  openSettings() {
    const st = this.s.settings;
    const row = (key, label, on, desc = '') => `<button type="button" class="set-row" data-set="${key}" role="switch" aria-checked="${on}">
      <span><b>${label}</b>${desc ? `<small>${desc}</small>` : ''}</span><i class="sw${on ? ' on' : ''}"></i></button>`;
    const render = () => `<h2>${ICON.gear} 設定</h2>
      <div class="set-list">
        ${row('sound', '効果音', st.sound)}
        <div class="set-row set-speed"><span><b>対戦のスピード</b><small>バトルの進むはやさ。バトル中も右のボタンで変えられます</small></span>
          <div class="seg" role="radiogroup" aria-label="対戦のスピード">${SPEEDS.map((sp) => `<button type="button" role="radio" data-speed="${sp.id}" aria-checked="${st.speed === sp.id}"${st.speed === sp.id ? ' class="on"' : ''}>${sp.name}</button>`).join('')}</div></div>
        ${row('reduce', '動きを減らす', st.reduce, 'ゆれ・回転などの演出をひかえめにします')}
      </div>
      <h3>データ</h3>
      <p class="muted">進み具合・マッチ候補・図鑑はこのブラウザに保存されます。</p>
      <button type="button" class="btn danger wide" data-reset>${ICON.trash} データをすべて消す</button>
      <p class="muted small">SWIPE DECK v3</p>`;
    const sh = openSheet(render(), { cls: 'settings-wrap', label: '設定' });
    sh.el.addEventListener('click', async (e) => {
      const sp = e.target.closest('[data-speed]');
      if (sp) {
        st.speed = sp.dataset.speed;
        this.applySettings();
        this.save();
        sh.body.innerHTML = render();
        audio.sfx('tap');
        return;
      }
      const b = e.target.closest('[data-set]');
      if (b) {
        const k = b.dataset.set;
        st[k] = !st[k];
        this.applySettings();
        this.save();
        sh.body.innerHTML = render();
        audio.sfx('tap');
        return;
      }
      if (e.target.closest('[data-reset]')) {
        const ok = await confirmBox('データを消しますか？', 'マッチ候補・図鑑・勝った記録がすべて消えます。もとにはもどせません。', '消す', 'やめる', true);
        if (!ok) return;
        this.s = store.clear();
        this.save();
        this.applySettings();
        sh.close();
        toast('データを消しました');
        this.go('title');
      }
    });
    return sh;
  },
};

function boot() {
  app.applySettings();
  reduceQuery?.addEventListener?.('change', () => app.applySettings());
  const wake = () => audio.unlock();
  window.addEventListener('pointerdown', wake, { passive: true });
  window.addEventListener('keydown', wake);
  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.card, .bm-tile, .swipe')) e.preventDefault();
  });
  app.go('title');
  window.__swipedeck = app;
}

boot();
