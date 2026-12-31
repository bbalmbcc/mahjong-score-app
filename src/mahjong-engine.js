/**
 * 日本式リーチ麻雀 翻・符・点数計算エンジン
 * Tile IDs (0..33):
 *   0..8   : 1m..9m (萬子, id 4 = 5m / 赤5m=0m)
 *   9..17  : 1p..9p (筒子, id 13 = 5p / 赤5p=0p)
 *   18..26 : 1s..9s (索子, id 22 = 5s / 赤5s=0s)
 *   27..30 : 東(27), 南(28), 西(29), 北(30)
 *   31..33 : 白(31), 發(32), 中(33)
 */

export const WIND_NAMES = {
  27: '東',
  28: '南',
  29: '西',
  30: '北',
};

export const DRAGON_NAMES = {
  31: '白',
  32: '發',
  33: '中',
};

export const HONOR_NAMES = { ...WIND_NAMES, ...DRAGON_NAMES };

export const YAOCHUU_IDS = new Set([0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]);
export const TERMINAL_IDS = new Set([0, 8, 9, 17, 18, 26]);
export const GREEN_IDS = new Set([19, 20, 21, 23, 25, 32]); // 2s,3s,4s,6s,8s,發
export const RED_FIVE_IDS = { m: 4, p: 13, s: 22 };

export const DEFAULT_RULES = {
  kiriageMangan: false,
  openTanyao: true,
  doubleYakuman: true,
  kazoeYakuman: true,
  doubleWindPairFu: 4,
};

export const SUIT_LIST = ['m', 'p', 's', 'z'];

export function tileSuit(id) {
  if (id < 9) return 'm';
  if (id < 18) return 'p';
  if (id < 27) return 's';
  return 'z';
}

export function tileRank(id) {
  if (id >= 27) return id - 26; // 1..7
  return (id % 9) + 1; // 1..9
}

export function isHonor(id) {
  return id >= 27;
}

export function isTerminal(id) {
  return TERMINAL_IDS.has(id);
}

export function isYaochuu(id) {
  return YAOCHUU_IDS.has(id);
}

export function isSimple(id) {
  return id < 27 && !TERMINAL_IDS.has(id);
}

export function isDragon(id) {
  return id >= 31 && id <= 33;
}

export function isWind(id) {
  return id >= 27 && id <= 30;
}

export function isKanType(type) {
  return type === 'minkan' || type === 'ankan';
}

/**
 * 牌コード文字列（例: "1m", "0p", "5s", "7z"）を { id, isRed } に変換する
 */
export function parseTileCode(code) {
  if (typeof code !== 'string') return null;
  const trimmed = code.trim().toLowerCase();
  if (!trimmed) return null;

  // r5m 形式も許容
  const redMatch = trimmed.match(/^r5([mps])$/);
  if (redMatch) {
    return { id: RED_FIVE_IDS[redMatch[1]], isRed: true };
  }

  const m = trimmed.match(/^([0-9])([mpsz])$/);
  if (!m) return null;
  const num = Number(m[1]);
  const suit = m[2];
  if (suit === 'z') {
    if (num < 1 || num > 7) return null;
    return { id: 26 + num, isRed: false };
  }
  const offset = suit === 'm' ? 0 : suit === 'p' ? 9 : 18;
  if (num === 0) {
    return { id: offset + 4, isRed: true };
  }
  if (num < 1 || num > 9) return null;
  return { id: offset + (num - 1), isRed: false };
}

/**
 * { id, isRed } を MPSZ コード（例: "0m", "5m", "1z"）に変換する
 */
export function formatTileCode(tile) {
  const id = typeof tile === 'number' ? tile : tile.id;
  const isRed = typeof tile === 'number' ? false : Boolean(tile.isRed);
  const suit = tileSuit(id);
  const rank = tileRank(id);
  if (isRed && suit !== 'z' && rank === 5) {
    return `0${suit}`;
  }
  return `${rank}${suit}`;
}

/**
 * 複数牌の配列をコンパクトな MPSZ 表記へ変換
 */
export function formatTilesMpsz(tiles) {
  if (!tiles || tiles.length === 0) return '';
  let out = '';
  let buf = '';
  let prevSuit = null;
  for (const t of tiles) {
    const id = typeof t === 'number' ? t : t.id;
    const isRed = typeof t === 'number' ? false : Boolean(t.isRed);
    const suit = tileSuit(id);
    const rank = tileRank(id);
    if (prevSuit && suit !== prevSuit) {
      out += buf + prevSuit;
      buf = '';
    }
    buf += isRed && suit !== 'z' && rank === 5 ? '0' : String(rank);
    prevSuit = suit;
  }
  if (prevSuit) out += buf + prevSuit;
  return out;
}

/**
 * MPSZ 記法文字列（例: "123m456p789s55z0p"）を牌配列へパースする
 */
export function parseMpszString(str) {
  if (typeof str !== 'string') {
    return { tiles: [], error: '文字列を入力してください' };
  }
  const clean = str.replace(/\s+/g, '').toLowerCase();
  if (!clean) {
    return { tiles: [], error: '牌を入力してください' };
  }

  // r5 -> 0 に正規化
  const normalized = clean.replace(/r5/g, '0');
  const tiles = [];
  let digits = '';

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch >= '0' && ch <= '9') {
      digits += ch;
    } else if (ch === 'm' || ch === 'p' || ch === 's' || ch === 'z') {
      if (!digits) {
        return { tiles: [], error: `「${ch}」の前に数字がありません` };
      }
      for (const d of digits) {
        const parsed = parseTileCode(`${d}${ch}`);
        if (!parsed) {
          return { tiles: [], error: `無効な牌コード「${d}${ch}」が含まれています` };
        }
        tiles.push(parsed);
      }
      digits = '';
    } else {
      return { tiles: [], error: `使用できない文字「${ch}」が含まれています（m/p/s/z と数字を使用）` };
    }
  }

  if (digits.length > 0) {
    return { tiles: [], error: `末尾の「${digits}」にスート（m/p/s/z）が指定されていません` };
  }

  return { tiles, error: null };
}

/**
 * 日本語ラベル（例: "一萬", "赤五筒", "東", "白"）
 */
export function tileToJapanese(id, isRed = false) {
  if (id >= 27) return HONOR_NAMES[id] || '?';
  const kanjiNums = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const suitNames = { m: '萬', p: '筒', s: '索' };
  const prefix = isRed && tileRank(id) === 5 ? '赤' : '';
  return `${prefix}${kanjiNums[tileRank(id) - 1]}${suitNames[tileSuit(id)]}`;
}

export function tileShortLabel(id, isRed = false) {
  if (id >= 27) return HONOR_NAMES[id] || '?';
  const suitShort = { m: 'm', p: 'p', s: 's' };
  if (isRed && tileRank(id) === 5) return `赤5${suitShort[tileSuit(id)]}`;
  return `${tileRank(id)}${suitShort[tileSuit(id)]}`;
}

/**
 * チー候補（通常／赤ドラ5を含む順子バリエーション）を生成
 */
export function buildChiCandidates(id, isRed = false, handCounts = null, redUsedMap = null) {
  if (typeof id !== 'number' || id < 0 || id >= 27) {
    return { candidates: [], error: '字牌ではチーできません' };
  }
  const suitBase = Math.floor(id / 9) * 9;
  const fiveId = suitBase + 4;
  const suitName = { m: '萬', p: '筒', s: '索' }[tileSuit(id)];
  const redAlreadyUsed = Boolean(redUsedMap?.[fiveId]);

  const canBuildSeq = (startRank) => {
    if (startRank < 1 || startRank > 7) return false;
    const seqIds = [suitBase + startRank - 1, suitBase + startRank, suitBase + startRank + 1];
    return seqIds.every((sid) => (handCounts?.[sid] || 0) < 4);
  };

  const makeCandidate = (startRank, useRed) => {
    const seqIds = [suitBase + startRank - 1, suitBase + startRank, suitBase + startRank + 1];
    const hasRed = Boolean(useRed && seqIds.includes(fiveId));
    const tiles = seqIds.map((sid) => ({ id: sid, isRed: hasRed && sid === fiveId }));
    const label =
      seqIds.map((sid) => (hasRed && sid === fiveId ? '赤5' : String(tileRank(sid)))).join('・') +
      suitName;
    return {
      startRank,
      tiles,
      hasRed,
      label,
      badge: hasRed ? '赤ドラ' : '通常',
    };
  };

  if (isRed && tileRank(id) === 5) {
    if (redAlreadyUsed) {
      return { candidates: [], error: `${tileToJapanese(fiveId, true)}はすでに使用されています` };
    }
    const candidates = [3, 4, 5]
      .filter((sr) => canBuildSeq(sr))
      .map((sr) => makeCandidate(sr, true));
    if (candidates.length === 0) {
      return { candidates: [], error: 'この順子に必要な牌の残りが足りません' };
    }
    return { candidates, error: null };
  }

  let startRank = tileRank(id);
  if (startRank > 7) startRank = 7;
  if (!canBuildSeq(startRank)) {
    return { candidates: [], error: 'この順子に必要な牌の残りが足りません' };
  }
  const candidates = [makeCandidate(startRank, false)];
  const seqIds = [suitBase + startRank - 1, suitBase + startRank, suitBase + startRank + 1];
  if (seqIds.includes(fiveId) && !redAlreadyUsed) {
    candidates.push(makeCandidate(startRank, true));
  }
  return { candidates, error: null };
}

