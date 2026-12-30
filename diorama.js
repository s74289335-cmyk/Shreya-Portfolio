/* ==========================================================
   DIORAMA — interactive isometric voxel island (canvas 2D)
   Drag to rotate. Lighting follows the world clock (WorldEnv).
   ========================================================== */
(function (g) {
  'use strict';

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const rgb = (c, a) => (a == null ? 'rgb(' : 'rgba(') + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + (a == null ? ')' : ',' + a + ')');
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  const DEF = { hour: 12, night: 0, dusk: 0, overcast: 0, stars: 0, skyTop: [134, 200, 240], skyBot: [223, 242, 251],
                sun: { x: 0.62, y: 0.2, a: 1 }, moon: { x: 0.4, y: 0.2, a: 0 } };

  const P = {
    grass: hex('#8fcf72'), dirt: hex('#b07a58'), dirtD: hex('#9a6a4b'), stone: hex('#b3b9b0'),
    wood: hex('#c79b62'), trunk: hex('#8a5a3e'), leaf: hex('#6fb85c'), leaf2: hex('#5ea052'),
    roof: hex('#c8715f'), roof2: hex('#b25f50'), door: hex('#6a4a32'), glass: hex('#bfe9ff'),
    water: hex('#6bbfe8'), skin: hex('#f0cfb0'), hair: hex('#5a3f30'), shirt: hex('#8fb3e8'),
    pants: hex('#7b8fa8'), diamond: hex('#8fd7f2'), rose: hex('#e8a9b8'), gold: hex('#f2c968'), ink: hex('#3a2f2a')
  };
  const FIRE = { x: 7.0, y: 4.8, z: 1.2 };
  const NORMALS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const ACC = [hex('#8fd7f2'), hex('#f2c968'), hex('#e8a9b8'), hex('#cfa8f5'), hex('#f2b7a0')];
  const LM = [
    { x: 9, y: 6 },
    { x: 6, y: 1 },
    { x: 2, y: 8 },
    { x: 8, y: 8 },
    { x: 1, y: 2 }
  ].map((l, i) => ({
    x: l.x, y: l.y, cx: l.x + 0.5, cy: l.y + 0.5, c: ACC[i], screen: mix(ACC[i], [255, 255, 255], 0.45)
  }));

  function box(x, y, z, w, d, h, c, o) {
    const b = { x, y, z, w, d, h, c, cx: x + w / 2, cy: y + d / 2, cz: z + h / 2 };
    return o ? Object.assign(b, o) : b;
  }

  function build() {
    const B = [];
    const pond = { '7,7': 1, '8,7': 1, '7,8': 1 };
    for (let x = 0; x <= 10; x++) {
      for (let y = 0; y <= 10; y++) {
        const d = Math.hypot(x - 5, y - 5) + (hash(x, y) - 0.5) * 0.9;
        if (d <= 5.2) {
          const isPond = !!pond[x + ',' + y];
          B.push(box(x, y, 0, 1, 1, 1, P.dirt, { top: isPond ? P.water : P.grass, strip: !isPond, pond: isPond }));
        }
        for (let l = 1; l <= 3; l++) {
          if (d <= 5.2 - 1.15 * l) B.push(box(x, y, -l, 1, 1, 1, l === 3 ? P.stone : (l === 1 ? P.dirt : P.dirtD)));
        }
      }
    }
    // cabin
    for (let x = 2; x <= 4; x++) for (let y = 2; y <= 3; y++) for (let z = 1; z <= 2; z++) {
      let c = P.wood, o = null;
      if (y === 3 && x === 3 && z === 1) c = P.door;
      if (y === 3 && z === 2 && (x === 2 || x === 4)) { c = P.glass; o = { win: true }; }
      B.push(box(x, y, z, 1, 1, 1, c, o));
    }
    B.push(box(1.6, 1.6, 3, 3.8, 2.8, 0.55, P.roof));
    B.push(box(2.1, 2.05, 3.55, 2.8, 1.9, 0.55, P.roof2));
    B.push(box(2.6, 2.5, 4.1, 1.8, 1.0, 0.5, P.roof));
    B.push(box(4.0, 2.0, 3.55, 0.55, 0.55, 1.5, P.stone));
    // trees
    [[8, 3], [1, 6], [4, 9]].forEach((t) => {
      B.push(box(t[0] + 0.35, t[1] + 0.35, 1, 0.3, 0.3, 2, P.trunk));
      B.push(box(t[0] - 0.4, t[1] - 0.4, 3, 1.8, 1.8, 1, P.leaf));
      B.push(box(t[0] + 0.05, t[1] + 0.05, 4, 0.9, 0.9, 0.8, P.leaf2));
    });
    // campfire
    B.push(box(6.5, 4.69, 1, 1, 0.22, 0.22, P.trunk));
    B.push(box(6.89, 4.3, 1, 0.22, 1, 0.22, P.trunk));
    [[6.4, 4.2], [7.35, 4.2], [6.4, 5.15], [7.35, 5.15]].forEach((s) => B.push(box(s[0], s[1], 1, 0.26, 0.26, 0.3, P.stone)));
    // flowers
    [[2, 5, P.rose], [3, 6, P.gold], [6, 8, P.rose], [9, 5, P.gold], [5, 3, P.rose]].forEach((f) => {
      B.push(box(f[0] + 0.45, f[1] + 0.45, 1, 0.1, 0.1, 0.25, P.leaf2));
      B.push(box(f[0] + 0.37, f[1] + 0.37, 1.25, 0.26, 0.26, 0.16, f[2]));
    });
    // project signposts
    LM.forEach((l) => {
      B.push(box(l.x + 0.05, l.y + 0.05, 1, 0.9, 0.9, 0.3, P.stone));
      B.push(box(l.x + 0.4, l.y + 0.4, 1.3, 0.2, 0.2, 0.9, P.trunk));
      B.push(box(l.x - 0.2, l.y + 0.43, 1.95, 1.4, 0.14, 0.8, l.c));
      B.push(box(l.x - 0.1, l.y + 0.57, 2.03, 1.2, 0.03, 0.64, l.screen, { bright: true }));
      B.push(box(l.x - 0.1, l.y + 0.4, 2.03, 1.2, 0.03, 0.64, l.screen, { bright: true }));
    });
    return B;
  }

  function create(canvas, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    const boxes = build();
    const v = { W: 0, H: 0, dpr: 1, tw: 48, th: 24, zh: 24, cx: 0, cy: 0 };
    let theta = 0.62, vel = 0, dragging = false, lastX = 0, visible = true, lastT = 0, raf = 0;
    let focus = 0, goal = null, hover = false;
    const N = opts.count == null ? 5 : Math.min(5, opts.count);
    let cs = Math.cos(theta), sn = Math.sin(theta), bob = 0;
    const embers = [], smoke = [];
    let nextEmber = 0, nextSmoke = 0;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const env = () => g.WorldEnv || DEF;

    function resize(w, h, dpr) {
      v.W = w; v.H = h; v.dpr = dpr || 1;
      canvas.width = Math.floor(w * v.dpr); canvas.height = Math.floor(h * v.dpr);
      if (canvas.style) { canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; }
      const hEff = N ? h - Math.min(168, h * 0.36) : h;
      v.tw = Math.min(0.16 * w, 0.15 * hEff);
      v.th = v.tw / 2; v.zh = v.tw / 2;
      v.cx = w / 2; v.cy = (hEff + 0.5 * v.tw) / 2 + 0.05 * hEff;
    }

    function proj(x, y, z) {
      const dx = x - 5.5, dy = y - 5.5;
      const rx = dx * cs - dy * sn, ry = dx * sn + dy * cs;
      return [v.cx + (rx - ry) * v.tw / 2, v.cy + bob + (rx + ry) * v.th / 2 - z * v.zh];
    }
    function keyOf(cx, cy, cz) {
      const dx = cx - 5.5, dy = cy - 5.5;
      return dx * cs - dy * sn + dx * sn + dy * cs + cz;
    }

    function paint(c, f, b, e) {
      let r = c[0], gr = c[1], bl = c[2];
      const n = e.night;
      if (n > 0.04 && !b.bright) {
        const w = n * Math.max(0, 1 - Math.hypot(b.cx - FIRE.x, b.cy - FIRE.y) / 4.5) * 0.6;
        r += (255 - r) * w * 0.55; gr += (175 - gr) * w * 0.45; bl += (90 - bl) * w * 0.35;
      }
      if (!b.bright) { r *= 1 - n * 0.56; gr *= 1 - n * 0.48; bl *= 1 - n * 0.24; }
      const d = e.dusk * (1 - n);
      r *= 1 + d * 0.07; bl *= 1 - d * 0.14;
      r *= f; gr *= f; bl *= f;
      if (b.win && n > 0.02) { const k = n * 0.95; r += (255 * f - r) * k; gr += (214 * f - gr) * k; bl += (120 * f - bl) * k; }
      return 'rgb(' + (r | 0) + ',' + (gr | 0) + ',' + (bl | 0) + ')';
    }

    function poly(pts, fill, edge) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = proj(pts[i][0], pts[i][1], pts[i][2]);
        if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
      }
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
      if (edge) ctx.stroke();
    }
    function side(s, x0, x1, y0, y1, za, zb) {
      if (s === 0) return [[x1, y0, za], [x1, y1, za], [x1, y1, zb], [x1, y0, zb]];
      if (s === 1) return [[x0, y0, za], [x0, y1, za], [x0, y1, zb], [x0, y0, zb]];
      if (s === 2) return [[x0, y1, za], [x1, y1, za], [x1, y1, zb], [x0, y1, zb]];
      return [[x0, y0, za], [x1, y0, za], [x1, y0, zb], [x0, y0, zb]];
    }

    function drawBox(b, t, e) {
      const x0 = b.x, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.d, z0 = b.z, z1 = b.z + b.h;
      const edge = b.w > 0.2 && b.d > 0.2 && b.h > 0.2;
      let top = b.top || b.c;
      if (b.pond) top = mix(P.water, [205, 236, 250], 0.15 + 0.12 * Math.sin(t / 350 + b.x * 1.7 + b.y));
      for (let s = 0; s < 4; s++) {
        const n = NORMALS[s];
        const rx = n[0] * cs - n[1] * sn, ry = n[0] * sn + n[1] * cs;
        if (rx + ry <= 0.001) continue;
        const f = (rx - ry) < 0 ? 0.82 : 0.66;
        if (b.strip) {
          const zs = z1 - 0.3;
          poly(side(s, x0, x1, y0, y1, z0, zs), paint(b.c, f, b, e), edge);
          poly(side(s, x0, x1, y0, y1, zs, z1), paint(top, f, b, e), edge);
        } else {
          poly(side(s, x0, x1, y0, y1, z0, z1), paint(b.c, f, b, e), edge);
        }
      }
      poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], paint(top, 1, b, e), edge);
    }

    function dynamic(t) {
      const D = [];
      const b = Math.sin(t / 420) * 0.03, x = 4.6, y = 5.6, z = 1 + b;
      D.push(box(x - 0.24, y - 0.1, z, 0.22, 0.22, 0.5, P.pants));
      D.push(box(x + 0.02, y - 0.1, z, 0.22, 0.22, 0.5, P.pants));
      D.push(box(x - 0.26, y - 0.13, z + 0.5, 0.52, 0.28, 0.55, P.shirt));
      D.push(box(x - 0.43, y - 0.1, z + 0.5, 0.16, 0.22, 0.5, P.skin));
      D.push(box(x + 0.27, y - 0.1, z + 0.5, 0.16, 0.22, 0.5, P.skin));
      D.push(box(x - 0.24, y - 0.12, z + 1.05, 0.48, 0.46, 0.46, P.skin));
      D.push(box(x - 0.26, y - 0.14, z + 1.43, 0.52, 0.5, 0.14, P.hair));
      D.push(box(x - 0.26, y - 0.14, z + 1.05, 0.52, 0.1, 0.4, P.hair));
      D.push(box(x - 0.14, y + 0.34, z + 1.25, 0.09, 0.03, 0.1, P.ink));
      D.push(box(x + 0.05, y + 0.34, z + 1.25, 0.09, 0.03, 0.1, P.ink));
      const dz = 3.3 + Math.sin(t / 600) * 0.18;
      D.push(box(x - 0.17, y - 0.17, dz, 0.34, 0.34, 0.34, P.diamond, { bright: true }));
      for (let i = 0; i < N; i++) {
        const l = LM[i], s = focus === i ? 0.46 : 0.3, z = 3.15 + Math.sin(t / 500 + i * 2) * 0.1;
        D.push(box(l.cx - s / 2, l.cy - s / 2, z, s, s, s, l.c, { bright: true }));
      }
      return D;
    }

    function depthOf(l) {
      const dx = l.cx - 5.5, dy = l.cy - 5.5;
      return dx * (cs + sn) + dy * (cs - sn);
    }
    function updateFocus() {
      if (!N) return;
      let bi = 0, bd = -1e9, cur = 0;
      for (let i = 0; i < N; i++) { const dd = depthOf(LM[i]); if (dd > bd) { bd = dd; bi = i; } if (i === focus) cur = dd; }
      if (bi !== focus && bd > cur + 0.4) { focus = bi; if (opts.onFocus) opts.onFocus(bi); }
    }
    function bestTheta(i) {
      const l = LM[i], dx = l.cx - 5.5, dy = l.cy - 5.5;
      let bt = 0, bd = -1e9;
      for (let a = 0; a < 6.2832; a += 0.01) { const dd = dx * (Math.cos(a) + Math.sin(a)) + dy * (Math.cos(a) - Math.sin(a)); if (dd > bd) { bd = dd; bt = a; } }
      return bt;
    }
    function rotateTo(i) {
      const t0 = bestTheta(i);
      const g2 = t0 + 6.2832 * Math.round((theta - t0) / 6.2832);
      if (reduced) { theta = g2; render(performance.now()); } else goal = g2;
    }
    function drawRing(t) {
      if (!N) return;
      const l = LM[focus], r = 0.95, z = 1.03;
      const pts = [[l.cx - r, l.cy - r], [l.cx + r, l.cy - r], [l.cx + r, l.cy + r], [l.cx - r, l.cy + r]].map((p) => proj(p[0], p[1], z));
      const a = 0.5 + 0.3 * Math.sin(t / 260);
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      ctx.fillStyle = rgb(l.c, 0.14); ctx.fill();
      ctx.strokeStyle = rgb(l.c, a); ctx.lineWidth = 2.5; ctx.stroke();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(28,38,24,0.28)';
    }
    function drawBeam(t) {
      if (!N) return;
      const l = LM[focus];
      const b = proj(l.cx, l.cy, 1.3), tp = proj(l.cx, l.cy, 5.6), w = v.tw * 0.5;
      const gr = ctx.createLinearGradient(0, tp[1], 0, b[1]);
      const a = 0.16 + 0.07 * Math.sin(t / 300);
      gr.addColorStop(0, rgb(l.c, 0)); gr.addColorStop(1, rgb(l.c, a));
      ctx.fillStyle = gr; ctx.fillRect(b[0] - w / 2, tp[1], w, b[1] - tp[1]);
    }

    function drawSky(t, e) {
      const W = v.W, H = v.H;
      const gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, rgb(e.skyTop)); gr.addColorStop(1, rgb(e.skyBot));
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      if (e.stars > 0.02) {
        for (let i = 0; i < 40; i++) {
          ctx.globalAlpha = e.stars * (0.45 + 0.55 * Math.sin(t / 600 + i * 2.1));
          ctx.fillStyle = '#fff';
          ctx.fillRect((hash(i, 1) * W) | 0, (hash(i, 2) * H * 0.7) | 0, 2, 2);
        }
        ctx.globalAlpha = 1;
      }
      if (e.moon && e.moon.a > 0.02) {
        const mx = e.moon.x * W, my = e.moon.y * H * 0.8;
        ctx.globalAlpha = e.moon.a * 0.2; ctx.fillStyle = '#f4f1d8'; ctx.fillRect(mx - 22, my - 22, 44, 44);
        ctx.globalAlpha = e.moon.a; ctx.fillRect(mx - 15, my - 15, 30, 30);
        ctx.fillStyle = '#d9d5b0'; ctx.fillRect(mx - 6, my - 8, 6, 6); ctx.fillRect(mx + 3, my + 3, 6, 6);
        ctx.globalAlpha = 1;
      }
      if (e.sun && e.sun.a > 0.02) {
        const sx = e.sun.x * W, sy = e.sun.y * H * 0.8;
        const c = mix([255, 227, 138], [255, 170, 100], clamp(e.dusk * 1.4, 0, 1));
        ctx.globalAlpha = e.sun.a * 0.22 * (1 - e.overcast * 0.6); ctx.fillStyle = rgb(c); ctx.fillRect(sx - 30, sy - 30, 60, 60);
        ctx.globalAlpha = e.sun.a * (1 - e.overcast * 0.6); ctx.fillRect(sx - 20, sy - 20, 40, 40);
        ctx.globalAlpha = 1;
      }
      const cc = mix(mix([255, 255, 255], [150, 160, 175], e.overcast * 0.8), [70, 82, 120], e.night);
      ctx.fillStyle = rgb(cc, 0.6 + e.overcast * 0.25);
      for (let i = 0; i < 4; i++) {
        const w = 70 + hash(i, 6) * 60;
        const x = ((hash(i, 9) * (W + 200) + t * 0.006 * (0.6 + hash(i, 4))) % (W + 200)) - 100;
        const y = H * (0.08 + 0.12 * i);
        ctx.fillRect(x, y, w, 16); ctx.fillRect(x + w * 0.15, y - 10, w * 0.4, 12); ctx.fillRect(x + w * 0.58, y - 7, w * 0.26, 9);
      }
    }

    function glow(px, py, r, color, a) {
      const gr = ctx.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, rgb(color, a)); gr.addColorStop(1, rgb(color, 0));
      ctx.fillStyle = gr; ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }

    function drawFlame(t) {
      const p = proj(FIRE.x, FIRE.y, FIRE.z);
      const u = Math.max(2, Math.round(v.tw / 14));
      const f1 = Math.sin(t / 90) * 0.5 + 0.5, f2 = Math.sin(t / 57 + 1) * 0.5 + 0.5;
      const px = p[0], py = p[1];
      ctx.fillStyle = '#e8603a'; ctx.fillRect(px - 2.5 * u, py - (4 + f1 * 1.4) * u, 5 * u, (4 + f1 * 1.4) * u);
      ctx.fillStyle = '#f2a03f'; ctx.fillRect(px - 1.7 * u, py - (3 + f2 * 1.4) * u, 3.4 * u, (3 + f2 * 1.4) * u);
      ctx.fillStyle = '#ffe38a'; ctx.fillRect(px - 0.9 * u, py - (1.8 + f1 * 0.9) * u, 1.8 * u, (1.8 + f1 * 0.9) * u);
      ctx.fillStyle = '#e8603a'; ctx.fillRect(px + (f2 - 0.5) * 3 * u - u / 2, py - (5.2 + f2 * 1.2) * u, u, u);
    }

    function render(t) {
      const e = env();
      const dtm = Math.min(64, t - lastT || 16);
      lastT = t;
      ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(28,38,24,0.28)'; ctx.lineJoin = 'round';
      drawSky(t, e);
      cs = Math.cos(theta); sn = Math.sin(theta);
      bob = Math.sin(t / 1400) * v.zh * 0.12;

      updateFocus();
      const ground = [], objs = [];
      const all = boxes.concat(dynamic(t));
      for (let i = 0; i < all.length; i++) { const b = all[i]; b.k = keyOf(b.cx, b.cy, b.cz); (b.z <= 0 ? ground : objs).push(b); }
      objs.push({ k: keyOf(FIRE.x, FIRE.y, FIRE.z + 0.3), fn: () => drawFlame(t) });
      const cmp = (a, b) => a.k - b.k;
      ground.sort(cmp); objs.sort(cmp);
      for (let i = 0; i < ground.length; i++) drawBox(ground[i], t, e);
      drawRing(t);
      for (let i = 0; i < objs.length; i++) { const it = objs[i]; if (it.fn) it.fn(); else drawBox(it, t, e); }
      drawBeam(t);

      // smoke + embers (world space, so they rotate with the island)
      if (t > nextSmoke) { nextSmoke = t + 240; smoke.push({ x: 4.2 + Math.random() * 0.2, y: 2.2 + Math.random() * 0.2, z: 5.1, l: 1 }); }
      if (t > nextEmber) { nextEmber = t + 130; embers.push({ x: FIRE.x + (Math.random() - 0.5) * 0.3, y: FIRE.y + (Math.random() - 0.5) * 0.3, z: 1.5, l: 1, ph: Math.random() * 6 }); }
      const sc = mix([236, 236, 236], [90, 100, 130], e.night);
      for (let i = smoke.length - 1; i >= 0; i--) {
        const s = smoke[i];
        s.z += 0.0007 * dtm; s.x += 0.00022 * dtm; s.l -= 0.00028 * dtm;
        if (s.l <= 0) { smoke.splice(i, 1); continue; }
        const p = proj(s.x, s.y, s.z), sz = 4 + (1 - s.l) * 6;
        ctx.fillStyle = rgb(sc, s.l * 0.45); ctx.fillRect(p[0] - sz / 2, p[1] - sz / 2, sz, sz);
      }
      for (let i = embers.length - 1; i >= 0; i--) {
        const m = embers[i];
        m.ph += 0.004 * dtm; m.z += 0.0011 * dtm; m.x += Math.sin(m.ph) * 0.0006 * dtm; m.l -= 0.00055 * dtm;
        if (m.l <= 0) { embers.splice(i, 1); continue; }
        const p = proj(m.x, m.y, m.z);
        ctx.fillStyle = m.l > 0.5 ? rgb([255, 227, 138], m.l) : rgb([242, 120, 60], m.l * 1.5);
        ctx.fillRect(p[0], p[1], 3, 3);
      }
      // night glows
      if (e.night > 0.05) {
        const fp = proj(FIRE.x, FIRE.y, FIRE.z);
        glow(fp[0], fp[1], v.tw * 3.2, [255, 170, 80], 0.5 * e.night);
        [[2.5, 4.05], [4.5, 4.05]].forEach((w) => {
          const wp = proj(w[0], w[1], 2.5);
          glow(wp[0], wp[1], v.tw * 1.4, [255, 214, 120], 0.38 * e.night);
        });
      }
    }

    /* ---------- interaction + loop ---------- */
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { lastT = 0; return; }
      if (!dragging) {
        if (goal !== null) { theta += (goal - theta) * 0.09; if (Math.abs(goal - theta) < 0.002) { theta = goal; goal = null; } }
        else { vel *= 0.94; theta += vel + (hover ? 0 : 0.0005 * Math.min(3, (now - (lastT || now)) / 16.67)); }
      }
      render(now);
    }

    if (typeof canvas.addEventListener === 'function') {
      canvas.addEventListener('pointerdown', (ev) => {
        dragging = true; goal = null; lastX = ev.clientX;
        if (canvas.setPointerCapture) { try { canvas.setPointerCapture(ev.pointerId); } catch (x) { /* ignore */ } }
        canvas.classList.add('grabbing');
      });
      canvas.addEventListener('pointermove', (ev) => {
        if (!dragging) return;
        const dx = ev.clientX - lastX; lastX = ev.clientX;
        theta += dx * 0.012; vel = dx * 0.012;
        if (reduced) render(performance.now());
      });
      const end = () => { dragging = false; canvas.classList.remove('grabbing'); };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
      const host = canvas.parentElement;
      if (host && host.addEventListener) { host.addEventListener('pointerenter', () => { hover = true; }); host.addEventListener('pointerleave', () => { hover = false; }); }
      canvas.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowLeft') { theta -= 0.2; goal = null; ev.preventDefault(); }
        if (ev.key === 'ArrowRight') { theta += 0.2; goal = null; ev.preventDefault(); }
        if (reduced) render(performance.now());
      });
    }

    function fit() {
      const host = canvas.parentElement;
      if (!host) return;
      resize(host.clientWidth || 520, host.clientHeight || 440, Math.min(window.devicePixelRatio || 1, 2));
      if (reduced) render(performance.now());
    }

    if (!opts.manual) {
      fit();
      if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(canvas.parentElement);
      else window.addEventListener('resize', fit);
      if (typeof IntersectionObserver === 'function') new IntersectionObserver((en) => { visible = en[0].isIntersecting; }, { threshold: 0.05 }).observe(canvas);
      if (reduced) setInterval(() => { if (visible) render(performance.now()); }, 2000);
      else raf = requestAnimationFrame(frame);
    }

    if (N) { theta = bestTheta(0); if (opts.onFocus) opts.onFocus(0); }
    return { render, resize, rotateTo, setTheta: (a) => { theta = a; } };
  }

  function projectUI() {
    const card = document.getElementById('projCard');
    const cards = Array.from(document.querySelectorAll('.quest-card')).slice(0, 5);
    if (!card || !cards.length) { if (card) card.style.display = 'none'; return { count: 0, show() {}, bind() {} }; }
    const txt = (c, s) => { const n = c.querySelector(s); return n ? n.textContent.trim() : ''; };
    const P = cards.map((c) => ({
      type: txt(c, '.quest-type'), title: txt(c, '.quest-title'), desc: txt(c, '.quest-desc'), status: txt(c, '.quest-status'),
      tags: Array.from(c.querySelectorAll('.loot')).map((x) => x.textContent.trim()),
      demo: (c.querySelector('a.mc-btn.primary') || {}).href, code: (c.querySelector('a.mc-btn:not(.primary)') || {}).href,
      caseBtn: c.querySelector('[data-open-case]')
    }));
    const $ = (id) => document.getElementById(id);
    const dots = []; let diorama = null;
    P.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pc-dot'; b.setAttribute('aria-label', 'Show project ' + (i + 1) + ': ' + p.title);
      b.addEventListener('click', () => { if (diorama) diorama.rotateTo(i); });
      $('pcDots').appendChild(b); dots.push(b);
    });
    const link = (label, href, primary) => {
      const a = document.createElement('a');
      a.className = 'pc-btn' + (primary ? ' primary' : ''); a.textContent = label; a.href = href; a.target = '_blank'; a.rel = 'noreferrer';
      return a;
    };
    function show(i) {
      const p = P[i];
      if (!p) return;
      card.style.setProperty('--acc', rgb(ACC[i] || ACC[0]));
      $('pcKicker').textContent = 'PROJECT ' + (i + 1) + ' / ' + P.length + '  ·  ' + p.type;
      const st = $('pcStatus'); st.textContent = p.status; st.className = 'pc-status ' + (/live/i.test(p.status) ? 'live' : 'wip');
      $('pcTitle').textContent = p.title; $('pcDesc').textContent = p.desc;
      const tags = $('pcTags'); tags.textContent = '';
      p.tags.slice(0, 4).forEach((t) => { const s = document.createElement('span'); s.className = 'pc-tag'; s.textContent = t; tags.appendChild(s); });
      const act = $('pcActions'); act.textContent = '';
      if (p.demo) act.appendChild(link('Live demo ↗', p.demo, true));
      if (p.code) act.appendChild(link('Code', p.code, false));
      if (p.caseBtn) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'pc-btn'; b.textContent = 'Details';
        b.addEventListener('click', () => p.caseBtn.click()); act.appendChild(b);
      }
      dots.forEach((d, k) => d.classList.toggle('active', k === i));
      card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    }
    return { count: P.length, show, bind(d) { diorama = d; } };
  }

  g.createDiorama = create;
  if (typeof document !== 'undefined') {
    const c = document.getElementById('dioramaCanvas');
    if (c) { const ui = projectUI(); ui.bind(create(c, { count: ui.count, onFocus: ui.show })); }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { create };
})(typeof window !== 'undefined' ? window : globalThis);
