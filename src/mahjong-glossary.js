import { YAKU_CATALOG } from './mahjong-engine.js';

function escapeGlossaryHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const GLOSSARY_CATEGORIES = [
  { id: 'all', label: 'すべて' },
  { id: 'wait', label: '待ちの形' },
  { id: 'tiles', label: '牌の種類' },
  { id: 'melds', label: '鳴き・面子' },
  { id: 'scoring', label: '翻・符・点数' },
  { id: 'yaku', label: `役一覧（${YAKU_CATALOG.length}役）` },
];

export const YAKU_READING_DESC = {
  // 1翻
  riichi: {
    yomi: 'リーチ',
    shortYomi: 'リーチ',
    desc: '門前で聴牌（テンパイ）したときに1,000点棒を出して宣言する役。裏ドラも有効になります。',
  },
  ippatsu: {
    yomi: 'イッパツ',
    shortYomi: 'イッパツ',
    desc: '立直宣言から1巡以内に、誰の鳴きもなく和了（アガリ）すると加算されます。',
  },
  menzen_tsumo: {
    yomi: 'メンゼンチンツモホウ / メンゼンツモ',
    shortYomi: 'メンゼンツモ',
    desc: '鳴かずに門前のまま、自分で引いてきた牌で和了する役。',
  },
  pinfu: {
    yomi: 'ピンフ',
    shortYomi: 'ピンフ',
    desc: '門前で4組すべてが順子、雀頭が役牌以外、待ちが両面待ち（リャンメン）のとき成立。ツモ20符・ロン30符固定。',
  },
  tanyao: {
    yomi: 'タンヤオ',
    shortYomi: 'タンヤオ',
    desc: '1・9・字牌（么九牌）を使わず、2〜8の数牌（中張牌）だけで作る役。鳴きありは喰いタンと呼びます。',
  },
  iipeikou: {
    yomi: 'イーペーコー',
    shortYomi: 'イーペーコー',
    desc: '門前で、同じ種類・同じ数字の順子が2組ある役（例：萬子の2・3・4が2組）。',
  },
  yakuhai_round: {
    yomi: 'バカゼ / チャンフォンパイ',
    shortYomi: 'バカゼ',
    desc: '現在の場風（東場なら東、南場なら南）を3枚（または4枚）集めた役牌。',
  },
  yakuhai_seat: {
    yomi: 'ジカゼ / メンフォンパイ',
    shortYomi: 'ジカゼ',
    desc: '自分の自風（親なら東、子は南・西・北）を3枚（または4枚）集めた役牌。',
  },
  yakuhai_haku: {
    yomi: 'ヤクハイ・ハク',
    shortYomi: 'ハク',
    desc: '三元牌の白（ハク）を3枚（または4枚）集めた役牌。鳴いても成立します。',
  },
  yakuhai_hatsu: {
    yomi: 'ヤクハイ・ハツ',
    shortYomi: 'ハツ',
    desc: '三元牌の發（ハツ）を3枚（または4枚）集めた役牌。鳴いても成立します。',
  },
  yakuhai_chun: {
    yomi: 'ヤクハイ・チュン',
    shortYomi: 'チュン',
    desc: '三元牌の中（チュン）を3枚（または4枚）集めた役牌。鳴いても成立します。',
  },
  rinshan: {
    yomi: 'リンシャンカイホウ',
    shortYomi: 'リンシャン',
    desc: 'カン（槓）をした直後に引く補充牌（嶺上牌）でツモ和了する役。',
  },
  chankan: {
    yomi: 'チャンカン',
    shortYomi: 'チャンカン',
    desc: '他家がポンに1枚足して加槓（明槓）したその牌でロン和了する役。',
  },
  haitei: {
    yomi: 'ハイテイ / ホウテイ',
    shortYomi: 'ハイテイ等',
    desc: '山の最後の1枚でツモなら海底摸月（ハイテイ）、最後の捨て牌でロンなら河底撈魚（ホウテイ）。',
  },

  // 2翻
  doubleRiichi: {
    yomi: 'ダブルリーチ / ダブリー',
    shortYomi: 'ダブリー',
    desc: '配牌後、最初の1打目で鳴きが入っていない状態で立直を宣言する2翻役。',
  },
  chiitoitsu: {
    yomi: 'チートイツ',
    shortYomi: 'チートイツ',
    desc: '異なる7種類の対子（2枚組）を揃える門前限定の役。25符固定。',
  },
  toitoi: {
    yomi: 'トイトイ / トイトイホー',
    shortYomi: 'トイトイ',
    desc: '4つの面子すべてを刻子（3枚組）または槓子（4枚組）で揃える役。',
  },
  sanankou: {
    yomi: 'サンアンコウ',
    shortYomi: 'サンアンコウ',
    desc: '鳴かずに自力で揃えた暗刻（または暗槓）が3組ある役。',
  },
  sanshoku_doujun: {
    yomi: 'サンショクドウジュン / サンショク',
    shortYomi: 'サンショク',
    desc: '萬子・筒子・索子の3種類すべてで同じ数字の順子を作る役（門前2翻・副露1翻）。',
  },
  ittsuu: {
    yomi: 'イッキツウカン / イッツー',
    shortYomi: 'イッツー',
    desc: '同じ種類の数牌で「1・2・3」「4・5・6」「7・8・9」の順子を揃える役（門前2翻・副露1翻）。',
  },
  chanta: {
    yomi: 'チャンタ / ホンチャンタイヤオチュウ',
    shortYomi: 'チャンタ',
    desc: 'すべての面子と雀頭に么九牌（1・9・字牌）を含み、順子と字牌がある形（門前2翻・副露1翻）。',
  },
  sanshoku_doukou: {
    yomi: 'サンショクドウコウ',
    shortYomi: 'ドウコウ',
    desc: '萬子・筒子・索子の3種類すべてで同じ数字の刻子（または槓子）を揃える役。',
  },
  sankantsu: {
    yomi: 'サンカンツ',
    shortYomi: 'サンカンツ',
    desc: '明槓・暗槓あわせて槓子（カン）を3組作って和了する役。',
  },
  shousangen: {
    yomi: 'ショウサンゲン',
    shortYomi: 'ショウサンゲン',
    desc: '三元牌（白・發・中）のうち2種が刻子・槓子、残り1種が雀頭の役。役牌2翻も必ず複合します。',
  },
  honroutou: {
    yomi: 'ホンロウトウ',
    shortYomi: 'ホンロウトウ',
    desc: '手牌すべてが么九牌（1・9・字牌）のみで構成された役。必ず対々和か七対子と複合します。',
  },

  // 3翻・6翻
  honitsu: {
    yomi: 'ホンイツ',
    shortYomi: 'ホンイツ',
    desc: '数牌のうち1種類（萬・筒・索のいずれか）と字牌だけで作る役（門前3翻・副露2翻）。',
  },
  junchan: {
    yomi: 'ジュンチャン / ジュンチャンタイヤオチュウ',
    shortYomi: 'ジュンチャン',
    desc: '字牌を使わず、すべての面子と雀頭に1または9（老頭牌）を含む順子ありの形（門前3翻・副露2翻）。',
  },
  ryanpeikou: {
    yomi: 'リャンペーコー',
    shortYomi: 'リャンペーコー',
    desc: '門前で一盃口が2組（同じ順子2組×2）ある役。七対子より高いため高点法で優先されます。',
  },
  chinitsu: {
    yomi: 'チンイツ',
    shortYomi: 'チンイツ',
    desc: '字牌を使わず、数牌1種類（萬・筒・索のいずれか）だけで作る大役（門前6翻・副露5翻）。',
  },

  // 役満
  kokushi: {
    yomi: 'コクシムソウ',
    shortYomi: 'コクシ',
    desc: '1・9・字牌の全13種を1枚ずつ揃え、そのうち1種だけ2枚にした特殊和了形（門前限定）。',
  },
  kokushi13: {
    yomi: 'コクシムソウジュウサンメンマチ',
    shortYomi: 'コクシ13面',
    desc: '13種が1枚ずつ揃い、どの么九牌でも和了できる13面待ちで和了した形（ダブル役満対象）。',
  },
  suuankou: {
    yomi: 'スーアンコウ',
    shortYomi: 'スーアンコウ',
    desc: '鳴かずに4組すべての面子を暗刻（または暗槓）で揃える役満。ツモ和了が基本です。',
  },
  suuankou_tanki: {
    yomi: 'スーアンコウタンキ',
    shortYomi: 'スーアン単騎',
    desc: '4組の暗刻が先に完成し、雀頭を単騎待ち（タンキ）で和了した形（ダブル役満対象）。',
  },
  daisangen: {
    yomi: 'ダイサンゲン',
    shortYomi: 'ダイサンゲン',
    desc: '三元牌（白・發・中）の3種類すべてを刻子または槓子で揃える役満。鳴いても成立します。',
  },
  tsuuiisou: {
    yomi: 'ツーイーソー',
    shortYomi: 'ツーイーソー',
    desc: '手牌すべてが字牌（東・南・西・北・白・發・中）だけで構成される役満。',
  },
  ryuuiisou: {
    yomi: 'リューイーソー',
    shortYomi: 'リューイーソー',
    desc: '緑色の牌（2・3・4・6・8索と發）だけで構成される役満。',
  },
  chinroutou: {
    yomi: 'チンロウトウ',
    shortYomi: 'チンロウトウ',
    desc: '字牌を使わず、1と9の老頭牌だけで構成される役満。',
  },
  shousuushii: {
    yomi: 'ショウスーシー',
    shortYomi: 'ショウスーシー',
    desc: '風牌（東・南・西・北）のうち3種が刻子・槓子、残り1種が雀頭の役満。',
  },
  daisuushii: {
    yomi: 'ダイスーシー',
    shortYomi: 'ダイスーシー',
    desc: '風牌（東・南・西・北）の4種すべてを刻子・槓子で揃える役満（ダブル役満対象）。',
  },
  suukantsu: {
    yomi: 'スーカンツ',
    shortYomi: 'スーカンツ',
    desc: '1人でカン（明槓・暗槓）を4組作って和了する役満。',
  },
  chuuren: {
    yomi: 'チュウレンポウトウ',
    shortYomi: 'チュウレン',
    desc: '門前で1種類の数牌が「1112345678999＋同種1枚」になる役満。',
  },
  chuuren_pure: {
    yomi: 'ジュンセイチュウレンポウトウ',
    shortYomi: '純正九蓮',
    desc: '九蓮宝燈のうち、1〜9のどの牌でも和了できる9面待ちの形で和了（ダブル役満対象）。',
  },
  tenhou: {
    yomi: 'テンホウ',
    shortYomi: 'テンホウ',
    desc: '親が配牌の14枚で最初から和了している極めて珍しい役満。',
  },
  chiihou: {
    yomi: 'チーホウ',
    shortYomi: 'チーホウ',
    desc: '子が最初のツモ（鳴きなし1巡目）で和了する役満。',
  },
};

