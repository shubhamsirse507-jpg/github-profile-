/**
 * Theme helpers, XML escaping, and deterministic hashing utilities.
 */
import crypto from 'node:crypto';

export const DEFAULT_THEME = {
  light: {
    card: '#F3FAF4',
    border: '#CFE6D3',
    text: '#0B1E11',
    secondary: '#4F7058',
    squares: ['#E2EFE5', '#AEE5B8', '#5CC975', '#1A9E3F', '#0D6927']
  },
  dark: {
    card: '#08120B',
    border: '#182E1E',
    text: '#F0FAF2',
    secondary: '#83A68B',
    squares: ['#102116', '#144623', '#1D7838', '#26B84F', '#5CE882']
  }
};

export function mixHex(hexA, hexB, t) {
  const parse = (hex) => {
    const clean = hex.replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(r1 + (r2 - r1) * t);
  const g = clamp(g1 + (g2 - g1) * t);
  const b = clamp(b1 + (b2 - b1) * t);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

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
      mixHex(palette.card, palette.squares[1], 0.65),
      palette.squares[1],
      palette.squares[2],
      palette.squares[3],
      mixHex(palette.squares[3], palette.squares[4], 0.5),
      palette.squares[4],
      mixHex(palette.squares[4], palette.text, 0.55)
    ];
  }
  return [
    mixHex(palette.squares[4], palette.text, 0.55),
    palette.squares[4],
    palette.squares[3],
    mixHex(palette.squares[2], palette.squares[3], 0.5),
    palette.squares[2],
    palette.squares[1],
    mixHex(palette.squares[0], palette.squares[1], 0.45)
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
