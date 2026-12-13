// ルールの数字・5人のヒーロー・趣味タグ・10種のデート場所・シンプルスキル定義
// ヒーロー1人（リーダー応援）＋ スワイプでLIKEした中から3人選出 → 4人パーティのシンプル対戦

export const RULES = Object.freeze({
  partySize: 3, // デートに連れていくメンバー数
  maxCopies: 1, // 同じプロフィールは 1 人まで（リアルな出会い体験）
  turnLimit: 24, // 引き分け防止の上限ターン数（両者合計）
  heroMatchAtk: 2, // ヒーローと同じ趣味タグの味方への魅力ボーナス
  heroMatchHp: 3, // ヒーローと同じ趣味タグの味方へのハートボーナス
  superAtk: 2, // SUPER LIKE の基本魅力強化
  superHp: 4, // SUPER LIKE の基本ハート強化
  trioAtk: 2, // 同趣味 3 人揃え（トリオ）の魅力ボーナス
  rainbowHp: 3, // 全員ちがう趣味（オールスター）のハートボーナス
  rainbowHeal: 1, // オールスターの毎ラウンド終了時・ハート回復
});

// 出会い（スワイプ）の数字
export const DRAFT = Object.freeze({
  size: 10, // 出会う人数（サクサク 10 人）
  maxPicks: 6, // LIKE／SUPER LIKE で候補に入れられる上限（その中から3人選出）
  supers: 1, // SUPER LIKE（本命強化）の回数
  undos: 2, // ひとつ前にもどせる回数
});

// 5 人抜きチャレンジで勝ったあとの「ボーナス出会い」
export const BONUS_DRAFT = Object.freeze({
  size: 3,
  maxPicks: 2,
  supers: 1,
  undos: 1,
});

export const RARITIES = Object.freeze({
  N: { label: 'N', name: 'スタンダード', weight: 52, rank: 0 },
  R: { label: 'R', name: '人気会員', weight: 30, rank: 1 },
  SR: { label: 'SR', name: 'ハイスペ', weight: 14, rank: 2 },
  SSR: { label: 'SSR', name: '殿堂入り', weight: 4, rank: 3 },
});

// 5 つの趣味タグ（ヒーロー相性＆デート場所連動）
export const TAGS = Object.freeze({
  cafe: { id: 'cafe', name: 'カフェ', emoji: '☕', color: '#f59e0b', desc: 'カフェ巡り・スイーツ・癒やし系' },
  night: { id: 'night', name: 'ナイト', emoji: '🍸', color: '#8b5cf6', desc: 'バー・DJ・夜景・ミステリアス系' },
  active: { id: 'active', name: 'アクティブ', emoji: '🏃', color: '#10b981', desc: 'スポーツ・海・アウトドア系' },
  style: { id: 'style', name: 'トレンド', emoji: '✨', color: '#ec4899', desc: 'ファッション・モデル・アート系' },
  elite: { id: 'elite', name: 'ハイスペ', emoji: '💼', color: '#0ea5e9', desc: '経営・専門職・洗練スマート系' },
});

export const UNIT_TAGS = Object.freeze(['cafe', 'night', 'active', 'style', 'elite']);

// 3 人パーティの組み合わせボーナス（タグの揃え方で自動発動）
export const PARTY_COMBOS = Object.freeze({
  trio: {
    id: 'trio',
    name: '同趣味トリオ',
    badge: '🔥トリオ',
    desc: '3 人全員が同じ趣味 → 全員の魅力 +2',
  },
  rainbow: {
    id: 'rainbow',
    name: 'オールスター',
    badge: '🌈3色編成',
    desc: '3 人全員がちがう趣味 → 全員のハート +3・毎ラウンドHP +1',
  },
});

const H = (id, alt, pos = '50% 16%') => ({ img: `assets/cards/${id}.webp`, pos, alt });

// 最初に選ぶ 5 人のヒーロー（リーダー応援枠：常時パッシブ＋試合中 1 回の必殺アピール）
export const HEROES = Object.freeze([
  {
    id: 'hero_cafe',
    name: 'アヤカ',
    age: 25,
    job: 'アナウンサー',
    area: '港区',
    tag: 'cafe',
    color: '#f59e0b',
    quote: 'みんなの笑顔がいちばん！カフェ好きの仲間を癒やして応援します',
    passive: '☕カフェ仲間の魅力 +2・ハート +3',
    sp: {
      name: 'とびきりの笑顔',
      desc: '味方全員のハートを 6 回復 ＆ 魅力 +1',
      op: 'healBoost',
      heal: 6,
      atk: 1,
    },
    art: H('angel', 'アヤカ', '50% 15%'),
  },
  {
    id: 'hero_night',
    name: 'ルイ',
    age: 27,
    job: '表参道美容師',
    area: '表参道',
    tag: 'night',
    color: '#8b5cf6',
    quote: '夜のムードで一気に落とすよ。ナイト好きは俺に任せて',
    passive: '🍸ナイト仲間の魅力 +2・ハート +3',
    sp: {
      name: 'ミッドナイトの誘惑',
      desc: '相手全員に 5 ダメージ ＆ 次の魅力 -2',
      op: 'aoeDebuff',
      dmg: 5,
      debuff: 2,
    },
    art: H('vampire', 'ルイ', '50% 14%'),
  },
  {
    id: 'hero_active',
    name: 'アオイ',
    age: 23,
    job: 'ダンサー',
    area: '中目黒',
    tag: 'active',
    color: '#10b981',
    quote: 'テンポよく攻めよう！みんなの休憩も吹き飛ばしちゃうよ',
    passive: '🏃アクティブ仲間の魅力 +2・ハート +3',
    sp: {
      name: '全力ダンスエール',
      desc: '相手全員に 4 ダメージ ＆ 味方全員の休憩解除・魅力 +1',
      op: 'aoeRefresh',
      dmg: 4,
      atk: 1,
    },
    art: H('ninja', 'アオイ', '50% 16%'),
  },
  {
    id: 'hero_style',
    name: 'レイナ',
    age: 24,
    job: 'トップモデル',
    area: '表参道',
    tag: 'style',
    color: '#ec4899',
    quote: 'トレンドの主役はわたし。ピンポイントで視線を奪うわ',
    passive: '✨トレンド仲間の魅力 +2・ハート +3',
    sp: {
      name: '主役オーラ全開',
      desc: '最もハートが高い相手に 9 ダメージ（ガード無視）＆ 味方全員にガード',
      op: 'snipeGuard',
      dmg: 9,
    },
    art: H('dragon', 'レイナ', '50% 15%'),
  },
  {
    id: 'hero_elite',
    name: 'ハルキ',
    age: 26,
    job: 'パイロット',
    area: '港区',
    tag: 'elite',
    color: '#0ea5e9',
    quote: 'スマートなエスコートで勝負しよう。攻守ともに完璧に導くよ',
    passive: '💼ハイスペ仲間の魅力 +2・ハート +3',
    sp: {
      name: 'VIPエスコート',
      desc: '相手全員に 5 ダメージ ＆ 味方全員のハート +4',
      op: 'aoeHeal',
      dmg: 5,
      heal: 4,
    },
    art: H('hero', 'ハルキ', '50% 14%'),
  },
]);