export const MAHJONG_GLOSSARY = [
  // 待ちの形
  {
    id: 'wait_ryanmen',
    category: 'wait',
    term: '両面待ち',
    reading: 'リャンメンまち',
    summary: '連続する2枚の牌の両側で待つ一番広い待ち形。符は +0符で、平和（ピンフ）の条件にもなります。',
    example: '例：2・3萬を持って 1萬 または 4萬 を待つ形（8・9や1・2の端は除く）。',
    keywords: 'りゃんめん ryanmen 待ち 0符 平和',
  },
  {
    id: 'wait_shanpon',
    category: 'wait',
    term: '双碰待ち',
    reading: 'シャンポンまち（別名：シャボ待ち）',
    summary: '同じ牌2枚の組（対子）が2組あり、どちらか1枚が来れば3枚組（刻子）になって和了する待ち形。符は +0符。',
    example: '例：5筒×2 と 中×2 を持っていて、5筒か中が来れば和了。',
    keywords: 'しゃんぽん しゃぼ 双礎 双碰 shanpon shabo 待ち 0符 対子',
  },
  {
    id: 'wait_kanchan',
    category: 'wait',
    term: '嵌張待ち',
    reading: 'カンチャンまち',
    summary: '1つ飛びの2枚のあいだ（真ん中の牌）を待つ形。和了すると +2符つきます。',
    example: '例：4・6索を持って 5索 を待つ形。',
    keywords: 'かんちゃん kanchan 待ち 2符 間待ち',
  },
  {
    id: 'wait_penchan',
    category: 'wait',
    term: '辺張待ち',
    reading: 'ペンチャンまち',
    summary: '端の2枚（1・2 または 8・9）で片側しか待てない形。和了すると +2符つきます。',
    example: '例：1・2萬で 3萬 待ち、または 8・9筒で 7筒 待ち。',
    keywords: 'ぺんちゃん penchan 待ち 2符 端待ち',
  },
  {
    id: 'wait_tanki',
    category: 'wait',
    term: '単騎待ち',
    reading: 'タンキまち',
    summary: '4つの面子がすでに完成しており、雀頭（アタマ）のペアを作るための1枚を待つ形。和了すると +2符つきます。',
    example: '例：白が1枚だけ残っていて、もう1枚の白を待つ形。',
    keywords: 'たんき tanki 待ち 2符 頭待ち 雀頭',
  },
  {
    id: 'wait_kokushi13',
    category: 'wait',
    term: '十三面待ち',
    reading: 'ジュウサンメンまち',
    summary: '国士無双で1・9・字牌の全13種が1枚ずつ揃い、どれを引いても和了できる待ち形。ダブル役満ルール対象。',
    example: '例：1・9萬、1・9筒、1・9索、東・南・西・北・白・發・中が各1枚。',
    keywords: 'じゅうさんめん kokushi13 国士無双',
  },

  // 牌の種類
  {
    id: 'tile_chunchan',
    category: 'tiles',
    term: '中張牌',
    reading: 'チュンチャンパイ（中張＝チュンチャン）',
    summary: '数牌の 2〜8 の牌のこと。端（1・9）や字牌より刻子や槓子の符が半分になります。断幺九（タンヤオ）は中張牌だけで作る役です。',
    example: '例：2〜8萬、2〜8筒、2〜8索。',
    keywords: 'ちゅんちゃん タンヤオ 2 8 数牌 符',
  },
  {
    id: 'tile_yaochuu',
    category: 'tiles',
    term: '么九牌（幺九牌）',
    reading: 'ヤオチュウハイ（么九＝ヤオチュウ）',
    summary: '数牌の 1・9 と字牌（東南西北白發中）をあわせた総称。刻子・槓子の符が中張牌の2倍になります。「么」と「幺」は同じ意味です。',
    example: '例：1萬・9萬・1筒・9筒・1索・9索・東・南・西・北・白・發・中。',
    keywords: 'やおちゅう 幺九 么九 1 9 字牌 老頭牌 符',
  },
  {
    id: 'tile_suupai',
    category: 'tiles',
    term: '数牌',
    reading: 'シューパイ',
    summary: '数字（1〜9）が書かれた萬子・筒子・索子の3種類の牌のこと。字牌と対比して使われます。',
    example: '例：1〜9萬、1〜9筒、1〜9索（各4枚で計108枚）。',
    keywords: 'しゅーぱい すうぱい 数字 牌',
  },
  {
    id: 'tile_manzu',
    category: 'tiles',
    term: '萬子',
    reading: 'マンズ（MPSZ記法：m）',
    summary: '漢数字と「萬」が描かれた数牌。MPSZ記法では数字の後ろに「m」を付けて表します。',
    example: '例：123m（一萬・二萬・三萬）、0m（赤五萬）。',
    keywords: 'まんず わんず m 万子',
  },
  {
    id: 'tile_pinzu',
    category: 'tiles',
    term: '筒子',
    reading: 'ピンズ（MPSZ記法：p）',
    summary: '丸い模様が描かれた数牌。MPSZ記法では数字の後ろに「p」を付けて表します。',
    example: '例：456p（四筒・五筒・六筒）、0p（赤五筒）。',
    keywords: 'ぴんず p 筒子',
  },
  {
    id: 'tile_souzu',
    category: 'tiles',
    term: '索子',
    reading: 'ソーズ（MPSZ記法：s）',
    summary: '竹の模様（一索は鳥）が描かれた数牌。MPSZ記法では数字の後ろに「s」を付けて表します。',
    example: '例：789s（七索・八索・九索）、0s（赤五索）。',
    keywords: 'そーず s 索子',
  },
  {
    id: 'tile_jihai',
    category: 'tiles',
    term: '字牌',
    reading: 'ジハイ（MPSZ記法：z）',
    summary: '風牌（東・南・西・北）と三元牌（白・發・中）の合計7種の牌。順子（階段）にはできません。',
    example: '例：1z=東、2z=南、3z=西、4z=北、5z=白、6z=發、7z=中。',
    keywords: 'じはい z 風牌 三元牌',
  },
  {
    id: 'tile_routou',
    category: 'tiles',
    term: '老頭牌',
    reading: 'ロウトウハイ',
    summary: '字牌を除いた数牌の 1 と 9 のみのこと。すべて老頭牌だけで和了すると清老頭（役満）になります。',
    example: '例：1萬・9萬・1筒・9筒・1索・9索。',
    keywords: 'ろうとうはい 1 9 端牌',
  },
  {
    id: 'tile_sangen',
    category: 'tiles',
    term: '三元牌',
    reading: 'サンゲンパイ',
    summary: '白（ハク）・發（ハツ）・中（チュン）の3種。誰にとっても3枚揃えると役牌1翻、雀頭だと +2符になります。',
    example: '例：白×3（ポンでもOK）で1翻。',
    keywords: 'さんげんぱい 白 發 中 ハク ハツ チュン',
  },
  {
    id: 'tile_round_wind',
    category: 'tiles',
    term: '場風牌',
    reading: 'バカゼハイ（ばかぜ）',
    summary: '今の局の「場」を表す風牌（東場なら東、南場なら南）。全員にとって役牌1翻、雀頭なら +2符。',
    example: '例：東場では「東」が場風牌。',
    keywords: 'ばかぜ 東場 南場 風牌',
  },
  {
    id: 'tile_seat_wind',
    category: 'tiles',
    term: '自風牌',
    reading: 'ジカゼハイ（じかぜ）',
    summary: '自分の席の風牌（親は必ず東、子は南・西・北）。自分だけ役牌1翻、雀頭なら +2符。',
    example: '例：南家の子なら「南」が自風牌。',
    keywords: 'じかぜ 親 子 東家 南家',
  },
  {
    id: 'tile_double_wind',
    category: 'tiles',
    term: '連風牌',
    reading: 'レンプウハイ（ダブ東・ダブ南など）',
    summary: '場風と自風が同じ風牌（例：東場の親の「東」）。3枚揃えると2翻、雀頭は標準ルールで +4符（設定で2符に変更可）。',
    example: '例：東場・親（東家）で東をポンすると2翻。',
    keywords: 'れんぷうはい ダブ東 ダブ南 雀頭 4符',
  },
  {
    id: 'tile_otakaze',
    category: 'tiles',
    term: 'オタ風（客風牌）',
    reading: 'オタかぜ / キャクフウハイ',
    summary: '場風でも自風でもない風牌のこと。3枚揃えても役にならず、雀頭にしても符は +0符です。',
    example: '例：東場・南家にとっての「西」「北」。',
    keywords: 'おたかぜ 客風 役にならない風',
  },
  {
    id: 'tile_dora',
    category: 'tiles',
    term: 'ドラ・ドラ表示牌',
    reading: 'ドラ / ドラひょうじはい',
    summary: '持っているだけで1枚につき1翻増えるボーナス牌（ただしドラだけでは役なしのため和了不可）。表示牌の「次の牌」が実際のドラです。',
    example: '例：表示牌が 2萬 ならドラは 3萬、9萬 なら 1萬、東 なら 南、中 なら 白。',
    keywords: 'どら 表示牌 ボーナス 翻',
  },
  {
    id: 'tile_ura',
    category: 'tiles',
    term: '裏ドラ',
    reading: 'うらドラ',
    summary: '表ドラ表示牌の下にある牌を、立直（またはダブル立直）して和了したときだけめくって加算するドラ。',
    example: '例：立直していない（ダマテンや鳴き）場合は枚数を入力しても加算されません。',
    keywords: 'うらどら 立直 リーチ',
  },
  {
    id: 'tile_aka',
    category: 'tiles',
    term: '赤ドラ',
    reading: 'あかドラ',
    summary: '通常の5萬・5筒・5索の一部が赤色に塗られた特別な牌。常に1枚につきドラ1翻として扱われます。',
    example: '例：MPSZ記法では 0m・0p・0s と表記します。',
    keywords: 'あかどら 赤5 0m 0p 0s',
  },

  // 鳴き・面子
  {
    id: 'meld_menzen',
    category: 'melds',
    term: '門前',
    reading: 'メンゼン',
    summary: 'チー・ポン・明槓をしていない（鳴いていない）状態。暗槓（アンカン）は門前のまま扱われます。立直・平和などは門前限定です。',
    example: '例：1度でもチーやポンをすると門前ではなくなります。',
    keywords: 'めんぜん 鳴きなし 門前限定',
  },
  {
    id: 'meld_furo',
    category: 'melds',
    term: '副露（鳴き）',
    reading: 'フーロ（なき）',
    summary: '他家の捨て牌をもらって面子を公開すること（チー・ポン・明槓）。副露ありだと一部の役が1翻下がります（喰い下がり）。',
    example: '例：混一色は門前3翻ですが、副露すると2翻になります。',
    keywords: 'ふーろ 鳴き なき 喰い下がり',
  },
  {
    id: 'meld_mentsu',
    category: 'melds',
    term: '面子',
    reading: 'メンツ',
    summary: '和了形を作る3枚組（カンなら4枚組）のこと。通常は「4面子＋1雀頭（2枚）」の14枚で和了します。',
    example: '例：順子（1・2・3）・刻子（5・5・5）・槓子（白×4）はいずれも面子です。',
    keywords: 'めんつ 組 4面子',
  },
  {
    id: 'meld_shuntsu',
    category: 'melds',
    term: '順子',
    reading: 'シュンツ',
    summary: '同じ種類の数牌が3枚連続した組み合わせ（階段）。符はつねに +0符です。',
    example: '例：2・3・4萬、6・7・8索。',
    keywords: 'しゅんつ 連続 階段 0符',
  },
  {
    id: 'meld_koutsu',
    category: 'melds',
    term: '刻子',
    reading: 'コーツ',
    summary: '同じ牌が3枚揃った組み合わせ。明刻（鳴いたもの）か暗刻（自力）、中張か么九かで符が変わります。',
    example: '例：4・4・4筒、中・中・中。',
    keywords: 'こーつ 3枚 明刻 暗刻',
  },
  {
    id: 'meld_minkou',
    category: 'melds',
    term: '明刻',
    reading: 'ミンコウ',
    summary: 'ポンして作った3枚組、またはロン和了の牌で完成した3枚組のこと。中張は +2符、么九は +4符。',
    example: '例：ロンで双碰待ちを和了した場合、その刻子は明刻扱い（+2 or +4符）になります。',
    keywords: 'みんこう ポン ロン完成 刻子 符',
  },
  {
    id: 'meld_ankou',
    category: 'melds',
    term: '暗刻',
    reading: 'アンコウ',
    summary: '鳴かずに自分の手牌の中だけで揃えた3枚組（ツモ和了で完成したものを含む）。中張は +4符、么九は +8符。',
    example: '例：手の中で自力に 9萬 を3枚揃えると暗刻（么九 +8符）。',
    keywords: 'あんこう 3枚 自力 刻子 符',
  },
  {
    id: 'meld_kantsu',
    category: 'melds',
    term: '槓子',
    reading: 'カンツ',
    summary: '同じ牌を4枚揃えてカン（槓）した組。通常の面子1つ分に数えられ、新しいドラ表示牌がめくられます。',
    example: '例：明槓（ミンカン）と暗槓（アンカン）があります。',
    keywords: 'かんつ カン 4枚 明槓 暗槓',
  },
  {
    id: 'meld_minkan',
    category: 'melds',
    term: '明槓',
    reading: 'ミンカン',
    summary: '他家の捨て牌で4枚にする（大明槓）か、ポンした組に自分で4枚目を足す（加槓）カン。門前が崩れ、中張 +8符・么九 +16符。',
    example: '例：他家が捨てた 2索 を3枚持ちでカンする形。',
    keywords: 'みんかん 大明槓 加槓 槓子 符',
  },
  {
    id: 'meld_ankan',
    category: 'melds',
    term: '暗槓',
    reading: 'アンカン',
    summary: '手牌の中だけで同じ牌を4枚揃えて宣言するカン。門前は維持され、中張 +16符・么九 +32符と高くなります。',
    example: '例：自力で 發 を4枚揃えて暗槓すると +32符（ほぼそれだけで符が跳ね上がります）。',
    keywords: 'あんかん カン 門前維持 槓子 符',
  },
  {
    id: 'meld_chi',
    category: 'melds',
    term: 'チー',
    reading: 'チー',
    summary: '左隣（上家）が捨てた牌をもらって順子（連続3枚）を作る鳴き。字牌ではできません。',
    example: '例：2・3萬を持っているときに上家が 4萬 を捨てたらチー可能。',
    keywords: 'ちー 順子 鳴き',
  },
  {
    id: 'meld_pon',
    category: 'melds',
    term: 'ポン',
    reading: 'ポン',
    summary: '誰の捨て牌でも、手牌に同じ牌が2枚あればもらって刻子（3枚組）にできる鳴き。',
    example: '例：白を2枚持っているときに他家の白をポンすると役牌1翻確定。',
    keywords: 'ぽん 刻子 鳴き',
  },
  {
    id: 'meld_pair',
    category: 'melds',
    term: '雀頭（アタマ）',
    reading: 'ジャントウ（あたまと呼ばれます）',
    summary: '4面子＋1雀頭で和了するときの「同じ牌2枚組」。役牌（白・發・中・場風・自風）なら +2符、連風牌なら +4符（設定により+2符）。',
    example: '例：1・2・3m 4・5・6p 7・8・9s 白・白・白 ＋ [5s・5s]（これが雀頭）。',
    keywords: 'じゃんとう あたま 頭 対子 2枚 符',
  },
  {
    id: 'meld_toitsu',
    category: 'melds',
    term: '対子',
    reading: 'トイツ',
    summary: 'まったく同じ牌が2枚揃った組のこと。雀頭も対子の一種で、7組集めると七対子（チートイツ）になります。',
    example: '例：8筒・8筒。',
    keywords: 'といつ ペア 2枚 七対子',
  },
  {
    id: 'meld_riipai',
    category: 'melds',
    term: '理牌',
    reading: 'リーパイ',
    summary: 'バラバラに並んだ手牌を、種類（萬・筒・索・字）や数字の順に並べ替えること。',
    example: '例：アプリの手牌トレイにある「理牌」ボタンで自動整列できます。',
    keywords: 'りーぱい 整列 並べ替え',
  },
  {
    id: 'meld_tenpai',
    category: 'melds',
    term: '聴牌',
    reading: 'テンパイ',
    summary: 'あと1枚必要な牌（待ち牌）が来れば和了になる13枚の状態。この状態で門前なら立直できます。',
    example: '例：アプリで13枚入力すると待ち牌を自動表示します。',
    keywords: 'てんぱい 待ち リーチ',
  },
  {
    id: 'meld_hora',
    category: 'melds',
    term: '和了',
    reading: 'ホーラ / アガリ',
    summary: '役を満たしたうえで完成形（14枚）にして勝つこと。自分のツモで和了を「ツモ」、他家の捨て牌で和了を「ロン」といいます。',
    example: '例：和了方法＝ロン または ツモ。',
    keywords: 'ほーら あがり ロン ツモ',
  },

  // 翻・符・点数
  {
    id: 'score_han',
    category: 'scoring',
    term: '翻',
    reading: 'ハン（りゃん・ふぁんとも）',
    summary: '成立した役やドラの価値を表す単位。1翻増えるごとに基本点が約2倍になります（5翻以上は満貫などの固定点）。',
    example: '例：立直（1翻）＋平和（1翻）＋ドラ（1翻）＝計3翻。',
    keywords: 'はん 翻数 役 ドラ',
  },
  {
    id: 'score_fu',
    category: 'scoring',
    term: '符',
    reading: 'フ',
    summary: '手牌の形（面子の種類・雀頭・待ち形・ロン/ツモ）で決まる基礎点数。合計して10の位に切り上げます（25符七対子のみ例外）。',
    example: '例：26符 → 切り上げて 30符、34符 → 切り上げて 40符。',
    keywords: 'ふ 符計算 切り上げ 符数',
  },
  {
    id: 'score_futei',
    category: 'scoring',
    term: '副底',
    reading: 'フーテイ',
    summary: '誰の和了にも最初から付く「基本符」のこと。通常は +20符 から計算を始めます（七対子25符固定・役満は計算なし）。',
    example: '例：副底20符 ＋ 門前ロン10符 ＝ 合計30符。',
    keywords: 'ふーてい 基本符 20符',
  },
  {
    id: 'score_menzenkafu',
    category: 'scoring',
    term: '門前加符',
    reading: 'メンゼンかふ',
    summary: '鳴かずに（門前で）ロン和了したときだけ付くボーナス符（+10符）。ツモ和了の場合は代わりにツモ符 +2符 が付きます。',
    example: '例：副底20符＋門前加符10符＝30符。',
    keywords: 'めんぜんかふ 門前ロン 10符',
  },
  {
    id: 'score_kuipinfu',
    category: 'scoring',
    term: '喰い平和形特例',
    reading: 'くいピンフがたとくれい',
    summary: '鳴いた手で他の符が一切付かない（副底20符のみの）ロン和了は、特別に +10符 して 30符 として計算するルール。',
    example: '例：喰いタンで両面待ち・順子のみをロンした場合も30符になります。',
    keywords: 'くいぴんふ 20符 30符 ロン 特例',
  },
  {
    id: 'score_kuisagari',
    category: 'scoring',
    term: '喰い下がり',
    reading: 'くいさがり',
    summary: 'チー・ポン・明槓で鳴くと、本来の翻数より1翻減るルールのこと。混一色・清一色・三色同順・一気通貫・チャンタ・純チャンが該当します。',
    example: '例：混一色（門前3翻 → 副露2翻）、一気通貫（門前2翻 → 副露1翻）。',
    keywords: 'くいさがり 副露 鳴き 1翻下がる',
  },
  {
    id: 'score_kuitan',
    category: 'scoring',
    term: '喰いタン',
    reading: 'くいタン',
    summary: '鳴いた状態で断幺九（タンヤオ）を認めるルールのこと。設定ダイアログで「あり／なし」を切り替えられます。',
    example: '例：2〜8萬をチーして1翻の断幺九を和了する。',
    keywords: 'くいたん 断幺九 タンヤオ ルール',
  },
  {
    id: 'score_kiriage',
    category: 'scoring',
    term: '切り上げ満貫',
    reading: 'きりあげまんがん',
    summary: '本来は満貫のすぐ手前になる「30符4翻（子7,700/親11,600）」と「60符3翻」を満貫（子8,000/親12,000）扱いにするルール。設定で切替可。',
    example: '例：切り上げONなら 30符4翻＝8,000点（親12,000点）。',
    keywords: 'きりあげ 満貫 30符4翻 60符3翻',
  },
  {
    id: 'score_kouten',
    category: 'scoring',
    term: '高点法',
    reading: 'こうてんほう',
    summary: '同じ手牌が複数の面子分解や役として解釈できるとき、プレイヤーにとって最も点数が高くなる解釈を採用するルール。',
    example: '例：二盃口（3翻）と七対子（2翻）の両方にとれる場合は二盃口を採用。',
    keywords: 'こうてんほう 最大 点数 解釈',
  },
  {
    id: 'score_tiers',
    category: 'scoring',
    term: '満貫〜数え役満',
    reading: 'まんがん〜かぞえやくまん',
    summary: '5翻以上は符に関係なく固定点（子ロン／親ロン）：満貫(5翻) 8,000/12,000、跳満(6-7翻) 12,000/18,000、倍満(8-10翻) 16,000/24,000、三倍満(11-12翻) 24,000/36,000、数え役満(13翻〜) 32,000/48,000。',
    example: '例：4翻でも40符以上（3翻なら70符以上）は満貫になります。',
    keywords: 'まんがん はねまん ばいまん さんばいまん かぞえやくまん',
  },
  {
    id: 'score_honba',
    category: 'scoring',
    term: '本場',
    reading: 'ホンバ（積み棒）',
    summary: '親が連荘したり流局した回数。和了すると 1本場につき +300点（ツモ時は各自 +100点）が上乗せされます。',
    example: '例：2本場でロン和了すると +600点。',
    keywords: 'ほんば 積み棒 300点',
  },
  {
    id: 'score_riichi_sticks',
    category: 'scoring',
    term: '供託リーチ棒',
    reading: 'キョウタクリーチぼう',
    summary: '場に出されたまま残っている1,000点棒の本数。和了した人が 1本あたり +1,000点 を総取りします。',
    example: '例：リーチ棒が2本供託されていれば +2,000点。',
    keywords: 'きょうたく リーチ棒 1000点',
  },
];

