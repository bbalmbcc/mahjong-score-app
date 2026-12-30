import {
  DEFAULT_RULES,
  WIND_NAMES,
  calculateScore,
  formatTilesMpsz,
  nextDoraTile,
  parseMpszString,
  sortTiles,
  tileRank,
  tileSuit,
  tileToJapanese,
} from './mahjong-engine.js';
import { getAllTileOptions, renderTileSvg } from './tile-svg.js';
import {
  SAMPLE_PHOTO_PRESETS,
  analyzeMahjongPhoto,
  analyzeWithGeminiVision,
  drawScanPreview,
  generateSamplePhotoCanvas,
  slotsToMpsz,
} from './photo-scanner.js';

const PRESET_HANDS = [
  {
    id: 'default',
    label: '立直・平和・赤ドラ',
    mpsz: '234m067p345s44p678s',
    winTileIndex: 13, // 8s ryanmen
    melds: [],
    isDealer: false,
    isTsumo: false,
    roundWind: 27,
    seatWind: 28,
    doraIndicators: [1], // 2m -> 3m (1枚)
    uraDoraIndicators: [11], // 3p -> 4p (2枚)
    flags: { riichi: true },
  },
  {
    id: 'pinfu_tsumo',
    label: '平和ツモ (20符)',
    mpsz: '123m456p234s99p678m',
    winTileIndex: 13,
    melds: [],
    isDealer: false,
    isTsumo: true,
    roundWind: 27,
    seatWind: 28,
    doraIndicators: [],
    uraDoraIndicators: [],
    flags: {},
  },
  {
    id: 'honitsu_open',
    label: '混一色・鳴き (親)',
    mpsz: '123456m111z55z',
    winTileIndex: 10,
    melds: [{ type: 'chi', mpsz: '789m' }],
    isDealer: true,
    isTsumo: false,
    roundWind: 27,
    seatWind: 27,
    doraIndicators: [],
    uraDoraIndicators: [],
    flags: {},
  },
  {
    id: 'chiitoi',
    label: '七対子 (25符)',
    mpsz: '11m22m55p77p33s99s66z',
    winTileIndex: 13,
    melds: [],
    isDealer: false,
    isTsumo: false,
    roundWind: 27,
    seatWind: 28,
    doraIndicators: [0], // 1m -> 2m (2枚)
    uraDoraIndicators: [],
    flags: {},
  },
  {
    id: 'kokushi',
    label: '国士無双13面',
    mpsz: '19m19p19s1234567z1m',
    winTileIndex: 13,
    melds: [],
    isDealer: false,
    isTsumo: false,
    roundWind: 27,
    seatWind: 28,
    doraIndicators: [],
    uraDoraIndicators: [],
    flags: {},
  },
];

const WAIT_LABELS = {
  ryanmen: '両面待ち',
  kanchan: '嵌張待ち',
  penchan: '辺張待ち',
  tanki: '単騎待ち',
  shanpon: '双碰待ち',
  kokushi: '国士待ち',
  kokushi13: '十三面待ち',
};

const MELD_LABELS = {
  chi: 'チー',
  pon: 'ポン',
  minkan: '明槓',
  ankan: '暗槓',
};

const STORAGE_KEY_API = 'mj_score_gemini_key';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getInitialGeminiKey() {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY_API) || '';
  } catch {
    return '';
  }
}

const state = {
  closedTiles: [],
  winTileIndex: -1,
  melds: [],
  removeMode: false,
  inputTarget: 'closed', // 'closed' | 'chi' | 'pon' | 'minkan' | 'ankan' | 'dora' | 'ura'
  activeTab: 'manual', // 'manual' | 'photo'
  isDealer: false,
  isTsumo: false,
  roundWind: 27,
  seatWind: 28,
  doraMode: 'indicator', // 'indicator' | 'manual'
  doraIndicators: [],
  uraDoraIndicators: [],
  manualDora: 0,
  manualUraDora: 0,
  manualRedDora: null,
  flags: {
    riichi: false,
    doubleRiichi: false,
    ippatsu: false,
    rinshan: false,
    chankan: false,
    haitei: false,
    tenhou: false,
    chiihou: false,
  },
  honba: 0,
  riichiSticks: 0,
  rules: { ...DEFAULT_RULES },
  useGeminiVision: false,
  geminiApiKey: getInitialGeminiKey(),
  mpszError: '',
  mpszOk: '',
  pickerNotice: '',
  // Photo scanner state
  scanSourceCanvas: null,
  scanResult: null,
  scanTarget: 'hand', // 'hand' | 'dora' | 'ura'
  scanExpectedCount: 'auto',
  scanCropRect: null,
  scanDragRect: null,
  scanDragStart: null,
  scanLastLabel: '',
  scanSelectedIndex: -1,
  scanStatusMsg: '',
  scanStatusKind: 'normal', // 'normal' | 'ok' | 'error'
  scanShowAllPicker: false,
  cameraStream: null,
};

const els = {};

function cacheElements() {
  const ids = [
    'brand-emblem',
    'preset-bar',
    'btn-open-settings',
    'btn-reset-all',
    'tray-count-badge',
    'btn-sort-hand',
    'btn-toggle-remove',
    'btn-undo-tile',
    'hand-tray-content',
    'tray-hint-text',
    'tenpai-waits-bar',
    'tab-manual',
    'tab-photo',
    'panel-manual',
    'panel-photo',
    'target-pills',
    'meld-builder-banner',
    'picker-suits',
    'picker-notice',
    'mpsz-input',
    'btn-apply-mpsz',
    'mpsz-feedback',
    'dropzone',
    'photo-file-input',
    'btn-select-photo',
    'btn-open-camera',
    'sample-photo-row',
    'camera-box',
    'camera-video',
    'btn-capture-camera',
    'btn-close-camera',
    'scan-target-select',
    'scan-count-select',
    'btn-rotate-photo',
    'btn-reset-crop',
    'btn-rescan',
    'scan-status',
    'scan-preview-section',
    'scan-preview-canvas',
    'verify-strip',
    'verify-editor',
    'btn-apply-scan',
    'dora-indicator-panel',
    'dora-manual-panel',
    'dora-ind-list',
    'ura-ind-list',
    'btn-add-dora-ind',
    'btn-add-ura-ind',
    'ura-ignored-note',
    'btn-enable-riichi-from-ura',
    'auto-red-count',
    'val-manual-dora',
    'val-manual-ura',
    'val-manual-red',
    'ura-manual-ignored-note',
    'btn-enable-riichi-from-manual',
    'flags-grid',
    'input-honba',
    'input-riichi-sticks',
    'result-panel',
    'settings-dialog',
    'btn-close-settings',
    'btn-save-settings',
    'opt-kiriage',
    'opt-open-tanyao',
    'opt-double-yakuman',
    'opt-kazoe',
    'opt-double-wind-fu',
    'opt-use-gemini',
    'opt-gemini-key',
  ];
  for (const id of ids) {
    els[id] = document.getElementById(id);
  }
}

function getAllUsedCounts() {
  const counts = new Array(34).fill(0);
  for (const t of state.closedTiles) counts[t.id]++;
  for (const m of state.melds) {
    for (const t of m.tiles) counts[t.id]++;
  }
  for (const id of state.doraIndicators) counts[id]++;
  for (const id of state.uraDoraIndicators) counts[id]++;
  return counts;
}

function getHandUsedCounts() {
  const counts = new Array(34).fill(0);
  for (const t of state.closedTiles) counts[t.id]++;
  for (const m of state.melds) {
    for (const t of m.tiles) counts[t.id]++;
  }
  return counts;
}

function getRedUsedMap() {
  const reds = { 4: false, 13: false, 22: false };
  for (const t of state.closedTiles) {
    if (t.isRed) reds[t.id] = true;
  }
  for (const m of state.melds) {
    for (const t of m.tiles) {
      if (t.isRed) reds[t.id] = true;
    }
  }
  return reds;
}

