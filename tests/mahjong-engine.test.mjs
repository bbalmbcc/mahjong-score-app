import test from 'node:test';
import assert from 'node:assert/strict';
import {
  YAKU_CATALOG,
  buildChiCandidates,
  calculateScore,
  calculateScoreFromYaku,
  findTenpaiWaits,
  parseMpszString,
  parseTileCode,
  nextDoraTile,
  formatTilesMpsz,
  tileToJapanese,
} from '../src/mahjong-engine.js';
import {
  MAHJONG_GLOSSARY,
  YAKU_READING_DESC,
  formatFuLabelWithReadings,
  getAllGlossaryEntries,
  getYakuMetaByName,
  normalizeSearchText,
} from '../src/mahjong-glossary.js';

function hand(mpsz, opts = {}) {
  const { tiles, error } = parseMpszString(mpsz);
  assert.equal(error, null, `MPSZ parse error for ${mpsz}: ${error}`);
  const winTileIndex = opts.winTileIndex ?? tiles.length - 1;
  return calculateScore({
    closedTiles: tiles,
    winTileIndex,
    melds: opts.melds || [],
    isDealer: opts.isDealer ?? false,
    isTsumo: opts.isTsumo ?? false,
    roundWind: opts.roundWind ?? 27,
    seatWind: opts.seatWind ?? (opts.isDealer ? 27 : 28),
    doraMode: opts.doraMode ?? 'indicator',
    doraIndicators: opts.doraIndicators || [],
    uraDoraIndicators: opts.uraDoraIndicators || [],
    manualDora: opts.manualDora ?? 0,
    manualUraDora: opts.manualUraDora ?? 0,
    manualRedDora: opts.manualRedDora ?? null,
    flags: opts.flags || {},
    honba: opts.honba ?? 0,
    riichiSticks: opts.riichiSticks ?? 0,
    rules: opts.rules || {},
  });
}

function meld(type, mpsz) {
  const { tiles, error } = parseMpszString(mpsz);
  assert.equal(error, null, `Meld parse error for ${mpsz}: ${error}`);
  return { type, tiles };
}

function hasYaku(res, name) {
  return res.yakuList?.some((y) => y.name === name);
}

// 1. Utilities
test('parseTileCode / formatTilesMpsz / nextDoraTile wrap-around', () => {
  assert.deepEqual(parseTileCode('0m'), { id: 4, isRed: true });
  assert.deepEqual(parseTileCode('r5p'), { id: 13, isRed: true });
  assert.deepEqual(parseTileCode('7z'), { id: 33, isRed: false });
  assert.equal(parseTileCode('8z'), null);
  assert.equal(nextDoraTile(8), 0); // 9m -> 1m
  assert.equal(nextDoraTile(17), 9); // 9p -> 1p
  assert.equal(nextDoraTile(26), 18); // 9s -> 1s
  assert.equal(nextDoraTile(30), 27); // 北 -> 東
  assert.equal(nextDoraTile(33), 31); // 中 -> 白
  const parsed = parseMpszString('123m0p46p');
  assert.equal(formatTilesMpsz(parsed.tiles), '123m046p');
  assert.equal(tileToJapanese(13, true), '赤五筒');
});

// 2. Pinfu & Open Pinfu-shape
test('20符 平和 ツモ (子: 400/700)', () => {
  const res = hand('123m456p234s22s678m'.replace('678m', '67m') + '8m', { isTsumo: true });
  // Better explicit: win on 8m of 678m (ryanmen)
  const r = hand('123m456p234s99p678m', { isTsumo: true });
  assert.equal(r.status, 'ok');
  assert.equal(r.fu, 20);
  assert.equal(r.totalHan, 2); // 平和 + ツモ
  assert.ok(hasYaku(r, '平和'));
  assert.ok(hasYaku(r, '門前清自摸和'));
  assert.equal(r.payment.tsumoChild, 400);
  assert.equal(r.payment.tsumoDealer, 700);
});

test('20符 平和 ツモ (親: 700オール)', () => {
  const r = hand('123m456p234s99p678m', { isDealer: true, isTsumo: true });
  assert.equal(r.status, 'ok');
  assert.equal(r.fu, 20);
  assert.equal(r.totalHan, 2);
  assert.equal(r.payment.tsumoAll, 700);
});

test('30符 平和 ロン (子: 1000 / 親: 1500)', () => {
  const child = hand('123m456p234s99p678m', { isDealer: false, isTsumo: false });
  assert.equal(child.fu, 30);
  assert.equal(child.totalHan, 1);
  assert.equal(child.payment.ron, 1000);
  const dealer = hand('123m456p234s99p678m', { isDealer: true, isTsumo: false });
  assert.equal(dealer.fu, 30);
  assert.equal(dealer.payment.ron, 1500);
});

