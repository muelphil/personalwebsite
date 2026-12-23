// Adds the standalone web apps from apps/apps.json to a built site.
//
//   npm run apps                          all apps, into site/_site
//   npm run apps -- bpe-explainer         only this one
//   npm run apps -- --out some/folder     into another folder
//
// Apps with a "repo" are cloned into .cache/apps and built there. Apps with "prebuilt" are copied
// from apps/. Each one is served at /<name>/, and at its aliases.
import { execSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const out = path.resolve(root, outAt < 0 ? 'site/_site' : args.splice(outAt, 2)[1]);
const apps = JSON.parse(fs.readFileSync(path.join(root, 'apps/apps.json'), 'utf8'));
const unknown = args.filter(a => !(a in apps));
if (unknown.length) throw new Error(`Not in apps/apps.json: ${unknown.join(', ')}`);

function build(name, app) {
  const dir = path.join(root, '.cache/apps', name);
  const git = (...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8' }).trim();
  if (!fs.existsSync(dir)) execFileSync('git', ['clone', '--quiet', '--filter=blob:none', '--no-checkout', app.repo, dir]);
  git('fetch', '--quiet', 'origin', app.ref);
  git('checkout', '--quiet', '--force', '--detach', 'FETCH_HEAD');
  if (app.mustContain) {
    try {
      git('merge-base', '--is-ancestor', app.mustContain, 'HEAD');
    } catch {
      throw new Error(`${name}: commit ${app.mustContain} is not on ${app.ref} of ${app.repo}.\n` +
        'Building anyway would put an older version online than the one that is live. Push that commit first.');
    }
  }
  execSync('npm ci --no-audit --no-fund', { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
  execSync(`npm run ${app.build}`, { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
  console.log(`built     ${name} at ${git('log', '-1', '--format=%h %s')}`);
  return path.join(dir, app.output);
}

for (const [name, app] of Object.entries(apps)) {
  if (args.length && !args.includes(name)) continue;
  const from = app.prebuilt ? path.join(root, 'apps', app.prebuilt) : build(name, app);
  if (!fs.existsSync(path.join(from, 'index.html'))) throw new Error(`${name}: no index.html in ${from}`);
  for (const url of [name, ...(app.aliases ?? [])]) {
    fs.cpSync(from, path.join(out, url), { recursive: true });
    console.log(`published /${url}/`);
  }
}
