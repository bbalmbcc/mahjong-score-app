/**
 * 日本式麻雀牌 SVG レンダラー & Canvas 2D 描画ヘルパー
 * 37種（萬子・筒子・索子 + 各赤5 + 字牌7種）および裏牌を描画
 */
import { HONOR_NAMES, tileRank, tileSuit, tileToJapanese } from './mahjong-engine.js';

const COLOR = {
  ink: '#1d2430',
  red: '#c21e1e',
  redBright: '#dc2626',
  green: '#157347',
  navy: '#1d3c78',
  gold: '#b47b1e',
  ivoryTop: '#fffdf8',
  ivoryBottom: '#efe8da',
  rim: '#b8aa90',
  edgeSide: '#c9bea6',
  backFill: '#1f6f54',
  backBorder: '#154d3a',
};

const KANJI_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

const PIN_LAYOUTS = {
  1: [{ x: 30, y: 41, r: 16.5, color: COLOR.navy, ornate: true }],
  2: [
    { x: 30, y: 24, r: 10.2, color: COLOR.navy },
    { x: 30, y: 58, r: 10.2, color: COLOR.green },
  ],
  3: [
    { x: 18, y: 21, r: 8.6, color: COLOR.navy },
    { x: 30, y: 41, r: 8.6, color: COLOR.red },
    { x: 42, y: 61, r: 8.6, color: COLOR.green },
  ],
  4: [
    { x: 19, y: 24, r: 8.6, color: COLOR.navy },
    { x: 41, y: 24, r: 8.6, color: COLOR.green },
    { x: 19, y: 58, r: 8.6, color: COLOR.green },
    { x: 41, y: 58, r: 8.6, color: COLOR.navy },
  ],
  5: [
    { x: 18, y: 22, r: 8.1, color: COLOR.navy },
    { x: 42, y: 22, r: 8.1, color: COLOR.green },
    { x: 30, y: 41, r: 8.1, color: COLOR.red },
    { x: 18, y: 60, r: 8.1, color: COLOR.green },
    { x: 42, y: 60, r: 8.1, color: COLOR.navy },
  ],
  6: [
    { x: 20, y: 20, r: 7.4, color: COLOR.green },
    { x: 40, y: 20, r: 7.4, color: COLOR.green },
    { x: 20, y: 43, r: 7.4, color: COLOR.red },
    { x: 40, y: 43, r: 7.4, color: COLOR.red },
    { x: 20, y: 62, r: 7.4, color: COLOR.red },
    { x: 40, y: 62, r: 7.4, color: COLOR.red },
  ],
  7: [
    { x: 15, y: 16, r: 6.4, color: COLOR.green },
    { x: 30, y: 22, r: 6.4, color: COLOR.green },
    { x: 45, y: 28, r: 6.4, color: COLOR.green },
    { x: 20, y: 46, r: 7.0, color: COLOR.red },
    { x: 40, y: 46, r: 7.0, color: COLOR.red },
    { x: 20, y: 64, r: 7.0, color: COLOR.red },
    { x: 40, y: 64, r: 7.0, color: COLOR.red },
  ],
  8: [
    { x: 20, y: 16, r: 6.6, color: COLOR.navy },
    { x: 40, y: 16, r: 6.6, color: COLOR.navy },
    { x: 20, y: 33, r: 6.6, color: COLOR.navy },
    { x: 40, y: 33, r: 6.6, color: COLOR.navy },
    { x: 20, y: 50, r: 6.6, color: COLOR.navy },
    { x: 40, y: 50, r: 6.6, color: COLOR.navy },
    { x: 20, y: 67, r: 6.6, color: COLOR.navy },
    { x: 40, y: 67, r: 6.6, color: COLOR.navy },
  ],
  9: [
    { x: 16, y: 20, r: 6.8, color: COLOR.navy },
    { x: 30, y: 20, r: 6.8, color: COLOR.navy },
    { x: 44, y: 20, r: 6.8, color: COLOR.navy },
    { x: 16, y: 41, r: 6.8, color: COLOR.red },
    { x: 30, y: 41, r: 6.8, color: COLOR.red },
    { x: 44, y: 41, r: 6.8, color: COLOR.red },
    { x: 16, y: 62, r: 6.8, color: COLOR.green },
    { x: 30, y: 62, r: 6.8, color: COLOR.green },
    { x: 44, y: 62, r: 6.8, color: COLOR.green },
  ],
};