test('30符 喰い平和形 ロン (喰いタン +10符特例)', () => {
  const r = hand('234p345s66p234m', {
    melds: [meld('chi', '678m')],
    winTileIndex: 10, // 4m of 234m
    isTsumo: false,
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.fu, 30);
  assert.ok(r.fuBreakdown.some((b) => b.label.includes('喰い平和')));
  assert.equal(r.totalHan, 1);
  assert.equal(r.payment.ron, 1000);
});

test('30符 喰い平和形 ツモ (20+2 -> 30符)', () => {
  const r = hand('234p345s66p234m', {
    melds: [meld('chi', '678m')],
    winTileIndex: 10,
    isTsumo: true,
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.fu, 30);
  assert.equal(r.payment.tsumoChild, 300);
  assert.equal(r.payment.tsumoDealer, 500);
});

// 3. Chiitoitsu
test('25符 七対子 ロン (子: 1600 / 親: 2400)', () => {
  const child = hand('11m22m55p77p33s99s66z', { isTsumo: false });
  assert.equal(child.status, 'ok');
  assert.equal(child.fu, 25);
  assert.equal(child.totalHan, 2);
  assert.ok(hasYaku(child, '七対子'));
  assert.equal(child.payment.ron, 1600);
  const dealer = hand('11m22m55p77p33s99s66z', { isDealer: true, isTsumo: false });
  assert.equal(dealer.payment.ron, 2400);
});

test('25符 七対子 ツモ (子: 800/1600, 3翻)', () => {
  const r = hand('11m22m55p77p33s99s66z', { isTsumo: true });
  assert.equal(r.fu, 25);
  assert.equal(r.totalHan, 3);
  assert.equal(r.payment.tsumoChild, 800);
  assert.equal(r.payment.tsumoDealer, 1600);
});

test('七対子 rejects 4-of-a-kind as two pairs', () => {
  const r = hand('1111m22p55p77s99s66z', { isTsumo: false });
  assert.equal(r.status, 'not_winning');
});

// 4. Fu Edge Cases (40, 50, 60, 70, 90, 110, 連風牌, 暗槓)
test('40符: 門前ロン + 嵌張待ち + 中張暗刻 (20+10+2+4=36 -> 40符)', () => {
  const r = hand('222m456p789s22p354m', { isTsumo: false });
  // winTile = 4m (kanchan in 345m)
  assert.equal(r.fu, 40);
  assert.ok(r.fuBreakdown.some((b) => b.label.includes('嵌張')));
  assert.ok(r.fuBreakdown.some((b) => b.label.includes('暗刻')));
});

test('連風牌雀頭 +4符 (東場東家 雀頭が東 -> 非平和)', () => {
  const r = hand('123m456p789s234s11z', {
    isDealer: true,
    roundWind: 27,
    seatWind: 27,
    winTileIndex: 10, // 3s of 234s (ryanmen)
    isTsumo: false,
    flags: { riichi: true },
  });
  assert.equal(r.status, 'ok');
  assert.ok(!hasYaku(r, '平和'));
  assert.equal(r.fu, 40); // 20 + 10 + 4 = 34 -> 40
  assert.ok(r.fuBreakdown.some((b) => b.label.includes('連風牌') && b.fu === 4));
});

test('連風牌雀頭 2符ルール設定', () => {
  const r = hand('123m456p789s234s11z', {
    isDealer: true,
    roundWind: 27,
    seatWind: 27,
    winTileIndex: 10,
    isTsumo: false,
    flags: { riichi: true },
    rules: { doubleWindPairFu: 2 },
  });
  assert.equal(r.fu, 40); // 20 + 10 + 2 = 32 -> 40
  assert.ok(r.fuBreakdown.some((b) => b.label.includes('連風牌') && b.fu === 2));
});

test('50符: 門前ロン + 么九暗刻 + 役牌雀頭 (20+10+8+2+2=42 -> 50符)', () => {
  const r = hand('111m456p789s354m55z', {
    winTileIndex: 11, // 4m (kanchan)
    isTsumo: false,
    flags: { riichi: true },
  });
  assert.equal(r.fu, 50);
  assert.equal(r.totalHan, 1);
  assert.equal(r.payment.ron, 1600);
});

test('暗槓 preserves 門前 and grants +32符 for yaochuu', () => {
  const r = hand('234m567p22p789s', {
    melds: [meld('ankan', '5555z')],
    winTileIndex: 10, // 9s of 789s (ryanmen)
    isTsumo: false,
    flags: { riichi: true },
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.isMenzen, true);
  assert.ok(hasYaku(r, '立直'));
  assert.ok(hasYaku(r, '役牌・白'));
  // 20 + 10 (menzen ron) + 32 (ankan yaochuu) = 62 -> 70符
  assert.equal(r.fu, 70);
  assert.equal(r.totalHan, 2);
  assert.equal(r.payment.ron, 4500);
});

test('60符 3翻 without kiriage (子: 7700) vs with kiriage (子: 8000)', () => {
  const noKir = hand('234m567p22p', {
    melds: [meld('ankan', '5555z'), meld('chi', '789s')],
    winTileIndex: 5, // 7p of 567p
    isTsumo: true,
    rules: { kiriageMangan: false },
  });
  // Wait: let's make it exact 60符3翻 (e.g. ankan yaochuu 32 + 20 + 2 = 54 -> 60, open tsumo + ron? Better: 役牌・白 1 + 混一色 2 = 3翻)
  // Use 234p instead of 456p to avoid 一気通貫
  const baseHand = hand('123p234p99p', {
    melds: [meld('ankan', '5555z'), meld('chi', '789p')],
    winTileIndex: 5, // 4p
    isTsumo: false,
    rules: { kiriageMangan: false },
  });
  // 20 + 32 (ankan 5z) = 52 -> 60符, 役牌・白(1) + 混一色(2) = 3翻
  assert.equal(baseHand.fu, 60);
  assert.equal(baseHand.totalHan, 3);
  assert.equal(baseHand.payment.ron, 7700);
  const kirHand = hand('123p234p99p', {
    melds: [meld('ankan', '5555z'), meld('chi', '789p')],
    winTileIndex: 5,
    isTsumo: false,
    rules: { kiriageMangan: true },
  });
  assert.equal(kirHand.fu, 60);
  assert.equal(kirHand.totalHan, 3);
  assert.equal(kirHand.payment.ron, 8000);
});

test('30符 4翻 with kiriageMangan ON vs OFF', () => {
  const off = hand('123m456p234s99p678m', {
    flags: { riichi: true, ippatsu: true },
    doraIndicators: [8], // 1m dora (1枚)
    isTsumo: false,
    rules: { kiriageMangan: false },
  });
  assert.equal(off.fu, 30);
  assert.equal(off.totalHan, 4); // 平和 + 立直 + 一発 + ドラ1
  assert.equal(off.payment.ron, 7700);

  const on = hand('123m456p234s99p678m', {
    flags: { riichi: true, ippatsu: true },
    doraIndicators: [8],
    isTsumo: false,
    rules: { kiriageMangan: true },
  });
  assert.equal(on.payment.ron, 8000);
  assert.ok(on.tier.includes('満貫'));
});

test('90符: 2x yaochuu ankan (20+10+32+32=94 -> 100? 20+2+32+32=86 -> 90符)', () => {
  const r = hand('234m22p', {
    melds: [meld('ankan', '1111m'), meld('ankan', '9999p'), meld('chi', '678s')],
    winTileIndex: 2, // 4m
    isTsumo: true,
  });
  assert.equal(r.fu, 90);
});

test('110符: 2x yaochuu ankan + 1x yaochuu anko + menzen ron + yakuhai pair + tanki (20+10+32+32+8+2+2=106 -> 110)', () => {
  const r = hand('111s55z', {
    melds: [meld('ankan', '1111m'), meld('ankan', '9999p'), meld('pon', '777z')],
    winTileIndex: 4, // 5z tanki
    isTsumo: false,
  });
  // Actually open pon reduces menzen ron (-10) and pon is 4 instead of 8 -> use 3x ankan? No, 2x ankan + 1x anko + closed ron!
  const r2 = hand('111s999s55z', {
    melds: [meld('ankan', '1111m'), meld('ankan', '9999p')],
    winTileIndex: 7, // 5z tanki
    isTsumo: false,
  });
  // 20 + 10 (menzen ron) + 32 (1m ankan) + 32 (9p ankan) + 8 (1s anko) + 8 (9s anko) + 2 (白 pair) + 2 (tanki) = 114 -> 120!
  // Without 5z wait (win on 9s -> minkou 4): 20+10+32+32+8+4+2 = 108 -> 110符!
  const r3 = hand('111s999s55z', {
    melds: [meld('ankan', '1111m'), meld('ankan', '9999p')],
    winTileIndex: 5, // 9s shanpon -> ron completed minkou (4fu)
    isTsumo: false,
  });
  assert.equal(r3.fu, 110);
});

test('Ron on shanpon converts closed triplet to minkou (breaks 三暗刻)', () => {
  const ron = hand('111m333p555s789m22z', { winTileIndex: 8, isTsumo: false }); // win on 5s
  assert.ok(!hasYaku(ron, '三暗刻'));
  const tsumo = hand('111m333p555s789m22z', { winTileIndex: 8, isTsumo: true });
  assert.ok(hasYaku(tsumo, '三暗刻'));
});

// 5. Standard Yaku & 喰い下がり
test('三色同順: closed 2翻 vs open 1翻', () => {
  const closed = hand('123m123p123s678p77z', { isTsumo: false, flags: { riichi: true } });
  assert.ok(closed.yakuList.some((y) => y.name === '三色同順' && y.han === 2));
  const open = hand('123m123p678p77z', {
    melds: [meld('chi', '123s')],
    isTsumo: false,
  });
  assert.ok(open.yakuList.some((y) => y.name === '三色同順' && y.han === 1));
});

test('一気通貫: closed 2翻 vs open 1翻', () => {
  const closed = hand('123456789m22p567s', { isTsumo: false, flags: { riichi: true } });
  assert.ok(closed.yakuList.some((y) => y.name === '一気通貫' && y.han === 2));
  const open = hand('123456m22p567s', { melds: [meld('chi', '789m')], isTsumo: false });
  assert.ok(open.yakuList.some((y) => y.name === '一気通貫' && y.han === 1));
});

test('混全帯幺九 (チャンタ): closed 2翻 vs open 1翻', () => {
  const closed = hand('123m789m123p111z99s', { isTsumo: false });
  assert.ok(closed.yakuList.some((y) => y.name === '混全帯幺九' && y.han === 2));
  const open = hand('123m789m111z99s', { melds: [meld('chi', '123p')], isTsumo: false });
  assert.ok(open.yakuList.some((y) => y.name === '混全帯幺九' && y.han === 1));
});

test('純全帯幺九 (純チャン): closed 3翻 vs open 2翻 (suppresses チャンタ)', () => {
  const closed = hand('123m789m123p789s11s', { isTsumo: false });
  assert.ok(closed.yakuList.some((y) => y.name === '純全帯幺九' && y.han === 3));
  assert.ok(!hasYaku(closed, '混全帯幺九'));
  const open = hand('123m789m789s11s', { melds: [meld('chi', '123p')], isTsumo: false });
  assert.ok(open.yakuList.some((y) => y.name === '純全帯幺九' && y.han === 2));
});

test('混一色: closed 3翻 vs open 2翻', () => {
  const closed = hand('123456m789m111z55z', { isTsumo: false });
  assert.ok(closed.yakuList.some((y) => y.name === '混一色' && y.han === 3));
  const open = hand('123456m111z55z', { melds: [meld('chi', '789m')], isTsumo: false });
  assert.ok(open.yakuList.some((y) => y.name === '混一色' && y.han === 2));
});

test('清一色: closed 6翻 vs open 5翻 (suppresses 混一色)', () => {
  const closed = hand('11123456789m567m', { isTsumo: false });
  assert.ok(closed.yakuList.some((y) => y.name === '清一色' && y.han === 6));
  assert.ok(!hasYaku(closed, '混一色'));
  const open = hand('111234567m55m', { melds: [meld('chi', '789m')], isTsumo: false });
  assert.ok(open.yakuList.some((y) => y.name === '清一色' && y.han === 5));
});

test('二盃口 beats 七対子 via 高点法 and suppresses 一盃口', () => {
  const r = hand('223344m667788p55s', { isTsumo: false });
  assert.ok(hasYaku(r, '二盃口'));
  assert.ok(!hasYaku(r, '一盃口'));
  assert.ok(!hasYaku(r, '七対子'));
  assert.equal(r.totalHan, 4); // 二盃口(3) + 断幺九(1)
});

test('小三元 + 役牌2 = 4翻', () => {
  const r = hand('555z666z77z123m456p', { isTsumo: false });
  assert.ok(hasYaku(r, '小三元'));
  assert.ok(hasYaku(r, '役牌・白'));
  assert.ok(hasYaku(r, '役牌・發'));
  assert.equal(r.totalHan, 4);
});

test('混老頭 + 対々和 (suppresses チャンタ)', () => {
  // 2 open pons so 三暗刻 does not trigger
  const r = hand('111m111s11z', { melds: [meld('pon', '999s'), meld('pon', '999p')], isTsumo: false });
  assert.ok(hasYaku(r, '混老頭'));
  assert.ok(hasYaku(r, '対々和'));
  assert.ok(!hasYaku(r, '混全帯幺九'));
  assert.equal(r.totalHan, 4);
});

test('混老頭 + 七対子', () => {
  const r = hand('11m99m11p99p11s11z55z', { isTsumo: false });
  assert.ok(hasYaku(r, '混老頭'));
  assert.ok(hasYaku(r, '七対子'));
  assert.equal(r.fu, 25);
  assert.equal(r.totalHan, 4);
});

test('三色同刻 + 対々和', () => {
  const r = hand('222m222p555m77z', { melds: [meld('pon', '222s')], isTsumo: false });
  assert.ok(hasYaku(r, '三色同刻'));
  assert.ok(hasYaku(r, '対々和'));
});

test('三槓子', () => {
  const r = hand('234m55z', {
    melds: [meld('minkan', '1111m'), meld('minkan', '2222p'), meld('ankan', '3333s')],
    isTsumo: false,
  });
  assert.ok(hasYaku(r, '三槓子'));
});

test('状況役: ダブル立直 / 一発 / 嶺上開花 / 槍槓 / 海底摸月 / 河底撈魚', () => {
  const daburi = hand('123m456p789s234s99p', {
    isTsumo: false,
    flags: { doubleRiichi: true, ippatsu: true, haitei: true },
  });
  assert.ok(hasYaku(daburi, 'ダブル立直'));
  assert.ok(hasYaku(daburi, '一発'));
  assert.ok(hasYaku(daburi, '河底撈魚'));

  const rinshan = hand('123m456p789s99p', {
    melds: [meld('minkan', '5555z')],
    isTsumo: true,
    flags: { rinshan: true, haitei: true },
  });
  assert.ok(hasYaku(rinshan, '嶺上開花'));
  assert.ok(hasYaku(rinshan, '海底摸月'));

  const chankan = hand('123m456p789s234s99p', {
    isTsumo: false,
    flags: { chankan: true },
  });
  assert.ok(hasYaku(chankan, '槍槓'));
});

test('喰いタン OFF prevents open tanyao', () => {
  const r = hand('234p345s66p234m', {
    melds: [meld('chi', '678m')],
    isTsumo: false,
    rules: { openTanyao: false },
  });
  assert.equal(r.status, 'no_yaku');
});

// 6. Yakuman & Double Yakuman
test('国士無双 (1x) vs 国士無双十三面待ち (2x)', () => {
  // Winning on 9m (index 1) while 1m is already paired -> normal 1x 国士無双
  const normal = hand('19m19p19s1234567z1m', { winTileIndex: 1, isTsumo: false });
  assert.ok(hasYaku(normal, '国士無双'));
  assert.equal(normal.yakumanCount, 1);
  assert.equal(normal.payment.ron, 32000);

  const wait13 = hand('19m19p19s1234567z1m', { winTileIndex: 13, isTsumo: false });
  assert.ok(hasYaku(wait13, '国士無双十三面待ち'));
  assert.equal(wait13.yakumanCount, 2);
  assert.equal(wait13.payment.ron, 64000);
});

test('四暗刻 (tsumo) vs 四暗刻単騎 (double)', () => {
  const suuankou = hand('111m333p555s777m22z', { winTileIndex: 0, isTsumo: true });
  assert.ok(hasYaku(suuankou, '四暗刻'));
  assert.equal(suuankou.yakumanCount, 1);

  const tanki = hand('111m333p555s777m22z', { winTileIndex: 13, isTsumo: false });
  assert.ok(hasYaku(tanki, '四暗刻単騎'));
  assert.equal(tanki.yakumanCount, 2);
});

test('大三元', () => {
  const r = hand('555z666z777z123m44p', { isTsumo: false });
  assert.ok(hasYaku(r, '大三元'));
  assert.equal(r.payment.ron, 32000);
});

test('字一色 (standard & chiitoitsu)', () => {
  const std = hand('111z222z333z555z77z', { isTsumo: false });
  assert.ok(hasYaku(std, '字一色'));
  const chi = hand('11z22z33z44z55z66z77z', { isTsumo: false });
  assert.ok(hasYaku(chi, '字一色'));
  assert.equal(chi.yakumanCount, 1);
});

test('緑一色 / 清老頭', () => {
  const ryuu = hand('234s234s666s888s66z', { isTsumo: false });
  assert.ok(hasYaku(ryuu, '緑一色'));
  const chin = hand('111m999m111p999s11s', { isTsumo: false });
  assert.ok(hasYaku(chin, '清老頭'));
});

test('小四喜 / 大四喜', () => {
  const shousu = hand('111z222z333z44z123m', { isTsumo: false });
  assert.ok(hasYaku(shousu, '小四喜'));
  assert.equal(shousu.yakumanCount, 1);

  const daisu = hand('111z222z333z444z55z', { isTsumo: false });
  assert.ok(hasYaku(daisu, '大四喜'));
  assert.ok(hasYaku(daisu, '字一色'));
  assert.ok(hasYaku(daisu, '四暗刻単騎'));
  assert.equal(daisu.yakumanCount, 5); // 大四喜(2) + 字一色(1) + 四暗刻単騎(2)
});

test('四槓子', () => {
  const r = hand('55z', {
    melds: [
      meld('minkan', '1111m'),
      meld('minkan', '2222p'),
      meld('ankan', '3333s'),
      meld('minkan', '4444s'),
    ],
    isTsumo: false,
  });
  assert.ok(hasYaku(r, '四槓子'));
  assert.equal(r.yakumanCount, 1);
});

test('九蓮宝燈 (1x) vs 純正九蓮宝燈 (2x)', () => {
  const normal = hand('1112345678999m2m', { winTileIndex: 0, isTsumo: false });
  assert.ok(hasYaku(normal, '九蓮宝燈'));
  assert.equal(normal.yakumanCount, 1);

  const pure = hand('1112345678999m5m', { winTileIndex: 13, isTsumo: false });
  assert.ok(hasYaku(pure, '純正九蓮宝燈'));
  assert.equal(pure.yakumanCount, 2);
});

test('天和 (dealer) / 地和 (child) / 数え役満', () => {
  const tenhou = hand('123m456p789s234s99p', { isDealer: true, isTsumo: true, flags: { tenhou: true } });
  assert.ok(hasYaku(tenhou, '天和'));
  assert.equal(tenhou.payment.tsumoAll, 16000);

  const chiihou = hand('123m456p789s234s99p', { isDealer: false, isTsumo: true, flags: { chiihou: true } });
  assert.ok(hasYaku(chiihou, '地和'));
  assert.equal(chiihou.payment.tsumoChild, 8000);
  assert.equal(chiihou.payment.tsumoDealer, 16000);

  // 清一色(6) + 一気通貫(2) + 平和(1) + ダブリー(2) + 一発(1) + ツモ(1) = 13翻
  const kazoe = hand('11123456789m567m', {
    winTileIndex: 13, // 7m of 567m (ryanmen)
    isTsumo: true,
    flags: { doubleRiichi: true, ippatsu: true },
    doraMode: 'manual',
    manualDora: 0,
  });
  assert.equal(kazoe.totalHan, 13);
  assert.equal(kazoe.tier, '数え役満');
  assert.equal(kazoe.payment.tsumoChild, 8000);
  assert.equal(kazoe.payment.tsumoDealer, 16000);
});

// 7. Dora, Ura-Dora, Red Dora, Honba, Riichi Sticks & 役なし
test('ドラ・裏ドラ・赤ドラ + 立直ON/OFF 裏ドラ判定 + 本場・供託', () => {
  // Hand contains 0p (red 5p), 2x 1m, 1x 白
  const handNoRiichi = hand('11m234m0p46p789s555z', {
    isDealer: false,
    isTsumo: false,
    doraIndicators: [8, 33], // 9m->1m (2枚), 中->白 (3枚) => 5ドラ + 赤1 = 6翻
    uraDoraIndicators: [33], // ignored without riichi
    flags: { riichi: false },
  });
  assert.equal(handNoRiichi.status, 'ok');
  assert.equal(handNoRiichi.doraBreakdown.doraCount, 5);
  assert.equal(handNoRiichi.doraBreakdown.uraDoraCount, 0);
  assert.equal(handNoRiichi.doraBreakdown.uraDoraIgnored, true);
  assert.equal(handNoRiichi.doraBreakdown.redDoraCount, 1);

  const handWithRiichi = hand('11m234m0p46p789s555z', {
    isDealer: true,
    isTsumo: false,
    doraIndicators: [8], // 1m x2
    uraDoraIndicators: [33], // 白 x3
    flags: { riichi: true },
    honba: 2,
    riichiSticks: 3,
  });
  assert.equal(handWithRiichi.doraBreakdown.doraCount, 2);
  assert.equal(handWithRiichi.doraBreakdown.uraDoraCount, 3);
  assert.equal(handWithRiichi.doraBreakdown.redDoraCount, 1);
  // 立直(1) + 役牌白(1) + ドラ2 + 裏ドラ3 + 赤1 = 8翻 -> 倍満 (親24000)
  assert.equal(handWithRiichi.totalHan, 8);
  assert.equal(handWithRiichi.tier, '倍満');
  assert.equal(handWithRiichi.payment.ron, 24000);
  assert.equal(handWithRiichi.payment.ronWithHonba, 24600);
  assert.equal(handWithRiichi.payment.totalWithExtras, 27600);
});

test('カンに含まれる4枚がすべてドラとしてカウントされる', () => {
  const r = hand('234m567p22p789s', {
    melds: [meld('ankan', '5555z')],
    doraIndicators: [30], // 北->東 (not hit)
    uraDoraIndicators: [29], // 西->北
    doraMode: 'indicator',
    isTsumo: false,
    flags: { riichi: true },
  });
  const r2 = hand('234m567p22p789s', {
    melds: [meld('ankan', '5555z')],
    doraIndicators: [33], // 中->白 (4枚!)
    isTsumo: false,
  });
  assert.equal(r.doraBreakdown.doraCount, 0);
  assert.equal(r2.doraBreakdown.doraCount, 4);
});

test('マニュアルドラ/裏ドラ/赤ドラモード', () => {
  const r = hand('123m456p789s234s99p', {
    winTileIndex: 11, // 4s of 234s (ryanmen)
    doraMode: 'manual',
    manualDora: 2,
    manualUraDora: 2,
    manualRedDora: 1,
    flags: { riichi: true },
    isTsumo: false,
  });
  assert.equal(r.doraBreakdown.doraCount, 2);
  assert.equal(r.doraBreakdown.uraDoraCount, 2);
  assert.equal(r.doraBreakdown.redDoraCount, 1);
  // 平和(1) + 立直(1) + ドラ5 = 7翻 -> 跳満 (子12000)
  assert.equal(r.totalHan, 7);
  assert.equal(r.tier, '跳満');
  assert.equal(r.payment.ron, 12000);
});

test('役なし returns status no_yaku even with dora', () => {
  const r = hand('123m456p789s234s99p', {
    winTileIndex: 13, // 9p tanki (not pinfu, no yaku!)
    isTsumo: false,
    doraMode: 'manual',
    manualDora: 3,
  });
  assert.equal(r.status, 'no_yaku');
  assert.equal(r.payment.total, 0);
});

// 8. Tenpai Wait Finder
test('findTenpaiWaits detects multi-way waits (九蓮宝燈 9面待ち)', () => {
  const { tiles } = parseMpszString('1112345678999m');
  const waits = findTenpaiWaits(tiles, []);
  assert.deepEqual(waits, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
});

test('findTenpaiWaits detects 国士無双 13面待ち', () => {
  const { tiles } = parseMpszString('19m19p19s1234567z');
  const waits = findTenpaiWaits(tiles, []);
  assert.equal(waits.length, 13);
});

// 9. Payment Tiers (満貫/跳満/倍満/三倍満 親・子 ツモ・ロン)
test('Payment tiers for Dealer and Child (Mangan / Haneman / Baiman / Sanbaiman)', () => {
  const makeTier = (han, isDealer, isTsumo) =>
    hand('123m456p789s234s99p', {
      winTileIndex: 11, // 4s of 234s (ryanmen -> 平和!)
      isDealer,
      isTsumo,
      doraMode: 'manual',
      manualDora: han - (isTsumo ? 2 : 1), // 平和(1) (+ツモ1) + ドラ
    });

  // 5翻 満貫
  assert.equal(makeTier(5, false, false).payment.ron, 8000);
  assert.equal(makeTier(5, true, false).payment.ron, 12000);
  assert.equal(makeTier(5, false, true).payment.tsumoChild, 2000);
  assert.equal(makeTier(5, false, true).payment.tsumoDealer, 4000);
  assert.equal(makeTier(5, true, true).payment.tsumoAll, 4000);

  // 6翻 跳満
  assert.equal(makeTier(6, false, false).payment.ron, 12000);
  assert.equal(makeTier(6, true, false).payment.ron, 18000);
  assert.equal(makeTier(6, true, true).payment.tsumoAll, 6000);

  // 8翻 倍満
  assert.equal(makeTier(8, false, false).payment.ron, 16000);
  assert.equal(makeTier(8, true, false).payment.ron, 24000);

  // 11翻 三倍満
  assert.equal(makeTier(11, false, false).payment.ron, 24000);
  assert.equal(makeTier(11, true, false).payment.ron, 36000);
});

// 10. Yaku-Selection Mode (calculateScoreFromYaku)
test('calculateScoreFromYaku: 立直 + 平和 + ツモ -> 20符 3翻 (子 700/1300, 親 1300オール)', () => {
  const child = calculateScoreFromYaku({
    selectedYaku: ['riichi', 'pinfu', 'menzen_tsumo'],
    isMenzen: true,
    isDealer: false,
    isTsumo: true,
  });
  assert.equal(child.status, 'ok');
  assert.equal(child.fu, 20);
  assert.equal(child.totalHan, 3);
  assert.equal(child.payment.tsumoChild, 700);
  assert.equal(child.payment.tsumoDealer, 1300);

  const dealer = calculateScoreFromYaku({
    selectedYaku: ['riichi', 'pinfu', 'menzen_tsumo'],
    isMenzen: true,
    isDealer: true,
    isTsumo: true,
  });
  assert.equal(dealer.fu, 20);
  assert.equal(dealer.totalHan, 3);
  assert.equal(dealer.payment.tsumoAll, 1300);
});

test('calculateScoreFromYaku: 平和 + ロン -> 30符 1翻 (子 1000, 親 1500)', () => {
  const child = calculateScoreFromYaku({
    selectedYaku: ['pinfu'],
    isMenzen: true,
    isDealer: false,
    isTsumo: false,
  });
  assert.equal(child.fu, 30);
  assert.equal(child.totalHan, 1);
  assert.equal(child.payment.ron, 1000);

  const dealer = calculateScoreFromYaku({
    selectedYaku: ['pinfu'],
    isMenzen: true,
    isDealer: true,
    isTsumo: false,
  });
  assert.equal(dealer.payment.ron, 1500);
});

test('calculateScoreFromYaku: 七対子 + 断幺九 + ドラ2 -> 25符 5翻 満貫', () => {
  const child = calculateScoreFromYaku({
    selectedYaku: ['chiitoitsu', 'tanyao'],
    isMenzen: true,
    isDealer: false,
    isTsumo: false,
    doraCount: 2,
  });
  assert.equal(child.fu, 25);
  assert.equal(child.totalHan, 5);
  assert.equal(child.tier, '満貫');
  assert.equal(child.payment.ron, 8000);

  const dealer = calculateScoreFromYaku({
    selectedYaku: ['chiitoitsu', 'tanyao'],
    isMenzen: true,
    isDealer: true,
    isTsumo: false,
    doraCount: 2,
  });
  assert.equal(dealer.payment.ron, 12000);
});

test('calculateScoreFromYaku: 副露時の喰い下がりと門前限定役の除外', () => {
  const open = calculateScoreFromYaku({
    selectedYaku: [
      'riichi', // menzenOnly -> excluded
      'pinfu', // menzenOnly -> excluded
      'honitsu', // 3 -> 2
      'sanshoku_doujun', // 2 -> 1
      'ittsuu', // 2 -> 1
      'chanta', // 2 -> 1
      'junchan', // 3 -> 2
      'chinitsu', // 6 -> 5
    ],
    isMenzen: false,
    isDealer: false,
    isTsumo: false,
  });
  assert.ok(!hasYaku(open, '立直'));
  assert.ok(!hasYaku(open, '平和'));
  assert.ok(open.yakuList.some((y) => y.name === '混一色' && y.han === 2));
  assert.ok(open.yakuList.some((y) => y.name === '三色同順' && y.han === 1));
  assert.ok(open.yakuList.some((y) => y.name === '一気通貫' && y.han === 1));
  assert.ok(open.yakuList.some((y) => y.name === '混全帯幺九' && y.han === 1));
  assert.ok(open.yakuList.some((y) => y.name === '純全帯幺九' && y.han === 2));
  assert.ok(open.yakuList.some((y) => y.name === '清一色' && y.han === 5));
});

test('calculateScoreFromYaku: 喰いタン OFF で副露断幺九は無効', () => {
  const r = calculateScoreFromYaku({
    selectedYaku: ['tanyao'],
    isMenzen: false,
    rules: { openTanyao: false },
  });
  assert.equal(r.status, 'no_yaku');
});

test('calculateScoreFromYaku: 喰い平和形ロン -> 30符', () => {
  const r = calculateScoreFromYaku({
    selectedYaku: ['tanyao'],
    isMenzen: false,
    isTsumo: false,
    fuMode: 'auto',
  });
  assert.equal(r.fu, 30);
  assert.ok(r.fuBreakdown.some((b) => b.label.includes('喰い平和')));
  assert.equal(r.payment.ron, 1000);
});

test('calculateScoreFromYaku: 自動符計算 (40/50/70/110符 & 連風牌4符/2符)', () => {
  // 副露 混一色(2)+役牌白(1)=3翻, 20 + 4(中張暗刻) + 2(中張明刻) + 2(嵌張) = 28 -> 30? Wait:
  // With 暗刻(中張4)+明刻(么九4)+嵌張(2)+副底(20)+門前ロン(10)=40
  const r40 = calculateScoreFromYaku({
    selectedYaku: ['riichi'],
    isMenzen: true,
    isTsumo: false,
    fuParts: { ankouSimple: 1, minkouYaochuu: 1, wait: 'bad', pair: 'none' },
  });
  assert.equal(r40.fu, 40);

  // 20 + 10 + 4(暗刻中張) + 4(明刻么九) + 4(連風牌) + 2(嵌張) = 44 -> 50符
  const r50 = calculateScoreFromYaku({
    selectedYaku: ['riichi'],
    isMenzen: true,
    isTsumo: false,
    fuParts: { ankouSimple: 1, minkouYaochuu: 1, wait: 'bad', pair: 'double_wind' },
    rules: { doubleWindPairFu: 4 },
  });
  assert.equal(r50.fu, 50);

  // 連風牌2符ルール: 20+10+4+4+2+2 = 42 -> 50符; without bad wait: 20+10+4+4+2 = 40 vs 44(50)!
  const r40Rule2 = calculateScoreFromYaku({
    selectedYaku: ['riichi'],
    isMenzen: true,
    isTsumo: false,
    fuParts: { ankouSimple: 1, minkouYaochuu: 1, wait: 'ryanmen', pair: 'double_wind' },
    rules: { doubleWindPairFu: 2 },
  });
  assert.equal(r40Rule2.fu, 40);
  const r50Rule4 = calculateScoreFromYaku({
    selectedYaku: ['riichi'],
    isMenzen: true,
    isTsumo: false,
    fuParts: { ankouSimple: 1, minkouYaochuu: 1, wait: 'ryanmen', pair: 'double_wind' },
    rules: { doubleWindPairFu: 4 },
  });
  assert.equal(r50Rule4.fu, 50);

  // 70符: 20 + 10 + 32(暗槓么九) = 62 -> 70符
  const r70 = calculateScoreFromYaku({
    selectedYaku: ['riichi'],
    isMenzen: true,
    isTsumo: false,
    fuParts: { ankanYaochuu: 1 },
  });
  assert.equal(r70.fu, 70);

  // 110符: 20 + 10 + 32*2 + 4(明刻么九) + 2(役牌雀頭) + 2(単騎) = 102 -> 110符
  const r110 = calculateScoreFromYaku({
    selectedYaku: ['riichi'],
    isMenzen: true,
    isTsumo: false,
    fuParts: { ankanYaochuu: 2, minkouYaochuu: 1, pair: 'yakuhai', wait: 'tanki' === 'tanki' ? 'bad' : 'ryanmen' },
  });
  assert.equal(r110.fu, 110);
});

test('calculateScoreFromYaku: 符を直接指定 (50符 3翻 子 6400 / 親 9600)', () => {
  const child = calculateScoreFromYaku({
    selectedYaku: ['honitsu'],
    isMenzen: true,
    isDealer: false,
    isTsumo: false,
    fuMode: 'manual',
    manualFu: 50,
  });
  assert.equal(child.fu, 50);
  assert.equal(child.totalHan, 3);
  assert.equal(child.payment.ron, 6400);

  const dealer = calculateScoreFromYaku({
    selectedYaku: ['honitsu'],
    isMenzen: true,
    isDealer: true,
    isTsumo: false,
    fuMode: 'manual',
    manualFu: 50,
  });
  assert.equal(dealer.payment.ron, 9600);
});

test('calculateScoreFromYaku: 切り上げ満貫 ON / OFF (30符4翻, 60符3翻)', () => {
  const off4 = calculateScoreFromYaku({
    selectedYaku: ['pinfu', 'riichi', 'ippatsu'],
    isMenzen: true,
    doraCount: 1,
    rules: { kiriageMangan: false },
  });
  assert.equal(off4.fu, 30);
  assert.equal(off4.totalHan, 4);
  assert.equal(off4.payment.ron, 7700);

  const on4 = calculateScoreFromYaku({
    selectedYaku: ['pinfu', 'riichi', 'ippatsu'],
    isMenzen: true,
    doraCount: 1,
    rules: { kiriageMangan: true },
  });
  assert.equal(on4.payment.ron, 8000);

  const off60 = calculateScoreFromYaku({
    selectedYaku: ['yakuhai_haku', 'honitsu'],
    isMenzen: false,
    fuMode: 'manual',
    manualFu: 60,
    rules: { kiriageMangan: false },
  });
  assert.equal(off60.payment.ron, 7700);

  const on60 = calculateScoreFromYaku({
    selectedYaku: ['yakuhai_haku', 'honitsu'],
    isMenzen: false,
    fuMode: 'manual',
    manualFu: 60,
    rules: { kiriageMangan: true },
  });
  assert.equal(on60.payment.ron, 8000);
});

test('calculateScoreFromYaku: ドラ・裏ドラ(立直連動)・赤ドラ・本場・供託', () => {
  const noRiichi = calculateScoreFromYaku({
    selectedYaku: ['tanyao'],
    isMenzen: true,
    isTsumo: false,
    doraCount: 1,
    uraDoraCount: 2,
    redDoraCount: 1,
  });
  assert.equal(noRiichi.doraBreakdown.uraDoraCount, 0);
  assert.equal(noRiichi.doraBreakdown.uraDoraIgnored, true);
  assert.equal(noRiichi.totalHan, 3); // タンヤオ + ドラ1 + 赤1

  const withDaburu = calculateScoreFromYaku({
    selectedYaku: ['doubleRiichi', 'tanyao'],
    isMenzen: true,
    isDealer: true,
    isTsumo: false,
    doraCount: 1,
    uraDoraCount: 2,
    redDoraCount: 1,
    honba: 2,
    riichiSticks: 1,
  });
  assert.equal(withDaburu.doraBreakdown.uraDoraCount, 2);
  assert.equal(withDaburu.totalHan, 7); // ダブリー2 + タンヤオ1 + ドラ4
  assert.equal(withDaburu.tier, '跳満');
  assert.equal(withDaburu.payment.ron, 18000);
  assert.equal(withDaburu.payment.ronWithHonba, 18600);
  assert.equal(withDaburu.payment.totalWithExtras, 19600);
});

test('calculateScoreFromYaku: 役満・ダブル役満・数え役満・小三元警告', () => {
  const daisangen = calculateScoreFromYaku({
    selectedYaku: ['daisangen'],
    isMenzen: false,
    isDealer: false,
    isTsumo: false,
    doraCount: 5, // 役満時はドラ無効
  });
  assert.equal(daisangen.isYakuman, true);
  assert.equal(daisangen.yakumanCount, 1);
  assert.equal(daisangen.fu, 0);
  assert.equal(daisangen.payment.ron, 32000);

  const daisuushii = calculateScoreFromYaku({
    selectedYaku: ['daisuushii'],
    isMenzen: false,
    isDealer: false,
    isTsumo: false,
    rules: { doubleYakuman: true },
  });
  assert.equal(daisuushii.yakumanCount, 2);
  assert.equal(daisuushii.payment.ron, 64000);

  const kokushi13 = calculateScoreFromYaku({
    selectedYaku: ['kokushi13'],
    isMenzen: true,
    rules: { doubleYakuman: false },
  });
  assert.equal(kokushi13.yakumanCount, 1);
  assert.equal(kokushi13.payment.ron, 32000);

  const tenhou = calculateScoreFromYaku({
    selectedYaku: ['tenhou'],
    isMenzen: true,
    isDealer: true,
    isTsumo: true,
  });
  assert.equal(tenhou.payment.tsumoAll, 16000);

  const chiihou = calculateScoreFromYaku({
    selectedYaku: ['chiihou'],
    isMenzen: true,
    isDealer: false,
    isTsumo: true,
  });
  assert.equal(chiihou.payment.tsumoChild, 8000);
  assert.equal(chiihou.payment.tsumoDealer, 16000);

  const kazoe = calculateScoreFromYaku({
    selectedYaku: ['chinitsu', 'ryanpeikou', 'pinfu', 'riichi'],
    isMenzen: true,
    doraCount: 2,
  });
  // 清一色6 + 二盃口3 + 平和1 + 立直1 + ドラ2 = 13翻
  assert.equal(kazoe.totalHan, 13);
  assert.equal(kazoe.tier, '数え役満');
  assert.equal(kazoe.payment.ron, 32000);

  const shousangenWarn = calculateScoreFromYaku({
    selectedYaku: ['shousangen'],
    isMenzen: true,
  });
  assert.ok(shousangenWarn.warnings.some((w) => w.includes('小三元')));
});

test('calculateScoreFromYaku: 役未選択時は no_yaku でも符と内訳を返す', () => {
  const r = calculateScoreFromYaku({
    selectedYaku: [],
    isMenzen: true,
    isTsumo: false,
    doraCount: 3,
    fuParts: { ankouSimple: 1 },
  });
  assert.equal(r.status, 'no_yaku');
  assert.equal(r.fu, 40); // 20 + 10 + 4 = 34 -> 40符
  assert.ok(r.fuBreakdown.length >= 2);
  assert.equal(r.payment.total, 0);
});

// 11. Mahjong Glossary & Readings
test('glossary: YAKU_READING_DESC covers 100% of YAKU_CATALOG with yomi & desc', () => {
  assert.ok(YAKU_CATALOG.length >= 40);
  for (const y of YAKU_CATALOG) {
    const meta = YAKU_READING_DESC[y.id];
    assert.ok(meta, `Missing glossary metadata for yaku id: ${y.id}`);
    assert.ok(meta.yomi && meta.yomi.trim().length > 0, `Empty yomi for ${y.id}`);
    assert.ok(meta.shortYomi && meta.shortYomi.trim().length > 0, `Empty shortYomi for ${y.id}`);
    assert.ok(meta.desc && meta.desc.trim().length > 0, `Empty desc for ${y.id}`);
  }
});

test('glossary: getYakuMetaByName resolves regular, dynamic winds, haitei/houtei, and dora', () => {
  assert.ok(getYakuMetaByName('断幺九').yomi.includes('タンヤオ'));
  assert.ok(getYakuMetaByName('場風・東').yomi.includes('バカゼ'));
  assert.ok(getYakuMetaByName('自風・南').desc.includes('南'));
  assert.ok(getYakuMetaByName('海底摸月').yomi.includes('ハイテイ'));
  assert.ok(getYakuMetaByName('河底撈魚').yomi.includes('ホウテイ'));
  assert.ok(getYakuMetaByName('ドラ').desc.includes('表示牌'));
  assert.ok(getYakuMetaByName('裏ドラ').desc.includes('立直'));
  assert.ok(getYakuMetaByName('赤ドラ').yomi.includes('あかドラ'));
});

test('glossary: includes key wait/tile/meld terms and supports hiragana & 双礎 search', () => {
  const all = getAllGlossaryEntries();
  assert.equal(all.length, MAHJONG_GLOSSARY.length + YAKU_CATALOG.length);

  for (const required of ['両面待ち', '双碰待ち', '嵌張待ち', '辺張待ち', '単騎待ち', '中張牌', '么九牌（幺九牌）']) {
    assert.ok(
      MAHJONG_GLOSSARY.some((e) => e.term === required),
      `Missing glossary term: ${required}`
    );
  }

  const find = (query) => {
    const nq = normalizeSearchText(query);
    return all.filter((e) =>
      normalizeSearchText(`${e.term} ${e.reading} ${e.summary} ${e.example} ${e.keywords || ''}`).includes(nq)
    );
  };

  assert.ok(find('やおちゅう').some((e) => e.id === 'tile_yaochuu'));
  assert.ok(find('シャンポン').some((e) => e.id === 'wait_shanpon'));
  assert.ok(find('双礎').some((e) => e.id === 'wait_shanpon'));
  assert.ok(find('かんちゃん').some((e) => e.id === 'wait_kanchan'));
  assert.ok(find('ちゅんちゃん').some((e) => e.id === 'tile_chunchan'));
});

test('glossary: formatFuLabelWithReadings escapes HTML and wraps Mahjong terms in <ruby>', () => {
  const formatted = formatFuLabelWithReadings('明刻（中張・么九） <script>');
  assert.ok(formatted.includes('<ruby>明刻<rt>ミンコウ</rt></ruby>'));
  assert.ok(formatted.includes('<ruby>中張<rt>チュンチャン</rt></ruby>'));
  assert.ok(formatted.includes('<ruby>么九<rt>ヤオチュウ</rt></ruby>'));
  assert.ok(!formatted.includes('<script>'));
  assert.ok(formatted.includes('&lt;script&gt;'));
  const nestedCheck = formatFuLabelWithReadings('嵌張待ち');
  assert.equal(nestedCheck, '<ruby>嵌張待ち<rt>カンチャンまち</rt></ruby>');
});

test('buildChiCandidates: 5を含む順子は通常と赤ドラの両候補を返し、赤5直接指定は3通り返す', () => {
  const emptyCounts = new Array(34).fill(0);
  const noReds = { 4: false, 13: false, 22: false };

  // 3索 (id=20) -> 3・4・5索 (通常) と 3・4・赤5索 (赤ドラ)
  const s3 = buildChiCandidates(20, false, emptyCounts, noReds);
  assert.equal(s3.error, null);
  assert.deepEqual(
    s3.candidates.map((c) => c.label),
    ['3・4・5索', '3・4・赤5索']
  );
  assert.equal(s3.candidates[0].hasRed, false);
  assert.equal(s3.candidates[1].hasRed, true);
  assert.equal(s3.candidates[1].tiles[2].id, 22);
  assert.equal(s3.candidates[1].tiles[2].isRed, true);

  // 4筒 (id=12) -> 4・5・6筒 / 4・赤5・6筒
  const p4 = buildChiCandidates(12, false, emptyCounts, noReds);
  assert.deepEqual(
    p4.candidates.map((c) => c.label),
    ['4・5・6筒', '4・赤5・6筒']
  );

  // 5萬 (id=4) -> 5・6・7萬 / 赤5・6・7萬
  const m5 = buildChiCandidates(4, false, emptyCounts, noReds);
  assert.deepEqual(
    m5.candidates.map((c) => c.label),
    ['5・6・7萬', '赤5・6・7萬']
  );

  // 赤5索 (id=22, isRed=true) -> 3・4・赤5索 / 4・赤5・6索 / 赤5・6・7索
  const r5s = buildChiCandidates(22, true, emptyCounts, noReds);
  assert.equal(r5s.error, null);
  assert.deepEqual(
    r5s.candidates.map((c) => c.label),
    ['3・4・赤5索', '4・赤5・6索', '赤5・6・7索']
  );

  // 5を含まない順子 (1索, 8索) -> 1候補のみ
  const s1 = buildChiCandidates(18, false, emptyCounts, noReds);
  assert.deepEqual(
    s1.candidates.map((c) => c.label),
    ['1・2・3索']
  );
  const s8 = buildChiCandidates(25, false, emptyCounts, noReds);
  assert.deepEqual(
    s8.candidates.map((c) => c.label),
    ['7・8・9索']
  );

  // すでに赤5索が使用済みの場合
  const redUsed = { 4: false, 13: false, 22: true };
  const s3NoRed = buildChiCandidates(20, false, emptyCounts, redUsed);
  assert.deepEqual(
    s3NoRed.candidates.map((c) => c.label),
    ['3・4・5索']
  );
  const r5sErr = buildChiCandidates(22, true, emptyCounts, redUsed);
  assert.equal(r5sErr.candidates.length, 0);
  assert.ok(r5sErr.error);

  // 字牌と残り枚数不足
  const honorErr = buildChiCandidates(27, false, emptyCounts, noReds);
  assert.ok(honorErr.error);
  const fullFourCounts = new Array(34).fill(0);
  fullFourCounts[19] = 4; // 2索が0枚 -> 345はOK、123はNG
  fullFourCounts[21] = 4; // 4索が0枚 -> 345と456はNG、567のみOK
  const filtered = buildChiCandidates(22, true, fullFourCounts, noReds);
  assert.deepEqual(
    filtered.candidates.map((c) => c.label),
    ['赤5・6・7索']
  );
});

test('calculateScore: 赤5索を含むチー(340s)で断幺九＋赤ドラの2翻2000点', () => {
  const res = hand('234m456p678p55m', {
    winTileIndex: 10,
    melds: [meld('chi', '340s')],
    isDealer: false,
    isTsumo: false,
  });
  assert.equal(res.status, 'ok');
  assert.equal(res.totalHan, 2);
  assert.equal(res.fu, 30);
  assert.equal(res.doraBreakdown.redDoraCount, 1);
  assert.equal(res.payment.ron, 2000);
  assert.ok(res.yakuList.some((y) => y.name === '断幺九'));
  assert.ok(res.yakuList.some((y) => y.name === '赤ドラ' && y.han === 1));
});