export const HERO_MAP = Object.freeze(Object.fromEntries(HEROES.map((h) => [h.id, h])));

// 10 種類のデート場所（対戦ごとに 1 箇所選ばれ、3 人選出の決め手になる）
export const SPOTS = Object.freeze([
  {
    id: 'daikanyama_cafe', name: '代官山カフェ', emoji: '☕', color: '#f59e0b',
    rule: { op: 'tagAtkHeal', tag: 'cafe', atk: 2, heal: 2 },
    desc: '☕カフェは魅力 +2・2ターンごとにHP +2',
  },
  {
    id: 'roppongi_bar', name: '六本木バー', emoji: '🍸', color: '#8b5cf6',
    rule: { op: 'tagAtk', tag: 'night', atk: 3 },
    desc: '🍸ナイトは魅力 +3',
  },
  {
    id: 'shonan_drive', name: '湘南ドライブ', emoji: '🌊', color: '#10b981',
    rule: { op: 'tagAtkHp', tag: 'active', atk: 2, hp: 4 },
    desc: '🏃アクティブは魅力 +2・HP +4',
  },
  {
    id: 'omotesando', name: '表参道エリア', emoji: '✨', color: '#ec4899',
    rule: { op: 'tagAtkGuard', tag: 'style', atk: 2 },
    desc: '✨トレンドは魅力 +2・🛡️ガード開始',
  },
  {
    id: 'marunouchi', name: '丸の内ラウンジ', emoji: '🥂', color: '#0ea5e9',
    rule: { op: 'tagAtkHp', tag: 'elite', atk: 2, hp: 4 },
    desc: '💼ハイスペは魅力 +2・HP +4',
  },
  {
    id: 'sky_deck', name: '展望台ナイト', emoji: '🌃', color: '#6366f1',
    rule: { op: 'allAtk', atk: 2 },
    desc: '全員の魅力 +2（ハイスピード決着）',
  },
  {
    id: 'harajuku', name: '原宿スイーツ街', emoji: '🎀', color: '#fb7185',
    rule: { op: 'endHealAll', heal: 2 },
    desc: '2ターンごとに 全員のHP +2',
  },
  {
    id: 'museum', name: '現代美術館', emoji: '🎨', color: '#a855f7',
    rule: { op: 'doubleMatch' },
    desc: 'リーダーとの「相性マッチ」が 2 倍',
  },
  {
    id: 'amusement', name: '夜の遊園地', emoji: '🎡', color: '#f97316',
    rule: { op: 'startGuardAll' },
    desc: '全員 🛡️ガード 状態でスタート',
  },
  {
    id: 'rooftop', name: 'ルーフトップ', emoji: '🌇', color: '#ea580c',
    rule: { op: 'endGrowAll', atk: 1 },
    desc: '2ターンごとに 全員の魅力 +1',
  },
]);

export const SPOT_MAP = Object.freeze(Object.fromEntries(SPOTS.map((s) => [s.id, s])));

// メンバーの行動スキル種別（各キャラ 1 つだけのシンプル効果）
export const SKILLS = Object.freeze({
  strike: { name: '直球アピール', badge: '直球', desc: '高い魅力で相手 1 人に直球アピール。' },
  heavy: { name: '沼らせ', badge: '沼らせ', desc: 'アピールしつつ、相手の次の魅力を下げる。' },
  sweep: { name: '全員アピール', badge: '全体', desc: '相手全員にまとめてアピールする。' },
  heal: { name: 'いやしエール', badge: '回復', desc: 'アピールしつつ、味方全員のハートを回復。' },
  boost: { name: '盛り上げ役', badge: '応援', desc: 'アピールしつつ、味方全員の魅力を上げる。' },
  guard: { name: '鉄壁ガード', badge: 'ガード', desc: 'アピールしつつ、自分に🛡️ガード（次ダメージ半減＆味方をかばう）。' },
  combo: { name: '相性コンボ', badge: '相性◎', desc: '同じ趣味タグの味方かリーダーがいると魅力アップ。' },
  drain: { name: 'ハート泥棒', badge: '吸収', desc: 'アピールしつつ、自分のハートを回復。' },
  snipe: { name: '一点突破', badge: '貫通', desc: '相手の🛡️ガードを無視してアピールできる。' },
});
