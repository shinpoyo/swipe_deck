// カード＆バトルメンバー表示（HTML文字列）
// コスト廃止：魅力（✨atk）・ハート（♥hp）・趣味タグ・固有スキル1行の超シンプル表示

import { CARD_MAP, cardStats } from '../cards.js';
import { describe, superText } from '../text.js';
import { TAGS, SKILLS } from '../rules.js';
import { photoHTML } from '../art.js';
import { ICON } from './icons.js';
import { esc } from './dom.js';

export function tagPill(tagId, compact = false) {
  const t = TAGS[tagId];
  if (!t) return '';
  return `<span class="tag-pill tag-${tagId}" style="--tc:${t.color}">${t.emoji}${compact ? '' : `<b>${t.name}</b>`}</span>`;
}

function fmtSkill(line) {
  // 「1.5 倍」のような小数も 1 つの数として太字にする
  return esc(line).replace(/([+-]?\d+(?:\.\d+)?)/g, '<strong>$1</strong>');
}

/**
 * 大きいプロフィールカード（スワイプ画面・詳細シート）
 * @param {string} id
 * @param {boolean} sup
 * @param {{superHint?:boolean, quote?:boolean, heroMatch?:boolean, cls?:string}} [o]
 */
export function bigCard(id, sup = false, o = {}) {
  const c = CARD_MAP[id];
  const base = cardStats(id, false);
  const s = cardStats(id, sup);
  const d = describe(id, sup);
  const t = TAGS[c.tag];
  const upAtk = s.atk > base.atk;
  const upHp = s.hp > base.hp;
  const hasHint = !!o.superHint;
  const quote = o.quote !== false && c.quote ? `<p class="quote">${esc(c.quote)}</p>` : '';
  const hint = hasHint
    ? `<div class="slb">${ICON.star}<span><small>SUPER LIKE 本命強化</small>${esc(superText(id))}</span></div>`
    : '';
  const matchBadge = o.heroMatch
    ? '<div class="match-pill">💖 相性◎</div>'
    : '';
  const statusPill = sup
    ? `<div class="supmark">${ICON.star}<span>SUPER</span></div>`
    : (c.online ? '<div class="online"><i></i>オンライン</div>' : '');
  const likesPill = c.likes
    ? `<span class="likes-badge">${ICON.heart}<b>${esc(c.likes)}</b></span>`
    : '';
  const profileSub = c.job
    ? `<div class="sub">${ICON.briefcase}<span>${esc(c.job)}</span><span class="dot">·</span>${ICON.pin}<span>${esc(c.area)}${c.dist ? ` ${esc(c.dist)}` : ''}</span></div>`
    : '';

  return `<div class="card big r-${c.rarity} tag-${c.tag}${sup ? ' is-sup' : ''}${o.heroMatch ? ' is-match' : ''}${o.cls ? ` ${o.cls}` : ''}" style="--tc:${t?.color || '#ff3b6b'}" data-id="${id}"${sup ? ' data-sup="1"' : ''}>
  <div class="cf">
    <div class="art">${photoHTML(c.art, { eager: true })}</div>
    <div class="scrim" aria-hidden="true"></div>
    <div class="pbar" aria-hidden="true"><i class="on"></i><i></i><i></i></div>
    ${matchBadge}
    ${statusPill}
    <div class="top-r">
      ${likesPill}
      <div class="rar">${c.rarity}</div>
    </div>
    <div class="overlay${hasHint ? ' has-slb' : ''}">
      <div class="nm">
        <b>${esc(c.name)}</b>${c.age ? `<span class="age">${c.age}</span>` : ''}${c.verified ? `<span class="ver" title="本人確認済み">${ICON.verified}</span>` : ''}
        ${tagPill(c.tag)}
      </div>
      ${profileSub}
      <div class="tx${d.synLine ? ' dense' : ''}">
        <p class="fx"><em>${esc(d.badge)}</em>${fmtSkill(d.line)}</p>
        ${d.synLine ? `<p class="syn"><em class="syn-em">連携</em>${fmtSkill(d.synLine)}</p>` : ''}
        ${quote}
      </div>
    </div>
    ${hint}
    <div class="st atk${upAtk ? ' up' : ''}" title="魅力">${ICON.sparkle}<b>${s.atk}</b></div>
    <div class="st hp${upHp ? ' up' : ''}" title="ハート">${ICON.heart}<b>${s.hp}</b></div>
  </div>
</div>`;
}

/**
 * 小さいカード（マッチ候補・3人選出・図鑑・タイトル扇）
 * @param {string} id
 * @param {boolean} sup
 * @param {{eff?:object, heroMatch?:boolean, spotMatch?:boolean, cls?:string, attrs?:string, extra?:string}} [o]
 */