/**
 * ドラ表示牌IDから実際のドラ牌IDを返す（循環対応）
 */
export function nextDoraTile(indicatorId) {
  if (indicatorId < 27) {
    const base = Math.floor(indicatorId / 9) * 9;
    return base + ((indicatorId - base + 1) % 9);
  }
  if (indicatorId <= 30) {
    return indicatorId === 30 ? 27 : indicatorId + 1;
  }
  return indicatorId === 33 ? 31 : indicatorId + 1;
}

/**
 * 牌オブジェクト配列を正規化
 */
export function normalizeTile(t) {
  if (typeof t === 'number') return { id: t, isRed: false };
  if (typeof t === 'string') return parseTileCode(t);
  if (t && typeof t.id === 'number') return { id: t.id, isRed: Boolean(t.isRed) };
  return null;
}

export function sortTiles(tiles) {
  return [...tiles].sort((a, b) => {
    if (a.id !== b.id) return a.id - b.id;
    return (b.isRed ? 1 : 0) - (a.isRed ? 1 : 0);
  });
}

function makeCounts(tileList) {
  const counts = new Array(34).fill(0);
  for (const t of tileList) {
    if (t && t.id >= 0 && t.id < 34) counts[t.id]++;
  }
  return counts;
}

function ceil10(n) {
  return Math.ceil(n / 10) * 10;
}

function ceil100(n) {
  return Math.ceil(n / 100) * 100;
}

/**
 * 門前手牌（副露を除く）を 4-k 個の面子に分解する（順子/刻子）
 * 重複を避けるため常に最小の非ゼロ牌インデックスから消費する
 */
function decomposeMelds(counts, needed) {
  if (needed === 0) {
    return counts.every((c) => c === 0) ? [[]] : [];
  }
  let idx = -1;
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0) {
      idx = i;
      break;
    }
  }
  if (idx === -1) return [];

  const results = [];

  // 1) 刻子 (Koutsu)
  if (counts[idx] >= 3) {
    counts[idx] -= 3;
    const sub = decomposeMelds(counts, needed - 1);
    for (const rest of sub) {
      results.push([{ kind: 'koutsu', tiles: [idx, idx, idx], isOpen: false }, ...rest]);
    }
    counts[idx] += 3;
  }

  // 2) 順子 (Shuntsu) - 数牌かつ 1..7 のみ
  if (idx < 27 && idx % 9 <= 6 && counts[idx + 1] > 0 && counts[idx + 2] > 0) {
    counts[idx]--;
    counts[idx + 1]--;
    counts[idx + 2]--;
    const sub = decomposeMelds(counts, needed - 1);
    for (const rest of sub) {
      results.push([{ kind: 'shuntsu', tiles: [idx, idx + 1, idx + 2], isOpen: false }, ...rest]);
    }
    counts[idx]++;
    counts[idx + 1]++;
    counts[idx + 2]++;
  }

  return results;
}

function classifyShuntsuWait(tiles, winTileId) {
  const [a, b, c] = tiles;
  if (winTileId === b) return 'kanchan';
  if (winTileId === c && a % 9 === 0) return 'penchan'; // 12[3]
  if (winTileId === a && c % 9 === 8) return 'penchan'; // [7]89
  return 'ryanmen';
}

function isKokushiCounts(counts) {
  let pairs = 0;
  for (let i = 0; i < 34; i++) {
    if (!YAOCHUU_IDS.has(i)) {
      if (counts[i] !== 0) return false;
    } else {
      if (counts[i] === 0) return false;
      if (counts[i] === 2) pairs++;
      else if (counts[i] > 2) return false;
    }
  }
  return pairs === 1;
}

function isChiitoitsuCounts(counts) {
  let pairCount = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] === 2) pairCount++;
    else if (counts[i] !== 0) return false;
  }
  return pairCount === 7;
}

function canFormStandardHand(counts, neededMelds) {
  for (let i = 0; i < 34; i++) {
    if (counts[i] >= 2) {
      counts[i] -= 2;
      const decomps = decomposeMelds(counts, neededMelds);
      counts[i] += 2;
      if (decomps.length > 0) return true;
    }
  }
  return false;
}

/**
 * 13枚（副露×3 を含む）の手牌から聴牌の待ち牌一覧を返す
 */
export function findTenpaiWaits(closedTiles13, melds = []) {
  const normClosed = (closedTiles13 || []).map(normalizeTile).filter(Boolean);
  const normMelds = melds || [];
  if (normClosed.length + normMelds.length * 3 !== 13) {
    return [];
  }
  const allTiles = [
    ...normClosed,
    ...normMelds.flatMap((m) => (m.tiles || []).map(normalizeTile).filter(Boolean)),
  ];
  const totalCounts = makeCounts(allTiles);
  const closedCounts = makeCounts(normClosed);
  const isMenzen = normMelds.every((m) => m.type === 'ankan');
  const neededMelds = 4 - normMelds.length;

  const waits = [];
  for (let id = 0; id < 34; id++) {
    if (totalCounts[id] >= 4) continue;
    closedCounts[id]++;
    let isWin = false;
    if (isMenzen && normMelds.length === 0 && isKokushiCounts(closedCounts)) {
      isWin = true;
    } else if (isMenzen && normMelds.length === 0 && isChiitoitsuCounts(closedCounts)) {
      isWin = true;
    } else if (canFormStandardHand(closedCounts, neededMelds)) {
      isWin = true;
    }
    closedCounts[id]--;
    if (isWin) waits.push(id);
  }
  return waits;
}

function isYakuhaiTile(id, roundWind, seatWind) {
  return isDragon(id) || id === roundWind || id === seatWind;
}

function normalizeMeldInput(m) {
  const tiles = (m.tiles || []).map(normalizeTile).filter(Boolean);
  const ids = tiles.map((t) => t.id).sort((a, b) => a - b);
  let kind = 'koutsu';
  let isOpen = true;
  if (m.type === 'chi') {
    kind = 'shuntsu';
    isOpen = true;
  } else if (m.type === 'pon') {
    kind = 'koutsu';
    isOpen = true;
  } else if (m.type === 'minkan') {
    kind = 'kan';
    isOpen = true;
  } else if (m.type === 'ankan') {
    kind = 'kan';
    isOpen = false;
  }
  return {
    type: m.type,
    kind,
    tiles: ids,
    tileObjs: tiles,
    isOpen,
  };
}

function validateMeldShape(m) {
  if (!['chi', 'pon', 'minkan', 'ankan'].includes(m.type)) {
    return '副露種別が不正です';
  }
  const len = m.tiles.length;
  if (m.type === 'chi') {
    if (len !== 3) return 'チーは3枚で指定してください';
    const [a, b, c] = m.tiles;
    if (a >= 27 || b >= 27 || c >= 27) return '字牌でチーはできません';
    if (tileSuit(a) !== tileSuit(b) || tileSuit(b) !== tileSuit(c)) return 'チーは同じスートにしてください';
    if (b !== a + 1 || c !== b + 1) return 'チーは連続した数字にしてください';
  } else if (m.type === 'pon') {
    if (len !== 3 || m.tiles[0] !== m.tiles[1] || m.tiles[1] !== m.tiles[2]) {
      return 'ポンは同じ牌3枚で指定してください';
    }
  } else if (isKanType(m.type)) {
    if (len !== 4 || !m.tiles.every((id) => id === m.tiles[0])) {
      return '槓（カン）は同じ牌4枚で指定してください';
    }
  }
  return null;
}

/**
 * 1通りの和了解釈を評価して点数・翻・符・役・内訳を返す
 */
