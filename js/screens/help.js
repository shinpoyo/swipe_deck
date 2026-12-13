// あそびかた（ヒーロー1人＋スワイプから3人選出の超シンプルルール）

import { RULES, DRAFT, BONUS_DRAFT, UNIT_TAGS, TAGS, SKILLS, PARTY_COMBOS } from '../rules.js';
import { CPUS } from '../cpus.js';
import { ICON } from '../ui/icons.js';
import { sfx } from '../audio.js';

export default function helpScreen(root, params, app) {
  root.innerHTML = `
    <header class="hdr">
      <button class="icon-btn" type="button" data-act="back" aria-label="もどる">${ICON.back}</button>
      <h1>あそびかた</h1>
    </header>
    <div class="scroll help">
      <section class="panel hs flow">
        <h2>超シンプル！4 ステップ</h2>
        <ol class="steps">
          <li><i class="c-gold">${ICON.star}</i><b>リーダー</b><span>応援役を 1 人えらぶ</span></li>
          <li><i class="c-like">${ICON.heart}</i><b>スワイプ</b><span>${DRAFT.size} 人から候補を集める</span></li>
          <li><i class="c-blue">${ICON.deck}</i><b>3 人選出</b><span>相手と場所を見て選ぶ</span></li>
          <li><i class="c-orange">${ICON.sword}</i><b>対決</b><span>相手 3 人を落とせば勝ち</span></li>
        </ol>
      </section>

      <section class="panel hs">
        <h2>${ICON.star} ① リーダー（応援枠）</h2>
        <ul>
          <li>最初に 5 人の中から自分の <b>リーダー</b> を 1 人えらびます。</li>
          <li><b>💖 相性パッシブ</b>：リーダーと同じ趣味タグの仲間を連れていくと、バトルで<b>魅力 +${RULES.heroMatchAtk}・ハート +${RULES.heroMatchHp}</b>！</li>
          <li><b>★ 必殺アピール</b>：試合中 1 回だけ使える切り札。ボタンを押すと、次の自分の番のはじめに発動します（演出中でも予約できます）。</li>
        </ul>
      </section>

      <section class="panel hs">
        <h2>${ICON.heart} ② ${DRAFT.size} 人スワイプで候補集め</h2>
        <div class="swipe-guide">
          <div class="sg nope"><b>${ICON.x}NOPE</b><span>← 左</span><small>見送る</small></div>
          <div class="sg super"><b>${ICON.star}SUPER LIKE</b><span>↑ 上</span><small>本命強化</small></div>
          <div class="sg like"><b>${ICON.heart}LIKE</b><span>右 →</span><small>候補へ</small></div>
        </div>
        <ul>
          <li>${DRAFT.size} 人と出会い、気に入った人を最大 <b>${DRAFT.maxPicks} 人</b>までマッチ候補にキープできます。</li>
          <li><b>SUPER LIKE（${DRAFT.supers} 回だけ）</b>で選んだ本命は<b>魅力 +${RULES.superAtk}・ハート +${RULES.superHp}</b> に加え、スキルや連携も強化された特別版！</li>
          <li><b>💖 相性◎</b> がついている人はリーダーと同じ趣味タグの目印です。</li>
          <li>まちがえたら <b>${ICON.undo}もどす</b> で、ひとつ前の人にやりなおせます（${DRAFT.undos} 回まで）。</li>
        </ul>
      </section>

      <section class="panel hs">
        <h2>${ICON.deck} ③ 相手とデート場所を見て「3 人だけ」選出</h2>
        <div class="tags help-tags">${UNIT_TAGS.map((t) => `<span class="tchip hot" style="--tc:${TAGS[t].color}">${TAGS[t].emoji}<span>${TAGS[t].name}</span></span>`).join('')}</div>
        <ul>
          <li>対戦前に<b>「今日のデート場所」</b>と<b>「ライバルの 3 人」</b>が見えます。</li>
          <li>マッチ候補の中から、場所ボーナス（📍）やリーダー相性（💖）が活きる <b>${RULES.partySize} 人だけ</b> を選んでデートに出発！</li>
          <li><b>${PARTY_COMBOS.trio.badge}（${PARTY_COMBOS.trio.name}）</b>：${PARTY_COMBOS.trio.desc}</li>
          <li><b>${PARTY_COMBOS.rainbow.badge}（${PARTY_COMBOS.rainbow.name}）</b>：${PARTY_COMBOS.rainbow.desc}</li>
        </ul>
      </section>

      <section class="panel hs">
        <h2>${ICON.sword} ④ 4 人パーティのオート対決</h2>
        <ul>
          <li>バトルは<b>オート進行</b>！あなたが選んだ 3 人が、掛け合いシナジーを活かして自動でアピールします。</li>
          <li>行動したメンバーは次のターンだけ<b>休憩中</b>になります（残り 1 人なら連続行動OK）。</li>
          <li><b>相手 3 人のハートを全員 0</b> にすれば勝利！ここぞの場面で下の<b>★ 必殺アピール</b>をタップしよう。</li>
          <li>${RULES.turnLimit} ターンで決着しないときは、残った人数 → 残りハートの多いほうが勝ちです。</li>
          <li>右の <b>1x / 2x / 3x</b> でスピード切替（1x がいちばんゆっくり）、メンバーをタップすると一時停止して詳しいスキル・連携を確認できます。</li>
        </ul>
      </section>

      <section class="panel hs">
        <h2>メンバーのスキル＆掛け合い</h2>
        <p class="muted small">各メンバーは固有スキルに加えて、味方の回復・応援・沼らせ・ガード・全体アピールなどに反応する<b>「連携」</b>を持っています。組み合わせるほど連鎖して強くなります！</p>
        <div class="kw-list">
          ${Object.values(SKILLS).map((sk) => `<div class="kw-row"><span class="k">${sk.badge}</span><p><b>${sk.name}</b>：${sk.desc}</p></div>`).join('')}
        </div>
      </section>

      <section class="panel hs">
        <h2>${ICON.flag} モード</h2>
        <dl class="modes">
          <dt>スワイプで出会う</dt><dd>リーダー選択＋${DRAFT.size} 人スワイプで候補を集め、${CPUS.length} 人のライバルと対戦。初勝利でごほうびキャラが解放されます。</dd>
          <dt>5 人抜きチャレンジ</dt><dd>新しい出会いで ${CPUS.length} 人に連続挑戦！勝つたびに<b>ボーナス出会い</b>（${BONUS_DRAFT.size} 人から最大 ${BONUS_DRAFT.maxPicks} 人）で候補を追加できます。</dd>
        </dl>
      </section>
    </div>`;

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="back"]')) {
      sfx('tap');
      app.go('title');
    }
  });
  return {};
}