// 索子の棒位置（x=中心, y=上端, h=高さ, rot=回転角deg, c=色）
const SOU_LAYOUTS = {
  2: [
    { x: 30, y: 14, h: 24, c: COLOR.green },
    { x: 30, y: 44, h: 24, c: COLOR.green },
  ],
  3: [
    { x: 30, y: 14, h: 24, c: COLOR.green },
    { x: 19, y: 44, h: 24, c: COLOR.green },
    { x: 41, y: 44, h: 24, c: COLOR.green },
  ],
  4: [
    { x: 19, y: 14, h: 24, c: COLOR.green },
    { x: 41, y: 14, h: 24, c: COLOR.green },
    { x: 19, y: 44, h: 24, c: COLOR.green },
    { x: 41, y: 44, h: 24, c: COLOR.green },
  ],
  5: [
    { x: 17, y: 14, h: 24, c: COLOR.green },
    { x: 43, y: 14, h: 24, c: COLOR.green },
    { x: 30, y: 29, h: 24, c: COLOR.red },
    { x: 17, y: 44, h: 24, c: COLOR.green },
    { x: 43, y: 44, h: 24, c: COLOR.green },
  ],
  6: [
    { x: 17, y: 14, h: 24, c: COLOR.green },
    { x: 30, y: 14, h: 24, c: COLOR.green },
    { x: 43, y: 14, h: 24, c: COLOR.green },
    { x: 17, y: 44, h: 24, c: COLOR.green },
    { x: 30, y: 44, h: 24, c: COLOR.green },
    { x: 43, y: 44, h: 24, c: COLOR.green },
  ],
  7: [
    { x: 30, y: 10, h: 19, c: COLOR.red },
    { x: 17, y: 32, h: 18, c: COLOR.green },
    { x: 30, y: 32, h: 18, c: COLOR.green },
    { x: 43, y: 32, h: 18, c: COLOR.green },
    { x: 17, y: 53, h: 18, c: COLOR.green },
    { x: 30, y: 53, h: 18, c: COLOR.green },
    { x: 43, y: 53, h: 18, c: COLOR.green },
  ],
  8: [
    { x: 15, y: 12, h: 21, c: COLOR.green },
    { x: 45, y: 12, h: 21, c: COLOR.green },
    { x: 24, y: 17, h: 17, c: COLOR.green, rot: -28 },
    { x: 36, y: 17, h: 17, c: COLOR.green, rot: 28 },
    { x: 15, y: 49, h: 21, c: COLOR.green },
    { x: 45, y: 49, h: 21, c: COLOR.green },
    { x: 24, y: 48, h: 17, c: COLOR.green, rot: 28 },
    { x: 36, y: 48, h: 17, c: COLOR.green, rot: -28 },
  ],
  9: [
    { x: 17, y: 12, h: 18, c: COLOR.green },
    { x: 30, y: 12, h: 18, c: COLOR.red },
    { x: 43, y: 12, h: 18, c: COLOR.green },
    { x: 17, y: 32, h: 18, c: COLOR.green },
    { x: 30, y: 32, h: 18, c: COLOR.red },
    { x: 43, y: 32, h: 18, c: COLOR.green },
    { x: 17, y: 52, h: 18, c: COLOR.green },
    { x: 30, y: 52, h: 18, c: COLOR.red },
    { x: 43, y: 52, h: 18, c: COLOR.green },
  ],
};