export function getYakuMeta(yakuId, { isTsumo = false, roundWind = 27, seatWind = 28 } = {}) {
  if (yakuId === 'haitei') {
    return isTsumo
      ? {
          yomi: 'ハイテイモユエ（ハイテイ）',
          shortYomi: 'ハイテイ',
          desc: '山の最後の1枚（海底牌）を自分でツモって和了すると成立する1翻役。',
        }
      : {
          yomi: 'ホウテイラオユイ（ホウテイ）',
          shortYomi: 'ホウテイ',
          desc: '局の最後の捨て牌（河底牌）でロン和了すると成立する1翻役。',
        };
  }
  const base = YAKU_READING_DESC[yakuId];
  if (!base) return { yomi: '', shortYomi: '', desc: '' };
  if (yakuId === 'yakuhai_round') {
    const w = { 27: '東', 28: '南', 29: '西', 30: '北' }[roundWind] || '東';
    return {
      ...base,
      desc: `場風（${w}場）の「${w}」を3枚または4枚揃えた役牌。鳴いても1翻。`,
    };
  }
  if (yakuId === 'yakuhai_seat') {
    const w = { 27: '東', 28: '南', 29: '西', 30: '北' }[seatWind] || '南';
    return {
      ...base,
      desc: `自風（${w}家）の「${w}」を3枚または4枚揃えた役牌。鳴いても1翻。`,
    };
  }
  return base;
}