function evaluateInterpretation(interp, ctx) {
  const {
    allCounts,
    allTiles,
    winTileId,
    isDealer,
    isTsumo,
    isMenzen,
    roundWind,
    seatWind,
    flags,
    rules,
    doraInfo,
    openMelds,
  } = ctx;

  const activeRiichi = isMenzen && Boolean(flags.riichi || flags.doubleRiichi);
  const kanCount = openMelds.filter((m) => isKanType(m.type)).length;

  // --- 役満チェック ---
  const yakumanList = [];
  const addYakuman = (name, mult = 1, note = '') => {
    yakumanList.push({ name, han: 0, yakuman: mult, isDora: false, note });
  };

  if (flags.tenhou && isDealer && isTsumo && isMenzen && openMelds.length === 0) {
    addYakuman('天和', 1);
  }
  if (flags.chiihou && !isDealer && isTsumo && isMenzen && openMelds.length === 0) {
    addYakuman('地和', 1);
  }

  if (interp.form === 'kokushi') {
    if (interp.waitType === 'kokushi13') {
      addYakuman('国士無双十三面待ち', rules.doubleYakuman ? 2 : 1);
    } else {
      addYakuman('国士無双', 1);
    }
  }

  const allTileIds = allTiles.map((t) => t.id);
  const allAreHonors = allTileIds.every((id) => isHonor(id));
  const allAreTerminals = allTileIds.every((id) => isTerminal(id));
  const allAreYaochuu = allTileIds.every((id) => isYaochuu(id));
  const allAreGreen = allTileIds.every((id) => GREEN_IDS.has(id));

  if (allAreHonors) {
    addYakuman('字一色', 1);
  }

  if (interp.form === 'standard') {
    const allMentsu = interp.allMentsu; // { kind: 'shuntsu'|'koutsu'|'kan', tiles, isOpen, isRonCompleted? }
    const pairId = interp.pairId;

    // 暗刻数（暗槓を含む。ロンで完成した刻子は明刻扱い）
    const ankouCount = allMentsu.filter(
      (m) => (m.kind === 'koutsu' || m.kind === 'kan') && !m.isOpen
    ).length;

    if (ankouCount === 4) {
      if (interp.waitType === 'tanki') {
        addYakuman('四暗刻単騎', rules.doubleYakuman ? 2 : 1);
      } else {
        addYakuman('四暗刻', 1);
      }
    }

    // 三元牌
    const dragonTriplets = allMentsu.filter(
      (m) => (m.kind === 'koutsu' || m.kind === 'kan') && isDragon(m.tiles[0])
    ).length;
    if (dragonTriplets === 3) {
      addYakuman('大三元', 1);
    }

    // 風牌
    const windTriplets = allMentsu.filter(
      (m) => (m.kind === 'koutsu' || m.kind === 'kan') && isWind(m.tiles[0])
    ).length;
    if (windTriplets === 4) {
      addYakuman('大四喜', rules.doubleYakuman ? 2 : 1);
    } else if (windTriplets === 3 && isWind(pairId)) {
      addYakuman('小四喜', 1);
    }

    if (allAreGreen) {
      addYakuman('緑一色', 1);
    }
    if (allAreTerminals) {
      addYakuman('清老頭', 1);
    }
    if (kanCount === 4) {
      addYakuman('四槓子', 1);
    }

    // 九蓮宝燈（門前・清一色）
    if (isMenzen && openMelds.length === 0) {
      const suitsUsed = new Set(allTileIds.filter((id) => id < 27).map(tileSuit));
      const hasHonor = allTileIds.some((id) => id >= 27);
      if (!hasHonor && suitsUsed.size === 1) {
        const suit = [...suitsUsed][0];
        const base = suit === 'm' ? 0 : suit === 'p' ? 9 : 18;
        const need = [3, 1, 1, 1, 1, 1, 1, 1, 3];
        let isChuuren = true;
        for (let r = 0; r < 9; r++) {
          if (allCounts[base + r] < need[r]) {
            isChuuren = false;
            break;
          }
        }
        if (isChuuren) {
          let isPure = true;
          const withoutWin = allCounts.slice();
          withoutWin[winTileId]--;
          for (let r = 0; r < 9; r++) {
            if (withoutWin[base + r] !== need[r]) {
              isPure = false;
              break;
            }
          }
          if (isPure) {
            addYakuman('純正九蓮宝燈', rules.doubleYakuman ? 2 : 1);
          } else {
            addYakuman('九蓮宝燈', 1);
          }
        }
      }
    }
  }

  // --- 符計算（役満時でも参考値として算出） ---
  const fuBreakdown = [];
  let rawFu = 20;
  let finalFu = 20;
  let isPinfu = false;

  if (interp.form === 'standard') {
    const allMentsu = interp.allMentsu;
    const pairId = interp.pairId;
    const isAllShuntsu = allMentsu.every((m) => m.kind === 'shuntsu');
    const isValuelessPair = !isYakuhaiTile(pairId, roundWind, seatWind);
    isPinfu = isMenzen && isAllShuntsu && isValuelessPair && interp.waitType === 'ryanmen';
  }

  if (interp.form === 'chiitoitsu') {
    fuBreakdown.push({ label: '七対子（固定）', fu: 25 });
    rawFu = 25;
    finalFu = 25;
  } else if (interp.form === 'kokushi') {
    fuBreakdown.push({ label: '国士無双（符計算なし）', fu: 0 });
    rawFu = 0;
    finalFu = 0;
  } else if (isPinfu && isTsumo) {
    fuBreakdown.push({ label: '平和ツモ（固定）', fu: 20 });
    rawFu = 20;
    finalFu = 20;
  } else {
    fuBreakdown.push({ label: '副底（基本符）', fu: 20 });
    rawFu = 20;

    if (isMenzen && !isTsumo) {
      fuBreakdown.push({ label: '門前加符（ロン）', fu: 10 });
      rawFu += 10;
    } else if (isTsumo) {
      fuBreakdown.push({ label: 'ツモ符', fu: 2 });
      rawFu += 2;
    }

    for (const m of interp.allMentsu) {
      if (m.kind === 'shuntsu') continue;
      const yao = isYaochuu(m.tiles[0]);
      const name = tileToJapanese(m.tiles[0]);
      if (m.kind === 'kan') {
        const val = m.isOpen ? (yao ? 16 : 8) : (yao ? 32 : 16);
        const kindLabel = m.isOpen ? '明槓' : '暗槓';
        const rankLabel = yao ? '么九' : '中張';
        fuBreakdown.push({ label: `${kindLabel}（${name}・${rankLabel}）`, fu: val });
        rawFu += val;
      } else {
        const val = m.isOpen ? (yao ? 4 : 2) : (yao ? 8 : 4);
        const kindLabel = m.isOpen ? '明刻' : '暗刻';
        const rankLabel = yao ? '么九' : '中張';
        const extra = m.isRonCompleted ? '※ロン完成' : '';
        fuBreakdown.push({ label: `${kindLabel}（${name}・${rankLabel}${extra}）`, fu: val });
        rawFu += val;
      }
    }

    const pairId = interp.pairId;
    if (isDragon(pairId)) {
      fuBreakdown.push({ label: `雀頭（${DRAGON_NAMES[pairId]}）`, fu: 2 });
      rawFu += 2;
    } else if (pairId === roundWind && pairId === seatWind) {
      const val = rules.doubleWindPairFu === 2 ? 2 : 4;
      fuBreakdown.push({ label: `雀頭（連風牌 ${WIND_NAMES[pairId]}）`, fu: val });
      rawFu += val;
    } else if (pairId === roundWind) {
      fuBreakdown.push({ label: `雀頭（場風 ${WIND_NAMES[pairId]}）`, fu: 2 });
      rawFu += 2;
    } else if (pairId === seatWind) {
      fuBreakdown.push({ label: `雀頭（自風 ${WIND_NAMES[pairId]}）`, fu: 2 });
      rawFu += 2;
    }

    if (interp.waitType === 'kanchan') {
      fuBreakdown.push({ label: '嵌張待ち', fu: 2 });
      rawFu += 2;
    } else if (interp.waitType === 'penchan') {
      fuBreakdown.push({ label: '辺張待ち', fu: 2 });
      rawFu += 2;
    } else if (interp.waitType === 'tanki') {
      fuBreakdown.push({ label: '単騎待ち', fu: 2 });
      rawFu += 2;
    }

    // 喰い平和形ロン特例（副底20のみでロンした場合30符）
    if (!isMenzen && !isTsumo && rawFu === 20) {
      fuBreakdown.push({ label: '喰い平和形特例（ロン）', fu: 10 });
      rawFu += 10;
    }

    finalFu = ceil10(rawFu);
  }

  // --- 通常役の評価 ---
  let yakuList = [];
  let isYakuman = yakumanList.length > 0;
  let yakumanMult = yakumanList.reduce((acc, y) => acc + y.yakuman, 0);
  let yakuHan = 0;
  let doraHan = 0;

  if (isYakuman) {
    yakuList = yakumanList;
  } else {
    const addYaku = (name, han, note = '') => {
      if (han > 0) yakuList.push({ name, han, isDora: false, note });
    };

    // 状況役
    if (isMenzen && flags.doubleRiichi) {
      addYaku('ダブル立直', 2);
    } else if (isMenzen && flags.riichi) {
      addYaku('立直', 1);
    }
    if (activeRiichi && flags.ippatsu) {
      addYaku('一発', 1);
    }
    if (isMenzen && isTsumo) {
      addYaku('門前清自摸和', 1);
    }
    if (flags.rinshan && isTsumo && kanCount > 0) {
      addYaku('嶺上開花', 1);
    }
    if (flags.chankan && !isTsumo) {
      addYaku('槍槓', 1);
    }
    if (flags.haitei) {
      addYaku(isTsumo ? '海底摸月' : '河底撈魚', 1);
    }

    // 断幺九
    if (allTileIds.every((id) => isSimple(id)) && (isMenzen || rules.openTanyao)) {
      addYaku('断幺九', 1);
    }

    // 一色系
    const suitsUsed = new Set(allTileIds.filter((id) => id < 27).map(tileSuit));
    const hasHonor = allTileIds.some((id) => isHonor(id));
    if (suitsUsed.size === 1 && !hasHonor) {
      addYaku('清一色', isMenzen ? 6 : 5);
    } else if (suitsUsed.size === 1 && hasHonor) {
      addYaku('混一色', isMenzen ? 3 : 2);
    }

    if (interp.form === 'chiitoitsu') {
      addYaku('七対子', 2);
      if (allAreYaochuu && !allAreHonors && !allAreTerminals) {
        addYaku('混老頭', 2);
      }
    } else if (interp.form === 'standard') {
      const allMentsu = interp.allMentsu;
      const pairId = interp.pairId;
      const shuntsuList = allMentsu.filter((m) => m.kind === 'shuntsu');
      const koutsuList = allMentsu.filter((m) => m.kind === 'koutsu' || m.kind === 'kan');
      const ankouCount = koutsuList.filter((m) => !m.isOpen).length;

      if (isPinfu) {
        addYaku('平和', 1);
      }

      // 一盃口 / 二盃口
      if (isMenzen && shuntsuList.length >= 2) {
        const freq = new Map();
        for (const s of shuntsuList) {
          const key = s.tiles[0];
          freq.set(key, (freq.get(key) || 0) + 1);
        }
        let pairSeq = 0;
        for (const count of freq.values()) {
          pairSeq += Math.floor(count / 2);
        }
        if (pairSeq === 2) {
          addYaku('二盃口', 3);
        } else if (pairSeq === 1) {
          addYaku('一盃口', 1);
        }
      }

      // 対々和
      if (koutsuList.length === 4) {
        addYaku('対々和', 2);
      }

      // 三暗刻
      if (ankouCount === 3) {
        addYaku('三暗刻', 2);
      }

      // 三槓子
      if (kanCount === 3) {
        addYaku('三槓子', 2);
      }

      // 役牌
      for (const m of koutsuList) {
        const id = m.tiles[0];
        if (id === 31) addYaku('役牌・白', 1);
        if (id === 32) addYaku('役牌・發', 1);
        if (id === 33) addYaku('役牌・中', 1);
        if (id === roundWind) addYaku(`場風・${WIND_NAMES[roundWind]}`, 1);
        if (id === seatWind) addYaku(`自風・${WIND_NAMES[seatWind]}`, 1);
      }

      // 小三元
      const dragonTriplets = koutsuList.filter((m) => isDragon(m.tiles[0])).length;
      if (dragonTriplets === 2 && isDragon(pairId)) {
        addYaku('小三元', 2);
      }

      // 三色同順
      if (shuntsuList.length >= 3) {
        const ranksBySuit = { m: new Set(), p: new Set(), s: new Set() };
        for (const s of shuntsuList) {
          ranksBySuit[tileSuit(s.tiles[0])].add(tileRank(s.tiles[0]));
        }
        for (let r = 1; r <= 7; r++) {
          if (ranksBySuit.m.has(r) && ranksBySuit.p.has(r) && ranksBySuit.s.has(r)) {
            addYaku('三色同順', isMenzen ? 2 : 1);
            break;
          }
        }
      }

      // 三色同刻
      if (koutsuList.length >= 3) {
        const ranksBySuit = { m: new Set(), p: new Set(), s: new Set() };
        for (const k of koutsuList) {
          const id = k.tiles[0];
          if (id < 27) ranksBySuit[tileSuit(id)].add(tileRank(id));
        }
        for (let r = 1; r <= 9; r++) {
          if (ranksBySuit.m.has(r) && ranksBySuit.p.has(r) && ranksBySuit.s.has(r)) {
            addYaku('三色同刻', 2);
            break;
          }
        }
      }

      // 一気通貫
      if (shuntsuList.length >= 3) {
        for (const suit of ['m', 'p', 's']) {
          const has = (r) =>
            shuntsuList.some((s) => tileSuit(s.tiles[0]) === suit && tileRank(s.tiles[0]) === r);
          if (has(1) && has(4) && has(7)) {
            addYaku('一気通貫', isMenzen ? 2 : 1);
            break;
          }
        }
      }

      // 混老頭 / 純全帯幺九 / 混全帯幺九
      if (allAreYaochuu && !allAreHonors && !allAreTerminals) {
        addYaku('混老頭', 2);
      } else {
        const everyGroupHasTerminal =
          isTerminal(pairId) && allMentsu.every((m) => m.tiles.some((id) => isTerminal(id)));
        const everyGroupHasYaochuu =
          isYaochuu(pairId) && allMentsu.every((m) => m.tiles.some((id) => isYaochuu(id)));
        if (everyGroupHasTerminal && shuntsuList.length > 0) {
          addYaku('純全帯幺九', isMenzen ? 3 : 2);
        } else if (everyGroupHasYaochuu && hasHonor && shuntsuList.length > 0) {
          addYaku('混全帯幺九', isMenzen ? 2 : 1);
        }
      }
    }

    yakuHan = yakuList.reduce((acc, y) => acc + y.han, 0);

    // ドラ（役満以外のみ加算）
    if (doraInfo.doraCount > 0) {
      yakuList.push({ name: 'ドラ', han: doraInfo.doraCount, isDora: true, note: '' });
      doraHan += doraInfo.doraCount;
    }
    if (doraInfo.uraDoraCount > 0) {
      yakuList.push({ name: '裏ドラ', han: doraInfo.uraDoraCount, isDora: true, note: '' });
      doraHan += doraInfo.uraDoraCount;
    }
    if (doraInfo.redDoraCount > 0) {
      yakuList.push({ name: '赤ドラ', han: doraInfo.redDoraCount, isDora: true, note: '' });
      doraHan += doraInfo.redDoraCount;
    }
  }

  const totalHan = isYakuman ? 0 : yakuHan + doraHan;
  const hasYaku = isYakuman || yakuHan > 0;

  const pay = computePaymentFromHanFu({
    hasYaku,
    isYakuman,
    yakumanMult,
    totalHan,
    finalFu,
    isDealer,
    isTsumo,
    honba: 0,
    riichiSticks: 0,
    rules,
  });

  return {
    hasYaku,
    isYakuman,
    yakumanCount: yakumanMult,
    tier: pay.tier,
    basePoints: pay.basePoints,
    yakuHan,
    doraHan,
    totalHan,
    rawFu,
    fu: finalFu,
    fuBreakdown,
    yakuList,
    payment: {
      ron: pay.ron,
      tsumoAll: pay.tsumoAll,
      tsumoDealer: pay.tsumoDealer,
      tsumoChild: pay.tsumoChild,
      total: pay.total,
    },
    decomposition: {
      form: interp.form,
      pairId: interp.pairId ?? null,
      waitType: interp.waitType,
      allMentsu: interp.allMentsu || [],
      chiitoitsuPairs: interp.chiitoitsuPairs || [],
    },
  };
}