function loadPreset(preset) {
  const parsed = parseMpszString(preset.mpsz);
  state.closedTiles = parsed.tiles;
  state.winTileIndex =
    Number.isInteger(preset.winTileIndex) && preset.winTileIndex < parsed.tiles.length
      ? preset.winTileIndex
      : parsed.tiles.length - 1;
  state.melds = (preset.melds || []).map((m) => ({
    type: m.type,
    tiles: parseMpszString(m.mpsz).tiles,
  }));
  state.isDealer = Boolean(preset.isDealer);
  state.isTsumo = Boolean(preset.isTsumo);
  state.roundWind = preset.roundWind ?? 27;
  state.seatWind = preset.isDealer ? 27 : (preset.seatWind ?? 28);
  state.doraMode = 'indicator';
  state.doraIndicators = [...(preset.doraIndicators || [])];
  state.uraDoraIndicators = [...(preset.uraDoraIndicators || [])];
  state.manualDora = 0;
  state.manualUraDora = 0;
  state.manualRedDora = null;
  state.flags = {
    riichi: false,
    doubleRiichi: false,
    ippatsu: false,
    rinshan: false,
    chankan: false,
    haitei: false,
    tenhou: false,
    chiihou: false,
    ...(preset.flags || {}),
  };
  state.honba = 0;
  state.riichiSticks = 0;
  state.removeMode = false;
  state.pickerNotice = '';
  state.mpszError = '';
  state.mpszOk = '';
  if (els['mpsz-input']) {
    els['mpsz-input'].value = formatTilesMpsz(state.closedTiles);
  }
  renderAll();
}

function resetAll() {
  state.closedTiles = [];
  state.winTileIndex = -1;
  state.melds = [];
  state.doraIndicators = [];
  state.uraDoraIndicators = [];
  state.manualDora = 0;
  state.manualUraDora = 0;
  state.manualRedDora = null;
  state.flags = {
    riichi: false,
    doubleRiichi: false,
    ippatsu: false,
    rinshan: false,
    chankan: false,
    haitei: false,
    tenhou: false,
    chiihou: false,
  };
  state.honba = 0;
  state.riichiSticks = 0;
  state.removeMode = false;
  state.pickerNotice = '';
  state.mpszError = '';
  state.mpszOk = '';
  if (els['mpsz-input']) els['mpsz-input'].value = '';
  renderAll();
}

function addTileToState(id, isRed) {
  state.pickerNotice = '';
  const allCounts = getAllUsedCounts();
  const handCounts = getHandUsedCounts();
  const effCount = state.closedTiles.length + state.melds.length * 3;

  if (state.inputTarget === 'dora') {
    if (state.doraIndicators.length >= 5) {
      state.pickerNotice = 'ドラ表示牌は最大5枚まで追加できます';
    } else if (allCounts[id] >= 4) {
      state.pickerNotice = `${tileToJapanese(id)}はすでに4枚使用されています`;
    } else {
      state.doraIndicators.push(id);
      state.doraMode = 'indicator';
    }
    renderAll();
    return;
  }

  if (state.inputTarget === 'ura') {
    if (state.uraDoraIndicators.length >= 5) {
      state.pickerNotice = '裏ドラ表示牌は最大5枚まで追加できます';
    } else if (allCounts[id] >= 4) {
      state.pickerNotice = `${tileToJapanese(id)}はすでに4枚使用されています`;
    } else {
      state.uraDoraIndicators.push(id);
      state.doraMode = 'indicator';
    }
    renderAll();
    return;
  }

  // 副露追加モード
  if (['chi', 'pon', 'minkan', 'ankan'].includes(state.inputTarget)) {
    if (effCount + 3 > 14 || state.melds.length >= 4) {
      state.pickerNotice = 'これ以上副露を追加できません（手牌14枚上限）';
      renderAll();
      return;
    }

    if (state.inputTarget === 'chi') {
      if (id >= 27) {
        state.pickerNotice = '字牌ではチーできません';
        renderAll();
        return;
      }
      const suitBase = Math.floor(id / 9) * 9;
      let startRank = tileRank(id);
      if (startRank > 7) startRank = 7;
      const seqIds = [suitBase + startRank - 1, suitBase + startRank, suitBase + startRank + 1];
      if (seqIds.some((sid) => handCounts[sid] >= 4)) {
        state.pickerNotice = 'この順子に必要な牌の残りが足りません';
        renderAll();
        return;
      }
      const tiles = seqIds.map((sid) => ({
        id: sid,
        isRed: isRed && sid === id && tileRank(sid) === 5,
      }));
      state.melds.push({ type: 'chi', tiles });
    } else if (state.inputTarget === 'pon') {
      if (handCounts[id] + 3 > 4) {
        state.pickerNotice = `${tileToJapanese(id)}が3枚残っていないためポンできません`;
        renderAll();
        return;
      }
      const tiles = [
        { id, isRed: isRed && tileRank(id) === 5 },
        { id, isRed: false },
        { id, isRed: false },
      ];
      state.melds.push({ type: 'pon', tiles });
    } else {
      // minkan / ankan
      if (handCounts[id] > 0) {
        state.pickerNotice = `${tileToJapanese(id)}が4枚残っていないためカンできません`;
        renderAll();
        return;
      }
      const redAuto = id === 4 || id === 13 || id === 22;
      const tiles = [
        { id, isRed: redAuto && !getRedUsedMap()[id] },
        { id, isRed: false },
        { id, isRed: false },
        { id, isRed: false },
      ];
      state.melds.push({ type: state.inputTarget, tiles });
    }

    // 手牌超過チェック
    while (state.closedTiles.length + state.melds.length * 3 > 14 && state.closedTiles.length > 0) {
      state.closedTiles.pop();
    }
    state.winTileIndex = state.closedTiles.length - 1;
    state.inputTarget = 'closed';
    renderAll();
    return;
  }

  // 通常の手牌追加
  if (effCount >= 14) {
    state.pickerNotice = 'すでに14枚入力済みです（牌を削除してから追加してください）';
    renderAll();
    return;
  }
  if (handCounts[id] >= 4) {
    state.pickerNotice = `${tileToJapanese(id)}はすでに4枚使用されています`;
    renderAll();
    return;
  }
  state.closedTiles.push({ id, isRed });
  state.winTileIndex = state.closedTiles.length - 1;
  if (els['mpsz-input']) {
    els['mpsz-input'].value = formatTilesMpsz(state.closedTiles);
  }
  renderAll();
}

function removeClosedTile(index) {
  if (index < 0 || index >= state.closedTiles.length) return;
  state.closedTiles.splice(index, 1);
  if (state.closedTiles.length === 0) {
    state.winTileIndex = -1;
  } else if (state.winTileIndex >= state.closedTiles.length) {
    state.winTileIndex = state.closedTiles.length - 1;
  } else if (index < state.winTileIndex) {
    state.winTileIndex--;
  }
  if (els['mpsz-input']) {
    els['mpsz-input'].value = formatTilesMpsz(state.closedTiles);
  }
  renderAll();
}

function sortClosedHand() {
  if (state.closedTiles.length <= 1) return;
  const winTile = state.winTileIndex >= 0 ? state.closedTiles[state.winTileIndex] : null;
  const others = state.closedTiles.filter((_, i) => i !== state.winTileIndex);
  const sorted = sortTiles(others);
  if (winTile) {
    state.closedTiles = [...sorted, winTile];
    state.winTileIndex = state.closedTiles.length - 1;
  } else {
    state.closedTiles = sorted;
  }
  if (els['mpsz-input']) {
    els['mpsz-input'].value = formatTilesMpsz(state.closedTiles);
  }
  renderAll();
}