const YAKU_META_BY_NAME_CACHE = new Map();
for (const yaku of YAKU_CATALOG) {
  const m = YAKU_READING_DESC[yaku.id];
  if (m) {
    YAKU_META_BY_NAME_CACHE.set(yaku.name, { yomi: m.yomi, desc: m.desc });
  }
}

export function getYakuMetaByName(displayName) {
  const name = String(displayName || '').trim();
  if (!name) return { yomi: '', desc: '' };
  if (name === 'ドラ') {
    return { yomi: 'ドラ', desc: '表ドラ表示牌の次の牌。持っている枚数だけ翻が増えます（役なし和了は不可）。' };
  }
  if (name === '裏ドラ') {
    return { yomi: 'うらドラ', desc: '立直時のみ有効。裏ドラ表示牌の次の牌を枚数ぶん加算します。' };
  }
  if (name === '赤ドラ') {
    return { yomi: 'あかドラ', desc: '赤5萬・赤5筒・赤5索。常に1枚につき1翻として加算されます。' };
  }
  if (name === '海底摸月') {
    return { yomi: 'ハイテイモユエ（ハイテイ）', desc: '山の最後の1枚でツモ和了する1翻役。' };
  }
  if (name === '河底撈魚') {
    return { yomi: 'ホウテイラオユイ（ホウテイ）', desc: '局の最後の捨て牌でロン和了する1翻役。' };
  }
  if (name.startsWith('場風・')) {
    const w = name.slice(3);
    return { yomi: 'バカゼ', desc: `場風の「${w}」を3枚（または4枚）揃えた役牌。` };
  }
  if (name.startsWith('自風・')) {
    const w = name.slice(3);
    return { yomi: 'ジカゼ', desc: `自風の「${w}」を3枚（または4枚）揃えた役牌。` };
  }
  return YAKU_META_BY_NAME_CACHE.get(name) || { yomi: '', desc: '' };
}

