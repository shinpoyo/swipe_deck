// プロフィール詳細シート（見るだけで選択は変わらない）

import { CARD_MAP, cardStats } from '../cards.js';
import { RARITIES, TAGS, SKILLS } from '../rules.js';
import { describe, superText } from '../text.js';
import { bigCard } from './cardview.js';
import { ICON } from './icons.js';
import { openSheet, esc } from './dom.js';

/**
 * @param {string} id
 * @param {boolean} sup
 * @param {object} [o]
 * @param {object} [o.unit] バトル中ユニット（現在ステータス表示）
 * @param {boolean} [o.heroMatch] ヒーロー相性◎表示
 * @param {boolean} [o.toggle] SUPER LIKE 版を見くらべるボタン
 * @param {string} [o.note] 下に出す一言
 */
export function showCardDetail(id, sup = false, o = {}) {
  const c = CARD_MAP[id];
  const tag = TAGS[c.tag];
  let showSup = sup;
  const render = () => {
    const isSup = showSup || (o.unit ? o.unit.sup : false);
    const s = cardStats(id, isSup);
    const d = describe(id, isSup);
    const sk = SKILLS[s.skill?.op] || SKILLS.strike;
    const now = o.unit
      ? `<div class="now">現在：魅力 <b>${Math.max(1, o.unit.atk - (o.unit.debuff || 0))}</b> ・ ハート <b>${o.unit.hp}/${o.unit.maxHp}</b>${o.unit.guard ? '・🛡️ガード中' : ''}${o.unit.rest ? '・休憩中' : ''}</div>`
      : '';
    const tags = c.tags?.length
      ? `<div class="tag-row">${c.tags.map((t) => `<span class="htag">#${esc(t)}</span>`).join('')}</div>`
      : '';
    const supInfo = !o.unit && !c.token
      ? `<div class="sup-box">${ICON.star}<div>${isSup ? 'SUPER LIKE 本命強化版' : 'SUPER LIKE で獲得すると'}<br><span>${esc(superText(id))}</span></div>${o.toggle !== false && !sup ? `<button class="btn gold" type="button" data-toggle>${showSup ? 'もとにもどす' : '強化後を見る'}</button>` : ''}</div>`
      : '';
    return `<div class="detail">
      ${bigCard(id, isSup, { heroMatch: o.heroMatch || o.unit?.heroMatch })}
      ${tags}
      <div class="meta">
        <span class="pill rr r-${c.rarity}">${c.rarity}・${RARITIES[c.rarity].name}</span>
        ${tag ? `<span class="pill tc" style="--tc:${tag.color}">${tag.emoji} ${tag.name}：${esc(tag.desc)}</span>` : ''}
      </div>
      ${now}
      <div class="kw-list">
        <div class="kw-row"><span class="k">${esc(sk.badge)}</span><p><b>${esc(d.name)}</b>：${esc(d.line)}</p></div>
        ${d.synLine ? `<div class="kw-row"><span class="k syn">連携</span><p><b>掛け合い</b>：${esc(d.synLine)}</p></div>` : ''}
      </div>
      ${supInfo}
      ${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}
    </div>`;
  };
  const sh = openSheet(render(), { cls: 'detail-wrap', label: `${c.name} のプロフィール` });
  sh.el.addEventListener('click', (e) => {
    if (e.target.closest('[data-toggle]')) {
      showSup = !showSup;
      sh.body.innerHTML = render();
    }
  });
  return sh;
}
