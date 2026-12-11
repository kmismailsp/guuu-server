/* Portfolio runtime: builds the page from SITE_CONFIG, runs animations, exposes window.Site for the control panel. */
(function () {
  'use strict';

  var DEFAULTS = clone(window.SITE_CONFIG || {});   // what config.js says; the live (published) settings are layered on top
  var BASE = window.SITE_CONFIG || {};
  function setBase(obj) { Object.keys(BASE).forEach(function (k) { delete BASE[k]; }); var m = merge(clone(DEFAULTS), obj || {}); Object.keys(m).forEach(function (k) { BASE[k] = m[k]; }); }
  var cfg = clone(BASE);
  var root = document.documentElement;
  var main = document.getElementById('site');
  var glowEl = document.querySelector('.cursor-glow');
  var sheenEl = document.createElement('div'); sheenEl.className = 'cursor-sheen'; sheenEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(sheenEl);
  var bgEl = document.createElement('div'); bgEl.className = 'bgfx'; bgEl.setAttribute('aria-hidden', 'true');
  ['f1', 'f2', 'f3', 'f4'].forEach(function (c) { var i = document.createElement('i'); i.className = c; bgEl.appendChild(i); });
  (function () { var gr = document.createElement('div'); gr.className = 'grain'; bgEl.appendChild(gr); })();
  document.body.insertBefore(bgEl, document.body.firstChild);
  var dotEl = document.createElement('div'); dotEl.className = 'cursor-dot'; dotEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(dotEl);
  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var canHover = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)').matches : true;

  var els = {};        // built section elements by id
  var sigs = {};       // structural signature per section
  var built = false;
  var held = false;      // true while the entrance screen is up: entrances wait for it
  var paintSfx = null;
  var listeners = [];
  var storageNote = 'memory';

  var SECTION_LABELS = { hero: 'Intro', about: 'About', thumbs: 'Thumbnails', logos: 'Logos', contact: 'Contact' };
  var FONTS = [
    { n: 'Plus Jakarta Sans', r: '400..800' }, { n: 'Mulish', r: '400..800' }, { n: 'Outfit', r: '400..800' },
    { n: 'Sora', r: '400..800' }, { n: 'Manrope', r: '400..800' }, { n: 'DM Sans', r: '400..800' },
    { n: 'Urbanist', r: '400..800' }, { n: 'Lexend', r: '400..800' }, { n: 'Syne', r: '400..800' },
    { n: 'Space Grotesk', r: '400..700' }, { n: 'Inter', r: '400..800' }
  ];

  /* ------------------------------------------------------------------ helpers */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function merge(a, b) {
    Object.keys(b).forEach(function (k) {
      if (isObj(b[k]) && isObj(a[k])) merge(a[k], b[k]); else a[k] = b[k];
    });
    return a;
  }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function svg(path, vb) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', vb || '0 0 24 24'); s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2.2');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path'); p.setAttribute('d', path); s.appendChild(p);
    return s;
  }
  var ICON_ARROW = 'M7 17L17 7M8 7h9v9';
  function hexRgb(hex, fb) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return fb;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(', ');
  }
  function safeUrl(u) {
    u = String(u || '').trim();
    return /^(https?:|mailto:|tel:)/i.test(u) ? u : '#';
  }
  function getPath(obj, path) {
    return String(path).split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function setPath(obj, path, val) {
    var ks = String(path).split('.'), o = obj;
    for (var i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = {}; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = val;
  }
  // Animations always run unless the owner turns them off or opts in to following the device's "reduce motion" setting.
  function motionOff() { return !cfg.anim.enabled || (!!cfg.anim.respectReducedMotion && reduceMQ.matches); }

  /* ------------------------------------------------------------------ storage (IndexedDB, then localStorage, then memory) */
  var store = (function () {
    var DB = 'folio-portfolio', KEY = 'config';
    function open() {
      return new Promise(function (res) {
        try {
          var r = indexedDB.open(DB, 1);
          r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
          r.onsuccess = function () { res(r.result); };
          r.onerror = function () { res(null); };
        } catch (e) { res(null); }
      });
    }
    function get() {
      return open().then(function (db) {
        if (!db) return lsGet();
        return new Promise(function (res) {
          try {
            var q = db.transaction('kv').objectStore('kv').get(KEY);
            q.onsuccess = function () { storageNote = 'indexeddb'; res(q.result || null); };
            q.onerror = function () { res(lsGet()); };
          } catch (e) { res(lsGet()); }
        });
      });
    }
    function set(val) {
      return open().then(function (db) {
        if (!db) return lsSet(val);
        return new Promise(function (res) {
          try {
            var tx = db.transaction('kv', 'readwrite');
            tx.objectStore('kv').put(val, KEY);
            tx.oncomplete = function () { storageNote = 'indexeddb'; res(true); };
            tx.onerror = function () { res(lsSet(val)); };
          } catch (e) { res(lsSet(val)); }
        });
      });
    }
    function clear() {
      return open().then(function (db) {
        try { localStorage.removeItem(DB); } catch (e) {}
        if (!db) return true;
        return new Promise(function (res) {
          try {
            var tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(KEY);
            tx.oncomplete = function () { res(true); }; tx.onerror = function () { res(false); };
          } catch (e) { res(false); }
        });
      });
    }
    function lsGet() { try { var s = localStorage.getItem(DB); storageNote = 'localstorage'; return s ? JSON.parse(s) : null; } catch (e) { return null; } }
    function lsSet(v) { try { localStorage.setItem(DB, JSON.stringify(v)); storageNote = 'localstorage'; return true; } catch (e) { storageNote = 'memory'; return false; } }
    return { get: get, set: set, clear: clear };
  })();

  var saveTimer = null, hasLocal = false;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      store.set({ base: BASE.configVersion, cfg: cfg, at: Date.now() }).then(function (ok) {
        hasLocal = !!ok; emit('saved');
      });
    }, 500);
  }

  /* ------------------------------------------------------------------ fonts */
  var loadedFonts = { 'Plus Jakarta Sans': 1, 'Mulish': 1 };
  function ensureFont(name) {
    if (!name || loadedFonts[name]) return;
    var f = FONTS.filter(function (x) { return x.n === name; })[0];
    if (!f) return;
    loadedFonts[name] = 1;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=' + name.replace(/ /g, '+') + ':wght@' + f.r + '&display=swap';
    document.head.appendChild(l);
  }

  /* ------------------------------------------------------------------ CSS variables from config */
  function applyVars() {
    var t = cfg.theme, e = cfg.effects, a = cfg.anim, h = cfg.hero, l = cfg.layout;
    var s = root.style;
    function v(k, val) { s.setProperty(k, val); }
    v('--bg', t.bg); v('--surface', t.surface); v('--text', t.text); v('--muted', t.muted);
    v('--accent', t.accent); v('--glow', t.glow);
    v('--accent-rgb', hexRgb(t.accent, '228, 32, 47')); v('--glow-rgb', hexRgb(t.glow, '255, 75, 58'));
    ensureFont(t.headingFont); ensureFont(t.bodyFont);
    v('--font-head', '"' + t.headingFont + '", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif');
    v('--font-body', '"' + t.bodyFont + '", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif');
    v('--hw', num(t.headingWeight, 700)); v('--radius', num(t.radius, 36) + 'px');
    v('--maxw', num(l.maxWidth, 1280) + 'px'); v('--space-cfg', num(l.spacing, 120) + 'px');

    v('--cg-size', num(e.cursorSize, 520) + 'px'); v('--cg-int', (num(e.cursorIntensity, 34) / 100).toFixed(3));
    v('--gi', e.cardGlow ? (num(e.cardGlowIntensity, 55) / 100).toFixed(3) : '0');
    glowEl.style.display = sheenEl.style.display = e.cursorGlow && canHover ? '' : 'none';
    var ci = num(e.cursorIntensity, 34) / 100;
    v('--cg-b', (1 + ci * 0.62).toFixed(3)); v('--cg-s', (1 + ci * 0.4).toFixed(3));
    var bf = cfg.bgfx || {};
    v('--bgbase', bf.enabled === false ? t.bg : (bf.base || t.bg));
    v('--c1-rgb', hexRgb(bf.c1, '126, 23, 54')); v('--c2-rgb', hexRgb(bf.c2, '79, 32, 7')); v('--c3-rgb', hexRgb(bf.c3, '124, 40, 49'));
    v('--bgspeed', clamp(num(bf.speed, 1), .2, 4)); v('--grain', (num(bf.grain, 7) / 100).toFixed(3)); v('--bgdim', (num(bf.dim, 8) / 100).toFixed(3));
    bgEl.hidden = bf.enabled === false;
    v('--dot-size', clamp(num(e.dotSize, 10), 4, 40) + 'px'); v('--dot-color', e.dotColor || '#FFF2EE');
    root.classList.toggle('has-dot', !!e.cursorDot && canHover);
    dotEl.style.display = e.cursorDot && canHover ? '' : 'none';

    var speed = clamp(num(a.speed, 1), .3, 3);
    v('--dur', Math.round(1400 / speed) + 'ms'); v('--dist', num(a.distance, 48) + 'px'); v('--stagger', num(a.stagger, 90) + 'ms');
    v('--drift', num(a.heroDrift, 70)); v('--fade', (num(a.heroFade, 55) / 100).toFixed(3));
    root.classList.toggle('no-motion', motionOff());

    v('--hero-h', clamp(num(h.height, 100), 50, 100)); v('--bgx', num(h.bgX, 50) + '%'); v('--bgy', num(h.bgY, 50) + '%');
    v('--tint', (num(h.tint, 80) / 100).toFixed(3)); v('--hg', (num(h.glow, 50) / 100).toFixed(3));
    v('--csz', (num(h.charSize, 114) / 100).toFixed(3)); v('--cx', num(h.charX, 4)); v('--cy', num(h.charY, 11)); v('--cfade', clamp(num(h.charFade, 30), 0, 70));
    v('--cfilter', 'brightness(' + num(h.charBrightness, 100) + '%) contrast(' + num(h.charContrast, 100) + '%) saturate(' + num(h.charSaturation, 100) + '%) hue-rotate(' + num(h.charHue, 0) + 'deg) drop-shadow(0 28px 36px rgba(20, 0, 4, .55)) drop-shadow(0 0 ' + Math.round(num(h.charGlow, 45) * .9) + 'px rgba(' + hexRgb(t.glow, '255, 75, 58') + ', ' + (num(h.charGlow, 45) / 140).toFixed(2) + '))');

    var th = cfg.thumbs, lg = cfg.logos;
    v('--thumb-px', num(th.cardWidth, 400)); v('--thumb-vw', num(th.cardWidthMobile, 46)); v('--thumb-gap', num(th.gap, 20));
    v('--logo-px', num(lg.cardWidth, 230)); v('--logo-vw', num(lg.cardWidthMobile, 34)); v('--logo-gap', num(lg.gap, 20));
    document.title = cfg.meta.title || 'Portfolio';
    syncSound();
  }

  /* ------------------------------------------------------------------ reveal + card glow observers */
  var rvIO = null, cardIO = null, mqIO = null, visibleCards = new Set();
  function setupObservers() {
    if (!('IntersectionObserver' in window)) return;
    rvIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && !held) { en.target.classList.add('in'); rvIO.unobserve(en.target); revealSound(en.target); }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -4% 0px' });
    mqIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle('paused', !en.isIntersecting); });
    }, { rootMargin: '80px' });
    cardIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) visibleCards.add(en.target); else visibleCards.delete(en.target); });
    }, { rootMargin: '120px' });
  }
  // each entrance gets its sound at the moment its own animation (including its stagger delay) starts
  function revealSound(n) {
    if (!window.SFX || motionOff() || n.closest('.instant')) return;
    var kind = n.getAttribute('data-rv');
    if (kind) {
      var d = num(String(n.style.getPropertyValue('--base')).replace('ms', ''), 0) + num(n.style.getPropertyValue('--o'), 0) * num(cfg.anim.stagger, 130);
      var o = num(n.style.getPropertyValue('--o'), 0);
      setTimeout(function () { SFX.reveal(kind, o); }, d);
    } else if (n.classList.contains('words')) {
      var c = n.querySelectorAll('.wi').length;
      SFX.hush(c * 120 + 1700);
      for (var i = 0; i < c; i++) (function (i) { setTimeout(function () { SFX.word(i); }, i * 120 + 120); })(i);
    }
  }
  function rv(node, type, order, extra) {
    node.classList.add('rv'); node.setAttribute('data-rv', type);
    node.style.setProperty('--o', order || 0);
    if (extra && extra.base) node.style.setProperty('--base', extra.base + 'ms');
    return node;
  }
  function watchReveals(scope, instant) {
    var nodes = scope.querySelectorAll('.rv, .words');
    Array.prototype.forEach.call(nodes, function (n) {
      // once the move has finished, release the GPU layer so text is rendered crisp
      n.addEventListener('transitionend', function (e) { if (e.target === n && e.propertyName === 'transform') n.classList.add('done'); });
      if (instant || !rvIO) { n.classList.add('in', 'done'); } else { rvIO.observe(n); }
    });
  }
  function registerCards(scope) {
    if (!cardIO) return;
    Array.prototype.forEach.call(scope.querySelectorAll('.gcard'), function (c) { cardIO.observe(c); });
  }

  /* ------------------------------------------------------------------ section builders */
  function buildHero() {
    var h = cfg.hero;
    var sec = el('section', 'hero'); sec.id = 'hero'; sec.setAttribute('aria-label', 'Introduction');
    var frame = el('div', 'hero__frame'); sec.appendChild(frame);

    var bgw = el('div', 'hero__bgwrap'); var bg = el('img', 'hero__bgimg'); bg.alt = ''; bg.src = h.bg; bg.setAttribute('fetchpriority', 'high'); bgw.appendChild(bg);
    frame.appendChild(bgw);
    frame.appendChild(el('div', 'hero__tint'));
    frame.appendChild(el('div', 'hero__wash'));
    frame.appendChild(el('div', 'hero__shade'));
    frame.appendChild(el('div', 'hero__glow'));

    var cp = el('div', 'hero__charpos');
    var cl = el('div', 'hero__layer'); cl.style.setProperty('--k', 1);
    var fl = el('div', 'hero__float');
    var cw = rv(el('div'), 'char', 0, { base: 250 });
    var img = el('img', 'hero__char'); img.alt = 'Portrait of the designer as a Minecraft character'; img.src = h.char; img.decoding = 'async';
    img.addEventListener('load', function () { if (img.naturalWidth) cp.style.setProperty('--ar', (img.naturalWidth / img.naturalHeight).toFixed(4)); });
    cw.appendChild(img); fl.appendChild(cw); cl.appendChild(fl); cp.appendChild(cl); frame.appendChild(cp);
    frame.appendChild(el('div', 'hero__foot'));

    var inner = el('div', 'hero__inner');
    var left = el('div', 'hero__layer'); left.style.setProperty('--k', .5);
    var title = rv(el('h1', 'hero__title', h.title), 'down', 1, { base: 450 });
    left.appendChild(title);
    var right = el('div', 'hero__layer hero__side'); right.style.setProperty('--k', .8);
    right.appendChild(rv(el('p', 'hero__top', h.textTop), 'down', 2, { base: 450 }));
    right.appendChild(rv(el('p', 'hero__bottom', h.textBottom), 'fade', 3, { base: 450 }));
    inner.appendChild(left); inner.appendChild(right); frame.appendChild(inner);
    return sec;
  }

  function buildAbout() {
    var a = cfg.about;
    var sec = el('section', 'sec'); sec.id = 'about';
    var wrap = el('div', 'wrap about');
    wrap.appendChild(rv(el('h2', 'about__title', a.title), 'left', 0));
    wrap.appendChild(rv(el('p', 'about__body', a.body), 'right', 1));
    sec.appendChild(wrap);
    return sec;
  }

  function cardsFor(kind, conf) {
    var lb = !!conf.lightbox;
    return (conf.items || []).map(function (it, i) {
      var c = el(lb ? 'button' : 'div', 'card gcard');
      if (lb) { c.type = 'button'; c.setAttribute('aria-label', 'Open ' + (it.alt || (kind + ' ' + (i + 1)))); }
      c.setAttribute('data-i', i);
      var im = el('img'); im.src = it.src; im.alt = it.alt || ''; im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false;
      c.appendChild(im);
      if (lb) { var b = el('span', 'card__badge'); b.appendChild(svg(ICON_ARROW)); c.appendChild(b); }
      return c;
    });
  }

  function buildRow(id, kind) {
    var conf = cfg[id];
    var sec = el('section', 'sec ' + id); sec.id = id;
    var head = el('div', 'wrap rowhead');
    head.appendChild(rv(el('h2', 'pill', conf.label), 'up', 0));
    sec.appendChild(head);
    var band = rv(el('div', 'marquee'), 'up', 1);
    band.appendChild(el('div', 'marquee__track'));
    sec.appendChild(band);
    band.addEventListener('click', function (ev) {
      var c = ev.target.closest && ev.target.closest('button.card');
      if (c) openLightbox(id, num(c.getAttribute('data-i'), 0), c);
    });
    sec._kind = kind;
    return sec;
  }

  /* ------------------------------------------------------------------ rows: auto-scroll driven by one frame loop, so they can also be dragged by hand without ever stopping or jumping */
  var marquees = {}, mqLast = 0;
  function setupMarquee(id, band, track, w, conf) {
    var m = marquees[id] || (marquees[id] = { x: 0, v: 0, drag: false, hover: false, moved: 0 });
    m.band = band; m.track = track; m.w = w; m.base = (conf.direction === 'right' ? 1 : -1) * clamp(num(conf.speed, 36), 4, 400); m.pause = !!conf.pauseOnHover;
    if (!m.v) m.v = m.base;
    m.x = ((m.x % w) + w) % w - w; // keep inside one loop width
    track.style.transform = 'translate3d(' + m.x.toFixed(2) + 'px,0,0)';
    if (band._mqBound) return; band._mqBound = true;
    var sx = 0, lx = 0, lt = 0, vel = 0, down = false, id0 = -1, started = false;
    band.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || motionOff()) return;
      down = true; started = false; id0 = e.pointerId; sx = lx = e.clientX; lt = performance.now(); vel = 0; m.moved = 0;
    });
    band.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse') m.hover = true;
      if (!down || e.pointerId !== id0) return;
      var dx = e.clientX - lx, now = performance.now(), dt = Math.max(1, now - lt);
      if (!started) {
        if (Math.abs(e.clientX - sx) < 6) return;
        started = true; m.drag = true; band.classList.add('dragging');
        try { band.setPointerCapture(e.pointerId); } catch (er) {}
      }
      m.moved = Math.max(m.moved, Math.abs(e.clientX - sx));
      m.x += dx; vel = vel * .6 + (dx / dt * 1000) * .4; lx = e.clientX; lt = now;
    });
    function end(e) {
      if (!down || (e && e.pointerId !== id0)) return;
      down = false;
      if (started) { m.drag = false; band.classList.remove('dragging'); m.v = clamp(vel, -2600, 2600); try { band.releasePointerCapture(id0); } catch (er) {} }
    }
    band.addEventListener('pointerup', end); band.addEventListener('pointercancel', end);
    band.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') m.hover = false; });
    // a drag must never open the picture underneath it
    band.addEventListener('click', function (e) { if (m.moved > 6) { e.stopPropagation(); e.preventDefault(); m.moved = 0; } }, true);
  }
  function stepMarquees(now) {
    var dt = Math.min(.05, Math.max(0, (now - (mqLast || now)) / 1000)); mqLast = now;
    if (!dt || motionOff() || root.classList.contains('magic-open')) return;
    for (var id in marquees) {
      var m = marquees[id]; if (!m.w || !m.track.isConnected) continue;
      if (!m.drag) {
        var target = m.pause && m.hover ? 0 : m.base;
        m.v += (target - m.v) * Math.min(1, dt * (m.hover && m.pause ? 4 : 1.8)); // a flick eases back to the normal speed
        m.x += m.v * dt;
      }
      if (m.x <= -m.w) m.x += m.w; else if (m.x > 0) m.x -= m.w;
      if (m.band.classList.contains('paused') && !m.drag) continue; // off screen: keep position, skip the paint
      m.track.style.transform = 'translate3d(' + m.x.toFixed(2) + 'px,0,0)';
    }
  }

  function layoutMarquee(id) {
    var sec = els[id]; if (!sec) return;
    var conf = cfg[id], band = sec.querySelector('.marquee'), track = band.querySelector('.marquee__track');
    band.setAttribute('data-dir', conf.direction === 'right' ? 'right' : 'left');
    band.setAttribute('data-pause', conf.pauseOnHover ? '1' : '0');
    track.innerHTML = '';
    if (!conf.items || !conf.items.length || band.clientWidth === 0) return;
    var kind = id === 'thumbs' ? 'Thumbnail' : 'Logo';
    var g1 = el('div', 'marquee__group'); track.appendChild(g1);
    cardsFor(kind, conf).forEach(function (c) { g1.appendChild(c); });
    var guard = 0;
    while (g1.getBoundingClientRect().width < band.clientWidth * 1.05 && guard++ < 10) {
      cardsFor(kind, conf).forEach(function (c) { g1.appendChild(c); });
    }
    var w = g1.getBoundingClientRect().width;
    var g2 = g1.cloneNode(true); g2.setAttribute('aria-hidden', 'true');
    Array.prototype.forEach.call(g2.querySelectorAll('button'), function (b) { b.tabIndex = -1; });
    track.appendChild(g2);
    setupMarquee(id, band, track, w, conf);
    registerCards(sec);
    if (mqIO) mqIO.observe(band);
  }

  function buildContact() {
    var c = cfg.contact;
    var sec = el('section', 'sec'); sec.id = 'contact';
    var wrap = el('div', 'wrap');
    var box = rv(el('div', 'contact'), 'up', 0);
    var t = el('h2', 'contact__text words');
    String(c.text || '').split(/\s+/).filter(Boolean).forEach(function (word, i, all) {
      var w = el('span', 'w'), wi = el('span', 'wi', word); wi.style.setProperty('--i', i);
      w.appendChild(wi); t.appendChild(w); if (i < all.length - 1) t.appendChild(document.createTextNode(' '));
    });
    t.setAttribute('aria-label', c.text);
    box.appendChild(t);
    var links = el('div', 'contact__links');
    (c.links || []).filter(function (l) { return l.visible !== false; }).forEach(function (l, i) {
      var type = l.type || 'link', a;
      if (type === 'link') { a = el('a', 'link gcard'); a.href = safeUrl(l.url); a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      else {
        a = el('button', 'link gcard'); a.type = 'button'; a.setAttribute('aria-haspopup', 'dialog');
        a.addEventListener('click', function () { openPop(l, a); });
      }
      a.appendChild(el('span', null, l.label));
      var arr = el('span', 'arr'); arr.appendChild(svg(ICON_ARROW)); a.appendChild(arr);
      rv(a, 'up', 4 + i); links.appendChild(a);
    });
    var foot = el('div', 'contact__foot'); foot.appendChild(links);
    var mg = c.magic;
    if (mg && mg.enabled !== false) {
      var mb = el('button', 'magic-btn gcard'); mb.type = 'button'; mb.setAttribute('aria-haspopup', 'dialog');
      mb.appendChild(el('span', null, mg.button || 'Click to see a magic trick'));
      var ma = el('span', 'arr'); ma.appendChild(svg(ICON_ARROW)); mb.appendChild(ma);
      mb.addEventListener('click', function () { openMagic(mb); });
      rv(mb, 'up', 4 + (c.links || []).length); foot.appendChild(mb);
    }
    box.appendChild(foot);
    wrap.appendChild(box); sec.appendChild(wrap);
    return sec;
  }

  var BUILDERS = {
    hero: buildHero, about: buildAbout, contact: buildContact,
    thumbs: function () { return buildRow('thumbs', 'Thumbnail'); },
    logos: function () { return buildRow('logos', 'Logo'); }
  };

  /* what forces a rebuild of a section (everything else is CSS variables) */
  function fp(s) { s = String(s || ''); return s.length + ':' + s.slice(0, 30) + s.slice(-30); }
  function signature(id) {
    var c = cfg[id];
    switch (id) {
      case 'hero': return JSON.stringify([fp(c.bg), fp(c.char), c.title, c.textTop, c.textBottom]);
      case 'about': return JSON.stringify([c.title, c.body]);
      case 'thumbs': case 'logos': return JSON.stringify([c.label, (c.items || []).map(function (i) { return fp(i.src) + '|' + i.alt; }), c.lightbox]);
      case 'contact': return JSON.stringify([c.text, (c.links || []).map(function (l) { return [l.label, l.type, l.url, l.value, l.title, l.note, fp(l.image), l.visible]; })]);
    }
    return '';
  }

  /* ------------------------------------------------------------------ apply config to the page */
  function apply(changed) {
    applyVars();
    var order = cfg.sections.map(function (s) { return s.id; }).filter(function (id) { return BUILDERS[id]; });
    order.forEach(function (id) {
      var sig = signature(id);
      if (!els[id] || sigs[id] !== sig) {
        var fresh = BUILDERS[id]();
        var instant = built; // after first paint, rebuilds skip the entrance animation
        if (instant) fresh.classList.add('instant');
        if (els[id] && els[id].parentNode) els[id].parentNode.replaceChild(fresh, els[id]);
        els[id] = fresh; sigs[id] = sig;
        main.appendChild(fresh);
        watchReveals(fresh, instant);
        registerCards(fresh);
        if (instant) setTimeout(function () { fresh.classList.remove('instant'); }, 60);
      }
    });
    // order + visibility
    cfg.sections.forEach(function (s) {
      var node = els[s.id]; if (!node) return;
      node.hidden = s.visible === false;
      main.appendChild(node);
    });
    ['thumbs', 'logos'].forEach(layoutMarquee);
    var wasBuilt = built; built = true;
    if (wasBuilt) emit('changed', changed);
  }

  var relayoutT = null;
  window.addEventListener('resize', function () {
    clearTimeout(relayoutT);
    relayoutT = setTimeout(function () { ['thumbs', 'logos'].forEach(layoutMarquee); }, 180);
  });

  /* ------------------------------------------------------------------ lightbox */
  var lb = null, lbState = { id: null, i: 0, opener: null }, touchX = null;
  function ensureLightbox() {
    if (lb) return;
    lb = el('div', 'lb'); lb.hidden = true; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Image viewer');
    var fig = el('figure', 'lb__fig'), im = el('img', 'lb__img'); im.alt = ''; fig.appendChild(im);
    function btn(cls, label, path) { var b = el('button', 'lb__btn ' + cls); b.type = 'button'; b.setAttribute('aria-label', label); b.appendChild(svg(path)); return b; }
    var x = btn('lb__x', 'Close', 'M6 6l12 12M18 6L6 18'), pv = btn('lb__prev', 'Previous image', 'M15 5l-7 7 7 7'), nx = btn('lb__next', 'Next image', 'M9 5l7 7-7 7');
    var count = el('div', 'lb__count');
    lb.appendChild(fig); lb.appendChild(x); lb.appendChild(pv); lb.appendChild(nx); lb.appendChild(count);
    document.body.appendChild(lb);
    x.addEventListener('click', closeLightbox);
    pv.addEventListener('click', function () { stepLightbox(-1); });
    nx.addEventListener('click', function () { stepLightbox(1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target === fig) closeLightbox(); });
    lb.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (touchX == null) return; var dx = e.changedTouches[0].clientX - touchX; touchX = null;
      if (Math.abs(dx) > 50) stepLightbox(dx < 0 ? 1 : -1);
    });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
      else if (e.key === 'ArrowRight') stepLightbox(1);
    });
  }
  function showLb() {
    var items = cfg[lbState.id].items, it = items[lbState.i];
    var im = lb.querySelector('.lb__img'); im.src = it.src; im.alt = it.alt || '';
    lb.querySelector('.lb__count').textContent = (lbState.i + 1) + ' / ' + items.length;
    var multi = items.length > 1;
    lb.querySelector('.lb__prev').hidden = !multi; lb.querySelector('.lb__next').hidden = !multi;
  }
  function openLightbox(id, i, opener) {
    ensureLightbox(); lbState = { id: id, i: i, opener: opener };
    showLb(); lb.hidden = false; requestAnimationFrame(function () { lb.classList.add('on'); }); if (window.SFX) SFX.open();
    lb.querySelector('.lb__x').focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
  }
  function stepLightbox(d) {
    var n = cfg[lbState.id].items.length; lbState.i = (lbState.i + d + n) % n; showLb(); if (window.SFX) SFX.tick();
  }
  function closeLightbox() {
    if (lb.hidden) return; lb.classList.remove('on'); document.body.style.overflow = ''; if (window.SFX) SFX.close();
    setTimeout(function () { lb.hidden = true; }, 320);
    if (lbState.opener && document.contains(lbState.opener)) lbState.opener.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ contact pop-ups (QR code / text box) */
  var pop = null, popOpener = null, popT = null;
  function ensurePop() {
    if (pop) return;
    pop = el('div', 'pop'); pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true');
    var card = el('div', 'pop__card');
    var x = el('button', 'pop__x'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.appendChild(svg('M6 6l12 12M18 6L6 18'));
    x.addEventListener('click', closePop);
    card.appendChild(x); card.appendChild(el('h3', 'pop__title')); card.appendChild(el('div', 'pop__body'));
    pop.appendChild(card); document.body.appendChild(pop);
    pop.addEventListener('click', function (e) { if (e.target === pop) closePop(); });
    document.addEventListener('keydown', function (e) { if (!pop.hidden && e.key === 'Escape') closePop(); });
  }
  function copyText(txt, done) {
    function fallback() {
      var t = document.createElement('textarea'); t.value = txt; t.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(true); } catch (e) { done(false); } t.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { done(true); }, fallback); else fallback();
  }
  function openPop(l, opener) {
    ensurePop(); clearTimeout(popT); popOpener = opener;
    var title = pop.querySelector('.pop__title'), body = pop.querySelector('.pop__body');
    body.innerHTML = '';
    if (l.type === 'qr') {
      title.textContent = l.title || 'Scan this in the WhatsApp scanner';
      var im = el('img', 'pop__qr'); im.alt = 'QR code to message me on ' + l.label; im.draggable = false;
      im.onerror = function () { var n = el('p', 'pop__note', 'The QR image has not been added yet.'); if (im.parentNode) im.parentNode.replaceChild(n, im); };
      im.src = l.image || 'assets/img/whatsapp-qr.webp'; body.appendChild(im);
      if (l.note) body.appendChild(el('p', 'pop__note', l.note));
      if (l.phone) {
        body.appendChild(el('p', 'pop__or', 'Trouble scanning? Use my number'));
        body.appendChild(el('div', 'pop__mail', l.phone));
        var r2 = el('div', 'pop__row');
        var c2 = el('button', 'pop__btn pop__btn--main', 'Copy number'); c2.type = 'button';
        c2.addEventListener('click', function () { copyText(l.phone, function (ok) { c2.textContent = ok ? 'Copied' : 'Select and copy'; if (ok && window.SFX) SFX.copied(); setTimeout(function () { c2.textContent = 'Copy number'; }, 1800); }); });
        var w2 = el('a', 'pop__btn', 'Open WhatsApp'); w2.href = 'https://wa.me/' + String(l.waNumber || l.phone).replace(/\D/g, ''); w2.target = '_blank'; w2.rel = 'noopener noreferrer';
        r2.appendChild(c2); r2.appendChild(w2); body.appendChild(r2);
      }
    } else {
      title.textContent = l.title || 'My email';
      body.appendChild(el('div', 'pop__mail', l.value || ''));
      var row = el('div', 'pop__row');
      var cp = el('button', 'pop__btn pop__btn--main', 'Copy'); cp.type = 'button';
      cp.addEventListener('click', function () { copyText(l.value || '', function (ok) { cp.textContent = ok ? 'Copied' : 'Select and copy'; if (ok && window.SFX) SFX.copied(); setTimeout(function () { cp.textContent = 'Copy'; }, 1800); }); });
      var wr = el('a', 'pop__btn', 'Write an email'); wr.href = 'mailto:' + String(l.value || '').trim();
      row.appendChild(cp); row.appendChild(wr); body.appendChild(row);
    }
    pop.hidden = false; document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () { requestAnimationFrame(function () { pop.classList.add('on'); }); });
    if (window.SFX) SFX.open();
    pop.querySelector('.pop__x').focus({ preventScroll: true });
  }
  function closePop() {
    if (!pop || pop.hidden) return;
    pop.classList.remove('on'); document.body.style.overflow = '';
    if (window.SFX) SFX.close();
    popT = setTimeout(function () { pop.hidden = true; }, 620);
    if (popOpener && document.contains(popOpener)) popOpener.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ the "magic trick" page: a tiny full-screen page, no scrolling */
  var mgc = null, mgOpener = null, mgT = null, mgBusy = false, mgAudio = null, mgAudioSrc = '', gayT = null, mgFin = null;
  function ensureMagic() {
    if (mgc) return;
    mgc = el('div', 'magic'); mgc.hidden = true; mgc.setAttribute('role', 'dialog'); mgc.setAttribute('aria-modal', 'true');
    mgc.appendChild(el('h2', 'magic__t'));
    var stage = el('div', 'magic__stage'), fig = el('div', 'magic__fig');
    var im = el('img', 'magic__img'); im.alt = ''; im.draggable = false;
    fig.appendChild(im); fig.appendChild(el('div', 'magic__fx'));
    stage.appendChild(fig); mgc.appendChild(stage);
    var back = el('button', 'magic__back', 'Back'); back.type = 'button'; mgc.appendChild(back);
    mgc.appendChild(el('div', 'magic__blink'));
    back.addEventListener('click', shootAndLeave);
    mgc.querySelector('.magic__t').addEventListener('click', playGay);
    document.addEventListener('keydown', function (e) { if (!mgc.hidden && !mgBusy && e.key === 'Escape') leaveMagic(); });
    document.body.appendChild(mgc);
  }
  function playGay() {
    var m = cfg.contact.magic || {}, t = mgc.querySelector('.magic__t');
    t.classList.remove('gay'); void t.offsetWidth; t.classList.add('gay');
    clearTimeout(gayT); gayT = setTimeout(function () { t.classList.remove('gay'); }, 3600);
    if (window.SFX && (SFX.isMuted() || !SFX.isOn())) return;
    function viaFile() {
      var src = m.sound || 'assets/audio/gay.mp3';
      try {
        if (!mgAudio || mgAudioSrc !== src) { mgAudio = new Audio(src); mgAudioSrc = src; mgAudio.preload = 'auto'; }
        mgAudio.volume = .9;
        try { mgAudio.currentTime = 0; } catch (e2) {}
        var pr = mgAudio.play(); if (pr && pr.catch) pr.catch(function () {});
      } catch (e) {}
    }
    // the built-in sound travels inside js/gay-data.js and plays through the site's own audio engine; a custom file path plays as a normal audio file
    if (!m.sound && window.GAY_MP3 && window.SFX) SFX.clip(window.GAY_MP3, 1.3).catch(viaFile); else viaFile();
  }
  function loadGayData() {
    if (window.GAY_MP3 || document.querySelector('script[data-gay]')) return;
    var s = document.createElement('script'); s.src = 'js/gay-data.js'; s.async = true; s.setAttribute('data-gay', '1'); document.body.appendChild(s);
  }
  function openMagic(opener) {
    ensureMagic(); clearTimeout(mgT); mgOpener = opener; mgBusy = false;
    var m = cfg.contact.magic || {}, t = mgc.querySelector('.magic__t');
    t.innerHTML = ''; t.classList.remove('gay'); t.setAttribute('aria-label', m.heading || '');
    String(m.heading || 'Hire me or you are Gay!').split(/\s+/).filter(Boolean).forEach(function (word, i, all) {
      var w = el('span', 'w'), wi = el('span', 'wi', word); wi.style.setProperty('--i', i);
      w.appendChild(wi); t.appendChild(w); if (i < all.length - 1) t.appendChild(document.createTextNode(' '));
    });
    mgc.querySelector('.magic__img').src = m.image || 'assets/img/magic.webp';
    mgc.querySelector('.magic__back').textContent = m.back || 'Back';
    mgc.querySelector('.magic__back').disabled = false;
    mgc.classList.remove('shot', 'fin'); clearTimeout(mgFin);
    mgc.hidden = false; document.body.style.overflow = 'hidden'; document.documentElement.classList.add('magic-open');
    loadGayData();
    if (m.sound) { try { var a = new Audio(m.sound); a.preload = 'auto'; mgAudio = a; mgAudioSrc = m.sound; } catch (e) {} }
    requestAnimationFrame(function () { requestAnimationFrame(function () { mgc.classList.add('on'); }); });
    mgFin = setTimeout(function () { if (mgc && mgc.classList.contains('on')) mgc.classList.add('fin'); }, 4200);
    if (window.SFX) SFX.open();
    mgc.querySelector('.magic__back').focus({ preventScroll: true });
  }
  function leaveMagic() {
    if (!mgc || mgc.hidden) return;
    clearTimeout(mgFin); mgc.classList.remove('on', 'fin'); document.body.style.overflow = '';
    if (window.SFX) SFX.stopClip(); if (mgAudio) { try { mgAudio.pause(); } catch (e) {} }
    mgT = setTimeout(function () { mgc.hidden = true; mgBusy = false; mgc.classList.remove('shot'); document.documentElement.classList.remove('magic-open'); }, 800);
    if (mgOpener && document.contains(mgOpener)) mgOpener.focus({ preventScroll: true });
  }
  /* a real muzzle burst at the barrel: jagged fire star, hot core, shock ring, flying sparks, smoke. It sits on top of the character. */
  function fireFx() {
    var fx = mgc.querySelector('.magic__fx'); if (!fx) return;
    function star(n, rMin, rMax, inner) {
      var pts = [];
      for (var i = 0; i < n * 2; i++) {
        var a = (i / (n * 2)) * Math.PI * 2 + Math.random() * .12, r = i % 2 ? inner * (.8 + Math.random() * .4) : rMin + Math.random() * (rMax - rMin);
        pts.push((Math.cos(a) * r).toFixed(1) + ',' + (Math.sin(a) * r).toFixed(1));
      }
      return pts.join(' ');
    }
    fx.innerHTML = '<svg class="fx__star" viewBox="-100 -100 200 200" aria-hidden="true"><defs>' +
      '<radialGradient id="fxg1"><stop offset="0" stop-color="#fff6c2"/><stop offset=".55" stop-color="#ff9a2e"/><stop offset="1" stop-color="#e02a10"/></radialGradient>' +
      '<radialGradient id="fxg2"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#ffe27a"/><stop offset="1" stop-color="#ffb23a"/></radialGradient></defs>' +
      '<polygon points="' + star(9, 70, 100, 30) + '" fill="url(#fxg1)"/>' +
      '<polygon points="' + star(7, 44, 66, 20) + '" fill="url(#fxg2)"/>' +
      '<circle r="17" fill="#fff"/></svg><i class="fx__glow"></i><i class="fx__ring"></i><i class="fx__smoke"></i><i class="fx__smoke fx__smoke--b"></i>';
    for (var k = 0; k < 20; k++) {
      var sp = document.createElement('i'); sp.className = 'fx__sp';
      sp.style.setProperty('--a', (Math.random() * 360).toFixed(0) + 'deg'); sp.style.setProperty('--d', (20 + Math.random() * 34).toFixed(1) + 'cqw');
      sp.style.setProperty('--dl', (Math.random() * 40).toFixed(0) + 'ms'); fx.appendChild(sp);
    }
    fx.classList.remove('go'); void fx.offsetWidth; fx.classList.add('go');
  }
  function shootAndLeave() {
    if (mgBusy) return; mgBusy = true;
    var b = mgc.querySelector('.magic__back'); b.disabled = true;
    if (mgAudio) { try { mgAudio.pause(); } catch (e) {} }
    if (window.SFX) SFX.stopClip();
    fireFx();
    mgc.classList.remove('shot'); void mgc.offsetWidth; mgc.classList.add('shot');
    if (window.SFX) SFX.shot();
    setTimeout(leaveMagic, 1300);
  }

  /* ------------------------------------------------------------------ sound: unlock on first touch/click, button, hover + click sounds */
  var sfxBtn = null;
  function setupSound() {
    if (!window.SFX) return;
    var off = false; try { off = localStorage.getItem('folio-sound') === 'off'; } catch (e) {}
    SFX.setMuted(off);
    sfxBtn = el('button', 'sfx-btn'); sfxBtn.type = 'button';
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    [['', 'M11 5L6 9H3v6h3l5 4z'], ['w', 'M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13'], ['x', 'M16 9l5 6M21 9l-5 6']].forEach(function (p) {
      var pa = document.createElementNS(ns, 'path'); pa.setAttribute('d', p[1]); if (p[0]) pa.setAttribute('class', p[0]); s.appendChild(pa);
    });
    sfxBtn.appendChild(s); document.body.appendChild(sfxBtn);
    function paint() { sfxBtn.classList.toggle('off', SFX.isMuted()); sfxBtn.setAttribute('aria-label', SFX.isMuted() ? 'Turn sound on' : 'Turn sound off'); sfxBtn.title = SFX.isMuted() ? 'Sound off' : 'Sound on'; sfxBtn.setAttribute('aria-pressed', SFX.isMuted() ? 'false' : 'true'); }
    paint(); paintSfx = paint;
    var unlocked = false;
    var UEV = ['pointerdown', 'pointerup', 'mousedown', 'touchstart', 'touchend', 'keydown', 'click'];
    function unlock() {
      SFX.unlock();
      if (SFX.running()) {
        if (!unlocked) { unlocked = true; sfxBtn.classList.remove('pulse'); if (!SFX.isMuted() && !held) SFX.toggle(true); }
      }
    }
    if (!off) sfxBtn.classList.add('pulse');
    // sound is ON by default: the browser only lets audio start after the first tap/click/key, so it starts then
    UEV.forEach(function (ev) { document.addEventListener(ev, unlock, { capture: true, passive: true }); });
    SFX.unlock(); // already allowed (e.g. returning visitor)? then it starts right away
    sfxBtn.addEventListener('click', function (e) {
      e.stopPropagation(); SFX.unlock();
      var m = !SFX.isMuted(); SFX.setMuted(m); paint(); sfxBtn.classList.remove('pulse');
      try { localStorage.setItem('folio-sound', m ? 'off' : 'on'); } catch (er) {}
      if (!m) setTimeout(function () { SFX.toggle(true); }, 120);
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) SFX.suspend(); else if (unlocked) SFX.unlock(); });
    var hovered = null;
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var t = e.target.closest && e.target.closest('a.link, button.link, .card, .pill, .pop__btn');
      if (t && t !== hovered) { hovered = t; SFX.hover(); } else if (!t) hovered = null;
    }, { passive: true });
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('a.link, button.link, .card, .pop__btn, .lb__btn');
      if (t && !t.classList.contains('pop__btn--main')) SFX.click();
    }, true);
  }
  function syncSound() {
    if (!window.SFX) return;
    var s = cfg.sound || {};
    SFX.config(s);
    if (sfxBtn) sfxBtn.hidden = s.enabled === false || s.button === false;
  }

  /* ------------------------------------------------------------------ frame loop: cursor glow, hero scroll drift, pointer parallax, card spotlight */
  var pointer = { x: -999, y: -999, active: false, nx: 0, ny: 0 };
  var gl = { x: -999, y: -999 }, dot = { x: -999, y: -999 }, prog = 0, par = { x: 0, y: 0 }, wrote = { p: -1, px: 9, py: 9 }, lastY = window.scrollY || 0, cardArr = [];
  function tick(now) {
    stepMarquees(now || performance.now());
    var sy = window.scrollY || 0, dy = Math.abs(sy - lastY); lastY = sy;
    if (window.SFX) SFX.scroll(dy);
    var frame = els.hero && !els.hero.hidden ? els.hero.querySelector('.hero__frame') : null;
    if (frame) {
      var off = motionOff();
      var target = off ? 0 : clamp(sy / Math.max(frame.offsetHeight * .9, 1), 0, 1);
      prog += (target - prog) * .12; if (Math.abs(target - prog) < .0005) prog = target;
      var tx = off || !cfg.effects.pointerParallax || !canHover ? 0 : pointer.nx, ty = off || !cfg.effects.pointerParallax || !canHover ? 0 : pointer.ny;
      par.x += (tx - par.x) * .07; par.y += (ty - par.y) * .07;
      if (Math.abs(par.x - tx) < .0005) par.x = tx; if (Math.abs(par.y - ty) < .0005) par.y = ty;
      // only touch the page's styles when a value really changed
      if (prog !== wrote.p) { wrote.p = prog; frame.style.setProperty('--p', prog.toFixed(4)); }
      if (par.x !== wrote.px || par.y !== wrote.py) { wrote.px = par.x; wrote.py = par.y; frame.style.setProperty('--px', par.x.toFixed(4)); frame.style.setProperty('--py', par.y.toFixed(4)); }
    }
    if (canHover && cfg.effects.cursorGlow) {
      gl.x += (pointer.x - gl.x) * .09; gl.y += (pointer.y - gl.y) * .09;
      var s = num(cfg.effects.cursorSize, 520) / 2;
      sheenEl.style.transform = 'translate3d(' + (gl.x - s).toFixed(1) + 'px,' + (gl.y - s).toFixed(1) + 'px,0)';
    }
    if (canHover && cfg.effects.cursorDot) {
      dot.x = pointer.x; dot.y = pointer.y; // exact: the dot is the real pointer, never trails or wanders
      dotEl.style.transform = 'translate3d(' + dot.x.toFixed(1) + 'px,' + dot.y.toFixed(1) + 'px,0)';
    }
    if (canHover && pointer.active && visibleCards.size) {
      // read every position first, then write: no layout thrash. Only cards near the pointer get the spotlight.
      cardArr.length = 0; visibleCards.forEach(function (c) { cardArr.push(c); });
      var rects = cardArr.map(function (c) { return c.getBoundingClientRect(); });
      for (var k = 0; k < cardArr.length; k++) {
        var r = rects[k], c = cardArr[k];
        var near = pointer.x > r.left - 260 && pointer.x < r.right + 260 && pointer.y > r.top - 260 && pointer.y < r.bottom + 260;
        if (near) { c._near = true; c.style.setProperty('--mx', (pointer.x - r.left).toFixed(1) + 'px'); c.style.setProperty('--my', (pointer.y - r.top).toFixed(1) + 'px'); }
        else if (c._near) { c._near = false; c.style.setProperty('--mx', '-400px'); c.style.setProperty('--my', '-400px'); }
      }
    }
    requestAnimationFrame(tick);
  }
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
    pointer.nx = (e.clientX / window.innerWidth - .5) * 2; pointer.ny = (e.clientY / window.innerHeight - .5) * 2;
    if (gl.x < -900) { gl.x = pointer.x; gl.y = pointer.y; dot.x = pointer.x; dot.y = pointer.y; }
    sheenEl.classList.add('on'); dotEl.classList.add('on');
    var t = e.target, inPanel = t.closest && t.closest('.cp');
    dotEl.classList.toggle('hide', !!inPanel);
    dotEl.classList.toggle('big', !inPanel && !!(t.closest && t.closest('a, button, .card, label, select, input, textarea, [role="tab"]')));
  }, { passive: true });
  // whenever the pointer is gone, switch the effects off and forget the old position so the next move starts exactly under the real pointer
  function hidePointer() {
    pointer.active = false; pointer.nx = 0; pointer.ny = 0; pointer.x = pointer.y = gl.x = gl.y = dot.x = dot.y = -999;
    glowEl.classList.remove('on'); sheenEl.classList.remove('on'); dotEl.classList.remove('on');
    visibleCards.forEach(function (c) { c._near = false; c.style.setProperty('--mx', '-400px'); c.style.setProperty('--my', '-400px'); });
  }
  document.documentElement.addEventListener('pointerleave', hidePointer);
  document.addEventListener('mouseleave', hidePointer);
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget && !e.toElement) hidePointer(); });
  window.addEventListener('blur', hidePointer);
  document.addEventListener('visibilitychange', function () { if (document.hidden) hidePointer(); });
  document.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch' || e.pointerType === 'pen') hidePointer(); }, { passive: true });

  /* ------------------------------------------------------------------ events + public API for the control panel */
  function emit(type, data) { listeners.forEach(function (fn) { try { fn(type, data); } catch (e) { console.error(e); } }); }

  var Site = {
    get cfg() { return cfg; },
    base: BASE,
    fonts: FONTS,
    labels: SECTION_LABELS,
    on: function (fn) { listeners.push(fn); },
    get: function (path) { return getPath(cfg, path); },
    set: function (path, val) { setPath(cfg, path, val); apply(path); scheduleSave(); },
    touch: function (path) { apply(path); scheduleSave(); },
    replace: function (next) { cfg = merge(clone(BASE), next); apply('*'); scheduleSave(); },
    /* after publishing: the live settings become the new starting point and the local edits are no longer needed */
    adopt: function (published) { setBase(published); return store.clear().then(function () { cfg = clone(BASE); hasLocal = false; apply('*'); emit('saved'); }); },
    reset: function () {
      return store.clear().then(function () { cfg = clone(BASE); hasLocal = false; apply('*'); emit('saved'); });
    },
    exportText: function () { return '/* Portfolio config. Replace the config.js file in your project folder with this one. */\nwindow.SITE_CONFIG = ' + JSON.stringify(cfg, null, 2) + ';\n'; },
    status: function () { return { local: hasLocal, storage: storageNote }; }
  };
  window.Site = Site;


  /* ------------------------------------------------------------------ entrance screen: one tap lets the browser play sound, so the very first animation already has it */
  function rescan() {
    if (!rvIO) return;
    Array.prototype.forEach.call(main.querySelectorAll('.rv:not(.in), .words:not(.in)'), function (n) { rvIO.unobserve(n); rvIO.observe(n); });
  }
  function showGate() {
    var g = cfg.gate || {};
    held = true; root.classList.add('gated');
    var o = el('div', 'gate'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Welcome');
    var inner = el('div', 'gate__in');
    if (g.sub) inner.appendChild(el('p', 'gate__sub', g.sub));
    inner.appendChild(el('h1', 'gate__title', g.title || (cfg.hero.title || '').replace(/\n/g, ' ')));
    if (g.hint) inner.appendChild(el('p', 'gate__hint', g.hint));
    var enter = el('button', 'gate__btn', g.enter || 'Enter'); enter.type = 'button';
    var skip = el('button', 'gate__skip', g.silent || 'Enter without sound'); skip.type = 'button';
    inner.appendChild(enter); inner.appendChild(skip); o.appendChild(inner); document.body.appendChild(o);
    var done = false;
    function choose(sound) {
      if (done) return; done = true;
      try { SFX.setMuted(!sound); localStorage.setItem('folio-sound', sound ? 'on' : 'off'); } catch (e) {}
      if (paintSfx) paintSfx();
      if (sfxBtn) sfxBtn.classList.remove('pulse');
      Promise.resolve(SFX.unlock()).then(function () {
        if (sound) SFX.toggle(true);
        o.classList.add('out');
        setTimeout(function () { held = false; root.classList.remove('gated'); rescan(); }, 420);
        setTimeout(function () { o.remove(); }, 1300);
      });
    }
    enter.addEventListener('click', function () { choose(true); });
    skip.addEventListener('click', function () { choose(false); });
    setTimeout(function () { enter.focus({ preventScroll: true }); }, 50);
  }

  /* ------------------------------------------------------------------ owner access: tap the last word of the contact message 9 times, then the password opens the control panel */
  var OWNER_HASH = 'e3702907cad6ffc311279fad00e6d47ac88f49f9d9cce335f28566e25b559088';
  function sha256hex(str) { // plain JS SHA-256: same result in every browser, secure page or not
    var K = [], p = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151, 157, 163, 167, 173, 179, 181, 191, 193, 197, 199, 211, 223, 227, 229, 233, 239, 241, 251, 257, 263, 269, 271, 277, 281, 283, 293, 307, 311];
    for (var q = 0; q < 64; q++) K[q] = (Math.pow(p[q], 1 / 3) % 1) * 4294967296 | 0;
    var H = [2, 3, 5, 7, 11, 13, 17, 19].map(function (x) { return (Math.pow(x, .5) % 1) * 4294967296 | 0; });
    var b = unescape(encodeURIComponent(str)), bytes = []; for (var i = 0; i < b.length; i++) bytes.push(b.charCodeAt(i));
    var bl = bytes.length * 8; bytes.push(0x80); while (bytes.length % 64 !== 56) bytes.push(0);
    for (var k = 7; k >= 0; k--) bytes.push(k > 3 ? 0 : (bl >>> (k * 8)) & 255);
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var o = 0; o < bytes.length; o += 64) {
      var w = [];
      for (var t = 0; t < 16; t++) w[t] = (bytes[o + t * 4] << 24) | (bytes[o + t * 4 + 1] << 16) | (bytes[o + t * 4 + 2] << 8) | bytes[o + t * 4 + 3];
      for (t = 16; t < 64; t++) { var s0 = rr(w[t - 15], 7) ^ rr(w[t - 15], 18) ^ (w[t - 15] >>> 3), s1 = rr(w[t - 2], 17) ^ rr(w[t - 2], 19) ^ (w[t - 2] >>> 10); w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0; }
      var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[t] + w[t]) | 0;
        var S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), mj = (a & bb) ^ (a & c) ^ (bb & c), t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      H = [(H[0] + a) | 0, (H[1] + bb) | 0, (H[2] + c) | 0, (H[3] + d) | 0, (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0];
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  function hashStr(str) { return Promise.resolve(sha256hex('folio|' + str)); }
  var lockEl = null, fails = 0, shutOut = false;
  try { shutOut = sessionStorage.getItem('folio-locked') === '1'; } catch (e) {}
  var LOCK_MSG = 'Yo lil bro your not him bruh thinks his him';
  function openLock() {
    if (!lockEl) {
      lockEl = el('div', 'pop lock'); lockEl.hidden = true; lockEl.setAttribute('role', 'dialog'); lockEl.setAttribute('aria-modal', 'true');
      var card = el('form', 'pop__card lock__card');
      var x = el('button', 'pop__x'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.appendChild(svg('M6 6l12 12M18 6L6 18'));
      var inp = el('input', 'lock__in'); inp.type = 'password'; inp.placeholder = 'Password'; inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('autocorrect', 'off'); inp.spellcheck = false; inp.setAttribute('aria-label', 'Password');
      var err = el('p', 'lock__err', ''); err.setAttribute('role', 'alert');
      var go = el('button', 'pop__btn pop__btn--main lock__go', 'Unlock'); go.type = 'submit';
      card.appendChild(x); card.appendChild(el('h3', 'pop__title', 'Owner access')); card.appendChild(inp); card.appendChild(err); card.appendChild(go);
      lockEl.appendChild(card); document.body.appendChild(lockEl);
      function shut() { lockEl.classList.remove('on'); inp.value = ''; err.textContent = ''; setTimeout(function () { lockEl.hidden = true; }, 620); }
      lockEl._shut = shut;
      x.addEventListener('click', shut);
      lockEl.addEventListener('click', function (e) { if (e.target === lockEl) shut(); });
      document.addEventListener('keydown', function (e) { if (!lockEl.hidden && e.key === 'Escape') shut(); });
      function applyShut() {
        inp.disabled = true; go.disabled = true; inp.value = ''; err.textContent = LOCK_MSG; card.classList.add('shutout');
      }
      lockEl._applyShut = applyShut;
      card.addEventListener('submit', function (e) {
        e.preventDefault();
        if (shutOut) { applyShut(); return; }
        hashStr(inp.value.trim()).then(function (hx) {
          if (hx === OWNER_HASH) { fails = 0; shut(); setTimeout(loadPanel, 450); }
          else {
            fails++; inp.value = ''; err.textContent = 'Wrong password. ' + (3 - fails) + ' left.';
            card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
            if (fails >= 3) { shutOut = true; try { sessionStorage.setItem('folio-locked', '1'); } catch (e2) {} applyShut(); }
          }
        });
      });
    }
    if (shutOut && lockEl._applyShut) lockEl._applyShut();
    lockEl.hidden = false;
    requestAnimationFrame(function () { requestAnimationFrame(function () { lockEl.classList.add('on'); }); });
    setTimeout(function () { lockEl.querySelector('.lock__in').focus({ preventScroll: true }); }, 300);
  }
  var tapN = 0, tapT = 0;
  document.addEventListener('click', function (e) {
    var w = e.target.closest && e.target.closest('.contact__text .w:last-child');
    if (!w) return;
    var now = Date.now(); tapN = now - tapT < 2200 ? tapN + 1 : 1; tapT = now;
    if (tapN >= 9) { tapN = 0; openLock(); }
  });

  /* ------------------------------------------------------------------ admin panel (loaded only after the owner password) */
  var panelLoading = false;
  function loadPanel() {
    if (window.SitePanel) { window.SitePanel.open(); return; }
    if (panelLoading) return; panelLoading = true;
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/panel.css'; document.head.appendChild(css);
    var js = document.createElement('script'); js.src = 'js/panel.js';
    js.onload = function () { if (window.SitePanel) window.SitePanel.open(); };
    document.body.appendChild(js);
  }

  /* ------------------------------------------------------------------ start */
  function start() {
    setupObservers();
    setupSound();
    if (window.SFX && (cfg.gate || {}).enabled !== false && (cfg.sound || {}).enabled !== false) showGate();
    apply();
    requestAnimationFrame(tick);
  }

  var started = false;
  function go() { if (started) return; started = true; start(); }
  var cloud = !!(window.Cloud && window.Cloud.configured());
  var timeout = setTimeout(go, cloud ? 2800 : 900);
  Promise.all([store.get().catch(function () { return null; }), cloud ? window.Cloud.load().catch(function () { return null; }) : Promise.resolve(null)]).then(function (res) {
    var saved = res[0], remote = res[1];
    if (remote) { setBase(remote); cfg = clone(BASE); }   // visitors get what the owner published
    if (saved && saved.cfg) {
      cfg = merge(clone(BASE), saved.cfg); hasLocal = true;
      // After an update, keep the owner's texts and images but take the new defaults for the settings that were redesigned.
      if (saved.base !== BASE.configVersion && !remote) {
        (BASE.resetKeys || []).forEach(function (p) { var v = getPath(BASE, p); if (v !== undefined) setPath(cfg, p, clone({ v: v }).v); });
        scheduleSave();
      }
    }
    clearTimeout(timeout); go();
  }).catch(function () { clearTimeout(timeout); go(); });
})();