function pinSvg(p, isRed) {
  const c = isRed ? COLOR.redBright : p.color;
  if (p.ornate) {
    // 一筒：放射状の紋様
    const petals = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i * 45 * Math.PI) / 180;
      const px = p.x + Math.cos(ang) * 9.5;
      const py = p.y + Math.sin(ang) * 9.5;
      petals.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.7" fill="${i % 2 === 0 ? COLOR.green : COLOR.red}" />`);
    }
    return `
      <circle cx="${p.x}" cy="${p.y}" r="${p.r}" fill="#fffdf8" stroke="${COLOR.navy}" stroke-width="2.6" />
      <circle cx="${p.x}" cy="${p.y}" r="${p.r - 3.3}" fill="none" stroke="${COLOR.green}" stroke-width="1.3" stroke-dasharray="3.4 2.2" />
      ${petals.join('')}
      <circle cx="${p.x}" cy="${p.y}" r="6.0" fill="${COLOR.red}" stroke="#fffdf8" stroke-width="1.4" />
      <circle cx="${p.x}" cy="${p.y}" r="2.2" fill="#fffdf8" />
    `;
  }
  return `
    <circle cx="${p.x}" cy="${p.y}" r="${p.r}" fill="#fffdf8" stroke="${c}" stroke-width="2.1" />
    <circle cx="${p.x}" cy="${p.y}" r="${(p.r * 0.62).toFixed(1)}" fill="${c}" />
    <circle cx="${p.x}" cy="${p.y}" r="${(p.r * 0.28).toFixed(1)}" fill="#fffdf8" />
  `;
}

function bambooStickSvg(b, isRed) {
  const c = isRed ? COLOR.redBright : b.c;
  const w = 6.2;
  const x = b.x - w / 2;
  const midY = b.y + b.h / 2;
  const inner = `
    <rect x="${x.toFixed(1)}" y="${b.y.toFixed(1)}" width="${w}" height="${b.h.toFixed(1)}" rx="2.7" fill="${c}" />
    <line x1="${(b.x - 1.2).toFixed(1)}" y1="${(b.y + 3.5).toFixed(1)}" x2="${(b.x - 1.2).toFixed(1)}" y2="${(b.y + b.h - 3.5).toFixed(1)}" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.1" stroke-linecap="round" />
    <rect x="${(x - 0.8).toFixed(1)}" y="${(midY - 1.3).toFixed(1)}" width="${(w + 1.6).toFixed(1)}" height="2.6" rx="1" fill="#fffdf8" />
  `;
  if (b.rot) {
    return `<g transform="rotate(${b.rot} ${b.x} ${midY})">${inner}</g>`;
  }
  return inner;
}

function oneSouBirdSvg() {
  // 一索：竹を背景にした孔雀・鳥のデフォルメ紋様
  return `
    <g>
      <circle cx="30" cy="43" r="19" fill="#e9f5ee" stroke="${COLOR.green}" stroke-width="1.4" />
      <path d="M18 55 C16 42, 22 28, 30 22 C33 20, 35 15, 31 14 C35 12, 40 16, 39 22 C39 26, 44 33, 43 45 C42 54, 34 61, 24 63 Z" fill="${COLOR.green}" />
      <path d="M23 48 C25 39, 31 32, 36 30 C39 36, 38 46, 33 53 Z" fill="#22a06b" />
      <path d="M28 56 L22 68 M32 56 L38 68 M30 57 L30 70" stroke="${COLOR.green}" stroke-width="2.6" stroke-linecap="round" />
      <circle cx="34" cy="21" r="1.8" fill="#fffdf8" />
      <path d="M39 20 L46 18 L40 23 Z" fill="${COLOR.red}" />
      <circle cx="29" cy="42" r="3.4" fill="${COLOR.red}" stroke="#fffdf8" stroke-width="1.2" />
      <circle cx="24" cy="51" r="2.2" fill="${COLOR.red}" />
      <circle cx="35" cy="50" r="2.2" fill="${COLOR.gold}" />
    </g>
  `;
}

