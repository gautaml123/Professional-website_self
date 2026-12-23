// Unit tests for apps-script/Code.gs with stubbed Google services. Run: node tests/test-apps-script.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8');
function load(opts = {}) {
  const sent = [], logs = [], cache = {};
  const ctx = {
    MailApp: { sendEmail: m => { if (opts.mailThrows) throw new Error('Service invoked too many times'); sent.push(m); }, getRemainingDailyQuota: () => opts.quota ?? 100 },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ s, setMimeType() { return this; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: () => '2026-12-20 10:00:00 IST' },
    Session: { getScriptTimeZone: () => 'Asia/Kolkata' },
    console: { error: (...a) => logs.push(a.join(' ')), log: (...a) => logs.push(a.join(' ')) },
    JSON, String, Number, Date
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const post = p => JSON.parse(ctx.doPost({ parameter: p }).s);
  return { ctx, sent, logs, post };
}
const good = { name: 'Test Recruiter', email: 'r@example.com', subject: 'Enquiry from Test Recruiter', organisation: 'Acme', message: 'Hello there' };
let pass = 0, fail = 0;
function t(name, ok) { console.log((ok ? 'PASS ' : 'FAIL ') + name); ok ? pass++ : fail++; }
{ const s = load(); const r = s.post(good); const m = s.sent[0] || {};
  t('valid submission sends one email and returns {ok:true}', r.ok === true && s.sent.length === 1);
  t('subject is "New Website Enquiry – <subject>"', m.subject === 'New Website Enquiry – Enquiry from Test Recruiter');
  t('replyTo is the visitor email; to is the placeholder recipient', m.replyTo === 'r@example.com' && m.to === 'YOUR_EMAIL@gmail.com');
  t('body has name, email, subject, timestamp and full message', ['Test Recruiter', 'r@example.com', 'Enquiry from Test Recruiter', '2026-12-20 10:00:00 IST', 'Hello there'].every(x => m.body.includes(x))); }
for (const [f, v] of [['name', ''], ['email', 'not-an-email'], ['email', 'a@b'], ['subject', '  '], ['message', ''], ['name', 'x'.repeat(101)], ['message', 'x'.repeat(5001)], ['organisation', 'x'.repeat(151)]]) {
  const s = load(); const r = s.post({ ...good, [f]: v });
  t(`rejects ${f}=${JSON.stringify(v.length > 20 ? v.slice(0, 5) + '…(' + v.length + ')' : v)} without sending`, r.ok === false && r.error === 'invalid' && r.fields.includes(f) && !s.sent.length);
}
{ const s = load(); const r = s.post({ ...good, company_website: 'http://spam' }); t('honeypot: returns ok, sends nothing', r.ok === true && !s.sent.length); }
{ const s = load(); const r = s.post({ ...good, name: 'A\nB\u0007' }); t('control chars stripped, newlines flattened in name', r.ok && s.sent[0].body.includes('Name:         A B\n')); }
{ const s = load({ mailThrows: true }); const r = s.post(good);
  t('send failure returns generic {ok:false,error:"server"} with no internal detail', r.ok === false && r.error === 'server' && Object.keys(r).length === 2);
  t('failure log contains no personal data', s.logs.length === 1 && !/Recruiter|example\.com|Hello/.test(s.logs[0])); }
{ const s = load({ quota: 0 }); const r = s.post(good); t('daily quota exhausted returns busy', r.error === 'busy' && !s.sent.length); }
{ const s = load(); let last; for (let i = 0; i < 31; i++) last = s.post(good); t('hourly cap: 31st email is refused', s.sent.length === 30 && last.error === 'busy'); }
{ const s = load(); const r = JSON.parse(s.ctx.doPost(undefined).s); t('missing event object handled as invalid input', r.ok === false && r.error === 'invalid'); }
{ const s = load(); const r = JSON.parse(s.ctx.doPost({ parameter: {}, postData: { type: 'text/plain', contents: JSON.stringify(good) } }).s); t('JSON sent as text/plain is accepted', r.ok === true && s.sent.length === 1); }
{ const s = load(); const r = JSON.parse(s.ctx.doGet().s); t('doGet health check reports not configured while placeholder remains', r.ok && r.configured === false); }
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
