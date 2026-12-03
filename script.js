/* =====================================================================
   FULLSTEAM — script.js
   Zero dependencies. Sections:
   0 Config (form, projects, IMAGE FILE NAMES) · 1 Helpers
   2 Train rig (engine, rods, cars) · 3 Header · 4 Board clock
   5 Scroll reveal · 6 Hero train · 7 Freight-yard carousel
   8 Full-screen viewer · 9 Quote form · 10 Image check · 11 Boot
   ===================================================================== */
(() => {
  'use strict';

  /* ---------- 0. CONFIG ---------- */

  // Quote form: set the endpoint to wire it up.
  const FORM_CONFIG = {
    // Formspree:  'https://formspree.io/f/xxxxxxx'
    // Web3Forms:  'https://api.web3forms.com/submit'  (also add access_key below)
    // Leave empty for demo mode: the form validates and shows the confirmation
    // state, and logs the payload to the console without sending anything.
    endpoint: '',
    extraFields: {
      // access_key: 'YOUR_WEB3FORMS_ACCESS_KEY',
      // subject: 'New Fullsteam quote request',
    },
  };

  // ---- IMAGE FILES ----------------------------------------------------
  // Every picture lives in the images/ folder. To rename a file, change the
  // name on the RIGHT only. Names are case-sensitive on most web hosts
  // (GitHub Pages included), so "Tender.webp" is not "tender.webp".
  // The sizes below are what the rig math expects: keep each file's pixel
  // size and canvas the same. If a name is wrong, the browser console says
  // exactly which file it couldn't load.
  const ASSETS = 'images/';
  const IMAGES = {
    // engine
    locoBody:    'loco-body.webp',    // 5938 × 2666  engine body only (no wheels, no rods)
    ponyWheel:   'wheel-pony.webp',   //  472 ×  472  small front wheel
    driverWheel: 'wheel-driver.webp', //  703 ×  703  big drive wheel (used 3×)
    pistonRod:   'rod-piston.webp',   // 1334 ×  144  rod that slides out of the cylinder
    couplingRod: 'rod-coupling.webp', // 1925 ×   91  bar linking the three drive wheels
    mainRod:     'rod-main.webp',     //  744 ×  162  rod to the middle drive wheel
    // cars (bodies only, no wheels)
    tender:      'tender.webp',       // 4466 × 2047  car right behind the engine
    log:         'log.webp',          // 4466 × 2047  log car
    passenger:   'passenger.webp',    // 4466 × 2047  passenger car
    freight:     'freight.webp',      // 4466 × 2047  freight car
    website:     'website.webp',      // 4466 × 2047  car that carries a portfolio site
    carWheel:    'wheel-car.webp',    //  472 ×  472  car wheel (4 per car)
    // scenery + brand
    background:  'mountains.webp',    // any size; must tile seamlessly left-to-right
    logo:        'logo.png',          // nav icon + favicon (used in index.html)
  };

  // Portfolio cars. A project with a `url` gets a live embed on its car and a
  // full-screen viewer. A project with an empty `url` gets a lettered
  // "arriving soon" plate. Add the URL later and it switches over by itself.
  const PROJECTS = [
    {
      id: 'aca',
      title: 'Assetto Corsa Accelerator',
      short: '(ACA)',
      tags: ['Dark UI', 'Automotive', 'Web App'],
      desc: 'Sleek, high-contrast dark-mode automotive performance platform with sharp telemetry-inspired visuals.',
      url: 'https://assetocorsaaccelerator.github.io/',
    },
    {
      id: 'rods',
      title: 'Chad’s Custom Fishing Rods',
      tags: ['Light UI', 'E-Commerce', 'Custom Builder'],
      desc: 'Bright, clean light-mode storefront and interactive custom rod configurator showcasing craft and retail versatility.',
      url: '', // TODO: add the live URL
    },
    {
      id: 'cpb',
      title: 'CPB Website',
      tags: ['Custom Brand', 'Responsive', 'Managed'],
      desc: 'Clean, modern custom business site built from scratch for speed and lead conversion.',
      url: '', // TODO: add the live URL
    },
    {
      id: 'portfolio',
      title: 'Personal Engineering & Design Portfolio',
      tags: ['Software', 'CAD', '3D Printing & Hardware'],
      desc: 'Technical showcase highlighting software engineering, CAD modeling, 3D printing, and hardware builds.',
      url: 'https://condolentfire10.github.io/DevonShunn.github.io/',
    },
  ];

  /* ---------- 1. HELPERS ---------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const TAU = Math.PI * 2;
  const px = (n) => n + 'px';

  function make(tag, cls, css) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (css) Object.assign(e.style, css);
    return e;
  }

  function picture(file, w, h, css) {
    const i = new Image();
    i.src = ASSETS + file;
    i.alt = '';
    i.width = w;
    i.height = h;
    i.draggable = false;
    i.decoding = 'async';
    Object.assign(i.style, { width: px(w), height: px(h) }, css);
    return i;
  }

  /* ---------- 2. TRAIN RIG ----------
     Everything below is measured in the native pixel space of the artwork
     (the locomotive file is 5938 px wide). The finished train is scaled down
     with a single CSS transform, so every position here is exact.
     (That is why the images must keep the original pixel sizes: these numbers
     are positions inside the artwork.)

     Rig layers, back to front:
       body → pony wheel + 3 drivers → piston rod (clipped to the cylinder face)
       → coupling rod → main rod
     Kinematics (real, not faked):
       • each crank pin rides a circle of radius R about its axle
       • the coupling rod stays level and just translates between the pins on
         drivers 1 and 3 (a parallelogram linkage)
       • the crosshead slides along a straight guide line through axle 2 and the
         main rod (fixed length) joins it to the crank pin on driver 2
       • the piston rod slides out of the cylinder with the crosshead */
  const RIG = {
    locoW: 5938, locoH: 2800, bodyH: 2666, ground: 2768,
    driver: { r: 351.5, spacing: 909.3, cx2: 3221, cy: 2417, crank: 160 },
    pony: { x: 815, y: 2531, r: 236 },
    cylinderFace: 1884,
    guideAngle: 9.2 * Math.PI / 180,   // slide-bar line, descending to the right
    couplingPin: { l: { x: 48.4, y: 43.9 } },                  // inside rod-coupling art
    mainRod: { w: 744, h: 162, pin: { x: 31.4, y: 29.6 }, len: 688.9, axis: Math.atan2(102.4, 681.3) },
    piston: { w: 1334, h: 144, pin: { x: 1314.4, y: 124.8 }, axis: 4.7 * Math.PI / 180 },
    firstCarX: 5800,   // where the first car sits behind the engine
    couple: 141,       // how far neighbouring cars overlap at the buffers
  };

  // One entry per kind of car. Every kind starts with the same measurements
  // (your original car art). If a car's art is a different size, or its wheels
  // sit somewhere else, override just those numbers on that car.
  //   bogieX    centre x of each wheel pair, inside the car art
  //   wheelGap  centre-to-centre distance of the two wheels in a pair
  //   panel     (website only) where the live site shows through the car
  const CAR_BASE = { w: 4466, h: 2047, dy: 398, bogieX: [560, 3861], wheelGap: 500, wheelR: 236, wheelY: 2532 };
  const CARS = {
    tender:    { ...CAR_BASE, image: IMAGES.tender },
    log:       { ...CAR_BASE, image: IMAGES.log },
    passenger: { ...CAR_BASE, image: IMAGES.passenger },
    freight:   { ...CAR_BASE, image: IMAGES.freight },
    website:   { ...CAR_BASE, image: IMAGES.website, panel: { x: 463, y: 881 + 398, w: 3458, h: 694 } },
  };
  // Cars that can appear between the website cars in the carousel.
  const FILLERS = ['log', 'passenger', 'freight'];

  function buildLoco() {
    const D = RIG.driver;
    const root = make('div', 'loco', { width: px(RIG.locoW), height: px(RIG.locoH) });
    root.appendChild(picture(IMAGES.locoBody, RIG.locoW, RIG.bodyH, { left: 0, top: 0 }));

    const pony = picture(IMAGES.ponyWheel, RIG.pony.r * 2, RIG.pony.r * 2, {
      left: px(RIG.pony.x - RIG.pony.r), top: px(RIG.pony.y - RIG.pony.r),
    });
    root.appendChild(pony);

    const axles = [D.cx2 - D.spacing, D.cx2, D.cx2 + D.spacing];
    const drivers = axles.map((cx) => {
      const w = picture(IMAGES.driverWheel, D.r * 2, D.r * 2, {
        left: px(cx - D.r), top: px(D.cy - D.r),
      });
      root.appendChild(w);
      return w;
    });

    // Piston rod lives in a wrapper that starts at the cylinder's right face,
    // so it emerges from the cylinder instead of drawing over it.
    const clip = make('div', 'rig__clip', {
      left: px(RIG.cylinderFace), top: '0px', width: px(RIG.locoW - RIG.cylinderFace), height: px(RIG.locoH),
    });
    const piston = picture(IMAGES.pistonRod, RIG.piston.w, RIG.piston.h, {
      left: 0, top: 0, transformOrigin: `${RIG.piston.pin.x}px ${RIG.piston.pin.y}px`,
    });
    clip.appendChild(piston);
    root.appendChild(clip);

    const coupling = picture(IMAGES.couplingRod, 1925, 91, { left: 0, top: 0 });
    root.appendChild(coupling);

    const main = picture(IMAGES.mainRod, RIG.mainRod.w, RIG.mainRod.h, {
      left: 0, top: 0, transformOrigin: `${RIG.mainRod.pin.x}px ${RIG.mainRod.pin.y}px`,
    });
    root.appendChild(main);

    [pony, ...drivers, piston, coupling, main].forEach((n) => { n.style.willChange = 'transform'; });

    /* d = distance the train has travelled forward (to the left), in native px. */
    function set(d) {
      const phi = -(d / D.r) % TAU;              // forward travel turns wheels counter-clockwise
      const spin = `rotate(${phi}rad)`;
      drivers.forEach((w) => { w.style.transform = spin; });
      pony.style.transform = `rotate(${-(d / RIG.pony.r) % TAU}rad)`;

      // crank pin offset from an axle (phi = 0 puts the pin straight up, opposite the counterweight)
      const vx = Math.sin(phi);
      const vy = -Math.cos(phi);
      const R = D.crank;

      // coupling rod: pure translation, pinned to drivers 1 and 3
      const p1x = axles[0] + R * vx;
      const p1y = D.cy + R * vy;
      coupling.style.transform =
        `translate3d(${p1x - RIG.couplingPin.l.x}px,${p1y - RIG.couplingPin.l.y}px,0)`;

      // crosshead on the guide line through axle 2: |X - pin| = main-rod length
      const A = RIG.guideAngle;
      const ux = -Math.cos(A);
      const uy = -Math.sin(A);
      const uv = ux * vx + uy * vy;
      const L = RIG.mainRod.len;
      const s = R * uv + Math.sqrt(R * R * uv * uv - R * R + L * L);
      const xx = D.cx2 + s * ux;
      const xy = D.cy + s * uy;
      const pxx = D.cx2 + R * vx;
      const pyy = D.cy + R * vy;

      const theta = Math.atan2(pyy - xy, pxx - xx);
      main.style.transform =
        `translate3d(${xx - RIG.mainRod.pin.x}px,${xy - RIG.mainRod.pin.y}px,0) rotate(${theta - RIG.mainRod.axis}rad)`;
      piston.style.transform =
        `translate3d(${xx - RIG.cylinderFace - RIG.piston.pin.x}px,${xy - RIG.piston.pin.y}px,0) rotate(${A - RIG.piston.axis}rad)`;
    }
    set(0);
    return { root, set };
  }

  /* A car of one kind: 'tender', 'log', 'passenger', 'freight' or 'website'.
     Every car has two bogies with two wheels each:

        [___________________]
         oo               oo

     Only 'website' cars have a panel, which is where a live site (or the
     "arriving soon" plate) shows. `plate` is { top, main, no } lettering for
     that panel, or null. */
  function buildCar(kind, plate) {
    const C = CARS[kind];
    const root = make('div', 'car car--' + kind, { width: px(C.w), height: px(RIG.locoH) });
    root.appendChild(picture(C.image, C.w, C.h, { left: 0, top: px(C.dy) }));

    // two wheels per bogie, one bogie near each end of the car
    const half = Math.max(C.wheelGap, C.wheelR * 2 + 8) / 2;
    const wheelXs = C.bogieX.flatMap((bx) => [bx - half, bx + half]);
    const wheels = wheelXs.map((wx) => {
      const w = picture(IMAGES.carWheel, C.wheelR * 2, C.wheelR * 2, {
        left: px(wx - C.wheelR), top: px(C.wheelY - C.wheelR),
      });
      w.style.willChange = 'transform';
      root.appendChild(w);
      return w;
    });

    let panel = null;
    if (C.panel) {
      panel = make('div', 'panel', {
        left: px(C.panel.x), top: px(C.panel.y), width: px(C.panel.w), height: px(C.panel.h),
      });
      if (plate) {
        const p = make('div', 'plate');
        const a = make('span', 'plate__top'); a.textContent = plate.top;
        const b = make('span', 'plate__main'); b.textContent = plate.main;
        const c = make('span', 'plate__no'); c.textContent = plate.no;
        if (plate.mainSize) b.style.fontSize = px(plate.mainSize);
        p.append(a, b, c);
        panel.appendChild(p);
      }
      root.appendChild(panel);
    }

    function set(d) {
      const t = `rotate(${-(d / C.wheelR) % TAU}rad)`;
      wheels.forEach((w) => { w.style.transform = t; });
    }
    set(0);
    return { root, panel, set, w: C.w, kind };
  }

  /* ---------- 3. HEADER ---------- */
  function initHeader() {
    const header = $('#site-header');
    if (!header) return;
    let ticking = false;
    const update = () => {
      header.classList.toggle('is-stuck', window.scrollY > 12);
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---------- 4. DEPARTURE-BOARD CLOCK ---------- */
  function initClock() {
    const clock = $('#board-clock');
    if (!clock) return;
    const tick = () => {
      const d = new Date();
      clock.textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      clock.dateTime = d.toISOString();
    };
    tick();
    setInterval(tick, 15000);
  }

  /* ---------- 5. SCROLL REVEAL ---------- */
  function initReveal() {
    const items = $$('.reveal');
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    items.forEach((el) => io.observe(el));
  }

  /* ---------- 6. HERO TRAINS ----------
     Two trains share the hero rail and take turns: the passenger train
     crosses right-to-left, then the log train comes back left-to-right (the
     same artwork, mirrored). Position is a CSS animation (compositor-driven,
     see train.css); the wheels and rods are turned from here at the speed
     each train is actually travelling. */
  const HERO_PASS_SECONDS = 46;   // one crossing; must match the 92 s cycle in train.css

  function buildHeroTrain(host, carKind, mirrored) {
    const strip = make('div', 'rigstrip');
    const loco = buildLoco();
    strip.appendChild(loco.root);

    // engine, its tender, then three cars
    const kinds = ['tender', carKind, carKind, carKind];
    const cars = [];
    let x = RIG.firstCarX;
    kinds.forEach((kind) => {
      const c = buildCar(kind, null);
      c.root.style.left = px(x);
      strip.appendChild(c.root);
      cars.push(c);
      x += c.w - RIG.couple;
    });
    const total = x + RIG.couple;
    strip.style.width = px(total);
    strip.style.height = px(RIG.locoH);
    host.appendChild(strip);

    // scales the train to the screen; returns its speed in native px per second
    const fit = (k) => {
      strip.style.transform = mirrored
        ? `translateX(${total * k}px) scale(${-k}, ${k})`
        : `scale(${k})`;
      strip.style.bottom = px(-32 * k);
      host.style.width = px(total * k);
      host.style.height = px(RIG.locoH * k);
      return (window.innerWidth + 1.1 * total * k) / HERO_PASS_SECONDS / k;
    };
    const paint = (d) => { loco.set(d); cars.forEach((c) => c.set(d)); };
    return { fit, paint };
  }

  function initHeroTrain() {
    const hero = $('#top');
    const hostA = $('#hero-train');
    const hostB = $('#hero-train-2');
    if (!hero || !hostA) return;

    const trains = [buildHeroTrain(hostA, 'passenger', false)];
    if (hostB) trains.push(buildHeroTrain(hostB, 'log', true));

    let speeds = [];
    const fit = () => {
      const k = window.innerWidth < 640 ? 0.026 : window.innerWidth < 1100 ? 0.033 : 0.04;
      speeds = trains.map((t) => t.fit(k));
    };
    fit();
    window.addEventListener('resize', fit, { passive: true });

    const paintAll = (secs) => trains.forEach((t, i) => t.paint(secs * speeds[i]));
    paintAll(0);
    if (reduceMotion.matches) return;

    let visible = true;
    let raf = 0;
    const t0 = performance.now();
    const frame = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      paintAll((now - t0) / 1000);
      raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }, { threshold: 0 }).observe(hero);
    }
    document.addEventListener('visibilitychange', kick);
    kick();
  }

  /* ---------- 7. FREIGHT-YARD CAROUSEL ----------
     One long train: engine, then freight cars. The portfolio cars are spaced
     with one or two plain cars between them. The "camera" pans along the
     train, so nothing ever overlaps. Wheels and rods turn with the distance
     travelled, and reverse when you go back. */
  let openViewer = () => {};

  function initYard() {
    const stage = $('#stage');
    const consist = $('#consist');
    const mountains = $('#mountains');
    const infoWrap = $('#info');
    if (!stage || !consist) return;

    const BED = 64;                 // gravel bed height in CSS px
    const sitesTotal = PROJECTS.length;

    /* -- build the consist -- */
    const loco = buildLoco();
    consist.appendChild(loco.root);

    const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

    const cars = [];                // { api, x, project? }
    const stops = [{ x: RIG.locoW / 2, project: null, car: null }];

    let nextX = RIG.firstCarX;
    const addCar = (kind, plate, project) => {
      const api = buildCar(kind, plate);
      const x = nextX;
      api.root.style.left = px(x);
      consist.appendChild(api.root);
      nextX += api.w - RIG.couple;
      const entry = { api, x, project };
      cars.push(entry);
      return entry;
    };

    // a random filler car, never the same kind twice in a row
    let lastFiller = '';
    const pickFiller = () => {
      const options = FILLERS.filter((f) => f !== lastFiller);
      lastFiller = options[rand(0, options.length - 1)];
      return lastFiller;
    };

    // the tender always sits right behind the engine, then 1–2 filler cars
    addCar('tender', null);
    for (let i = 0, n = rand(1, 2); i < n; i++) addCar(pickFiller(), null);

    PROJECTS.forEach((p, idx) => {
      // website cars with a live URL get an embed; the others get an "arriving soon" plate
      const plate = p.url ? null : {
        top: 'ARRIVING SOON',
        main: p.title.toUpperCase(),
        no: 'FULLSTEAM',
        mainSize: p.title.length > 22 ? 150 : 190,
      };
      const entry = addCar('website', plate, p);
      stops.push({ x: entry.x + CARS.website.panel.x + CARS.website.panel.w / 2, project: p, car: entry });
      // one or two filler cars before the next website car (and one at the very end)
      const gap = idx === sitesTotal - 1 ? 1 : rand(1, 2);
      for (let g = 0; g < gap; g++) addCar(pickFiller(), null);
    });

    const totalW = nextX + RIG.couple + 400;
    consist.style.width = px(totalW);
    consist.style.height = px(RIG.locoH);

    /* -- live embeds on the portfolio cars -- */
    const PREVIEW_W = 1280;
    const previewScale = CARS.website.panel.w / PREVIEW_W;
    const previewH = CARS.website.panel.h / previewScale;
    let embedsLoaded = false;

    stops.forEach((s, i) => {
      if (!s.project || !s.project.url) return;
      const panel = s.car.api.panel;
      const wrap = make('div', 'embed');
      const frame = document.createElement('iframe');
      frame.className = 'embed__frame';
      frame.title = s.project.title + ' (live preview)';
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
      frame.style.width = px(PREVIEW_W);
      frame.style.height = px(previewH);
      frame.style.transform = `scale(${previewScale})`;
      wrap.appendChild(frame);
      panel.appendChild(wrap);
      s.frame = frame;

      const btn = make('button', 'car__open');
      btn.type = 'button';
      btn.setAttribute('aria-label', `Open ${s.project.title} full screen`);
      btn.title = 'Click to open full screen';
      btn.tabIndex = -1;
      btn.addEventListener('click', () => {
        if (dragMoved) return;
        if (stop !== i) goTo(i); else openViewer(s);
      });
      panel.appendChild(btn);
      s.button = btn;
    });

    function loadEmbeds() {
      if (embedsLoaded) return;
      embedsLoaded = true;
      stops.forEach((s) => { if (s.frame) s.frame.src = s.project.url; });
    }
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { loadEmbeds(); io.disconnect(); }
      }, { rootMargin: '700px 0px' });
      io.observe(stage);
    } else {
      loadEmbeds();
    }

    /* -- details panel -- */
    const panels = stops.map((s) => {
      const box = make('div', 'info');
      box.hidden = true;
      const h = document.createElement('h3');
      const tags = make('ul', 'tags');
      const p = document.createElement('p');
      const actions = make('div', 'info__actions');
      if (!s.project) {
        h.textContent = 'Fullsteam Engine No. 1';
        ['Hand-coded', 'Fully managed'].forEach((t) => { const li = document.createElement('li'); li.textContent = t; tags.appendChild(li); });
        p.textContent = 'Every site on this line is pulled by the same engine. Press Next Train to start the ride.';
      } else {
        h.textContent = s.project.title;
        if (s.project.short) { const sm = document.createElement('small'); sm.textContent = ' ' + s.project.short; h.appendChild(sm); }
        s.project.tags.forEach((t) => { const li = document.createElement('li'); li.textContent = t; tags.appendChild(li); });
        p.textContent = s.project.desc;
        if (s.project.url) {
          const full = make('button', 'btn btn--ink'); full.type = 'button'; full.textContent = 'Open full screen ⤢';
          full.addEventListener('click', () => openViewer(s));
          const live = make('a', 'btn btn--ghost'); live.href = s.project.url; live.target = '_blank'; live.rel = 'noopener noreferrer'; live.textContent = 'View Live Site ↗';
          actions.append(full, live);
        } else {
          const soon = make('span', 'info__soon'); soon.textContent = 'Live site arriving soon';
          actions.appendChild(soon);
        }
      }
      box.append(h, tags, p);
      if (actions.childNodes.length) box.appendChild(actions);
      infoWrap.appendChild(box);
      return box;
    });

    /* -- camera -- */
    const nextBtn = $('#next');
    const prevBtn = $('#prev');
    const pills = $$('.pill');
    const counter = $('#counter-current');
    const pad = (n) => String(n).padStart(2, '0');

    let stop = 0;
    let cam = stops[0].x;
    let k = 0.2;
    let stageW = stage.clientWidth;
    let pairW = 1000;
    let bgAspect = 4000 / 507;      // width ÷ height of the background; replaced by the real value once it loads
    let raf = 0;
    let dragMoved = false;

    // Background: the image name comes from IMAGES.background. Its real
    // proportions are read after it loads, so any size of image tiles correctly.
    if (mountains) {
      mountains.style.backgroundImage = `url("${ASSETS + IMAGES.background}")`;
      const bg = new Image();
      bg.onload = () => {
        if (bg.naturalWidth && bg.naturalHeight) {
          bgAspect = bg.naturalWidth / bg.naturalHeight;
          fit();
        }
      };
      bg.src = ASSETS + IMAGES.background;
    }

    function paint(x) {
      cam = x;
      consist.style.transform = `translate3d(${stageW / 2 - x * k}px,0,0) scale(${k})`;
      loco.set(x);
      cars.forEach((c) => c.api.set(x));
      if (mountains) mountains.style.transform = `translate3d(${-((x * k * 0.1) % pairW)}px,0,0)`;
    }

    function fit() {
      stageW = stage.clientWidth;
      const carW = clamp(stageW * 0.8, 300, 900);
      k = carW / CARS.website.w;
      const h = Math.ceil(RIG.locoH * k + BED + 18);
      stage.style.height = px(h);
      consist.style.bottom = px(BED - 6 - 32 * k);
      if (mountains) {
        const mh = Math.round(Math.min(h * 0.72, 420));
        pairW = bgAspect * mh;
        mountains.style.height = px(mh);
        mountains.style.width = px(stageW + pairW);
        mountains.style.backgroundSize = `${pairW}px ${mh}px`;
      }
      paint(raf ? cam : stops[stop].x);
    }

    function updateUI() {
      panels.forEach((box, i) => {
        const show = i === stop;
        if (box.hidden === show) { box.hidden = !show; if (show) { box.style.animation = 'none'; void box.offsetWidth; box.style.animation = ''; } }
      });
      pills.forEach((p, i) => {
        if (i + 1 === stop) p.setAttribute('aria-current', 'true'); else p.removeAttribute('aria-current');
      });
      if (counter) counter.textContent = pad(stop);
      if (prevBtn) prevBtn.disabled = stop === 0;
      if (nextBtn) nextBtn.disabled = stop === stops.length - 1;
      stops.forEach((s, i) => { if (s.button) s.button.tabIndex = i === stop ? 0 : -1; });
      stage.classList.toggle('at-site', !!(stops[stop].project && stops[stop].project.url));
    }

    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    function goTo(i, instant) {
      i = clamp(i, 0, stops.length - 1);
      if (i === stop && !instant) return;
      stop = i;
      updateUI();
      cancelAnimationFrame(raf);
      raf = 0;
      const from = cam;
      const to = stops[i].x;
      if (instant || reduceMotion.matches) { paint(to); return; }
      const dist = Math.abs(to - from);
      const dur = clamp(650 + (dist * k) / 2.3, 1100, 2400);
      const t0 = performance.now();
      stage.classList.add('is-moving');
      const step = (now) => {
        const p = clamp((now - t0) / dur, 0, 1);
        paint(from + (to - from) * ease(p));
        if (p < 1) raf = requestAnimationFrame(step);
        else { raf = 0; stage.classList.remove('is-moving'); }
      };
      raf = requestAnimationFrame(step);
    }

    nextBtn?.addEventListener('click', () => goTo(stop + 1));
    prevBtn?.addEventListener('click', () => goTo(stop - 1));
    pills.forEach((pill, i) => pill.addEventListener('click', () => goTo(i + 1)));

    // keyboard: arrows work while the yard is on screen (not while typing in the form)
    let inView = false;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: 0.35 }).observe(stage);
    } else {
      inView = true;
    }
    document.addEventListener('keydown', (e) => {
      if (!inView || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (document.body.classList.contains('viewer-open')) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(stop + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(stop - 1); }
    });

    // swipe (the stage uses touch-action: pan-y so vertical scroll still works)
    let sx = null;
    let sy = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      sx = e.clientX; sy = e.clientY; dragMoved = false;
    });
    stage.addEventListener('pointermove', (e) => {
      if (sx !== null && Math.abs(e.clientX - sx) > 10) dragMoved = true;
    });
    stage.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      sx = sy = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        dragMoved = true;
        if (dx < 0) goTo(stop + 1); else goTo(stop - 1);
      }
      setTimeout(() => { dragMoved = false; }, 0);
    });
    stage.addEventListener('pointercancel', () => { sx = sy = null; });

    let rz = 0;
    window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(fit); }, { passive: true });
    window.addEventListener('load', fit);

    fit();
    updateUI();

    // hooks for the viewer and for testing
    openViewer = (s) => viewer.open(s);
    window.__yard = { goTo, stops, paint, get stop() { return stop; } };
  }

  /* ---------- 8. FULL-SCREEN VIEWER ----------
     Click the active website car and the panel zooms to full screen. The
     viewer starts as a scaled-down, clipped copy sitting exactly over the car
     panel, then animates to fill the window. "Back" reverses it. */
  const viewer = (() => {
    const root = $('#viewer');
    const framesBox = $('#viewer-frames');
    const backBtn = $('#viewer-back');
    const outLink = $('#viewer-out');
    const frames = new Map();
    let current = null;
    let isOpen = false;
    let returnFocus = null;
    let hideTimer = 0;

    const ZOOM_MS = 650;

    function frameFor(project) {
      let f = frames.get(project.id);
      if (!f) {
        f = document.createElement('iframe');
        f.className = 'viewer__frame';
        f.title = project.title;
        f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
        f.hidden = true;
        f.src = project.url;
        framesBox.appendChild(f);
        frames.set(project.id, f);
      }
      return f;
    }

    // start from / return to the car panel's on-screen rectangle
    function zoomedOut(rect) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const s = Math.max(rect.width / vw, 0.01);
      const visible = Math.min(vh, rect.height / s);
      return {
        transform: `translate3d(${rect.left}px,${rect.top}px,0) scale(${s})`,
        clip: `inset(0px 0px ${Math.max(0, vh - visible)}px 0px round ${10 / s}px)`,
      };
    }

    function open(stopEntry) {
      if (!root || isOpen || !stopEntry || !stopEntry.project || !stopEntry.project.url) return;
      current = stopEntry;
      isOpen = true;
      returnFocus = stopEntry.button || document.activeElement;
      clearTimeout(hideTimer);

      frames.forEach((f) => { f.hidden = true; });
      frameFor(stopEntry.project).hidden = false;
      outLink.href = stopEntry.project.url;
      root.setAttribute('aria-label', stopEntry.project.title);

      const rect = stopEntry.car.api.panel.getBoundingClientRect();
      const from = zoomedOut(rect);
      root.style.transition = 'none';
      root.classList.remove('is-open');
      root.style.transform = from.transform;
      root.style.clipPath = from.clip;
      root.hidden = false;
      void root.offsetWidth;

      document.documentElement.classList.add('viewer-open');
      document.body.classList.add('viewer-open');
      $$('header.site-header, main, footer.site-footer').forEach((n) => { n.inert = true; });

      root.style.transition = reduceMotion.matches ? 'none' : '';
      root.style.transform = 'translate3d(0,0,0) scale(1)';
      root.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
      root.classList.add('is-open');
      backBtn.focus({ preventScroll: true });
      try { history.pushState({ fsViewer: true }, ''); } catch (_) { /* ignore */ }
    }

    function finishClose() {
      root.hidden = true;
      root.style.transform = '';
      root.style.clipPath = '';
      root.classList.remove('is-open');
    }

    function close(fromPop) {
      if (!isOpen) return;
      isOpen = false;
      $$('header.site-header, main, footer.site-footer').forEach((n) => { n.inert = false; });
      document.documentElement.classList.remove('viewer-open');
      document.body.classList.remove('viewer-open');

      const rect = current.car.api.panel.getBoundingClientRect();
      const to = zoomedOut(rect);
      root.classList.remove('is-open');
      root.style.transition = reduceMotion.matches ? 'none' : '';
      root.style.transform = to.transform;
      root.style.clipPath = to.clip;
      hideTimer = setTimeout(finishClose, reduceMotion.matches ? 0 : ZOOM_MS + 60);
      if (returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
      if (!fromPop) {
        try { if (history.state && history.state.fsViewer) history.back(); } catch (_) { /* ignore */ }
      }
    }

    backBtn?.addEventListener('click', () => close(false));
    document.addEventListener('keydown', (e) => { if (isOpen && e.key === 'Escape') { e.preventDefault(); close(false); } });
    window.addEventListener('popstate', () => { if (isOpen) close(true); });

    return { open, close, frameFor };
  })();

  /* ---------- 9. QUOTE FORM ---------- */
  function initForm() {
    const form = $('#quote-form');
    if (!form) return;

    const success = $('#quote-success');
    const status = $('#form-status');
    const submitBtn = $('#submit-btn');
    const label = $('.btn__label', submitBtn);
    const idleLabel = label.textContent;

    // Field-level rules → return an error message, or '' when valid
    const rules = {
      name: (v) => (v.trim() ? '' : 'Please tell us your name.'),
      business: (v) => (v.trim() ? '' : 'Please enter your business name.'),
      email: (v) => {
        v = v.trim();
        if (!v) return 'Please enter your email address.';
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'That email doesn’t look quite right.';
      },
      website: (v) => {
        v = v.trim();
        if (!v) return ''; // optional
        return /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v) ? '' : 'Try a format like yourbusiness.com';
      },
    };

    function validateField(input) {
      const msg = rules[input.name](input.value);
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      const err = $('#err-' + input.name);
      if (err) err.textContent = msg;
      return !msg;
    }

    Object.keys(rules).forEach((name) => {
      const input = form.elements[name];
      input.addEventListener('blur', () => { if (input.value || input.required) validateField(input); });
      input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true') validateField(input); });
    });

    function setBusy(isBusy) {
      submitBtn.disabled = isBusy;
      submitBtn.setAttribute('aria-busy', String(isBusy));
      label.textContent = isBusy ? 'Sending…' : idleLabel;
    }

    function showStatus(msg) {
      status.textContent = msg;
      status.hidden = !msg;
    }

    function showSuccess() {
      form.hidden = true;
      success.hidden = false;
      success.focus({ preventScroll: true });
      success.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' });
    }

    // Swap this for your own logic if you're not using Formspree / Web3Forms
    async function send(data) {
      if (!FORM_CONFIG.endpoint) {
        await new Promise((r) => setTimeout(r, 700));
        console.info('[Fullsteam] Demo mode — set FORM_CONFIG.endpoint in script.js. Payload:', data);
        return;
      }
      const res = await fetch(FORM_CONFIG.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...FORM_CONFIG.extraFields, ...data }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      let json = null;
      try { json = await res.json(); } catch (_) { /* some endpoints return no body */ }
      if (json && json.success === false) throw new Error(json.message || 'Submission rejected');
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      showStatus('');

      // Honeypot tripped → quietly pretend it worked
      if (form.elements._gotcha.value) { showSuccess(); return; }

      let firstInvalid = null;
      Object.keys(rules).forEach((name) => {
        const input = form.elements[name];
        if (!validateField(input) && !firstInvalid) firstInvalid = input;
      });
      if (firstInvalid) { firstInvalid.focus(); return; }

      const need = form.querySelector('input[name="need"]:checked');
      const payload = {
        name: form.elements.name.value.trim(),
        business: form.elements.business.value.trim(),
        email: form.elements.email.value.trim(),
        website: form.elements.website.value.trim(),
        need: need ? need.value : '',
        notes: form.elements.notes.value.trim(),
      };

      setBusy(true);
      try {
        await send(payload);
        showSuccess();
      } catch (err) {
        console.error('[Fullsteam] Form submit failed:', err);
        showStatus('Something went wrong sending your request. Please try again in a moment.');
      } finally {
        setBusy(false);
      }
    });

    $('#send-another')?.addEventListener('click', () => {
      form.reset();
      $$('[aria-invalid]', form).forEach((el) => el.setAttribute('aria-invalid', 'false'));
      $$('.field__error', form).forEach((el) => { el.textContent = ''; });
      success.hidden = true;
      form.hidden = false;
      form.elements.name.focus();
    });
  }

  /* ---------- 10. IMAGE CHECK ----------
     Loads every file listed in IMAGES once. The train fades in when they are
     all in (so it never pops in piece by piece), and any file that can't be
     found is named in the browser console so you can fix the spelling. */
  function checkImages() {
    return Promise.all(Object.entries(IMAGES).map(([key, file]) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => {
        console.error(
          `[Fullsteam] Can't load "${ASSETS + file}" (IMAGES.${key}). ` +
          'Check the spelling, upper/lower case, and that the file is in the images/ folder.'
        );
        resolve(false);
      };
      img.src = ASSETS + file;
    })));
  }

  /* ---------- 11. BOOT ---------- */
  function init() {
    initHeader();
    initClock();
    initReveal();
    initHeroTrain();
    initYard();
    initForm();

    const reveal = () => document.documentElement.classList.add('rig-ready');
    checkImages().then(reveal);
    setTimeout(reveal, 8000); // never leave the train hidden if an image is slow
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
