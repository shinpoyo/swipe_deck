// 画面づくりの小さな道具：要素づくり・アニメーション・トースト・シート・確認ダイアログ

import { ICON } from './icons.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** HTML の文字列から要素を 1 つ作る */
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// ---------------------------------------------------------------- 動き

/** scale：動きの長さの倍率（バトル中はスピード設定の pace になる）、reduce：動きを減らす */
export const motion = { scale: 1, reduce: false };

/**
 * 対戦のスピード。label はバトル画面のボタンの表示。
 * pace：バトル中の動きと間の倍率（大きいほどゆっくり）。outside：バトル以外の画面の倍率
 */
export const SPEEDS = [
  { id: 'slow', label: '1x', name: 'ゆっくり', pace: 1.6, outside: 1 },
  { id: 'normal', label: '2x', name: 'ふつう', pace: 0.8, outside: 1 },
  { id: 'fast', label: '3x', name: 'はやい', pace: 0.53, outside: 0.55 },
];
export const speedOf = (id) => SPEEDS.find((s) => s.id === id) || SPEEDS[0];
export const nextSpeed = (id) => SPEEDS[(SPEEDS.indexOf(speedOf(id)) + 1) % SPEEDS.length].id;

export const dur = (ms) => Math.round(ms * motion.scale * (motion.reduce ? 0.45 : 1));

export function wait(ms) {
  return new Promise((r) => setTimeout(r, dur(ms)));
}

/** Web Animations API。使えない環境ではすぐ終わる */
export function anim(elm, frames, opts = {}) {
  if (!elm || typeof elm.animate !== 'function') return Promise.resolve();
  const o = { ...opts, duration: opts.raw ? opts.duration : dur(opts.duration ?? 300) };
  delete o.raw;
  try {
    const a = elm.animate(frames, o);
    return a.finished.then(() => a, () => a);
  } catch {
    return Promise.resolve();
  }
}

// ---------------------------------------------------------------- 重なる層（トースト・シート・ダイアログ）

function layer() {
  let l = document.getElementById('layer');
  if (!l) {
    l = document.createElement('div');
    l.id = 'layer';
    document.body.append(l);
  }
  return l;
}

let toastEl = null;
let toastTimer = 0;
export function toast(msg, ms = 1900) {
  if (!toastEl) {
    toastEl = el('<div class="toast" role="status" aria-live="polite"></div>');
    layer().append(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.classList.remove('show');
  void toastEl.offsetWidth;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

const openStack = [];

function onKey(e) {
  if (e.key === 'Escape' && openStack.length) {
    const top = openStack[openStack.length - 1];
    if (top.dismissable) top.close(null);
  }
}
document.addEventListener('keydown', onKey);

/**
 * 下から出るシート（カード詳細・メニューなど）
 * @returns {{el:HTMLElement, body:HTMLElement, close:Function, closed:Promise}}
 */
export function openSheet(inner, { cls = '', dismissable = true, label = '' } = {}) {
  const wrap = el(`<div class="sheet-wrap ${cls}">
    <div class="sheet-bg"></div>
    <div class="sheet" role="dialog" aria-modal="true"${label ? ` aria-label="${esc(label)}"` : ''}>
      <div class="sheet-grab" aria-hidden="true"></div>
      ${dismissable ? `<button class="sheet-x" type="button" data-x aria-label="とじる">${ICON.close}</button>` : ''}
      <div class="sheet-body">${inner}</div>
    </div>
  </div>`);
  layer().append(wrap);
  let resolve;
  const closed = new Promise((r) => (resolve = r));
  const prevFocus = document.activeElement;
  const api = {
    el: wrap,
    body: wrap.querySelector('.sheet-body'),
    dismissable,
    closed,
    async close(value) {
      if (api.done) return closed;
      api.done = true;
      const i = openStack.indexOf(api);
      if (i >= 0) openStack.splice(i, 1);
      wrap.classList.add('out');
      await Promise.all([
        anim(wrap.querySelector('.sheet'), [{ transform: 'translateY(0)' }, { transform: 'translateY(30px)', opacity: 0 }], { duration: 160, raw: true }),
        anim(wrap.querySelector('.sheet-bg'), [{ opacity: 1 }, { opacity: 0 }], { duration: 160, raw: true }),
      ]);
      wrap.remove();
      if (prevFocus && typeof prevFocus.focus === 'function' && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true });
      resolve(value);
    },
  };
  openStack.push(api);
  wrap.addEventListener('click', (e) => {
    if (!dismissable) return;
    if (e.target.closest('[data-x]') || e.target.classList.contains('sheet-bg')) api.close(null);
  });
  anim(wrap.querySelector('.sheet'), [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1.2)', raw: true });
  anim(wrap.querySelector('.sheet-bg'), [{ opacity: 0 }, { opacity: 1 }], { duration: 180, raw: true });
  const focusable = wrap.querySelector('.sheet-body button, .sheet-body [tabindex]') || wrap.querySelector('[data-x]');
  if (focusable) focusable.focus({ preventScroll: true });
  return api;
}

/**
 * 確認ダイアログ
 * @returns {Promise<string|null>} 押したボタンの value（とじたら null）
 */
/** 開いているシートをすべて閉じる（画面を移るときに、前の画面のシートを残さないため） */
export function closeAllSheets() {
  for (const s of [...openStack]) s.close(null);
}

export function ask({ title = '', text = '', buttons = [{ label: 'OK', value: 'ok', kind: 'primary' }], dismissable = true, cls = '' }) {
  const inner = `<div class="ask">
    ${title ? `<h2>${esc(title)}</h2>` : ''}
    ${text ? `<p>${esc(text)}</p>` : ''}
    <div class="ask-btns">${buttons
      .map((b) => `<button type="button" class="btn ${b.kind || 'plain'}" data-v="${esc(b.value)}">${esc(b.label)}</button>`)
      .join('')}</div>
  </div>`;
  const s = openSheet(inner, { cls: `ask-wrap ${cls}`, dismissable, label: title });
  s.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]');
    if (b) s.close(b.dataset.v);
  });
  return s.closed;
}

