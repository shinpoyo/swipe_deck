// CPU の対戦相手（人気アプリライバル 5 人）
// 各ライバルは「リーダー（必殺アピール持ち）」＋「デートメンバー 3 人」で戦う

const A = (id, alt, pos = '50% 18%') => ({ img: `assets/cpus/${id}.webp`, pos, alt });

export const CPUS = [
  {
    id: 'mint',
    name: 'ミント',
    age: 22,
    title: '人気カフェ店員',
    area: '原宿・1km',
    tag: 'cafe',
    level: 'easy',
    stars: 1,
    desc: 'はじめての相手。ほっこり癒やし系の 3 人パーティ。',
    lines: {
      start: 'マッチありがとう！ 今日のデート、よろしくねっ',
      win: 'やったー！ わたしのチームの勝ちだねっ',
      lose: 'うぅ…みんな息ぴったりだったぁ…',
    },
    sp: {
      name: '抹茶ラテでひと息',
      desc: '味方全員のハートを 3 回復',
      op: 'healBoost',
      heal: 3,
      atk: 0,
    },
    party: [
      { id: 'chick', sup: false },
      { id: 'goblin', sup: false },
      { id: 'fairy', sup: false },
    ],
    reward: 'witch',
    art: A('mint', 'ミント', '50% 18%'),
    color: '#10b981',
  },
  {
    id: 'aqua',
    name: 'ナギサ',
    age: 25,
    title: 'マリンモデル',
    area: '湘南・10km',
    tag: 'active',
    level: 'normal',
    stars: 2,
    desc: '沼らせ＆全体アピールでじわじわ押してくるクールな 3 人組。',
    lines: {
      start: '波みたいに穏やかにいこう？ まずは挨拶からね',
      win: 'ふふ、ちょっとクールダウンが必要みたいね',
      lose: 'すごいチームワーク…ちょっと意識しちゃったかも',
    },
    sp: {
      name: '潮風のクールダウン',
      desc: '相手全員に 3 ダメージ ＆ 次の魅力 -1',
      op: 'aoeDebuff',
      dmg: 3,
      debuff: 1,
    },
    party: [
      { id: 'bat', sup: false },
      { id: 'apprentice', sup: false },
      { id: 'kraken', sup: false },
    ],
    reward: 'kraken',
    art: A('aqua', 'ナギサ', '50% 18%'),
    color: '#0ea5e9',
  },
  {
    id: 'garm',
    name: 'レオ',
    age: 28,
    title: 'パーソナルトレーナー',
    area: '恵比寿・2km',
    tag: 'active',
    level: 'normal',
    stars: 3,
    desc: '🏃アクティブ中心の脳筋＆ガードパーティ。勢いに乗る前に崩そう。',
    lines: {
      start: '直球アピールで勝負だ！ ついてこれるかな？',
      win: 'フットワークの差が出たな。また鍛えてこいよ',
      lose: '完敗だ…！ いいメンバー選んだな',
    },
    sp: {
      name: '全力トレーニング',
      desc: '相手全員に 2 ダメージ ＆ 味方全員の魅力 +1・休憩解除',
      op: 'aoeRefresh',
      dmg: 2,
      atk: 1,
    },
    party: [
      { id: 'swordsman', sup: false },
      { id: 'bear', sup: false },
      { id: 'lion', sup: false },
    ],
    reward: 'lion',
    art: A('garm', 'レオ', '50% 18%'),
    color: '#f97316',
  },
  {
    id: 'sieg',
    name: 'ケイジ',
    age: 31,
    title: '外資エグゼクティブ',
    area: '港区・2km',
    tag: 'elite',
    level: 'hard',
    stars: 4,
    desc: '💼ハイスペ＆鉄壁ガードで盤石の布陣。スキのない実力派パーティ。',
    lines: {
      start: '紳士的に勝負しよう。本気のエスコートを見せてやる',
      win: 'まだまだ経験値が足りないようだな',
      lose: '見事だ…！ 次は君たちの時代かもしれないな',
    },
    sp: {
      name: '極上エスコート',
      desc: '相手全員に 3 ダメージ ＆ 味方全員のハート +3',
      op: 'aoeHeal',
      dmg: 3,
      heal: 3,
    },
    party: [
      { id: 'swordmaster', sup: false },
      { id: 'knight', sup: false },
      { id: 'owl', sup: false },
    ],
    reward: 'phoenix',
    art: A('sieg', 'ケイジ', '50% 18%'),
    color: '#eab308',
  },
  {
    id: 'nox',
    name: 'ノクス',
    age: 29,
    title: 'カリスマDJ',
    area: '渋谷・1km',
    tag: 'night',
    level: 'hard',
    stars: 5,
    desc: '🍸ナイトの最強モテ軍団。全体アピール＆沼らせコンボが脅威。',
    lines: {
      start: 'いいね数 999+ の世界へようこそ。楽しませてくれよ？',
      win: '残念、今夜の主役は俺みたいだな',
      lose: 'まさか…俺がここまで心を動かされるとはな',
    },
    sp: {
      name: 'アンコールドロップ',
      desc: '相手全員に 4 ダメージ ＆ 次の魅力 -2',
      op: 'aoeDebuff',
      dmg: 4,
      debuff: 2,
    },
    party: [
      { id: 'bat', sup: false },
      { id: 'ghost', sup: false },
      { id: 'demonlord', sup: false },
    ],
    reward: 'demonlord',
    art: A('nox', 'ノクス', '50% 18%'),
    color: '#ec4899',
  },
];

export const CPU_MAP = Object.fromEntries(CPUS.map((c) => [c.id, c]));

/** ライバルの 3 人パーティを作る */
export function cpuParty(cpu) {
  return cpu.party.map((c, i) => ({ id: c.id, sup: !!c.sup, k: `cpu-${cpu.id}-${i}` }));
}

/** ライバルをバトルエンジン用のリーダー形式に変換 */
export function cpuLeader(cpu) {
  return {
    id: `cpu_${cpu.id}`,
    name: cpu.name,
    tag: cpu.tag,
    color: cpu.color,
    art: cpu.art,
    sp: cpu.sp,
  };
}