function renderPresets() {
  const frag = PRESET_HANDS.map(
    (p) => `<button type="button" class="preset-chip" data-preset-id="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
  ).join('');
  els['preset-bar'].innerHTML = `<span class="preset-label">例題:</span>${frag}`;
}

function renderHandTray(scoreResult) {
  const effCount = state.closedTiles.length + state.melds.length * 3;
  const badge = els['tray-count-badge'];
  badge.textContent = `${effCount} / 14枚`;
  badge.classList.remove('is-ready', 'is-warn');
  if (effCount === 14) badge.classList.add('is-ready');
  else if (effCount > 14) badge.classList.add('is-warn');

  els['btn-toggle-remove'].classList.toggle('is-active', state.removeMode);
  els['btn-toggle-remove'].setAttribute('aria-pressed', String(state.removeMode));
  els['tray-hint-text'].textContent = state.removeMode
    ? '削除モード中：牌をタップすると手牌から削除します'
    : '牌をタップすると「アガリ牌」に指定できます';

  const container = els['hand-tray-content'];
  if (state.closedTiles.length === 0 && state.melds.length === 0) {
    container.innerHTML = `<div class="hand-empty-hint">下の牌キーボード、または「写真・カメラ読み取り」から手牌を入力してください。</div>`;
  } else {
    const winIdx =
      state.winTileIndex >= 0 && state.winTileIndex < state.closedTiles.length
        ? state.winTileIndex
        : state.closedTiles.length - 1;

    const closedButtons = state.closedTiles
      .map((t, idx) => {
        if (idx === winIdx && effCount === 14) return '';
        const lbl = tileToJapanese(t.id, t.isRed);
        const actionLabel = state.removeMode ? `${lbl}を削除` : `${lbl}をアガリ牌にする`;
        return `<button type="button" class="tray-tile-btn ${state.removeMode ? 'is-remove-mode' : ''}" data-closed-idx="${idx}" aria-label="${escapeHtml(actionLabel)}">${renderTileSvg(t.id, t.isRed, { decorative: true })}</button>`;
      })
      .join('');

    let winHtml = '';
    if (effCount === 14 && winIdx >= 0 && state.closedTiles[winIdx]) {
      const wt = state.closedTiles[winIdx];
      const lbl = tileToJapanese(wt.id, wt.isRed);
      const actionLabel = state.removeMode ? `アガリ牌 ${lbl}を削除` : `アガリ牌 ${lbl}`;
      winHtml = `
        <div class="win-tile-group">
          <div class="win-tile-slot">
            <button type="button" class="tray-tile-btn is-win ${state.removeMode ? 'is-remove-mode' : ''}" data-closed-idx="${winIdx}" aria-label="${escapeHtml(actionLabel)}">${renderTileSvg(wt.id, wt.isRed, { decorative: true })}</button>
            <span class="win-slot-label">${state.isTsumo ? 'ツモ' : 'ロン'}</span>
          </div>
        </div>
      `;
    }

    const meldsHtml =
      state.melds.length > 0
        ? `<div class="melds-group">${state.melds
            .map((m, mi) => {
              const tilesMarkup =
                m.type === 'ankan'
                  ? [
                      renderTileSvg('back', false, { decorative: true }),
                      renderTileSvg(m.tiles[1].id, m.tiles[1].isRed, { decorative: true }),
                      renderTileSvg(m.tiles[2].id, m.tiles[2].isRed, { decorative: true }),
                      renderTileSvg('back', false, { decorative: true }),
                    ]
                  : m.tiles.map((t) => renderTileSvg(t.id, t.isRed, { decorative: true }));
              return `
                <div class="meld-block">
                  <div class="meld-block-tiles">${tilesMarkup.map((s) => `<span class="meld-tile-sm">${s}</span>`).join('')}</div>
                  <div class="meld-meta">
                    <span>${escapeHtml(MELD_LABELS[m.type])}</span>
                    <button type="button" class="meld-remove-btn" data-meld-idx="${mi}" aria-label="${escapeHtml(MELD_LABELS[m.type])}を削除">×</button>
                  </div>
                </div>
              `;
            })
            .join('')}</div>`
        : '';

    container.innerHTML = `
      <div class="hand-tiles-row">
        <div class="closed-tiles-group">${closedButtons}</div>
        ${winHtml}
        ${meldsHtml}
      </div>
    `;
  }

  // 13枚聴牌時の待ち牌表示
  const waitsBar = els['tenpai-waits-bar'];
  if (scoreResult.status === 'incomplete' && scoreResult.waits?.length > 0) {
    waitsBar.hidden = false;
    waitsBar.innerHTML = `
      <strong>聴牌待ち（タップしてアガリ牌に追加）:</strong>
      ${scoreResult.waits
        .map(
          (id) =>
            `<button type="button" class="tray-tile-btn tenpai-wait-tile" data-wait-id="${id}" aria-label="${escapeHtml(tileToJapanese(id))}をアガリ牌として追加">${renderTileSvg(id, false, { decorative: true })}</button>`
        )
        .join('')}
    `;
  } else {
    waitsBar.hidden = true;
    waitsBar.innerHTML = '';
  }
}

function renderManualPicker() {
  const pills = els['target-pills'].querySelectorAll('button[data-target]');
  pills.forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.target === state.inputTarget));
  });

  const banner = els['meld-builder-banner'];
  const messages = {
    chi: 'チーモード：順子の牌（例: 2m で 2・3・4萬）をタップして1クリック追加',
    pon: 'ポンモード：同じ牌3枚を1クリックで追加',
    minkan: '明槓モード：同じ牌4枚を1クリックで追加（門前崩れ）',
    ankan: '暗槓モード：同じ牌4枚を1クリックで追加（門前維持）',
    dora: 'ドラ表示牌モード：めくれた表示牌をタップ（実際のドラはその次の牌）',
    ura: '裏ドラ表示牌モード：裏ドラ表示牌をタップ（立直時のみ加算）',
  };
  if (messages[state.inputTarget]) {
    banner.hidden = false;
    banner.innerHTML = `<span>${escapeHtml(messages[state.inputTarget])}</span><button type="button" class="btn btn-sm" id="btn-cancel-target">手牌入力に戻る</button>`;
    banner.querySelector('#btn-cancel-target')?.addEventListener('click', () => {
      state.inputTarget = 'closed';
      state.pickerNotice = '';
      renderManualPicker();
    });
  } else {
    banner.hidden = true;
    banner.innerHTML = '';
  }

  const allUsed = getAllUsedCounts();
  const handUsed = getHandUsedCounts();
  const isIndMode = state.inputTarget === 'dora' || state.inputTarget === 'ura';
  const usedRef = isIndMode ? allUsed : handUsed;

  const groups = [
    { label: '萬子', suit: 'm', items: [0, 1, 2, 3, 4, 'r4', 5, 6, 7, 8] },
    { label: '筒子', suit: 'p', items: [9, 10, 11, 12, 13, 'r13', 14, 15, 16, 17] },
    { label: '索子', suit: 's', items: [18, 19, 20, 21, 22, 'r22', 23, 24, 25, 26] },
    { label: '字牌', suit: 'z', items: [27, 28, 29, 30, 31, 32, 33] },
  ];

  els['picker-suits'].innerHTML = groups
    .map((g) => {
      const tilesHtml = g.items
        .map((item) => {
          const isRed = typeof item === 'string';
          const id = isRed ? Number(item.slice(1)) : item;
          const remain = Math.max(0, 4 - usedRef[id]);
          const disabled = remain === 0;
          const lbl = `${tileToJapanese(id, isRed)} 残り${remain}枚`;
          return `
            <button type="button" class="picker-tile-btn ${remain === 0 ? 'is-zero' : ''}" data-pick-id="${id}" data-pick-red="${isRed ? '1' : '0'}" aria-label="${escapeHtml(lbl)}" ${disabled ? 'disabled' : ''}>
              ${renderTileSvg(id, isRed, { decorative: true })}
              <span class="picker-remain" aria-hidden="true">${remain}</span>
            </button>
          `;
        })
        .join('');
      return `
        <div class="suit-row">
          <span class="suit-label">${g.label}</span>
          <div class="suit-tiles">${tilesHtml}</div>
        </div>
      `;
    })
    .join('');

  els['picker-notice'].textContent = state.pickerNotice;
  els['picker-notice'].hidden = !state.pickerNotice;

  const fb = els['mpsz-feedback'];
  if (state.mpszError) {
    fb.textContent = state.mpszError;
    fb.className = 'inline-feedback is-error';
    fb.hidden = false;
  } else if (state.mpszOk) {
    fb.textContent = state.mpszOk;
    fb.className = 'inline-feedback is-ok';
    fb.hidden = false;
  } else {
    fb.hidden = true;
  }
}

function renderConditionsPanel(scoreResult) {
  // Radio sync
  const dealerRadio = document.querySelector(`input[name="is-dealer"][value="${state.isDealer ? 'dealer' : 'child'}"]`);
  if (dealerRadio) dealerRadio.checked = true;
  const winTypeRadio = document.querySelector(`input[name="win-type"][value="${state.isTsumo ? 'tsumo' : 'ron'}"]`);
  if (winTypeRadio) winTypeRadio.checked = true;
  const rwRadio = document.querySelector(`input[name="round-wind"][value="${state.roundWind}"]`);
  if (rwRadio) rwRadio.checked = true;

  // 自風ボタン（親時は東のみ、子時は南西北）
  const seatRadios = document.querySelectorAll('input[name="seat-wind"]');
  seatRadios.forEach((inp) => {
    const val = Number(inp.value);
    const pill = inp.closest('.choice-pill');
    if (state.isDealer) {
      inp.disabled = val !== 27;
      inp.checked = val === 27;
    } else {
      inp.disabled = val === 27;
      inp.checked = val === state.seatWind;
    }
    if (pill) {
      pill.style.opacity = inp.disabled ? '0.38' : '1';
    }
  });

  // Dora mode
  const dmRadio = document.querySelector(`input[name="dora-mode"][value="${state.doraMode}"]`);
  if (dmRadio) dmRadio.checked = true;
  els['dora-indicator-panel'].hidden = state.doraMode !== 'indicator';
  els['dora-manual-panel'].hidden = state.doraMode !== 'manual';

  const allCounts = getHandUsedCounts();
  const autoRedCount =
    state.closedTiles.filter((t) => t.isRed).length +
    state.melds.flatMap((m) => m.tiles).filter((t) => t.isRed).length;

  els['auto-red-count'].textContent = `${autoRedCount}枚`;

  // Indicator lists
  const renderIndList = (arr, kind) => {
    if (arr.length === 0) {
      return `<span style="font-size:0.74rem;color:var(--muted-foreground);">未登録</span>`;
    }
    return arr
      .map((indId, idx) => {
        const targetId = nextDoraTile(indId);
        const hit = allCounts[targetId];
        return `
          <span class="dora-chip">
            ${renderTileSvg(indId, false, { decorative: true })}
            <span aria-hidden="true">→</span>
            ${renderTileSvg(targetId, false, { decorative: true })}
            <span>×${hit}</span>
            <button type="button" class="dora-chip-del" data-del-ind="${kind}" data-del-idx="${idx}" aria-label="${escapeHtml(tileToJapanese(indId))}の表示牌を削除">×</button>
          </span>
        `;
      })
      .join('');
  };

  els['dora-ind-list'].innerHTML = renderIndList(state.doraIndicators, 'dora');
  els['ura-ind-list'].innerHTML = renderIndList(state.uraDoraIndicators, 'ura');

  const isMenzen = state.melds.every((m) => m.type === 'ankan');
  const activeRiichi = isMenzen && (state.flags.riichi || state.flags.doubleRiichi);
  els['ura-ignored-note'].hidden = !(state.uraDoraIndicators.length > 0 && !activeRiichi);
  els['ura-manual-ignored-note'].hidden = !(state.manualUraDora > 0 && !activeRiichi);

  // Manual steppers
  els['val-manual-dora'].textContent = String(state.manualDora);
  els['val-manual-ura'].textContent = String(state.manualUraDora);
  els['val-manual-red'].textContent = String(state.manualRedDora === null ? autoRedCount : state.manualRedDora);

  // Flags
  const kanExists = state.melds.some((m) => m.type === 'minkan' || m.type === 'ankan');
  const flagDefs = [
    { key: 'riichi', label: '立直', disabled: !isMenzen },
    { key: 'doubleRiichi', label: 'ダブル立直', disabled: !isMenzen },
    { key: 'ippatsu', label: '一発', disabled: !activeRiichi },
    { key: 'rinshan', label: '嶺上開花', disabled: !state.isTsumo || !kanExists },
    { key: 'chankan', label: '槍槓', disabled: state.isTsumo },
    { key: 'haitei', label: state.isTsumo ? '海底摸月' : '河底撈魚', disabled: false },
    {
      key: state.isDealer ? 'tenhou' : 'chiihou',
      label: state.isDealer ? '天和' : '地和',
      disabled: !state.isTsumo || !isMenzen || state.melds.length > 0,
    },
  ];

  els['flags-grid'].innerHTML = flagDefs
    .map((f) => {
      const checked = Boolean(state.flags[f.key]);
      return `
        <label class="flag-check ${f.disabled ? 'is-disabled' : ''}">
          <input type="checkbox" data-flag="${f.key}" ${checked ? 'checked' : ''} ${f.disabled ? 'disabled' : ''}>
          <span>${escapeHtml(f.label)}</span>
        </label>
      `;
    })
    .join('');

  els['input-honba'].value = String(state.honba);
  els['input-riichi-sticks'].value = String(state.riichiSticks);
}

function renderScorePanel(res) {
  const panel = els['result-panel'];
  const roleLabel = state.isDealer ? '親（東家）' : `子（${WIND_NAMES[state.seatWind] || '南'}家）`;
  const roundLabel = `${WIND_NAMES[state.roundWind] || '東'}場`;
  const winModeLabel = state.isTsumo ? 'ツモ' : 'ロン';

  const metaBadges = `
    <div class="score-meta-row">
      <span class="meta-badge ${state.isDealer ? 'is-dealer' : ''}">${escapeHtml(roleLabel)}</span>
      <span class="meta-badge">${escapeHtml(roundLabel)}</span>
      <span class="meta-badge">${escapeHtml(winModeLabel)}</span>
      ${res.tier ? `<span class="meta-badge is-tier">${escapeHtml(res.tier)}</span>` : ''}
    </div>
  `;

  if (res.status === 'incomplete' || res.status === 'invalid' || res.status === 'not_winning') {
    const heroClass = res.status === 'invalid' ? 'is-error' : 'is-warn';
    const titleText =
      res.status === 'invalid'
        ? '入力エラー'
        : res.status === 'not_winning'
        ? '和了形ではありません'
        : res.effectiveCount === 13 && res.waits?.length > 0
        ? `聴牌（${res.waits.length}面待ち）`
        : '牌を入力中';
    panel.innerHTML = `
      <div class="panel-heading"><span>翻・符・点数計算結果</span></div>
      <div class="score-hero ${heroClass}">
        ${metaBadges}
        <div class="score-main-points" style="font-size:1.3rem;">${escapeHtml(titleText)}</div>
        <div class="score-extras">${escapeHtml(res.message)}</div>
      </div>
    `;
    return;
  }

  // no_yaku or ok
  let mainPointText = '役なし（和了不可）';
  let extraText = '';
  let heroMod = '';

  if (res.status === 'no_yaku') {
    heroMod = 'is-error';
    extraText = res.message;
  } else {
    if (res.isYakuman) heroMod = 'is-yakuman';
    if (state.isDealer) {
      if (state.isTsumo) {
        mainPointText = `${res.payment.tsumoAll.toLocaleString()}点 オール`;
        extraText = `合計 ${res.payment.total.toLocaleString()}点`;
      } else {
        mainPointText = `${res.payment.ron.toLocaleString()}点`;
      }
    } else {
      if (state.isTsumo) {
        mainPointText = `${res.payment.tsumoChild.toLocaleString()} / ${res.payment.tsumoDealer.toLocaleString()}点`;
        extraText = `子 ${res.payment.tsumoChild.toLocaleString()}点 ・ 親 ${res.payment.tsumoDealer.toLocaleString()}点（合計 ${res.payment.total.toLocaleString()}点）`;
      } else {
        mainPointText = `${res.payment.ron.toLocaleString()}点`;
      }
    }

    if (res.honba > 0 || res.riichiSticks > 0) {
      const parts = [];
      if (res.honba > 0) parts.push(`${res.honba}本場 (+${(res.honba * 300).toLocaleString()}点)`);
      if (res.riichiSticks > 0) parts.push(`供託${res.riichiSticks}本 (+${(res.riichiSticks * 1000).toLocaleString()}点)`);
      extraText += `${extraText ? ' ／ ' : ''}${parts.join('・')} → 受取計 ${res.payment.totalWithExtras.toLocaleString()}点`;
    }
  }

  const hanFuLine = res.isYakuman
    ? `${escapeHtml(res.tier)}（${res.yakumanCount}倍）`
    : res.decomposition?.form === 'kokushi'
    ? '国士無双'
    : `${res.totalHan}翻 / ${res.fu}符${res.doraHan > 0 ? `（うちドラ${res.doraHan}翻）` : ''}`;

  const warningsHtml =
    res.warnings && res.warnings.length > 0
      ? `<ul class="warning-list">${res.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>`
      : '';

  const yakuListHtml =
    res.yakuList && res.yakuList.length > 0
      ? `<ul class="yaku-list">${res.yakuList
          .map(
            (y) => `
              <li class="yaku-item ${y.isDora ? 'is-dora' : ''}">
                <span>${escapeHtml(y.name)}</span>
                <span class="yaku-han">${y.yakuman ? (y.yakuman >= 2 ? `${y.yakuman}倍役満` : '役満') : `${y.han}翻`}</span>
              </li>
            `
          )
          .join('')}</ul>`
      : `<p style="margin:0;font-size:0.82rem;color:var(--muted-foreground);">成立している役はありません。立直・役牌・断幺九などの条件を満たしてください。</p>`;

  const fuRows = (res.fuBreakdown || [])
    .map((b) => `<tr><td>${escapeHtml(b.label)}</td><td>+${b.fu}符</td></tr>`)
    .join('');
  const fuFooter =
    res.decomposition?.form === 'chiitoitsu'
      ? `<tr><th scope="row">合計（七対子固定）</th><td>${res.fu}符</td></tr>`
      : res.rawFu !== res.fu
      ? `<tr><th scope="row">合計 ${res.rawFu}符 → 切り上げ</th><td>${res.fu}符</td></tr>`
      : `<tr><th scope="row">合計</th><td>${res.fu}符</td></tr>`;

  // 分解表示
  let decompHtml = '';
  const d = res.decomposition;
  if (d?.form === 'standard') {
    const groups = d.allMentsu.map((m) => {
      const label =
        m.kind === 'kan'
          ? m.isOpen
            ? '明槓'
            : '暗槓'
          : m.kind === 'koutsu'
          ? m.isOpen
            ? '明刻'
            : '暗刻'
          : '順子';
      return `
        <div class="decomp-group">
          <div class="decomp-group-tiles">${m.tiles.map((id) => `<span class="decomp-tile">${renderTileSvg(id, false, { decorative: true })}</span>`).join('')}</div>
          <span class="decomp-tag">${label}</span>
        </div>
      `;
    });
    groups.push(`
      <div class="decomp-group">
        <div class="decomp-group-tiles">
          <span class="decomp-tile">${renderTileSvg(d.pairId, false, { decorative: true })}</span>
          <span class="decomp-tile">${renderTileSvg(d.pairId, false, { decorative: true })}</span>
        </div>
        <span class="decomp-tag">雀頭</span>
      </div>
    `);
    decompHtml = `<div class="decomp-groups">${groups.join('')}</div><p style="margin:0.4rem 0 0;font-size:0.76rem;color:var(--muted-foreground);">待ち形：<strong>${escapeHtml(WAIT_LABELS[d.waitType] || d.waitType)}</strong>（高点法により自動選択）</p>`;
  } else if (d?.form === 'chiitoitsu') {
    decompHtml = `<div class="decomp-groups">${d.chiitoitsuPairs
      .map(
        (id) => `<div class="decomp-group"><div class="decomp-group-tiles"><span class="decomp-tile">${renderTileSvg(id, false, { decorative: true })}</span><span class="decomp-tile">${renderTileSvg(id, false, { decorative: true })}</span></div><span class="decomp-tag">対子</span></div>`
      )
      .join('')}</div>`;
  } else if (d?.form === 'kokushi') {
    decompHtml = `<p style="margin:0.3rem 0 0;font-size:0.8rem;">国士無双形（${escapeHtml(WAIT_LABELS[d.waitType] || '待ち')}）</p>`;
  }

  panel.innerHTML = `
    <div class="panel-heading">
      <span>翻・符・点数計算結果</span>
      <span style="font-size:0.74rem;color:var(--muted-foreground);">${res.isMenzen ? '門前' : '副露あり'}</span>
    </div>
    <div class="score-hero ${heroMod}">
      ${metaBadges}
      <div class="score-main-points">${escapeHtml(mainPointText)}</div>
      <div class="score-han-fu">${hanFuLine}</div>
      ${extraText ? `<div class="score-extras">${escapeHtml(extraText)}</div>` : ''}
    </div>
    ${warningsHtml}
    <div>
      <h3 style="font-size:0.82rem;font-weight:700;margin-bottom:0.4rem;color:var(--muted-foreground);">成立役・ドラ内訳</h3>
      ${yakuListHtml}
    </div>
    <details class="detail-box" open>
      <summary>符の内訳（${res.fu}符）</summary>
      <div class="detail-body">
        <table class="fu-table">
          <tbody>
            ${fuRows}
            ${fuFooter}
          </tbody>
        </table>
      </div>
    </details>
    <details class="detail-box">
      <summary>採用された面子分解</summary>
      <div class="detail-body">${decompHtml}</div>
    </details>
  `;
}

// --- Photo Scanner Rendering ---
function redrawScannerCanvas() {
  if (!state.scanSourceCanvas || !state.scanResult) return;
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#2563eb';
  drawScanPreview(
    els['scan-preview-canvas'],
    state.scanSourceCanvas,
    state.scanResult,
    state.scanSelectedIndex,
    accent,
    state.scanDragRect
  );
}

function renderScanner() {
  if (els['btn-reset-crop']) {
    els['btn-reset-crop'].hidden = !state.scanCropRect;
  }

  const statusEl = els['scan-status'];
  if (state.scanStatusMsg) {
    statusEl.hidden = false;
    statusEl.textContent = state.scanStatusMsg;
    statusEl.className = `inline-feedback ${state.scanStatusKind === 'error' ? 'is-error' : state.scanStatusKind === 'ok' ? 'is-ok' : ''}`;
  } else {
    statusEl.hidden = true;
  }

  const hasResult = Boolean(state.scanResult && state.scanResult.slots.length > 0);
  els['scan-preview-section'].hidden = !hasResult;
  if (!hasResult) return;

  redrawScannerCanvas();

  els['verify-strip'].innerHTML = state.scanResult.slots
    .map((slot, idx) => {
      const isSel = idx === state.scanSelectedIndex;
      const isLow = slot.confidence < 0.72;
      const pct = Math.round(slot.confidence * 100);
      return `
        <button type="button" class="verify-slot ${isSel ? 'is-selected' : ''} ${isLow ? 'is-low-conf' : ''}" data-scan-idx="${idx}" aria-label="${idx + 1}枚目: ${escapeHtml(tileToJapanese(slot.best.id, slot.best.isRed))}（確信度${pct}%）修正するにはクリック">
          <img class="verify-crop" src="${slot.cropDataUrl}" alt="" width="44" height="58">
          <span class="verify-pred">${renderTileSvg(slot.best.id, slot.best.isRed, { decorative: true })}</span>
          <span class="verify-conf">${idx + 1}・${pct}%</span>
        </button>
      `;
    })
    .join('');

  const editor = els['verify-editor'];
  if (state.scanSelectedIndex >= 0 && state.scanSelectedIndex < state.scanResult.slots.length) {
    const slot = state.scanResult.slots[state.scanSelectedIndex];
    editor.hidden = false;
    const top3Html = slot.top3
      .map(
        (cand) => `
          <button type="button" class="top3-btn" data-fix-id="${cand.id}" data-fix-red="${cand.isRed ? '1' : '0'}">
            ${renderTileSvg(cand.id, cand.isRed, { decorative: true })}
            <span>${escapeHtml(tileToJapanese(cand.id, cand.isRed))}</span>
          </button>
        `
      )
      .join('');

    const allGridHtml = state.scanShowAllPicker
      ? `<div class="suit-tiles" style="margin-top:0.35rem;">${getAllTileOptions()
          .map(
            (opt) => `
              <button type="button" class="picker-tile-btn" style="padding:2px;" data-fix-id="${opt.id}" data-fix-red="${opt.isRed ? '1' : '0'}" aria-label="${escapeHtml(tileToJapanese(opt.id, opt.isRed))}">
                ${renderTileSvg(opt.id, opt.isRed, { decorative: true })}
              </button>
            `
          )
          .join('')}</div>`
      : '';

    editor.innerHTML = `
      <div class="verify-editor-head">
        <span>${state.scanSelectedIndex + 1}枚目を修正（現在: ${escapeHtml(tileToJapanese(slot.best.id, slot.best.isRed))}）</span>
        <div style="display:flex;gap:0.35rem;">
          <button type="button" class="btn btn-sm" id="btn-toggle-all-fix">${state.scanShowAllPicker ? '全牌一覧を閉じる' : '他の牌から選ぶ'}</button>
          <button type="button" class="btn btn-sm btn-danger" id="btn-delete-scan-slot">この枠を削除</button>
        </div>
      </div>
      <div class="top3-row">${top3Html}</div>
      ${allGridHtml}
    `;

    editor.querySelector('#btn-toggle-all-fix')?.addEventListener('click', () => {
      state.scanShowAllPicker = !state.scanShowAllPicker;
      renderScanner();
    });
    editor.querySelector('#btn-delete-scan-slot')?.addEventListener('click', () => {
      state.scanResult.slots.splice(state.scanSelectedIndex, 1);
      state.scanSelectedIndex = Math.min(state.scanSelectedIndex, state.scanResult.slots.length - 1);
      renderScanner();
    });
  } else {
    editor.hidden = true;
    editor.innerHTML = '';
  }
}

async function runScanOnCanvas(sourceCanvas, label = '') {
  state.scanSourceCanvas = sourceCanvas;
  state.scanLastLabel = label || state.scanLastLabel;
  state.scanSelectedIndex = -1;
  state.scanShowAllPicker = false;
  state.scanDragRect = null;

  const base64 = sourceCanvas.toDataURL('image/jpeg', 0.9);
  if (state.useGeminiVision && state.geminiApiKey) {
    state.scanStatusMsg = 'Gemini Vision API で認識中…';
    state.scanStatusKind = 'normal';
    renderScanner();
    try {
      const apiTiles = await analyzeWithGeminiVision(base64, state.geminiApiKey, state.scanTarget);
      state.scanResult = {
        width: sourceCanvas.width,
        height: sourceCanvas.height,
        band: { x: 0, y: 0, w: 1, h: 1 },
        slots: apiTiles.map((t, i) => ({
          index: i,
          bbox: { x: i / apiTiles.length, y: 0.25, w: 1 / apiTiles.length, h: 0.5 },
          cropDataUrl: base64,
          best: t,
          top3: [{ ...t, score: 0.99 }],
          confidence: 0.96,
        })),
        meta: { rows: 1, aspectWarning: false },
        engine: 'gemini-vision',
      };
      state.scanStatusMsg = `Gemini Vision で ${apiTiles.length}枚 を認識しました（内容を確認して反映できます）`;
      state.scanStatusKind = 'ok';
      renderScanner();
      return;
    } catch (err) {
      state.scanStatusMsg = `Gemini Vision に接続できなかったため内蔵オフライン認識に切替ました（${err.message}）`;
      state.scanStatusKind = 'normal';
    }
  }

  const result = analyzeMahjongPhoto(sourceCanvas, {
    expectedCount: state.scanExpectedCount,
    cropRect: state.scanCropRect,
  });
  state.scanResult = result;
  const lowCount = result.slots.filter((s) => s.confidence < 0.72).length;
  const notes = [];
  if (lowCount > 0) notes.push(`確信度低め ${lowCount}枚 → ストリップをタップして修正`);
  if (state.scanTarget === 'hand' && result.slots.length > 14) {
    notes.push('手牌反映時は先頭14枚を反映します。画像上をドラッグして手牌の範囲だけ囲むか、不要な枠を削除してください');
  }
  if (result.meta?.aspectWarning) {
    notes.push('牌が横向きに写っている場合は「90°回転」を押してください');
  }
  const prefix = state.useGeminiVision && state.geminiApiKey ? `${state.scanStatusMsg} ／ ` : '';
  const rowNote = result.meta?.rows > 1 ? `（${result.meta.rows}段）` : '';
  state.scanStatusMsg = `${prefix}${label ? `${label}から ` : ''}${result.slots.length}枚を検出しました${rowNote}${notes.length > 0 ? `（${notes.join('／')}）` : '（下のストリップで確認・修正できます）'}`;
  state.scanStatusKind = 'ok';
  renderScanner();
}

function rotateScanSource90() {
  if (!state.scanSourceCanvas) return;
  const src = state.scanSourceCanvas;
  const rot = document.createElement('canvas');
  rot.width = src.height;
  rot.height = src.width;
  const rctx = rot.getContext('2d');
  rctx.translate(rot.width / 2, rot.height / 2);
  rctx.rotate(Math.PI / 2);
  rctx.drawImage(src, -src.width / 2, -src.height / 2);
  state.scanCropRect = null;
  runScanOnCanvas(rot, '90°回転');
}

function loadImageFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    state.scanStatusMsg = '画像ファイル（JPG/PNG/WebPなど）を選択してください';
    state.scanStatusKind = 'error';
    renderScanner();
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      const maxDim = 1024;
      const sc = Math.max(img.width, img.height) > maxDim ? maxDim / Math.max(img.width, img.height) : 1;
      c.width = Math.max(60, Math.round(img.width * sc));
      c.height = Math.max(60, Math.round(img.height * sc));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      state.scanCropRect = null;
      runScanOnCanvas(c, file.name);
    };
    img.onerror = () => {
      state.scanStatusMsg = '画像の読み込みに失敗しました';
      state.scanStatusKind = 'error';
      renderScanner();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function stopCameraStream() {
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach((t) => t.stop());
    state.cameraStream = null;
  }
  if (els['camera-video']) els['camera-video'].srcObject = null;
  if (els['camera-box']) els['camera-box'].hidden = true;
}

async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    state.scanStatusMsg = 'このブラウザではライブカメラが利用できません。「写真を選択 / カメラ撮影」をご利用ください。';
    state.scanStatusKind = 'error';
    renderScanner();
    return;
  }
  try {
    stopCameraStream();
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false,
    });
    state.cameraStream = stream;
    els['camera-video'].srcObject = stream;
    els['camera-box'].hidden = false;
    state.scanStatusMsg = '牌の列が枠内に収まるように撮影してください';
    state.scanStatusKind = 'normal';
    renderScanner();
  } catch {
    state.scanStatusMsg = 'カメラ起動が拒否または利用不可です。「写真を選択 / カメラ撮影」やサンプル写真をお試しください。';
    state.scanStatusKind = 'error';
    renderScanner();
  }
}

function captureFromCamera() {
  const video = els['camera-video'];
  if (!video.videoWidth || !video.videoHeight) return;
  const c = document.createElement('canvas');
  c.width = video.videoWidth;
  c.height = video.videoHeight;
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  stopCameraStream();
  runScanOnCanvas(c, 'カメラ撮影');
}

function applyScanResult() {
  if (!state.scanResult || state.scanResult.slots.length === 0) return;
  const tiles = state.scanResult.slots.map((s) => ({ id: s.best.id, isRed: Boolean(s.best.isRed) }));
  if (state.scanTarget === 'dora') {
    state.doraMode = 'indicator';
    state.doraIndicators = tiles.slice(0, 5).map((t) => t.id);
  } else if (state.scanTarget === 'ura') {
    state.doraMode = 'indicator';
    state.uraDoraIndicators = tiles.slice(0, 5).map((t) => t.id);
  } else {
    state.melds = [];
    state.closedTiles = tiles.slice(0, 14);
    state.winTileIndex = state.closedTiles.length - 1;
    if (els['mpsz-input']) {
      els['mpsz-input'].value = formatTilesMpsz(state.closedTiles);
    }
  }
  state.mpszError = '';
  state.mpszOk = `写真認識結果（${slotsToMpsz(state.scanResult.slots)}）を反映しました`;
  renderAll();
  els['result-panel']?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderTabs() {
  const isManual = state.activeTab === 'manual';
  els['tab-manual'].setAttribute('aria-selected', String(isManual));
  els['tab-manual'].tabIndex = isManual ? 0 : -1;
  els['panel-manual'].hidden = !isManual;

  els['tab-photo'].setAttribute('aria-selected', String(!isManual));
  els['tab-photo'].tabIndex = !isManual ? 0 : -1;
  els['panel-photo'].hidden = isManual;

  if (isManual) stopCameraStream();
}

function renderAll() {
  const scoreResult = calculateScore({
    closedTiles: state.closedTiles,
    winTileIndex: state.winTileIndex,
    melds: state.melds,
    isDealer: state.isDealer,
    isTsumo: state.isTsumo,
    roundWind: state.roundWind,
    seatWind: state.seatWind,
    doraMode: state.doraMode,
    doraIndicators: state.doraIndicators,
    uraDoraIndicators: state.uraDoraIndicators,
    manualDora: state.manualDora,
    manualUraDora: state.manualUraDora,
    manualRedDora: state.manualRedDora,
    flags: state.flags,
    honba: state.honba,
    riichiSticks: state.riichiSticks,
    rules: state.rules,
  });

  renderTabs();
  renderHandTray(scoreResult);
  renderManualPicker();
  renderConditionsPanel(scoreResult);
  renderScorePanel(scoreResult);
  renderScanner();
}

function bindEvents() {
  // Presets
  els['preset-bar'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-preset-id]');
    if (!btn) return;
    const preset = PRESET_HANDS.find((p) => p.id === btn.dataset.presetId);
    if (preset) loadPreset(preset);
  });

  // Reset
  els['btn-reset-all'].addEventListener('click', resetAll);

  // Settings Dialog
  const dlg = els['settings-dialog'];
  els['btn-open-settings'].addEventListener('click', () => {
    els['opt-kiriage'].checked = state.rules.kiriageMangan;
    els['opt-open-tanyao'].checked = state.rules.openTanyao;
    els['opt-double-yakuman'].checked = state.rules.doubleYakuman;
    els['opt-kazoe'].checked = state.rules.kazoeYakuman;
    els['opt-double-wind-fu'].value = String(state.rules.doubleWindPairFu);
    els['opt-use-gemini'].checked = state.useGeminiVision;
    els['opt-gemini-key'].value = state.geminiApiKey;
    dlg.showModal();
  });
  els['btn-close-settings'].addEventListener('click', () => dlg.close());
  // Fallback light-dismiss for browsers without closedby="any"
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  els['btn-save-settings'].addEventListener('click', () => {
    state.rules.kiriageMangan = els['opt-kiriage'].checked;
    state.rules.openTanyao = els['opt-open-tanyao'].checked;
    state.rules.doubleYakuman = els['opt-double-yakuman'].checked;
    state.rules.kazoeYakuman = els['opt-kazoe'].checked;
    state.rules.doubleWindPairFu = Number(els['opt-double-wind-fu'].value) === 2 ? 2 : 4;
    state.useGeminiVision = els['opt-use-gemini'].checked;
    state.geminiApiKey = els['opt-gemini-key'].value.trim();
    try {
      if (state.geminiApiKey) window.sessionStorage.setItem(STORAGE_KEY_API, state.geminiApiKey);
      else window.sessionStorage.removeItem(STORAGE_KEY_API);
    } catch {
      // ignore storage failure
    }
    dlg.close();
    renderAll();
  });

  // Hand Tray controls
  els['btn-sort-hand'].addEventListener('click', sortClosedHand);
  els['btn-toggle-remove'].addEventListener('click', () => {
    state.removeMode = !state.removeMode;
    renderAll();
  });
  els['btn-undo-tile'].addEventListener('click', () => {
    if (state.closedTiles.length > 0) removeClosedTile(state.closedTiles.length - 1);
  });

  els['hand-tray-content'].addEventListener('click', (e) => {
    const meldDel = e.target.closest('button[data-meld-idx]');
    if (meldDel) {
      state.melds.splice(Number(meldDel.dataset.meldIdx), 1);
      renderAll();
      return;
    }
    const tileBtn = e.target.closest('button[data-closed-idx]');
    if (!tileBtn) return;
    const idx = Number(tileBtn.dataset.closedIdx);
    if (state.removeMode) {
      removeClosedTile(idx);
    } else {
      state.winTileIndex = idx;
      renderAll();
    }
  });

  els['tenpai-waits-bar'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-wait-id]');
    if (!btn) return;
    addTileToState(Number(btn.dataset.waitId), false);
  });

  // Tabs with keyboard navigation
  const tabBtns = [els['tab-manual'], els['tab-photo']];
  tabBtns.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      state.activeTab = i === 0 ? 'manual' : 'photo';
      renderTabs();
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabBtns[(i + 1) % tabBtns.length];
        next.focus();
        next.click();
      } else if (e.key === 'Home') {
        e.preventDefault();
        tabBtns[0].focus();
        tabBtns[0].click();
      } else if (e.key === 'End') {
        e.preventDefault();
        tabBtns[1].focus();
        tabBtns[1].click();
      }
    });
  });

  // Target pills
  els['target-pills'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-target]');
    if (!btn) return;
    state.inputTarget = btn.dataset.target;
    state.pickerNotice = '';
    renderManualPicker();
  });

  // Tile picker
  els['picker-suits'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-pick-id]');
    if (!btn) return;
    addTileToState(Number(btn.dataset.pickId), btn.dataset.pickRed === '1');
  });

  // MPSZ apply
  const applyMpsz = () => {
    const parsed = parseMpszString(els['mpsz-input'].value);
    if (parsed.error) {
      state.mpszError = parsed.error;
      state.mpszOk = '';
      renderManualPicker();
      return;
    }
    state.melds = [];
    state.closedTiles = parsed.tiles.slice(0, 14);
    state.winTileIndex = state.closedTiles.length - 1;
    state.mpszError = '';
    state.mpszOk = `${state.closedTiles.length}枚を反映しました`;
    renderAll();
  };
  els['btn-apply-mpsz'].addEventListener('click', applyMpsz);
  els['mpsz-input'].addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      applyMpsz();
    }
  });

  // Photo scanner
  els['btn-select-photo'].addEventListener('click', () => els['photo-file-input'].click());
  els['photo-file-input'].addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) loadImageFile(file);
    e.target.value = '';
  });

  const dz = els['dropzone'];
  dz.addEventListener('dragover', (e) => {
    e.preventDefault();
    dz.classList.add('is-dragover');
  });
  dz.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    dz.classList.remove('is-dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) loadImageFile(file);
  });

  els['btn-open-camera'].addEventListener('click', openCamera);
  els['btn-capture-camera'].addEventListener('click', captureFromCamera);
  els['btn-close-camera'].addEventListener('click', stopCameraStream);

  els['sample-photo-row'].addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-sample-photo]');
    if (!btn) return;
    const presetId = btn.dataset.samplePhoto;
    const canvas = generateSamplePhotoCanvas(presetId);
    const meta = SAMPLE_PHOTO_PRESETS.find((p) => p.id === presetId);
    state.scanTarget = 'hand';
    state.scanCropRect = null;
    els['scan-target-select'].value = 'hand';
    runScanOnCanvas(canvas, meta?.label || 'サンプル写真');
  });

  els['scan-target-select'].addEventListener('change', (e) => {
    state.scanTarget = e.target.value;
  });

  els['scan-count-select'].addEventListener('change', (e) => {
    state.scanExpectedCount = e.target.value;
    if (state.scanSourceCanvas) runScanOnCanvas(state.scanSourceCanvas, '再解析');
  });

  els['btn-rotate-photo'].addEventListener('click', rotateScanSource90);

  els['btn-reset-crop'].addEventListener('click', () => {
    state.scanCropRect = null;
    if (state.scanSourceCanvas) runScanOnCanvas(state.scanSourceCanvas, '範囲リセット');
  });

  els['btn-rescan'].addEventListener('click', () => {
    if (state.scanSourceCanvas) runScanOnCanvas(state.scanSourceCanvas, '再解析');
  });

  // Drag-to-crop on scan preview canvas
  const scanCanvas = els['scan-preview-canvas'];
  const getNormPoint = (evt) => {
    const rect = scanCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (evt.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (evt.clientY - rect.top) / rect.height)),
    };
  };
  scanCanvas.addEventListener('pointerdown', (e) => {
    if (!state.scanSourceCanvas || !state.scanResult) return;
    scanCanvas.setPointerCapture(e.pointerId);
    const pt = getNormPoint(e);
    state.scanDragStart = pt;
    state.scanDragRect = { x: pt.x, y: pt.y, w: 0, h: 0 };
  });
  scanCanvas.addEventListener('pointermove', (e) => {
    if (!state.scanDragStart) return;
    const pt = getNormPoint(e);
    const x = Math.min(state.scanDragStart.x, pt.x);
    const y = Math.min(state.scanDragStart.y, pt.y);
    const w = Math.abs(pt.x - state.scanDragStart.x);
    const h = Math.abs(pt.y - state.scanDragStart.y);
    state.scanDragRect = { x, y, w, h };
    redrawScannerCanvas();
  });
  const finishDrag = (e) => {
    if (!state.scanDragStart) return;
    const rect = state.scanDragRect;
    state.scanDragStart = null;
    state.scanDragRect = null;
    try {
      scanCanvas.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (rect && rect.w > 0.04 && rect.h > 0.04) {
      state.scanCropRect = rect;
      runScanOnCanvas(state.scanSourceCanvas, '指定範囲');
    } else {
      redrawScannerCanvas();
    }
  };
  scanCanvas.addEventListener('pointerup', finishDrag);
  scanCanvas.addEventListener('pointercancel', finishDrag);

  els['verify-strip'].addEventListener('click', (e) => {
    const slotBtn = e.target.closest('button[data-scan-idx]');
    if (!slotBtn) return;
    state.scanSelectedIndex = Number(slotBtn.dataset.scanIdx);
    state.scanShowAllPicker = false;
    renderScanner();
  });

  els['verify-editor'].addEventListener('click', (e) => {
    const fixBtn = e.target.closest('button[data-fix-id]');
    if (!fixBtn || state.scanSelectedIndex < 0) return;
    const slot = state.scanResult.slots[state.scanSelectedIndex];
    slot.best = { id: Number(fixBtn.dataset.fixId), isRed: fixBtn.dataset.fixRed === '1' };
    slot.confidence = 1;
    state.scanShowAllPicker = false;
    renderScanner();
  });

  els['btn-apply-scan'].addEventListener('click', applyScanResult);

  // Game Conditions
  document.querySelectorAll('input[name="is-dealer"]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      state.isDealer = e.target.value === 'dealer';
      if (state.isDealer) {
        state.seatWind = 27;
        state.flags.chiihou = false;
      } else {
        if (state.seatWind === 27) state.seatWind = 28;
        state.flags.tenhou = false;
      }
      renderAll();
    });
  });

  document.querySelectorAll('input[name="win-type"]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      state.isTsumo = e.target.value === 'tsumo';
      renderAll();
    });
  });

  document.querySelectorAll('input[name="round-wind"]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      state.roundWind = Number(e.target.value);
      renderAll();
    });
  });

  document.querySelectorAll('input[name="seat-wind"]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      state.seatWind = Number(e.target.value);
      renderAll();
    });
  });

  document.querySelectorAll('input[name="dora-mode"]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      state.doraMode = e.target.value;
      renderAll();
    });
  });

  els['btn-add-dora-ind'].addEventListener('click', () => {
    state.activeTab = 'manual';
    state.inputTarget = 'dora';
    renderAll();
    els['picker-suits'].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  els['btn-add-ura-ind'].addEventListener('click', () => {
    state.activeTab = 'manual';
    state.inputTarget = 'ura';
    renderAll();
    els['picker-suits'].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  const handleIndDelete = (e) => {
    const delBtn = e.target.closest('button[data-del-ind]');
    if (!delBtn) return;
    const idx = Number(delBtn.dataset.delIdx);
    if (delBtn.dataset.delInd === 'dora') state.doraIndicators.splice(idx, 1);
    else state.uraDoraIndicators.splice(idx, 1);
    renderAll();
  };
  els['dora-ind-list'].addEventListener('click', handleIndDelete);
  els['ura-ind-list'].addEventListener('click', handleIndDelete);

  const enableRiichi = () => {
    state.flags.riichi = true;
    renderAll();
  };
  els['btn-enable-riichi-from-ura'].addEventListener('click', enableRiichi);
  els['btn-enable-riichi-from-manual'].addEventListener('click', enableRiichi);

  // Manual dora steppers
  document.querySelectorAll('button[data-step-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.stepTarget;
      const delta = Number(btn.dataset.stepDelta);
      if (target === 'dora') {
        state.manualDora = Math.max(0, Math.min(20, state.manualDora + delta));
      } else if (target === 'ura') {
        state.manualUraDora = Math.max(0, Math.min(20, state.manualUraDora + delta));
      } else if (target === 'red') {
        const autoRed =
          state.closedTiles.filter((t) => t.isRed).length +
          state.melds.flatMap((m) => m.tiles).filter((t) => t.isRed).length;
        const curr = state.manualRedDora === null ? autoRed : state.manualRedDora;
        state.manualRedDora = Math.max(0, Math.min(4, curr + delta));
      }
      renderAll();
    });
  });

  // Flags
  els['flags-grid'].addEventListener('change', (e) => {
    const inp = e.target;
    if (!(inp instanceof HTMLInputElement) || !inp.dataset.flag) return;
    const key = inp.dataset.flag;
    state.flags[key] = inp.checked;
    if (key === 'riichi' && inp.checked) state.flags.doubleRiichi = false;
    if (key === 'doubleRiichi' && inp.checked) state.flags.riichi = false;
    if ((key === 'riichi' || key === 'doubleRiichi') && !state.flags.riichi && !state.flags.doubleRiichi) {
      state.flags.ippatsu = false;
    }
    if (key === 'tenhou' && inp.checked) state.flags.chiihou = false;
    if (key === 'chiihou' && inp.checked) state.flags.tenhou = false;
    renderAll();
  });

  els['input-honba'].addEventListener('input', (e) => {
    state.honba = Math.max(0, Math.floor(Number(e.target.value) || 0));
    renderAll();
  });

  els['input-riichi-sticks'].addEventListener('input', (e) => {
    state.riichiSticks = Math.max(0, Math.floor(Number(e.target.value) || 0));
    renderAll();
  });

  // Theme change redraw for canvas
  window.addEventListener('themechange', redrawScannerCanvas);
}

function renderSamplePhotoButtons() {
  els['sample-photo-row'].innerHTML =
    `<span class="preset-label">テスト用サンプル写真:</span>` +
    SAMPLE_PHOTO_PRESETS.map(
      (p) => `<button type="button" class="btn btn-sm" data-sample-photo="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
    ).join('');
}

function init() {
  cacheElements();
  if (els['brand-emblem']) {
    els['brand-emblem'].innerHTML = renderTileSvg(33, false, { decorative: true }); // 中
  }
  renderPresets();
  renderSamplePhotoButtons();
  bindEvents();
  loadPreset(PRESET_HANDS[0]);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
