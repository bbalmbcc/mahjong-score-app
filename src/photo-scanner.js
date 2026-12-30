/**
 * 麻雀牌 写真認識モジュール
 * 1) 内蔵オフライン Canvas CV エンジン（帯検出 → 個別牌分割 → ZNCC + 色インク特徴マッチング）
 * 2) 動作テスト用リアル合成サンプル卓写真ジェネレータ
 * 3) オプション Gemini Vision API (gemini-helium) モード（失敗時はオフライン解析へフォールバック）
 */
import { drawTileOnCanvas, getAllTileOptions } from './tile-svg.js';
import { parseMpszString, parseTileCode, formatTileCode } from './mahjong-engine.js';

const TEMPLATE_W = 24;
const TEMPLATE_H = 32;
let cachedTemplates = null;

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

function extractFeaturesFromCanvas(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const img = ctx.getImageData(0, 0, width, height).data;
  const n = width * height;

  // ホワイトバランス補正：輝度上位15%を象牙ホワイト基準にする
  const lumas = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    lumas[i] = 0.299 * img[p] + 0.587 * img[p + 1] + 0.114 * img[p + 2];
  }
  const sorted = Float32Array.from(lumas).sort();
  const refIdx = Math.min(n - 1, Math.floor(n * 0.88));
  const refLuma = Math.max(120, sorted[refIdx]);
  const scale = 248 / refLuma;

  const gray = new Float32Array(n);
  const redInk = new Float32Array(n);
  const greenInk = new Float32Array(n);
  const blueInk = new Float32Array(n);
  const darkInk = new Float32Array(n);

  let redSum = 0;
  let greenSum = 0;
  let darkSum = 0;

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const r = Math.min(255, img[p] * scale);
    const g = Math.min(255, img[p + 1] * scale);
    const b = Math.min(255, img[p + 2] * scale);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = lum;

    // 色インク特徴（白背景からの差分）
    const rScore = Math.max(0, r - Math.max(g, b) * 0.92 - 18);
    const gScore = Math.max(0, g - Math.max(r * 0.92, b * 0.85) - 10);
    const bScore = Math.max(0, b - Math.max(r, g) * 0.92 - 10);
    const inkMag = Math.max(0, 232 - lum);
    const dScore = inkMag > 30 && rScore < 25 && gScore < 20 && bScore < 20 ? inkMag : 0;

    redInk[i] = rScore;
    greenInk[i] = gScore;
    blueInk[i] = bScore;
    darkInk[i] = dScore;

    redSum += rScore;
    greenSum += gScore;
    darkSum += dScore;
  }

  return {
    w: width,
    h: height,
    gray,
    redInk,
    greenInk,
    blueInk,
    darkInk,
    redRatio: redSum / (n * 255),
    greenRatio: greenSum / (n * 255),
    darkRatio: darkSum / (n * 255),
  };
}

function getTemplates() {
  if (cachedTemplates) return cachedTemplates;
  const all = getAllTileOptions();
  cachedTemplates = all.map(({ id, isRed }) => {
    const c = document.createElement('canvas');
    c.width = TEMPLATE_W;
    c.height = TEMPLATE_H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    // 縁をわずかに内側に寄せて描画（切り抜き結果と合わせる）
    ctx.fillStyle = '#fffcf5';
    ctx.fillRect(0, 0, TEMPLATE_W, TEMPLATE_H);
    drawTileOnCanvas(ctx, id, isRed, -2, -2, TEMPLATE_W + 4, TEMPLATE_H + 5);
    return { id, isRed, feat: extractFeaturesFromCanvas(c) };
  });
  return cachedTemplates;
}