/**
 * 翻・符・役満倍率・親子・ツモ/ロンから基本点と支払い点数を計算する共通ヘルパー
 */
export function computePaymentFromHanFu({
  hasYaku,
  isYakuman,
  yakumanMult = 0,
  totalHan = 0,
  finalFu = 0,
  isDealer = false,
  isTsumo = false,
  honba = 0,
  riichiSticks = 0,
  rules = DEFAULT_RULES,
}) {
  const r = { ...DEFAULT_RULES, ...(rules || {}) };
  let tier = '';
  let basePoints = 0;

  if (hasYaku) {
    if (isYakuman) {
      basePoints = 8000 * yakumanMult;
      const multLabels = {
        1: '役満',
        2: 'ダブル役満',
        3: 'トリプル役満',
        4: '四倍役満',
        5: '五倍役満',
        6: '六倍役満',
      };
      tier = multLabels[yakumanMult] || `${yakumanMult}倍役満`;
    } else if (totalHan >= 13 && r.kazoeYakuman) {
      basePoints = 8000;
      tier = '数え役満';
    } else if (totalHan >= 11) {
      basePoints = 6000;
      tier = '三倍満';
    } else if (totalHan >= 8) {
      basePoints = 4000;
      tier = '倍満';
    } else if (totalHan >= 6) {
      basePoints = 3000;
      tier = '跳満';
    } else if (totalHan >= 5) {
      basePoints = 2000;
      tier = '満貫';
    } else if (
      r.kiriageMangan &&
      ((totalHan === 4 && finalFu === 30) || (totalHan === 3 && finalFu === 60))
    ) {
      basePoints = 2000;
      tier = '満貫（切り上げ）';
    } else {
      const calc = finalFu * Math.pow(2, 2 + totalHan);
      if (calc >= 2000) {
        basePoints = 2000;
        tier = '満貫';
      } else {
        basePoints = calc;
        tier = '';
      }
    }
  }

  let ron = 0;
  let tsumoAll = 0;
  let tsumoDealer = 0;
  let tsumoChild = 0;
  let total = 0;

  if (hasYaku) {
    if (isDealer) {
      if (isTsumo) {
        tsumoAll = ceil100(basePoints * 2);
        total = tsumoAll * 3;
      } else {
        ron = ceil100(basePoints * 6);
        total = ron;
      }
    } else {
      if (isTsumo) {
        tsumoChild = ceil100(basePoints);
        tsumoDealer = ceil100(basePoints * 2);
        total = tsumoChild * 2 + tsumoDealer;
      } else {
        ron = ceil100(basePoints * 4);
        total = ron;
      }
    }
  }

  const h = Math.max(0, Math.floor(Number(honba) || 0));
  const rs = Math.max(0, Math.floor(Number(riichiSticks) || 0));
  const honbaTotal = h * 300;
  const riichiTotal = rs * 1000;
  const totalWithExtras = hasYaku ? total + honbaTotal + riichiTotal : 0;

  return {
    tier,
    basePoints,
    ron,
    tsumoAll,
    tsumoDealer,
    tsumoChild,
    total,
    ronWithHonba: ron + (hasYaku && !isTsumo ? honbaTotal : 0),
    tsumoAllWithHonba: tsumoAll + (hasYaku && isTsumo && isDealer ? h * 100 : 0),
    tsumoDealerWithHonba: tsumoDealer + (hasYaku && isTsumo && !isDealer ? h * 100 : 0),
    tsumoChildWithHonba: tsumoChild + (hasYaku && isTsumo && !isDealer ? h * 100 : 0),
    honbaTotal,
    riichiTotal,
    totalWithExtras,
  };
}

