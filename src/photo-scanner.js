/**
 * 麻雀牌 写真認識モジュール (2D セグメンテーション + 物理/デジタル二重プロトタイプ分類)
 * 1) 内蔵オフライン Canvas CV エンジン（連結成分領域検出 → 2D 白余白シーム分割 → 二重プロトタイプ分類）
 * 2) 動作テスト用リアル合成サンプル卓写真ジェネレータ
 * 3) オプション Gemini Vision API (gemini-helium) モード（失敗時はオフライン解析へフォールバック）
 */
import { drawTileOnCanvas, getAllTileOptions } from './tile-svg.js';
import { parseMpszString, parseTileCode, formatTileCode } from './mahjong-engine.js';
import {
  PHYSICAL_PROTO_W,
  PHYSICAL_PROTO_H,
  PHYSICAL_PROTOS_B64,
} from './physical-prototypes.js';

const FEAT_W = PHYSICAL_PROTO_W; // 14
const FEAT_H = PHYSICAL_PROTO_H; // 18
const MAX_DETECTED_TILES = 42;

let cachedPhysicalProtos = null;
let cachedDigitalProtos = null;

export const SAMPLE_PHOTO_PRESETS = [
  {
    id: 'pinfu_tanyao_red',
    label: 'サンプル1: 平和・断幺・赤ドラ',
    mpsz: '234m067p345s678s44p',
    doraIndicators: [3], // 4m -> 5m
    hint: '14枚（赤五筒あり）',
  },
  {
    id: 'honitsu_chun',
    label: 'サンプル2: 混一色・役牌（中）',
    mpsz: '123m456m789m777z22m',
    doraIndicators: [1], // 2m -> 3m
    hint: '14枚（萬子＋中）',
  },
  {
    id: 'kokushi',
    label: 'サンプル3: 国士無双',
    mpsz: '19m19p19s1234567z1m',
    doraIndicators: [26], // 9s -> 1s
    hint: '14枚（役満）',
  },
];

function lumaOf(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function isMatColor(r, g, b) {
  const isGreenFelt = g - r > 16 && g - b > 6;
  // 暗い紺色の筒子インク（b<95）を青いマットと誤判定しないよう明度・彩度条件を厳密化
  const isBlueFelt = b > 105 && b - r > 38 && b - g > 22;
  return isGreenFelt || isBlueFelt;
}

function isIvoryPixel(r, g, b) {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = lumaOf(r, g, b);
  const sat = mx > 0 ? (mx - mn) / mx : 0;
  return l > 138 && sat < 0.30 && !isMatColor(r, g, b);
}

function extractDualFeatures(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  const n = width * height;

  const rs = new Float32Array(n);
  const gs = new Float32Array(n);
  const bs = new Float32Array(n);
  const lumas = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    rs[i] = r;
    gs[i] = g;
    bs[i] = b;
    lumas[i] = lumaOf(r, g, b);
  }

  // チャネル独立のホワイトパッチ正規化（電球色・蛍光灯の色かぶり除去）
  const idx88 = Math.min(n - 1, Math.floor(n * 0.88));
  const idx04 = Math.max(0, Math.floor(n * 0.04));
  const bgR = Math.max(100, Float32Array.from(rs).sort()[idx88]);
  const bgG = Math.max(100, Float32Array.from(gs).sort()[idx88]);
  const bgB = Math.max(100, Float32Array.from(bs).sort()[idx88]);
  const sortedL = Float32Array.from(lumas).sort();
  const bgL = Math.max(110, sortedL[idx88]);
  const darkL = sortedL[idx04];
  const dyn = bgL - darkL;

  const ink = new Float32Array(n);
  const red = new Float32Array(n);
  const green = new Float32Array(n);

  let inkSum = 0;
  let redSum = 0;
  let greenSum = 0;

  for (let i = 0; i < n; i++) {
    const rr = Math.min(255, rs[i] * (245 / bgR));
    const gg = Math.min(255, gs[i] * (245 / bgG));
    const bb = Math.min(255, bs[i] * (245 / bgB));
    const iv = dyn > 32 ? Math.min(1, Math.max(0, (bgL - lumas[i]) / Math.max(45, dyn))) : 0;
    const rv = Math.min(1, Math.max(0, (rr - Math.max(gg, bb) * 0.95 - 16) / 95));
    // 蛍光灯下の黒インク微緑かぶりを除外し、明確な緑インクのみ抽出
    const gv = Math.min(1, Math.max(0, (gg - Math.max(rr * 1.05, bb * 1.05) - 24) / 80));
    ink[i] = iv;
    red[i] = rv;
    green[i] = gv;
    inkSum += iv;
    redSum += rv;
    greenSum += gv;
  }

  return {
    ink,
    red,
    green,
    dyn,
    inkMean: inkSum / n,
    redMean: redSum / n,
    greenMean: greenSum / n,
  };
}