function zncc(a, b, w, h, dx, dy) {
  let sumA = 0;
  let sumB = 0;
  let count = 0;

  for (let y = 1; y < h - 1; y++) {
    const yy = y + dy;
    if (yy < 0 || yy >= h) continue;
    for (let x = 1; x < w - 1; x++) {
      const xx = x + dx;
      if (xx < 0 || xx >= w) continue;
      sumA += a[yy * w + xx];
      sumB += b[y * w + x];
      count++;
    }
  }
  if (count === 0) return 0;
  const meanA = sumA / count;
  const meanB = sumB / count;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let y = 1; y < h - 1; y++) {
    const yy = y + dy;
    if (yy < 0 || yy >= h) continue;
    for (let x = 1; x < w - 1; x++) {
      const xx = x + dx;
      if (xx < 0 || xx >= w) continue;
      const da = a[yy * w + xx] - meanA;
      const db = b[y * w + x] - meanB;
      num += da * db;
      denA += da * da;
      denB += db * db;
    }
  }
  const denom = Math.sqrt(denA * denB);
  if (denom < 1e-4) {
    // 無地同士（白など）の誤ゼロ防止
    return Math.max(denA, denB) < 2000 ? 0.85 : 0;
  }
  return num / denom;
}

function cosineSim(a, b, w, h, dx, dy) {
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let y = 1; y < h - 1; y++) {
    const yy = y + dy;
    if (yy < 0 || yy >= h) continue;
    for (let x = 1; x < w - 1; x++) {
      const xx = x + dx;
      if (xx < 0 || xx >= w) continue;
      const va = a[yy * w + xx];
      const vb = b[y * w + x];
      num += va * vb;
      denA += va * va;
      denB += vb * vb;
    }
  }
  if (denA < 1e-3 && denB < 1e-3) return 0.7;
  if (denA < 1e-3 || denB < 1e-3) return 0;
  return num / Math.sqrt(denA * denB);
}

function classifyTileCanvas(tileCanvas) {
  const norm = document.createElement('canvas');
  norm.width = TEMPLATE_W;
  norm.height = TEMPLATE_H;
  const nctx = norm.getContext('2d', { willReadFrequently: true });
  nctx.fillStyle = '#fffcf5';
  nctx.fillRect(0, 0, TEMPLATE_W, TEMPLATE_H);

  // 牌の縁の影・余白をトリミング
  const mx = tileCanvas.width * 0.08;
  const my = tileCanvas.height * 0.07;
  const mw = Math.max(4, tileCanvas.width * 0.84);
  const mh = Math.max(4, tileCanvas.height * 0.83);
  nctx.drawImage(tileCanvas, mx, my, mw, mh, 0, 0, TEMPLATE_W, TEMPLATE_H);

  const sample = extractFeaturesFromCanvas(norm);
  const templates = getTemplates();
  const scored = [];

  for (const tpl of templates) {
    let bestScore = -2;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const gSim = zncc(sample.gray, tpl.feat.gray, TEMPLATE_W, TEMPLATE_H, dx, dy);
        const rSim = cosineSim(sample.redInk, tpl.feat.redInk, TEMPLATE_W, TEMPLATE_H, dx, dy);
        const grSim = cosineSim(sample.greenInk, tpl.feat.greenInk, TEMPLATE_W, TEMPLATE_H, dx, dy);
        const dSim = cosineSim(sample.darkInk, tpl.feat.darkInk, TEMPLATE_W, TEMPLATE_H, dx, dy);
        const bSim = cosineSim(sample.blueInk, tpl.feat.blueInk, TEMPLATE_W, TEMPLATE_H, dx, dy);
        const ratioPen =
          Math.abs(sample.redRatio - tpl.feat.redRatio) * 1.4 +
          Math.abs(sample.greenRatio - tpl.feat.greenRatio) * 1.1 +
          Math.abs(sample.darkRatio - tpl.feat.darkRatio) * 0.9;
        const score = gSim * 0.56 + rSim * 0.16 + grSim * 0.13 + dSim * 0.09 + bSim * 0.06 - ratioPen;
        if (score > bestScore) bestScore = score;
      }
    }
    scored.push({ id: tpl.id, isRed: tpl.isRed, score: bestScore });
  }

  scored.sort((a, b) => b.score - a.score);
  const top1 = scored[0];
  const top2 = scored[1] || { score: 0 };
  const margin = Math.max(0, top1.score - top2.score);
  const conf = Math.max(0.18, Math.min(0.99, 0.45 + top1.score * 0.42 + margin * 0.8));

  return {
    best: { id: top1.id, isRed: top1.isRed },
    top3: scored.slice(0, 3).map((s) => ({ id: s.id, isRed: s.isRed, score: Number(s.score.toFixed(3)) })),
    confidence: Number(conf.toFixed(2)),
  };
}

