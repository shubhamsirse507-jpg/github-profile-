/**
 * Generates all animated light and dark SVG cards.
 */
import { buildEmbeddedFontCss } from './font.mjs';
import { renderIconSvgContent } from './icons.mjs';
import { renderPixelWordMask } from './pixel-font.mjs';
import { buildPortraitGrid } from './portrait.mjs';
import {
  escXml,
  getPalette,
  getPortraitShades,
  mixHex,
  seededNoise,
  shortHash,
  wrapLines
} from './theme.mjs';

const REDUCED_MOTION_CSS = `
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
}`;

function buildSvgDocument({ width, height, title, fontCss, styleCss, body, palette }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escXml(title)}">
  <title>${escXml(title)}</title>
  <style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    .txt { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    ${styleCss}
    ${REDUCED_MOTION_CSS}
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="16" fill="${palette.card}" stroke="${palette.border}" stroke-width="1"/>
  ${body}
</svg>
`;
}

function renderCardHeaderBar(x, y, label, rightLabel, palette, delayBase = 0) {
  const squares = [1, 2, 3, 4]
    .map(
      (lvl, idx) =>
        `<rect class="pop" style="animation-delay:${(delayBase + idx * 0.06).toFixed(2)}s" x="${x + idx * 14}" y="${y}" width="10" height="10" rx="2.5" fill="${palette.squares[lvl]}"/>`
    )
    .join('');

  const labelEl = `<text class="txt fade" style="animation-delay:${(delayBase + 0.16).toFixed(2)}s" x="${x + 64}" y="${y + 9}" font-size="13" font-weight="700" letter-spacing="1.2" fill="${palette.secondary}">${escXml(label)}</text>`;
  const rightEl = rightLabel
    ? `<text class="txt fade" style="animation-delay:${(delayBase + 0.24).toFixed(2)}s" x="${rightLabel.x}" y="${y + 9}" text-anchor="end" font-size="12" fill="${palette.secondary}">${escXml(rightLabel.text)}</text>`
    : '';

  return `${squares}${labelEl}${rightEl}`;
}

function renderSampleBadge(x, y, palette) {
  const width = 104;
  return `<g class="fade" style="animation-delay:0.35s">
    <rect x="${x - width}" y="${y - 4}" width="${width}" height="22" rx="6" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
    <rect x="${x - width + 8}" y="${y + 4}" width="6" height="6" rx="1.5" fill="${palette.accent}"/>
    <text class="txt" x="${x - width + 20}" y="${y + 11}" font-size="11" font-weight="700" fill="${palette.secondary}">Sample data</text>
  </g>`;
}

function standardLoopCss(durationSec = 12) {
  return `
    .pop {
      transform-box: fill-box;
      transform-origin: center;
      animation: sq-pop ${durationSec}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    .fade {
      animation: fade-loop ${durationSec}s ease-out infinite both;
    }
    .flip {
      transform-box: fill-box;
      transform-origin: center;
      animation: tile-flip ${durationSec}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    .drop {
      transform-box: fill-box;
      transform-origin: center;
      animation: block-drop ${durationSec}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes sq-pop {
      0%, 2% { opacity: 0; transform: scale(0.25); }
      7%, 88% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.3); }
    }
    @keyframes fade-loop {
      0%, 3% { opacity: 0; transform: translateY(4px); }
      9%, 88% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; transform: translateY(-2px); }
    }
    @keyframes tile-flip {
      0%, 2% { opacity: 0; transform: scaleX(0.06) scaleY(0.92); }
      8%, 88% { opacity: 1; transform: scaleX(1) scaleY(1); }
      94%, 100% { opacity: 0; transform: scaleX(0.06) scaleY(0.92); }
    }
    @keyframes block-drop {
      0%, 2% { opacity: 0; transform: translateY(-26px) scale(0.85); }
      8%, 88% { opacity: 1; transform: translateY(0) scale(1); }
      94%, 100% { opacity: 0; transform: translateY(6px) scale(0.85); }
    }
  `;
}

function buildDelayClasses(count, stepSec, classPrefix = 'd') {
  let css = '';
  for (let i = 0; i < count; i++) {
    css += `.${classPrefix}${i}{animation-delay:${(i * stepSec).toFixed(2)}s;}\n`;
  }
  return css;
}

export async function renderHeaderCard(config, mode, portraitGrid) {
  const palette = getPalette(config, mode);
  const width = 1280;
  const height = 420;
  const duration = 13;
  const shades = getPortraitShades(palette);

  // Left: 40x40 face grid
  const pPitch = 9;
  const pSize = 7.5;
  const pOffsetX = 36;
  const pOffsetY = 31;
  const delayBuckets = 44;

  const portraitRects = [];
  for (let y = 0; y < portraitGrid.length; y++) {
    for (let x = 0; x < portraitGrid[y].length; x++) {
      const shade = portraitGrid[y][x];
      const rx = pOffsetX + x * pPitch;
      const ry = pOffsetY + y * pPitch;
      const bucket = Math.min(delayBuckets - 1, Math.floor(((x + y) / 78) * (delayBuckets - 1)));
      if (shade === 0) {
        portraitRects.push(
          `<rect class="pbg pd${bucket}" x="${rx}" y="${ry}" width="${pSize}" height="${pSize}" rx="1.8" fill="${palette.empty}" opacity="0.42"/>`
        );
      } else {
        const fill = shades[shade - 1];
        portraitRects.push(
          `<rect class="pfg pd${bucket}" x="${rx}" y="${ry}" width="${pSize}" height="${pSize}" rx="1.8" fill="${fill}"/>`
        );
      }
    }
  }

  // Right: 47x13 pixel name grid
  const cols = 47;
  const rows = 13;
  const nPitch = 16;
  const nSize = 13;
  const nOffsetX = 432;
  const nOffsetY = 44;
  const wordMask = renderPixelWordMask(config.shortName, cols, rows);

  const nameRects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const rx = nOffsetX + c * nPitch;
      const ry = nOffsetY + r * nPitch;
      const isLetter = wordMask[r][c];
      const randRoll = seededNoise(r * 131 + c * 37 + 19);
      const randLevel = randRoll > 0.78 ? 2 : randRoll > 0.45 ? 1 : 0;
      const startColor = palette.squares[randLevel];

      if (isLetter) {
        const colDelay = (0.35 + c * 0.032 + r * 0.012).toFixed(3);
        const finalFill = palette.accent;
        // Build inline keyframe animation using shared class + custom delay
        const bucket = Math.min(cols - 1, c);
        nameRects.push(
          `<rect class="nlit nl${bucket}" x="${rx}" y="${ry}" width="${nSize}" height="${nSize}" rx="3" fill="${finalFill}" style="--start-fill:${startColor};animation-delay:${colDelay}s"/>`
        );
      } else {
        const colDelay = (0.2 + c * 0.025).toFixed(3);
        nameRects.push(
          `<rect class="ndim" x="${rx}" y="${ry}" width="${nSize}" height="${nSize}" rx="3" fill="${palette.empty}" opacity="0.38" style="--start-fill:${startColor};animation-delay:${colDelay}s"/>`
        );
      }
    }
  }

  const roleText = config.role;
  const locText = `${config.location}  ·  @${config.username}`;
  const regularText = `${roleText}${locText}>`;
  const boldText = `${config.shortName}`;
  const fontCss = await buildEmbeddedFontCss({ regularText, boldText });

  const sweepColor = mode === 'dark'
    ? mixHex(palette.accentBright, '#FFFFFF', 0.55)
    : mixHex(palette.accent, palette.accentSoft, 0.35);
  const dimStart = palette.squares[1];

  let styleCss = `
    .pfg { transform-box: fill-box; transform-origin: center; animation: p-pop ${duration}s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    .pbg { transform-box: fill-box; transform-origin: center; animation: p-bg ${duration}s ease-out infinite both; }
    .nlit { transform-box: fill-box; transform-origin: center; animation: name-sweep ${duration}s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    .ndim { animation: grid-dim ${duration}s ease-out infinite both; }
    .hmeta { animation: meta-in ${duration}s ease-out infinite both; }

    ${buildDelayClasses(delayBuckets, 0.028, 'pd')}

    @keyframes p-pop {
      0%, 2% { opacity: 0; transform: scale(0.2); }
      8%, 88% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.25); }
    }
    @keyframes p-bg {
      0%, 2% { opacity: 0; transform: scale(0.4); }
      8%, 88% { opacity: 0.42; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.4); }
    }
    @keyframes grid-dim {
      0% { opacity: 0.15; fill: var(--start-fill, ${dimStart}); }
      6% { opacity: 0.85; fill: var(--start-fill, ${dimStart}); }
      15%, 88% { opacity: 0.38; fill: ${palette.empty}; }
      94%, 100% { opacity: 0.15; fill: var(--start-fill, ${dimStart}); }
    }
    @keyframes name-sweep {
      0% { opacity: 0.45; fill: var(--start-fill, ${palette.squares[1]}); transform: scale(0.8); }
      6% { opacity: 0.95; fill: var(--start-fill, ${palette.squares[2]}); transform: scale(0.95); }
      14% { opacity: 1; fill: ${palette.accent}; transform: scale(1.08); }
      20% { opacity: 1; fill: ${sweepColor}; transform: scale(1.12); }
      27%, 88% { opacity: 1; fill: ${palette.accent}; transform: scale(1); }
      94%, 100% { opacity: 0.35; fill: var(--start-fill, ${palette.squares[1]}); transform: scale(0.8); }
    }
    @keyframes meta-in {
      0%, 10% { opacity: 0; transform: translateY(6px); }
      17%, 88% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; transform: translateY(-2px); }
    }
  `;

  const body = `
    <g>${portraitRects.join('')}</g>
    <g>${nameRects.join('')}</g>
    <g class="hmeta" style="animation-delay:0.2s">
      <rect x="432" y="286" width="12" height="12" rx="3" fill="${palette.accent}"/>
      <text class="txt" x="456" y="297" font-size="20" fill="${palette.text}">${escXml(roleText)}</text>
      <rect x="432" y="330" width="12" height="12" rx="3" fill="${palette.accentMid}"/>
      <rect x="435" y="333" width="6" height="6" rx="1.5" fill="${palette.card}"/>
      <text class="txt" x="456" y="341" font-size="16" fill="${palette.secondary}">${escXml(locText)}</text>
    </g>
  `;

  return buildSvgDocument({
    width,
    height,
    title: `${config.fullName} — Header`,
    fontCss,
    styleCss,
    body,
    palette
  });
}

export async function renderAboutCard(config, mode) {
  const palette = getPalette(config, mode);
  const width = 1280;
  const commits = config.about.slice(0, 4);
  const rowGap = 52;
  const startY = 98;
  const height = startY + commits.length * rowGap + 24;
  const duration = 12;

  const headerTitle = 'git log --graph --oneline';
  const branchText = '(HEAD -> main)';
  let regularText = `${headerTitle}`;
  let boldText = `${headerTitle}${branchText}`;

  const lineLength = Math.max(20, (commits.length - 1) * rowGap);
  const rowsXml = commits
    .map((item, idx) => {
      const y = startY + idx * rowGap;
      const hash = shortHash(`${item.message}|${item.date}|${idx}`);
      const isHead = idx === 0;
      const delay = (0.25 + idx * 0.35).toFixed(2);
      regularText += `${hash}${item.message}${item.date}`;
      boldText += `${hash}`;

      const msgX = isHead ? 286 : 162;
      const maxMsgLen = isHead ? 62 : 74;
      const msg =
        item.message.length > maxMsgLen ? item.message.slice(0, maxMsgLen - 1) + '…' : item.message;

      const nodeXml = isHead
        ? `<rect class="pop" style="animation-delay:${delay}s" x="50" y="${y - 10}" width="16" height="16" rx="4" fill="${palette.accent}" stroke="${palette.card}" stroke-width="2"/>`
        : `<rect class="pop" style="animation-delay:${delay}s" x="52" y="${y - 8}" width="12" height="12" rx="3" fill="${palette.squares[3 - Math.min(2, idx)]}" stroke="${palette.card}" stroke-width="2"/>`;

      const headBadge = isHead
        ? `<g class="fade" style="animation-delay:${delay}s">
            <rect x="158" y="${y - 14}" width="116" height="22" rx="6" fill="${palette.empty}" stroke="${palette.accentMid}" stroke-width="1"/>
            <text class="txt" x="216" y="${y + 1}" text-anchor="middle" font-size="12" font-weight="700" fill="${palette.accentBright}">${escXml(branchText)}</text>
          </g>`
        : '';

      return `
        ${nodeXml}
        <text class="txt fade" style="animation-delay:${delay}s" x="86" y="${y + 2}" font-size="15" font-weight="700" fill="${palette.accent}">${escXml(hash)}</text>
        ${headBadge}
        <text class="txt fade" style="animation-delay:${delay}s" x="${msgX}" y="${y + 2}" font-size="16" fill="${palette.text}">${escXml(msg)}</text>
        <text class="txt fade" style="animation-delay:${delay}s" x="1238" y="${y + 2}" text-anchor="end" font-size="14" fill="${palette.secondary}">${escXml(item.date)}</text>
      `;
    })
    .join('');

  const fontCss = await buildEmbeddedFontCss({ regularText, boldText });
  const styleCss = `
    ${standardLoopCss(duration)}
    .branch-line {
      stroke-dasharray: ${lineLength};
      stroke-dashoffset: 0;
      animation: draw-branch ${duration}s ease-out infinite both;
    }
    @keyframes draw-branch {
      0%, 2% { stroke-dashoffset: ${lineLength}; opacity: 0.3; }
      14%, 88% { stroke-dashoffset: 0; opacity: 1; }
      94%, 100% { stroke-dashoffset: ${lineLength}; opacity: 0; }
    }
  `;

  const body = `
    ${renderCardHeaderBar(36, 32, headerTitle, { x: 1238, text: `${commits.length} commits` }, palette)}
    <line class="branch-line" x1="58" y1="${startY - 2}" x2="58" y2="${startY - 2 + lineLength}" stroke="${palette.accentMid}" stroke-width="3" stroke-linecap="round"/>
    ${rowsXml}
  `;

  return buildSvgDocument({
    width,
    height,
    title: 'About — git log',
    fontCss,
    styleCss,
    body,
    palette
  });
}

export async function renderStackCard(config, mode) {
  const palette = getPalette(config, mode);
  const tools = config.stack.slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(tools.length / cols));
  const tileSize = 136;
  const gap = 16;
  const padX = 40;
  const startY = 76;
  const width = 1280;
  const height = startY + rows * tileSize + Math.max(0, rows - 1) * gap + 34;
  const duration = 12;

  const headerTitle = 'TECH STACK';
  const countText = `${tools.length} tools`;
  let regularText = `${headerTitle}${countText}`;
  let boldText = `${headerTitle}`;

  const tilesXml = tools
    .map((tool, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = padX + col * (tileSize + gap);
      const y = startY + row * (tileSize + gap);
      const delay = (0.12 + idx * 0.085).toFixed(2);
      const iconContent = renderIconSvgContent(tool.icon || tool.name, palette.text);
      const label = tool.name.length > 12 ? tool.name.slice(0, 11) + '…' : tool.name;
      regularText += label;

      return `<g class="flip" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileSize}" height="${tileSize}" rx="12" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
        <rect x="${x + tileSize - 18}" y="${y + 10}" width="8" height="8" rx="2" fill="${palette.squares[(idx % 4) + 1]}"/>
        <svg x="${x + 48}" y="${y + 30}" width="40" height="40" viewBox="0 0 24 24">
          ${iconContent}
        </svg>
        <text class="txt" x="${x + tileSize / 2}" y="${y + 104}" text-anchor="middle" font-size="13" fill="${palette.text}">${escXml(label)}</text>
      </g>`;
    })
    .join('');

  const fontCss = await buildEmbeddedFontCss({ regularText, boldText });
  const styleCss = standardLoopCss(duration);
  const body = `
    ${renderCardHeaderBar(40, 32, headerTitle, { x: 1240, text: countText }, palette)}
    ${tilesXml}
  `;

  return buildSvgDocument({
    width,
    height,
    title: 'Tech Stack',
    fontCss,
    styleCss,
    body,
    palette
  });
}

export async function renderStatsCard(config, githubData, mode) {
  const palette = getPalette(config, mode);
  const width = 630;
  const height = 360;
  const duration = 11;

  const items = [
    { label: 'Commits', value: githubData.stats.commits },
    { label: 'PRs', value: githubData.stats.prs },
    { label: 'Issues', value: githubData.stats.issues },
    { label: 'Stars', value: githubData.stats.stars },
    { label: 'Repos', value: githubData.stats.repos }
  ];

  const maxRef = Math.max(500, ...items.map((i) => i.value)) * 1.15;
  const maxBlocks = 10;
  const blockSize = 18;
  const blockGap = 4;
  const step = blockSize + blockGap;
  const baseY = 302;
  const centers = [88, 202, 315, 428, 542];

  const headerTitle = 'GITHUB STATS';
  let regularText = `${headerTitle}${githubData.isSample ? 'Sample data' : ''}`;
  let boldText = `${headerTitle}${githubData.isSample ? 'Sample data' : ''}`;

  const towersXml = items
    .map((item, tIdx) => {
      const cx = centers[tIdx];
      const bx = cx - blockSize / 2;
      const blocksCount =
        item.value <= 0
          ? 0
          : Math.max(
              1,
              Math.min(
                maxBlocks,
                Math.round((Math.log10(item.value + 1) / Math.log10(maxRef + 1)) * maxBlocks)
              )
            );
      const numStr = item.value.toLocaleString('en-US');
      regularText += item.label + numStr;
      boldText += numStr;

      const ghosts = [];
      for (let b = 0; b < maxBlocks; b++) {
        const by = baseY - (b + 1) * step;
        ghosts.push(
          `<rect x="${bx}" y="${by}" width="${blockSize}" height="${blockSize}" rx="4" fill="${palette.empty}" opacity="0.32"/>`
        );
      }

      const activeBlocks = [];
      for (let b = 0; b < blocksCount; b++) {
        const by = baseY - (b + 1) * step;
        const shadeIdx = 1 + Math.min(3, Math.floor((b / maxBlocks) * 4));
        const delay = (0.18 + tIdx * 0.1 + b * 0.065).toFixed(2);
        activeBlocks.push(
          `<rect class="drop" style="animation-delay:${delay}s" x="${bx}" y="${by}" width="${blockSize}" height="${blockSize}" rx="4" fill="${palette.squares[shadeIdx]}"/>`
        );
      }

      const topY = baseY - Math.max(1, blocksCount) * step - 10;
      const numDelay = (0.24 + tIdx * 0.1 + blocksCount * 0.065).toFixed(2);

      return `
        ${ghosts.join('')}
        ${activeBlocks.join('')}
        <text class="txt fade" style="animation-delay:${numDelay}s" x="${cx}" y="${topY}" text-anchor="middle" font-size="16" font-weight="700" fill="${palette.text}">${escXml(numStr)}</text>
        <text class="txt fade" style="animation-delay:${(0.15 + tIdx * 0.06).toFixed(2)}s" x="${cx}" y="${baseY + 24}" text-anchor="middle" font-size="13" fill="${palette.secondary}">${escXml(item.label)}</text>
      `;
    })
    .join('');

  const fontCss = await buildEmbeddedFontCss({ regularText, boldText });
  const styleCss = standardLoopCss(duration);
  const sample = githubData.isSample ? renderSampleBadge(594, 28, palette) : '';

  const body = `
    ${renderCardHeaderBar(36, 30, headerTitle, null, palette)}
    ${sample}
    ${towersXml}
  `;

  return buildSvgDocument({
    width,
    height,
    title: 'GitHub Stats',
    fontCss,
    styleCss,
    body,
    palette
  });
}

function allocateHundredSquares(languages) {
  const top = languages.slice(0, 4);
  const restPct = languages.slice(4).reduce((sum, l) => sum + l.percent, 0);
  const entries = top.map((l) => ({ name: l.name, pct: l.percent }));
  if (restPct > 0.4) {
    entries.push({ name: 'Other', pct: restPct });
  }

  const totalPct = entries.reduce((sum, e) => sum + e.pct, 0) || 1;
  const raw = entries.map((e) => {
    const exact = (e.pct / totalPct) * 100;
    return {
      name: e.name,
      pct: Number(((e.pct / totalPct) * 100).toFixed(1)),
      count: Math.floor(exact),
      frac: exact - Math.floor(exact)
    };
  });

  let remaining = 100 - raw.reduce((s, r) => s + r.count, 0);
  const sortedByFrac = [...raw].sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < sortedByFrac.length && remaining > 0; i++) {
    sortedByFrac[i].count += 1;
    remaining--;
  }

  return raw;
}

export async function renderLanguagesCard(config, githubData, mode) {
  const palette = getPalette(config, mode);
  const width = 630;
  const height = 360;
  const duration = 12;

  const allocated = allocateHundredSquares(githubData.languages);
  const langColors = [
    palette.squares[4],
    palette.squares[3],
    palette.squares[2],
    palette.squares[1],
    palette.secondary
  ];

  const cells = [];
  allocated.forEach((lang, idx) => {
    const color = langColors[idx % langColors.length];
    for (let k = 0; k < lang.count; k++) {
      cells.push(color);
    }
  });
  while (cells.length < 100) cells.push(palette.empty);

  const gridX = 36;
  const gridY = 78;
  const pitch = 25;
  const sqSize = 21;

  const squaresXml = cells
    .slice(0, 100)
    .map((color, idx) => {
      const row = Math.floor(idx / 10);
      const col = idx % 10;
      const x = gridX + col * pitch;
      const y = gridY + row * pitch;
      const delay = (0.14 + idx * 0.018).toFixed(2);
      return `<rect class="pop" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="4" fill="${color}"/>`;
    })
    .join('');

  const headerTitle = 'LANGUAGES';
  let regularText = `${headerTitle}1% = 1 square${githubData.isSample ? 'Sample data' : ''}`;
  let boldText = `${headerTitle}${githubData.isSample ? 'Sample data' : ''}`;

  const legendXml = allocated
    .map((lang, idx) => {
      const y = 94 + idx * 46;
      const color = langColors[idx % langColors.length];
      const pctStr = `${lang.count}%`;
      const name = lang.name.length > 13 ? lang.name.slice(0, 12) + '…' : lang.name;
      const delay = (0.3 + idx * 0.14).toFixed(2);
      regularText += name + pctStr;
      boldText += pctStr;

      return `<g class="fade" style="animation-delay:${delay}s">
        <rect x="314" y="${y}" width="16" height="16" rx="4" fill="${color}"/>
        <text class="txt" x="342" y="${y + 13}" font-size="15" fill="${palette.text}">${escXml(name)}</text>
        <text class="txt" x="594" y="${y + 13}" text-anchor="end" font-size="15" font-weight="700" fill="${palette.text}">${escXml(pctStr)}</text>
        <rect x="342" y="${y + 23}" width="252" height="3" rx="1.5" fill="${palette.empty}"/>
        <rect x="342" y="${y + 23}" width="${Math.max(4, Math.round((lang.count / 100) * 252))}" height="3" rx="1.5" fill="${color}"/>
      </g>`;
    })
    .join('');

  const fontCss = await buildEmbeddedFontCss({ regularText, boldText });
  const styleCss = standardLoopCss(duration);
  const sample = githubData.isSample ? renderSampleBadge(594, 28, palette) : '';

  const body = `
    ${renderCardHeaderBar(36, 30, headerTitle, null, palette)}
    ${sample}
    ${squaresXml}
    ${legendXml}
    <text class="txt fade" style="animation-delay:0.8s" x="36" y="340" font-size="11" fill="${palette.secondary}">1% = 1 square</text>
  `;

  return buildSvgDocument({
    width,
    height,
    title: 'Languages Breakdown',
    fontCss,
    styleCss,
    body,
    palette
  });
}

function levelIndexFromDay(day) {
  const lvl = day.contributionLevel;
  if (lvl === 'FOURTH_QUARTILE') return 4;
  if (lvl === 'THIRD_QUARTILE') return 3;
  if (lvl === 'SECOND_QUARTILE') return 2;
  if (lvl === 'FIRST_QUARTILE') return 1;
  if (day.contributionCount > 0) return Math.min(4, Math.ceil(day.contributionCount / 3));
  return 0;
}

function computeStreakMetrics(calendar) {
  const weeks = calendar?.weeks ?? [];
  const flatDays = [];
  for (let w = 0; w < weeks.length; w++) {
    const days = weeks[w]?.contributionDays ?? [];
    for (let d = 0; d < days.length; d++) {
      flatDays.push({ ...days[d], w, d });
    }
  }

  let longestLen = 0;
  let longestStart = null;
  let longestEnd = null;
  let longestKeys = new Map();

  let runLen = 0;
  let runStart = null;
  let runKeys = [];

  for (const day of flatDays) {
    if ((day.contributionCount ?? 0) > 0) {
      if (runLen === 0) runStart = day.date;
      runLen++;
      runKeys.push(`${day.w}:${day.d}`);
      if (runLen >= longestLen) {
        longestLen = runLen;
        longestStart = runStart;
        longestEnd = day.date;
        longestKeys = new Map(runKeys.map((k, idx) => [k, idx]));
      }
    } else {
      runLen = 0;
      runStart = null;
      runKeys = [];
    }
  }

  // Current streak: walk backwards from the last recorded day (allow today = 0 if yesterday > 0)
  let currentLen = 0;
  let currentEnd = flatDays.at(-1)?.date ?? '';
  let currentStart = currentEnd;
  let idx = flatDays.length - 1;
  if (idx >= 0 && (flatDays[idx].contributionCount ?? 0) === 0) {
    idx--;
  }
  if (idx >= 0 && (flatDays[idx].contributionCount ?? 0) > 0) {
    currentEnd = flatDays[idx].date;
    while (idx >= 0 && (flatDays[idx].contributionCount ?? 0) > 0) {
      currentStart = flatDays[idx].date;
      currentLen++;
      idx--;
    }
  }

  return {
    totalContributions: calendar?.totalContributions ?? 0,
    firstDate: flatDays[0]?.date ?? '',
    lastDate: flatDays.at(-1)?.date ?? '',
    longestLen,
    longestStart,
    longestEnd,
    longestKeys,
    currentLen,
    currentStart,
    currentEnd
  };
}

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function formatMonthDay(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export async function renderStreakCard(config, githubData, mode) {
  const palette = getPalette(config, mode);
  const width = 1280;
  const height = 300;
  const duration = 13;

  const weeks = (githubData.calendar?.weeks ?? []).slice(-53);
  const metrics = computeStreakMetrics({
    totalContributions: githubData.calendar?.totalContributions ?? 0,
    weeks
  });

  const graphX = 36;
  const graphY = 104;
  const pitch = 15;
  const sq = 12;

  const monthLabels = [];
  let prevMonth = '';
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const graphRects = [];
  for (let w = 0; w < weeks.length; w++) {
    const days = weeks[w]?.contributionDays ?? [];
    if (days[0]?.date) {
      const m = monthNames[Number(days[0].date.slice(5, 7)) - 1];
      if (m && m !== prevMonth && w < weeks.length - 1) {
        prevMonth = m;
        monthLabels.push({ x: graphX + w * pitch, label: m });
      }
    }

    for (let d = 0; d < days.length; d++) {
      const day = days[d];
      const rx = graphX + w * pitch;
      const ry = graphY + d * pitch;
      const lvl = levelIndexFromDay(day);
      const baseFill = palette.squares[lvl];
      const streakOrder = metrics.longestKeys.get(`${w}:${d}`);

      if (streakOrder !== undefined) {
        const delay = (1.6 + streakOrder * 0.075).toFixed(2);
        const glowFill = mode === 'dark'
          ? mixHex(palette.accentBright, '#FFFFFF', 0.2)
          : palette.accent;
        graphRects.push(
          `<rect class="streak-sq" style="--base-fill:${baseFill};--glow-fill:${glowFill};animation-delay:${delay}s" x="${rx}" y="${ry}" width="${sq}" height="${sq}" rx="2.5" fill="${glowFill}" stroke="${palette.text}" stroke-width="0.8"/>`
        );
      } else {
        const delay = (0.1 + w * 0.025 + d * 0.008).toFixed(2);
        graphRects.push(
          `<rect class="pop" style="animation-delay:${delay}s" x="${rx}" y="${ry}" width="${sq}" height="${sq}" rx="2.5" fill="${baseFill}"/>`
        );
      }
    }
  }

  const headerTitle = 'CONTRIBUTION STREAK';
  const totalStr = metrics.totalContributions.toLocaleString('en-US');
  const totalRange = `${formatMonthDay(metrics.firstDate)} – ${formatShortDate(metrics.lastDate)}`;
  const currentStr = `${metrics.currentLen} ${metrics.currentLen === 1 ? 'day' : 'days'}`;
  const currentRange =
    metrics.currentLen > 0
      ? `${formatMonthDay(metrics.currentStart)} – ${formatMonthDay(metrics.currentEnd)}`
      : 'No active streak';
  const longestStr = `${metrics.longestLen} ${metrics.longestLen === 1 ? 'day' : 'days'}`;
  const longestRange =
    metrics.longestLen > 0
      ? `${formatMonthDay(metrics.longestStart)} – ${formatShortDate(metrics.longestEnd)}`
      : '—';

  const statBlocks = [
    { label: 'Total Contributions', value: totalStr, sub: totalRange, accent: palette.squares[2] },
    { label: 'Current Streak', value: currentStr, sub: currentRange, accent: palette.squares[3] },
    { label: 'Longest Streak', value: longestStr, sub: longestRange, accent: palette.squares[4] }
  ];

  let regularText = `${headerTitle}LessMore${monthLabels.map((m) => m.label).join('')}${
    githubData.isSample ? 'Sample data' : ''
  }`;
  let boldText = `${headerTitle}${githubData.isSample ? 'Sample data' : ''}`;

  const statsXml = statBlocks
    .map((sb, idx) => {
      const y = 78 + idx * 66;
      const delay = (0.35 + idx * 0.2).toFixed(2);
      regularText += sb.label + sb.value + sb.sub;
      boldText += sb.value;

      return `<g class="fade" style="animation-delay:${delay}s">
        <rect x="868" y="${y}" width="376" height="56" rx="10" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
        <rect x="882" y="${y + 14}" width="10" height="28" rx="3" fill="${sb.accent}"/>
        <text class="txt" x="904" y="${y + 24}" font-size="12" fill="${palette.secondary}">${escXml(sb.label)}</text>
        <text class="txt" x="904" y="${y + 44}" font-size="11" fill="${palette.secondary}">${escXml(sb.sub)}</text>
        <text class="txt" x="1228" y="${y + 35}" text-anchor="end" font-size="20" font-weight="700" fill="${palette.text}">${escXml(sb.value)}</text>
      </g>`;
    })
    .join('');

  const monthsXml = monthLabels
    .map(
      (m, idx) =>
        `<text class="txt fade" style="animation-delay:${(0.15 + idx * 0.06).toFixed(2)}s" x="${m.x}" y="92" font-size="11" fill="${palette.secondary}">${escXml(m.label)}</text>`
    )
    .join('');

  const legendXml = `
    <text class="txt fade" style="animation-delay:0.8s" x="36" y="242" font-size="11" fill="${palette.secondary}">Less</text>
    ${[0, 1, 2, 3, 4]
      .map(
        (lvl, idx) =>
          `<rect class="pop" style="animation-delay:${(0.85 + idx * 0.05).toFixed(2)}s" x="${70 + idx * 16}" y="232" width="12" height="12" rx="2.5" fill="${palette.squares[lvl]}"/>`
      )
      .join('')}
    <text class="txt fade" style="animation-delay:1.1s" x="156" y="242" font-size="11" fill="${palette.secondary}">More</text>
  `;

  const fontCss = await buildEmbeddedFontCss({ regularText, boldText });
  const glowColor = mode === 'dark'
    ? mixHex(palette.accentBright, '#FFFFFF', 0.2)
    : palette.accent;
  const styleCss = `
    ${standardLoopCss(duration)}
    .streak-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: streak-lit ${duration}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes streak-lit {
      0%, 2% { opacity: 0; fill: var(--base-fill, ${palette.squares[2]}); stroke-opacity: 0; transform: scale(0.3); }
      10% { opacity: 1; fill: var(--base-fill, ${palette.squares[2]}); stroke-opacity: 0; transform: scale(1); }
      18% { opacity: 1; fill: ${glowColor}; stroke-opacity: 0.9; transform: scale(1.22); }
      24%, 88% { opacity: 1; fill: ${glowColor}; stroke-opacity: 0.75; transform: scale(1); }
      94%, 100% { opacity: 0; fill: var(--base-fill, ${palette.squares[2]}); stroke-opacity: 0; transform: scale(0.3); }
    }
  `;

  const sample = githubData.isSample ? renderSampleBadge(1244, 28, palette) : '';
  const body = `
    ${renderCardHeaderBar(36, 30, headerTitle, null, palette)}
    ${sample}
    ${monthsXml}
    ${graphRects.join('')}
    ${legendXml}
    ${statsXml}
  `;

  return buildSvgDocument({
    width,
    height,
    title: 'Contribution Streak',
    fontCss,
    styleCss,
    body,
    palette
  });
}

export async function renderProjectsHeadingCard(config, mode) {
  const palette = getPalette(config, mode);
  const width = 1280;
  const height = 74;
  const duration = 11;

  const title = 'FEATURED PROJECTS';
  const sub = 'Click any card below to view repository';
  const fontCss = await buildEmbeddedFontCss({ regularText: title + sub, boldText: title });
  const styleCss = standardLoopCss(duration);

  const body = `
    ${renderCardHeaderBar(36, 31, title, { x: 1244, text: sub }, palette)}
  `;

  return buildSvgDocument({
    width,
    height,
    title: 'Featured Projects Heading',
    fontCss,
    styleCss,
    body,
    palette
  });
}

export async function renderProjectCard(config, project, index, mode) {
  const palette = getPalette(config, mode);
  const width = 630;
  const height = 214;
  const duration = 11;

  const descLines = wrapLines(project.description, 56, 2);
  const tags = (project.tags ?? []).slice(0, 3);

  let regularText = `${project.name}${descLines.join('')}${project.language}${tags.join('')}↗`;
  let boldText = `${project.name}`;
  const fontCss = await buildEmbeddedFontCss({ regularText, boldText });
  const styleCss = standardLoopCss(duration);

  const delay0 = (0.08 + index * 0.1).toFixed(2);
  const cornerSquares = [0, 1, 2]
    .map(
      (i) =>
        `<rect class="pop" style="animation-delay:${(0.08 + i * 0.06).toFixed(2)}s" x="${36 + i * 12}" y="30" width="8" height="8" rx="2" fill="${palette.squares[i + 2]}"/>`
    )
    .join('');

  const descXml = descLines
    .map(
      (line, lIdx) =>
        `<text class="txt fade" style="animation-delay:${(0.24 + lIdx * 0.08).toFixed(2)}s" x="36" y="${102 + lIdx * 24}" font-size="14" fill="${palette.secondary}">${escXml(line)}</text>`
    )
    .join('');

  let tagX = 594;
  const tagsXml = [...tags]
    .reverse()
    .map((tag, tIdx) => {
      const pillW = Math.max(46, tag.length * 8.5 + 22);
      tagX -= pillW;
      const xPos = tagX;
      tagX -= 8;
      return `<g class="pop" style="animation-delay:${(0.32 + tIdx * 0.08).toFixed(2)}s">
        <rect x="${xPos}" y="156" width="${pillW}" height="26" rx="6" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
        <text class="txt" x="${xPos + pillW / 2}" y="173" text-anchor="middle" font-size="12" fill="${palette.text}">${escXml(tag)}</text>
      </g>`;
    })
    .join('');

  const body = `
    ${cornerSquares}
    <text class="txt fade" style="animation-delay:${delay0}s" x="36" y="66" font-size="21" font-weight="700" fill="${palette.text}">${escXml(project.name)}</text>
    <g class="pop" style="animation-delay:0.2s">
      <rect x="564" y="34" width="30" height="30" rx="7" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
      <text class="txt" x="579" y="54" text-anchor="middle" font-size="15" fill="${palette.accentBright}">↗</text>
    </g>
    ${descXml}
    <g class="fade" style="animation-delay:0.35s">
      <circle cx="42" cy="169" r="6" fill="${escXml(project.languageColor || palette.accent)}"/>
      <text class="txt" x="56" y="174" font-size="13" fill="${palette.text}">${escXml(project.language)}</text>
    </g>
    ${tagsXml}
  `;

  return buildSvgDocument({
    width,
    height,
    title: `Project: ${project.name}`,
    fontCss,
    styleCss,
    body,
    palette
  });
}

export async function renderLinkCard(config, link, index, mode) {
  const palette = getPalette(config, mode);
  const width = 300;
  const height = 110;
  const duration = 10;

  const handleRaw = link.handle ?? '';
  const handle = handleRaw.length > 21 ? handleRaw.slice(0, 20) + '…' : handleRaw;
  const fontCss = await buildEmbeddedFontCss({
    regularText: `${link.name}${handle}`,
    boldText: `${link.name}`
  });
  const styleCss = standardLoopCss(duration);
  const iconContent = renderIconSvgContent(link.icon || link.name, palette.accentBright);
  const delay = (0.06 + index * 0.1).toFixed(2);

  const cornerDots = [0, 1]
    .map(
      (i) =>
        `<rect class="pop" style="animation-delay:${(0.14 + i * 0.08).toFixed(2)}s" x="${262 + i * 11}" y="18" width="7" height="7" rx="1.8" fill="${palette.squares[i + 2]}"/>`
    )
    .join('');

  const body = `
    <g class="pop" style="animation-delay:${delay}s">
      <rect x="22" y="29" width="52" height="52" rx="11" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
      <svg x="35" y="42" width="26" height="26" viewBox="0 0 24 24">
        ${iconContent}
      </svg>
    </g>
    ${cornerDots}
    <text class="txt fade" style="animation-delay:${delay}s" x="90" y="50" font-size="16" font-weight="700" fill="${palette.text}">${escXml(link.name)}</text>
    <text class="txt fade" style="animation-delay:${(Number(delay) + 0.08).toFixed(2)}s" x="90" y="73" font-size="12" fill="${palette.secondary}">${escXml(handle)}</text>
  `;

  return buildSvgDocument({
    width,
    height,
    title: `${link.name} link`,
    fontCss,
    styleCss,
    body,
    palette
  });
}

export async function renderFooterCard(config, mode) {
  const palette = getPalette(config, mode);
  const width = 1280;
  const height = 116;
  const duration = 10;

  const leftText = '$ git push origin main';
  const rightText = 'Everything up-to-date';
  const fontCss = await buildEmbeddedFontCss({
    regularText: leftText + rightText,
    boldText: rightText
  });

  const barCount = 24;
  const barX = 396;
  const barY = 50;
  const pitch = 20;
  const sq = 16;

  const ghosts = [];
  const fills = [];
  for (let i = 0; i < barCount; i++) {
    const x = barX + i * pitch;
    const shadeIdx = 1 + Math.min(3, Math.floor((i / barCount) * 4));
    const delay = (0.45 + i * 0.075).toFixed(2);
    ghosts.push(
      `<rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3.5" fill="${palette.empty}" opacity="0.45"/>`
    );
    fills.push(
      `<rect class="pop" style="animation-delay:${delay}s" x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3.5" fill="${palette.squares[shadeIdx]}"/>`
    );
  }

  const styleCss = standardLoopCss(duration);
  const doneDelay = (0.45 + barCount * 0.075 + 0.1).toFixed(2);

  const body = `
    <g class="fade" style="animation-delay:0.1s">
      <rect x="36" y="51" width="12" height="12" rx="3" fill="${palette.accent}"/>
      <text class="txt" x="60" y="63" font-size="16" fill="${palette.text}">${escXml(leftText)}</text>
    </g>
    ${ghosts.join('')}
    ${fills.join('')}
    <g class="fade" style="animation-delay:${doneDelay}s">
      <rect x="1228" y="51" width="14" height="14" rx="3.5" fill="${palette.accentBright}"/>
      <text class="txt" x="1216" y="63" text-anchor="end" font-size="15" font-weight="700" fill="${palette.accentBright}">${escXml(rightText)}</text>
    </g>
  `;

  return buildSvgDocument({
    width,
    height,
    title: 'Footer — git push origin main',
    fontCss,
    styleCss,
    body,
    palette
  });
}