function getPhysicalProtos() {
  if (cachedPhysicalProtos) return cachedPhysicalProtos;
  const binStr = atob(PHYSICAL_PROTOS_B64);
  const n = FEAT_W * FEAT_H;
  const list = [];

  for (let id = 0; id < 34; id++) {
    const ink = new Float32Array(n);
    const red = new Float32Array(n);
    const green = new Float32Array(n);
    let inkSum = 0;
    let redSum = 0;
    const off = id * n;
    for (let i = 0; i < n; i++) {
      const byte = binStr.charCodeAt(off + i);
      const iv = ((byte >> 4) & 0x0f) / 15;
      const rv = (byte & 0x0f) / 15;
      ink[i] = iv;
      red[i] = rv;
      inkSum += iv;
      redSum += rv;
    }
    const feat = {
      ink,
      red,
      green,
      dyn: id === 31 ? 0 : 120,
      inkMean: inkSum / n,
      redMean: redSum / n,
      greenMean: 0,
    };
    list.push({ id, isRed: false, source: 'physical', feat });

    // 赤5（0m=4, 0p=13, 0s=22）を全インク赤化で合成
    if (id === 4 || id === 13 || id === 22) {
      const rRed = Float32Array.from(ink);
      list.push({
        id,
        isRed: true,
        source: 'physical',
        feat: {
          ink: Float32Array.from(ink),
          red: rRed,
          green: new Float32Array(n),
          dyn: 120,
          inkMean: inkSum / n,
          redMean: inkSum / n,
          greenMean: 0,
        },
      });
    }
  }

  cachedPhysicalProtos = list;
  return cachedPhysicalProtos;
}

function getDigitalProtos() {
  if (cachedDigitalProtos) return cachedDigitalProtos;
  const all = getAllTileOptions();
  cachedDigitalProtos = all.map(({ id, isRed }) => {
    const full = document.createElement('canvas');
    full.width = 60;
    full.height = 82;
    const fctx = full.getContext('2d');
    fctx.fillStyle = '#fffcf5';
    fctx.fillRect(0, 0, 60, 82);
    drawTileOnCanvas(fctx, id, isRed, 0, 0, 60, 82);

    const small = document.createElement('canvas');
    small.width = FEAT_W;
    small.height = FEAT_H;
    const sctx = small.getContext('2d', { willReadFrequently: true });
    sctx.fillStyle = '#fffcf5';
    sctx.fillRect(0, 0, FEAT_W, FEAT_H);
    sctx.drawImage(full, 60 * 0.10, 82 * 0.09, 60 * 0.80, 82 * 0.82, 0, 0, FEAT_W, FEAT_H);

    return { id, isRed, source: 'digital', feat: extractDualFeatures(small) };
  });
  return cachedDigitalProtos;
}

function cosineShift(a, b, w, h, dx, dy) {
  let num = 0;
  let da = 0;
  let db = 0;
  for (let y = 1; y < h - 1; y++) {
    const yy = y + dy;
    if (yy < 0 || yy >= h) continue;
    for (let x = 1; x < w - 1; x++) {
      const xx = x + dx;
      if (xx < 0 || xx >= w) continue;
      const va = a[yy * w + xx];
      const vb = b[y * w + x];
      num += va * vb;
      da += va * va;
      db += vb * vb;
    }
  }
  if (da < 1e-4 && db < 1e-4) return 1;
  if (da < 1e-4 || db < 1e-4) return 0;
  return num / Math.sqrt(da * db);
}

function znccShift(a, b, w, h, dx, dy) {
  let sa = 0;
  let sb = 0;
  let cnt = 0;
  for (let y = 1; y < h - 1; y++) {
    const yy = y + dy;
    if (yy < 0 || yy >= h) continue;
    for (let x = 1; x < w - 1; x++) {
      const xx = x + dx;
      if (xx < 0 || xx >= w) continue;
      sa += a[yy * w + xx];
      sb += b[y * w + x];
      cnt++;
    }
  }
  if (!cnt) return 0;
  const ma = sa / cnt;
  const mb = sb / cnt;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let y = 1; y < h - 1; y++) {
    const yy = y + dy;
    if (yy < 0 || yy >= h) continue;
    for (let x = 1; x < w - 1; x++) {
      const xx = x + dx;
      if (xx < 0 || xx >= w) continue;
      const va = a[yy * w + xx] - ma;
      const vb = b[y * w + x] - mb;
      num += va * vb;
      da += va * va;
      db += vb * vb;
    }
  }
  if (da < 1e-4 || db < 1e-4) return 0;
  return num / Math.sqrt(da * db);
}