function tileFaceMarkup(id, isRed) {
  if (id === 'back') {
    return `
      <rect x="2" y="2" width="56" height="78" rx="7" fill="${COLOR.backBorder}" />
      <rect x="3" y="3" width="54" height="72" rx="6" fill="${COLOR.backFill}" stroke="#349473" stroke-width="1.4" />
      <rect x="9" y="9" width="42" height="60" rx="4" fill="none" stroke="#8fd3ba" stroke-opacity="0.35" stroke-width="1.4" />
    `;
  }

  const suit = tileSuit(id);
  const rank = tileRank(id);
  let face = '';

  if (suit === 'm') {
    const numColor = isRed ? COLOR.redBright : COLOR.ink;
    const wanColor = isRed ? COLOR.redBright : COLOR.red;
    face = `
      <text x="30" y="33" text-anchor="middle" font-size="27" font-weight="800" fill="${numColor}" font-family="'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',Georgia,serif">${KANJI_NUMS[rank - 1]}</text>
      <text x="30" y="65" text-anchor="middle" font-size="28" font-weight="900" fill="${wanColor}" font-family="'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',Georgia,serif">萬</text>
    `;
  } else if (suit === 'p') {
    face = PIN_LAYOUTS[rank].map((p) => pinSvg(p, isRed)).join('');
  } else if (suit === 's') {
    if (rank === 1) {
      face = oneSouBirdSvg();
    } else {
      face = SOU_LAYOUTS[rank].map((b) => bambooStickSvg(b, isRed)).join('');
    }
  } else {
    const ch = HONOR_NAMES[id] || '?';
    if (id === 31) {
      // 白：特徴的な二重枠
      face = `
        <rect x="11" y="13" width="38" height="54" rx="5" fill="#faf7f0" stroke="#7c8798" stroke-width="2.4" />
        <rect x="15.5" y="17.5" width="29" height="45" rx="3" fill="none" stroke="#aeb7c4" stroke-width="1.3" />
      `;
    } else {
      const col = id === 32 ? COLOR.green : id === 33 ? COLOR.red : COLOR.ink;
      face = `
        <text x="30" y="55" text-anchor="middle" font-size="40" font-weight="900" fill="${col}" font-family="'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',Georgia,serif">${ch}</text>
      `;
    }
  }

  const redBadge = isRed
    ? `<circle cx="49" cy="12" r="3.4" fill="${COLOR.redBright}" stroke="#fff" stroke-width="0.9" />`
    : '';

  return `
    <rect x="1.5" y="2.5" width="57" height="78" rx="7" fill="#bfb29a" />
    <rect x="1.5" y="1" width="57" height="74" rx="7" fill="#fffdf8" stroke="${COLOR.rim}" stroke-width="1.3" />
    <rect x="4" y="3.5" width="52" height="69" rx="5" fill="#f7f2e8" />
    <rect x="5" y="4.5" width="50" height="67" rx="4.5" fill="#fffcf5" />
    ${face}
    ${redBadge}
  `;
}

/**
 * インライン SVG 文字列を返す
 */
export function renderTileSvg(id, isRed = false, options = {}) {
  const { className = '', decorative = false, title = null } = options;
  const label = id === 'back' ? '裏牌' : title || tileToJapanese(id, isRed);
  const a11y = decorative
    ? 'aria-hidden="true" focusable="false"'
    : `role="img" aria-label="${label}"`;
  const titleTag = decorative ? '' : `<title>${label}</title>`;
  return `<svg class="mj-tile-svg ${className}" viewBox="0 0 60 82" xmlns="http://www.w3.org/2000/svg" ${a11y}>${titleTag}${tileFaceMarkup(id, isRed)}</svg>`;
}

/**
 * Canvas 2D コンテキストへ同期的に牌を描画（写真認識テンプレート & サンプル写真生成で共用）
 */
