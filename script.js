/* =====================================================================
   FULLSTEAM — script.js
   Zero dependencies. Sections:
   0 Config (form, projects, IMAGE FILE NAMES) · 1 Helpers
   2 Train rig (engine, rods, steam, cars) · 3 Header · 4 Board clock
   5 Scroll reveal · 6 Hero train · 7 Freight-yard carousel (looping)
   8 Full-screen viewer · 9 Quote form · 10 Image check · 11 Boot
   ===================================================================== */
(() => {
  'use strict';

  /* ---------- 0. CONFIG ---------- */

  // Quote form. Until an endpoint is set the form runs in DEMO MODE: it shows
  // the confirmation but sends nothing. To go live (Web3Forms, free):
  //   1. Get an access key at https://web3forms.com (they email it to you).
  //   2. endpoint: 'https://api.web3forms.com/submit'
  //   3. paste the key into access_key below.
  // Formspree works too: endpoint 'https://formspree.io/f/xxxxxxx', no extraFields.
  const FORM_CONFIG = {
    endpoint: '',
    extraFields: {
      // access_key: 'YOUR_WEB3FORMS_ACCESS_KEY',
      // subject: 'New Fullsteam quote request',
      // from_name: 'Fullsteam Website',
    },
  };

  // ---- IMAGE FILES ----------------------------------------------------
  // Every picture lives in the images/ folder. To rename a file, change the
  // name on the RIGHT only. Names are case-sensitive on most web hosts
  // (GitHub Pages included), so "CPB.png" is not "cpb.png".
  const ASSETS = 'images/';
  const IMAGES = {
    // engine
    locoBody:    'loco-body.webp',    // 5938 × 2666  engine body only (no wheels, no rods)
    ponyWheel:   'wheel-pony.webp',   //  510 ×  510  small front wheel
    driverWheel: 'wheel-driver.webp', //  510 ×  510  big drive wheel (used 3×)
    pistonRod:   'rod-piston.webp',   //  257 ×   16  rod that slides out of the cylinder
    couplingRod: 'rod-coupling.webp', //  616 ×   29  bar linking the three drive wheels
    mainRod:     'rod-main.webp',     //  248 ×   17  rod to the middle drive wheel
    // cars (bodies only, no wheels)
    tender:      'tender.webp',       // 1429 ×  655  car right behind the engine
    log:         'log.webp',          // 1827 ×  389  log car
    empty:       'empty.webp',        // 1827 ×  361  empty open car
    passenger:   'passenger.webp',    // 1995 ×  686  passenger car
    webcar:      'webcar.webp',       // 1822 ×  732  car that carries a portfolio site
    caboose:     'caboose.webp',      // 1822 ×  926  last car of every train
    carWheel:    'wheel-car.webp',    //  510 ×  510  car wheel (4 per car)
    // scenery + brand
    background:  'mountains.webp',    // carousel backdrop; must tile seamlessly left-to-right
    track:       'track-tile.webp',   //  859 ×   36  seamless track strip (made from track.webp)
    landscape:   'landscape.webp',    // 4000 × 1030  hero scenery (sized in fullsteam-update.css)
    logo:        'icon.png',          // nav icon + favicon (used in index.html)
    // project screenshots (for sites that can't be embedded live)
    cpb:         'CPB.png',
  };

  // Portfolio cars.
  //  • url   → live embed on the car + full-screen viewer
  //  • image → static screenshot on the car (use for private sites)
  //  • note  → shown in the details card instead of the live-site buttons
  //  • none of the above → lettered "arriving soon" plate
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
      title: 'The Rod Shack',
      tags: ['Light UI', 'E-Commerce', 'Custom Builder'],
      desc: 'Bright, clean light-mode storefront and interactive custom fishing rod configurator showcasing craft and retail versatility.',
      url: 'https://therodshack.github.io/',
      previewW: 1600,   // preview width in px: bigger = more of the site fits on the car (zoomed out). Default 1280.
    },
    {
      id: 'cpb',
      title: 'CPB Website',
      short: '(CMC)',
      tags: ['Private', 'Workspace App', 'Events & Email'],
      desc: 'A members-only workspace for Claremont McKenna College’s College Programming Board. Students browse events and sign up. Admins add, edit, and delete events on a shared calendar, post new events weekly, and send automated emails.',
      url: '',
      image: IMAGES.cpb,
      note: 'Only accessible by CMC students',   // shown in the full-screen viewer, where "Open in new tab" is for other sites
      bg: '#191049',                              // colour behind the screenshot so it can show in full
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
  const px = (n) => n + 'px';   // real screen px

  /* PHONE-CRASH FIX. The artwork is huge (the engine is 5938 px wide). Scaling a rig that big
     down with one transform makes phone browsers allocate enormous graphics layers (especially at
     3x pixel density) and the tab dies with "A problem repeatedly occurred". So on phones/tablets
     the rig is built at SC = 1/4 size and scaled up by k/SC instead. On desktop SC = 1, which is
     exactly the original behaviour. nx() turns native artwork px into rig px. */
  const LITE = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  const SC = LITE ? 0.25 : 1;
  const nx = (n) => (n * SC) + 'px';
  document.documentElement.style.setProperty('--sc', SC);   // lets the CSS scale its rig lengths too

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
    Object.assign(i.style, { width: nx(w), height: nx(h) }, css);
    return i;
  }

  /* ---------- 2. TRAIN RIG ----------
     Everything below is measured in the native pixel space of the artwork
     (the locomotive file is 5938 px wide). The finished train is scaled down
     with a single CSS transform, so every position here is exact. */
  const RS = 3.125;                  // native px per rod-art px (coupling + main rod)
  const PS = 3.4;                    // piston rod scale (slightly longer so it always reaches the cylinder)
  const RIG = {
    locoW: 5938, locoH: 2800, bodyH: 2666, ground: 2768,
    driver: { r: 351.5, spacing: 909.3, cx2: 3221, cy: 2417, crank: 160 },
    pony: { x: 815, y: 2531, r: 236 },
    cylinderFace: 1884, cylinderY: 2216,
    guideAngle: Math.atan2(2417 - 2216, 3221 - 1884),
    coupling: { w: 616 * RS, h: 29 * RS, pin: { x: 15.4 * RS, y: 13.6 * RS } },
    mainRod: { w: 248 * RS, h: 17 * RS, pin: { x: 12.2 * RS, y: 8 * RS }, len: (228.2 - 12.2) * RS },
    piston: { w: 257 * PS, h: 16 * PS, pin: { x: 249 * PS, y: 8 * PS } },
    crosshead: { w: 96, h: 84 },
    couple: 50,
    firstCarX: 5938 - 50,
    // chimney mouth in the body art (measured from loco-body.webp) and how many puffs to run
    chimney: { x: 702, y: 150 },   // inside the stack, so puffs start hidden behind it
    puffs: 10,
    smokeRoom: 900,                  // extra native px of sky kept above the engine in the carousel
  };

  const GROUND = 2768, WHEEL_R = 236, WHEEL_Y = GROUND - WHEEL_R;
  const BOGIE_INSET = 0.21;
  const CAR_DEFS = {
    tender:    { image: IMAGES.tender,    w: 1429, h: 655, ref: 653, body: [125, 1283] },
    log:       { image: IMAGES.log,       w: 1827, h: 389, ref: 387, body: [115, 1703] },
    empty:     { image: IMAGES.empty,     w: 1827, h: 361, ref: 359, body: [115, 1701] },
    passenger: { image: IMAGES.passenger, w: 1995, h: 686, ref: 644, body: [97, 1732] },
    caboose:   { image: IMAGES.caboose,   w: 1822, h: 926, ref: 920, body: [257, 1574] },
    webcar:    { image: IMAGES.webcar,    w: 1822, h: 732, ref: 730, body: [110, 1696],
                 panel: { x: 323, y: 95, w: 1160, h: 515 } },
  };
  const CARS = {};
  Object.entries(CAR_DEFS).forEach(([kind, d]) => {
    CARS[kind] = {
      image: d.image, w: d.w * RS, h: d.h * RS,
      dy: GROUND - (d.ref + 30) * RS - WHEEL_R,
      bogieX: [d.body[0] + BOGIE_INSET * (d.body[1] - d.body[0]), d.body[1] - BOGIE_INSET * (d.body[1] - d.body[0])].map((x) => x * RS), wheelGap: 500, wheelR: WHEEL_R, wheelY: WHEEL_Y,
      panel: d.panel ? { x: d.panel.x * RS, y: 0, w: d.panel.w * RS, h: d.panel.h * RS, ay: d.panel.y } : null,
    };
    if (CARS[kind].panel) CARS[kind].panel.y = CARS[kind].dy + d.panel.y * RS;
  });
  const FILLERS = ['log', 'empty', 'passenger'];
  const CARGO = ['passenger', 'empty', 'log'];

  /* Flat two-tone puff, same style as the engine art: a darker underside
     (shifted down) with a lighter top, no outline. Animated in fullsteam-update.css. */
  const PUFF_SVG =
    '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
    '<g fill="#DCE6F1"><circle cx="30" cy="66" r="24"/><circle cx="56" cy="50" r="30"/><circle cx="78" cy="68" r="21"/><circle cx="50" cy="74" r="22"/></g>' +
    '<g fill="#FBFDFF"><circle cx="30" cy="62" r="24"/><circle cx="56" cy="46" r="30"/><circle cx="78" cy="64" r="21"/><circle cx="50" cy="70" r="22"/></g>' +
    '</svg>';

  function buildSteam() {
    const steam = make('div', 'steam', { left: nx(RIG.chimney.x), top: nx(RIG.chimney.y) });
    steam.style.setProperty('--n', RIG.puffs);
    for (let i = 0; i < RIG.puffs; i++) {
      const p = make('div', 'puff');
      p.style.setProperty('--i', i);
      p.innerHTML = PUFF_SVG;
      steam.appendChild(p);
    }
    return steam;
  }

  function buildLoco() {
    const D = RIG.driver;
    const root = make('div', 'loco', { width: nx(RIG.locoW), height: nx(RIG.locoH) });
    root.appendChild(buildSteam());   // BEFORE the body, so the engine paints over it and smoke rises out of the stack
    root.appendChild(picture(IMAGES.locoBody, RIG.locoW, RIG.bodyH, { left: 0, top: 0 }));

    const pony = picture(IMAGES.ponyWheel, RIG.pony.r * 2, RIG.pony.r * 2, {
      left: nx(RIG.pony.x - RIG.pony.r), top: nx(RIG.pony.y - RIG.pony.r),
    });
    root.appendChild(pony);

    const axles = [D.cx2 - D.spacing, D.cx2, D.cx2 + D.spacing];
    const drivers = axles.map((cx) => {
      const w = picture(IMAGES.driverWheel, D.r * 2, D.r * 2, {
        left: nx(cx - D.r), top: nx(D.cy - D.r),
      });
      root.appendChild(w);
      return w;
    });

    const clip = make('div', 'rig__clip', {
      left: nx(RIG.cylinderFace), top: '0px', width: nx(RIG.locoW - RIG.cylinderFace), height: nx(RIG.locoH),
    });
    const piston = picture(IMAGES.pistonRod, RIG.piston.w, RIG.piston.h, {
      left: 0, top: 0, transformOrigin: `${RIG.piston.pin.x * SC}px ${RIG.piston.pin.y * SC}px`,
    });
    clip.appendChild(piston);
    root.appendChild(clip);

    const crosshead = make('div', 'rig__crosshead', {
      width: nx(RIG.crosshead.w), height: nx(RIG.crosshead.h),
      left: nx(-RIG.crosshead.w / 2), top: nx(-RIG.crosshead.h / 2),
    });
    crosshead.style.borderWidth = nx(8);
    crosshead.style.borderRadius = nx(14);
    crosshead.style.boxShadow = `inset 0 0 0 ${nx(4)} #5B5E70`;
    root.appendChild(crosshead);

    const coupling = picture(IMAGES.couplingRod, RIG.coupling.w, RIG.coupling.h, { left: 0, top: 0 });
    root.appendChild(coupling);

    const main = picture(IMAGES.mainRod, RIG.mainRod.w, RIG.mainRod.h, {
      left: 0, top: 0, transformOrigin: `${RIG.mainRod.pin.x * SC}px ${RIG.mainRod.pin.y * SC}px`,
    });
    root.appendChild(main);

    [pony, ...drivers, piston, crosshead, coupling, main].forEach((n) => { n.style.willChange = 'transform'; });

    /* d = distance the train has travelled forward (to the left), in native px. */
    function set(d) {
      const phi = -(d / D.r) % TAU;
      const spin = `rotate(${phi}rad)`;
      drivers.forEach((w) => { w.style.transform = spin; });
      pony.style.transform = `rotate(${-(d / RIG.pony.r) % TAU}rad)`;

      const vx = Math.sin(phi);
      const vy = -Math.cos(phi);
      const R = D.crank;

      const p1x = axles[0] + R * vx;
      const p1y = D.cy + R * vy;
      coupling.style.transform =
        `translate3d(${(p1x - RIG.coupling.pin.x) * SC}px,${(p1y - RIG.coupling.pin.y) * SC}px,0)`;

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
        `translate3d(${(xx - RIG.mainRod.pin.x) * SC}px,${(xy - RIG.mainRod.pin.y) * SC}px,0) rotate(${theta}rad)`;
      piston.style.transform =
        `translate3d(${(xx - RIG.cylinderFace - RIG.piston.pin.x) * SC}px,${(xy - RIG.piston.pin.y) * SC}px,0) rotate(${A}rad)`;
      crosshead.style.transform = `translate3d(${xx * SC}px,${xy * SC}px,0) rotate(${A}rad)`;
    }
    set(0);
    return { root, set };
  }

  /* A car of one kind: 'tender', 'log', 'empty', 'passenger', 'caboose' or 'webcar'.
     Only 'webcar' cars have a panel. `plate` is { top, main, no } lettering
     for that panel, or null. */
  function buildCar(kind, plate) {
    const C = CARS[kind];
    const root = make('div', 'car car--' + kind, { width: nx(C.w), height: nx(RIG.locoH) });
    root.appendChild(picture(C.image, C.w, C.h, { left: 0, top: nx(C.dy) }));

    const half = Math.max(C.wheelGap, C.wheelR * 2 + 8) / 2;
    const wheelXs = C.bogieX.flatMap((bx) => [bx - half, bx + half]);
    const wheels = wheelXs.map((wx) => {
      const w = picture(IMAGES.carWheel, C.wheelR * 2, C.wheelR * 2, {
        left: nx(wx - C.wheelR), top: nx(C.wheelY - C.wheelR),
      });
      w.style.willChange = 'transform';
      root.appendChild(w);
      return w;
    });

    let panel = null;
    if (C.panel) {
      panel = make('div', 'panel', {
        left: nx(C.panel.x), top: nx(C.panel.y), width: nx(C.panel.w), height: nx(C.panel.h),
      });
      if (plate) {
        const p = make('div', 'plate', { gap: nx(34) });
        const a = make('span', 'plate__top', { fontSize: nx(78) }); a.textContent = plate.top;
        const b = make('span', 'plate__main'); b.textContent = plate.main;
        const c = make('span', 'plate__no', { fontSize: nx(78) }); c.textContent = plate.no;
        if (plate.mainSize) b.style.fontSize = nx(plate.mainSize);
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
     Two trains share the hero track and take turns (see train.css). Each is
     engine + tender + three cars of ONE random cargo type + caboose. Position
     is a CSS animation; wheels and rods are turned from here. When a train is
     off screen at the end of its loop it is rebuilt with a new random cargo. */
  const HERO_PASS_SECONDS = 46;   // must match the 92 s cycle in train.css
  const pickCargo = () => CARGO[Math.floor(Math.random() * CARGO.length)];

  function createHeroTrain(host, mirrored) {
    let strip, loco, cars, total;
    let k = 0.04;
    let speed = 1;

    function build() {
      host.textContent = '';
      strip = make('div', 'rigstrip');
      loco = buildLoco();
      strip.appendChild(loco.root);

      const cargo = pickCargo();
      const kinds = ['tender', cargo, cargo, cargo, 'caboose'];
      cars = [];
      let x = RIG.firstCarX;
      kinds.forEach((kind) => {
        const c = buildCar(kind, null);
        c.root.style.left = nx(x);
        strip.appendChild(c.root);
        cars.push(c);
        x += c.w - RIG.couple;
      });
      total = x + RIG.couple;
      strip.style.width = nx(total);
      strip.style.height = nx(RIG.locoH);
      host.appendChild(strip);
    }

    function fit(kk) {
      if (kk) k = kk;
      strip.style.transform = mirrored
        ? `translateX(${total * k}px) scale(${-k / SC}, ${k / SC})`
        : `scale(${k / SC})`;
      strip.style.bottom = px(-32 * k);
      host.style.width = px(total * k);
      host.style.height = px(RIG.locoH * k);
      speed = (window.innerWidth + 1.1 * total * k) / HERO_PASS_SECONDS / k;
      return speed;
    }

    build();
    return {
      fit,
      get speed() { return speed; },
      paint(d) { loco.set(d); cars.forEach((c) => c.set(d)); },
      rebuild() { build(); fit(); },
    };
  }

  function initHeroTrain() {
    const hero = $('#top');
    const hostA = $('#hero-train');
    const hostB = $('#hero-train-2');
    if (!hero || !hostA) return;

    const trains = [createHeroTrain(hostA, false)];
    if (hostB && !LITE) trains.push(createHeroTrain(hostB, true));

    const fit = () => {
      const k = window.innerWidth < 640 ? 0.026 : window.innerWidth < 1100 ? 0.033 : 0.04;
      trains.forEach((t) => t.fit(k));
    };
    fit();
    window.addEventListener('resize', fit, { passive: true });

    const paintAll = (secs) => trains.forEach((t) => t.paint(secs * t.speed));
    paintAll(0);
    if (reduceMotion.matches) return;

    [hostA, hostB].forEach((host, i) => {
      host?.addEventListener('animationiteration', (e) => {
        if (e.target === host && trains[i]) trains[i].rebuild();
      });
    });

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

  /* ---------- 7. FREIGHT-YARD CAROUSEL (LOOPING) ----------
     One long train: engine, tender, portfolio cars separated by plain cars,
     then the caboose. After the caboose there is empty track, then the front
     of the train again (a second engine, tender and copy of site 1). Going
     Next from the last site rides all the way out: the caboose drives off,
     the track is empty for a moment, and the front of the train rolls in
     with site 1. The camera then silently jumps to the real site 1 (the view
     is identical). Previous from site 1 does the same in reverse. */
  let openViewer = () => {};

  function initYard() {
    const stage = $('#stage');
    const consist = $('#consist');
    const mountains = $('#mountains');
    const infoWrap = $('#info');
    if (!stage || !consist) return;

    const BED = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bed-h')) || 56;
    const WORLD_GAP = 12500;
    const MAX_SPIN = 52;
    const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

    /* -- build the consist -- */
    const loco = buildLoco();
    consist.appendChild(loco.root);

    const cars = [];
    const stops = [{ x: RIG.locoW / 2, project: null, car: null, n: 0 }];
    let nextX = RIG.firstCarX;

    const addCar = (kind, plate) => {
      const api = buildCar(kind, plate);
      const x = nextX;
      api.root.style.left = nx(x);
      consist.appendChild(api.root);
      nextX += api.w - RIG.couple;
      const entry = { api, x };
      cars.push(entry);
      return entry;
    };

    let lastFiller = '';
    const pickFiller = () => {
      const options = FILLERS.filter((f) => f !== lastFiller);
      lastFiller = options[rand(0, options.length - 1)];
      return lastFiller;
    };

    const addSite = (p, n) => {
      const plate = (p.url || p.image) ? null : {
        top: 'ARRIVING SOON',
        main: p.title.toUpperCase(),
        no: 'FULLSTEAM',
        mainSize: p.title.length > 22 ? 150 : 190,
      };
      const car = addCar('webcar', plate);
      if (p.image && !p.url) {
        const img = make('img', 'panel__img');
        img.src = ASSETS + p.image;
        img.alt = p.title + ' screenshot';
        img.draggable = false;
        car.api.panel.style.background = p.bg || '#0B0F14';
        car.api.panel.appendChild(img);
      }
      return { x: car.x + CARS.webcar.panel.x + CARS.webcar.panel.w / 2, project: p, car, n };
    };

    const lastGap = [pickFiller()];
    const gaps = PROJECTS.map((_, i) => (i === PROJECTS.length - 1 ? lastGap : Array.from({ length: rand(1, 2) }, pickFiller)));

    addCar('tender', null);
    lastGap.forEach((k) => addCar(k, null));
    PROJECTS.forEach((p, idx) => {
      stops.push(addSite(p, idx + 1));
      gaps[idx].forEach((k) => addCar(k, null));
    });
    addCar('caboose', null);

    const offsetB = nextX + WORLD_GAP;
    const loco2 = buildLoco();
    loco2.root.style.left = nx(offsetB);
    consist.appendChild(loco2.root);
    nextX = offsetB + RIG.firstCarX;
    addCar('tender', null);
    lastGap.forEach((k) => addCar(k, null));
    const loopStop = addSite(PROJECTS[0], 1);
    loopStop.dup = true;
    gaps[0].forEach((k) => addCar(k, null));

    const LAST = stops.length - 1;
    const totalW = nextX + RIG.couple + 400;
    consist.style.width = nx(totalW);
    consist.style.height = nx(RIG.locoH);

    /* -- live embeds / click targets on the portfolio cars -- */
    const PREVIEW_W = 1280;
    const PREVIEW_CLIP = 40;
    let embedsLoaded = false;
    const siteStops = stops.concat(loopStop).filter((s) => s.project);

    siteStops.forEach((s) => {
      const panel = s.car.api.panel;
      if (!s.project.url && !s.project.image) return;
      if (s.project.url) {
      const wrap = make('div', 'embed');
      const frame = document.createElement('iframe');
      frame.className = 'embed__frame';
      frame.title = s.project.title + ' (live preview)';
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
      frame.setAttribute('scrolling', 'no');
      const pw = s.project.previewW || PREVIEW_W;
      const ps = (CARS.webcar.panel.w * SC) / pw;
      const ph = (CARS.webcar.panel.h * SC) / ps;
      frame.style.width = px(pw + PREVIEW_CLIP);
      frame.style.height = px(ph);
      frame.style.transform = `scale(${ps})`;
      wrap.appendChild(frame);
      panel.appendChild(wrap);
      s.frame = frame;
      }

      const btn = make('button', 'car__open');
      btn.type = 'button';
      btn.setAttribute('aria-label', `Open ${s.project.title} full screen`);
      btn.tabIndex = -1;
      const hint = make('span', 'car__hint');
      hint.style.fontSize = nx(150);                                   // sized here (not in CSS) so it always matches the rig scale
      hint.style.boxShadow = `0 0 0 ${nx(10)} rgba(255, 255, 255, .85)`;
      hint.setAttribute('aria-hidden', 'true');
      btn.appendChild(hint);
      btn.addEventListener('click', () => {
        if (dragMoved || wrapping) return;
        if (stop !== s.n) goTo(s.n);
        else openViewer(stops[s.n]);
      });
      panel.appendChild(btn);
      s.button = btn;
      s.hint = hint;
    });

    // Desktop: every live preview loads once. Phones: only the current site's iframe is alive
    // (five live websites at once is too much memory for a phone).
    const unloadTimers = new Map();
    const isLoaded = (f) => f.getAttribute('src') && f.getAttribute('src') !== 'about:blank';
    function syncEmbeds() {
      if (!embedsLoaded) return;
      siteStops.forEach((s) => {
        if (!s.frame) return;
        const want = !LITE || (!s.dup && s.n === stop);
        clearTimeout(unloadTimers.get(s));
        if (want) {
          if (!isLoaded(s.frame)) s.frame.src = s.project.url;
        } else if (isLoaded(s.frame)) {
          unloadTimers.set(s, setTimeout(() => { s.frame.src = 'about:blank'; }, 3500));
        }
      });
    }
    function loadEmbeds() {
      if (embedsLoaded) return;
      embedsLoaded = true;
      syncEmbeds();
    }
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { loadEmbeds(); io.disconnect(); }
      }, { rootMargin: '700px 0px' });
      io.observe(stage);
    } else {
      setTimeout(loadEmbeds, 0);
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
        p.textContent = 'Every site on this line is pulled by the same engine. Press Next to start the ride, then click any site on the train to open it full screen.';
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
        } else if (s.project.image) {
          const full = make('button', 'btn btn--ink'); full.type = 'button'; full.textContent = 'View larger ⤢';
          full.addEventListener('click', () => openViewer(s));
          actions.appendChild(full);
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
    let lastX = cam;
    let wheelD = 0;
    let k = 0.2;
    let stageW = stage.clientWidth;
    let pairW = 1000;
    let bgAspect = 4000 / 507;
    let raf = 0;
    let dragMoved = false;
    let wrapping = false;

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

    function paint(x, snap) {
      if (!snap) wheelD += clamp(x - lastX, -MAX_SPIN, MAX_SPIN);
      lastX = x;
      cam = x;
      consist.style.transform = `translate3d(${stageW / 2 - x * k}px,0,0) scale(${k / SC})`;
      loco.set(wheelD);
      loco2.set(wheelD);
      cars.forEach((c) => c.api.set(wheelD));
      if (mountains) mountains.style.transform = `translate3d(${-((x * k * 0.1) % pairW)}px,0,0)`;
    }

    function fit() {
      stageW = stage.clientWidth;
      const carW = clamp(stageW * 0.8, 300, 900);
      k = carW / CARS.webcar.w;
      // + smokeRoom: keeps sky above the engine so the steam isn't clipped
      const h = Math.ceil((RIG.locoH + RIG.smokeRoom) * k + BED + 18);
      stage.style.height = px(h);
      consist.style.bottom = px(BED - 3 - 32 * k);
      if (mountains) {
        const mh = Math.round(Math.min(h * 0.72, 420));
        pairW = bgAspect * mh;
        mountains.style.height = px(mh);
        mountains.style.width = px(stageW + pairW);
        mountains.style.backgroundSize = `${pairW}px ${mh}px`;
      }
      paint(raf ? cam : (wrapping ? loopStop.x : stops[stop].x), true);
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
      if (nextBtn) nextBtn.disabled = false;
      siteStops.forEach((s) => {
        const here = s.n === stop;
        if (s.button) s.button.tabIndex = (!s.dup && here) ? 0 : -1;
        if (s.hint) s.hint.textContent = here ? 'Click to view full screen ⤢' : 'Click to ride here →';
      });
      const cur = stops[stop].project;
      stage.classList.toggle('at-site', !!(cur && (cur.url || cur.image)));
      syncEmbeds();
    }

    const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;

    function animateTo(to, done, long) {
      cancelAnimationFrame(raf);
      raf = 0;
      const from = cam;
      if (reduceMotion.matches) { paint(to, true); if (done) done(); return; }
      const distPx = Math.abs(to - from) * k;
      const dur = long ? clamp(distPx / 1.25, 2500, 6000) : clamp(900 + distPx / 1.6, 1400, 3200);
      const t0 = performance.now();
      stage.classList.add('is-moving');
      const step = (now) => {
        const p = clamp((now - t0) / dur, 0, 1);
        paint(from + (to - from) * ease(p));
        if (p < 1) raf = requestAnimationFrame(step);
        else { raf = 0; stage.classList.remove('is-moving'); if (done) done(); }
      };
      raf = requestAnimationFrame(step);
    }

    function goTo(i, instant) {
      if (wrapping) return;
      i = clamp(i, 0, LAST);
      if (i === stop && !instant) return;
      stop = i;
      updateUI();
      if (instant) { cancelAnimationFrame(raf); raf = 0; paint(stops[i].x, true); return; }
      animateTo(stops[i].x);
    }

    function next() {
      if (wrapping) return;
      if (stop === LAST) {
        wrapping = true;
        stop = 1;
        updateUI();
        animateTo(loopStop.x, () => { paint(stops[1].x, true); wrapping = false; }, true);
      } else {
        goTo(stop + 1);
      }
    }

    function prev() {
      if (wrapping) return;
      if (stop === 1) {
        stop = LAST;
        updateUI();
        cancelAnimationFrame(raf);
        raf = 0;
        paint(loopStop.x, true);
        animateTo(stops[LAST].x, null, true);
      } else {
        goTo(stop - 1);
      }
    }

    function goStop(i) {
      if (wrapping) return;
      if (stop === LAST && i === 1) next();
      else if (stop === 1 && i === LAST) prev();
      else goTo(i);
    }

    nextBtn?.addEventListener('click', next);
    prevBtn?.addEventListener('click', prev);
    pills.forEach((pill, i) => pill.addEventListener('click', () => goStop(i + 1)));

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
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    });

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
        if (dx < 0) next(); else prev();
      }
      setTimeout(() => { dragMoved = false; }, 0);
    });
    stage.addEventListener('pointercancel', () => { sx = sy = null; });

    let rz = 0;
    window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(fit); }, { passive: true });
    window.addEventListener('load', fit);

    fit();
    updateUI();

    openViewer = (s) => viewer.open(s);
    window.__yard = { goTo, next, prev, stops, paint, get stop() { return stop; } };
  }

  /* ---------- 8. FULL-SCREEN VIEWER ---------- */
  const viewer = (() => {
    const root = $('#viewer');
    const framesBox = $('#viewer-frames');
    const backBtn = $('#viewer-back');
    const outLink = $('#viewer-out');
    const noteEl = $('#viewer-note');
    const frames = new Map();
    let current = null;
    let isOpen = false;
    let returnFocus = null;
    let hideTimer = 0;

    const ZOOM_MS = 650;

    function frameFor(project) {
      let f = frames.get(project.id);
      if (!f) {
        if (project.url) {
          f = document.createElement('iframe');
          f.className = 'viewer__frame';
          f.title = project.title;
          f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
          f.src = project.url;
        } else {
          // static screenshot: shown whole, as large as the screen allows
          f = make('div', 'viewer__shot');
          const img = make('img');
          img.src = ASSETS + project.image;
          img.alt = project.title + ' screenshot';
          img.draggable = false;
          f.appendChild(img);
        }
        f.hidden = true;
        framesBox.appendChild(f);
        frames.set(project.id, f);
      }
      return f;
    }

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
      if (!root || isOpen || !stopEntry || !stopEntry.project || !(stopEntry.project.url || stopEntry.project.image)) return;
      current = stopEntry;
      isOpen = true;
      returnFocus = stopEntry.button || document.activeElement;
      clearTimeout(hideTimer);

      frames.forEach((f) => { f.hidden = true; });
      frameFor(stopEntry.project).hidden = false;
      if (stopEntry.project.url) {
        outLink.hidden = false; outLink.href = stopEntry.project.url;
        if (noteEl) noteEl.hidden = true;
      } else {
        outLink.hidden = true;
        if (noteEl) { noteEl.textContent = stopEntry.project.note || ''; noteEl.hidden = !stopEntry.project.note; }
      }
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
        if (!v) return '';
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

    async function send(data) {
      if (!FORM_CONFIG.endpoint) {
        await new Promise((r) => setTimeout(r, 700));
        console.warn('[Fullsteam] DEMO MODE: nothing was sent. Set FORM_CONFIG.endpoint in script.js. Payload:', data);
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

  /* ---------- 10. IMAGE CHECK ---------- */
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
    setTimeout(reveal, 8000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