export function thumbCard(id, sup = false, o = {}) {
  const c = CARD_MAP[id];
  const base = cardStats(id, false);
  const s = o.eff || cardStats(id, sup);
  const t = TAGS[c.tag];
  const sk = SKILLS[s.skill?.op] || SKILLS.strike;
  const upAtk = s.atk > base.atk;
  const upHp = s.hp > base.hp;
  const n = [...c.name].length;
  const nameCls = n >= 7 ? ' xl' : n >= 6 ? ' l' : '';
  const matchMark = o.heroMatch || o.eff?.heroMatch ? '<span class="th-match" title="リーダー相性◎">💖</span>' : '';
  const spotMark = o.spotMatch || o.eff?.spotMatch ? '<span class="th-spot" title="デート場所相性◎">📍</span>' : '';

  return `<div class="card thumb r-${c.rarity} tag-${c.tag}${sup ? ' is-sup' : ''}${o.heroMatch || o.eff?.heroMatch ? ' is-match' : ''}${o.cls ? ` ${o.cls}` : ''}" style="--tc:${t?.color || '#ff3b6b'}" data-id="${id}"${o.attrs ? ` ${o.attrs}` : ''}>
  <div class="cf">
    <div class="art">${photoHTML(c.art)}</div>
    <div class="scrim" aria-hidden="true"></div>
    <div class="th-top-l">${matchMark}${spotMark}</div>
    <div class="rar">${c.rarity}</div>
    ${sup ? `<div class="supmark">${ICON.star}</div>` : ''}
    <div class="th-sk">${esc(sk.badge)}</div>
    <div class="nm${nameCls}"><b>${esc(c.name)}</b></div>
    <div class="st atk${upAtk ? ' up' : ''}" title="魅力">${ICON.sparkle}<b>${s.atk}</b></div>
    <div class="tbadge" title="${t?.name || ''}">${t?.emoji || ''}</div>
    <div class="st hp${upHp ? ' up' : ''}" title="ハート">${ICON.heart}<b>${s.hp}</b></div>
    ${o.extra || ''}
  </div>
</div>`;
}

/** 図鑑でまだ出会っていないプロフィール */
export function unknownCard(id, o = {}) {
  const c = CARD_MAP[id];
  return `<div class="card thumb unknown r-${c.rarity}" data-id="${id}"${o.attrs ? ` ${o.attrs}` : ''}>
  <div class="cf">
    <div class="art"><span class="q">${o.locked ? ICON.lock : '?'}</span></div>
    <div class="nm"><b>？？？</b></div>
  </div>
</div>`;
}

/** カードの裏 */
export function cardBack(cls = '') {
  return `<div class="card back${cls ? ` ${cls}` : ''}"><div class="cf"><div class="cb">
    <span class="cb-heart">${ICON.heart}</span>
    <b>SWIPE<br>DECK</b>
    <small>FIND YOUR MATCH</small>
  </div></div></div>`;
}

/**
 * 3v3 バトル上の大きなメンバータイル
 * @param {object} u snapUnit
 * @param {{canAct?:boolean, selected?:boolean, targetable?:boolean, aoeTarget?:boolean, dmgHint?:number|null}} [o]
 */
export function battleMemberTile(u, o = {}) {
  const c = CARD_MAP[u.id];
  const t = TAGS[u.tag];
  const sk = SKILLS[u.skill?.op] || SKILLS.strike;
  const pct = u.maxHp > 0 ? Math.max(0, Math.min(100, Math.round((u.hp / u.maxHp) * 100))) : 0;
  const hpState = pct <= 30 ? ' low' : pct <= 60 ? ' mid' : '';
  const effAtk = Math.max(1, u.atk - (u.debuff || 0));
  const atkCls = u.debuff > 0 ? ' down' : u.atk > u.baseAtk ? ' up' : '';
  const cls = [
    'bm-tile',
    `r-${c.rarity}`,
    `tag-${u.tag}`,
    u.sup ? 'is-sup' : '',
    u.guard ? 'guarded' : '',
    !u.alive ? 'ko' : '',
    u.alive && u.rest ? 'resting' : '',
    o.canAct ? 'can-act' : '',
    o.selected ? 'selected' : '',
    o.targetable ? 'tgt' : '',
    o.aoeTarget ? 'tgt-aoe' : '',
  ].filter(Boolean).join(' ');

  return `<div class="${cls}" style="--tc:${t?.color || '#ff3b6b'}" data-p="${u.owner}" data-slot="${u.slot}" data-uid="${u.uid}" data-id="${u.id}" role="button" tabindex="0">
  <div class="art">${photoHTML(c.art, { eager: true })}</div>
  <div class="scrim" aria-hidden="true"></div>
  <div class="bm-top">
    <span class="bm-tag">${t?.emoji || ''}${u.heroMatch ? '💖' : ''}</span>
    <span class="bm-badges">
      ${u.sup ? `<i class="bm-sup" title="SUPER LIKE">${ICON.star}</i>` : ''}
      ${u.guard ? `<i class="bm-grd" title="ガード中">${ICON.shield}</i>` : ''}
      ${u.debuff > 0 ? `<em class="bm-deb">-${u.debuff}</em>` : ''}
    </span>
  </div>
  ${o.dmgHint ? `<span class="bm-hint">-${o.dmgHint}</span>` : ''}
  ${!u.alive ? '<div class="bm-ov ko">DOWN</div>' : (u.rest ? '<div class="bm-ov rest">休憩中</div>' : '')}
  <div class="bm-bot">
    <div class="bm-name"><b>${esc(u.name)}</b><span class="bm-sk">${esc(sk.badge)}</span></div>
    <div class="bm-hpbar"><i class="${hpState}" style="width:${pct}%"></i><span>${u.hp}/${u.maxHp}</span></div>
    <div class="bm-stats">
      <span class="bm-atk${atkCls}">${ICON.sparkle}<b>${effAtk}</b></span>
      <span class="bm-hp">${ICON.heart}<b>${u.hp}</b></span>
    </div>
  </div>
</div>`;
}
