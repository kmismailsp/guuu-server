/* Control panel: edits the site live through window.Site. Opened only from the hidden owner access (9 taps on the last word of the contact message + password) */
(function () {
  'use strict';
  var Site = window.Site;
  if (!Site) return;

  var active = 'hero', rootEl, bodyEl, tabsEl, statusEl, launcher, toastEl, uid = 0, toastT = null;

  var TABS = [
    { id: 'hero', label: 'Home', scroll: 'hero' }, { id: 'about', label: 'About', scroll: 'about' },
    { id: 'thumbs', label: 'Thumbnails', scroll: 'thumbs' }, { id: 'logos', label: 'Logos', scroll: 'logos' },
    { id: 'contact', label: 'Contact', scroll: 'contact' }, { id: 'page', label: 'Page' },
    { id: 'more', label: 'More' }, { id: 'data', label: 'Save' }
  ];

  var PRESETS = [
    { n: 'Crimson', accent: '#E4202F', glow: '#FF4B3A', bg: '#0C0507', surface: '#170A0D', text: '#FFF2EE', muted: '#C9A8A5', f: ['#411116', '#5B1127', '#391705', '#591D23'] },
    { n: 'Ember', accent: '#F0471F', glow: '#FF8A3D', bg: '#0E0604', surface: '#1A0C07', text: '#FFF3EB', muted: '#CDB09E', f: ['#42150C', '#591E0D', '#2D1306', '#582612'] },
    { n: 'Ruby', accent: '#C2123F', glow: '#FF3D71', bg: '#0B0409', surface: '#160812', text: '#FFF0F4', muted: '#C9A3B0', f: ['#3D0D1E', '#580C28', '#2A0D23', '#5B1A33'] },
    { n: 'Blood', accent: '#9E0B14', glow: '#E5302B', bg: '#080304', surface: '#120709', text: '#FBEAE7', muted: '#B79896', f: ['#2D080C', '#440911', '#210C04', '#3C1013'] },
    { n: 'Rose', accent: '#D93A5C', glow: '#FF7A8F', bg: '#0D0508', surface: '#18090E', text: '#FFF1F3', muted: '#CDA9B1', f: ['#411320', '#58172E', '#35131A', '#5E2335'] }
  ];

  /* ------------------------------------------------------------------ tiny DOM helper */
  function h(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === false || v == null) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c == null || c === false) return; n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  var ICONS = {
    up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', x: 'M6 6l12 12M18 6L6 18', min: 'M5 12h14', swap: 'M7 7h13M7 7l3-3M7 7l3 3M17 17H4M17 17l-3-3M17 17l-3 3',
    img: 'M4 16l5-5 4 4 3-3 4 4M4 5h16v14H4z'
  };
  function icon(name) {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', ICONS[name]); s.appendChild(p); return s;
  }
  function iconBtn(name, label, fn, disabled) {
    var b = h('button', { type: 'button', 'aria-label': label, title: label, onclick: fn, disabled: disabled ? true : false }, [icon(name)]);
    return b;
  }
  function toast(msg) {
    if (!toastEl) { toastEl = h('div', { class: 'cp-toast', role: 'status' }); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }
  function fmt(v, unit) { v = Number(v); return (Math.round(v * 100) / 100) + (unit || ''); }

  /* ------------------------------------------------------------------ controls */
  function field(label, control, hint, forId) {
    return h('div', { class: 'cp-field' }, [label ? h('label', { for: forId }, [label]) : null, control, hint ? h('div', { class: 'cp-hint', text: hint }) : null]);
  }
  function fText(path, label, o) {
    o = o || {}; var id = 'cp' + (++uid);
    var inp = o.rows ? h('textarea', { id: id, rows: o.rows }) : h('input', { id: id, type: 'text' });
    inp.value = Site.get(path) || '';
    var t; inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { Site.set(path, inp.value); }, 140); });
    return field(label, inp, o.hint, id);
  }
  function fRange(path, label, min, max, step, unit) {
    var id = 'cp' + (++uid), base = Number(Site.get(path)), def = Number(getBase(path));
    var out = h('output', { for: id, text: fmt(base, unit) });
    var inp = h('input', { id: id, type: 'range', min: min, max: max, step: step || 1, title: 'Double-click to reset to the original value' });
    inp.value = base;
    inp.addEventListener('input', function () { out.textContent = fmt(inp.value, unit); Site.set(path, Number(inp.value)); });
    inp.addEventListener('dblclick', function () { inp.value = def; out.textContent = fmt(def, unit); Site.set(path, def); });
    return h('div', { class: 'cp-field' }, [h('label', { for: id }, [label, out]), inp]);
  }
  function getBase(path) { return String(path).split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, Site.base); }
  function fToggle(path, label, hint) {
    var id = 'cp' + (++uid), inp = h('input', { id: id, type: 'checkbox' });
    inp.checked = !!Site.get(path);
    inp.addEventListener('change', function () { Site.set(path, inp.checked); });
    return h('label', { class: 'cp-switch', for: id }, [h('span', null, [label, hint ? h('small', { text: hint }) : null]), inp, h('i')]);
  }
  function fSelect(path, label, options) {
    var id = 'cp' + (++uid), sel = h('select', { id: id });
    options.forEach(function (o) { var op = h('option', { value: o[0], text: o[1] }); sel.appendChild(op); });
    sel.value = Site.get(path);
    sel.addEventListener('change', function () { Site.set(path, sel.value); });
    return field(label, sel, null, id);
  }
  function fColor(path, label) {
    var id = 'cp' + (++uid), val = Site.get(path);
    var pick = h('input', { id: id, type: 'color', 'aria-label': label }), txt = h('input', { type: 'text', maxlength: 7, 'aria-label': label + ' hex code' });
    pick.value = val; txt.value = val;
    pick.addEventListener('input', function () { txt.value = pick.value; Site.set(path, pick.value); });
    txt.addEventListener('input', function () {
      var v = txt.value.trim(); if (v[0] !== '#') v = '#' + v;
      if (/^#[0-9a-f]{6}$/i.test(v)) { pick.value = v; Site.set(path, v); }
    });
    return h('div', { class: 'cp-field' }, [h('label', { for: id }, [label]), h('div', { class: 'cp-color' }, [pick, txt])]);
  }

  /* ------------------------------------------------------------------ images */
  function readImage(file, maxSide) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var s = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight));
        var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * s)); c.height = Math.max(1, Math.round(im.naturalHeight * s));
        var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var out = c.toDataURL('image/webp', 0.86);
        if (out.indexOf('data:image/webp') !== 0) out = c.toDataURL(/png|webp|gif/i.test(file.type) ? 'image/png' : 'image/jpeg', 0.88);
        res(out);
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Could not read that image')); };
      im.src = url;
    });
  }
  function pickFiles(multiple, cb) {
    var f = h('input', { type: 'file', accept: 'image/*', multiple: multiple ? true : false, style: 'position:fixed;left:-9999px' });
    f.addEventListener('change', function () { cb(Array.prototype.slice.call(f.files)); f.remove(); });
    document.body.appendChild(f); f.click();
  }
  function fImage(path, label, maxSide) {
    var src = Site.get(path) || '', isData = /^data:/.test(src);
    var prev = h('img', { alt: '' }); prev.src = src;
    var txt = h('input', { type: 'text', placeholder: isData ? 'Uploaded image. Type a file path to replace it.' : 'assets/img/your-image.webp', 'aria-label': label + ' file path' });
    txt.value = isData ? '' : src;
    txt.addEventListener('change', function () { if (txt.value.trim()) { Site.set(path, txt.value.trim()); prev.src = txt.value.trim(); } });
    var up = h('button', { type: 'button', class: 'cp-btn cp-btn--ghost cp-btn--sm', text: 'Upload image', onclick: function () {
      pickFiles(false, function (files) {
        if (!files[0]) return;
        readImage(files[0], maxSide).then(function (d) { Site.set(path, d); prev.src = d; txt.value = ''; txt.placeholder = 'Uploaded image. Type a file path to replace it.'; toast('Image updated'); }, function (e) { toast(e.message); });
      });
    } });
    return h('div', { class: 'cp-field' }, [h('div', { class: 'cp-lab', text: label }), h('div', { class: 'cp-img' }, [prev, h('div', null, [txt, h('div', null, [up])])])]);
  }
  function move(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }

  function imageList(id, kind, maxSide) {
    var wrap = h('div');
    function draw() {
      wrap.innerHTML = '';
      var items = Site.cfg[id].items, list = h('div', { class: 'cp-list' });
      items.forEach(function (it, i) {
        var prev = h('img', { alt: '' }); prev.src = it.src;
        var inp = h('input', { type: 'text', 'aria-label': kind + ' ' + (i + 1) + ' file path', placeholder: /^data:/.test(it.src) ? 'Uploaded image' : '' });
        inp.value = /^data:/.test(it.src) ? '' : it.src;
        inp.addEventListener('change', function () { if (inp.value.trim()) { it.src = inp.value.trim(); Site.touch(id); draw(); } });
        var rep = h('button', { type: 'button', class: 'cp-btn cp-btn--ghost cp-btn--sm', text: 'Replace', onclick: function () {
          pickFiles(false, function (f) { if (f[0]) readImage(f[0], maxSide).then(function (d) { it.src = d; Site.touch(id); draw(); }, function (e) { toast(e.message); }); });
        } });
        var acts = h('div', { class: 'cp-acts' }, [
          iconBtn('up', 'Move earlier', function () { move(items, i, -1); Site.touch(id); draw(); }, i === 0),
          iconBtn('down', 'Move later', function () { move(items, i, 1); Site.touch(id); draw(); }, i === items.length - 1),
          iconBtn('x', 'Remove', function () { items.splice(i, 1); Site.touch(id); draw(); })
        ]);
        list.appendChild(h('div', { class: 'cp-item' }, [prev, h('div', { class: 'cp-fields' }, [inp, h('div', null, [rep])]), acts]));
      });
      wrap.appendChild(list);
      wrap.appendChild(h('div', { class: 'cp-btns' }, [h('button', { type: 'button', class: 'cp-btn', text: 'Add images', onclick: function () {
        pickFiles(true, function (files) {
          var chain = Promise.resolve();
          files.forEach(function (f) { chain = chain.then(function () { return readImage(f, maxSide).then(function (d) { items.push({ src: d, alt: kind + ' ' + (items.length + 1) }); }); }); });
          chain.then(function () { Site.touch(id); draw(); toast(files.length + ' added'); }, function (e) { toast(e.message); });
        });
      } })]));
    }
    draw();
    return wrap;
  }

  /* ------------------------------------------------------------------ tabs */
  function g(title) { return h('h4', { class: 'cp-h', text: title }); }
  function note(t) { return h('p', { class: 'cp-note', text: t }); }

  function tabHero() {
    return frag([
      g('Text'),
      fText('hero.title', 'Big headline', { rows: 2, hint: 'Press Enter to start a new line.' }),
      fText('hero.textTop', 'Right text, bold', { rows: 3 }),
      fText('hero.textBottom', 'Right text, small', { rows: 3 }),
      g('Pictures'),
      fImage('hero.bg', 'Background picture', 2200),
      fImage('hero.char', 'Character picture', 1600),
      note('For the character use a PNG or WebP with a transparent background.'),
      fRange('hero.charSize', 'Character size', 50, 150, 1, '%'),
      fRange('hero.charX', 'Character left / right', -40, 40, 1),
      fRange('hero.charY', 'Character up / down', -30, 40, 1)
    ]);
  }
  function tabHeroMore() {
    return frag([
      fRange('hero.tint', 'Red tint strength', 0, 100, 1, '%'),
      fRange('hero.glow', 'Light behind the character', 0, 100, 1, '%'),
      fRange('hero.bgX', 'Background focus, left to right', 0, 100, 1, '%'),
      fRange('hero.bgY', 'Background focus, top to bottom', 0, 100, 1, '%'),
      fRange('hero.height', 'Intro height (% of screen)', 50, 100, 1, '%'),
      fRange('hero.charFade', 'Character bottom fade', 0, 70, 1, '%'),
      fRange('hero.charBrightness', 'Character brightness', 60, 150, 1, '%'),
      fRange('hero.charContrast', 'Character contrast', 60, 150, 1, '%'),
      fRange('hero.charSaturation', 'Character saturation', 0, 200, 1, '%'),
      fRange('hero.charHue', 'Character hue shift', -60, 60, 1, '°'),
      fRange('hero.charGlow', 'Character red edge glow', 0, 100, 1, '%')
    ]);
  }

  function tabAbout() {
    return frag([g('Text'), fText('about.title', 'Left heading', { rows: 2 }), fText('about.body', 'Right paragraph', { rows: 8 })]);
  }

  function rowTab(id, kind, maxSide) {
    return frag([
      g('Title'), fText(id + '.label', 'Label above the row'),
      g('Pictures'), note('Add, replace, delete, or move pictures with the arrows. Smaller pictures load faster.'), imageList(id, kind, maxSide),
      g('Movement'),
      fRange(id + '.speed', 'Speed', 5, 200, 1),
      fSelect(id + '.direction', 'Direction', [['left', 'Moves left'], ['right', 'Moves right']]),
      note('Visitors can also drag the row with a finger or mouse.')
    ]);
  }
  function rowSizes(id) {
    return frag([
      fToggle(id + '.pauseOnHover', 'Pause when hovered'),
      fToggle(id + '.lightbox', 'Open bigger on click'),
      fRange(id + '.cardWidth', 'Card width on computers', id === 'thumbs' ? 220 : 120, id === 'thumbs' ? 640 : 380, 2, 'px'),
      fRange(id + '.cardWidthMobile', 'Card width on phones', 24, 90, 1, '% of screen'),
      fRange(id + '.gap', 'Space between cards', 4, 56, 1, 'px')
    ]);
  }

  function tabContact() {
    var wrap = h('div');
    var TYPES = [['link', 'Opens a link'], ['qr', 'Shows a QR code pop-up'], ['text', 'Shows a text pop-up']];
    function draw() {
      wrap.innerHTML = '';
      var links = Site.cfg.contact.links;
      links.forEach(function (l, i) {
        var base = 'contact.links.' + i;
        var lab = h('input', { type: 'text', 'aria-label': 'Button name', placeholder: 'Button name' }); lab.value = l.label || '';
        lab.addEventListener('input', function () { l.label = lab.value; Site.touch('contact'); });
        var typ = h('select', { 'aria-label': 'What the button does' });
        TYPES.forEach(function (t) { typ.appendChild(h('option', { value: t[0], text: t[1] })); });
        typ.value = l.type || 'link';
        typ.addEventListener('change', function () { l.type = typ.value; Site.touch('contact'); draw(); });
        function inp(key, ph, label) {
          var x = h('input', { type: 'text', 'aria-label': label, placeholder: ph }); x.value = l[key] || '';
          x.addEventListener('input', function () { l[key] = x.value; Site.touch('contact'); }); return x;
        }
        var fields = [lab, typ];
        if (!l.type || l.type === 'link') fields.push(inp('url', 'https://…', 'Link address'));
        if (l.type === 'qr') { fields.push(inp('title', 'Text above the QR code', 'Text above the QR code')); fields.push(inp('note', 'Small text under the QR code (optional)', 'Text under the QR code')); fields.push(inp('phone', 'Phone number shown under the QR', 'Phone number under the QR')); fields.push(inp('waNumber', 'Number with country code for the Open WhatsApp button, e.g. 8801…', 'WhatsApp number with country code')); }
        if (l.type === 'text') { fields.push(inp('title', 'Text above the box', 'Text above the box')); fields.push(inp('value', 'What the box shows, e.g. your email', 'Text shown in the box')); }
        var vis = h('input', { type: 'checkbox', 'aria-label': 'Show this button' }); vis.checked = l.visible !== false;
        vis.addEventListener('change', function () { l.visible = vis.checked; Site.touch('contact'); });
        fields.push(h('label', { class: 'cp-switch cp-switch--sm', title: 'Show or hide this button' }, [h('span', { text: 'Show' }), vis, h('i')]));
        var acts = h('div', { class: 'cp-acts' }, [
          iconBtn('up', 'Move earlier', function () { move(links, i, -1); Site.touch('contact'); draw(); }, i === 0),
          iconBtn('down', 'Move later', function () { move(links, i, 1); Site.touch('contact'); draw(); }, i === links.length - 1),
          iconBtn('x', 'Remove', function () { links.splice(i, 1); Site.touch('contact'); draw(); })
        ]);
        wrap.appendChild(h('div', { class: 'cp-item cp-item--plain', style: 'margin-bottom:8px' }, [h('div', { class: 'cp-fields' }, fields), acts]));
        if (l.type === 'qr') wrap.appendChild(fImage(base + '.image', l.label + ' QR image', 1000));
      });
      wrap.appendChild(h('div', { class: 'cp-btns' }, [h('button', { type: 'button', class: 'cp-btn', text: 'Add a button', onclick: function () { links.push({ label: 'New link', type: 'link', url: 'https://', visible: true }); Site.touch('contact'); draw(); } })]));
    }
    draw();
    return frag([g('Text'), fText('contact.text', 'Big message', { rows: 3 }), g('Magic trick page'), note('A wide thin button under the contact buttons that opens a small fun page. Tapping the big text plays a sound. The Back button fires a shot and returns to the site.'), fToggle('contact.magic.enabled', 'Show the magic trick button'), fText('contact.magic.button', 'Button text'), fText('contact.magic.heading', 'Text on the page (tap it to play the sound)'), fText('contact.magic.back', 'Back button text'), fImage('contact.magic.image', 'Picture on the page', 1100), g('Buttons'), note('Each button can open a link in a new tab, or show a pop-up with a QR code or a line of text. For a QR code, upload the picture under its button.'), wrap]);
  }

  function tabSound() {
    return frag([
      g('Sound'),
      note('Soft sounds that play as things move. Browsers only allow sound after a visitor taps once, which is why the entrance screen exists. Visitors can switch sound off with the speaker button.'),
      fToggle('gate.enabled', 'Entrance screen', 'A welcome screen with an Enter button. One tap there lets the browser play sound from the very first animation'),
      fText('gate.sub', 'Entrance: small text above'), fText('gate.title', 'Entrance: big text'), fText('gate.hint', 'Entrance: line under it'), fText('gate.enter', 'Entrance: Enter button'), fText('gate.silent', 'Entrance: no-sound button'),
      fToggle('sound.enabled', 'Sound on'),
      fToggle('sound.button', 'Show the speaker button', 'Lets visitors mute the sound'),
      fRange('sound.volume', 'Volume', 0, 100, 1, '%'),
      g('What makes sound'),
      fToggle('sound.reveal', 'Things appearing', 'Text and picture entrances'),
      fToggle('sound.scroll', 'Scrolling', 'A very low, quiet hum while the page moves'),
      fToggle('sound.ui', 'Buttons and pop-ups', 'Hover, click, open and close')
    ]);
  }

  function tabStyle() {
    var presets = h('div', { class: 'cp-presets' });
    PRESETS.forEach(function (p) {
      presets.appendChild(h('button', { type: 'button', class: 'cp-preset', onclick: function () {
        ['accent', 'glow', 'bg', 'surface', 'text', 'muted'].forEach(function (k) { Site.cfg.theme[k] = p[k]; });
        ['base', 'c1', 'c2', 'c3'].forEach(function (k, i) { Site.cfg.bgfx[k] = p.f[i]; });
        Site.touch('theme'); render(); toast(p.n + ' applied');
      } }, [h('span', { style: 'background:linear-gradient(135deg,' + p.glow + ',' + p.accent + ' 60%,' + p.bg + ')' }), p.n]));
    });
    var fonts = Site.fonts.map(function (x) { return [x.n, x.n]; });
    var colors = h('div', { class: 'cp-colors' }, [fColor('theme.accent', 'Main red'), fColor('theme.glow', 'Glow colour'), fColor('theme.bg', 'Page background'), fColor('theme.surface', 'Card background'), fColor('theme.text', 'Text'), fColor('theme.muted', 'Soft text')]);
    return frag([
      g('Colour presets'), presets, g('Colours'), colors,
      g('Fonts'), note('Fonts load from Google Fonts, so they need an internet connection.'),
      fSelect('theme.headingFont', 'Headings', fonts), fSelect('theme.bodyFont', 'Body text', fonts),
      fRange('theme.headingWeight', 'Heading boldness', 500, 800, 100),
      g('Shape'), fRange('theme.radius', 'Corner roundness', 0, 64, 1, 'px')
    ]);
  }

  function tabBg() {
    return frag([
      g('Animated background'),
      fToggle('bgfx.enabled', 'Moving gradient background', 'Soft colour fields drift in a slow loop behind the whole page.'),
      fRange('bgfx.speed', 'Loop speed (lower is slower)', 0.2, 3, 0.1, '×'),
      g('Colours'),
      h('div', { class: 'cp-colors' }, [fColor('bgfx.base', 'Base colour'), fColor('bgfx.c1', 'Deep red field'), fColor('bgfx.c2', 'Dark brown field'), fColor('bgfx.c3', 'Dusty red field')]),
      g('Finish'),
      fRange('bgfx.dim', 'Darkness', 0, 60, 1, '%'),
      fRange('bgfx.grain', 'Film grain', 0, 25, 1, '%'),
      note('The colour presets on the Style tab also change these colours.')
    ]);
  }

  function tabEffects() {
    return frag([
      g('Cursor dot'),
      fToggle('effects.cursorDot', 'Small dot instead of the arrow', 'Computers only. Phones and tablets keep touch.'),
      fRange('effects.dotSize', 'Dot size', 6, 24, 1, 'px'),
      fColor('effects.dotColor', 'Dot colour'),
      g('Cursor glow'),
      fToggle('effects.cursorGlow', 'Soft light around the cursor', 'It re-lights whatever is under the cursor, so its colour follows the background. Computers only.'),
      fRange('effects.cursorSize', 'Light size', 200, 900, 10, 'px'),
      fRange('effects.cursorIntensity', 'Light strength', 0, 100, 1, '%'),
      g('Card glow'),
      fToggle('effects.cardGlow', 'Cards light up near the cursor'),
      fRange('effects.cardGlowIntensity', 'Card glow strength', 0, 100, 1, '%'),
      g('Intro'),
      fToggle('effects.pointerParallax', 'Intro moves slightly with the cursor')
    ]);
  }

  function tabMotion() {
    return frag([
      g('Animations'),
      fToggle('anim.enabled', 'Animations on'),
      fToggle('anim.respectReducedMotion', 'Follow the device "reduce motion" setting', 'Off, so the animations play on every device. Turn it on to switch them off for visitors who asked their device for less motion.'),
      fRange('anim.speed', 'Animation speed (lower is slower)', 0.4, 2.5, 0.1, '×'),
      fRange('anim.distance', 'How far things travel in', 0, 120, 1, 'px'),
      fRange('anim.stagger', 'Delay between items', 0, 300, 5, 'ms'),
      g('Intro while scrolling'),
      fRange('anim.heroDrift', 'Slide to the right', 0, 200, 1, 'px'),
      fRange('anim.heroFade', 'Fade amount', 0, 100, 1, '%'),
      g('Loops'), note('Loop speed and direction are on the Thumbnails and Logos tabs.')
    ]);
  }

  function tabLayout() {
    var wrap = h('div');
    function draw() {
      wrap.innerHTML = '';
      var secs = Site.cfg.sections, list = h('div', { class: 'cp-list' });
      secs.forEach(function (s, i) {
        var vis = h('input', { type: 'checkbox', 'aria-label': 'Show ' + (Site.labels[s.id] || s.id) }); vis.checked = s.visible !== false;
        vis.addEventListener('change', function () { s.visible = vis.checked; Site.touch('sections'); });
        var show = h('label', { class: 'cp-switch cp-switch--sm' }, [h('span', { text: Site.labels[s.id] || s.id }), vis, h('i')]);
        var acts = h('div', { class: 'cp-acts' }, [
          iconBtn('up', 'Move up', function () { move(secs, i, -1); Site.touch('sections'); draw(); }, i === 0),
          iconBtn('down', 'Move down', function () { move(secs, i, 1); Site.touch('sections'); draw(); }, i === secs.length - 1)
        ]);
        list.appendChild(h('div', { class: 'cp-item cp-item--plain' }, [show, acts]));
      });
      wrap.appendChild(list);
    }
    draw();
    return frag([
      g('Browser tab'), fText('meta.title', 'Title shown on the browser tab'),
      g('Sections'), note('Show, hide, or move the sections of the page up and down.'), wrap,
    ]);
  }
  function layoutSizes() { return frag([fRange('layout.maxWidth', 'Content width', 960, 1600, 10, 'px'), fRange('layout.spacing', 'Space between sections', 40, 220, 2, 'px')]); }

  function tabMore() {
    var f = document.createDocumentFragment();
    f.appendChild(note('Extra settings. You can ignore all of these.'));
    [['Colours and fonts', tabStyle], ['Moving background', tabBg], ['Cursor and glow', tabEffects], ['Animation', tabMotion], ['Sound and entrance screen', tabSound],
     ['Home picture details', tabHeroMore], ['Thumbnail cards', function () { return rowSizes('thumbs'); }], ['Logo cards', function () { return rowSizes('logos'); }], ['Page spacing', layoutSizes]].forEach(function (x) {
      var d = h('details', { class: 'cp-more' }, [h('summary', { text: x[0] })]);
      var inner = h('div', { class: 'cp-more-in' }); d.appendChild(inner);
      d.addEventListener('toggle', function () { if (d.open && !inner.firstChild) inner.appendChild(x[1]()); });
      f.appendChild(d);
    });
    return f;
  }

  function download(name, text) {
    var blob = new Blob([text], { type: 'text/javascript' }), url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: name, style: 'position:fixed;left:-9999px' });
    document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 1000);
  }
  function copyText(text) {
    function fallback() {
      var ta = h('textarea', { style: 'position:fixed;left:-9999px' }); ta.value = text; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
    return Promise.resolve(fallback());
  }

  function tabData() {
    var st = Site.status(), armed = false, armT;
    var reset = h('button', { type: 'button', class: 'cp-btn cp-btn--danger', text: 'Discard all my changes', onclick: function () {
      if (!armed) { armed = true; reset.textContent = 'Click again to confirm'; armT = setTimeout(function () { armed = false; reset.textContent = 'Discard all my changes'; }, 3500); return; }
      clearTimeout(armT); Site.reset().then(function () { render(); toast('Back to the original settings'); });
    } });
    var pub = [];
    if (window.Cloud && Cloud.configured()) {
      var em = h('input', { type: 'email', placeholder: 'Your Supabase owner email', autocomplete: 'username', 'aria-label': 'Owner email' });
      var pw = h('input', { type: 'password', placeholder: 'Your Supabase password', autocomplete: 'current-password', 'aria-label': 'Owner password' });
      try { em.value = localStorage.getItem('folio-owner-email') || ''; } catch (e) {}
      var msg = h('p', { class: 'cp-note', text: '' });
      var go = h('button', { type: 'button', class: 'cp-btn', text: 'Publish to the live site', onclick: function () {
        if (!em.value || !pw.value) { msg.textContent = 'Enter your email and password first.'; return; }
        try { localStorage.setItem('folio-owner-email', em.value); } catch (e) {}
        go.disabled = true; msg.textContent = 'Starting…';
        Cloud.publish(em.value.trim(), pw.value, Site.cfg, function (t) { msg.textContent = t; })
          .then(function (done) { return Site.adopt(done); })
          .then(function () { pw.value = ''; msg.textContent = 'Published. Everyone sees it now (refresh to check).'; toast('Published'); })
          .catch(function (e) { msg.textContent = String(e && e.message || e); })
          .then(function () { go.disabled = false; });
      } });
      pub = [g('Publish (live site)'), note('Sends everything you changed, including new pictures, to your Supabase database. Visitors see it on their next visit. No file uploads needed.'), em, pw, h('div', { class: 'cp-btns' }, [go]), msg];
    } else {
      pub = [g('Publish (live site)'), note('Not connected to Supabase yet. Fill in supabase-config.js (see the guide) and this will turn into a Publish button.')];
    }
    return frag(pub.concat([
      g('Keep your changes'),
      note('Your changes show on this device right away and are remembered here. Visitors only see them after you do this: 1) press Download config.js. 2) Replace config.js in your site folder with the new file. 3) Upload the folder to your host again.'),
      h('div', { class: 'cp-btns' }, [
        h('button', { type: 'button', class: 'cp-btn', text: 'Download config.js', onclick: function () { download('config.js', Site.exportText()); toast('config.js downloaded'); } }),
        h('button', { type: 'button', class: 'cp-btn cp-btn--ghost', text: 'Copy settings', onclick: function () { copyText(Site.exportText()).then(function (ok) { toast(ok ? 'Settings copied' : 'Could not copy'); }); } })
      ]),
      g('Bring settings back'),
      h('div', { class: 'cp-btns' }, [h('button', { type: 'button', class: 'cp-btn cp-btn--ghost', text: 'Import a config.js file', onclick: function () {
        var f = h('input', { type: 'file', accept: '.js,.json,text/javascript,application/json', style: 'position:fixed;left:-9999px' });
        f.addEventListener('change', function () {
          var file = f.files[0]; f.remove(); if (!file) return;
          var r = new FileReader();
          r.onload = function () {
            try {
              var t = String(r.result).replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '').replace(/^\s*window\.SITE_CONFIG\s*=\s*/, '').replace(/;\s*$/, '');
              Site.replace(JSON.parse(t)); render(); toast('Settings imported');
            } catch (e) { toast('That file is not a valid config.js'); }
          };
          r.readAsText(file);
        });
        document.body.appendChild(f); f.click();
      } })]),
      g('Start over'), reset,
      g('Status'), note(st.local ? 'This browser holds your edits (' + st.storage + ').' : 'No local edits yet. The page shows config.js exactly.'),
      note('Uploaded images are stored inside the settings file, which makes it larger. For a lighter site, put image files in assets/img and type their path instead.')
    ]));
  }

  function frag(nodes) { var f = document.createDocumentFragment(); nodes.forEach(function (n) { f.appendChild(n); }); return f; }

  var BUILD = {
    hero: tabHero, about: tabAbout, contact: tabContact, page: tabLayout, more: tabMore, data: tabData,
    thumbs: function () { return rowTab('thumbs', 'Thumbnail', 1600); },
    logos: function () { return rowTab('logos', 'Logo', 800); }
  };

  /* ------------------------------------------------------------------ shell */
  function render() {
    var st = bodyEl.scrollTop;
    bodyEl.innerHTML = '';
    bodyEl.appendChild(BUILD[active]());
    bodyEl.scrollTop = st;
    Array.prototype.forEach.call(tabsEl.children, function (b) { b.setAttribute('aria-selected', b.getAttribute('data-id') === active ? 'true' : 'false'); });
  }
  function selectTab(id) {
    active = id; bodyEl.scrollTop = 0; render();
    var t = TABS.filter(function (x) { return x.id === id; })[0];
    if (t && t.scroll) {
      var target = document.getElementById(t.scroll);
      if (target && !target.hidden) target.scrollIntoView({ behavior: 'smooth', block: t.scroll === 'hero' ? 'start' : 'center' });
    }
  }
  function build() {
    tabsEl = h('div', { class: 'cp-tabs', role: 'tablist' });
    TABS.forEach(function (t) { tabsEl.appendChild(h('button', { type: 'button', class: 'cp-tab', role: 'tab', 'data-id': t.id, text: t.label, onclick: function () { selectTab(t.id); } })); });
    bodyEl = h('div', { class: 'cp-body' });
    statusEl = h('span', { text: 'Changes save automatically' });
    var head = h('div', { class: 'cp-head' }, [
      h('div', { class: 'cp-title', text: 'Control panel' }),
      h('button', { type: 'button', class: 'cp-ico cp-dock', 'aria-label': 'Move panel to the other side', title: 'Move panel to the other side', onclick: function () { rootEl.classList.toggle('cp--left'); try { localStorage.setItem('folio-dock', rootEl.classList.contains('cp--left') ? 'l' : 'r'); } catch (e) {} } }, [icon('swap')]),
      h('button', { type: 'button', class: 'cp-ico', 'aria-label': 'Collapse panel', title: 'Collapse or expand', onclick: function () { rootEl.classList.toggle('cp--min'); } }, [icon('min')]),
      h('button', { type: 'button', class: 'cp-ico', 'aria-label': 'Close panel', title: 'Close', onclick: close }, [icon('x')])
    ]);
    rootEl = h('aside', { class: 'cp', 'aria-label': 'Site control panel' }, [head, tabsEl, bodyEl, h('div', { class: 'cp-foot' }, [statusEl, h('span', { text: 'Double-click a slider to reset it' })])]);
    try { if (localStorage.getItem('folio-dock') === 'l') rootEl.classList.add('cp--left'); } catch (e) {}
    document.body.appendChild(rootEl);
    launcher = h('button', { type: 'button', class: 'cp-launch', text: 'Open control panel', hidden: true, onclick: open });
    document.body.appendChild(launcher);
    Site.on(function (type) {
      if (type === 'saved') { var d = new Date(); statusEl.textContent = 'Saved ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
    });
    render();
  }
  function open() {
    if (!rootEl) build();
    rootEl.hidden = false; launcher.hidden = true;
    requestAnimationFrame(function () { rootEl.classList.add('on'); });
  }
  function close() {
    rootEl.classList.remove('on'); launcher.hidden = true;
    setTimeout(function () { if (!rootEl.classList.contains('on')) rootEl.hidden = true; }, 480);
  }

  window.SitePanel = { open: open, close: close };
})();
