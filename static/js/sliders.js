/**
 * SliderEdit++ project page: interactive sliders.
 *
 * Every example is a single lightweight JPG "sprite": either a horizontal strip of N frames
 * (1-D sliders, region sliders) or an N x N grid (2-D sliders). A frame is shown by setting
 * background-size / background-position in percentages, so nothing is decoded per frame and
 * the layout stays responsive.
 *
 * Data lives in static/js/data.js (window.SLIDER_DATA).
 */
(function () {
  'use strict';

  // ---------- sprite helpers ----------
  function showStripFrame(el, n, i) {
    el.style.backgroundSize = (n * 100) + '% 100%';
    el.style.backgroundPosition = (n > 1 ? (i / (n - 1)) * 100 : 0) + '% 0%';
  }

  function showGridFrame(el, n, row, col) {
    el.style.backgroundSize = (n * 100) + '% ' + (n * 100) + '%';
    el.style.backgroundPosition = (col / (n - 1)) * 100 + '% ' + (row / (n - 1)) * 100 + '%';
  }

  function paintTrack(input) {
    const max = +input.max || 1;
    const pct = (+input.value / max) * 100;
    input.style.background =
      'linear-gradient(to right, var(--accent) 0%, var(--accent) ' + pct + '%, #e9ecef ' + pct + '%, #e9ecef 100%)';
  }

  // A [-] [====o====] [+] control. onChange(value) is called on every change.
  function makeControl(label, n, initial, onChange, color, ends) {
    const wrap = document.createElement('div');
    wrap.className = 'slider-control-wrapper';
    wrap.innerHTML =
      (label ? '<span class="slider-control-label"' + (color ? ' style="color:' + color + '"' : '') + '>' + label + '</span>' : '') +
      '<button class="slider-step-button decrement" aria-label="decrease"><i class="fas fa-minus"></i></button>' +
      '<div class="pp-track"><div class="pp-rail">' +
      '<input type="range" class="slider-input" min="0" max="' + (n - 1) + '" step="1" value="' + initial + '">' +
      '</div>' + (ends ? '<div class="pp-ends"><span>' + ends[0] + '</span><span>' + ends[1] + '</span></div>' : '') +
      '</div>' +
      '<button class="slider-step-button increment" aria-label="increase"><i class="fas fa-plus"></i></button>';
    const input = wrap.querySelector('input');
    const dec = wrap.querySelector('.decrement');
    const inc = wrap.querySelector('.increment');
    if (color) input.style.setProperty('--accent', color);
    function update() {
      const v = +input.value;
      dec.disabled = v <= 0;
      inc.disabled = v >= n - 1;
      paintTrack(input);
      onChange(v);
    }
    input.addEventListener('input', update);
    dec.addEventListener('click', function () { input.value = Math.max(0, +input.value - 1); update(); });
    inc.addEventListener('click', function () { input.value = Math.min(n - 1, +input.value + 1); update(); });
    update();
    return { el: wrap, input: input, set: function (v) { input.value = v; update(); } };
  }

  // Lazy image loading: frames carry data-bg and get their sprite only when their gallery page
  // (or a neighbouring page) is shown, so a 28-slider gallery doesn't download everything up front.
  function lazyBg(frame, src) { frame.dataset.bg = src; frame.classList.add('pp-lazy'); }
  function activate(root) {
    root.querySelectorAll('[data-bg]').forEach(function (f) {
      f.style.backgroundImage = "url('" + f.dataset.bg + "')";
      f.removeAttribute('data-bg');
      const im = new Image();
      im.onload = function () { f.classList.remove('pp-lazy'); };
      im.src = f.style.backgroundImage.slice(5, -2);
    });
  }

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  // ---------- paged gallery (shared by all sections) ----------
  function PagedGallery(container, items, opts) {
    this.container = container;
    this.items = items;
    this.renderItem = opts.renderItem;
    this.perPageFn = opts.perPage;
    this.onPage = opts.onPage || null;
    this.page = opts.startPage || 0;
    this.build();
    const self = this;
    let lastPer = this.perPage;
    window.addEventListener('resize', function () {
      if (self.perPageFn() !== lastPer) { lastPer = self.perPageFn(); self.build(); }
    });
  }

  PagedGallery.prototype.build = function () {
    const self = this;
    this.perPage = this.perPageFn();
    const pages = Math.ceil(this.items.length / this.perPage);
    this.page = Math.min(this.page, pages - 1);
    this.container.innerHTML = '';
    this.container.classList.add('pp-gallery');

    const prev = el('button', 'gallery-nav-button prev', '<i class="fas fa-chevron-left"></i>');
    const next = el('button', 'gallery-nav-button next', '<i class="fas fa-chevron-right"></i>');
    const viewport = el('div', 'slider-gallery-container');
    const wrapper = el('div', 'slider-gallery-wrapper');
    viewport.appendChild(wrapper);
    for (let p = 0; p < pages; p++) {
      const page = el('div', 'slider-gallery-page');
      this.items.slice(p * this.perPage, (p + 1) * this.perPage).forEach(function (it) {
        page.appendChild(self.renderItem(it));
      });
      wrapper.appendChild(page);
    }
    const dots = el('div', 'gallery-pagination');
    for (let p = 0; p < pages; p++) {
      const d = el('button', 'gallery-pagination-dot');
      d.setAttribute('aria-label', 'page ' + (p + 1));
      d.addEventListener('click', function () { self.go(p); });
      dots.appendChild(d);
    }
    prev.addEventListener('click', function () { self.go(self.page - 1); });
    next.addEventListener('click', function () { self.go(self.page + 1); });

    const stage = el('div', 'pp-gallery-stage');
    stage.appendChild(prev); stage.appendChild(viewport); stage.appendChild(next);
    this.container.appendChild(stage);
    if (pages > 1) this.container.appendChild(dots);
    else { prev.style.display = next.style.display = 'none'; }

    this.wrapper = wrapper; this.prev = prev; this.next = next; this.dots = dots; this.pages = pages;
    this.go(this.page);
  };

  PagedGallery.prototype.go = function (p) {
    if (p < 0 || p >= this.pages) return;
    this.page = p;
    this.wrapper.style.transform = 'translateX(-' + p * 100 + '%)';
    const pages = this.wrapper.children;
    for (let q = Math.max(0, p - 1); q <= Math.min(pages.length - 1, p + 1); q++) activate(pages[q]);
    this.prev.disabled = p === 0;
    this.next.disabled = p >= this.pages - 1;
    Array.prototype.forEach.call(this.dots.children, function (d, i) { d.classList.toggle('active', i === p); });
    if (this.onPage) this.onPage(pages[p]);
  };

  function perPageResponsive(desktop) {
    return function () {
      const w = window.innerWidth;
      if (w < 768) return 1;
      if (w < 1100) return Math.min(2, desktop);
      return desktop;
    };
  }

  // ---------- 1-D strip slider card ----------
  function stripCard(s) {
    const card = el('div', 'slider-contrabble-item');
    const box = el('div', 'slider-image-container');
    if (s.aspect) box.style.aspectRatio = s.aspect;
    const frame = el('div', 'slider-image-frame');
    lazyBg(frame, s.src);
    box.appendChild(frame);
    card.appendChild(box);
    card.appendChild(el('div', 'slider-prompt', '“' + s.prompt + '”'));
    const controls = el('div', 'slider-controls');
    controls.appendChild(makeControl('Strength', s.n, s.start || 0, function (v) { showStripFrame(frame, s.n, v); }).el);
    card.appendChild(controls);
    return card;
  }

  // ---------- teaser card: autoplays (ping-pong) until the viewer grabs its control ----------
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let teaserTouched = false;      // any teaser control used -> hide the "take control" hint everywhere
  let teaserVisible = true;       // section on screen (IntersectionObserver)
  let teaserActive = [];          // autoplay controllers for the cards on the current page

  function teaserCard(s) { return templateCard(s, true); }
  function resultCard(s) { return templateCard(s, false); }

  function templateCard(s, autoplay) {
    const card = el('div', 'slider-contrabble-item pp-teaser-card');
    const box = el('div', 'slider-image-container');
    const frame = el('div', 'slider-image-frame');
    lazyBg(frame, s.src);
    box.appendChild(frame);
    card.appendChild(box);
    card.appendChild(el('div', 'slider-prompt', '“' + s.prompt + '”'));
    const controls = el('div', 'slider-controls');
    let rail = null, hint = null;   // set after the control exists (its first update runs inside makeControl)
    const ctrl = makeControl('', s.n, 0, function (v) {
      showStripFrame(frame, s.n, v);
      placeHint();
    }, null, ['Subtle', 'Strong']);
    controls.appendChild(ctrl.el);
    card.appendChild(controls);

    // pulsing ring + chevrons + bubble that follow the thumb (only shown on the middle card)
    rail = ctrl.el.querySelector('.pp-rail');
    if (!autoplay) { ctrl.set(s.start || 0); return card; }
    hint = el('div', 'pp-hint',
      '<span class="pp-hint-bubble"><i class="fas fa-hand-pointer"></i> Take control</span>' +
      '<span class="pp-hint-chev l">&lsaquo;</span><span class="pp-hint-ring"></span><span class="pp-hint-chev r">&rsaquo;</span>');
    rail.appendChild(hint);
    function placeHint() {
      if (!rail || !hint) return;
      const w = rail.clientWidth, v = +ctrl.input.value, max = +ctrl.input.max || 1;
      hint.style.left = (10 + (v / max) * Math.max(0, w - 20)) + 'px';   // 20px thumb
    }

    const auto = {
      card: card, s: s,
      i: Math.floor(Math.random() * s.n),
      dir: Math.random() < 0.5 ? -1 : 1,
      step: 85 + Math.random() * 40,      // ms per frame, desynced across cards
      hold: 0, acc: 0,
      tick: function (dt) {
        if (s._touched) return;
        if (this.hold > 0) { this.hold -= dt; return; }
        this.acc += dt;
        while (this.acc >= this.step) {
          this.acc -= this.step;
          this.i = Math.max(0, Math.min(s.n - 1, this.i + this.dir));
          ctrl.set(this.i);
          // reached an end: stay on the end frame for a moment, then reverse
          if (this.i === 0 || this.i === s.n - 1) {
            this.dir = this.i === 0 ? 1 : -1; this.hold = 900; this.acc = 0; break;
          }
        }
      },
      showHint: function (on) { card.classList.toggle('pp-hinting', on && !teaserTouched); if (on) placeHint(); }
    };
    ctrl.set(s._touched ? +(s._v || 0) : auto.i);
    function take() {
      if (!s._touched) { s._touched = true; card.classList.add('pp-manual'); }
      if (!teaserTouched) {
        teaserTouched = true;
        document.querySelectorAll('.pp-teaser-card.pp-hinting').forEach(function (c) { c.classList.remove('pp-hinting'); });
      }
    }
    ctrl.el.addEventListener('pointerdown', take);
    ctrl.el.addEventListener('keydown', take);
    ctrl.input.addEventListener('input', function () { s._v = ctrl.input.value; });
    if (s._touched) card.classList.add('pp-manual');
    card._auto = auto;
    window.addEventListener('resize', placeHint);
    return card;
  }

  function teaserOnPage(pageEl) {
    teaserActive = Array.prototype.map.call(pageEl.children, function (c) { return c._auto; }).filter(Boolean);
    document.querySelectorAll('.pp-teaser-card.pp-hinting').forEach(function (c) { c.classList.remove('pp-hinting'); });
    const mid = teaserActive[Math.floor((teaserActive.length - 1) / 2)];
    if (mid) requestAnimationFrame(function () { mid.showHint(true); });
  }

  function startTeaserLoop(container) {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { teaserVisible = es[0].isIntersecting; }, { threshold: 0.15 })
        .observe(container);
    }
    if (REDUCED) return;
    let last = performance.now();
    (function loop(now) {
      const dt = Math.min(100, now - last); last = now;
      if (teaserVisible && !document.hidden) teaserActive.forEach(function (a) { a.tick(dt); });
      requestAnimationFrame(loop);
    })(last);
  }

  // ---------- 2-D grid slider card ----------
  function gridCard(s) {
    const card = el('div', 'slider-contrabble-item slider-2d-card');
    const box = el('div', 'slider-image-container');
    const frame = el('div', 'slider-image-frame');
    lazyBg(frame, s.src);
    box.appendChild(frame);
    card.appendChild(box);
    card.appendChild(el('div', 'slider-prompt slider-2d-prompt',
      '<span style="color:' + s.x.color + '">“' + s.x.prompt + '”</span>' +
      '<span class="pp-and">and</span>' +
      '<span style="color:' + s.y.color + '">“' + s.y.prompt + '”</span>'));
    let row = 0, col = 0;
    function draw() { showGridFrame(frame, s.n, row, col); }
    const controls = el('div', 'slider-controls');
    controls.appendChild(makeControl(s.x.label, s.n, 0, function (v) { col = v; draw(); }, s.x.color).el);
    controls.appendChild(makeControl(s.y.label, s.n, 0, function (v) { row = v; draw(); }, s.y.color).el);
    card.appendChild(controls);
    return card;
  }

  // ---------- region (mask) slider card: fixed region on the left, slider on the right ----------
  function maskCard(s) {
    const n = s.n;               // total tiles in sprite (tile 0 = region overlay)
    const frames = n - 1;        // slider frames = tiles 1..n-1
    const card = el('div', 'slider-contrabble-item pp-mask-card');
    const pair = el('div', 'pp-mask-pair');
    const left = el('div', 'pp-mask-col');
    const right = el('div', 'pp-mask-col');
    const lbox = el('div', 'slider-image-container'); const lframe = el('div', 'slider-image-frame');
    const rbox = el('div', 'slider-image-container'); const rframe = el('div', 'slider-image-frame');
    [lbox, rbox].forEach(function (b) { if (s.aspect) b.style.aspectRatio = s.aspect; });
    lazyBg(lframe, s.src); lazyBg(rframe, s.src);
    showStripFrame(lframe, n, 0);
    lbox.appendChild(lframe); rbox.appendChild(rframe);
    left.appendChild(lbox); left.appendChild(el('div', 'pp-mask-tag', '<i class="fas fa-draw-polygon"></i> Region'));
    right.appendChild(rbox); right.appendChild(el('div', 'pp-mask-tag', '<i class="fas fa-sliders-h"></i> Edit'));
    pair.appendChild(left); pair.appendChild(right);
    card.appendChild(pair);
    card.appendChild(el('div', 'slider-prompt', '“' + s.prompt + '”'));
    const controls = el('div', 'slider-controls');
    controls.appendChild(makeControl('Strength', frames, 0, function (v) { showStripFrame(rframe, n, v + 1); }).el);
    card.appendChild(controls);
    return card;
  }

  function mount(id, items, render, perDesktop, onPage, startPage) {
    const c = document.getElementById(id);
    if (!c || !items || !items.length) return null;
    return new PagedGallery(c, items, { renderItem: render, perPage: perPageResponsive(perDesktop),
                                        onPage: onPage, startPage: startPage });
  }

  // tabs: [data-tab-group] buttons with data-tab="<panel id>"; a panel's gallery is built on first show
  function setupTabs(group, builders) {
    const btns = document.querySelectorAll('[data-tab-group="' + group + '"] [data-tab]');
    const built = {};
    function show(id) {
      btns.forEach(function (b) {
        const on = b.dataset.tab === id;
        b.classList.toggle('active', on); b.setAttribute('aria-selected', on);
        document.getElementById(b.dataset.tab).hidden = !on;
      });
      if (!built[id] && builders[id]) { built[id] = true; builders[id](); }
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.tab); }); });
    if (btns.length) show(btns[0].dataset.tab);
  }

  document.addEventListener('DOMContentLoaded', function () {
    const D = window.SLIDER_DATA || {};
    if (mount('teaserSliders', D.teaser, teaserCard, 3, teaserOnPage)) {
      startTeaserLoop(document.getElementById('teaserSliders'));
    }
    // single sliders: generated demos (same set as the teaser, opening on page 2) | paper Fig. 12
    setupTabs('single', {
      tabDemos: function () {
        const items = (D.teaser || []).map(function (o) { return Object.assign({}, o); });
        mount('results1dDemos', items, resultCard, 3, null, 1);
      },
      tabPaper: function () { mount('results1d', D.results1d, resultCard, 3); }
    });
    mount('results2d', D.results2d, gridCard, 2);
    mount('resultsMask', D.resultsMask, maskCard, 2);

    // collapsible algorithm
    const btn = document.getElementById('algoToggle');
    const panel = document.getElementById('algoPanel');
    if (btn && panel) {
      btn.addEventListener('click', function () {
        const open = panel.classList.toggle('open');
        btn.setAttribute('aria-expanded', open);
        btn.querySelector('span').textContent = open ? 'Hide training algorithm' : 'Show full training algorithm';
      });
    }
  });
})();
