/**
 * Subsets JetBrains Mono (400 & 700 weights) per SVG card to only the glyphs used.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const FONT_DIR = path.join(ROOT_DIR, 'node_modules/@fontsource/jetbrains-mono/files');

let regularBufPromise = null;
let boldBufPromise = null;

function loadFonts() {
  if (!regularBufPromise) {
    regularBufPromise = fs.readFile(path.join(FONT_DIR, 'jetbrains-mono-latin-400-normal.woff2'));
  }
  if (!boldBufPromise) {
    boldBufPromise = fs.readFile(path.join(FONT_DIR, 'jetbrains-mono-latin-700-normal.woff2'));
  }
  return Promise.all([regularBufPromise, boldBufPromise]);
}

function uniqueChars(text) {
  const set = new Set([' ', '…']);
  for (const ch of String(text ?? '')) {
    set.add(ch);
  }
  return Array.from(set).join('');
}

export async function buildEmbeddedFontCss({ regularText = '', boldText = '' }) {
  const [regBuf, boldBuf] = await loadFonts();
  const blocks = [];

  const regChars = uniqueChars(regularText);
  if (regChars.length > 0) {
    const subReg = await subsetFont(regBuf, regChars, { targetFormat: 'woff2' });
    blocks.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;font-display:block;src:url(data:font/woff2;base64,${subReg.toString('base64')}) format('woff2');}`
    );
  }

  const boldChars = uniqueChars(boldText);
  if (boldChars.length > 0) {
    const subBold = await subsetFont(boldBuf, boldChars, { targetFormat: 'woff2' });
    blocks.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;font-display:block;src:url(data:font/woff2;base64,${subBold.toString('base64')}) format('woff2');}`
    );
  }

  return blocks.join('\n');
}
