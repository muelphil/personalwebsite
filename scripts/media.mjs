// Turns the originals in media/ into the files the site serves.
//
//   npm run media             convert new and changed files
//   npm run media -- --check  only report what is stale, missing or orphaned (exit code 1 if stale)
//   npm run media -- --force  convert everything again
//
// Images become AVIF in four widths plus a WebP fallback, videos become WebM. SVGs, GIFs, animated
// AVIFs and other files are copied as they are. Folders starting with "_" are ignored.
// media/.manifest.json stores the hash of each converted original, so an edited file is noticed.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'media');
const target = path.join(root, 'site/assets/content_compressed');
const manifestFile = path.join(source, '.manifest.json');

const widths = [320, 640, 960, 1280];
const images = ['.png', '.jpg', '.jpeg', '.bmp', '.webp', '.avif'];
const videos = ['.mp4', '.mov', '.avi', '.webm', '.mkv', '.flv'];

const check = process.argv.includes('--check');
const force = process.argv.includes('--force');

const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  if (e.name.startsWith('_') || e.name.startsWith('.')) return [];
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : [p];
});
const rel = (base, p) => path.relative(base, p).replaceAll('\\', '/');
const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });
const isAnimatedAvif = p => fs.readFileSync(p).subarray(4, 12).toString('latin1') === 'ftypavis';

function plan(file) {
  const ext = path.extname(file).toLowerCase();
  const name = rel(source, file).slice(0, -ext.length || undefined);
  if (videos.includes(ext)) return { kind: 'video', outputs: [`${name}.webm`] };
  if (images.includes(ext) && !(ext === '.avif' && isAnimatedAvif(file)))
    return { kind: 'image', outputs: [...widths.map(w => `${name}-${w}w.avif`), `${name}-fallback.webp`] };
  return { kind: 'copy', outputs: [rel(source, file)] };
}

function convert(file, { kind, outputs }) {
  const out = outputs.map(o => path.join(target, o));
  fs.mkdirSync(path.dirname(out[0]), { recursive: true });
  if (kind === 'copy') return fs.copyFileSync(file, out[0]);
  if (kind === 'video')
    return run('ffmpeg', ['-y', '-i', file, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '32', '-deadline', 'good', out[0]]);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'media-'));
  try {
    widths.forEach((w, i) => {
      const png = path.join(tmp, `${w}.png`);
      run('magick', [file, '-resize', `${w}x>`, png]);
      run('avifenc', [png, out[i], '--min', '0', '--max', '63', '-a', 'end-usage=q', '-a', 'cq-level=30', '-a', 'tune=ssim', '--jobs', '4', '-s', '6']);
    });
    run('magick', [file, '-resize', `${widths.at(-1)}x>`, '-quality', '85', out.at(-1)]);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};
const next = {};
const expected = new Map();
let stale = 0, failed = 0;

for (const file of walk(source)) {
  const id = rel(source, file);
  const p = plan(file);
  for (const o of p.outputs) {
    if (expected.has(o)) { console.error(`CONFLICT  ${id} and ${expected.get(o)} both produce ${o}`); failed++; }
    expected.set(o, id);
  }
  const hash = createHash('sha1').update(fs.readFileSync(file)).digest('hex');
  const missing = p.outputs.some(o => !fs.existsSync(path.join(target, o)));
  const changed = id in manifest && manifest[id] !== hash;
  if (!(force || missing || changed)) { next[id] = hash; continue; }
  stale++;
  if (check) { console.log(`${missing ? 'missing' : 'changed'}  ${id}`); continue; }
  try {
    convert(file, p);
    next[id] = hash;
    console.log(`converted  ${id}`);
  } catch (e) {
    failed++;
    console.error(`FAILED  ${id}: ${e.code === 'ENOENT' ? `${e.path} is not installed` : e.stderr?.toString().trim().split('\n').at(-1) ?? e.message}`);
  }
}

const orphans = [...new Set(walk(target).map(p => rel(target, p)).filter(o => !expected.has(o))
  .map(o => o.replace(/-(\d+w\.avif|fallback\.webp)$/, '')))];
if (orphans.length) console.log(`\nServed without an original in media/ (${orphans.length}):\n  ${orphans.join('\n  ')}`);
if (!check) fs.writeFileSync(manifestFile, JSON.stringify(next, null, 2) + '\n');
console.log(`\n${expected.size} files from ${Object.keys(next).length + (check ? stale : 0)} originals, ${stale} ${check ? 'need' : 'needed'} converting, ${failed} failed`);
process.exitCode = failed || (check && stale) ? 1 : 0;
