(() => {
  'use strict';

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ----------------------------
  // Header / nav
  // ----------------------------
  const header = document.getElementById('siteHeader');
  const menuToggle = document.getElementById('menuToggle');
  const nav = document.getElementById('siteNav');
  const navLinks = Array.from(document.querySelectorAll('[data-nav]'));

  function setMenu(open) {
    if (!menuToggle || !nav) return;
    menuToggle.classList.toggle('open', open);
    nav.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  menuToggle?.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  navLinks.forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('click', (e) => {
    if (!nav || !menuToggle) return;
    if (window.innerWidth > 860) return;
    if (!nav.classList.contains('open')) return;
    if (nav.contains(e.target) || menuToggle.contains(e.target)) return;
    setMenu(false);
  });

  // ----------------------------
  // Scroll progress (XP bar)
  // ----------------------------
  const progress = document.getElementById('scrollProgress');
  function onScroll() {
    const y = window.scrollY;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    const pct = h > 0 ? (y / h) * 100 : 0;
    if (progress) progress.style.width = pct + '%';
    header?.classList.toggle('scrolled', y > 20);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ----------------------------
  // Active nav on scroll
  // ----------------------------
  const sections = navLinks
    .map(a => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const id = '#' + entry.target.id;
          navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === id));
        }
      });
    }, { rootMargin: '-30% 0px -55% 0px', threshold: 0 });
    sections.forEach(s => navObserver.observe(s));
  }

  // ----------------------------
  // Reveal on scroll (left/right cinematic, per-level)
  // ----------------------------
  const revealItems = Array.from(document.querySelectorAll('.reveal'));
  if (!prefersReduced && 'IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealItems.forEach((el) => {
      const parent = el.parentElement;
      if (parent) {
        const siblings = Array.from(parent.querySelectorAll(':scope > .reveal'));
        const idx = siblings.indexOf(el);
        if (idx > 0) el.style.setProperty('--delay', Math.min(idx * 110, 440) + 'ms');
      }
      revealObserver.observe(el);
    });
  } else {
    revealItems.forEach(el => el.classList.add('visible'));
  }

  // ----------------------------
  // Animated counters
  // ----------------------------
  const counters = Array.from(document.querySelectorAll('[data-count]'));
  function animateCount(el, target) {
    const duration = 1400;
    const start = performance.now();
    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(eased * target);
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = String(target);
    }
    requestAnimationFrame(tick);
  }
  if (!prefersReduced && 'IntersectionObserver' in window) {
    const counterObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = parseInt(el.getAttribute('data-count'), 10) || 0;
        animateCount(el, target);
        counterObserver.unobserve(el);
      });
    }, { threshold: 0.6 });
    counters.forEach(c => counterObserver.observe(c));
  } else {
    counters.forEach(c => { c.textContent = c.getAttribute('data-count') || '0'; });
  }

  // ----------------------------
  // Speech bubble rotation (character)
  // ----------------------------
  const speech = document.getElementById('speechText');
  const lines = [
    "Let's build something cool!",
    "Python + AI = my power-up.",
    "New quest unlocked...",
    "Scroll down to explore!"
  ];
  let speechIdx = 0;
  function rotateSpeech() {
    if (!speech || prefersReduced) return;
    speechIdx = (speechIdx + 1) % lines.length;
    speech.style.opacity = '0';
    setTimeout(() => {
      speech.textContent = lines[speechIdx];
      speech.style.opacity = '1';
    }, 200);
  }
  if (speech) {
    speech.style.transition = 'opacity .25s ease';
    setInterval(rotateSpeech, 2600);
  }

  // ----------------------------
  // Project details popup (dialog)
  // ----------------------------
  const dialog = document.getElementById('caseDialog');
  const caseTitle = document.getElementById('caseTitle');
  const caseEyebrow = document.getElementById('caseEyebrow');
  const caseBody = document.getElementById('caseBody');
  const caseClose = document.getElementById('caseClose');

  const cases = {
    secureai: {
      eyebrow: 'QUEST 01 // AI / SECURITY',
      title: 'SECUREAI',
      body: `
        <div class="case-block">
          <h4>Mission</h4>
          <p>An AI-assisted security platform designed to analyze security findings and support structured scan workflows with clearer, more useful reporting.</p>
        </div>
        <div class="case-block">
          <h4>What I built</h4>
          <ul>
            <li>Backend scan workflows and an API-driven analysis flow.</li>
            <li>LLM-assisted analysis to help interpret and refine findings.</li>
            <li>Persistence improvements and automated tests for reliability.</li>
          </ul>
        </div>
        <div class="case-block">
          <h4>Loot / Tech</h4>
          <p>Python, FastAPI, Docker, LLM integration, Pytest.</p>
        </div>
        <div class="dialog-links">
          <a href="https://cb11df24.secureai-8kt.pages.dev/" target="_blank" rel="noreferrer">Live demo ↗</a>
          <a href="https://github.com/secureai79/SecureAI" target="_blank" rel="noreferrer">GitHub repo ↗</a>
        </div>
      `
    },
    ranano: {
      eyebrow: 'QUEST 02 // AI / CREATIVE',
      title: 'RANANO',
      body: `
        <div class="case-block">
          <h4>Mission</h4>
          <p>An AI-powered creative project exploring video generation through a multi-step workflow.</p>
        </div>
        <div class="case-block">
          <h4>What I explored</h4>
          <ul>
            <li>AI-driven content generation workflows.</li>
            <li>A usable interface around a multi-step generation process.</li>
          </ul>
        </div>
        <div class="case-block">
          <h4>Loot / Tech</h4>
          <p>Python, AI tooling, video generation workflow.</p>
        </div>
        <div class="dialog-links">
          <a href="https://ranano.pages.dev/" target="_blank" rel="noreferrer">Live demo ↗</a>
          <a href="https://github.com/s74289335-cmyk/Ranano" target="_blank" rel="noreferrer">GitHub repo ↗</a>
        </div>
      `
    },
    layerly: {
      eyebrow: 'QUEST 03 // PRODUCT / FRONTEND',
      title: 'LAYERLY',
      body: `
        <div class="case-block">
          <h4>Mission</h4>
          <p>A visual frontend editor concept that makes website customization accessible without losing control of the underlying code.</p>
        </div>
        <div class="case-block">
          <h4>The idea</h4>
          <ul>
            <li>Import existing websites and edit layout/content visually.</li>
            <li>Reflect visual edits back into frontend files.</li>
            <li>Help builders iterate on interfaces faster.</li>
          </ul>
        </div>
        <div class="case-block">
          <h4>Status</h4>
          <p>In development. Links will be added when published.</p>
        </div>
      `
    }
  };

  function openCase(key) {
    const data = cases[key];
    if (!data || !dialog) return;
    caseEyebrow.textContent = data.eyebrow;
    caseTitle.textContent = data.title;
    caseBody.innerHTML = data.body;
    dialog.showModal();
    playClickSfx('open');
  }

  document.querySelectorAll('[data-open-case]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openCase(btn.getAttribute('data-open-case'));
    });
  });

  caseClose?.addEventListener('click', () => { dialog?.close(); playClickSfx('close'); });
  dialog?.addEventListener('click', (e) => {
    const rect = dialog.getBoundingClientRect();
    const inDialog = rect.top <= e.clientY && e.clientY <= rect.bottom && rect.left <= e.clientX && e.clientX <= rect.right;
    if (!inDialog) { dialog.close(); playClickSfx('close'); }
  });
  dialog?.addEventListener('cancel', () => { playClickSfx('close'); });

  // ----------------------------
  // Smooth scroll with header offset
  // ----------------------------
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(top, 0), behavior: prefersReduced ? 'auto' : 'smooth' });
      history.pushState(null, '', id);
      setMenu(false);
    });
  });


})();