function compareResults(a, b) {
  // 役あり > 役なし
  if (a.hasYaku !== b.hasYaku) return a.hasYaku ? 1 : -1;
  // 点数合計
  if (a.payment.total !== b.payment.total) return a.payment.total - b.payment.total;
  // 役満倍率
  if (a.yakumanCount !== b.yakumanCount) return a.yakumanCount - b.yakumanCount;
  // 翻数
  if (a.totalHan !== b.totalHan) return a.totalHan - b.totalHan;
  // 符
  if (a.fu !== b.fu) return a.fu - b.fu;
  // 見た目上わかりやすい待ちを優先
  if (a.decomposition.waitType === 'ryanmen' && b.decomposition.waitType !== 'ryanmen') return 1;
  if (b.decomposition.waitType === 'ryanmen' && a.decomposition.waitType !== 'ryanmen') return -1;
  return 0;
}

/**
 * メイン点数計算関数
 */
export function calculateScore(input) {
  const closedTiles = (input.closedTiles || []).map(normalizeTile).filter(Boolean);
  const rawMelds = (input.melds || []).map(normalizeMeldInput);
  const rules = { ...DEFAULT_RULES, ...(input.rules || {}) };
  const flags = {
    riichi: false,
    doubleRiichi: false,
    ippatsu: false,
    rinshan: false,
    chankan: false,
    haitei: false,
    tenhou: false,
    chiihou: false,
    ...(input.flags || {}),
  };

  const isDealer = Boolean(input.isDealer);
  const isTsumo = Boolean(input.isTsumo);
  const roundWind = input.roundWind ?? 27;
  const seatWind = isDealer ? 27 : (input.seatWind && input.seatWind !== 27 ? input.seatWind : 28);
  const honba = Math.max(0, Math.floor(Number(input.honba) || 0));
  const riichiSticks = Math.max(0, Math.floor(Number(input.riichiSticks) || 0));

  const effectiveCount = closedTiles.length + rawMelds.length * 3;
  const warnings = [];

  // 副露妥当性検証
  for (const m of rawMelds) {
    const err = validateMeldShape(m);
    if (err) {
      return { status: 'invalid', message: err, effectiveCount, waits: [], warnings };
    }
  }

  // 全手牌（副露含む）枚数チェック
  const allTiles = [
    ...closedTiles,
    ...rawMelds.flatMap((m) => m.tileObjs),
  ];
  const allCounts = makeCounts(allTiles);
  for (let id = 0; id < 34; id++) {
    if (allCounts[id] > 4) {
      return {
        status: 'invalid',
        message: `${tileToJapanese(id)}が5枚以上含まれています（最大4枚）`,
        effectiveCount,
        waits: [],
        warnings,
      };
    }
  }

  // 13枚時は聴牌待ち牌を計算して返す
  if (effectiveCount === 13) {
    const waits = findTenpaiWaits(closedTiles, input.melds || []);
    return {
      status: 'incomplete',
      message: waits.length > 0 ? '聴牌しています（あと1枚アガリ牌を入力）' : `あと1枚入力してください（現在13枚）`,
      effectiveCount,
      waits,
      warnings,
    };
  }

  if (effectiveCount !== 14) {
    const diff = 14 - effectiveCount;
    return {
      status: 'incomplete',
      message:
        diff > 0
          ? `あと${diff}枚入力してください（現在${effectiveCount}/14枚）`
          : `牌が${-diff}枚多すぎます（現在${effectiveCount}/14枚）`,
      effectiveCount,
      waits: [],
      warnings,
    };
  }

  // ドラ表示牌の枚数重複警告
  const doraIndicators = (input.doraIndicators || []).map((x) => (typeof x === 'number' ? x : normalizeTile(x)?.id)).filter((x) => typeof x === 'number' && x >= 0 && x < 34);
  const uraDoraIndicators = (input.uraDoraIndicators || []).map((x) => (typeof x === 'number' ? x : normalizeTile(x)?.id)).filter((x) => typeof x === 'number' && x >= 0 && x < 34);
  const doraMode = input.doraMode === 'manual' ? 'manual' : 'indicator';

  if (doraMode === 'indicator') {
    const totalWithInd = allCounts.slice();
    for (const id of doraIndicators) totalWithInd[id]++;
    for (const id of uraDoraIndicators) totalWithInd[id]++;
    for (let id = 0; id < 34; id++) {
      if (totalWithInd[id] > 4) {
        warnings.push(`${tileToJapanese(id)}が手牌とドラ表示牌の合計で${totalWithInd[id]}枚になっています`);
      }
    }
  }

  const isMenzen = rawMelds.every((m) => m.type === 'ankan');
  const activeRiichi = isMenzen && Boolean(flags.riichi || flags.doubleRiichi);
  const kanCount = rawMelds.filter((m) => isKanType(m.type)).length;

  if ((flags.riichi || flags.doubleRiichi) && !isMenzen) {
    warnings.push('副露（チー・ポン・明槓）があるため立直・ダブル立直は無効です');
  }
  if (flags.ippatsu && !activeRiichi) {
    warnings.push('立直またはダブル立直が有効な時のみ一発がカウントされます');
  }
  if (flags.rinshan && (kanCount === 0 || !isTsumo)) {
    warnings.push('嶺上開花は槓（カン）を含み、ツモ和了の時のみカウントされます');
  }
  if (flags.chankan && isTsumo) {
    warnings.push('槍槓はロン和了の時のみカウントされます');
  }
  if (flags.tenhou && (!isDealer || !isTsumo || !isMenzen || rawMelds.length > 0)) {
    warnings.push('天和は親・門前（鳴き・暗槓なし）・ツモ時のみ有効です');
  }
  if (flags.chiihou && (isDealer || !isTsumo || !isMenzen || rawMelds.length > 0)) {
    warnings.push('地和は子・門前（鳴き・暗槓なし）・ツモ時のみ有効です');
  }

  // ドラ内訳計算
  const autoRedCount = allTiles.filter((t) => t.isRed).length;
  let doraCount = 0;
  let uraDoraRawCount = 0;
  let uraDoraCount = 0;
  let redDoraCount = autoRedCount;
  let uraDoraIgnored = false;
  const doraMatches = [];
  const uraDoraMatches = [];

  if (doraMode === 'indicator') {
    for (const ind of doraIndicators) {
      const target = nextDoraTile(ind);
      const cnt = allCounts[target];
      doraCount += cnt;
      doraMatches.push({ indicatorId: ind, doraId: target, count: cnt });
    }
    for (const ind of uraDoraIndicators) {
      const target = nextDoraTile(ind);
      const cnt = allCounts[target];
      uraDoraRawCount += cnt;
      uraDoraMatches.push({ indicatorId: ind, doraId: target, count: cnt });
    }
    if (activeRiichi) {
      uraDoraCount = uraDoraRawCount;
    } else if (uraDoraIndicators.length > 0) {
      uraDoraIgnored = true;
    }
  } else {
    doraCount = Math.max(0, Math.floor(Number(input.manualDora) || 0));
    uraDoraRawCount = Math.max(0, Math.floor(Number(input.manualUraDora) || 0));
    if (activeRiichi) {
      uraDoraCount = uraDoraRawCount;
    } else if (uraDoraRawCount > 0) {
      uraDoraIgnored = true;
    }
    if (input.manualRedDora !== null && input.manualRedDora !== undefined && input.manualRedDora !== '') {
      redDoraCount = Math.max(0, Math.floor(Number(input.manualRedDora) || 0));
    }
  }

  if (uraDoraIgnored) {
    warnings.push('裏ドラは立直（またはダブル立直）時のみ加算されます');
  }

  const doraInfo = {
    mode: doraMode,
    doraCount,
    uraDoraCount,
    uraDoraRawCount,
    redDoraCount,
    autoRedCount,
    uraDoraIgnored,
    doraMatches,
    uraDoraMatches,
  };

  // 和了牌の決定
  let winTileIndex = Number.isInteger(input.winTileIndex) ? input.winTileIndex : closedTiles.length - 1;
  if (winTileIndex < 0 || winTileIndex >= closedTiles.length) {
    winTileIndex = closedTiles.length - 1;
  }
  const winTile = closedTiles[winTileIndex];
  const winTileId = winTile.id;

  const closedCounts = makeCounts(closedTiles);
  const neededMelds = 4 - rawMelds.length;
  const openMentsuNorm = rawMelds.map((m) => ({
    kind: m.kind,
    tiles: m.tiles,
    isOpen: m.isOpen,
    isDeclared: true,
    meldType: m.type,
  }));

  // 全ての有効な分解を列挙
  const interpretations = [];

  // 1) 国士無双
  if (isMenzen && rawMelds.length === 0 && isKokushiCounts(closedCounts)) {
    const withoutWin = closedCounts.slice();
    withoutWin[winTileId]--;
    const is13Wait = [...YAOCHUU_IDS].every((id) => withoutWin[id] === 1);
    interpretations.push({
      form: 'kokushi',
      waitType: is13Wait ? 'kokushi13' : 'kokushi',
    });
  }

  // 2) 七対子
  if (isMenzen && rawMelds.length === 0 && isChiitoitsuCounts(closedCounts)) {
    const pairs = [];
    for (let id = 0; id < 34; id++) {
      if (closedCounts[id] === 2) pairs.push(id);
    }
    interpretations.push({
      form: 'chiitoitsu',
      waitType: 'tanki',
      chiitoitsuPairs: pairs,
    });
  }

  // 3) 通常形（4面子 + 1雀頭）
  for (let pairId = 0; pairId < 34; pairId++) {
    if (closedCounts[pairId] < 2) continue;
    closedCounts[pairId] -= 2;
    const closedDecomps = decomposeMelds(closedCounts, neededMelds);
    closedCounts[pairId] += 2;

    for (const closedMentsu of closedDecomps) {
      const seenWaitKey = new Set();

      // (a) 雀頭単騎
      if (pairId === winTileId) {
        const key = `pair:${pairId}`;
        if (!seenWaitKey.has(key)) {
          seenWaitKey.add(key);
          interpretations.push({
            form: 'standard',
            pairId,
            waitType: 'tanki',
            allMentsu: [...closedMentsu.map((m) => ({ ...m })), ...openMentsuNorm],
          });
        }
      }

      // (b) 門前面子で和了
      for (let i = 0; i < closedMentsu.length; i++) {
        const target = closedMentsu[i];
        if (!target.tiles.includes(winTileId)) continue;

        if (target.kind === 'koutsu') {
          const key = `koutsu:${target.tiles[0]}`;
          if (seenWaitKey.has(key)) continue;
          seenWaitKey.add(key);
          const copy = closedMentsu.map((m, idx) =>
            idx === i
              ? {
                  ...m,
                  isOpen: !isTsumo, // ロン時は明刻扱い
                  isRonCompleted: !isTsumo,
                }
              : { ...m }
          );
          interpretations.push({
            form: 'standard',
            pairId,
            waitType: 'shanpon',
            allMentsu: [...copy, ...openMentsuNorm],
          });
        } else if (target.kind === 'shuntsu') {
          const waitType = classifyShuntsuWait(target.tiles, winTileId);
          const key = `shuntsu:${target.tiles[0]}:${waitType}`;
          if (seenWaitKey.has(key)) continue;
          seenWaitKey.add(key);
          const copy = closedMentsu.map((m, idx) =>
            idx === i ? { ...m, isWinGroup: true } : { ...m }
          );
          interpretations.push({
            form: 'standard',
            pairId,
            waitType,
            allMentsu: [...copy, ...openMentsuNorm],
          });
        }
      }
    }
  }

  if (interpretations.length === 0) {
    return {
      status: 'not_winning',
      message: '和了形（4面子1雀頭・七対子・国士無双）になっていません',
      effectiveCount,
      waits: [],
      warnings,
      doraBreakdown: doraInfo,
    };
  }

  const evalCtx = {
    allCounts,
    allTiles,
    winTileId,
    isDealer,
    isTsumo,
    isMenzen,
    roundWind,
    seatWind,
    flags,
    rules,
    doraInfo,
    openMelds: rawMelds,
  };

  let best = null;
  for (const interp of interpretations) {
    const res = evaluateInterpretation(interp, evalCtx);
    if (!best || compareResults(res, best) > 0) {
      best = res;
    }
  }

  const honbaTotal = honba * 300;
  const riichiTotal = riichiSticks * 1000;
  const totalWithExtras = best.hasYaku ? best.payment.total + honbaTotal + riichiTotal : 0;

  return {
    status: best.hasYaku ? 'ok' : 'no_yaku',
    message: best.hasYaku ? '' : '和了形ですが、役がありません（ドラのみでは和了できません）',
    effectiveCount,
    isDealer,
    isTsumo,
    isMenzen,
    roundWind,
    seatWind,
    winTile,
    winTileIndex,
    honba,
    riichiSticks,
    ...best,
    payment: {
      ...best.payment,
      ronWithHonba: best.payment.ron + (best.hasYaku && !isTsumo ? honbaTotal : 0),
      tsumoAllWithHonba: best.payment.tsumoAll + (best.hasYaku && isTsumo && isDealer ? honba * 100 : 0),
      tsumoDealerWithHonba: best.payment.tsumoDealer + (best.hasYaku && isTsumo && !isDealer ? honba * 100 : 0),
      tsumoChildWithHonba: best.payment.tsumoChild + (best.hasYaku && isTsumo && !isDealer ? honba * 100 : 0),
      honbaTotal,
      riichiTotal,
      totalWithExtras,
    },
    doraBreakdown: doraInfo,
    warnings,
  };
}

