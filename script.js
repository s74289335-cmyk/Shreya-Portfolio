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
  // Audio: mandatory music + click sounds
  // ----------------------------
  let audioCtx = null;
  let musicOn = false;
  let musicTimer = null;
  let musicStep = 0;
  let masterGain = null;
  let musicGain = null;

  const musicToggle = $('musicToggle');
  const musicLabel = $('musicLabel');
  const startScreen = $('startScreen');
  const startBtn = $('startBtn');

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.7;
      masterGain.connect(audioCtx.destination);
      musicGain = audioCtx.createGain();
      musicGain.gain.value = 0.18;
      musicGain.connect(masterGain);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function beep({ freq = 440, dur = 0.08, type = 'square', vol = 0.08, slide = 0, when = 0, out = masterGain }) {
    const ctx = ensureAudio();
    if (!ctx || !out) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playClickSfx(kind = 'click') {
    const ctx = ensureAudio();
    if (!ctx) return;
    if (kind === 'open') {
      beep({ freq: 520, dur: 0.07, type: 'square', vol: 0.07 });
      beep({ freq: 780, dur: 0.09, type: 'square', vol: 0.06, when: 0.05 });
    } else if (kind === 'close') {
      beep({ freq: 420, dur: 0.07, type: 'square', vol: 0.06 });
      beep({ freq: 260, dur: 0.09, type: 'square', vol: 0.05, when: 0.04 });
    } else if (kind === 'success') {
      beep({ freq: 660, dur: 0.08, type: 'square', vol: 0.07 });
      beep({ freq: 990, dur: 0.12, type: 'square', vol: 0.06, when: 0.07 });
    } else {
      beep({ freq: 560, dur: 0.045, type: 'square', vol: 0.06 });
      beep({ freq: 280, dur: 0.05, type: 'triangle', vol: 0.03, when: 0.015 });
    }
  }
  window.playClickSfx = playClickSfx;

  // Soft Minecraft-like looping melody (pentatonic, gentle)
  const melody = [
    392, 0, 494, 587, 494, 0, 392, 330,
    349, 0, 440, 523, 440, 0, 349, 294,
    330, 0, 392, 494, 392, 0, 330, 262,
    294, 0, 349, 440, 392, 0, 330, 0
  ];
  const bass = [196, 196, 247, 247, 175, 175, 220, 196];

  function startMusic() {
    if (musicTimer || !ensureAudio()) return;
    musicOn = true;
    updateMusicUI();
    const tick = () => {
      if (!musicOn || !audioCtx) return;
      const n = melody[musicStep % melody.length];
      const b = bass[Math.floor(musicStep / 4) % bass.length];
      if (n) beep({ freq: n, dur: 0.18, type: 'triangle', vol: 0.035, out: musicGain });
      if (musicStep % 4 === 0 && b) beep({ freq: b, dur: 0.22, type: 'sine', vol: 0.028, out: musicGain });
      if (musicStep % 8 === 7) beep({ freq: 1047, dur: 0.08, type: 'sine', vol: 0.01, out: musicGain });
      musicStep++;
    };
    tick();
    musicTimer = setInterval(tick, 240);
  }

  function stopMusic() {
    musicOn = false;
    updateMusicUI();
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  function updateMusicUI() {
    if (!musicToggle) return;
    musicToggle.classList.toggle('on', musicOn);
    musicToggle.setAttribute('aria-pressed', String(musicOn));
    if (musicLabel) musicLabel.textContent = musicOn ? 'MUSIC ON' : 'MUSIC OFF';
  }

  function enterWorld() {
    ensureAudio();
    if (!musicOn) startMusic();
    startScreen?.classList.add('hidden');
    document.body.classList.remove('start-locked');
    playClickSfx('success');
    showToast('WELCOME!', 'Music is on. Explore every level ✦');
  }

  document.body.classList.add('start-locked');
  startBtn?.addEventListener('click', enterWorld);
  startScreen?.addEventListener('click', (e) => { if (e.target === startScreen) enterWorld(); });

  musicToggle?.addEventListener('click', (e) => {
    e.preventDefault();
    ensureAudio();
    if (musicOn) { stopMusic(); playClickSfx('close'); }
    else { startMusic(); playClickSfx('open'); }
  });

  // Every click makes a sound (requirement)
  document.addEventListener('pointerdown', () => { playClickSfx('click'); }, { passive: true });

  // ----------------------------
  // Toasts + XP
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

  // ----------------------------
  // Bonus Arcade: Gem Rush (catch gems, avoid TNT)
  // ----------------------------
  const arcadeDialog = $('arcadeDialog');
  const arcadeOpenBtn = $('arcadeOpenBtn');
  const arcadeClose = $('arcadeClose');
  const arcCanvas = $('arcadeCanvas');
  const arcStartBtn = $('arcStartBtn');
  const arcOverlay = $('arcOverlay');
  const arcMsg = $('arcMsg');
  const arcSub = $('arcSub');
  const arcScoreEl = $('arcScore');
  const arcBestEl = $('arcBest');
  const arcTimeEl = $('arcTime');

  let arc = null;
  const ARC_BEST_KEY = 'shreya_arcade_best';

  function loadBest() {
    const v = parseInt(localStorage.getItem(ARC_BEST_KEY) || '0', 10);
    if (arcBestEl) arcBestEl.textContent = String(v);
    return v;
  }
  function saveBest(v) { localStorage.setItem(ARC_BEST_KEY, String(v)); }

  function openArcade() {
    if (!arcadeDialog) return;
    loadBest();
    if (typeof arcadeDialog.showModal === 'function') arcadeDialog.showModal();
    playClickSfx('open');
    resetArcadeView();
  }
  function closeArcade() {
    stopArcade();
    arcadeDialog?.close();
    playClickSfx('close');
  }

  arcadeOpenBtn?.addEventListener('click', (e) => { e.preventDefault(); openArcade(); });
  arcadeClose?.addEventListener('click', (e) => { e.preventDefault(); closeArcade(); });
  arcadeDialog?.addEventListener('click', (e) => {
    const rect = arcadeDialog.getBoundingClientRect();
    const inDialog = rect.top <= e.clientY && e.clientY <= rect.bottom && rect.left <= e.clientX && e.clientX <= rect.right;
    if (!inDialog) closeArcade();
  });
  arcadeDialog?.addEventListener('cancel', () => { stopArcade(); });

  function resetArcadeView() {
    if (arcScoreEl) arcScoreEl.textContent = '0';
    if (arcTimeEl) arcTimeEl.textContent = '30';
    if (arcMsg) arcMsg.textContent = 'GEM RUSH';
    if (arcSub) arcSub.innerHTML = 'Catch green emeralds &amp; gold stars. Dodge red TNT!<br/>Move with mouse, touch, or ← → arrow keys.';
    arcOverlay?.classList.remove('hidden');
    drawArcadeIdle();
  }

  function drawArcadeIdle() {
    if (!arcCanvas) return;
    const ctx = arcCanvas.getContext('2d');
    const W = arcCanvas.width, H = arcCanvas.height;
    ctx.clearRect(0,0,W,H);
    const g = ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#c9ecff'); g.addColorStop(0.7,'#eaf8e8'); g.addColorStop(1,'#a9d98e');
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
    for (let x=0;x<W;x+=40){ ctx.fillStyle='#8fcf72'; ctx.fillRect(x,H-40,40,20); ctx.fillStyle='#c99a68'; ctx.fillRect(x,H-20,40,20); ctx.strokeStyle='rgba(77,99,76,0.35)'; ctx.strokeRect(x,H-40,40,20); ctx.strokeRect(x,H-20,40,20); }
    const gems = [[120,120,'#6fd36a'],[260,160,'#f2c968'],[390,110,'#6fd36a']];
    gems.forEach(([x,y,c])=>{ ctx.save(); ctx.translate(x,y); ctx.rotate(Math.PI/4); ctx.fillStyle=c; ctx.fillRect(-14,-14,28,28); ctx.strokeStyle='#3f6e32'; ctx.lineWidth=3; ctx.strokeRect(-14,-14,28,28); ctx.restore(); });
    ctx.fillStyle='#7ec8ef'; ctx.fillRect(W/2-18,H-78,36,28);
    ctx.fillStyle='#f6cba8'; ctx.fillRect(W/2-16,H-104,32,28);
    ctx.fillStyle='#3d2820'; ctx.fillRect(W/2-16,H-108,32,10);
  }

  function startArcade() {
    if (!arcCanvas) return;
    ensureAudio();
    if (!musicOn) startMusic();
    const ctx = arcCanvas.getContext('2d');
    const W = arcCanvas.width, H = arcCanvas.height;
    arc = {
      running: true, score: 0, time: 30,
      player: { x: W/2, y: H-58, w: 44, h: 44, speed: 7 },
      items: [], keys: {}, spawnT: 0, last: 0, raf: 0, timerId: 0
    };
    arcOverlay?.classList.add('hidden');
    arcScoreEl.textContent = '0'; arcTimeEl.textContent = '30';
    arc.timerId = setInterval(() => {
      if (!arc || !arc.running) return;
      arc.time -= 1;
      if (arcTimeEl) arcTimeEl.textContent = String(Math.max(0, arc.time));
      if (arc.time <= 0) endArcade();
    }, 1000);
    arc.raf = requestAnimationFrame(arcLoop);
  }

  function stopArcade() {
    if (!arc) return;
    arc.running = false;
    cancelAnimationFrame(arc.raf);
    clearInterval(arc.timerId);
    arc = null;
  }

  function endArcade() {
    if (!arc) return;
    arc.running = false;
    cancelAnimationFrame(arc.raf);
    clearInterval(arc.timerId);
    const score = arc.score;
    const best = Math.max(loadBest(), score);
    saveBest(best);
    if (arcBestEl) arcBestEl.textContent = String(best);
    if (arcMsg) arcMsg.textContent = score >= 120 ? 'LEGENDARY!' : score >= 60 ? 'NICE RUN!' : 'GAME OVER';
    if (arcSub) arcSub.innerHTML = `You scored <strong>${score}</strong>. Best: <strong>${best}</strong>.<br/>Bonus XP added to your explorer score!`;
    arcOverlay?.classList.remove('hidden');
    playClickSfx('success');
    addXP(Math.max(5, Math.floor(score / 10)), 'Gem Rush bonus!');
    arc = null;
  }

  function spawnItem() {
    const W = arcCanvas.width;
    const isTnt = Math.random() < 0.28;
    const isStar = !isTnt && Math.random() < 0.25;
    arc.items.push({ x: 24 + Math.random() * (W - 48), y: -20, vy: 2.2 + Math.random() * 2.2 + Math.min(2.5, arc.score / 80), size: 26, type: isTnt ? 'tnt' : (isStar ? 'star' : 'gem') });
  }

  function drawItem(ctx, it) {
    ctx.save(); ctx.translate(it.x, it.y);
    if (it.type === 'gem') {
      ctx.rotate(Math.PI/4); ctx.fillStyle = '#63d45f'; ctx.fillRect(-12,-12,24,24);
      ctx.strokeStyle = '#2f6b2b'; ctx.lineWidth=3; ctx.strokeRect(-12,-12,24,24);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-8,-8,6,6);
    } else if (it.type === 'star') {
      ctx.fillStyle = '#f2c968'; ctx.beginPath();
      for (let i=0;i<10;i++){ const a = -Math.PI/2 + i*Math.PI/5; const r = i%2===0 ? 14 : 6; ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle='#b88a1f'; ctx.lineWidth=2; ctx.stroke();
    } else {
      ctx.fillStyle = '#d85b5b'; ctx.fillRect(-14,-14,28,28);
      ctx.strokeStyle='#7a2f2f'; ctx.lineWidth=3; ctx.strokeRect(-14,-14,28,28);
      ctx.fillStyle='#fff7e8'; ctx.font='bold 11px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('TNT',0,1);
      ctx.fillStyle='#f2c968'; ctx.fillRect(-2,-20,4,8);
    }
    ctx.restore();
  }

  function arcLoop(ts) {
    if (!arc || !arc.running) return;
    const ctx = arcCanvas.getContext('2d');
    const W = arcCanvas.width, H = arcCanvas.height;
    const dt = Math.min(32, ts - (arc.last || ts));
    arc.last = ts;
    if (arc.keys['ArrowLeft'] || arc.keys['a']) arc.player.x -= arc.player.speed;
    if (arc.keys['ArrowRight'] || arc.keys['d']) arc.player.x += arc.player.speed;
    arc.player.x = Math.max(24, Math.min(W - 24, arc.player.x));
    arc.spawnT += dt;
    const spawnEvery = Math.max(320, 780 - arc.score * 2);
    if (arc.spawnT > spawnEvery) { arc.spawnT = 0; spawnItem(); }
    for (let i = arc.items.length - 1; i >= 0; i--) {
      const it = arc.items[i];
      it.y += it.vy * (dt / 16.67);
      const dx = Math.abs(it.x - arc.player.x);
      const dy = Math.abs(it.y - arc.player.y);
      if (dx < 30 && dy < 30) {
        arc.items.splice(i, 1);
        if (it.type === 'tnt') { arc.score = Math.max(0, arc.score - 15); beep({ freq: 120, dur: 0.12, type: 'sawtooth', vol: 0.07 }); showToast('BOOM! -15', 'Avoid the TNT!', true); }
        else if (it.type === 'star') { arc.score += 15; beep({ freq: 880, dur: 0.07, type: 'square', vol: 0.07 }); beep({ freq: 1320, dur: 0.09, type: 'triangle', vol: 0.05, when: 0.05 }); }
        else { arc.score += 10; beep({ freq: 740, dur: 0.06, type: 'square', vol: 0.06 }); }
        if (arcScoreEl) arcScoreEl.textContent = String(arc.score);
        continue;
      }
      if (it.y > H + 30) arc.items.splice(i, 1);
    }
    ctx.clearRect(0,0,W,H);
    const g = ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#c9ecff'); g.addColorStop(0.7,'#eaf8e8'); g.addColorStop(1,'#a9d98e');
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    [[60,50,70],[220,35,90],[380,60,75]].forEach(([x,y,w])=>{ ctx.fillRect(x,y,w,18); ctx.fillRect(x+12,y-10,w*0.55,14); });
    for (let x=0;x<W;x+=40){ ctx.fillStyle='#8fcf72'; ctx.fillRect(x,H-40,40,20); ctx.fillStyle='#c99a68'; ctx.fillRect(x,H-20,40,20); ctx.strokeStyle='rgba(77,99,76,0.35)'; ctx.strokeRect(x,H-40,40,20); ctx.strokeRect(x,H-20,40,20); }
    arc.items.forEach(it => drawItem(ctx, it));
    const p = arc.player;
    ctx.fillStyle='rgba(47,66,52,0.18)'; ctx.fillRect(p.x-20,H-38,40,8);
    ctx.fillStyle='#4d6fa8'; ctx.fillRect(p.x-14,p.y+10,12,18); ctx.fillRect(p.x+2,p.y+10,12,18);
    ctx.fillStyle='#7ec8ef'; ctx.fillRect(p.x-18,p.y-14,36,28); ctx.strokeStyle='#2d5f80'; ctx.strokeRect(p.x-18,p.y-14,36,28);
    ctx.fillStyle='#f6cba8'; ctx.fillRect(p.x-16,p.y-42,32,28); ctx.strokeStyle='#5a3d2b'; ctx.strokeRect(p.x-16,p.y-42,32,28);
    ctx.fillStyle='#3d2820'; ctx.fillRect(p.x-16,p.y-46,32,10);
    ctx.fillStyle='#2b2220'; ctx.fillRect(p.x-8,p.y-32,4,5); ctx.fillRect(p.x+4,p.y-32,4,5);
    ctx.fillStyle='#f39aa8'; ctx.fillRect(p.x-12,p.y-24,5,3); ctx.fillRect(p.x+7,p.y-24,5,3);
    arc.raf = requestAnimationFrame(arcLoop);
  }

  arcStartBtn?.addEventListener('click', (e) => { e.preventDefault(); playClickSfx('open'); startArcade(); });
  window.addEventListener('keydown', (e) => { if (!arc || !arc.running) return; if (['ArrowLeft','ArrowRight','a','d'].includes(e.key)) { arc.keys[e.key] = true; e.preventDefault(); } });
  window.addEventListener('keyup', (e) => { if (arc) arc.keys[e.key] = false; });
  function setPlayerFromEvent(e) {
    if (!arc || !arc.running || !arcCanvas) return;
    const rect = arcCanvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const x = (clientX - rect.left) * (arcCanvas.width / rect.width);
    arc.player.x = Math.max(24, Math.min(arcCanvas.width - 24, x));
  }
  arcCanvas?.addEventListener('mousemove', setPlayerFromEvent);
  arcCanvas?.addEventListener('touchmove', (e) => { setPlayerFromEvent(e); e.preventDefault(); }, { passive: false });
  arcCanvas?.addEventListener('touchstart', (e) => { setPlayerFromEvent(e); }, { passive: true });

  loadBest();
  drawArcadeIdle();

})();
