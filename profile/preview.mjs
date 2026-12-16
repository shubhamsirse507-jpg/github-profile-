import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const README_PATH = path.join(ROOT_DIR, 'README.md');
const PORT = Number(process.env.PORT || 4173);

function buildThemeColumn(readmeHtml, mode) {
  const replaced = readmeHtml.replace(
    /<picture>\s*<source[^>]*>\s*<source[^>]*>\s*<img([^>]*?)src="(?:https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/cards\/)?([^"]+)-light\.svg"([^>]*?)\/>\s*<\/picture>/g,
    `<img$1src="/$2-${mode}.svg"$3/>`
  );
  return replaced;
}

function buildPreviewPage(readmeRaw) {
  const lightHtml = buildThemeColumn(readmeRaw, 'light');
  const darkHtml = buildThemeColumn(readmeRaw, 'dark');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #161b22;
      color: #e6edf3;
      padding: 24px;
    }
    .toolbar {
      max-width: 1840px;
      margin: 0 auto 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      background: #0d1117;
      border: 1px solid #30363d;
      border-radius: 12px;
      padding: 12px 18px;
    }
    .toolbar h1 {
      margin: 0;
      font-size: 16px;
      font-weight: 600;
    }
    .controls { display: flex; gap: 8px; }
    button {
      background: #21262d;
      color: #e6edf3;
      border: 1px solid #30363d;
      border-radius: 8px;
      padding: 7px 14px;
      font-size: 13px;
      cursor: pointer;
    }
    button.active {
      background: #e1141a;
      border-color: #ff5a5e;
      color: #fff;
      font-weight: 600;
    }
    .stage {
      max-width: 1840px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 896px), 1fr));
      gap: 24px;
      justify-items: center;
    }
    .readme-shell {
      width: 100%;
      max-width: 896px;
      border-radius: 12px;
      padding: 24px;
      border: 1px solid #d0d7de;
    }
    .readme-shell.light {
      background: #ffffff;
      color: #1f2328;
      border-color: #d0d7de;
    }
    .readme-shell.dark {
      background: #0d1117;
      color: #e6edf3;
      border-color: #30363d;
    }
    .badge {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      margin-bottom: 14px;
      opacity: 0.7;
    }
    .readme-body p {
      margin: 8px 0;
      display: flex;
      justify-content: center;
      gap: 1.5%;
      flex-wrap: nowrap;
    }
    .readme-body p a {
      display: inline-block;
      line-height: 0;
      width: auto;
    }
    .readme-body img {
      display: block;
      height: auto;
    }
    .readme-body > div > img {
      margin: 0 0 8px 0;
    }
    .readme-body p img[width="49%"],
    .readme-body p a:has(img[width="49%"]) {
      width: 49%;
    }
    .readme-body p a:has(img[width="49%"]) img {
      width: 100%;
    }
    .readme-body p a:has(img[width="23%"]) {
      width: 23.5%;
    }
    .readme-body p a:has(img[width="23%"]) img {
      width: 100%;
    }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>GitHub Profile README Preview (896px GitHub width)</h1>
    <div class="controls">
      <button id="btn-both" class="active" onclick="setMode('both')">Side-by-side</button>
      <button id="btn-light" onclick="setMode('light')">Light only</button>
      <button id="btn-dark" onclick="setMode('dark')">Dark only</button>
    </div>
  </div>
  <div class="stage">
    <section id="panel-light" class="readme-shell light">
      <div class="badge">Light Mode · GitHub README (896px)</div>
      <div class="readme-body">${lightHtml}</div>
    </section>
    <section id="panel-dark" class="readme-shell dark">
      <div class="badge">Dark Mode · GitHub README (896px)</div>
      <div class="readme-body">${darkHtml}</div>
    </section>
  </div>
  <script>
    function setMode(mode) {
      document.getElementById('panel-light').classList.toggle('hidden', mode === 'dark');
      document.getElementById('panel-dark').classList.toggle('hidden', mode === 'light');
      document.getElementById('btn-both').classList.toggle('active', mode === 'both');
      document.getElementById('btn-light').classList.toggle('active', mode === 'light');
      document.getElementById('btn-dark').classList.toggle('active', mode === 'dark');
    }
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath === '/' || reqPath === '/index.html') {
      const readmeRaw = await fs.readFile(README_PATH, 'utf8');
      const html = buildPreviewPage(readmeRaw);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(ROOT_DIR, safeRel);
    if (!filePath.startsWith(path.join(ROOT_DIR, 'profile', 'cards'))) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const data = await fs.readFile(filePath);
    res.writeHead(200, {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  } catch (err) {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