export const DEFAULT_FU_PARTS = {
  wait: 'ryanmen', // 'ryanmen' | 'bad'
  pair: 'none', // 'none' | 'yakuhai' | 'double_wind'
  minkouSimple: 0,
  minkouYaochuu: 0,
  ankouSimple: 0,
  ankouYaochuu: 0,
  minkanSimple: 0,
  minkanYaochuu: 0,
  ankanSimple: 0,
  ankanYaochuu: 0,
};

export const YAKU_CATALOG = [
  // 1翻
  { id: 'riichi', name: '立直', group: '1han', closedHan: 1, openHan: 0, menzenOnly: true, flagKey: 'riichi', conflicts: ['doubleRiichi', 'tenhou', 'chiihou'] },
  { id: 'ippatsu', name: '一発', group: '1han', closedHan: 1, openHan: 0, menzenOnly: true, requiresRiichi: true, flagKey: 'ippatsu', conflicts: ['tenhou', 'chiihou'] },
  { id: 'menzen_tsumo', name: '門前清自摸和', group: '1han', closedHan: 1, openHan: 0, menzenOnly: true, tsumoOnly: true, conflicts: [] },
  { id: 'pinfu', name: '平和', group: '1han', closedHan: 1, openHan: 0, menzenOnly: true, conflicts: ['chiitoitsu', 'toitoi', 'sanankou', 'sanshoku_doukou', 'sankantsu', 'shousangen', 'honroutou'] },
  { id: 'tanyao', name: '断幺九', group: '1han', closedHan: 1, openHan: 1, isOpenTanyao: true, conflicts: ['chanta', 'junchan', 'honroutou', 'yakuhai_round', 'yakuhai_seat', 'yakuhai_haku', 'yakuhai_hatsu', 'yakuhai_chun', 'shousangen'] },
  { id: 'iipeikou', name: '一盃口', group: '1han', closedHan: 1, openHan: 0, menzenOnly: true, conflicts: ['ryanpeikou', 'chiitoitsu', 'toitoi', 'honroutou'] },
  { id: 'yakuhai_round', name: '場風牌', group: '1han', closedHan: 1, openHan: 1, conflicts: ['tanyao'] },
  { id: 'yakuhai_seat', name: '自風牌', group: '1han', closedHan: 1, openHan: 1, conflicts: ['tanyao'] },
  { id: 'yakuhai_haku', name: '役牌・白', group: '1han', closedHan: 1, openHan: 1, conflicts: ['tanyao'] },
  { id: 'yakuhai_hatsu', name: '役牌・發', group: '1han', closedHan: 1, openHan: 1, conflicts: ['tanyao'] },
  { id: 'yakuhai_chun', name: '役牌・中', group: '1han', closedHan: 1, openHan: 1, conflicts: ['tanyao'] },
  { id: 'rinshan', name: '嶺上開花', group: '1han', closedHan: 1, openHan: 1, tsumoOnly: true, flagKey: 'rinshan', conflicts: ['chankan', 'tenhou', 'chiihou'] },
  { id: 'chankan', name: '槍槓', group: '1han', closedHan: 1, openHan: 1, ronOnly: true, flagKey: 'chankan', conflicts: ['rinshan', 'tenhou', 'chiihou'] },
  { id: 'haitei', name: '海底摸月 / 河底撈魚', group: '1han', closedHan: 1, openHan: 1, flagKey: 'haitei', conflicts: ['tenhou', 'chiihou'] },

  // 2翻
  { id: 'doubleRiichi', name: 'ダブル立直', group: '2han', closedHan: 2, openHan: 0, menzenOnly: true, flagKey: 'doubleRiichi', conflicts: ['riichi', 'tenhou', 'chiihou'] },
  { id: 'chiitoitsu', name: '七対子', group: '2han', closedHan: 2, openHan: 0, menzenOnly: true, fixedFu: 25, conflicts: ['pinfu', 'iipeikou', 'ryanpeikou', 'toitoi', 'sanankou', 'sanshoku_doujun', 'ittsuu', 'chanta', 'junchan', 'sanshoku_doukou', 'sankantsu', 'shousangen'] },
  { id: 'toitoi', name: '対々和', group: '2han', closedHan: 2, openHan: 2, conflicts: ['pinfu', 'chiitoitsu', 'iipeikou', 'ryanpeikou', 'sanshoku_doujun', 'ittsuu', 'chanta', 'junchan'] },
  { id: 'sanankou', name: '三暗刻', group: '2han', closedHan: 2, openHan: 2, conflicts: ['pinfu', 'chiitoitsu'] },
  { id: 'sanshoku_doujun', name: '三色同順', group: '2han', closedHan: 2, openHan: 1, conflicts: ['chiitoitsu', 'toitoi', 'honroutou'] },
  { id: 'ittsuu', name: '一気通貫', group: '2han', closedHan: 2, openHan: 1, conflicts: ['chiitoitsu', 'toitoi', 'honroutou'] },
  { id: 'chanta', name: '混全帯幺九', group: '2han', closedHan: 2, openHan: 1, conflicts: ['tanyao', 'junchan', 'honroutou', 'chiitoitsu', 'toitoi'] },
  { id: 'sanshoku_doukou', name: '三色同刻', group: '2han', closedHan: 2, openHan: 2, conflicts: ['pinfu', 'chiitoitsu'] },
  { id: 'sankantsu', name: '三槓子', group: '2han', closedHan: 2, openHan: 2, conflicts: ['pinfu', 'chiitoitsu'] },
  { id: 'shousangen', name: '小三元', group: '2han', closedHan: 2, openHan: 2, conflicts: ['pinfu', 'chiitoitsu', 'tanyao'] },
  { id: 'honroutou', name: '混老頭', group: '2han', closedHan: 2, openHan: 2, conflicts: ['tanyao', 'pinfu', 'chanta', 'junchan', 'iipeikou', 'ryanpeikou', 'sanshoku_doujun', 'ittsuu'] },

  // 3翻・6翻
  { id: 'honitsu', name: '混一色', group: '3han6han', closedHan: 3, openHan: 2, conflicts: ['chinitsu'] },
  { id: 'junchan', name: '純全帯幺九', group: '3han6han', closedHan: 3, openHan: 2, conflicts: ['tanyao', 'chanta', 'honroutou', 'chiitoitsu', 'toitoi'] },
  { id: 'ryanpeikou', name: '二盃口', group: '3han6han', closedHan: 3, openHan: 0, menzenOnly: true, conflicts: ['iipeikou', 'chiitoitsu', 'toitoi', 'honroutou'] },
  { id: 'chinitsu', name: '清一色', group: '3han6han', closedHan: 6, openHan: 5, conflicts: ['honitsu'] },

  // 役満
  { id: 'kokushi', name: '国士無双', group: 'yakuman', yakuman: 1, menzenOnly: true, conflicts: ['kokushi13'] },
  { id: 'kokushi13', name: '国士無双十三面待ち', group: 'yakuman', yakuman: 2, doubleEligible: true, menzenOnly: true, conflicts: ['kokushi'] },
  { id: 'suuankou', name: '四暗刻', group: 'yakuman', yakuman: 1, menzenOnly: true, conflicts: ['suuankou_tanki'] },
  { id: 'suuankou_tanki', name: '四暗刻単騎', group: 'yakuman', yakuman: 2, doubleEligible: true, menzenOnly: true, conflicts: ['suuankou'] },
  { id: 'daisangen', name: '大三元', group: 'yakuman', yakuman: 1, conflicts: [] },
  { id: 'tsuuiisou', name: '字一色', group: 'yakuman', yakuman: 1, conflicts: [] },
  { id: 'ryuuiisou', name: '緑一色', group: 'yakuman', yakuman: 1, conflicts: [] },
  { id: 'chinroutou', name: '清老頭', group: 'yakuman', yakuman: 1, conflicts: [] },
  { id: 'shousuushii', name: '小四喜', group: 'yakuman', yakuman: 1, conflicts: ['daisuushii'] },
  { id: 'daisuushii', name: '大四喜', group: 'yakuman', yakuman: 2, doubleEligible: true, conflicts: ['shousuushii'] },
  { id: 'suukantsu', name: '四槓子', group: 'yakuman', yakuman: 1, conflicts: [] },
  { id: 'chuuren', name: '九蓮宝燈', group: 'yakuman', yakuman: 1, menzenOnly: true, conflicts: ['chuuren_pure'] },
  { id: 'chuuren_pure', name: '純正九蓮宝燈', group: 'yakuman', yakuman: 2, doubleEligible: true, menzenOnly: true, conflicts: ['chuuren'] },
  { id: 'tenhou', name: '天和', group: 'yakuman', yakuman: 1, menzenOnly: true, dealerOnly: true, tsumoOnly: true, flagKey: 'tenhou', conflicts: ['chiihou', 'riichi', 'doubleRiichi', 'ippatsu', 'rinshan', 'chankan', 'haitei'] },
  { id: 'chiihou', name: '地和', group: 'yakuman', yakuman: 1, menzenOnly: true, childOnly: true, tsumoOnly: true, flagKey: 'chiihou', conflicts: ['tenhou', 'riichi', 'doubleRiichi', 'ippatsu', 'rinshan', 'chankan', 'haitei'] },
];

