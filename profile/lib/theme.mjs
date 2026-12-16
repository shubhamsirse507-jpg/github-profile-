/**
 * Theme helpers, XML escaping, and deterministic hashing utilities.
 */
import crypto from 'node:crypto';

export const DEFAULT_THEME = {
  light: {
    card: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    secondary: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10']
  },
  dark: {
    card: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    secondary: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E']
  }
};

export function getPalette(config, mode) {
  const base = DEFAULT_THEME[mode];
  const custom = config?.theme?.[mode] ?? {};
  return {
    mode,
    card: custom.card ?? base.card,
    border: custom.border ?? base.border,
    text: custom.text ?? base.text,
    secondary: custom.secondary ?? base.secondary,
    squares: Array.isArray(custom.squares) && custom.squares.length === 5 ? custom.squares : base.squares,
    accent: (custom.squares ?? base.squares)[3],
    accentBright: (custom.squares ?? base.squares)[4],
    accentMid: (custom.squares ?? base.squares)[2],
    accentSoft: (custom.squares ?? base.squares)[1],
    empty: (custom.squares ?? base.squares)[0]
  };
}

/**
 * 7 portrait shades from highlight (index 0) to shadow (index 6),
 * flipped between light and dark mode so the face reads positively in both.
 */
export function getPortraitShades(palette) {
  if (palette.mode === 'light') {
    return [
      '#FADDD7',
      palette.squares[1],
      palette.squares[2],
      palette.squares[3],
      '#C20E14',
      palette.squares[4],
      '#4D0508'
    ];
  }
  return [
    '#FFB8B4',
    palette.squares[4],
    palette.squares[3],
    '#BE1319',
    palette.squares[2],
    palette.squares[1],
    '#3F090C'
  ];
}

export function escXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shortHash(text) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

export function seededNoise(seed) {
  let x = (seed >>> 0) + 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function wrapLines(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }

  if (current && lines.length < maxLines) {
    const consumedWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
    const remaining = words.slice(consumedWords).join(' ');
    if (remaining.length > maxChars) {
      lines.push(remaining.slice(0, Math.max(1, maxChars - 1)).trimEnd() + '…');
    } else {
      lines.push(remaining);
    }
  }

  return lines;
}
