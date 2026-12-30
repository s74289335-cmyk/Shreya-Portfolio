(() => {
  'use strict';

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);

  // ----------------------------
  // Header / nav
  // ----------------------------
  const header = $('siteHeader');
  const menuToggle = $('menuToggle');
  const nav = $('siteNav');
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
    if (window.innerWidth > 1024) return;
    if (!nav.classList.contains('open')) return;
    if (nav.contains(e.target) || menuToggle.contains(e.target)) return;
    setMenu(false);
  });

  // ----------------------------
  // Scroll progress (XP bar)
  // ----------------------------
  const progress = $('scrollProgress');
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
  // Reveal on scroll (left/right cinematic)
  // ----------------------------
  const revealItems = Array.from(document.querySelectorAll('.reveal'));
  if (!prefersReduced && 'IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          entry.target.classList.add('in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealItems.forEach((el) => {
      const parent = el.parentElement;
      if (parent) {
        const siblings = Array.from(parent.querySelectorAll(':scope > .reveal'));
        const idx = siblings.indexOf(el);
        if (idx > 0) el.style.transitionDelay = Math.min(idx * 90, 360) + 'ms';
      }
      revealObserver.observe(el);
    });
  } else {
    revealItems.forEach(el => { el.classList.add('visible'); el.classList.add('in'); });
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
  // Toasts + XP (kept for level/scroll game feel)
  // ----------------------------
  const toastRoot = document.createElement('div');
  toastRoot.id = 'toastRoot';
  document.body.appendChild(toastRoot);

  let xp = 0;
  const xpScore = $('xpScore');
  function addXP(amount, label) {
    xp += amount;
    if (xpScore) xpScore.textContent = String(xp);
    if (label) showToast('+' + amount + ' XP', label);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }
  function showToast(title, sub, warn) {
    const t = document.createElement('div');
    t.className = 'toast-item' + (warn ? ' warn' : '');
    t.innerHTML = `<p class="toast-title">${escapeHtml(title)}</p><p class="toast-sub">${escapeHtml(sub || '')}</p>`;
    toastRoot.appendChild(t);
    setTimeout(() => { t.classList.add('out'); t.addEventListener('animationend', () => t.remove(), { once: true }); }, 2600);
  }

  // Small XP rewards for exploration
  const rewardedSections = new Set();
  const xpObserver = ('IntersectionObserver' in window) ? new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const id = entry.target.id;
      if (!id || rewardedSections.has(id)) return;
      rewardedSections.add(id);
      const names = { about: 'Met the player!', projects: 'Quest board discovered!', experience: 'Journey map unlocked!', achievements: 'Badges collected!', skills: 'Inventory opened!', contact: 'Final gate reached!' };
      if (names[id]) addXP(10, names[id]);
    });
  }, { threshold: 0.35 }) : null;
  ['about','projects','experience','achievements','skills','contact'].forEach(id => {
    const el = document.getElementById(id);
    if (el && xpObserver) xpObserver.observe(el);
  });

  // ----------------------------
  // Project details popup (dialog)
  // ----------------------------
  const dialog = $('caseDialog');
  const caseTitle = $('caseTitle');
  const caseEyebrow = $('caseEyebrow');
  const caseBody = $('caseBody');
  const caseClose = $('caseClose');

  const cases = {
    secureai: {
      eyebrow: 'QUEST 01 // AI / SECURITY',
      title: 'SECUREAI',
      body: `
        <div class="case-block">
          <h4>Mission</h4>
          <p>An AI-powered security analysis platform designed to detect vulnerabilities and security risks in codebases.</p>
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
          <p>Python, FastAPI, Docker, TypeScript, React, SARIF, Groq API.</p>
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
          <p>An AI-powered creative project exploring image/video generation and enhancement through a diffusion-model workflow.</p>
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
          <p>Python, FFmpeg, PyTorch, React, FastAPI, TTS.</p>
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
          <p>A visual website editor that simplifies frontend development through intuitive drag-and-drop interactions.</p>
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
          <h4>Loot / Tech</h4>
          <p>React, Node.js, Supabase, SHA-256, HTML, CSS.</p>
        </div>
        <div class="dialog-links">
          <a href="https://layerly.s74289335.workers.dev" target="_blank" rel="noreferrer">Live demo ↗</a>
          <a href="https://github.com/s74289335-cmyk/Layerly.git" target="_blank" rel="noreferrer">GitHub repo ↗</a>
        </div>
      `
    },
    chatmuse: {
      eyebrow: 'QUEST 04 // AI / RAG',
      title: 'CHATMUSE',
      body: `
        <div class="case-block">
          <h4>Mission</h4>
          <p>An open-source AI chatbot that helps people understand complex public documents by answering questions strictly from the uploaded PDF and refusing to guess when the answer isn't there.</p>
        </div>
        <div class="case-block">
          <h4>What I built</h4>
          <ul>
            <li>A RAG pipeline for grounded question answering over documents.</li>
            <li>PDF ingestion with OCR support for scanned content.</li>
            <li>A simple chat interface focused on trustworthy, source-based answers.</li>
          </ul>
        </div>
        <div class="case-block">
          <h4>Loot / Tech</h4>
          <p>Python, FastAPI, LangChain-style RAG pipeline, JavaScript, ChromaDB, Tesseract OCR.</p>
        </div>
        <div class="dialog-links">
          <a href="https://chatmuse-epqn.onrender.com/" target="_blank" rel="noreferrer">Live demo ↗</a>
          <a href="https://github.com/s74289335-cmyk/ChatMuse" target="_blank" rel="noreferrer">GitHub repo ↗</a>
        </div>
      `
    },
    questiongen: {
      eyebrow: 'QUEST 05 // AI / EDTECH',
      title: 'QUESTION GENERATOR',
      body: `
        <div class="case-block">
          <h4>Mission</h4>
          <p>Questioneria is a self-validating, multi-agent question generator that creates quantitative aptitude word problems across multiple domains and only publishes a question when three independent solver agents agree.</p>
        </div>
        <div class="case-block">
          <h4>What I built</h4>
          <ul>
            <li>A multi-agent pipeline that generates questions, solves them independently, and validates consensus before publishing.</li>
            <li>A web quiz flow for taking verified question sets by topic and count.</li>
            <li>Downloadable question-and-solution PDFs generated from the same validated set.</li>
          </ul>
        </div>
        <div class="case-block">
          <h4>Loot / Tech</h4>
          <p>Python, standard-library web server, multi-agent validation, HTML/CSS/JS, Render deployment.</p>
        </div>
        <div class="dialog-links">
          <a href="https://question-generator-1-ifvs.onrender.com" target="_blank" rel="noreferrer">Live demo ↗</a>
          <a href="https://github.com/s74289335-cmyk/Question-Generator" target="_blank" rel="noreferrer">GitHub repo ↗</a>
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
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  document.querySelectorAll('[data-open-case]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openCase(btn.getAttribute('data-open-case'));
    });
  });

  caseClose?.addEventListener('click', () => { dialog?.close(); });
  dialog?.addEventListener('click', (e) => {
    const rect = dialog.getBoundingClientRect();
    const inDialog = rect.top <= e.clientY && e.clientY <= rect.bottom && rect.left <= e.clientX && e.clientX <= rect.right;
    if (!inDialog) { dialog.close(); }
  });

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