export function drawTileOnCanvas(ctx, id, isRed, x, y, w, h) {
  ctx.save();
  ctx.translate(x, y);
  const sx = w / 60;
  const sy = h / 82;
  ctx.scale(sx, sy);

  const roundRect = (rx, ry, rw, rh, rad) => {
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, rad);
  };

  if (id === 'back') {
    ctx.fillStyle = COLOR.backBorder;
    roundRect(2, 2, 56, 78, 7);
    ctx.fill();
    ctx.fillStyle = COLOR.backFill;
    roundRect(3, 3, 54, 72, 6);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Side lip & ivory face
  ctx.fillStyle = '#bfb29a';
  roundRect(1.5, 2.5, 57, 78, 7);
  ctx.fill();

  ctx.fillStyle = '#fffdf8';
  ctx.strokeStyle = COLOR.rim;
  ctx.lineWidth = 1.3;
  roundRect(1.5, 1, 57, 74, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fffcf5';
  roundRect(5, 4.5, 50, 67, 4.5);
  ctx.fill();

  const suit = tileSuit(id);
  const rank = tileRank(id);

  if (suit === 'm') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '800 27px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",Georgia,serif';
    ctx.fillStyle = isRed ? COLOR.redBright : COLOR.ink;
    ctx.fillText(KANJI_NUMS[rank - 1], 30, 33);
    ctx.font = '900 28px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",Georgia,serif';
    ctx.fillStyle = isRed ? COLOR.redBright : COLOR.red;
    ctx.fillText('萬', 30, 65);
  } else if (suit === 'p') {
    for (const p of PIN_LAYOUTS[rank]) {
      const c = isRed ? COLOR.redBright : p.color;
      if (p.ornate) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = '#fffdf8';
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = COLOR.navy;
        ctx.stroke();

        for (let i = 0; i < 8; i++) {
          const ang = (i * 45 * Math.PI) / 180;
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(ang) * 9.5, p.y + Math.sin(ang) * 9.5, 2.7, 0, Math.PI * 2);
          ctx.fillStyle = i % 2 === 0 ? COLOR.green : COLOR.red;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = COLOR.red;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#fffdf8';
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = '#fffdf8';
        ctx.fill();
        ctx.lineWidth = 2.1;
        ctx.strokeStyle = c;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.62, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = '#fffdf8';
        ctx.fill();
      }
    }
  } else if (suit === 's') {
    if (rank === 1) {
      ctx.beginPath();
      ctx.arc(30, 43, 19, 0, Math.PI * 2);
      ctx.fillStyle = '#e9f5ee';
      ctx.fill();
      ctx.strokeStyle = COLOR.green;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(18, 55);
      ctx.bezierCurveTo(16, 42, 22, 28, 30, 22);
      ctx.bezierCurveTo(33, 20, 35, 15, 31, 14);
      ctx.bezierCurveTo(35, 12, 40, 16, 39, 22);
      ctx.bezierCurveTo(39, 26, 44, 33, 43, 45);
      ctx.bezierCurveTo(42, 54, 34, 61, 24, 63);
      ctx.closePath();
      ctx.fillStyle = COLOR.green;
      ctx.fill();

      ctx.strokeStyle = COLOR.green;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(28, 56);
      ctx.lineTo(22, 68);
      ctx.moveTo(32, 56);
      ctx.lineTo(38, 68);
      ctx.moveTo(30, 57);
      ctx.lineTo(30, 70);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(34, 21, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = '#fffdf8';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(39, 20);
      ctx.lineTo(46, 18);
      ctx.lineTo(40, 23);
      ctx.closePath();
      ctx.fillStyle = COLOR.red;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(29, 42, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = COLOR.red;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(24, 51, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = COLOR.red;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(35, 50, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = COLOR.gold;
      ctx.fill();
    } else {
      for (const b of SOU_LAYOUTS[rank]) {
        const c = isRed ? COLOR.redBright : b.c;
        const bw = 6.2;
        const midY = b.y + b.h / 2;
        ctx.save();
        if (b.rot) {
          ctx.translate(b.x, midY);
          ctx.rotate((b.rot * Math.PI) / 180);
          ctx.translate(-b.x, -midY);
        }
        ctx.fillStyle = c;
        roundRect(b.x - bw / 2, b.y, bw, b.h, 2.7);
        ctx.fill();
        ctx.fillStyle = '#fffdf8';
        roundRect(b.x - bw / 2 - 0.8, midY - 1.3, bw + 1.6, 2.6, 1);
        ctx.fill();
        ctx.restore();
      }
    }
  } else {
    if (id === 31) {
      ctx.fillStyle = '#faf7f0';
      ctx.strokeStyle = '#7c8798';
      ctx.lineWidth = 2.4;
      roundRect(11, 13, 38, 54, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#aeb7c4';
      ctx.lineWidth = 1.3;
      roundRect(15.5, 17.5, 29, 45, 3);
      ctx.stroke();
    } else {
      const col = id === 32 ? COLOR.green : id === 33 ? COLOR.red : COLOR.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = '900 40px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",Georgia,serif';
      ctx.fillStyle = col;
      ctx.fillText(HONOR_NAMES[id] || '?', 30, 55);
    }
  }

  if (isRed) {
    ctx.beginPath();
    ctx.arc(49, 12, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = COLOR.redBright;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 37種すべての標準牌カタログ
 */
export function getAllTileOptions() {
  const list = [];
  for (let id = 0; id < 34; id++) {
    list.push({ id, isRed: false });
    if (id === 4 || id === 13 || id === 22) {
      list.push({ id, isRed: true });
    }
  }
  return list;
}