function classifyTileCanvas(tileCanvas) {
  const small = document.createElement('canvas');
  small.width = FEAT_W;
  small.height = FEAT_H;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  sctx.fillStyle = '#fffcf5';
  sctx.fillRect(0, 0, FEAT_W, FEAT_H);

  // 牌の縁の影・余白をトリミングして正規化
  const tw = tileCanvas.width;
  const th = tileCanvas.height;
  sctx.drawImage(
    tileCanvas,
    tw * 0.10,
    th * 0.09,
    Math.max(4, tw * 0.80),
    Math.max(4, th * 0.82),
    0,
    0,
    FEAT_W,
    FEAT_H
  );

  const sample = extractDualFeatures(small);

  // 物理の無地「白（id=31）」判定（低コントラスト＋インクほぼゼロ）
  if (sample.dyn < 36 && sample.inkMean < 0.045) {
    return {
      best: { id: 31, isRed: false },
      top3: [
        { id: 31, isRed: false, score: 0.99 },
        { id: 32, isRed: false, score: 0.12 },
        { id: 27, isRed: false, score: 0.1 },
      ],
      confidence: 0.98,
    };
  }

  const allProtos = [...getPhysicalProtos(), ...getDigitalProtos()];
  const bestByKey = new Map();

  for (const proto of allProtos) {
    // 物理の無地「白」は上の早期判定で処理済み
    if (proto.id === 31 && proto.source === 'physical') continue;
    const pfeat = proto.feat;
    let bestScore = -9;

    const useGreenBonus =
      proto.source === 'digital' && sample.greenMean > 0.04 && pfeat.greenMean > 0.04;

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const zInk = znccShift(sample.ink, pfeat.ink, FEAT_W, FEAT_H, dx, dy);
        const cInk = cosineShift(sample.ink, pfeat.ink, FEAT_W, FEAT_H, dx, dy);
        const cRed = cosineShift(sample.red, pfeat.red, FEAT_W, FEAT_H, dx, dy);
        let sc =
          zInk * 0.45 +
          cInk * 0.25 +
          cRed * 0.30 -
          Math.abs(sample.redMean - pfeat.redMean) * 0.85 -
          Math.abs(sample.inkMean - pfeat.inkMean) * 0.4;
        if (useGreenBonus) {
          const sGreen = cosineShift(sample.green, pfeat.green, FEAT_W, FEAT_H, dx, dy);
          sc += 0.05 * sGreen;
        }
        if (sc > bestScore) bestScore = sc;
      }
    }

    const key = `${proto.id}:${proto.isRed ? 1 : 0}`;
    const prev = bestByKey.get(key);
    if (!prev || bestScore > prev.score) {
      bestByKey.set(key, { id: proto.id, isRed: proto.isRed, score: bestScore });
    }
  }

  const scored = [...bestByKey.values()].sort((a, b) => b.score - a.score);
  const top1 = scored[0];
  const top2 = scored[1] || { score: 0 };
  const margin = Math.max(0, top1.score - top2.score);
  const conf = Math.max(0.18, Math.min(0.99, 0.56 + top1.score * 0.34 + margin * 0.72));

  return {
    best: { id: top1.id, isRed: top1.isRed },
    top3: scored
      .slice(0, 3)
      .map((s) => ({ id: s.id, isRed: s.isRed, score: Number(s.score.toFixed(3)) })),
    confidence: Number(conf.toFixed(2)),
  };
}

/**
 * 連結成分＋近接水平統合による牌領域検出（単一行・複数行・アガリ牌分離・背景ノイズ除外に対応）
 */
