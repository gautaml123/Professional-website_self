/*
 * Automated QA suite for the static site (headless Chrome via puppeteer-core).
 * Usage:  cd tests && npm ci && node run-tests.js [siteDir] [outDir]
 *         (set CHROME_PATH if Chrome is not at /usr/bin/google-chrome)
 * Writes results.json and screenshots to outDir (default: tests/output).
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { loadPrivateTerms, findTerms } = require('./private-terms');
const PRIVATE_TERMS = loadPrivateTerms();

const SITE = path.resolve(process.argv[2] || path.join(__dirname, '..', 'public'));
const OUT = path.resolve(process.argv[3] || path.join(__dirname, 'output'));
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf', '.txt': 'text/plain', '.json': 'application/json' };
// Serve with the headers from firebase.json, so a header that breaks the site fails here and not in production.
// As on Firebase, when two rules set the same header the later rule wins.
const HEADER_RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase.json'), 'utf8')).hosting.headers;
function headersFor(url) {
  const out = {};
  for (const rule of HEADER_RULES) if (path.posix.matchesGlob(url, rule.source)) for (const h of rule.headers) out[h.key] = h.value;
  return out;
}
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(SITE, p);
  if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404, Object.assign({ 'Content-Type': TYPES['.html'] }, headersFor('/404.html'))); // Firebase answers unknown addresses with 404.html
    return res.end(fs.readFileSync(path.join(SITE, '404.html')));
  }
  res.writeHead(200, Object.assign({ 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, headersFor(p)));
  fs.createReadStream(f).pipe(res);
});

const results = [];
function rec(section, id, desc, expected, actual, pass, extra) {
  results.push(Object.assign({ section, id, desc, expected, actual: String(actual), status: pass ? 'PASS' : 'FAIL' }, extra || {}));
  console.log((pass ? 'PASS ' : 'FAIL ') + id + '  ' + desc + (pass ? '' : '  -> ' + actual));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WIDTHS = [[1440, 900, 'desktop-1440'], [1024, 768, 'tablet-1024'], [768, 1024, 'tablet-768'], [390, 844, 'mobile-390'], [320, 640, 'mobile-320']];

(async () => {
  await new Promise(r => server.listen(0, r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const newPage = async (opts = {}) => {
    const p = await browser.newPage();
    p._errors = []; p._failed = [];
    p.on('pageerror', e => p._errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') p._errors.push(m.text()); });
    p.on('requestfailed', r => p._failed.push(r.url()));
    p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(BASE)) p._failed.push(r.status() + ' ' + r.url()); });
    if (opts.noJs) await p.setJavaScriptEnabled(false);
    return p;
  };
  const showAll = p => p.evaluate(() => document.querySelectorAll('.reveal').forEach(e => e.classList.add('is-in')));

  /* ---------------- Functional ---------------- */
  let p = await newPage();
  await p.setViewport({ width: 1440, height: 900 });
  const resp = await p.goto(BASE, { waitUntil: 'networkidle0' });
  const t0 = await p.evaluate(() => ({ title: document.title, h1: document.querySelectorAll('h1').length, sections: [...document.querySelectorAll('main section[id]')].map(s => s.id) }));
  rec('Functional', 'F-01', 'Homepage loads over HTTP', '200, title set, one h1, 8 sections', `${resp.status()}, h1=${t0.h1}, sections=${t0.sections.join(',')}`, resp.status() === 200 && t0.title && t0.h1 === 1 && t0.sections.length === 8);

  const sent = resp.headers();
  const font = (await fetch(BASE + 'assets/fonts/inter.woff2')).headers.get('cache-control');
  rec('Security', 'S-01', 'Security and caching headers from firebase.json are served', 'CSP, nosniff, referrer and permissions policies; HTML re-checked each visit; fonts cached a year',
    `csp=${!!sent['content-security-policy']}, nosniff=${sent['x-content-type-options']}, html cache=${sent['cache-control']}, font cache=${font}`,
    /default-src 'self'/.test(sent['content-security-policy'] || '') && sent['x-content-type-options'] === 'nosniff' && !!sent['referrer-policy'] && !!sent['permissions-policy'] && sent['cache-control'] === 'no-cache' && /31536000/.test(font));

  const navIds = await p.$$eval('.nav-links a', as => as.map(a => a.getAttribute('href')));
  const navBad = [];
  for (const h of navIds) {
    await p.click(`.nav-links a[href="${h}"]`); await sleep(900);
    const ok = await p.evaluate(h => { const r = document.querySelector(h).getBoundingClientRect(); return r.top < innerHeight * 0.5 && r.bottom > 0; }, h);
    if (!ok) navBad.push(h);
  }
  rec('Functional', 'F-02', 'Desktop navigation links scroll to their sections', '7 links each bring their section into view', navBad.length ? 'not in view: ' + navBad : `${navIds.length} links OK`, navIds.length === 7 && !navBad.length);

  const internal = await p.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => h.length > 1 && !document.getElementById(h.slice(1))));
  rec('Functional', 'F-03', 'All in-page anchors resolve to an element', '0 broken anchors', internal.length ? internal.join(',') : '0 broken', !internal.length);

  const assets = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href],link[href],script[src],img[src],source[srcset]')].map(e => e.getAttribute('href') || e.getAttribute('src') || e.getAttribute('srcset')).flatMap(u => u ? u.split(',').map(x => x.trim().split(/\s+/)[0]) : []).filter(u => u && !/^(#|https?:|mailto:)/.test(u)))]);
  const assetBad = [];
  for (const a of assets) { const r = await fetch(BASE + a); if (r.status !== 200) assetBad.push(a + ' ' + r.status); }
  rec('Functional', 'F-04', 'All local asset references return HTTP 200', `${assets.length} assets reachable`, assetBad.length ? assetBad.join(', ') : `${assets.length} OK`, !assetBad.length);

  const resumeCtas = await p.$$eval('a', as => as.filter(a => /resume/i.test(a.textContent)).map(a => a.href));
  const pdfRefs = await p.evaluate(() => /\.pdf/i.test(document.documentElement.outerHTML));
  const pdfGet = (await fetch(BASE + 'assets/docs/Lokendra_Gautam_Resume.pdf')).status;
  rec('Functional', 'F-05', 'Resume is not publicly downloadable; resume CTAs lead to LinkedIn', 'no .pdf reference in page; every "resume" link goes to LinkedIn; old PDF path returns 404', `${resumeCtas.length} resume links -> ${[...new Set(resumeCtas)].join(', ')}; pdf refs=${pdfRefs}; GET old PDF=${pdfGet}`, resumeCtas.length >= 3 && resumeCtas.every(h => /linkedin\.com\/in\/lokendragautam/.test(h)) && !pdfRefs && pdfGet === 404);

  const li = await p.$$eval('a[href*="linkedin.com"]', as => as.map(a => ({ href: a.href, t: a.target, rel: a.rel })));
  rec('Functional', 'F-06', 'LinkedIn links are correct and open safely in a new tab', 'href linkedin.com/in/lokendragautam, target=_blank, rel=noopener noreferrer', JSON.stringify(li[0]) + ` x${li.length}`, li.length >= 5 && li.every(l => /linkedin\.com\/in\/lokendragautam$/.test(l.href) && l.t === '_blank' && /noopener/.test(l.rel) && /noreferrer/.test(l.rel)));

  const tabBad = [];
  for (let i = 1; i <= 6; i++) {
    await p.click('#tab-' + i);
    const st = await p.evaluate(i => [1, 2, 3, 4, 5, 6].map(n => !document.getElementById('case-' + n).hidden === (n === i) && document.getElementById('tab-' + n).getAttribute('aria-selected') === String(n === i)).every(Boolean), i);
    if (!st) tabBad.push(i);
  }
  rec('Functional', 'F-07', 'Case-study tabs: clicking each tab shows only its panel', '6/6 tabs show exactly one matching panel', tabBad.length ? 'bad: ' + tabBad : '6/6 OK', !tabBad.length);

  const roleBad = [];
  for (let i = 1; i <= 4; i++) {
    await p.click('#rtab-' + i);
    const st = await p.evaluate(i => [1, 2, 3, 4].every(n => !document.getElementById('role-' + n).hidden === (n === i) && document.getElementById('rtab-' + n).getAttribute('aria-selected') === String(n === i)), i);
    if (!st) roleBad.push(i);
  }
  const caseUntouched = await p.evaluate(() => !document.getElementById('case-6').hidden);
  await p.focus('#rtab-4'); await p.keyboard.press('ArrowRight');
  const wrap = await p.evaluate(() => document.activeElement.id);
  rec('Functional', 'F-22', 'Experience tabs: each role opens on click, keyboard wraps, and the Projects tabs are unaffected', '4/4 roles show exactly one panel; ArrowRight on the last tab goes to the first; case 6 stays open', `bad=[${roleBad}], ArrowRight from rtab-4 -> ${wrap}, projects state kept=${caseUntouched}`, !roleBad.length && wrap === 'rtab-1' && caseUntouched);
  const dr = await newPage(); await dr.setViewport({ width: 390, height: 844 });
  await dr.goto(BASE + '#role-3', { waitUntil: 'networkidle0' });
  const deepRole = await dr.evaluate(() => !document.getElementById('role-3').hidden && document.getElementById('role-1').hidden);
  rec('Functional', 'F-23', 'Deep link #role-3 opens that role (mobile width)', 'role 3 visible', deepRole, deepRole); await dr.close();
  await p.focus('#tab-1'); await p.click('#tab-1');
  const keySeq = [];
  for (const [k, want] of [['ArrowDown', 2], ['ArrowRight', 3], ['ArrowUp', 2], ['End', 6], ['Home', 1], ['ArrowLeft', 6]]) {
    await p.keyboard.press(k);
    const got = await p.evaluate(() => document.activeElement.id);
    keySeq.push(k + '->' + got);
    if (got !== 'tab-' + want) keySeq.push('EXPECTED tab-' + want);
  }
  rec('Functional', 'F-08', 'Case-study tabs keyboard navigation (arrows, Home, End; roving focus)', 'focus + selection follow keys, wraps around', keySeq.join(' '), !keySeq.some(s => s.startsWith('EXPECTED')));

  const dp = await newPage(); await dp.setViewport({ width: 1440, height: 900 });
  await dp.goto(BASE + '#case-4', { waitUntil: 'networkidle0' });
  const deep = await dp.evaluate(() => !document.getElementById('case-4').hidden && document.getElementById('case-1').hidden);
  rec('Functional', 'F-09', 'Deep link #case-4 opens case study 4', 'panel 4 visible', deep, deep); await dp.close();

  // Contact form (validation only; delivery is tested with a mocked Apps Script below)
  await p.$eval('#contact', e => e.scrollIntoView());
  await p.click('#contact-form button[type=submit]');
  const inv1 = await p.$$eval('.field.invalid', e => e.map(x => x.querySelector('input,textarea').id));
  const focus1 = await p.evaluate(() => document.activeElement.id);
  rec('Functional', 'F-10', 'Contact form: empty submit is blocked with field errors', 'name, email, message flagged; focus moves to first error', `invalid=${inv1}, focus=${focus1}`, inv1.length === 3 && focus1 === 'f-name');
  await p.type('#f-name', 'Test Recruiter'); await p.type('#f-email', 'not-an-email'); await p.type('#f-msg', 'Hello');
  await p.click('#contact-form button[type=submit]');
  const inv2 = await p.$$eval('.field.invalid', e => e.map(x => x.querySelector('input,textarea').id));
  rec('Functional', 'F-11', 'Contact form: invalid email rejected', 'only email flagged', inv2.join(','), inv2.join(',') === 'f-email');
  await p.$eval('#f-email', e => (e.value = '')); await p.type('#f-email', 'recruiter@example.com');
  const rawHtml = await (await fetch(BASE)).text(); const rawJs = await (await fetch(BASE + 'assets/js/main.js')).text();
  // The expected address is decoded from main.js, so it is never written in this repository in plain text.
  const codes = (rawJs.match(/EMAIL_CODES = \[([\d,\s]+)\]/) || [, ''])[1].split(',').map(Number);
  const EMAIL = codes.map(n => String.fromCharCode(n - 7)).reverse().join('');
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(EMAIL)) throw new Error('EMAIL_CODES in main.js does not decode to an email address');
  const rawLeak = [rawHtml, rawJs].some(t => t.includes(EMAIL.split('@')[0]) || /gmail|%40|&#0*64;|&#x0*40;|\[at\]/i.test(t));
  const domBefore = await p.evaluate(e => document.documentElement.outerHTML.includes(e), EMAIL);
  rec('Functional', 'F-20', 'Email is not present in page source or rendered page until a visitor clicks "Show email address"', 'no address (or common encodings) in raw HTML/JS; not in rendered DOM before click', `raw source leak=${rawLeak}; rendered DOM before click=${domBefore}`, !rawLeak && !domBefore);
  await p.click('#email-reveal'); await sleep(100);
  const shown = await p.evaluate(() => { const a = document.querySelector('#email-slot a'); return { href: a && a.getAttribute('href'), text: a && a.textContent, copy: !!document.querySelector('#email-slot .copy-btn'), focus: document.activeElement === a }; });
  rec('Functional', 'F-21', 'Clicking "Show email address" reveals a working mailto link and a Copy button', 'mailto:<your address>, address text, Copy button, focus on link', JSON.stringify({ href: shown.href && shown.href.replace(EMAIL, '<email>'), copy: shown.copy, focus: shown.focus }), shown.href === 'mailto:' + EMAIL && shown.text === EMAIL && shown.copy && shown.focus);
  const txt = await p.evaluate(() => document.body.innerText + ' ' + document.title + ' ' + [...document.querySelectorAll('meta,script[type="application/ld+json"]')].map(m => m.content || m.textContent).join(' '));
  const scanned = txt + rawHtml;
  const banned = ['SEBI', 'exchange connectivity'].filter(w => scanned.includes(w)).concat(findTerms(scanned, PRIVATE_TERMS)); // private terms are reported by number, never by name
  if (/(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/.test(scanned)) banned.push('phone number');
  const oracleOutside = await p.evaluate(() => { const ex = document.getElementById('expertise'); return [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && /oracle/i.test(e.textContent) && !ex.contains(e)).length; });
  const oracleIn = await p.evaluate(() => /Oracle/.test(document.getElementById('expertise').textContent));
  const named = ['TIAA Global Capabilities', 'Play Games 24x7', 'Capgemini India'].filter(w => !txt.includes(w));
  rec('Content', 'C-AUTO', 'No private terms, regulator, system locations or phone; earlier employers named; Oracle only in Expertise', 'no private terms, SEBI or phone number; TIAA, Play Games 24x7, Capgemini shown; Oracle only in skills', `banned found=[${banned}]; missing earlier employers=[${named}]; Oracle outside expertise=${oracleOutside}; in expertise=${oracleIn}`, !banned.length && !named.length && oracleOutside === 0 && oracleIn);

  // Contact form -> Google Apps Script (network mocked: this environment cannot reach Google)
  const MAINJS = fs.readFileSync(path.join(SITE, 'assets/js/main.js'), 'utf8');
  const GAS = 'https://script.google.com/macros/s/TEST_DEPLOYMENT_ID/exec';
  const ECHO = 'https://script.googleusercontent.com/macros/echo?user_content_key=TEST';
  // Each test sets its own URL, so the suite works whether main.js holds the placeholder or the real address.
  const URL_LINE = /var GOOGLE_APPS_SCRIPT_URL = '[^']*';/;
  if (!URL_LINE.test(MAINJS)) throw new Error('GOOGLE_APPS_SCRIPT_URL line not found in main.js');
  async function gasPage(mode, configured = true) {
    const gp = await newPage(); await gp.setViewport({ width: 1440, height: 900 }); await gp.setRequestInterception(true);
    gp._gas = { posts: [], options: 0, echo: 0 };
    gp.on('request', r => {
      const u = r.url();
      if (u.endsWith('/assets/js/main.js')) return r.respond({ status: 200, contentType: 'text/javascript', body: MAINJS.replace(URL_LINE, `var GOOGLE_APPS_SCRIPT_URL = '${configured ? GAS : 'GOOGLE_APPS_SCRIPT_URL'}';`) });
      if (u.startsWith('https://script.google.com/')) {
        if (r.method() === 'OPTIONS') { gp._gas.options++; return r.respond({ status: 405, body: '' }); } // Apps Script cannot answer preflight
        gp._gas.posts.push({ method: r.method(), ct: r.headers()['content-type'], body: r.postData() });
        if (mode === 'network') return r.abort('connectionfailed');
        return r.respond({ status: 302, headers: { Location: ECHO, 'Access-Control-Allow-Origin': '*' }, body: '' }); // Google's 302 carries ACAO *
      }
      if (u.startsWith('https://script.googleusercontent.com/')) {
        gp._gas.echo++;
        const body = mode === 'ok' ? '{"ok":true}' : mode === 'invalid' ? '{"ok":false,"error":"invalid","fields":["message"]}' : '{"ok":false,"error":"server"}';
        const headers = mode === 'opaque' ? {} : { 'Access-Control-Allow-Origin': '*' };
        return r.respond({ status: 200, contentType: 'application/json', headers, body });
      }
      r.continue();
    });
    await gp.goto(BASE, { waitUntil: 'networkidle0' });
    await gp.type('#f-name', 'Test Recruiter'); await gp.type('#f-email', 'recruiter@example.com'); await gp.type('#f-org', 'Acme Capital'); await gp.type('#f-msg', 'Role discussion');
    await gp.click('#contact-form button[type=submit]'); await sleep(700);
    gp._st = await gp.$eval('.form-status', e => e.textContent);
    gp._revealed = await gp.evaluate(() => !!document.querySelector('#email-slot a'));
    gp._leak = await gp.evaluate(e => document.body.innerText.includes(e), EMAIL);
    gp._reset = await gp.$eval('#f-name', e => e.value === '');
    gp._errs = gp._errors.filter(x => !/Failed to load resource|CORS|Access-Control|ERR_/.test(x));
    return gp;
  }
  let g = await gasPage('ok');
  const post = g._gas.posts[0] || {}; const fields = post.body ? [...new URLSearchParams(post.body).keys()] : [];
  rec('Functional', 'F-13', 'Contact form → Apps Script (mocked): simple POST, 302 followed, confirmed success', 'one urlencoded POST, no preflight, redirect to googleusercontent read; fields name,email,organisation,subject,message; success only after {ok:true}; form reset', `posts=${g._gas.posts.length}, content-type=${post.ct}, preflight=${g._gas.options}, echo read=${g._gas.echo}, fields=${fields}, subject="${post.body ? new URLSearchParams(post.body).get('subject') : ''}", msg="${g._st.slice(0, 40)}", reset=${g._reset}`, g._gas.posts.length === 1 && /application\/x-www-form-urlencoded/.test(post.ct) && g._gas.options === 0 && g._gas.echo === 1 && ['name', 'email', 'organisation', 'subject', 'message'].every(f => fields.includes(f)) && /has been sent/.test(g._st) && g._reset && !g._revealed);
  await g.close();
  const failCases = [['server', 'F-14', 'Backend replies {ok:false} (server error)'], ['invalid', 'F-24', 'Backend rejects input {ok:false,error:"invalid"}'], ['opaque', 'F-25', 'Response not readable (no CORS header): must NOT claim success'], ['network', 'F-26', 'Network failure']];
  for (const [mode, id, d] of failCases) {
    g = await gasPage(mode);
    rec('Functional', id, `Contact form: ${d}`, 'error message, no success text, form kept, email NOT revealed automatically', `msg="${g._st.slice(0, 60)}", success shown=${/has been sent/.test(g._st)}, form kept=${!g._reset}, email revealed=${g._revealed}, email in text=${g._leak}`, /could not|not be accepted/.test(g._st) && !/has been sent/.test(g._st) && !g._reset && !g._revealed && !g._leak);
    await g.close();
  }
  g = await gasPage('ok', false);
  rec('Functional', 'F-27', 'Contact form with the URL placeholder still in place (not configured)', 'no request sent; "not available yet" message; email NOT revealed', `posts=${g._gas.posts.length}, msg="${g._st.slice(0, 50)}", email revealed=${g._revealed}`, g._gas.posts.length === 0 && /not available yet/.test(g._st) && !g._revealed);
  await g.close();
  const srcLeak = /formsubmit/i.test(MAINJS + fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'));
  rec('Content', 'C-FS', 'FormSubmit fully removed from the site', 'no "formsubmit" in HTML or JS', `found=${srcLeak}`, !srcLeak);

  const media = await p.evaluate(async () => { await document.fonts.ready; const img = document.querySelector('.portrait img'); return { img: img.complete && img.naturalWidth, src: img.currentSrc.split('/').pop(), fonts: [...document.fonts].map(f => f.family.replace(/"/g, '') + ':' + f.status) }; });
  rec('Functional', 'F-15', 'Portrait image and all three web fonts load', 'portrait decoded from a portrait file; 3 fonts loaded', `img=${media.img} (${media.src}); ${media.fonts.join(', ')}`, media.img > 0 && /^portrait/.test(media.src) && media.fonts.length === 3 && media.fonts.every(f => f.endsWith('loaded')));

  // Keyboard: skip link
  const kp = await newPage(); await kp.setViewport({ width: 1440, height: 900 }); await kp.goto(BASE, { waitUntil: 'networkidle0' });
  await kp.keyboard.press('Tab');
  const skip = await kp.evaluate(() => { const a = document.activeElement; return { cls: a.className, top: a.getBoundingClientRect().top }; });
  await kp.keyboard.press('Enter'); await sleep(300);
  const afterSkip = await kp.evaluate(() => location.hash);
  const order = [];
  for (let i = 0; i < 12; i++) { await kp.keyboard.press('Tab'); order.push(await kp.evaluate(() => (document.activeElement.textContent || document.activeElement.id).trim().split('\n')[0].slice(0, 18))); }
  rec('Functional', 'F-16', 'Keyboard: first Tab reveals the skip link, Enter jumps to main content', 'skip-link focused and visible; hash #main', `focused=${skip.cls} top=${Math.round(skip.top)}, hash=${afterSkip}`, skip.cls === 'skip-link' && skip.top >= 0 && afterSkip === '#main');
  rec('Functional', 'F-17', 'Keyboard: Tab order reaches hero actions and interactive controls logically', 'focus moves through hero links in visual order', order.join(' | '), order.length === 12 && !order.includes(''));
  await kp.close();

  const nj = await newPage({ noJs: true }); await nj.setViewport({ width: 1440, height: 900 });
  await nj.goto(BASE, { waitUntil: 'networkidle0' });
  const noJs = await nj.evaluate(() => ({
    panels: [...document.querySelectorAll('.case-panel')].filter(p => getComputedStyle(p).display !== 'none').length,
    hiddenReveal: [...document.querySelectorAll('.reveal')].filter(e => getComputedStyle(e).opacity === '0').length,
    navOk: document.querySelectorAll('.nav-links a').length
  }));
  rec('Functional', 'F-18', 'Page without JavaScript: all content readable', 'all 4 roles and 6 case studies visible, no content left hidden by animations', JSON.stringify(noJs), noJs.panels === 10 && noJs.hiddenReveal === 0 && noJs.navOk === 7);
  await nj.close();

  rec('Functional', 'F-19', 'No console errors or failed requests during functional tests', '0 errors, 0 failed requests', `errors=${JSON.stringify(p._errors)} failed=${JSON.stringify(p._failed)}`, !p._errors.length && !p._failed.length);
  await p.close();

  /* ---------------- 404 page ---------------- */
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const np = await newPage(); await np.setViewport({ width: w, height: h });
    const r = await np.goto(BASE + 'old/address', { waitUntil: 'networkidle0' });
    const n = await np.evaluate(() => ({ h1: document.querySelector('h1').textContent, font: document.fonts.check('16px Inter'), over: document.documentElement.scrollWidth > innerWidth, styled: getComputedStyle(document.querySelector('.not-found')).display === 'grid' }));
    await np.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
    const bad = await np.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map(v => v.id));
    await np.screenshot({ path: path.join(OUT, `404-${w}.png`) });
    await np.click('a.btn'); await sleep(500);
    const home = np.url() === BASE;
    rec('Functional', 'F-404-' + w, `Unknown nested address shows the styled 404 page at ${w}px`, 'status 404, styles load, no overflow or accessibility issue, button leads home', `${r.status()} ${JSON.stringify(n)} axe=${bad} home=${home}`, r.status() === 404 && n.styled && n.font && !n.over && !bad.length && home);
    await np.close();
  }

  /* ---------------- Hero: photo, slides, motion ---------------- */
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const fp = await newPage(); await fp.setViewport({ width: w, height: h });
    await fp.goto(BASE, { waitUntil: 'networkidle0' });
    const v = await fp.evaluate(() => ({ photo: document.querySelector('.portrait img').getBoundingClientRect().bottom, h1: document.querySelector('h1').getBoundingClientRect().top, vh: innerHeight }));
    rec('Hero', 'H-' + w, `Photo and headline are on the first screen at ${w}px`, 'photo fully visible and headline starts above the fold', `photo bottom=${Math.round(v.photo)}, h1 top=${Math.round(v.h1)}, screen=${v.vh}`, v.photo < v.vh && v.h1 < v.vh - 60);
    await fp.screenshot({ path: path.join(OUT, `hero-first-screen-${w}.png`) });
    await fp.close();
  }
  for (const [w, h] of [[1440, 900], [1366, 768]]) {
    const dp2 = await newPage(); await dp2.setViewport({ width: w, height: h });
    await dp2.goto(BASE, { waitUntil: 'networkidle0' });
    const bottom = await dp2.$eval('.hero-actions', e => Math.round(e.getBoundingClientRect().bottom));
    rec('Hero', 'H-fold-' + w, `Slider and hero buttons are visible without scrolling at ${w}x${h}`, `buttons end above ${h}px`, bottom, bottom <= h);
    await dp2.screenshot({ path: path.join(OUT, `hero-desktop-${w}.png`) });
    await dp2.close();
  }
  for (const w of [320, 390, 1440]) {
    const cp = await newPage(); await cp.setViewport({ width: w, height: 844 });
    await cp.goto(BASE, { waitUntil: 'networkidle0' });
    const c = await cp.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); const box = r('.slide-controls'), a = r('.slide-prev'), b = r('.slide-next'), m = r('#motion-toggle'); return { off: Math.abs((a.left + b.right) / 2 - (box.left + box.right) / 2), gap: m.left - b.right }; });
    rec('Hero', 'H-centre-' + w, `Slide controls are centred and clear of Pause at ${w}px`, 'centre offset under 2px, no overlap', `offset=${c.off.toFixed(1)}, gap=${Math.round(c.gap)}`, c.off < 2 && c.gap >= 0);
    await cp.close();
  }
  for (const w of [320, 390]) {
    const lp = await newPage(); await lp.setViewport({ width: w, height: 844 });
    await lp.goto(BASE, { waitUntil: 'networkidle0' });
    const f = await lp.evaluate(() => { const top = e => e.getBoundingClientRect(); const rows = [...document.querySelectorAll('.hero-profile .ledger-row')].map(top).sort((a, b) => a.top - b.top); return { offset: Math.round(rows[0].top - top(document.querySelector('.portrait')).top), gaps: rows.slice(1).map((r, i) => Math.round(r.top - rows[i].bottom)) }; });
    rec('Hero', 'H-facts-' + w, `Details beside the photo are top-aligned and compact at ${w}px`, 'starts at the photo top; gaps of 8px or less', JSON.stringify(f), Math.abs(f.offset) <= 2 && f.gaps.every(g => g <= 8));
    await lp.close();
  }
  for (const w of [390, 1440]) {
    const sp = await newPage(); await sp.setViewport({ width: w, height: 900 });
    await sp.goto(BASE, { waitUntil: 'networkidle0' });
    const c = await sp.evaluate(() => { const mid = e => { const b = e.getBoundingClientRect(); return (b.left + b.right) / 2; }; const box = document.querySelector('.slides'); return [...document.querySelectorAll('.slide-card')].map(k => ({ off: Math.round(Math.abs(mid(k) - mid(box))), align: getComputedStyle(k).textAlign })); });
    rec('Hero', 'H-cards-' + w, `Project slides are centred at ${w}px`, 'card within 2px of the centre, text centred', JSON.stringify(c[0]), c.length === 4 && c.every(x => x.off <= 2 && x.align === 'center'));
    await sp.close();
  }
  const fl = await newPage(); await fl.setViewport({ width: 1440, height: 900 });
  await fl.goto(BASE, { waitUntil: 'networkidle0' });
  await fl.evaluate(() => document.querySelectorAll('.slide-dot')[1].click());
  const anim = () => fl.$eval('.slide.is-active .flow li:nth-child(2)', e => getComputedStyle(e, '::before').animationName);
  const moving = await anim(); await fl.click('#motion-toggle'); const halted = await anim();
  const steps = await fl.$$eval('.flow', f => f.map(x => x.children.length));
  rec('Hero', 'H-flow', 'Each project slide has a flow diagram, and Pause stops its movement', '4 diagrams of 4 steps; animation on, then none', `steps=${steps}, before=${moving}, after=${halted}`, String(steps) === '4,4,4,4' && moving === 'flow-across' && halted === 'none');
  await fl.close();
  const hp = await newPage(); await hp.setViewport({ width: 1440, height: 900 });
  await hp.goto(BASE, { waitUntil: 'networkidle0' });
  const active = () => hp.$$eval('.slide', ss => ss.findIndex(s => s.classList.contains('is-active')));
  const pixels = () => hp.$eval('#hero-canvas', c => c.toDataURL());
  const a0 = await pixels(); await sleep(400); const a1 = await pixels();
  await sleep(13000); const early = await active(); await sleep(2500); const auto = await active();
  await hp.click('#motion-toggle'); await hp.mouse.move(1400, 880);
  const b0 = await pixels(); await sleep(400); const b1 = await pixels();
  const stopped = await active(); await sleep(6500); const still = await active();
  rec('Hero', 'H-motion', 'Background and slides move, and the Pause button stops both', 'canvas changes; intro holds about 15s then advances; after pause neither changes', `moving=${a0 !== a1}, slide at 13s=${early}, after 15s=${auto}, paused canvas static=${b0 === b1}, slide ${stopped} -> ${still}`, a0 !== a1 && early === 0 && auto === 1 && b0 === b1 && stopped === still);
  await hp.click('.slide-next'); const nxt = await active();
  await hp.click('.slide.is-active a[data-case]'); await sleep(900);
  const opened = await hp.evaluate(() => { const c = document.querySelector('.slide.is-active a').getAttribute('data-case'); return !document.getElementById('case-' + c).hidden && document.getElementById('projects').getBoundingClientRect().top < innerHeight / 2; });
  rec('Hero', 'H-slides', 'Slide buttons work and a slide opens its case study', 'next advances one; link shows the matching case study', `after next=${nxt}, case opened=${opened}`, nxt === (still + 1) % 5 && opened);
  await hp.close();
  const hr = await newPage(); await hr.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await hr.setViewport({ width: 1440, height: 900 }); await hr.goto(BASE, { waitUntil: 'networkidle0' });
  const c0 = await hr.$eval('#hero-canvas', c => c.toDataURL()); await sleep(6500);
  const calm = await hr.evaluate(c0 => ({ same: document.getElementById('hero-canvas').toDataURL() === c0, first: document.querySelector('.slide').classList.contains('is-active') }), c0);
  rec('Hero', 'H-reduced', 'prefers-reduced-motion: nothing moves on its own', 'static background, first slide stays', JSON.stringify(calm), calm.same && calm.first);
  await hr.close();

  /* ---------------- Arrow buttons ---------------- */
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const jp = await newPage(); await jp.setViewport({ width: w, height: h });
    await jp.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await jp.goto(BASE, { waitUntil: 'networkidle0' }); await showAll(jp);
    const shown = () => jp.$eval('.jump', e => getComputedStyle(e).display !== 'none');
    const top = id => jp.$eval('#' + id, e => Math.round(e.getBoundingClientRect().top));
    const tap = async d => { await jp.click(`[data-jump="${d}"]`); await sleep(300); };
    const atHome = await shown();
    await jp.evaluate(() => document.getElementById('about').scrollIntoView()); await sleep(300);
    const after = await shown(); const nav = await jp.evaluate(() => document.querySelector('.site-header').offsetHeight);
    await tap('next'); const nxt = await top('experience');
    await tap('prev'); const prv = await top('about');
    await tap('top'); const y = await jp.evaluate(() => scrollY); const gone = await shown();
    rec('Functional', 'F-jump-' + w, `Arrow buttons jump between sections and back to top at ${w}px`, 'hidden on home; next/previous land under the header; top returns to 0', `home=${atHome}, scrolled=${after}, next=${nxt}, prev=${prv}, header=${nav}, top=${y}`, !atHome && after && Math.abs(nxt - nav) <= 4 && Math.abs(prv - nav) <= 4 && y === 0 && !gone);
    await jp.close();
  }

  /* ---------------- Responsive ---------------- */
  for (const [w, h, name] of WIDTHS) {
    const rp = await newPage(); await rp.setViewport({ width: w, height: h });
    await rp.goto(BASE, { waitUntil: 'networkidle0' }); await showAll(rp); await sleep(900);
    await rp.evaluate(() => document.getElementById('email-reveal').click()); // measure with the email shown
    const r = await rp.evaluate(() => {
      const W = document.documentElement.clientWidth;
      const over = [...document.querySelectorAll('body *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > W + 1 && !e.closest('.case-tabs') && !e.closest('.hero-bg') && !e.closest('.hp'); }).map(e => e.tagName + '.' + e.className).slice(0, 5);
      const toggle = getComputedStyle(document.querySelector('.nav-toggle')).display !== 'none';
      const h1 = document.querySelector('h1').getBoundingClientRect();
      const small = [...document.querySelectorAll('p, li, a, dd, button, label')].filter(e => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 10).length;
      return { scroll: document.documentElement.scrollWidth - W, over, toggle, h1: h1.width > 0 && h1.right <= W, small };
    });
    const expectToggle = w <= 1080;
    rec('Responsive', 'R-' + w, `Layout at ${w}px (${name})`, `no horizontal overflow (with email revealed); ${expectToggle ? 'hamburger' : 'full'} nav; headline fits; no text under 10px`, `overflow=${r.scroll}px ${r.over.join(' ')}, hamburger=${r.toggle}, h1 fits=${r.h1}, tiny text=${r.small}`, r.scroll === 0 && !r.over.length && r.toggle === expectToggle && r.h1 && r.small === 0);
    await rp.screenshot({ path: path.join(OUT, `${name}-top.png`) });
    await rp.screenshot({ path: path.join(OUT, `${name}-full.png`), fullPage: true });
    if (expectToggle) {
      await rp.evaluate(() => window.scrollTo(0, 2500)); await sleep(300);
      await rp.click('.nav-toggle'); await sleep(450);
      const m = await rp.evaluate(() => ({
        open: document.documentElement.classList.contains('nav-open'),
        visible: [...document.querySelectorAll('.nav-links a')].filter(a => { const b = a.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.height > 20; }).length,
        expanded: document.querySelector('.nav-toggle').getAttribute('aria-expanded')
      }));
      await rp.screenshot({ path: path.join(OUT, `${name}-menu.png`) });
      await rp.keyboard.press('Tab'); await rp.keyboard.press('Tab');
      for (let i = 0; i < 9; i++) await rp.keyboard.press('Tab');
      const trapped = await rp.evaluate(() => !!document.activeElement.closest('.site-header'));
      await rp.keyboard.press('Escape');
      const esc = await rp.evaluate(() => !document.documentElement.classList.contains('nav-open') && document.activeElement.classList.contains('nav-toggle'));
      await rp.click('.nav-toggle'); await sleep(400);
      await rp.click('.nav-links a[href="#experience"]'); await sleep(900);
      const closed = await rp.evaluate(() => !document.documentElement.classList.contains('nav-open') && document.getElementById('experience').getBoundingClientRect().top < innerHeight / 2);
      rec('Responsive', 'M-' + w, `Mobile menu at ${w}px (opened after scrolling)`, 'opens full height with at least 2 options readable; aria-expanded=true; focus trapped; Escape closes; link click navigates and closes', `open=${m.open}, readable options=${m.visible}/7, aria-expanded=${m.expanded}, trapped=${trapped}, esc=${esc}, link closes+navigates=${closed}`, m.open && m.visible >= 2 && m.expanded === 'true' && trapped && esc && closed);
    }
    await rp.close();
  }

  /* ---------------- Accessibility (axe-core) ---------------- */
  const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ap = await newPage(); await ap.setViewport({ width: w, height: h });
    await ap.goto(BASE, { waitUntil: 'networkidle0' }); await showAll(ap); await sleep(900);
    await ap.evaluate(axeSrc);
    const ax = await ap.evaluate(async () => { const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }); return { v: r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 3).map(n => n.target.join(' ')) })), passes: r.passes.length }; });
    rec('Accessibility', 'A-axe-' + w, `axe-core WCAG 2.1 A/AA + best-practice scan at ${w}px`, '0 violations', ax.v.length ? JSON.stringify(ax.v) : `0 violations (${ax.passes} rules passed)`, ax.v.length === 0);
    await ap.close();
  }
  const rm = await newPage(); await rm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await rm.setViewport({ width: 1440, height: 900 }); await rm.goto(BASE, { waitUntil: 'networkidle0' });
  const rmv = await rm.evaluate(() => ({ hidden: [...document.querySelectorAll('.reveal')].filter(e => getComputedStyle(e).opacity !== '1').length, smooth: getComputedStyle(document.documentElement).scrollBehavior }));
  rec('Accessibility', 'A-motion', 'prefers-reduced-motion: content shown without animation, no smooth scrolling', 'all reveal elements opaque; scroll-behavior auto', JSON.stringify(rmv), rmv.hidden === 0 && rmv.smooth === 'auto');
  await rm.close();

  await browser.close(); server.close();
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  const fail = results.filter(r => r.status === 'FAIL').length;
  console.log(`\n${results.length - fail}/${results.length} passed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
