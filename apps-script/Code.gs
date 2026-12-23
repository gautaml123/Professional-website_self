/**
 * Contact form backend for the Lokendra Gautam website.
 * Google Apps Script Web App. Deploy: Deploy > New deployment > Web app,
 *   Execute as: Me    Who has access: Anyone
 * Then paste the /exec URL into GOOGLE_APPS_SCRIPT_URL in assets/js/main.js.
 *
 * Browser compatibility: the site POSTs application/x-www-form-urlencoded with no custom
 * headers (a CORS "simple request", so no preflight; Apps Script cannot answer OPTIONS).
 * Apps Script replies with a 302 to script.googleusercontent.com, which serves this JSON
 * with Access-Control-Allow-Origin: *, so the page can read { ok: true } as real confirmation.
 *
 * Privacy: never logs names, addresses or message text, and never returns internal errors.
 */

/** Recipient of enquiries. Replace before deploying. */
var RECIPIENT = 'YOUR_EMAIL@gmail.com';

var LIMITS = { name: 100, email: 254, subject: 300, organisation: 150, message: 5000 };
var MIN_MESSAGE = 2;
/** Global safety valve against abuse: at most this many emails per hour. */
var MAX_PER_HOUR = 30;

function doPost(e) {
  try {
    var data = parseRequest_(e);

    // Honeypot: bots fill the hidden field. Pretend success, send nothing.
    if (data.company_website) return json_({ ok: true });

    var v = validate_(data);
    if (!v.ok) return json_({ ok: false, error: 'invalid', fields: v.fields });

    if (!underRateLimit_()) return json_({ ok: false, error: 'busy' });
    if (MailApp.getRemainingDailyQuota() < 1) return json_({ ok: false, error: 'busy' });

    var f = v.clean;
    var tz = Session.getScriptTimeZone() || 'Etc/UTC';
    var stamp = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss z");
    var body = [
      'New enquiry from your website contact form.',
      '',
      'Name:         ' + f.name,
      'Email:        ' + f.email,
      'Organisation: ' + (f.organisation || '-'),
      'Subject:      ' + f.subject,
      'Submitted:    ' + stamp,
      '',
      'Message:',
      f.message,
      '',
      '-- Reply to this email to answer ' + f.name + ' directly.'
    ].join('\n');

    MailApp.sendEmail({
      to: RECIPIENT,
      subject: 'New Website Enquiry – ' + f.subject,
      body: body,
      replyTo: f.email,
      name: 'Website contact form'
    });
    return json_({ ok: true });
  } catch (err) {
    // No visitor data in the log; only that a failure happened.
    console.error('contact form: send failed (' + (err && err.name ? err.name : 'Error') + ')');
    return json_({ ok: false, error: 'server' });
  }
}

/** Health check: opening the /exec URL in a browser shows this. */
function doGet() {
  return json_({ ok: true, service: 'contact-form', configured: RECIPIENT.indexOf('YOUR_EMAIL') === -1 });
}

function parseRequest_(e) {
  var out = {};
  if (e && e.parameter) {
    for (var k in e.parameter) out[k] = e.parameter[k];
  }
  // Also accept a JSON body sent as text/plain.
  if (e && e.postData && e.postData.type === 'text/plain' && e.postData.contents) {
    try {
      var j = JSON.parse(e.postData.contents);
      if (j && typeof j === 'object') for (var k2 in j) out[k2] = j[k2];
    } catch (ignore) { /* malformed JSON is treated as empty input */ }
  }
  return out;
}

function clean_(v, max) {
  if (v === undefined || v === null) return '';
  v = String(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  return v.length > max ? null : v; // null = too long
}

function oneLine_(v) { return v.replace(/\s*\n\s*/g, ' '); }

function validate_(d) {
  var fields = [];
  var name = clean_(d.name, LIMITS.name);
  var email = clean_(d.email, LIMITS.email);
  var subject = clean_(d.subject, LIMITS.subject);
  var organisation = clean_(d.organisation, LIMITS.organisation);
  var message = clean_(d.message, LIMITS.message);

  if (!name) fields.push('name');
  if (!email || !/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[A-Za-z]{2,}$/.test(email)) fields.push('email');
  if (!subject) fields.push('subject');
  if (organisation === null) fields.push('organisation');
  if (!message || message.length < MIN_MESSAGE) fields.push('message');

  if (fields.length) return { ok: false, fields: fields };
  return { ok: true, clean: { name: oneLine_(name), email: email, subject: oneLine_(subject), organisation: oneLine_(organisation || ''), message: message } };
}

function underRateLimit_() {
  var cache = CacheService.getScriptCache();
  var key = 'sent_' + Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyyMMddHH');
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
    var n = Number(cache.get(key) || 0);
    if (n >= MAX_PER_HOUR) return false;
    cache.put(key, String(n + 1), 3700);
    return true;
  } catch (e) {
    return true; // never block a genuine visitor because the lock timed out
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