function detectTileRegion(imgData, w, h) {
  const data = imgData.data;
  const S = Math.max(2, Math.round(w / 120));
  const gw = Math.max(10, Math.floor(w / S));
  const gh = Math.max(10, Math.floor(h / S));
  const grid = new Uint8Array(gw * gh);

  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      let hits = 0;
      const sy0 = gy * S;
      const sx0 = gx * S;
      for (let dy = 0; dy < S; dy += Math.max(1, Math.floor(S / 2))) {
        const y = Math.min(h - 1, sy0 + dy);
        for (let dx = 0; dx < S; dx += Math.max(1, Math.floor(S / 2))) {
          const x = Math.min(w - 1, sx0 + dx);
          const p = (y * w + x) * 4;
          if (isIvoryPixel(data[p], data[p + 1], data[p + 2])) hits++;
        }
      }
      if (hits >= 2) grid[gy * gw + gx] = 1;
    }
  }

  // 1パスのクロージング（膨張→収縮）で牌内の文字・図柄の穴を埋める
  const dilated = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      if (!grid[y * gw + x]) continue;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= gh) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= gw) continue;
          dilated[ny * gw + nx] = 1;
        }
      }
    }
  }
  const closed = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let ok = 1;
      for (let dy = -1; dy <= 1 && ok; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= gh) {
          ok = 0;
          break;
        }
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= gw || !dilated[ny * gw + nx]) {
            ok = 0;
            break;
          }
        }
      }
      closed[y * gw + x] = ok;
    }
  }

  // 4近傍 BFS で連結成分を抽出
  const vis = new Uint8Array(gw * gh);
  const comps = [];
  const minArea = gw * gh * 0.004;

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const start = y * gw + x;
      if (!closed[start] || vis[start]) continue;
      const qx = [x];
      const qy = [y];
      vis[start] = 1;
      let head = 0;
      let minx = x;
      let maxx = x;
      let miny = y;
      let maxy = y;
      let touchesEdge = false;

      while (head < qx.length) {
        const cx = qx[head];
        const cy = qy[head];
        head++;
        if (cx === 0 || cy === 0 || cx === gw - 1 || cy === gh - 1) touchesEdge = true;
        if (cx < minx) minx = cx;
        if (cx > maxx) maxx = cx;
        if (cy < miny) miny = cy;
        if (cy > maxy) maxy = cy;

        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || nx >= gw || ny < 0 || ny >= gh) continue;
          const ni = ny * gw + nx;
          if (closed[ni] && !vis[ni]) {
            vis[ni] = 1;
            qx.push(nx);
            qy.push(ny);
          }
        }
      }

      const area = qx.length;
      if (area < minArea) continue;
      const bw = maxx - minx + 1;
      const bh = maxy - miny + 1;
      const solidity = area / (bw * bh);
      const score = area * solidity * (touchesEdge ? 0.25 : 1);
      comps.push({
        x0: minx * S,
        y0: miny * S,
        x1: Math.min(w, (maxx + 1) * S),
        y1: Math.min(h, (maxy + 1) * S),
        h: Math.min(h, (maxy + 1) * S) - miny * S,
        score,
      });
    }
  }

  if (comps.length === 0) {
    return { x0: 0, y0: 0, x1: w, y1: h };
  }

  comps.sort((a, b) => b.score - a.score);
  const main = { ...comps[0] };
  const used = new Set([0]);

  // 水平方向に並んだ分離牌（ツモ牌・副露など）を統合し、角の無関係な布や背景を除外
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 1; i < comps.length; i++) {
      if (used.has(i)) continue;
      const c = comps[i];
      const vOverlap = Math.min(main.y1, c.y1) - Math.max(main.y0, c.y0);
      const minH = Math.min(main.h, c.h);
      const overlapRatio = minH > 0 ? vOverlap / minH : 0;
      const hRatio = main.h > 0 ? c.h / main.h : 0;
      const hGap = Math.max(0, c.x0 - main.x1, main.x0 - c.x1);
      if (overlapRatio >= 0.55 && hRatio >= 0.55 && hRatio <= 1.65 && hGap <= main.h * 1.8) {
        main.x0 = Math.min(main.x0, c.x0);
        main.y0 = Math.min(main.y0, c.y0);
        main.x1 = Math.max(main.x1, c.x1);
        main.y1 = Math.max(main.y1, c.y1);
        main.h = main.y1 - main.y0;
        used.add(i);
        changed = true;
      }
    }
  }

  // 外周の背景ピクセルを厳密トリミング
  const isTilePx = (x, y) => {
    const p = (y * w + x) * 4;
    return isIvoryPixel(data[p], data[p + 1], data[p + 2]);
  };

  let { x0, y0, x1, y1 } = main;
  while (x0 < x1 - 10) {
    let hits = 0;
    let tot = 0;
    for (let y = y0; y < y1; y += 3) {
      tot++;
      if (isTilePx(x0, y)) hits++;
    }
    if (tot > 0 && hits / tot >= 0.2) break;
    x0++;
  }
  while (x1 > x0 + 10) {
    let hits = 0;
    let tot = 0;
    for (let y = y0; y < y1; y += 3) {
      tot++;
      if (isTilePx(x1 - 1, y)) hits++;
    }
    if (tot > 0 && hits / tot >= 0.2) break;
    x1--;
  }
  while (y0 < y1 - 10) {
    let hits = 0;
    let tot = 0;
    for (let x = x0; x < x1; x += 2) {
      tot++;
      if (isTilePx(x, y0)) hits++;
    }
    if (tot > 0 && hits / tot >= 0.2) break;
    y0++;
  }
  while (y1 > y0 + 10) {
    let hits = 0;
    let tot = 0;
    for (let x = x0; x < x1; x += 2) {
      tot++;
      if (isTilePx(x, y1 - 1)) hits++;
    }
    if (tot > 0 && hits / tot >= 0.2) break;
    y1--;
  }

  return { x0, y0, x1, y1 };
}

/**
 * 水平方向の白余白シーム（密着牌同士の薄い影境界）を検出
 */
