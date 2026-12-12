// デート候補キャラクター（実写風プロフィール 34 人＋補充用 1 人）
// コスト・呪文を廃止し、「魅力（atk）」「ハート（hp）」「趣味タグ」「固有スキル」「掛け合い（synergy）」で構成
//
// id      : 内部ID（写真ファイル assets/cards/<id>.webp）
// tag     : cafe / night / active / style / elite（リーダー相性・パーティ相性・デート場所連動）
// atk     : 魅力（アピール力）
// hp      : ハート（耐久値。0 でダウン）
// skill   : { op, n } 行動時の固有スキル（rules.js の SKILLS）
// synergy : 他の味方の行動や状態と連動する掛け合い効果
// sl      : SUPER LIKE（本命強化）時のボーナス（atk / hp / skillN / synN）

import { RULES, RARITIES } from './rules.js';

const P = (id, alt, pos = '50% 16%') => ({ img: `assets/cards/${id}.webp`, pos, alt });

export const CARDS = [
  // ---------------- N（スタンダード：15 人） ----------------
  {
    id: 'slime', name: 'ほのか', age: 22, job: '保育士', area: '世田谷区', dist: '4km', likes: 84, online: true,
    tag: 'cafe', tags: ['カフェ巡り', 'のんびり'],
    rarity: 'N', atk: 4, hp: 17, skill: { op: 'guard' },
    synergy: { op: 'onSelfHealAtk', n: 1 },
    sl: { atk: 2, hp: 4, synN: 1 },
    quote: 'のんびり屋さんです。カフェでまったり話したいな',
    art: P('slime', 'ほのか', '50% 16%'),
  },
  {
    id: 'goblin', name: 'リク', age: 21, job: '大学生', area: '渋谷区', dist: '1km', likes: 56, online: true,
    tag: 'active', tags: ['フットサル', 'サウナ'],
    rarity: 'N', atk: 6, hp: 13, skill: { op: 'strike' },
    synergy: { op: 'tagFollow', n: 2 },
    sl: { atk: 2, hp: 4, synN: 2 },
    quote: 'フットワーク軽め！今日ヒマな人いませんか',
    art: P('goblin', 'リク', '50% 16%'),
  },
  {
    id: 'bat', name: 'ルナ', age: 23, job: 'バーテンダー', area: '六本木', dist: '2km', likes: 112,
    tag: 'night', tags: ['夜カフェ', 'カクテル'],
    rarity: 'N', atk: 5, hp: 14, skill: { op: 'heavy', n: 2 },
    synergy: { op: 'onDebuffSelf', atk: 1 },
    sl: { atk: 2, hp: 4, skillN: 1 },
    quote: '完全夜型です。仕事終わりに軽く一杯どうですか',
    art: P('bat', 'ルナ', '50% 15%'),
  },
  {
    id: 'chick', name: 'ハル', age: 20, job: '美容専門学生', area: '原宿', dist: '3km', likes: 93, online: true,
    tag: 'style', tags: ['コスメ', '古着'],
    rarity: 'N', atk: 4, hp: 14, skill: { op: 'boost', n: 1 },
    synergy: { op: 'sameTagBoostDouble' },
    sl: { atk: 2, hp: 4, skillN: 1 },
    quote: 'アプリ始めたばかり！みんなを盛り上げます',
    art: P('chick', 'ハル', '50% 16%'),
  },
  {
    id: 'swordsman', name: 'タクヤ', age: 25, job: 'IT営業', area: '丸の内', dist: '2km', likes: 78,
    tag: 'elite', tags: ['グルメ', 'ランニング'],
    rarity: 'N', atk: 6, hp: 14, skill: { op: 'strike' },
    synergy: { op: 'koBuffAll', n: 2 },
    sl: { atk: 3, hp: 4 },
    quote: '仕事も恋も全力タイプ！まずはランチからぜひ',
    art: P('swordsman', 'タクヤ', '50% 15%'),
  },
  {
    id: 'pebble', name: 'ダイチ', age: 27, job: 'エンジニア', area: '目黒区', dist: '5km', likes: 64,
    tag: 'cafe', tags: ['映画鑑賞', '珈琲'],
    rarity: 'N', atk: 4, hp: 18, skill: { op: 'guard' },
    synergy: { op: 'onGuardHitBuff', n: 1 },
    sl: { atk: 2, hp: 5, synN: 1 },
    quote: 'インドア派で落ち着いてます。週末は映画とコーヒー',
    art: P('pebble', 'ダイチ', '50% 15%'),
  },
  {
    id: 'wolf', name: 'ソラ', age: 24, job: 'イベント企画', area: '恵比寿', dist: '1km', likes: 105, online: true,
    tag: 'active', tags: ['フェス', '飲み会'],
    rarity: 'N', atk: 5, hp: 14, skill: { op: 'combo', n: 2 },
    synergy: { op: 'tagFollow', n: 3 },
    sl: { atk: 2, hp: 4, synN: 2 },
    quote: 'ワイワイ飲むのが好き！気が合う仲間と最強コンボ',
    art: P('wolf', 'ソラ', '50% 16%'),
  },
  {
    id: 'fairy', name: 'ミオ', age: 24, job: '看護師', area: '品川区', dist: '3km', likes: 138, online: true,
    tag: 'cafe', tags: ['お花', '温泉旅行'],
    rarity: 'N', atk: 4, hp: 15, skill: { op: 'heal', n: 3 },
    synergy: { op: 'sameTagHealPlus', n: 2 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '人の話を聞くのが好き。お疲れのあなたを癒やします',
    art: P('fairy', 'ミオ', '50% 14%'),
  },
  {
    id: 'bee', name: 'エマ', age: 22, job: 'アパレル店員', area: '表参道', dist: '1km', likes: 124,
    tag: 'style', tags: ['ファッション', '韓国カフェ'],
    rarity: 'N', atk: 5, hp: 13, skill: { op: 'combo', n: 2 },
    synergy: { op: 'copyMaxAtk' },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '返信はやい人すき！話題のカフェ一緒に行こ',
    art: P('bee', 'エマ', '50% 14%'),
  },
  {
    id: 'crab', name: 'ケンジ', age: 30, job: 'ビストロシェフ', area: '銀座', dist: '3km', likes: 92,
    tag: 'cafe', tags: ['料理', 'ワイン'],
    rarity: 'N', atk: 5, hp: 16, skill: { op: 'drain', n: 3 },
    synergy: { op: 'onSelfHealAtk', n: 1 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '休日は手料理ふるまいます。胃袋つかむ自信あり',
    art: P('crab', 'ケンジ', '50% 14%'),
  },
  {
    id: 'apprentice', name: 'ユイ', age: 23, job: '広報・PR', area: '港区', dist: '2km', likes: 118, online: true,
    tag: 'style', tags: ['カフェ', '旅行'],
    rarity: 'N', atk: 4, hp: 15, skill: { op: 'sweep', n: 3 },
    synergy: { op: 'onSweepAtk', n: 1 },
    sl: { atk: 2, hp: 4, skillN: 1 },
    quote: '初対面でも話が尽きないってよく言われます',
    art: P('apprentice', 'ユイ', '50% 14%'),
  },
  {
    id: 'bear', name: 'コウタ', age: 29, job: '消防士', area: '横浜市', dist: '8km', likes: 109,
    tag: 'active', tags: ['筋トレ', 'キャンプ'],
    rarity: 'N', atk: 5, hp: 17, skill: { op: 'guard' },
    synergy: { op: 'onAllyActAtk', n: 2, needGuard: true },
    sl: { atk: 2, hp: 5, synN: 1 },
    quote: '食べることと運動が大好き！何でも頼ってください',
    art: P('bear', 'コウタ', '50% 16%'),
  },
  {
    id: 'boar', name: 'ショウ', age: 26, job: 'フィットネス講師', area: '代官山', dist: '2km', likes: 97,
    tag: 'active', tags: ['ワークアウト', 'ドライブ'],
    rarity: 'N', atk: 6, hp: 14, skill: { op: 'snipe', n: 1 },
    synergy: { op: 'onRestAtk', n: 3 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '気になったら即デート誘います！ガード越しに一直線',
    art: P('boar', 'ショウ', '50% 14%'),
  },
  {
    id: 'mushroom', name: 'コハル', age: 25, job: 'フローリスト', area: '自由が丘', dist: '4km', likes: 121,
    tag: 'cafe', tags: ['花束', 'レコード'],
    rarity: 'N', atk: 4, hp: 15, skill: { op: 'heal', n: 3 },
    synergy: { op: 'onHealAllAtk', n: 1 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: 'お花と雑貨が好き。ゆっくり仲良くなれたら嬉しいな',
    art: P('mushroom', 'コハル', '50% 16%'),
  },
  {
    id: 'pup', name: 'ケン', age: 24, job: 'バーマネージャー', area: '渋谷区', dist: '1km', likes: 88, online: true,
    tag: 'night', tags: ['クラフトビール', '音楽'],
    rarity: 'N', atk: 5, hp: 14, skill: { op: 'boost', n: 1 },
    synergy: { op: 'onDebuffFollow', n: 2 },
    sl: { atk: 2, hp: 4, skillN: 1 },
    quote: '盛り上げ係です！夜の乾杯なら任せて',
    art: P('pup', 'ケン', '50% 16%'),
  },

  // ---------------- R（人気会員：8 人） ----------------
  {
    id: 'spider', name: 'ミレイ', age: 25, job: 'ネイリスト', area: '渋谷区', dist: '1km', likes: 342, verified: true, online: true,
    tag: 'night', tags: ['ネイル', 'シーシャ'],
    rarity: 'R', atk: 6, hp: 15, skill: { op: 'heavy', n: 3 },
    synergy: { op: 'debuffMult', mult: 1.5 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '一回ハマったら抜け出せないかも？ 甘えさせてね',
    art: P('spider', 'ミレイ', '50% 16%'),
  },
  {
    id: 'knight', name: 'ハヤト', age: 31, job: '弁護士', area: '千代田区', dist: '3km', likes: 289, verified: true,
    tag: 'elite', tags: ['美術館', 'ワイン'],
    rarity: 'R', atk: 5, hp: 19, skill: { op: 'guard' },
    synergy: { op: 'onGuardHitBuff', n: 2 },
    sl: { atk: 2, hp: 5, synN: 1 },
    quote: '誠実な出会いを求めています。エスコートはお任せください',
    art: P('knight', 'ハヤト', '50% 14%'),
  },
  {
    id: 'archer', name: 'サキ', age: 24, job: 'Webデザイナー', area: '下北沢', dist: '3km', likes: 318, verified: true, online: true,
    tag: 'style', tags: ['カメラ', 'カフェ巡り'],
    rarity: 'R', atk: 6, hp: 15, skill: { op: 'snipe', n: 2 },
    synergy: { op: 'sweepFollow', n: 4 },
    sl: { atk: 2, hp: 4, synN: 2 },
    quote: 'ピンときたらすぐ連絡します。あなたのハートも狙い撃ち',
    art: P('archer', 'サキ', '50% 16%'),
  },
  {
    id: 'owl', name: 'ユウト', age: 28, job: '建築士', area: '青山', dist: '2km', likes: 264, verified: true,
    tag: 'elite', tags: ['建築巡り', '夜散歩'],
    rarity: 'R', atk: 5, hp: 16, skill: { op: 'boost', n: 1 },
    synergy: { op: 'onAllyBoostHeal', n: 2 },
    sl: { atk: 2, hp: 4, skillN: 1 },
    quote: '美術館と夜の散歩が好き。スマートにチームを導きます',
    art: P('owl', 'ユウト', '50% 15%'),
  },
  {
    id: 'ghost', name: 'カノン', age: 23, job: 'イラストレーター', area: '吉祥寺', dist: '6km', likes: 295, verified: true,
    tag: 'night', tags: ['個展', '夜更かし'],
    rarity: 'R', atk: 6, hp: 15, skill: { op: 'drain', n: 4 },
    synergy: { op: 'onDebuffSelf', atk: 1, heal: 3 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '気まぐれ返信ごめんなさい。夜にゆっくり話せる人がいいな',
    art: P('ghost', 'カノン', '50% 16%'),
  },
  {
    id: 'treant', name: 'マサト', age: 32, job: '獣医師', area: '鎌倉', dist: '12km', likes: 248, verified: true,
    tag: 'cafe', tags: ['犬好き', 'キャンプ'],
    rarity: 'R', atk: 5, hp: 19, skill: { op: 'drain', n: 4 },
    synergy: { op: 'overhealAtk', n: 2 },
    sl: { atk: 2, hp: 5, skillN: 2 },
    quote: '動物と海と自然が好き。ずっと安心できる関係が理想です',
    art: P('treant', 'マサト', '50% 16%'),
  },
  {
    id: 'alchemist', name: 'カエデ', age: 26, job: 'パティシエ', area: '自由が丘', dist: '3km', likes: 312, verified: true, online: true,
    tag: 'cafe', tags: ['スイーツ', 'お菓子作り'],
    rarity: 'R', atk: 5, hp: 16, skill: { op: 'heal', n: 4 },
    synergy: { op: 'overhealAllAtk', n: 1 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '新作スイーツ試食してくれる人募集中。甘いもの好き歓迎',
    art: P('alchemist', 'カエデ', '50% 16%'),
  },
  {
    id: 'soldier', name: 'リョウ', age: 27, job: '商社マン', area: '新宿区', dist: '2km', likes: 271, verified: true,
    tag: 'elite', tags: ['フットサル', '接待グルメ'],
    rarity: 'R', atk: 6, hp: 16, skill: { op: 'combo', n: 2 },
    synergy: { op: 'withGuardBonus', n: 3 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '頼れる同僚ってよく言われます！チームワークはお任せ',
    art: P('soldier', 'リョウ', '50% 16%'),
  },

  // ---------------- SR（ハイスペ：6 人） ----------------
  {
    id: 'babydragon', name: 'ミナト', age: 24, job: '若手俳優', area: '港区', dist: '1km', likes: 682, verified: true, online: true,
    tag: 'style', tags: ['映画', '舞台'],
    rarity: 'SR', atk: 6, hp: 17, skill: { op: 'combo', n: 3 },
    synergy: { op: 'onBuffSelf', n: 1 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: 'ドラマや舞台に出てます。仲間がいるほど輝くタイプ',
    art: P('babydragon', 'ミナト', '50% 16%'),
  },
  {
    id: 'archmage', name: 'タクミ', age: 34, job: '外科医', area: '港区', dist: '2km', likes: 745, verified: true,
    tag: 'elite', tags: ['美食巡り', 'ワイン'],
    rarity: 'SR', atk: 6, hp: 17, skill: { op: 'sweep', n: 5 },
    synergy: { op: 'highHpSweep', n: 2 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '普段は病院勤務です。圧倒的な余裕で全員を魅了します',
    art: P('archmage', 'タクミ', '50% 14%'),
  },
  {
    id: 'golem', name: 'リュウジ', age: 31, job: 'プロラグビー選手', area: '渋谷区', dist: '3km', likes: 615, verified: true,
    tag: 'active', tags: ['スポーツ', '焼肉'],
    rarity: 'SR', atk: 6, hp: 21, skill: { op: 'guard' },
    synergy: { op: 'onAllyActAtk', n: 1 },
    sl: { atk: 2, hp: 5, synN: 1 },
    quote: '口数は少なめですが一途です。安心感には自信あり',
    art: P('golem', 'リュウジ', '50% 16%'),
  },
  {
    id: 'priestess', name: 'サクラ', age: 26, job: '客室乗務員', area: '港区', dist: '2km', likes: 814, verified: true, online: true,
    tag: 'cafe', tags: ['海外旅行', 'アフタヌーンティー'],
    rarity: 'SR', atk: 5, hp: 18, skill: { op: 'heal', n: 5 },
    synergy: { op: 'onHealAllAtk', n: 1 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '世界を飛び回ってます。優雅な気遣いでチームを支えます',
    art: P('priestess', 'サクラ', '50% 16%'),
  },
  {
    id: 'swordmaster', name: 'キョウコ', age: 28, job: '外資コンサル', area: '六本木', dist: '1km', likes: 729, verified: true,
    tag: 'elite', tags: ['ピラティス', 'ワインバー'],
    rarity: 'SR', atk: 7, hp: 17, skill: { op: 'snipe', n: 2 },
    synergy: { op: 'koEncore', n: 1 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '仕事も恋も妥協なし。ピンポイントで勝負を決めます',
    art: P('swordmaster', 'キョウコ', '50% 15%'),
  },
  {
    id: 'mermaid', name: 'リサ', age: 25, job: 'シンガー', area: '渋谷区', dist: '1km', likes: 698, verified: true, online: true,
    tag: 'night', tags: ['ライブ', 'レコード'],
    rarity: 'SR', atk: 5, hp: 17, skill: { op: 'sweep', n: 4 },
    synergy: { op: 'debuffMult', mult: 2 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: 'アコースティックで歌ってます。歌声がみんなに届くよ',
    art: P('mermaid', 'リサ', '50% 16%'),
  },

  // ---------------- 勝利のごほうび（ライバル初撃破で出会い解放：5 人） ----------------
  {
    id: 'witch', name: 'ミント', age: 22, job: '人気カフェ店員', area: '原宿', dist: '1km', likes: 486, verified: true, online: true,
    tag: 'cafe', tags: ['抹茶ラテ', 'スイーツ'],
    rarity: 'R', atk: 5, hp: 16, skill: { op: 'boost', n: 2 }, reward: true,
    synergy: { op: 'onAllyBoostHeal', n: 2 },
    sl: { atk: 2, hp: 4, skillN: 1 },
    quote: 'ウインクされたら動けなくなっちゃうよ？ 甘いもの食べにいこ',
    art: P('witch', 'ミント', '50% 16%'),
  },
  {
    id: 'kraken', name: 'ナギサ', age: 26, job: 'マリンモデル', area: '湘南', dist: '10km', likes: 768, verified: true,
    tag: 'active', tags: ['サーフィン', '海カフェ'],
    rarity: 'SR', atk: 6, hp: 18, skill: { op: 'heavy', n: 3 }, reward: true,
    synergy: { op: 'onDebuffFollow', n: 3 },
    sl: { atk: 2, hp: 4, skillN: 2 },
    quote: '海が大好き。波の音みたいにじわじわ虜にするよ',
    art: P('kraken', 'ナギサ', '50% 16%'),
  },
  {
    id: 'lion', name: 'レオ', age: 29, job: 'ジムオーナー', area: '恵比寿', dist: '2km', likes: 712, verified: true,
    tag: 'active', tags: ['トレーニング', 'コーヒー'],
    rarity: 'SR', atk: 7, hp: 18, skill: { op: 'boost', n: 2 }, reward: true,
    synergy: { op: 'boostPlus', n: 1 },
    sl: { atk: 2, hp: 4, skillN: 1 },
    quote: '周りを巻き込むのが得意です。全員のテンションを底上げするぞ',
    art: P('lion', 'レオ', '50% 16%'),
  },
  {
    id: 'phoenix', name: 'ユウキ', age: 28, job: 'IT起業家・CEO', area: '六本木', dist: '1km', likes: '999+', verified: true, online: true,
    tag: 'elite', tags: ['サウナ', '海外出張'],
    rarity: 'SSR', atk: 7, hp: 19, skill: { op: 'boost', n: 2 }, reward: true,
    synergy: { op: 'skillAmp', n: 1 },
    sl: { atk: 3, hp: 4, skillN: 1 },
    quote: 'スタートアップ経営してます。チームの格を一段引き上げます',
    art: P('phoenix', 'ユウキ', '50% 15%'),
  },
  {
    id: 'demonlord', name: 'ノクス', age: 29, job: 'カリスマDJ', area: '渋谷', dist: '1km', likes: '999+', verified: true, online: true,
    tag: 'night', tags: ['クラブ', '音楽制作'],
    rarity: 'SSR', atk: 7, hp: 19, skill: { op: 'sweep', n: 5 }, reward: true,
    synergy: { op: 'perDebuffAtk', n: 2 },
    sl: { atk: 3, hp: 4, skillN: 2 },
    quote: '今夜のフロアで待ってるよ。退屈な恋はもう終わりにしよう',
    art: P('demonlord', 'ノクス', '50% 16%'),
  },

  // ---------------- 補充用（LIKE が 3 人未満のとき自動で入る。出会いには出ない） ----------------
  {
    id: 'recruit', name: '新人タロウ', age: 23, job: '登録したて', area: '東京都', dist: '5km',
    tag: 'cafe', rarity: 'N', atk: 4, hp: 13, skill: { op: 'strike' }, token: true, filler: true,
    quote: '登録したばかりで使い方がまだわかりません…よろしく！',
    art: P('recruit', '新人タロウ', '50% 16%'),
  },
];

export const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));

/** 出会いに出るプロフィール（補充以外）。報酬キャラは unlocked にあるときだけ */
export function draftPool(unlocked = []) {
  return CARDS.filter((c) => !c.token && (!c.reward || unlocked.includes(c.id)));
}

/** 図鑑にのるキャラクター */
export const COLLECTIBLE = CARDS.filter((c) => !c.token);

/**
 * SUPER LIKE の強化を反映した実効ステータスを返す
 * @param {string} id
 * @param {boolean} sup SUPER LIKE で獲得したか
 */
export function cardStats(id, sup = false) {
  const base = CARD_MAP[id];
  if (!base) throw new Error(`unknown card: ${id}`);
  const addAtk = sup ? (base.sl?.atk ?? RULES.superAtk) : 0;
  const addHp = sup ? (base.sl?.hp ?? RULES.superHp) : 0;
  const skill = { ...base.skill };
  if (sup && base.sl?.skillN && typeof skill.n === 'number') {
    skill.n += base.sl.skillN;
  }
  const synergy = base.synergy ? { ...base.synergy } : null;
  if (sup && synergy && base.sl?.synN && typeof synergy.n === 'number') {
    synergy.n += base.sl.synN;
  }
  return {
    id: base.id,
    name: base.name,
    tag: base.tag,
    rarity: base.rarity,
    atk: base.atk + addAtk,
    hp: base.hp + addHp,
    skill,
    synergy,
    sup: !!sup,
  };
}

/** 出会いでの出やすさ（レアリティの重み） */
export function rarityWeight(card) {
  return RARITIES[card.rarity]?.weight ?? 0;
}