export async function renderAllCards(config, githubData) {
  const portraitGrid = await buildPortraitGrid(config.photo, config.photoCrop);
  const cards = [];

  for (const mode of ['light', 'dark']) {
    cards.push({
      file: `header-${mode}.svg`,
      svg: await renderHeaderCard(config, mode, portraitGrid)
    });
    cards.push({
      file: `about-${mode}.svg`,
      svg: await renderAboutCard(config, mode)
    });
    cards.push({
      file: `stack-${mode}.svg`,
      svg: await renderStackCard(config, mode)
    });
    cards.push({
      file: `stats-${mode}.svg`,
      svg: await renderStatsCard(config, githubData, mode)
    });
    cards.push({
      file: `languages-${mode}.svg`,
      svg: await renderLanguagesCard(config, githubData, mode)
    });
    cards.push({
      file: `streak-${mode}.svg`,
      svg: await renderStreakCard(config, githubData, mode)
    });
    cards.push({
      file: `projects-heading-${mode}.svg`,
      svg: await renderProjectsHeadingCard(config, mode)
    });

    const projects = config.projects.slice(0, 4);
    for (let i = 0; i < projects.length; i++) {
      cards.push({
        file: `project-${i + 1}-${mode}.svg`,
        svg: await renderProjectCard(config, projects[i], i, mode)
      });
    }

    const links = config.links.slice(0, 4);
    for (let i = 0; i < links.length; i++) {
      cards.push({
        file: `link-${i + 1}-${mode}.svg`,
        svg: await renderLinkCard(config, links[i], i, mode)
      });
    }

    cards.push({
      file: `footer-${mode}.svg`,
      svg: await renderFooterCard(config, mode)
    });
  }

  return cards;
}
