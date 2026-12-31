import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

function stripModuleSyntax(code) {
  return code
    // Strip multiline and single-line import statements
    .replace(/^\s*import\s+(?:[\s\S]*?\s+from\s+)?['"][^'"]+['"];\s*$/gm, '')
    // Strip export keyword before declarations
    .replace(/^\s*export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '');
}

const htmlSrc = readFileSync(join(rootDir, 'index.html'), 'utf8');
const cssSrc = readFileSync(join(rootDir, 'src/styles.css'), 'utf8');
const engineSrc = stripModuleSyntax(readFileSync(join(rootDir, 'src/mahjong-engine.js'), 'utf8'));
const glossarySrc = stripModuleSyntax(readFileSync(join(rootDir, 'src/mahjong-glossary.js'), 'utf8'));
const tileSvgSrc = stripModuleSyntax(readFileSync(join(rootDir, 'src/tile-svg.js'), 'utf8'));
const physicalProtosSrc = stripModuleSyntax(readFileSync(join(rootDir, 'src/physical-prototypes.js'), 'utf8'));
const scannerSrc = stripModuleSyntax(readFileSync(join(rootDir, 'src/photo-scanner.js'), 'utf8'));
const appSrc = stripModuleSyntax(readFileSync(join(rootDir, 'src/app.js'), 'utf8'));

// Extract <body> inner content from index.html (without module script tag)
const bodyMatch = htmlSrc.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
if (!bodyMatch) throw new Error('Could not find <body> in index.html');
const bodyContent = bodyMatch[1].replace(/<script\s+type="module"[^>]*>[\s\S]*?<\/script>/gi, '').trim();

const bundledJs = `(() => {
'use strict';

// ===== src/mahjong-engine.js =====
${engineSrc}

// ===== src/mahjong-glossary.js =====
${glossarySrc}

// ===== src/tile-svg.js =====
${tileSvgSrc}

// ===== src/physical-prototypes.js =====
${physicalProtosSrc}

// ===== src/photo-scanner.js =====
${scannerSrc}

// ===== src/app.js =====
${appSrc}
})();`;

// Build generative_ui-compliant standalone HTML (ONLY gstatic Tailwind script, NO :root fallback color declarations)
const standaloneHtml = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <title>麻雀 点数計算 — 翻・符カリキュレーター</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 82'%3E%3Crect x='2' y='2' width='56' height='78' rx='8' fill='%23fffdf8' stroke='%23b8aa90' stroke-width='3'/%3E%3Ctext x='30' y='56' text-anchor='middle' font-size='44' font-weight='900' fill='%23c21e1e'%3E%E4%B8%AD%3C/text%3E%3C/svg%3E">
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
  <style>
${cssSrc}
  </style>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased p-0 m-0">
${bodyContent}
  <script>
${bundledJs}
  </script>
</body>
</html>
`;

const distDir = join(rootDir, 'dist');
mkdirSync(distDir, { recursive: true });
const outPath = join(distDir, 'mahjong-score-calculator.html');
writeFileSync(outPath, standaloneHtml, 'utf8');
console.log(`Built standalone HTML: ${outPath} (${Buffer.byteLength(standaloneHtml, 'utf8')} bytes)`);
