// Builds the CV as a PDF from the same data and layout as the site's /cv/ page: cv/build/cv.pdf
//
// Private details (the phone number) come from cv/private.yml, which git ignores. Only this script
// loads that file, so a normal site build can't contain them.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const site = path.join(root, 'site');
const html = path.join(root, 'cv/build/html');
const pdf = path.join(root, 'cv/build/cv.pdf');
const privateFile = path.join(root, 'cv/private.yml');

const configs = ['_config.yml'];
if (fs.existsSync(privateFile)) configs.push('../cv/private.yml');
else console.warn('cv/private.yml does not exist, so the CV shows the public placeholder.\nCopy cv/private.example.yml to create it.\n');

const jekyll = spawnSync(`bundle exec jekyll build --quiet --config ${configs.join(',')} --destination ../cv/build/html`,
  { cwd: site, shell: true, stdio: 'inherit' });
if (jekyll.status) process.exit(jekyll.status);

const chrome = [process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p));
if (!chrome) throw new Error('Chrome or Edge not found. Set the CHROME environment variable to its path.');

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpeg': 'image/jpeg', '.png': 'image/png', '.avif': 'image/avif' };
const server = http.createServer((req, res) => {
  let file = path.join(html, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (file.endsWith(path.sep)) file = path.join(file, 'index.html');
  if (!file.startsWith(html) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(fs.readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-chrome-'));
const code = await new Promise(done => spawn(chrome, ['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, '--no-pdf-header-footer',
  '--virtual-time-budget=10000', `--print-to-pdf=${pdf}`, `http://127.0.0.1:${server.address().port}/cv/`], { stdio: 'ignore' }).on('exit', done));
server.close();
fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
if (code) throw new Error(`Chrome exited with code ${code}`);
console.log(`Wrote ${path.relative(root, pdf)}`);
