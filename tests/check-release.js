/*
 * Checks what would be published (public/) and what is stored in Git.
 *   1. public/ holds only expected file types, no hidden files, no symbolic links.
 *   2. No keys or tokens in any tracked file.
 *   3. No private terms in any tracked text file.
 *   4. firebase.json publishes only public/ and runs no commands during deployment.
 *   5. The contact form has its real URL. An error when REQUIRE_FORM_URL=1 (set in CI), otherwise a warning.
 *   6. The site address is the same in the page, robots.txt and sitemap.xml, and the sharing image exists.
 * Usage: node check-release.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { loadPrivateTerms, findTerms } = require('./private-terms');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const REQUIRED = ['index.html', '404.html', 'robots.txt', 'sitemap.xml', 'assets/css/main.css', 'assets/js/main.js'];
const ALLOWED = new Set(['.html', '.css', '.js', '.woff2', '.svg', '.png', '.jpg', '.webp', '.xml', '.ico']);
const ALLOWED_NAMES = new Set(['robots.txt', 'assets/fonts/OFL-Inter.txt', 'assets/fonts/OFL-SourceSerif4.txt', 'assets/fonts/OFL-JetBrainsMono.txt']);
const TEXT = /\.(html|css|js|json|md|gs|svg|txt|xml|ya?ml)$|(^|\/)\.[a-z]+$/i;
const SECRETS = [
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['service account key', /"private_key"\s*:/],
  ['Google API key', /AIza[0-9A-Za-z_-]{35}/],
  ['Google OAuth token', /ya29\.[0-9A-Za-z_-]{20,}/],
  ['GitHub token', /(gh[pousr]_[0-9A-Za-z]{36}|github_pat_[0-9A-Za-z_]{50,})/],
  ['AWS access key', /AKIA[0-9A-Z]{16}/]
];

const errors = [];
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    const rel = path.relative(PUBLIC, full).split(path.sep).join('/');
    if (e.name.startsWith('.')) errors.push(`public/${rel}: hidden files must not be published`);
    else if (e.isSymbolicLink()) errors.push(`public/${rel}: symbolic links must not be published`);
    else if (e.isDirectory()) walk(full);
    else {
      files.push(rel);
      if (!ALLOWED_NAMES.has(rel) && !ALLOWED.has(path.extname(rel).toLowerCase())) errors.push(`public/${rel}: unexpected file type`);
    }
  }
})(PUBLIC);
for (const f of REQUIRED) if (!files.includes(f)) errors.push(`public/${f}: required file is missing`);

const terms = loadPrivateTerms();
const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
// Tracked files plus new files that are not ignored: everything that could be committed.
const repoFiles = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).filter(f => fs.existsSync(path.join(ROOT, f)));
for (const f of repoFiles) {
  if (!TEXT.test(f)) continue;
  const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const [name, re] of SECRETS) if (re.test(text)) errors.push(`${f}: looks like it contains a ${name}`);
  for (const hit of findTerms(text, terms)) errors.push(`${f}: contains ${hit}`);
}

// A predeploy hook is a command that would run with deployment credentials.
const hosting = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8'));
if (/"(pre|post)deploy"/.test(JSON.stringify(hosting))) errors.push('firebase.json: predeploy and postdeploy commands are not allowed');
if (!hosting.hosting || hosting.hosting.public !== 'public') errors.push('firebase.json: hosting.public must be "public"');

const mainJs = path.join(PUBLIC, 'assets/js/main.js');
if (fs.existsSync(mainJs) && !/GOOGLE_APPS_SCRIPT_URL = 'https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec'/.test(fs.readFileSync(mainJs, 'utf8'))) {
  const msg = 'public/assets/js/main.js: the contact form URL is not set, so visitors cannot send messages';
  if (process.env.REQUIRE_FORM_URL === '1') errors.push(msg);
  else console.log((process.env.GITHUB_ACTIONS ? '::warning::' : 'WARNING ') + msg);
}

// Moving to a new domain means changing every one of these. A missed one misleads search engines and link previews.
const read = f => (files.includes(f) ? fs.readFileSync(path.join(PUBLIC, f), 'utf8') : '');
const pick = (f, re) => (read(f).match(re) || [])[1];
const canonical = pick('index.html', /<link rel="canonical" href="(https:\/\/[^"\/]+\/)">/);
if (!canonical) errors.push('public/index.html: canonical address is missing or is not https://<domain>/');
else {
  if (pick('index.html', /property="og:url" content="([^"]*)"/) !== canonical) errors.push('public/index.html: og:url differs from the canonical address');
  if (pick('sitemap.xml', /<loc>([^<]*)<\/loc>/) !== canonical) errors.push('public/sitemap.xml: address differs from the canonical address');
  if (pick('robots.txt', /^Sitemap: (\S+)$/m) !== canonical + 'sitemap.xml') errors.push('public/robots.txt: Sitemap line differs from the canonical address');
  const image = pick('index.html', /property="og:image" content="([^"]*)"/) || '';
  if (!image.startsWith(canonical) || !files.includes(image.slice(canonical.length))) errors.push('public/index.html: og:image must be a full address of a file in public/');
}

if (errors.length) {
  errors.forEach(e => console.error('FAIL ' + e));
  console.error(`\n${errors.length} problem(s) found`);
  process.exit(1);
}
console.log(`PASS ${files.length} files in public/, ${repoFiles.length} repository files scanned`);
