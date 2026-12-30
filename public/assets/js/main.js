/* Lokendra Gautam — site interactions (vanilla, no dependencies) */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- Config ----
     GOOGLE_APPS_SCRIPT_URL: the Web App /exec URL of apps-script/Code.gs
     (looks like https://script.google.com/macros/s/XXXX/exec). Until it is set,
     the form validates but reports that messaging is not configured. */
  var GOOGLE_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzoUy5I-ATCSYz6Ga15YQPPk9RvyDf8tlzZzREsJ93_rkZL_Y-jEdNFfW2TP8NPw7eVrA/exec';
  var LINKEDIN_URL = 'https://linkedin.com/in/lokendragautam';

  /* ---- Scraper-resistant email ----
     The address is never in the HTML. It is stored encoded (reversed, char codes shifted by 7)
     and only assembled after a visitor clicks "Show email address". To change it, generate a new
     array with: [...'new@address.com'].reverse().map(c => c.charCodeAt(0) + 7) */
  var EMAIL_CODES = [116, 118, 106, 53, 115, 112, 104, 116, 110, 71, 64, 56, 116, 123, 110, 104, 121, 107, 117, 108, 114, 118, 115];
  function getEmail() { return EMAIL_CODES.map(function (n) { return String.fromCharCode(n - 7); }).reverse().join(''); }
  function revealEmail(focus) {
    var slot = doc.getElementById('email-slot');
    if (!slot || slot.querySelector('.email-out')) return;
    var addr = getEmail();
    var wrap = doc.createElement('span'); wrap.className = 'email-out';
    var a = doc.createElement('a'); a.href = 'mailto:' + addr; a.textContent = addr;
    var copy = doc.createElement('button'); copy.type = 'button'; copy.className = 'copy-btn'; copy.textContent = 'Copy';
    copy.addEventListener('click', function () {
      var done = function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).then(done, function () { copy.textContent = 'Select & copy'; });
      else copy.textContent = 'Select & copy';
    });
    wrap.appendChild(a); wrap.appendChild(copy);
    slot.textContent = ''; slot.appendChild(wrap);
    if (focus) a.focus();
  }
  var revealBtn = doc.getElementById('email-reveal');
  if (revealBtn) revealBtn.addEventListener('click', function () { revealEmail(true); });

  /* ---- Header state on scroll ---- */
  var header = doc.querySelector('.site-header');
  function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---- Arrow buttons: back to top, previous and next section ---- */
  var jump = doc.querySelector('.jump');
  if (jump) {
    var sections = Array.prototype.slice.call(doc.querySelectorAll('main section[id]'));
    var nextBtn = jump.querySelector('[data-jump="next"]');
    /* The section under the header right now */
    var here = function () {
      var line = header.offsetHeight + 8, i = 0;
      sections.forEach(function (s, n) { if (s.getBoundingClientRect().top <= line) i = n; });
      return i;
    };
    var update = function () {
      var home = sections[0];
      /* Hidden on the home screen, so it never covers the slider or its buttons */
      jump.hidden = window.scrollY < home.offsetHeight * 0.6;
      nextBtn.disabled = window.innerHeight + window.scrollY >= root.scrollHeight - 4;
    };
    jump.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var i = here(), dir = b.getAttribute('data-jump'), target = 0;
      if (dir === 'next') target = Math.min(i + 1, sections.length - 1);
      if (dir === 'prev') {
        /* Part-way down a section, "previous" first returns to its start */
        var past = sections[i].getBoundingClientRect().top < header.offsetHeight - 40;
        target = past ? i : Math.max(i - 1, 0);
      }
      if (target === 0) window.scrollTo(0, 0); else sections[target].scrollIntoView();
    });
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---- Mobile navigation ---- */
  var toggle = doc.querySelector('.nav-toggle');
  function setNav(open) {
    root.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    doc.body.style.overflow = open ? 'hidden' : '';
  }
  toggle.addEventListener('click', function () { setNav(!root.classList.contains('nav-open')); });
  doc.querySelectorAll('.nav-menu a').forEach(function (a) { a.addEventListener('click', function () { setNav(false); }); });
  doc.addEventListener('keydown', function (e) {
    if (!root.classList.contains('nav-open')) return;
    if (e.key === 'Escape') { setNav(false); toggle.focus(); return; }
    if (e.key === 'Tab') { /* keep focus within the open menu */
      var f = [toggle].concat(Array.prototype.slice.call(doc.querySelectorAll('.nav-menu a')));
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('resize', function () { if (window.innerWidth > 1080 && root.classList.contains('nav-open')) setNav(false); });

  /* ---- Active section in nav ---- */
  var links = Array.prototype.slice.call(doc.querySelectorAll('.nav-links a'));
  var map = {};
  links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
  var aliases = { impact: 'home' };
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = aliases[en.target.id] || en.target.id;
        links.forEach(function (l) { l.classList.remove('is-active'); });
        if (map[id]) map[id].classList.add('is-active');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    doc.querySelectorAll('main section[id]').forEach(function (s) { spy.observe(s); });

    /* ---- Reveal on scroll ---- */
    if (!reduceMotion) {
      var rev = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); rev.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
      doc.querySelectorAll('.reveal').forEach(function (el) { rev.observe(el); });
    } else {
      doc.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-in'); });
    }
  } else {
    doc.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---- Tabs (WAI-ARIA pattern): Experience roles and Projects case studies ---- */
  function setupTabs(list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    function select(tab, focus, updateHash) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        doc.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
      if (tab.scrollIntoView && window.innerWidth < 1000) list.scrollTo({ left: tab.offsetLeft - list.offsetLeft, behavior: reduceMotion ? 'auto' : 'smooth' });
      if (updateHash && history.replaceState) history.replaceState(null, '', '#' + tab.getAttribute('aria-controls'));
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t, false, true); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, n = null;
        if (k === 'ArrowDown' || k === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
        else if (k === 'ArrowUp' || k === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (k === 'Home') n = tabs[0];
        else if (k === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true, true); }
      });
    });
    /* Deep links such as #case-3 or #role-2 open that panel */
    var target = location.hash && tabs.filter(function (t) { return '#' + t.getAttribute('aria-controls') === location.hash; })[0];
    if (target) { select(target, false, false); var sec = list.closest('section'); if (sec) sec.scrollIntoView(); }
  }
  doc.querySelectorAll('[role="tablist"]').forEach(setupTabs);

  /* ---- Contact form: validates, then sends through the Google Apps Script web app ---- */
  var form = doc.getElementById('contact-form');
  if (form) {
    var status = form.querySelector('.form-status');
    var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    function check(input) {
      var v = input.value.trim(), ok = true;
      if (input.required && !v) ok = false;
      if (ok && input.type === 'email' && !emailRe.test(v)) ok = false;
      input.closest('.field').classList.toggle('invalid', !ok);
      input.setAttribute('aria-invalid', String(!ok));
      return ok;
    }
    form.querySelectorAll('[required]').forEach(function (inp) {
      inp.addEventListener('blur', function () { if (inp.value) check(inp); });
      inp.addEventListener('input', function () { if (inp.closest('.field').classList.contains('invalid')) check(inp); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.elements.namedItem('company_website').value) return; /* honeypot */
      var fields = Array.prototype.slice.call(form.querySelectorAll('[required]'));
      var bad = fields.filter(function (f) { return !check(f); });
      if (bad.length) { bad[0].focus(); status.textContent = ''; return; }
      var el = function (n) { return form.elements.namedItem(n).value.trim(); };
      var btn = form.querySelector('button[type=submit]');
      status.classList.remove('is-error');
      var fallback = 'Please try again later, or reach me on <a href="' + LINKEDIN_URL + '" target="_blank" rel="noopener noreferrer">LinkedIn</a> or via "Show email address".';
      function fail(lead) { status.classList.add('is-error'); status.innerHTML = lead + ' ' + fallback; }
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(GOOGLE_APPS_SCRIPT_URL)) {
        fail('Sorry, online messaging is not available yet.');
        return;
      }
      /* Apps Script cannot answer CORS preflight, so send a "simple request":
         URL-encoded body, no custom headers. The browser follows Apps Script's 302 to
         script.googleusercontent.com, which returns readable JSON. Success is shown only
         when the backend replies { ok: true } — never on an opaque or unreadable response. */
      var org = el('organisation');
      var body = new URLSearchParams({
        name: el('name'), email: el('email'), organisation: org,
        subject: 'Enquiry from ' + el('name') + (org ? ' (' + org + ')' : ''),
        message: el('message'),
        company_website: form.elements.namedItem('company_website').value
      });
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 20000);
      btn.disabled = true;
      status.textContent = 'Sending…';
      fetch(GOOGLE_APPS_SCRIPT_URL, { method: 'POST', body: body, redirect: 'follow', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function (data) {
          if (data && data.ok === true) {
            form.reset();
            status.textContent = 'Thank you, your message has been sent. I will reply to the email address you provided.';
          } else if (data && data.error === 'invalid') {
            fail('Sorry, some details could not be accepted. Please check your entries.');
          } else {
            fail('Sorry, the message could not be sent.');
          }
        })
        .catch(function () { fail('Sorry, the message could not be sent.'); })
        .then(function () { if (timer) clearTimeout(timer); btn.disabled = false; });
    });
  }

  /* ---- Footer year ---- */
  var y = doc.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();
