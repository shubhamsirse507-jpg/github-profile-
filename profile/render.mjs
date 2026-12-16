import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderAllCards } from './lib/cards.mjs';
import { createSampleGitHubData } from './lib/sample-data.mjs';
import { escXml } from './lib/theme.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');

async function loadGitHubData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: false };
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    console.log('No profile/data/github.json found — rendering stats/languages/streak with sample data.');
    return createSampleGitHubData(username);
  }
}

function pictureTag({ baseName, alt, width, config }) {
  const repo = config.repo || 'github-profile-';
  const base = `https://raw.githubusercontent.com/${config.username}/${repo}/cards/profile/cards`;
  const light = `${base}/${baseName}-light.svg`;
  const dark = `${base}/${baseName}-dark.svg`;
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="${dark}" /><source media="(prefers-color-scheme: light)" srcset="${light}" /><img alt="${escXml(alt)}" src="${light}" width="${width}" /></picture>`;
}

function linkedPicture({ baseName, alt, width, href, config }) {
  return `<a href="${escXml(href)}">${pictureTag({ baseName, alt, width, config })}</a>`;
}

function buildReadme(config, githubData) {
  const projects = config.projects.slice(0, 4);
  const links = config.links.slice(0, 4);
  const sampleNote = githubData.isSample ? ' (sample data)' : '';

  const lines = [
    '<div align="center">',
    '',
    pictureTag({
      baseName: 'header',
      alt: `${config.fullName} — ${config.role} in ${config.location}`,
      width: '100%',
      config
    }),
    '',
    pictureTag({
      baseName: 'about',
      alt: 'About me as git log commits',
      width: '100%',
      config
    }),
    '',
    pictureTag({
      baseName: 'stack',
      alt: `Tech stack: ${config.stack.map((s) => s.name).join(', ')}`,
      width: '100%',
      config
    }),
    '',
    `<p align="center">${pictureTag({
      baseName: 'stats',
      alt: `GitHub stats: commits, PRs, issues, stars, and repos${sampleNote}`,
      width: '49%',
      config
    })} ${pictureTag({
      baseName: 'languages',
      alt: `Top programming languages 10x10 breakdown${sampleNote}`,
      width: '49%',
      config
    })}</p>`,
    '',
    pictureTag({
      baseName: 'streak',
      alt: `Full year contribution graph and longest streak${sampleNote}`,
      width: '100%',
      config
    }),
    '',
    pictureTag({
      baseName: 'projects-heading',
      alt: 'Featured projects heading',
      width: '100%',
      config
    }),
    ''
  ];

  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((proj, offset) =>
      linkedPicture({
        baseName: `project-${i + offset + 1}`,
        alt: `${proj.name}: ${proj.description}`,
        width: '49%',
        href: proj.url,
        config
      })
    );
    lines.push(`<p align="center">${pair.join(' ')}</p>`, '');
  }

  const linkItems = links.map((link, idx) =>
    linkedPicture({
      baseName: `link-${idx + 1}`,
      alt: `${link.name}: ${link.handle}`,
      width: '23%',
      href: link.url,
      config
    })
  );
  lines.push(`<p align="center">${linkItems.join(' ')}</p>`, '');

  lines.push(
    pictureTag({
      baseName: 'footer',
      alt: 'git push origin main — Everything up-to-date',
      width: '100%',
      config
    }),
    '',
    '</div>',
    ''
  );

  return lines.join('\n');
}

async function main() {
  const configRaw = await fs.readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(configRaw);
  const githubData = await loadGitHubData(config.username);

  const cards = await renderAllCards(config, githubData);
  await fs.mkdir(CARDS_DIR, { recursive: true });

  const expectedFiles = new Set(cards.map((c) => c.file));
  const existingFiles = await fs.readdir(CARDS_DIR);
  for (const file of existingFiles) {
    if (file.endsWith('.svg') && !expectedFiles.has(file)) {
      await fs.unlink(path.join(CARDS_DIR, file));
    }
  }

  for (const card of cards) {
    await fs.writeFile(path.join(CARDS_DIR, card.file), card.svg, 'utf8');
  }

  const readme = buildReadme(config, githubData);
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(`Rendered ${cards.length} SVG cards into profile/cards/ and updated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
