/* =====================================================================
   FULLSTEAM — script.js
   Zero dependencies. Sections:
   0 Config · 1 Helpers · 2 Template stamping · 3 Header · 4 Board clock
   5 Scroll reveal · 6 Train carousel · 7 Quote form · 8 Boot
   ===================================================================== */
(() => {
  'use strict';

  /* ---------- 0. CONFIG — edit this to wire up the quote form ---------- */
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

  /* ---------- 1. HELPERS ---------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 2. TEMPLATE STAMPING ----------
     The locomotive and car chassis are drawn once in <template>s and cloned
     into every slot, which keeps the HTML small. */
  function stampTemplates() {
    const loco = $('#tpl-loco');
    const chassis = $('#tpl-chassis');
    if (loco) $$('[data-loco]').forEach((el) => el.appendChild(loco.content.cloneNode(true)));
    if (chassis) $$('[data-chassis]').forEach((el) => el.appendChild(chassis.content.cloneNode(true)));
  }

  /* ---------- 3. HEADER (adds a shadow once you scroll) ---------- */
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

  /* ---------- 6. TRAIN CAROUSEL ----------
     Only one train is on the track at a time. Going "next":
       current  → exit-left  (accelerates off to the left)
       incoming → starts off-screen right, settles into 'active'
     "Previous" mirrors the motion. Supports buttons, indicator pills,
     arrow keys and touch/pointer swipe. */
  function initCarousel() {
    const stage = $('#stage');
    if (!stage) return;

    const trains = $$('.train', stage);
    const infos = $$('.info');
    const pills = $$('.pill');
    const counter = $('#counter-current');
    const total = trains.length;
    const designW = 904; // keep in sync with --train-w in styles.css
    let current = 0;
    let busy = false;

    const pad = (n) => String(n + 1).padStart(2, '0');
    const duration = () => (reduceMotion.matches ? 60 : 980); // matches the 0.95s CSS transition

    // Scale the whole train to fit the viewport width (no horizontal overflow)
    function fit() {
      const s = Math.max(0.3, Math.min(1.2, (stage.clientWidth - 24) / designW));
      stage.style.setProperty('--s', s.toFixed(4));
    }

    function syncUI() {
      infos.forEach((el, i) => { el.hidden = i !== current; });
      pills.forEach((p, i) => {
        if (i === current) p.setAttribute('aria-current', 'true');
        else p.removeAttribute('aria-current');
      });
      if (counter) counter.textContent = pad(current);
    }

    function go(to, dir) {
      if (busy || to === current) return;
      busy = true;

      const out = trains[current];
      const inc = trains[to];

      // 1) park the incoming train off-screen on the correct side (no transition)
      inc.dataset.state = dir > 0 ? 'wait-right' : 'wait-left';
      void inc.offsetWidth; // commit that start position before animating

      // 2) wheels turn the right way while anything is moving
      stage.style.setProperty('--spin', dir > 0 ? '-360deg' : '360deg');
      stage.classList.add('is-moving');

      // 3) outgoing chugs away, incoming pulls in and settles
      out.dataset.state = dir > 0 ? 'exit-left' : 'exit-right';
      inc.dataset.state = 'active';
      out.setAttribute('aria-hidden', 'true');
      inc.removeAttribute('aria-hidden');

      current = to;
      syncUI();

      window.setTimeout(() => {
        out.dataset.state = 'wait-right';
        stage.classList.remove('is-moving');
        busy = false;
      }, duration());
    }

    const next = () => go((current + 1) % total, 1);
    const prev = () => go((current - 1 + total) % total, -1);

    $('#next')?.addEventListener('click', next);
    $('#prev')?.addEventListener('click', prev);
    pills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const to = Number(pill.dataset.go);
        go(to, to > current ? 1 : -1);
      });
    });

    // Keyboard: arrows work while the carousel is on screen (not while typing in the form)
    let inView = false;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }, { threshold: 0.35 }).observe(stage);
    } else {
      inView = true;
    }
    document.addEventListener('keydown', (e) => {
      if (!inView || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    });

    // Touch / pointer swipe (the stage uses touch-action: pan-y so vertical scroll still works)
    let sx = null;
    let sy = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      sx = e.clientX; sy = e.clientY;
    });
    stage.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      sx = sy = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) (dx < 0 ? next : prev)();
    });
    stage.addEventListener('pointercancel', () => { sx = sy = null; });

    let raf = 0;
    window.addEventListener('resize', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    }, { passive: true });
    window.addEventListener('load', fit);

    fit();
    syncUI();
  }

  // Placeholder "View Live Site" links shouldn't jump to the top until you add real URLs
  function initPlaceholderLinks() {
    $$('a[data-placeholder]').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (a.getAttribute('href') === '#') e.preventDefault();
      });
    });
  }

  /* ---------- 7. QUOTE FORM ---------- */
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

  /* ---------- 8. BOOT ---------- */
  function init() {
    stampTemplates();
    initHeader();
    initClock();
    initReveal();
    initCarousel();
    initPlaceholderLinks();
    initForm();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