export function getAllGlossaryEntries() {
  const yakuEntries = YAKU_CATALOG.map((y) => {
    const meta = YAKU_READING_DESC[y.id] || { yomi: '', desc: '' };
    let hanNote = '';
    if (y.yakuman) {
      hanNote = y.doubleEligible ? '役満（ルールによりダブル役満）' : '役満';
    } else if (y.menzenOnly) {
      hanNote = `門前限定 ${y.closedHan}翻`;
    } else if (y.closedHan !== y.openHan) {
      hanNote = `門前 ${y.closedHan}翻 / 副露 ${y.openHan}翻`;
    } else {
      hanNote = `${y.closedHan}翻（鳴き可）`;
    }
    return {
      id: `yaku_${y.id}`,
      category: 'yaku',
      term: y.name,
      reading: meta.yomi,
      summary: meta.desc,
      example: hanNote,
      keywords: `${y.name} ${meta.yomi} ${meta.shortYomi || ''} ${hanNote}`,
    };
  });
  return [...MAHJONG_GLOSSARY, ...yakuEntries];
}

export function normalizeSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\u3041-\u3096]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60))
    .replace(/\s+/g, '');
}

const FU_RUBY_MAP = {
  嵌張待ち: 'カンチャンまち',
  辺張待ち: 'ペンチャンまち',
  単騎待ち: 'タンキまち',
  連風牌: 'レンプウハイ',
  門前加符: 'メンゼンかふ',
  喰い平和: 'くいピンフ',
  国士無双: 'コクシムソウ',
  七対子: 'チートイツ',
  副底: 'フーテイ',
  明刻: 'ミンコウ',
  暗刻: 'アンコウ',
  明槓: 'ミンカン',
  暗槓: 'アンカン',
  么九: 'ヤオチュウ',
  中張: 'チュンチャン',
  雀頭: 'ジャントウ',
  場風: 'バカゼ',
  自風: 'ジカゼ',
  平和: 'ピンフ',
  役満: 'ヤクマン',
};