function computeHorizontalSeams(data, fullW, x0, y0, x1, y1) {
  const bh = y1 - y0;
  const hscores = new Float32Array(bh);
  const pxLuma = (x, y) => {
    const p = (y * fullW + x) * 4;
    return lumaOf(data[p], data[p + 1], data[p + 2]);
  };

  for (let ly = 4; ly < bh - 4; ly++) {
    const y = y0 + ly;
    let seamSum = 0;
    let inkCnt = 0;
    let valid = 0;
    for (let x = x0 + 4; x < x1 - 4; x += 2) {
      const p = (y * fullW + x) * 4;
      if (isMatColor(data[p], data[p + 1], data[p + 2])) continue;
      valid++;
      const c = lumaOf(data[p], data[p + 1], data[p + 2]);
      if (c < 115) {
        inkCnt++;
        continue;
      }
      const up = Math.max(pxLuma(x, y - 2), pxLuma(x, y - 3), pxLuma(x, y - 4));
      const dn = Math.max(pxLuma(x, y + 2), pxLuma(x, y + 3), pxLuma(x, y + 4));
      if (up > 175 && dn > 175) {
        const dip = Math.min(up, dn) - c;
        if (dip > 3) seamSum += dip;
      }
    }
    if (valid > 15) {
      const inkFrac = inkCnt / valid;
      hscores[ly] = (seamSum / valid) * Math.max(0, 1 - inkFrac * 5);
    }
  }

  const peaks = [];
  const minPeakSpace = 10;
  for (let ly = 12; ly < bh - 12; ly++) {
    const val = hscores[ly];
    if (val <= 3.2) continue;
    let isMax = true;
    for (let d = -minPeakSpace; d <= minPeakSpace; d++) {
      if (hscores[ly + d] > val) {
        isMax = false;
        break;
      }
    }
    if (isMax) peaks.push(y0 + ly);
  }

  // 最小間隔フィルタ（22px未満の重複ピークを除去）
  const filtered = [];
  for (const py of peaks) {
    if (filtered.length === 0 || py - filtered[filtered.length - 1] >= 22) {
      filtered.push(py);
    }
  }
  return filtered;
}

/**
 * 垂直方向の白余白シームスコアを計算（密着牌の内部境界スナップ用）
 */
function computeVerticalSeamScores(data, fullW, rx0, ry0, rx1, ry1) {
  const rw = rx1 - rx0;
  const scores = new Float32Array(rw);
  const pxLuma = (x, y) => {
    const p = (y * fullW + x) * 4;
    return lumaOf(data[p], data[p + 1], data[p + 2]);
  };

  for (let lx = 4; lx < rw - 4; lx++) {
    const x = rx0 + lx;
    let seamSum = 0;
    let inkCnt = 0;
    let valid = 0;
    for (let y = ry0 + 4; y < ry1 - 4; y += 2) {
      const p = (y * fullW + x) * 4;
      if (isMatColor(data[p], data[p + 1], data[p + 2])) continue;
      valid++;
      const c = lumaOf(data[p], data[p + 1], data[p + 2]);
      if (c < 115) {
        inkCnt++;
        continue;
      }
      const left = Math.max(pxLuma(x - 2, y), pxLuma(x - 3, y), pxLuma(x - 4, y));
      const right = Math.max(pxLuma(x + 2, y), pxLuma(x + 3, y), pxLuma(x + 4, y));
      if (left > 175 && right > 175) {
        const dip = Math.min(left, right) - c;
        if (dip > 3) seamSum += dip;
      }
    }
    if (valid > 10) {
      const inkFrac = inkCnt / valid;
      scores[lx] = (seamSum / valid) * Math.max(0, 1 - inkFrac * 5);
    }
  }
  return scores;
}

/**
 * 2D 牌分割（単一行の手牌も複数行の牌一覧も自動検出）
 */