/**
 * 明るい低彩度（象牙色）ピクセルから牌の帯を自動検出
 */
function detectTileBand(imgData, w, h) {
  const data = imgData.data;
  const rowScore = new Float32Array(h);

  for (let y = 0; y < h; y++) {
    let hits = 0;
    for (let x = 0; x < w; x += 2) {
      const p = (y * w + x) * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = mx > 0 ? (mx - mn) / mx : 0;
      if (luma > 135 && sat < 0.34) hits++;
    }
    rowScore[y] = hits / (w / 2);
  }

  // 最大の連続行バンドを探す
  let bestY0 = 0;
  let bestY1 = h - 1;
  let bestWeight = 0;
  const thresh = Math.max(0.12, Math.max(...rowScore) * 0.38);

  let start = -1;
  let sumW = 0;
  for (let y = 0; y <= h; y++) {
    const active = y < h && rowScore[y] >= thresh;
    if (active && start === -1) {
      start = y;
      sumW = rowScore[y];
    } else if (active) {
      sumW += rowScore[y];
    } else if (!active && start !== -1) {
      const bandH = y - start;
      const weight = sumW * Math.min(bandH, h * 0.5);
      if (bandH >= Math.max(18, h * 0.06) && weight > bestWeight) {
        bestWeight = weight;
        bestY0 = start;
        bestY1 = y - 1;
      }
      start = -1;
      sumW = 0;
    }
  }

  // バンド内の水平スコア
  const colScore = new Float32Array(w);
  const bh = Math.max(1, bestY1 - bestY0 + 1);
  for (let x = 0; x < w; x++) {
    let hits = 0;
    for (let y = bestY0; y <= bestY1; y += 2) {
      const p = (y * w + x) * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = mx > 0 ? (mx - mn) / mx : 0;
      if (luma > 135 && sat < 0.34) hits++;
    }
    colScore[x] = hits / Math.ceil(bh / 2);
  }

  const colThresh = 0.32;
  let x0 = 0;
  let x1 = w - 1;
  for (let x = 0; x < w; x++) {
    if (colScore[x] >= colThresh) {
      x0 = x;
      break;
    }
  }
  for (let x = w - 1; x >= 0; x--) {
    if (colScore[x] >= colThresh) {
      x1 = x;
      break;
    }
  }

  return {
    x: x0,
    y: bestY0,
    w: Math.max(10, x1 - x0 + 1),
    h: Math.max(10, bestY1 - bestY0 + 1),
    colScore,
  };
}

/**
 * 帯領域から個々の牌の矩形 [x, y, w, h] を分割
 */