const FU_RUBY_REGEX = new RegExp(
  Object.keys(FU_RUBY_MAP)
    .sort((a, b) => b.length - a.length)
    .join('|'),
  'g'
);

export function formatFuLabelWithReadings(label) {
  const escaped = escapeGlossaryHtml(label);
  return escaped.replace(
    FU_RUBY_REGEX,
    (term) => `<ruby>${term}<rt>${FU_RUBY_MAP[term]}</rt></ruby>`
  );
}

export function renderYakuRubyHtml(yaku, displayName, meta) {
  if (yaku.id === 'yakuhai_round' || yaku.id === 'yakuhai_seat') {
    const idx = displayName.indexOf('・');
    if (idx > 0) {
      const prefix = escapeGlossaryHtml(displayName.slice(0, idx));
      const rest = escapeGlossaryHtml(displayName.slice(idx));
      const rt = yaku.id === 'yakuhai_round' ? 'バカゼ' : 'ジカゼ';
      return `<ruby>${prefix}<rt>${rt}</rt></ruby>${rest}`;
    }
  }
  if (yaku.id === 'yakuhai_haku' || yaku.id === 'yakuhai_hatsu' || yaku.id === 'yakuhai_chun') {
    const parts = displayName.split('・');
    if (parts.length === 2) {
      return `<ruby>${escapeGlossaryHtml(parts[0])}<rt>ヤクハイ</rt></ruby>・<ruby>${escapeGlossaryHtml(parts[1])}<rt>${escapeGlossaryHtml(meta.shortYomi)}</rt></ruby>`;
    }
  }
  if (yaku.id === 'doubleRiichi') {
    return `ダブル<ruby>立直<rt>リーチ</rt></ruby>`;
  }
  if (yaku.id === 'riichi') {
    return `<ruby>立直<rt>リーチ</rt></ruby>`;
  }
  const rtText = meta?.shortYomi || '';
  if (!rtText) return escapeGlossaryHtml(displayName);
  return `<ruby>${escapeGlossaryHtml(displayName)}<rt>${escapeGlossaryHtml(rtText)}</rt></ruby>`;
}