function segmentTiles2D(imgData, fullW, region, expectedCount = 'auto') {
  const data = imgData.data;
  const { x0, y0, x1, y1 } = region;
  const regW = x1 - x0;
  const regH = y1 - y0;

  // 単一行指定（expectedCount が明示されている & 横長）の場合は水平分割を抑止
  const isForcedSingleRow =
    expectedCount !== 'auto' &&
    Number.isInteger(Number(expectedCount)) &&
    Number(expectedCount) > 0 &&
    regW > regH * 1.4;

  let rowEdges = [y0, y1];
  if (!isForcedSingleRow && regH >= 90) {
    const hpeaks = computeHorizontalSeams(data, fullW, x0, y0, x1, y1);
    if (hpeaks.length >= 1) {
      const candidateEdges = [y0, ...hpeaks, y1];
      const diffs = [];
      for (let i = 0; i < candidateEdges.length - 1; i++) {
        diffs.push(candidateEdges[i + 1] - candidateEdges[i]);
      }
      const sortedDiffs = [...diffs].sort((a, b) => a - b);
      const medH = sortedDiffs[Math.floor(sortedDiffs.length / 2)];
      // 行高が横幅に対して不自然に細すぎないか確認
      if (medH >= 24 && regW >= medH * 0.55) {
        const regularized = [y0];
        for (let i = 0; i < candidateEdges.length - 1; i++) {
          const a = candidateEdges[i];
          const b = candidateEdges[i + 1];
          const gap = b - a;
          if (gap > medH * 1.65) {
            const subN = Math.round(gap / medH);
            for (let k = 1; k < subN; k++) {
              regularized.push(Math.round(a + (gap * k) / subN));
            }
          }
          if (i < candidateEdges.length - 2) {
            regularized.push(b);
          }
        }
        regularized.push(y1);
        rowEdges = regularized;
      }
    }
  }

  const rowHeights = [];
  for (let i = 0; i < rowEdges.length - 1; i++) {
    rowHeights.push(rowEdges[i + 1] - rowEdges[i]);
  }
  const medRowH = [...rowHeights].sort((a, b) => a - b)[Math.floor(rowHeights.length / 2)];
  const estTileW = medRowH * 0.735;
  const boxes = [];

  for (let ri = 0; ri < rowEdges.length - 1; ri++) {
    const ry0 = rowEdges[ri];
    const ry1 = rowEdges[ri + 1];
    const bh = ry1 - ry0;
    if (bh < 18) continue;

    // 行ごとの左右端を厳密にトリミング（傾き・末尾の欠け行に対応）
    let rx0 = x0;
    let rx1 = x1;
    while (rx0 < rx1 - 8) {
      let hits = 0;
      let tot = 0;
      for (let y = ry0 + 3; y < ry1 - 3; y += 2) {
        tot++;
        const p = (y * fullW + rx0) * 4;
        if (isIvoryPixel(data[p], data[p + 1], data[p + 2])) hits++;
      }
      if (tot > 0 && hits / tot >= 0.35) break;
      rx0++;
    }
    while (rx1 > rx0 + 8) {
      let hits = 0;
      let tot = 0;
      for (let y = ry0 + 3; y < ry1 - 3; y += 2) {
        tot++;
        const p = (y * fullW + rx1 - 1) * 4;
        if (isIvoryPixel(data[p], data[p + 1], data[p + 2])) hits++;
      }
      if (tot > 0 && hits / tot >= 0.35) break;
      rx1--;
    }

    const rowW = rx1 - rx0;
    if (rowW < 12) continue;

    // 隙間ありの牌島抽出（上下余白の象牙率を考慮し、七索/七萬/一索の縦模様での誤分割を防止）
    const marginH = Math.max(4, Math.floor(bh * 0.14));
    const isTileCol = new Uint8Array(rowW);
    for (let lx = 0; lx < rowW; lx++) {
      const x = rx0 + lx;
      let totalHits = 0;
      let topHits = 0;
      let botHits = 0;
      for (let y = ry0; y < ry1; y++) {
        const p = (y * fullW + x) * 4;
        if (isIvoryPixel(data[p], data[p + 1], data[p + 2])) {
          totalHits++;
          if (y < ry0 + marginH) topHits++;
          if (y >= ry1 - marginH) botHits++;
        }
      }
      const isGap =
        totalHits / bh < 0.26 && topHits / marginH < 0.5 && botHits / marginH < 0.5;
      isTileCol[lx] = isGap ? 0 : 1;
    }

    for (let lx = 1; lx < rowW - 1; lx++) {
      if (isTileCol[lx] === 0 && isTileCol[lx - 1] === 1 && isTileCol[lx + 1] === 1) {
        isTileCol[lx] = 1;
      }
    }

    const rawRuns = [];
    let rStart = -1;
    for (let lx = 0; lx <= rowW; lx++) {
      const ok = lx < rowW && isTileCol[lx] === 1;
      if (ok && rStart === -1) rStart = lx;
      if (!ok && rStart !== -1) {
        const rw = lx - rStart;
        if (rw >= Math.max(12, bh * 0.34)) {
          rawRuns.push({ x: rx0 + rStart, w: rw });
        }
        rStart = -1;
      }
    }

    const mergedRuns = [];
    for (const r of rawRuns) {
      const prev = mergedRuns[mergedRuns.length - 1];
      if (prev && r.x - (prev.x + prev.w) <= 8 && (prev.w < estTileW * 0.58 || r.w < estTileW * 0.58)) {
        prev.w = r.x + r.w - prev.x;
      } else {
        mergedRuns.push({ ...r });
      }
    }

    const useRuns = mergedRuns.length > 0 ? mergedRuns : [{ x: rx0, w: rowW }];
    const rowIsSingleAndExplicit =
      rowEdges.length === 2 &&
      expectedCount !== 'auto' &&
      Number.isInteger(Number(expectedCount)) &&
      Number(expectedCount) > 0;

    let runCounts;
    if (rowIsSingleAndExplicit) {
      const targetN = Number(expectedCount);
      if (useRuns.length === targetN) {
        runCounts = useRuns.map(() => 1);
      } else {
        const totalRunW = useRuns.reduce((s, r) => s + r.w, 0);
        let rem = targetN;
        runCounts = useRuns.map((r, idx) => {
          if (idx === useRuns.length - 1) return Math.max(1, rem);
          const share = Math.max(
            1,
            Math.min(rem - (useRuns.length - 1 - idx), Math.round((r.w / totalRunW) * targetN))
          );
          rem -= share;
          return share;
        });
      }
    } else {
      runCounts = useRuns.map((r) => Math.max(1, Math.round(r.w / estTileW)));
    }

    for (let ui = 0; ui < useRuns.length; ui++) {
      const r = useRuns[ui];
      const n = runCounts[ui];
      const edges = [r.x];

      if (n > 1) {
        const vScores = computeVerticalSeamScores(data, fullW, r.x, ry0, r.x + r.w, ry1);
        const step = r.w / n;
        const searchRad = Math.max(3, Math.round(step * 0.14));
        for (let k = 1; k < n; k++) {
          const expectedLx = Math.round(k * step);
          let bestLx = expectedLx;
          let bestSc = 2.5;
          for (
            let lx = Math.max(4, expectedLx - searchRad);
            lx <= Math.min(r.w - 4, expectedLx + searchRad);
            lx++
          ) {
            if (vScores[lx] > bestSc) {
              bestSc = vScores[lx];
              bestLx = lx;
            }
          }
          edges.push(r.x + bestLx);
        }
      }
      edges.push(r.x + r.w);

      for (let k = 0; k < edges.length - 1; k++) {
        const bx = edges[k];
        const bw = edges[k + 1] - bx;
        if (bw < 10) continue;

        // マット色（背景）だらけの空きセルを除外
        let nonMat = 0;
        let tot = 0;
        for (let y = ry0 + 4; y < ry1 - 4; y += 3) {
          for (let x = bx + 4; x < bx + bw - 4; x += 3) {
            tot++;
            const p = (y * fullW + x) * 4;
            if (!isMatColor(data[p], data[p + 1], data[p + 2])) nonMat++;
          }
        }
        if (tot > 0 && nonMat / tot >= 0.65) {
          boxes.push({ x: bx, y: ry0, w: bw, h: bh });
        }
      }
    }
  }

  return {
    boxes: boxes.slice(0, MAX_DETECTED_TILES),
    rows: Math.max(1, rowEdges.length - 1),
  };
}