function segmentTiles(imgData, fullW, band, expectedCount = 'auto') {
  const data = imgData.data;
  const xStart = band.x;
  const yStart = band.y;
  const yEnd = band.y + band.h;
  const bh = band.h;
  const marginH = Math.max(4, Math.floor(bh * 0.14));

  const isIvoryPixel = (x, y) => {
    const p = (y * fullW + x) * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    return luma > 135 && sat < 0.34;
  };

  // 列ごとの「牌の内側らしさ」：
  // 牌と牌の隙間は上端〜下端まで一貫して背景色（低象牙率）だが、
  // 七索・七萬・一索など中央に縦方向の模様がある牌でも上下の余白は必ず象牙色になる。
  const isTileCol = new Uint8Array(band.w);
  for (let lx = 0; lx < band.w; lx++) {
    const x = xStart + lx;
    let totalHits = 0;
    let topHits = 0;
    let botHits = 0;
    for (let y = yStart; y < yEnd; y++) {
      if (isIvoryPixel(x, y)) {
        totalHits++;
        if (y < yStart + marginH) topHits++;
        if (y >= yEnd - marginH) botHits++;
      }
    }
    const fullRatio = totalHits / bh;
    const topRatio = topHits / marginH;
    const botRatio = botHits / marginH;
    // 上下どちらかの余白がしっかり白いか、全体で28%以上が象牙色なら「牌の内部」とみなす
    const isGap = fullRatio < 0.26 && topRatio < 0.5 && botRatio < 0.5;
    isTileCol[lx] = isGap ? 0 : 1;
  }

  // 1) 連結した牌の島を抽出（内部の1〜2pxの細い切れ目を先に埋める）
  for (let lx = 1; lx < band.w - 1; lx++) {
    if (isTileCol[lx] === 0 && isTileCol[lx - 1] === 1 && isTileCol[lx + 1] === 1) {
      isTileCol[lx] = 1;
    }
  }

  const runs = [];
  let rStart = -1;
  for (let lx = 0; lx <= band.w; lx++) {
    const ok = lx < band.w && isTileCol[lx] === 1;
    if (ok && rStart === -1) rStart = lx;
    if (!ok && rStart !== -1) {
      const rw = lx - rStart;
      if (rw >= Math.max(12, bh * 0.34)) {
        runs.push({ x: xStart + rStart, w: rw });
      }
      rStart = -1;
    }
  }

  // 牌幅より明らかに狭い隣接ランが至近距離（<= 8px）にあれば結合（極端な汚れ・陰影対策）
  const estTileW = bh * 0.725;
  const mergedRuns = [];
  for (const r of runs) {
    const prev = mergedRuns[mergedRuns.length - 1];
    if (prev && r.x - (prev.x + prev.w) <= 8 && (prev.w < estTileW * 0.62 || r.w < estTileW * 0.62)) {
      prev.w = r.x + r.w - prev.x;
    } else {
      mergedRuns.push({ ...r });
    }
  }

  // 2) 幅の広いラン（隙間なく密着した牌列）を分割
  const boxes = [];

  if (expectedCount !== 'auto' && Number.isInteger(Number(expectedCount)) && Number(expectedCount) > 0) {
    const count = Number(expectedCount);
    if (mergedRuns.length === count) {
      for (const r of mergedRuns) boxes.push({ x: r.x, y: yStart, w: r.w, h: bh });
      return boxes;
    }
    if (mergedRuns.length > 1 && mergedRuns.length <= count) {
      const totalRunW = mergedRuns.reduce((s, r) => s + r.w, 0);
      let remaining = count;
      for (let i = 0; i < mergedRuns.length; i++) {
        const r = mergedRuns[i];
        const share =
          i === mergedRuns.length - 1
            ? remaining
            : Math.max(1, Math.min(remaining - (mergedRuns.length - 1 - i), Math.round((r.w / totalRunW) * count)));
        remaining -= share;
        const step = r.w / share;
        for (let k = 0; k < share; k++) {
          boxes.push({
            x: Math.round(r.x + k * step),
            y: yStart,
            w: Math.max(8, Math.round(step)),
            h: bh,
          });
        }
      }
      return boxes;
    }
    const step = band.w / count;
    for (let k = 0; k < count; k++) {
      boxes.push({
        x: Math.round(xStart + k * step),
        y: yStart,
        w: Math.max(8, Math.round(step)),
        h: bh,
      });
    }
    return boxes;
  }

  // 自動枚数モード：各ランを比率ベースで分割
  for (const r of mergedRuns) {
    const n = Math.max(1, Math.round(r.w / estTileW));
    const step = r.w / n;
    for (let k = 0; k < n; k++) {
      const bx = Math.round(r.x + k * step);
      const bw = Math.max(8, Math.round(step));
      boxes.push({ x: bx, y: yStart, w: bw, h: bh });
    }
  }

  if (boxes.length === 0) {
    const fallbackN = Math.max(1, Math.min(14, Math.round(band.w / Math.max(12, estTileW))));
    const step = band.w / fallbackN;
    for (let k = 0; k < fallbackN; k++) {
      boxes.push({
        x: Math.round(xStart + k * step),
        y: yStart,
        w: Math.max(8, Math.round(step)),
        h: bh,
      });
    }
  }

  return boxes.slice(0, 18);
}