export const YAKU_BY_ID = new Map(YAKU_CATALOG.map((y) => [y.id, y]));

export function getYakuDisplayName(yaku, { isTsumo = false, roundWind = 27, seatWind = 28 } = {}) {
  if (yaku.id === 'yakuhai_round') return `場風・${WIND_NAMES[roundWind] || '東'}`;
  if (yaku.id === 'yakuhai_seat') return `自風・${WIND_NAMES[seatWind] || '南'}`;
  if (yaku.id === 'haitei') return isTsumo ? '海底摸月' : '河底撈魚';
  return yaku.name;
}

export function getYakuEffectiveHan(yaku, isMenzen, rules = DEFAULT_RULES) {
  if (yaku.yakuman) {
    if (yaku.doubleEligible) return rules.doubleYakuman ? 2 : 1;
    return yaku.yakuman;
  }
  if (yaku.isOpenTanyao && !isMenzen && !rules.openTanyao) return 0;
  return isMenzen ? yaku.closedHan : yaku.openHan;
}

/**
 * 役選択モードの点数計算（手牌なし・役選択＋符内訳/直接指定＋ドラ枚数）
 */
export function calculateScoreFromYaku(input = {}) {
  const rules = { ...DEFAULT_RULES, ...(input.rules || {}) };
  const isMenzen = input.isMenzen !== false;
  const isDealer = Boolean(input.isDealer);
  const isTsumo = Boolean(input.isTsumo);
  const roundWind = input.roundWind ?? 27;
  const seatWind = isDealer ? 27 : (input.seatWind && input.seatWind !== 27 ? input.seatWind : 28);
  const honba = Math.max(0, Math.floor(Number(input.honba) || 0));
  const riichiSticks = Math.max(0, Math.floor(Number(input.riichiSticks) || 0));
  const fuMode = input.fuMode === 'manual' ? 'manual' : 'auto';
  const manualFu = Math.max(20, Math.min(110, Math.floor(Number(input.manualFu) || 30)));
  const fuParts = { ...DEFAULT_FU_PARTS, ...(input.fuParts || {}) };

  const selectedSet = new Set(Array.isArray(input.selectedYaku) ? input.selectedYaku : []);
  const warnings = [];

  const activeRiichi = isMenzen && (selectedSet.has('riichi') || selectedSet.has('doubleRiichi'));
  const rawDora = Math.max(0, Math.floor(Number(input.doraCount) || 0));
  const rawUra = Math.max(0, Math.floor(Number(input.uraDoraCount) || 0));
  const rawRed = Math.max(0, Math.floor(Number(input.redDoraCount) || 0));
  const uraDoraIgnored = rawUra > 0 && !activeRiichi;
  const uraDoraCount = activeRiichi ? rawUra : 0;

  if (uraDoraIgnored) {
    warnings.push('裏ドラは立直（またはダブル立直）時のみ加算されます');
  }

  // 成立する役を抽出（門前・ツモ・ロン・親子・ルール制約を反映）
  const activeRegular = [];
  const activeYakuman = [];

  for (const yaku of YAKU_CATALOG) {
    if (!selectedSet.has(yaku.id)) continue;
    if (yaku.menzenOnly && !isMenzen) continue;
    if (yaku.tsumoOnly && !isTsumo) continue;
    if (yaku.ronOnly && isTsumo) continue;
    if (yaku.dealerOnly && !isDealer) continue;
    if (yaku.childOnly && isDealer) continue;
    if (yaku.requiresRiichi && !activeRiichi) continue;

    const eff = getYakuEffectiveHan(yaku, isMenzen, rules);
    if (eff <= 0) continue;

    const name = getYakuDisplayName(yaku, { isTsumo, roundWind, seatWind });
    if (yaku.yakuman) {
      activeYakuman.push({ name, han: 0, yakuman: eff, isDora: false, note: '' });
    } else {
      activeRegular.push({ name, han: eff, isDora: false, note: '' });
    }
  }

  if (selectedSet.has('shousangen') && activeYakuman.length === 0) {
    const dragonCount = ['yakuhai_haku', 'yakuhai_hatsu', 'yakuhai_chun'].filter((id) =>
      selectedSet.has(id)
    ).length;
    if (dragonCount < 2) {
      warnings.push('小三元成立時は役牌（三元牌2種）もあわせて選択してください');
    }
  }

  const isYakuman = activeYakuman.length > 0;
  const yakumanMult = activeYakuman.reduce((acc, y) => acc + y.yakuman, 0);
  const yakuList = isYakuman ? [...activeYakuman] : [...activeRegular];
  const yakuHan = isYakuman ? 0 : activeRegular.reduce((acc, y) => acc + y.han, 0);

  let doraHan = 0;
  if (!isYakuman) {
    if (rawDora > 0) {
      yakuList.push({ name: 'ドラ', han: rawDora, isDora: true, note: '' });
      doraHan += rawDora;
    }
    if (uraDoraCount > 0) {
      yakuList.push({ name: '裏ドラ', han: uraDoraCount, isDora: true, note: '' });
      doraHan += uraDoraCount;
    }
    if (rawRed > 0) {
      yakuList.push({ name: '赤ドラ', han: rawRed, isDora: true, note: '' });
      doraHan += rawRed;
    }
  }

  const totalHan = isYakuman ? 0 : yakuHan + doraHan;
  const hasYaku = isYakuman || yakuHan > 0;

  // --- 符計算 ---
  const fuBreakdown = [];
  let rawFu = 0;
  let finalFu = 0;
  let fuLockedReason = '';

  const hasChiitoi = isMenzen && selectedSet.has('chiitoitsu');
  const hasPinfu = isMenzen && selectedSet.has('pinfu');

  if (isYakuman) {
    fuBreakdown.push({ label: '役満（符計算なし）', fu: 0 });
    fuLockedReason = '役満は符計算を行いません';
    rawFu = 0;
    finalFu = 0;
  } else if (hasChiitoi) {
    fuBreakdown.push({ label: '七対子（固定）', fu: 25 });
    fuLockedReason = '七対子は25符固定です';
    rawFu = 25;
    finalFu = 25;
  } else if (hasPinfu && isTsumo) {
    fuBreakdown.push({ label: '平和ツモ（固定）', fu: 20 });
    fuLockedReason = '平和ツモは20符固定です';
    rawFu = 20;
    finalFu = 20;
  } else if (hasPinfu && !isTsumo) {
    fuBreakdown.push({ label: '副底（基本符）', fu: 20 });
    fuBreakdown.push({ label: '門前加符（ロン）', fu: 10 });
    fuLockedReason = '平和ロンは30符固定です';
    rawFu = 30;
    finalFu = 30;
  } else if (fuMode === 'manual') {
    fuBreakdown.push({ label: '符を手動指定', fu: manualFu });
    rawFu = manualFu;
    finalFu = manualFu;
  } else {
    fuBreakdown.push({ label: '副底（基本符）', fu: 20 });
    rawFu = 20;

    if (isMenzen && !isTsumo) {
      fuBreakdown.push({ label: '門前加符（ロン）', fu: 10 });
      rawFu += 10;
    } else if (isTsumo) {
      fuBreakdown.push({ label: 'ツモ符', fu: 2 });
      rawFu += 2;
    }

    const meldDefs = [
      { key: 'minkouSimple', label: '明刻（中張）', unit: 2 },
      { key: 'minkouYaochuu', label: '明刻（么九）', unit: 4 },
      { key: 'ankouSimple', label: '暗刻（中張）', unit: 4 },
      { key: 'ankouYaochuu', label: '暗刻（么九）', unit: 8 },
      { key: 'minkanSimple', label: '明槓（中張）', unit: 8 },
      { key: 'minkanYaochuu', label: '明槓（么九）', unit: 16 },
      { key: 'ankanSimple', label: '暗槓（中張）', unit: 16 },
      { key: 'ankanYaochuu', label: '暗槓（么九）', unit: 32 },
    ];
    for (const def of meldDefs) {
      const cnt = Math.max(0, Math.min(4, Math.floor(Number(fuParts[def.key]) || 0)));
      if (cnt > 0) {
        const subFu = cnt * def.unit;
        fuBreakdown.push({ label: cnt === 1 ? def.label : `${def.label} ×${cnt}`, fu: subFu });
        rawFu += subFu;
      }
    }

    if (fuParts.pair === 'double_wind') {
      const val = rules.doubleWindPairFu === 2 ? 2 : 4;
      fuBreakdown.push({ label: '雀頭（連風牌）', fu: val });
      rawFu += val;
    } else if (fuParts.pair === 'yakuhai') {
      fuBreakdown.push({ label: '雀頭（役牌）', fu: 2 });
      rawFu += 2;
    }

    if (fuParts.wait === 'bad') {
      fuBreakdown.push({ label: '嵌張・辺張・単騎待ち', fu: 2 });
      rawFu += 2;
    }

    if (!isMenzen && !isTsumo && rawFu === 20) {
      fuBreakdown.push({ label: '喰い平和形特例（ロン）', fu: 10 });
      rawFu += 10;
    }

    finalFu = ceil10(rawFu);
  }

  const pay = computePaymentFromHanFu({
    hasYaku,
    isYakuman,
    yakumanMult,
    totalHan,
    finalFu,
    isDealer,
    isTsumo,
    honba,
    riichiSticks,
    rules,
  });

  const doraBreakdown = {
    mode: 'manual',
    doraCount: rawDora,
    uraDoraCount,
    uraDoraRawCount: rawUra,
    redDoraCount: rawRed,
    autoRedCount: rawRed,
    uraDoraIgnored,
    doraMatches: [],
    uraDoraMatches: [],
  };

  return {
    status: hasYaku ? 'ok' : 'no_yaku',
    message: hasYaku ? '' : '役が選択されていません（1つ以上選択してください。ドラのみでは和了できません）',
    effectiveCount: 14,
    isDealer,
    isTsumo,
    isMenzen,
    roundWind,
    seatWind,
    honba,
    riichiSticks,
    hasYaku,
    isYakuman,
    yakumanCount: yakumanMult,
    tier: pay.tier,
    basePoints: pay.basePoints,
    yakuHan,
    doraHan,
    totalHan,
    rawFu,
    fu: finalFu,
    fuBreakdown,
    fuLockedReason,
    yakuList,
    payment: {
      ron: pay.ron,
      tsumoAll: pay.tsumoAll,
      tsumoDealer: pay.tsumoDealer,
      tsumoChild: pay.tsumoChild,
      total: pay.total,
      ronWithHonba: pay.ronWithHonba,
      tsumoAllWithHonba: pay.tsumoAllWithHonba,
      tsumoDealerWithHonba: pay.tsumoDealerWithHonba,
      tsumoChildWithHonba: pay.tsumoChildWithHonba,
      honbaTotal: pay.honbaTotal,
      riichiTotal: pay.riichiTotal,
      totalWithExtras: pay.totalWithExtras,
    },
    decomposition: {
      form: 'yaku_only',
    },
    doraBreakdown,
    warnings,
  };
}