/**
 * 読み込んだ画像（HTMLImageElement / HTMLCanvasElement / ImageBitmap）を解析
 */
export function analyzeMahjongPhoto(imageSource, options = {}) {
  const { expectedCount = 'auto', cropRect = null } = options;
  const srcW = imageSource.naturalWidth || imageSource.width;
  const srcH = imageSource.naturalHeight || imageSource.height;
  const maxDim = 1024;
  const scale = Math.max(srcW, srcH) > maxDim ? maxDim / Math.max(srcW, srcH) : 1;
  const workW = Math.max(60, Math.round(srcW * scale));
  const workH = Math.max(60, Math.round(srcH * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = workW;
  workCanvas.height = workH;
  const wctx = workCanvas.getContext('2d', { willReadFrequently: true });
  wctx.drawImage(imageSource, 0, 0, workW, workH);

  const imgData = wctx.getImageData(0, 0, workW, workH);

  let region;
  if (cropRect) {
    const x0 = Math.max(0, Math.round(cropRect.x * workW));
    const y0 = Math.max(0, Math.round(cropRect.y * workH));
    const x1 = Math.min(workW, Math.round((cropRect.x + cropRect.w) * workW));
    const y1 = Math.min(workH, Math.round((cropRect.y + cropRect.h) * workH));
    region = { x0, y0, x1: Math.max(x0 + 16, x1), y1: Math.max(y0 + 16, y1) };
  } else {
    region = detectTileRegion(imgData, workW, workH);
  }

  const { boxes, rows } = segmentTiles2D(imgData, workW, region, expectedCount);

  const slots = boxes.map((bbox, idx) => {
    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = 60;
    cropCanvas.height = 82;
    const cctx = cropCanvas.getContext('2d');
    cctx.fillStyle = '#fffcf5';
    cctx.fillRect(0, 0, 60, 82);
    cctx.drawImage(workCanvas, bbox.x, bbox.y, bbox.w, bbox.h, 0, 0, 60, 82);

    const cls = classifyTileCanvas(cropCanvas);
    return {
      index: idx,
      bbox: {
        x: bbox.x / workW,
        y: bbox.y / workH,
        w: bbox.w / workW,
        h: bbox.h / workH,
      },
      cropDataUrl: cropCanvas.toDataURL('image/png'),
      best: cls.best,
      top3: cls.top3,
      confidence: cls.confidence,
    };
  });

  // 横向き撮影の簡易検知
  let aspectWarning = false;
  if (boxes.length > 0) {
    const avgRatio = boxes.reduce((s, b) => s + b.w / Math.max(1, b.h), 0) / boxes.length;
    aspectWarning = avgRatio > 1.15;
  }

  return {
    width: workW,
    height: workH,
    band: {
      x: region.x0 / workW,
      y: region.y0 / workH,
      w: (region.x1 - region.x0) / workW,
      h: (region.y1 - region.y0) / workH,
    },
    slots,
    meta: { rows, aspectWarning },
    dataUrl: workCanvas.toDataURL('image/jpeg', 0.9),
    engine: 'offline-cv',
  };
}

/**
 * テスト用リアル卓写真（緑マット＋ライティング＋陰影＋牌列）を生成して Canvas を返す
 */
export function generateSamplePhotoCanvas(presetId) {
  const preset = SAMPLE_PHOTO_PRESETS.find((p) => p.id === presetId) || SAMPLE_PHOTO_PRESETS[0];
  const { tiles } = parseMpszString(preset.mpsz);

  const canvas = document.createElement('canvas');
  canvas.width = 980;
  canvas.height = 290;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createRadialGradient(490, 120, 40, 490, 145, 580);
  bg.addColorStop(0, '#1e6e52');
  bg.addColorStop(0.65, '#144d39');
  bg.addColorStop(1, '#0d3427');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 900; i++) {
    ctx.fillRect((i * 197) % canvas.width, (i * 131) % canvas.height, 2, 2);
  }

  const tileW = 58;
  const tileH = 80;
  const gap = 5;
  const winGap = 18;
  const totalW = tiles.length * tileW + (tiles.length - 1) * gap + winGap;
  let startX = (canvas.width - totalW) / 2;
  const baseY = 108;

  for (let i = 0; i < tiles.length; i++) {
    if (i === tiles.length - 1) startX += winGap;
    const x = startX;
    const y = baseY + (i % 3 === 0 ? 1 : -0.5);

    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 6, tileW, tileH, 7);
    ctx.fill();

    drawTileOnCanvas(ctx, tiles[i].id, tiles[i].isRed, x, y, tileW, tileH);
    startX += tileW + gap;
  }

  const shine = ctx.createLinearGradient(0, 0, 0, canvas.height);
  shine.addColorStop(0, 'rgba(255,252,235,0.08)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0)');
  shine.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  return canvas;
}