export async function confirmBox(title, text, ok = 'はい', cancel = 'やめる', danger = false) {
  const v = await ask({
    title,
    text,
    buttons: [
      { label: cancel, value: 'no', kind: 'plain' },
      { label: ok, value: 'yes', kind: danger ? 'danger' : 'primary' },
    ],
  });
  return v === 'yes';
}

// ---------------------------------------------------------------- タップと長押し

/**
 * タップと長押しを分ける（長押しは詳細を見るため）
 * @param {HTMLElement} root 委譲する親
 * @param {string} sel 対象のセレクタ
 * @param {{tap?:Function, long?:Function}} h
 */
export function pressable(root, sel, { tap, long, ms = 430 }) {
  let timer = 0;
  let target = null;
  let sx = 0;
  let sy = 0;
  let fired = false;
  const cancel = () => {
    clearTimeout(timer);
    timer = 0;
  };
  root.addEventListener('pointerdown', (e) => {
    const t = e.target.closest(sel);
    if (!t || !root.contains(t) || e.button > 0) return;
    target = t;
    fired = false;
    sx = e.clientX;
    sy = e.clientY;
    cancel();
    if (long) {
      timer = setTimeout(() => {
        fired = true;
        timer = 0;
        long(target, e);
      }, ms);
    }
  });
  root.addEventListener('pointermove', (e) => {
    if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) {
      cancel();
      target = null;
    }
  });
  root.addEventListener('pointercancel', () => {
    cancel();
    target = null;
  });
  // 指を離したら長押しの待ちをやめる（click が来ない離し方でも、あとから勝手に開かないように）
  root.addEventListener('pointerup', () => cancel());
  root.addEventListener('pointerleave', () => cancel());
  root.addEventListener('click', (e) => {
    const t = e.target.closest(sel);
    if (!t || !root.contains(t)) return;
    cancel();
    if (fired) {
      fired = false;
      e.preventDefault();
      return;
    }
    if (tap) tap(t, e);
  });
  root.addEventListener('keydown', (e) => {
    const t = e.target.closest(sel);
    if (!t || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    if (tap) tap(t, e);
  });
}

// ---------------------------------------------------------------- 小さな演出

/** 星やかけらを飛ばす */
export function burst(host, x, y, { n = 14, cls = 'spark', spread = 120, life = 700 } = {}) {
  if (motion.reduce) return;
  for (let i = 0; i < n; i++) {
    const p = el(`<i class="${cls}"></i>`);
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    host.append(p);
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.5;
    const r = spread * (0.55 + Math.random() * 0.6);
    const dx = Math.cos(a) * r;
    const dy = Math.sin(a) * r - spread * 0.25;
    anim(p, [
      { transform: 'translate(-50%,-50%) scale(.4) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${Math.random() * 300}deg)`, opacity: 1, offset: 0.7 },
      { transform: `translate(calc(-50% + ${dx * 1.1}px), calc(-50% + ${dy * 1.1 + 20}px)) scale(.6)`, opacity: 0 },
    ], { duration: life * (0.8 + Math.random() * 0.4), easing: 'cubic-bezier(.2,.8,.3,1)', raw: true }).then(() => p.remove());
  }
}

/** 要素の中心（host からの相対位置） */
export function centerOf(elm, host) {
  const a = elm.getBoundingClientRect();
  const b = host.getBoundingClientRect();
  return { x: a.left + a.width / 2 - b.left, y: a.top + a.height / 2 - b.top, w: a.width, h: a.height };
}
