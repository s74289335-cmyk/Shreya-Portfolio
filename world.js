/* ==========================================================
   WORLD — a living sky that follows your scroll.
   Scroll position sets the time of day (sunrise -> night),
   each level has its own weather. Everything is automatic.
   ========================================================== */
(() => {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const skyC = document.getElementById('skyCanvas');
  const fxC = document.getElementById('fxCanvas');
  if (!skyC) return;
  const sctx = skyC.getContext('2d');
  const fctx = fxC ? fxC.getContext('2d') : null;
  const root = document.documentElement;
  const nightTint = document.querySelector('.wx-tint i[data-t="night"]');
  const flashEl = document.querySelector('.wx-tint i[data-t="flash"]');
  const clockEl = document.getElementById('worldClock');
  const wxEl = document.getElementById('worldWx');

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const rgb = (c, a) => (a == null ? 'rgb(' : 'rgba(') + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + (a == null ? ')' : ',' + a + ')');
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  /* ---------- time of day ---------- */
  const KEYS = [
    [5.5, '#3a4a7c', '#f2a98f'], [7.5, '#8ec5ea', '#fbe3c4'], [12, '#86c8f0', '#dff2fb'],
    [16.5, '#8fc4e8', '#f6e6c2'], [18.7, '#7a82c4', '#f6a874'], [20.5, '#27376c', '#6d5c92'],
    [22.5, '#141d3f', '#263a66'], [30, '#0f1735', '#1f3157']
  ].map(k => ({ h: k[0], top: hex(k[1]), bot: hex(k[2]) }));

  function skyAt(h) {
    let i = 0;
    while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = smooth(0, 1, (h - a.h) / (b.h - a.h));
    return { top: mix(a.top, b.top, t), bot: mix(a.bot, b.bot, t) };
  }

  const env = window.WorldEnv = {
    hour: 8, night: 0, dusk: 0, overcast: 0, stars: 0, weather: 'clear',
    skyTop: KEYS[0].top, skyBot: KEYS[0].bot,
    sun: { x: 0.8, y: 0.5, a: 1 }, moon: { x: 0.5, y: 0.2, a: 0 }
  };

  /* ---------- weather ---------- */
  const MODES = {
    clear: { rain: 0, snow: 0, fire: 0, bolt: 0 },
    rain:  { rain: 1, snow: 0, fire: 0, bolt: 0 },
    snow:  { rain: 0, snow: 1, fire: 0, bolt: 0 },
    fire:  { rain: 0, snow: 0, fire: 1, bolt: 0 },
    storm: { rain: 1.4, snow: 0, fire: 0, bolt: 1 }
  };
  const OVERCAST = { clear: 0, rain: 0.55, snow: 0.35, fire: 0.05, storm: 0.8 };
  const SECTION_WEATHER = { spawn: 'clear', about: 'snow', projects: 'rain', experience: 'fire', achievements: 'storm', skills: 'snow', contact: 'fire' };
  let mode = 'clear', target = MODES.clear;
  const level = { rain: 0, snow: 0, fire: 0 };

  function setMode(m) {
    if (!MODES[m] || m === mode) return;
    mode = m; target = MODES[m]; env.weather = m;
    root.setAttribute('data-weather', m);
    if (wxEl) wxEl.textContent = m.toUpperCase();
    nextBolt = performance.now() + 1500;
  }
  root.setAttribute('data-weather', 'clear');

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) setMode(SECTION_WEATHER[e.target.id] || 'clear'); });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    Object.keys(SECTION_WEATHER).forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  /* ---------- scroll + env ---------- */
  let SW = 0, SH = 0, scrollY = 0, maxScroll = 1;
  function measure() {
    scrollY = window.scrollY || 0;
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }

  let isNight = false, lastClock = 0;
  function updateEnv(dt) {
    const p = clamp(scrollY / maxScroll, 0, 1);
    const th = 8 + p * 15.7;
    env.hour = reduced ? th : env.hour + (th - env.hour) * (1 - Math.pow(0.92, dt));
    const h = env.hour;
    env.overcast = reduced ? OVERCAST[mode] : env.overcast + (OVERCAST[mode] - env.overcast) * 0.03 * dt;
    env.night = smooth(18.8, 21.2, h);
    env.dusk = Math.max(Math.exp(-Math.pow((h - 18.6) / 1.1, 2)), Math.exp(-Math.pow((h - 6) / 0.8, 2)));
    env.stars = smooth(19.3, 21.5, h) * (1 - env.overcast * 0.8);
    const sk = skyAt(h);
    const gray = mix([122, 134, 150], [40, 48, 66], env.night);
    env.skyTop = mix(sk.top, gray, env.overcast * 0.55);
    env.skyBot = mix(sk.bot, mix(gray, [170, 178, 190], 0.4), env.overcast * 0.5);
    const u = clamp((h - 6) / 12.5, 0, 1);
    env.sun.x = 0.86 - 0.72 * u; env.sun.y = 0.56 - 0.44 * Math.sin(Math.PI * u);
    env.sun.a = smooth(5.2, 6.2, h) * (1 - smooth(17.8, 19.2, h));
    const m = clamp((h - 18.3) / 9, 0, 1);
    env.moon.x = 0.86 - 0.72 * m; env.moon.y = 0.5 - 0.4 * Math.sin(Math.PI * m);
    env.moon.a = smooth(18.6, 20.2, h);

    if (!isNight && h > 19.7) { isNight = true; root.setAttribute('data-time', 'night'); }
    else if (isNight && h < 19.1) { isNight = false; root.setAttribute('data-time', 'day'); }
    if (nightTint) nightTint.style.opacity = env.night.toFixed(3);

    if (clockEl && performance.now() - lastClock > 250) {
      lastClock = performance.now();
      const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60);
      const ap = hh >= 12 ? 'PM' : 'AM', h12 = hh % 12 === 0 ? 12 : hh % 12;
      clockEl.textContent = h12 + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap;
    }
  }
  root.setAttribute('data-time', 'day');

  /* ---------- sky + voxel hills ---------- */
  const HILLS = [
    { base: 0.85, amp: 30, rate: 0.035, col: [176, 220, 160], top: [196, 232, 176], seed: 1.3, trees: false },
    { base: 0.91, amp: 26, rate: 0.07,  col: [143, 207, 114], top: [170, 226, 140], seed: 4.1, trees: true },
    { base: 0.97, amp: 18, rate: 0.12,  col: [104, 176, 84],  top: [140, 208, 112], seed: 7.7, trees: true }
  ];
  const COL = 12;
  let shoot = null, nextShoot = 0;

  function tint(c) {
    let o = mix(c, [22, 34, 70], env.night * 0.8);
    o = mix(o, [255, 150, 95], env.dusk * 0.2 * (1 - env.night));
    return mix(o, [150, 160, 170], env.overcast * 0.3);
  }

  function drawSky(t) {
    const gr = sctx.createLinearGradient(0, 0, 0, SH);
    gr.addColorStop(0, rgb(env.skyTop)); gr.addColorStop(1, rgb(env.skyBot));
    sctx.fillStyle = gr; sctx.fillRect(0, 0, SW, SH);

    if (env.stars > 0.02) {
      sctx.fillStyle = '#fff';
      for (let i = 0; i < 90; i++) {
        sctx.globalAlpha = env.stars * (0.35 + 0.65 * Math.sin(t / 700 + i * 1.7));
        const s = hash(i, 5) > 0.85 ? 3 : 2;
        sctx.fillRect((hash(i, 1) * SW) | 0, (hash(i, 2) * SH * 0.62) | 0, s, s);
      }
      sctx.globalAlpha = 1;
      if (!reduced && env.night > 0.6) {
        if (!shoot && t > nextShoot) { shoot = { x: rand(SW * 0.3, SW * 0.9), y: rand(30, SH * 0.3), l: 1 }; nextShoot = t + rand(7000, 14000); }
        if (shoot) {
          shoot.x -= 9; shoot.y += 4; shoot.l -= 0.02;
          if (shoot.l <= 0) shoot = null;
          else for (let k = 0; k < 8; k++) { sctx.globalAlpha = shoot.l * (1 - k / 8); sctx.fillStyle = '#fff'; sctx.fillRect(shoot.x + k * 9, shoot.y - k * 4, 3, 3); }
          sctx.globalAlpha = 1;
        }
      }
    }
    if (env.moon.a > 0.02) {
      const mx = env.moon.x * SW, my = env.moon.y * SH;
      sctx.fillStyle = '#f4f1d8';
      sctx.globalAlpha = env.moon.a * 0.16; sctx.fillRect(mx - 40, my - 40, 80, 80);
      sctx.globalAlpha = env.moon.a * 0.9; sctx.fillRect(mx - 26, my - 26, 52, 52);
      sctx.fillStyle = '#d9d5b0'; sctx.fillRect(mx - 10, my - 12, 10, 10); sctx.fillRect(mx + 6, my + 6, 10, 10);
      sctx.globalAlpha = 1;
    }
    if (env.sun.a > 0.02) {
      const sx = env.sun.x * SW, sy = env.sun.y * SH;
      const sc = mix([255, 227, 138], [255, 165, 95], clamp(env.dusk * 1.4, 0, 1));
      const a = env.sun.a * (1 - env.overcast * 0.6);
      sctx.fillStyle = rgb(sc);
      sctx.globalAlpha = a * 0.16; sctx.fillRect(sx - 64, sy - 64, 128, 128);
      sctx.globalAlpha = a * 0.28; sctx.fillRect(sx - 46, sy - 46, 92, 92);
      sctx.globalAlpha = a; sctx.fillRect(sx - 30, sy - 30, 60, 60);
      sctx.globalAlpha = 1;
    }
    // clouds
    const cc = mix(mix([255, 255, 255], [150, 160, 175], env.overcast * 0.8), [70, 82, 120], env.night);
    sctx.fillStyle = rgb(cc, 0.55 + env.overcast * 0.3);
    const n = 5 + Math.round(env.overcast * 4);
    for (let i = 0; i < n; i++) {
      const w = 110 + hash(i, 6) * 110;
      const x = ((hash(i, 9) * (SW + 300) + (reduced ? 0 : t * 0.008) * (0.5 + hash(i, 4))) % (SW + 300)) - 150;
      const y = SH * (0.07 + 0.34 * hash(i, 5));
      sctx.fillRect(x, y, w, 24); sctx.fillRect(x + w * 0.15, y - 15, w * 0.4, 18); sctx.fillRect(x + w * 0.58, y - 11, w * 0.28, 14);
    }
    // voxel hills with pixel pines, shifting as you scroll
    for (let li = 0; li < HILLS.length; li++) {
      const L = HILLS[li];
      const body = rgb(tint(L.col)), topc = rgb(tint(L.top)), pine = rgb(tint(mix(L.col, [60, 130, 70], 0.5)));
      const off = scrollY * L.rate;
      const baseY = SH * L.base;
      for (let x = -COL; x < SW + COL; x += COL) {
        const idx = Math.floor((x + off) / COL);
        const s = Math.sin(idx * 0.09 + L.seed) * 0.5 + Math.sin(idx * 0.043 + L.seed * 1.9) * 0.35 + Math.sin(idx * 0.21 + L.seed * 0.7) * 0.15;
        const hy = baseY - Math.round(((s + 1) / 2) * L.amp / COL) * COL;
        const sx = x - (((off % COL) + COL) % COL);
        sctx.fillStyle = body; sctx.fillRect(sx, hy, COL + 1, SH - hy);
        sctx.fillStyle = topc; sctx.fillRect(sx, hy, COL + 1, 4);
        if (L.trees && hash(idx, L.seed) > 0.94) {
          sctx.fillStyle = pine;
          sctx.fillRect(sx - 12, hy - 12, 36, 12); sctx.fillRect(sx - 6, hy - 24, 24, 12); sctx.fillRect(sx, hy - 36, 12, 12);
        }
      }
    }
  }

  /* ---------- weather particles (front canvas) ---------- */
  let W = 0, H = 0, dpr = 1;
  let rain = [], snow = [], embers = [], flies = [], splashes = [];
  let bolt = null, flashA = 0, nextBolt = 0;

  const newDrop = (init) => ({ x: rand(-60, W + 60), y: init ? rand(-H, H) : rand(-80, -10), len: rand(10, 22), v: rand(13, 20) });
  const newFlake = (init) => ({ x: rand(0, W), y: init ? rand(0, H) : -10, s: [3, 3, 4, 6][Math.floor(Math.random() * 4)], v: rand(0.7, 1.7), ph: rand(0, 6.28) });
  const newEmber = (init) => ({ x: rand(0, W), y: init ? rand(0, H) : H + rand(0, 20), vy: -rand(0.7, 2.1), ph: rand(0, 6.28), life: init ? rand(0.2, 1) : 1, decay: rand(0.004, 0.011), s: [3, 3, 4, 5][Math.floor(Math.random() * 4)] });

  function resize() {
    SW = window.innerWidth; SH = window.innerHeight;
    skyC.width = SW; skyC.height = SH;
    if (fxC && fctx) {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = SW; H = SH;
      fxC.width = Math.floor(W * dpr); fxC.height = Math.floor(H * dpr);
      fxC.style.width = W + 'px'; fxC.style.height = H + 'px';
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const area = W * H;
      rain = Array.from({ length: clamp(Math.round(area / 6500), 90, 380) }, () => newDrop(true));
      snow = Array.from({ length: clamp(Math.round(area / 16000), 45, 140) }, () => newFlake(true));
      embers = Array.from({ length: clamp(Math.round(area / 20000), 30, 100) }, () => newEmber(true));
      flies = Array.from({ length: clamp(Math.round(area / 50000), 10, 30) }, () => ({ x: rand(0, W), y: rand(80, H), ph: rand(0, 6.28), vx: rand(-0.15, 0.15) }));
    }
    measure();
  }

  function drawRain(dt, amt) {
    const n = Math.floor(rain.length * clamp(amt / 1.4, 0, 1));
    fctx.fillStyle = 'rgba(110,165,205,0.55)';
    for (let i = 0; i < n; i++) {
      const d = rain[i];
      d.y += d.v * dt; d.x += d.v * 0.14 * dt;
      if (d.y > H - 2) {
        if (splashes.length < 50 && Math.random() < 0.5) splashes.push({ x: d.x, t: 0 });
        d.y = rand(-80, -10); d.x = rand(-60, W + 60);
      }
      const h = Math.round(d.len / 2), x = Math.round(d.x), y = Math.round(d.y);
      fctx.fillRect(x, y, 2, h); fctx.fillRect(x + 2, y + h, 2, h);
    }
    fctx.fillStyle = 'rgba(160,205,235,0.8)';
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      s.t += 0.1 * dt;
      if (s.t >= 1) { splashes.splice(i, 1); continue; }
      fctx.globalAlpha = (1 - s.t) * clamp(amt, 0, 1);
      const o = s.t * 9, up = s.t * 8;
      fctx.fillRect(Math.round(s.x - 3 - o), Math.round(H - 3 - up), 2, 2);
      fctx.fillRect(Math.round(s.x + 3 + o), Math.round(H - 3 - up), 2, 2);
    }
    fctx.globalAlpha = 1;
  }

  function drawSnow(dt, amt) {
    const n = Math.floor(snow.length * clamp(amt, 0, 1));
    fctx.globalAlpha = clamp(amt, 0, 1);
    for (let i = 0; i < n; i++) {
      const f = snow[i];
      f.ph += 0.02 * dt; f.y += f.v * dt; f.x += (Math.sin(f.ph) * 0.7 + 0.25) * dt;
      if (f.y > H + 8) { f.y = -10; f.x = rand(0, W); }
      if (f.x > W + 8) f.x = -8;
      const x = Math.round(f.x), y = Math.round(f.y);
      fctx.fillStyle = 'rgba(140,185,215,0.4)'; fctx.fillRect(x - 1, y - 1, f.s + 2, f.s + 2);
      fctx.fillStyle = '#ffffff'; fctx.fillRect(x, y, f.s, f.s);
    }
    fctx.globalAlpha = 1;
  }

  function drawEmbers(dt, amt) {
    const a = clamp(amt, 0, 1), n = Math.floor(embers.length * a);
    for (let i = 0; i < n; i++) {
      const e = embers[i];
      e.ph += 0.05 * dt; e.y += e.vy * dt; e.x += Math.sin(e.ph) * 0.5 * dt; e.life -= e.decay * dt;
      if (e.life <= 0 || e.y < -10) { Object.assign(e, newEmber(false)); continue; }
      fctx.globalAlpha = Math.min(1, e.life * 1.4) * a;
      fctx.fillStyle = e.life > 0.66 ? '#ffe38a' : e.life > 0.33 ? '#f2a03f' : '#e8603a';
      fctx.fillRect(Math.round(e.x), Math.round(e.y), e.s, e.s);
    }
    fctx.globalAlpha = 1;
  }

  function drawFlies(dt, amt) {
    for (const f of flies) {
      f.ph += 0.03 * dt;
      f.x += (Math.sin(f.ph * 0.7) * 0.5 + f.vx) * dt; f.y += Math.cos(f.ph * 0.5) * 0.35 * dt;
      if (f.x < -10) f.x = W + 10; if (f.x > W + 10) f.x = -10;
      if (f.y < 90) f.y = H - 20; if (f.y > H) f.y = 100;
      const g = (Math.sin(f.ph * 2) + 1) / 2, x = Math.round(f.x), y = Math.round(f.y);
      fctx.globalAlpha = amt * (0.25 + 0.6 * g) * 0.3; fctx.fillStyle = '#f6f08a'; fctx.fillRect(x - 3, y - 3, 9, 9);
      fctx.globalAlpha = amt * (0.35 + 0.65 * g); fctx.fillStyle = '#fffbb0'; fctx.fillRect(x, y, 3, 3);
    }
    fctx.globalAlpha = 1;
  }

  function drawBolt(dt, now) {
    if (!reduced && target.bolt && now > nextBolt) {
      nextBolt = now + rand(5000, 10000);
      const pts = []; let x = rand(W * 0.15, W * 0.85);
      for (let y = 0; y < H * 0.65; y += 36) { pts.push([Math.round(x), y]); x += rand(-26, 26); }
      bolt = { pts, life: 1 }; flashA = 0.4;
    }
    if (bolt) {
      bolt.life -= 0.09 * dt;
      if (bolt.life <= 0) bolt = null;
      else {
        fctx.globalAlpha = bolt.life; fctx.strokeStyle = '#fff8c9'; fctx.lineWidth = 4; fctx.lineJoin = 'miter';
        fctx.beginPath(); bolt.pts.forEach((p, i) => i ? fctx.lineTo(p[0], p[1]) : fctx.moveTo(p[0], p[1])); fctx.stroke();
        fctx.globalAlpha = 1;
      }
    }
    flashA = flashA > 0.003 ? flashA * Math.pow(0.9, dt) : 0;
    if (flashEl) flashEl.style.opacity = flashA.toFixed(3);
  }

  function drawFx(dt, now) {
    for (const k of ['rain', 'snow', 'fire']) {
      const diff = target[k] - level[k];
      level[k] = Math.abs(diff) < 0.005 ? target[k] : level[k] + diff * 0.04 * dt;
    }
    fctx.clearRect(0, 0, W, H);
    const fly = env.night * (1 - clamp(level.rain, 0, 1)) * (1 - 0.7 * clamp(level.snow, 0, 1));
    if (fly > 0.02) drawFlies(dt, fly);
    if (level.rain > 0) drawRain(dt, level.rain);
    if (level.snow > 0) drawSnow(dt, level.snow);
    if (level.fire > 0) drawEmbers(dt, level.fire);
    drawBolt(dt, now);
  }

  /* ---------- loop ---------- */
  let last = 0, raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - (last || now)) / 16.67, 0.2, 3);
    last = now;
    updateEnv(dt);
    drawSky(now);
    if (fctx) drawFx(dt, now);
  }

  resize();
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); if (reduced) redraw(); }, 120); });
  window.addEventListener('scroll', () => { measure(); if (reduced) redraw(); }, { passive: true });

  function redraw() { updateEnv(1); drawSky(0); }

  if (reduced) {
    if (fxC) fxC.style.display = 'none';
    redraw();
  } else {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    });
    raf = requestAnimationFrame(frame);
  }

  /* ---------- hero role line: calm typing ---------- */
  const roleEl = document.querySelector('.hero-role');
  if (roleEl && !reduced) {
    const roles = [roleEl.textContent.trim(), 'PYTHON + FASTAPI BACKENDS', 'GDGC BUILDATHON WINNER', 'OPEN TO INTERNSHIPS'];
    roleEl.innerHTML = '<span class="sr-only">' + roles[0] + '</span><span class="role-live" aria-hidden="true">' + roles[0] + '</span>';
    const live = roleEl.querySelector('.role-live');
    let r = 0, n = roles[0].length, erasing = false;
    (function step() {
      const word = roles[r];
      if (!erasing) {
        if (n < word.length) { n++; live.textContent = word.slice(0, n); return void setTimeout(step, 70); }
        erasing = true; return void setTimeout(step, 2600);
      }
      if (n > 0) { n--; live.textContent = word.slice(0, n); return void setTimeout(step, 35); }
      erasing = false; r = (r + 1) % roles.length; setTimeout(step, 250);
    })();
  }
})();
