import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, 'cards');

async function validateSvgFile(filePath, fileName) {
  const xml = await fs.readFile(filePath, 'utf8');
  const errors = [];

  if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
    errors.push('Missing XML declaration');
  }
  if (!xml.includes('<svg xmlns="http://www.w3.org/2000/svg"') || !xml.trimEnd().endsWith('</svg>')) {
    errors.push('Invalid <svg> root');
  }
  if (/<script\b/i.test(xml)) {
    errors.push('Contains forbidden <script> tag');
  }
  if (/:hover\b/i.test(xml)) {
    errors.push('Contains forbidden :hover rule');
  }
  const withoutXmlns = xml.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
  if (/https?:\/\/[^\s"'<>]+/i.test(withoutXmlns)) {
    errors.push('Contains external URL reference');
  }
  if (!xml.includes('data:font/woff2;base64,')) {
    errors.push('Missing embedded base64 JetBrains Mono subset');
  }
  if (!xml.includes('prefers-reduced-motion: reduce')) {
    errors.push('Missing prefers-reduced-motion support');
  }

  // Verify librsvg / sharp can parse and render the SVG without XML errors
  const meta = await sharp(Buffer.from(xml)).metadata();
  if (!meta.width || !meta.height) {
    errors.push('Failed sharp/librsvg metadata parse');
  }

  if (errors.length > 0) {
    throw new Error(`${fileName}: ${errors.join('; ')}`);
  }

  return { fileName, width: meta.width, height: meta.height, bytes: Buffer.byteLength(xml, 'utf8') };
}

async function main() {
  const entries = await fs.readdir(CARDS_DIR);
  const svgFiles = entries.filter((f) => f.endsWith('.svg')).sort();
  if (svgFiles.length === 0) {
    throw new Error('No SVG files found in profile/cards/. Run `npm run render` first.');
  }

  const results = [];
  for (const file of svgFiles) {
    const info = await validateSvgFile(path.join(CARDS_DIR, file), file);
    results.push(info);
  }

  console.log(`Validated ${results.length} SVG cards successfully:`);
  for (const r of results) {
    console.log(`  ✓ ${r.fileName} (${r.width}x${r.height}, ${(r.bytes / 1024).toFixed(1)} KB)`);
  }
}

main().catch((err) => {
  console.error('SVG validation failed:', err.message);
  process.exit(1);
});
