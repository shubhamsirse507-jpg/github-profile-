/**
 * Resolves brand icons from simple-icons, with simple line-icon fallbacks.
 */
import * as simpleIcons from 'simple-icons';

const SLUG_ALIASES = {
  'next.js': 'nextdotjs',
  nextjs: 'nextdotjs',
  'node.js': 'nodedotjs',
  nodejs: 'nodedotjs',
  'three.js': 'threedotjs',
  threejs: 'threedotjs',
  tailwind: 'tailwindcss',
  'tailwind css': 'tailwindcss',
  'github actions': 'githubactions',
  postgres: 'postgresql'
};

const LINE_ICON_FALLBACKS = {
  linkedin: [
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="COLOR" stroke-width="1.8"/>',
    '<line x1="8" y1="10.5" x2="8" y2="16.5" stroke="COLOR" stroke-width="1.8" stroke-linecap="round"/>',
    '<circle cx="8" cy="7.5" r="1.1" fill="COLOR"/>',
    '<path d="M12 16.5v-3.7a2.2 2.2 0 0 1 4.4 0v3.7" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    '<line x1="12" y1="10.5" x2="12" y2="16.5" stroke="COLOR" stroke-width="1.8" stroke-linecap="round"/>'
  ].join(''),
  mail: [
    '<rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="COLOR" stroke-width="1.8"/>',
    '<path d="M4.5 7l7.5 6 7.5-6" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  ].join(''),
  email: [
    '<rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="COLOR" stroke-width="1.8"/>',
    '<path d="M4.5 7l7.5 6 7.5-6" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  ].join(''),
  default: [
    '<rect x="4" y="4" width="7" height="7" rx="1.5" fill="none" stroke="COLOR" stroke-width="1.8"/>',
    '<rect x="13" y="4" width="7" height="7" rx="1.5" fill="none" stroke="COLOR" stroke-width="1.8"/>',
    '<rect x="4" y="13" width="7" height="7" rx="1.5" fill="none" stroke="COLOR" stroke-width="1.8"/>',
    '<rect x="13" y="13" width="7" height="7" rx="1.5" fill="COLOR"/>'
  ].join('')
};

function toExportKey(slug) {
  const clean = String(slug ?? '')
    .trim()
    .toLowerCase();
  const mapped = SLUG_ALIASES[clean] ?? clean.replace(/[^a-z0-9]/g, '');
  if (!mapped) return '';
  return `si${mapped[0].toUpperCase()}${mapped.slice(1)}`;
}

export function renderIconSvgContent(slugOrName, color) {
  const key = toExportKey(slugOrName);
  const icon = key ? simpleIcons[key] : null;
  if (icon?.path) {
    return `<path d="${icon.path}" fill="${color}"/>`;
  }

  const normalized = String(slugOrName ?? '').trim().toLowerCase();
  const fallback = LINE_ICON_FALLBACKS[normalized] ?? LINE_ICON_FALLBACKS.default;
  return fallback.replaceAll('COLOR', color);
}