/**
 * 読み込んだ画像（HTMLImageElement / HTMLCanvasElement / ImageBitmap）を解析
 */
export function analyzeMahjongPhoto(imageSource, options = {}) {
  const { expectedCount = 'auto', cropRect = null } = options;
  const srcW = imageSource.naturalWidth || imageSource.width;
  const srcH = imageSource.naturalHeight || imageSource.height;
  const maxW = 1000;
  const scale = srcW > maxW ? maxW / srcW : 1;
  const workW = Math.max(60, Math.round(srcW * scale));
  const workH = Math.max(60, Math.round(srcH * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = workW;
  workCanvas.height = workH;
  const wctx = workCanvas.getContext('2d', { willReadFrequently: true });
  wctx.drawImage(imageSource, 0, 0, workW, workH);

  const imgData = wctx.getImageData(0, 0, workW, workH);

  let band;
  if (cropRect) {
    band = {
      x: Math.max(0, Math.round(cropRect.x * workW)),
      y: Math.max(0, Math.round(cropRect.y * workH)),
      w: Math.max(12, Math.round(cropRect.w * workW)),
      h: Math.max(12, Math.round(cropRect.h * workH)),
    };
  } else {
    band = detectTileBand(imgData, workW, workH);
  }

  const boxes = segmentTiles(imgData, workW, band, expectedCount);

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

  return {
    width: workW,
    height: workH,
    band: {
      x: band.x / workW,
      y: band.y / workH,
      w: band.w / workW,
      h: band.h / workH,
    },
    slots,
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

  // 緑マット背景＋グラデーション照明
  const bg = ctx.createRadialGradient(490, 120, 40, 490, 145, 580);
  bg.addColorStop(0, '#1e6e52');
  bg.addColorStop(0.65, '#144d39');
  bg.addColorStop(1, '#0d3427');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // マットの微細なテクスチャ
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 900; i++) {
    const px = ((i * 197) % canvas.width);
    const py = ((i * 131) % canvas.height);
    ctx.fillRect(px, py, 2, 2);
  }

  // 14枚を自然な間隔（アガリ牌は少し離す）で配置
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

    // ドロップシャドウ
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 6, tileW, tileH, 7);
    ctx.fill();

    drawTileOnCanvas(ctx, tiles[i].id, tiles[i].isRed, x, y, tileW, tileH);
    startX += tileW + gap;
  }

  // 上部にさりげない室内照明ハイライト
  const shine = ctx.createLinearGradient(0, 0, 0, canvas.height);
  shine.addColorStop(0, 'rgba(255,252,235,0.08)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0)');
  shine.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  return canvas;
}

/**
 * 検出結果のオーバーレイをプレビューキャンバスに描画
 */
export function drawScanPreview(canvas, imageSource, result, selectedIndex = -1, accentColor = '#2563eb') {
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
    ctx.lineWidth = isSel ? 4 : 2.2;
    ctx.strokeRect(x, y, bw, bh);

    // 番号ラベル
    ctx.fillStyle = isSel ? '#f59e0b' : accentColor;
    ctx.fillRect(x, Math.max(0, y - 16), 20, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(idx + 1), x + 10, Math.max(8, y - 8));
    ctx.restore();
  });
}

/**
 * オプション：Gemini Vision API (gemini-helium) による高精度写真認識
 * ネットワーク・CSP・キーエラー時は例外を投げ、呼び出し元がオフライン CV へフォールバックする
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
