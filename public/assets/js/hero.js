/* Hero: animated network background and the introduction/project slider. No dependencies. */
(function () {
  'use strict';
  var doc = document;
  var hero = doc.getElementById('home');
  if (!hero) return;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var motionBtn = doc.getElementById('motion-toggle');
  var paused = reduce, onScreen = true;

  /* ---- Background: drifting stars and a server network with data moving along it ---- */
  var canvas = doc.getElementById('hero-canvas');
  var ctx = canvas && canvas.getContext('2d');
  var W = 0, H = 0, stars = [], nodes = [], links = [], packets = [], frame = 0, last = 0;

  function build() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = hero.clientWidth; H = hero.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var small = W < 700;
    stars = []; nodes = []; links = []; packets = [];
    for (var i = 0, n = small ? 45 : 110; i < n; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.1 + 0.3, v: Math.random() * 4 + 1, p: Math.random() * 6.28 });
    }
    for (var j = 0, m = small ? 18 : 38; j < m; j++) {
      nodes.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 7 });
    }
    var reach = small ? 130 : 210;
    nodes.forEach(function (a, ai) {
      nodes.forEach(function (b, bi) {
        if (bi > ai && Math.hypot(a.x - b.x, a.y - b.y) < reach) links.push({ a: a, b: b, reach: reach });
      });
    });
    for (var k = 0, q = small ? 4 : 10; k < q && links.length; k++) {
      packets.push({ link: links[Math.floor(Math.random() * links.length)], t: Math.random(), s: 0.12 + Math.random() * 0.18 });
    }
  }

  function draw(dt, time) {
    ctx.clearRect(0, 0, W, H);
    stars.forEach(function (s) {
      s.x -= s.v * dt; if (s.x < 0) s.x += W;
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time + s.p);
      ctx.fillStyle = '#e8eaee';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    });
    nodes.forEach(function (p) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
    });
    ctx.strokeStyle = '#5aa6a6'; ctx.lineWidth = 1;
    links.forEach(function (l) {
      var near = 1 - Math.hypot(l.a.x - l.b.x, l.a.y - l.b.y) / (l.reach * 1.3);
      if (near <= 0) return;
      ctx.globalAlpha = near * 0.35;
      ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y); ctx.lineTo(l.b.x, l.b.y); ctx.stroke();
    });
    ctx.fillStyle = '#5aa6a6'; ctx.globalAlpha = 0.6;
    nodes.forEach(function (p) { ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, 6.283); ctx.fill(); });
    ctx.fillStyle = '#c6b08a'; ctx.globalAlpha = 0.9;
    packets.forEach(function (k) {
      k.t += k.s * dt;
      if (k.t > 1) { k.t = 0; k.link = links[Math.floor(Math.random() * links.length)]; }
      var a = k.link.a, b = k.link.b;
      ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * k.t, a.y + (b.y - a.y) * k.t, 2, 0, 6.283); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    draw(dt, now / 1000);
    frame = requestAnimationFrame(tick);
  }

  /* ---- Project slides ---- */
  var box = doc.getElementById('hero-slides');
  var slides = box ? Array.prototype.slice.call(box.querySelectorAll('.slide')) : [];
  var dots = box ? Array.prototype.slice.call(box.querySelectorAll('.slide-dot')) : [];
  var current = 0, timer = 0, held = false;

  function show(i) {
    current = (i + slides.length) % slides.length;
    slides.forEach(function (s, n) { s.classList.toggle('is-active', n === current); });
    dots.forEach(function (d, n) {
      if (n === current) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
    });
  }

  /* The introduction stays longer than the project slides */
  function schedule(run) {
    clearTimeout(timer); timer = 0;
    if (slides.length && run && !held) {
      timer = setTimeout(function () { show(current + 1); schedule(true); }, current === 0 ? 15000 : 6000);
    }
  }

  /* One place decides what is moving, so the Pause button stops everything. */
  function sync() {
    var run = !paused && onScreen && !doc.hidden;
    cancelAnimationFrame(frame); frame = 0;
    if (ctx && run) { last = performance.now(); frame = requestAnimationFrame(tick); }
    schedule(run);
    if (motionBtn) {
      motionBtn.textContent = paused ? 'Play' : 'Pause';
      motionBtn.setAttribute('aria-label', paused ? 'Play motion' : 'Pause motion');
      hero.setAttribute('data-motion', run ? 'on' : 'off');
    }
  }

  if (motionBtn) motionBtn.addEventListener('click', function () { paused = !paused; sync(); });

  if (slides.length) {
    box.querySelector('.slide-prev').addEventListener('click', function () { show(current - 1); sync(); });
    box.querySelector('.slide-next').addEventListener('click', function () { show(current + 1); sync(); });
    dots.forEach(function (d, n) { d.addEventListener('click', function () { show(n); sync(); }); });
    /* Do not move the slide while someone is reading or using it */
    function hover(e, over) {
      if (e.pointerType !== 'mouse') return;
      var next = over && !!e.target.closest('.slide-card, .slide-controls');
      if (next !== held) { held = next; sync(); }
    }
    box.addEventListener('pointerover', function (e) { hover(e, true); });
    box.addEventListener('pointerleave', function (e) { hover(e, false); });
    box.addEventListener('focusin', function () { held = true; sync(); });
    box.addEventListener('focusout', function (e) { if (!box.contains(e.relatedTarget)) { held = false; sync(); } });
    var startX = null;
    box.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX; startX = null;
      if (Math.abs(dx) > 40) { show(current + (dx < 0 ? 1 : -1)); sync(); }
    }, { passive: true });
    /* A slide opens its case study */
    box.querySelectorAll('a[data-case]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var tab = doc.getElementById('tab-' + a.getAttribute('data-case'));
        if (!tab) return;
        e.preventDefault();
        tab.click();
        doc.getElementById('projects').scrollIntoView();
        tab.focus({ preventScroll: true });
      });
    });
    show(0);
  }

  if (ctx) {
    build(); draw(0, 0);
    var width = window.innerWidth;
    window.addEventListener('resize', function () {
      /* Phones resize the height while scrolling; rebuild only when the width changes */
      if (window.innerWidth === width) return;
      width = window.innerWidth; build(); draw(0, 0);
    });
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { onScreen = e[e.length - 1].isIntersecting; sync(); }).observe(hero);
  }
  doc.addEventListener('visibilitychange', sync);
  sync();
})();