/**
 * 検出結果のオーバーレイ（およびドラッグ範囲選択枠）をプレビューキャンバスに描画
 */
export function drawScanPreview(
  canvas,
  imageSource,
  result,
  selectedIndex = -1,
  accentColor = '#2563eb',
  dragRect = null
) {
  const w = result.width;
  const h = result.height;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imageSource, 0, 0, w, h);

  result.slots.forEach((slot, idx) => {
    const x = slot.bbox.x * w;
    const y = slot.bbox.y * h;
    const bw = slot.bbox.w * w;
    const bh = slot.bbox.h * h;
    const isSel = idx === selectedIndex;

    ctx.save();
    ctx.strokeStyle = isSel ? '#f59e0b' : slot.confidence >= 0.72 ? '#10b981' : '#f97316';
    ctx.lineWidth = isSel ? 3.5 : 2;
    ctx.strokeRect(x, y, bw, bh);

    const badgeW = idx >= 9 ? 22 : 18;
    const badgeY = Math.max(0, y - 14);
    ctx.fillStyle = isSel ? '#f59e0b' : accentColor;
    ctx.fillRect(x, badgeY, badgeW, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(idx + 1), x + badgeW / 2, badgeY + 7);
    ctx.restore();
  });

  if (dragRect && dragRect.w > 0.01 && dragRect.h > 0.01) {
    ctx.save();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 5]);
    ctx.fillRect(dragRect.x * w, dragRect.y * h, dragRect.w * w, dragRect.h * h);
    ctx.strokeRect(dragRect.x * w, dragRect.y * h, dragRect.w * w, dragRect.h * h);
    ctx.restore();
  }
}

/**
 * オプション：Gemini Vision API (gemini-helium) による高精度写真認識
 */
export async function analyzeWithGeminiVision(base64DataUrl, apiKey, target = 'hand') {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Gemini APIキーが未設定です');
  }
  const match = base64DataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (!match) throw new Error('画像データの形式が不正です');
  const [, mimeType, b64Data] = match;

  const promptText =
    target === 'dora'
      ? 'この画像に写っている日本式リーチ麻雀の「ドラ表示牌」を左から順にMPSZコード配列のJSONだけで返してください。コード規則: 1m-9m(萬子), 0m(赤5萬), 1p-9p(筒子), 0p(赤5筒), 1s-9s(索子), 0s(赤5索), 1z=東, 2z=南, 3z=西, 4z=北, 5z=白, 6z=發, 7z=中。例: {"tiles":["4m","7z"]}'
      : 'この画像に写っている日本式リーチ麻雀の「手牌（左から右、最後がアガリ牌）」をすべてMPSZコード配列のJSONだけで返してください。コード規則: 1m-9m(萬子), 0m(赤5萬), 1p-9p(筒子), 0p(赤5筒), 1s-9s(索子), 0s(赤5索), 1z=東, 2z=南, 3z=西, 4z=北, 5z=白, 6z=發, 7z=中。例: {"tiles":["2m","3m","4m","0p","6p","7p","3s","4s","5s","6s","7s","8s","4p","4p"]}';

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-helium:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: promptText },
            { inline_data: { mime_type: mimeType, data: b64Data } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0,
      },
    }),
  });

  if (!resp.ok) {
    throw new Error(`Gemini API HTTP ${resp.status}`);
  }
  const json = await resp.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const parsed = JSON.parse(rawText);
  const codes = Array.isArray(parsed?.tiles) ? parsed.tiles : [];
  const tiles = codes.map((c) => parseTileCode(String(c))).filter(Boolean);
  if (tiles.length === 0) {
    throw new Error('牌が検出できませんでした');
  }
  return tiles;
}

export function slotsToMpsz(slots) {
  return slots.map((s) => formatTileCode(s.best)).join('');
}
