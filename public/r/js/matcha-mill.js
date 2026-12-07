/* Matcha stone mill, three-quarter view: two granite stones on a tray, an L-shaped
   wooden handle, green powder falling from the seam. Drag sideways (or arrow keys)
   to turn the upper stone. One turn here stands for 10 minutes at a real mill
   (about 40 g an hour), so an 85 g pouch takes about 12.75 turns. */
(() => {
  const canvas = document.querySelector('[data-matcha-mill]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ORANGE = '255,56,29', GREEN = '150,196,64';
  const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
  const G_PER_TURN = 40 / 6, MIN_PER_TURN = 10, POUCH = 85;
  const TAU = Math.PI * 2, K = 0.34;               // K: ellipse squash (viewing angle)

  const root = canvas.closest('section') || document;
  const q = (k) => root.querySelector(`[data-mill="${k}"]`);
  const out = { turns: q('turns'), grams: q('grams'), time: q('time'), pouches: q('pouches'), bar: q('bar') };
  const L = {
    feed: canvas.dataset.lFeed || 'TENCHA IN',
    stone: canvas.dataset.lStone || 'GRANITE STONES',
    out: canvas.dataset.lOut || 'MATCHA',
    pouch: canvas.dataset.lPouch || '+1 POUCH · 85 G',
    hint: canvas.dataset.lHint || '← DRAG TO TURN →',
  };

  let W = 0, H = 0, dpr = 1, S = 0, cx = 0, yF = 0;
  let angle = Math.PI * 0.62, vel = reduce ? 0 : 0.5;
  const IDLE = reduce ? 0 : 0.5;
  let turned = 0, grams = 0, pouches = 0, flash = 0, touched = false;
  let drag = null, visible = true, last = 0;

  const rnd = (a, b) => a + Math.random() * (b - a);
  // fixed texture samples (angle, height 0..1) for the stone sides, and (r, angle) for the top face
  const sideU = Array.from({ length: 260 }, () => ({ a: rnd(0, TAU), h: Math.random(), s: rnd(0.6, 1.6), al: rnd(0.05, 0.22) }));
  const sideL = Array.from({ length: 180 }, () => ({ a: rnd(0, TAU), h: Math.random(), s: rnd(0.6, 1.5), al: rnd(0.04, 0.18) }));
  const topU = Array.from({ length: 220 }, () => ({ r: Math.sqrt(Math.random()), a: rnd(0, TAU), s: rnd(0.6, 1.5), al: rnd(0.05, 0.2) }));
  const flakes = Array.from({ length: 10 }, () => ({ r: Math.random() * 0.75, a: rnd(0, TAU), s: rnd(0.8, 1.6) }));
  let falling = [], settled = [];

  function geo() {
    const g = { rT: S * 0.44, dT: S * 0.035, r1: S * 0.25, h1: S * 0.1, gap: S * 0.007, r2: S * 0.245, h2: S * 0.165 };
    g.yL = yF - g.h1;                 // top of the lower stone
    g.yS = g.yL - g.gap / 2;          // the seam
    g.yU = g.yL - g.gap - g.h2;       // top of the upper stone
    return g;
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    S = Math.min(W * (W < 520 ? 0.86 : 0.84), H * 1.25);
    cx = W / 2; yF = H / 2 + S * 0.1;
  }

  const fmtTime = (min) => `${Math.floor(min / 60)} h ${String(Math.floor(min % 60)).padStart(2, '0')}`;
  function readout() {
    const turns = turned / TAU;
    if (out.turns) out.turns.textContent = turns.toFixed(1);
    if (out.grams) out.grams.textContent = `${grams.toFixed(1)} g`;
    if (out.time) out.time.textContent = fmtTime(turns * MIN_PER_TURN);
    if (out.pouches) out.pouches.textContent = String(pouches);
    if (out.bar) out.bar.style.transform = `scaleX(${Math.min(1, grams / POUCH)})`;
  }

  function grind(d) {
    const g = (Math.abs(d) / TAU) * G_PER_TURN;
    turned += Math.abs(d); grams += g;
    const G = geo();
    let n = g / 0.035;
    while (n > 0) {
      if (Math.random() < Math.min(1, n)) {
        const a = rnd(0, TAU);
        const p = { a, r: G.r1 + rnd(0, 2), z: G.h1 + G.gap / 2, vr: rnd(4, 22), vz: rnd(-6, 4), s: rnd(0.7, 1.6), al: rnd(0.45, 0.9) };
        if (reduce) settle(p); else falling.push(p);
      }
      n -= 1;
    }
    if (grams >= POUCH) {
      grams -= POUCH; pouches += 1; flash = 1;
      settled = settled.slice(-Math.round(settled.length * (grams / POUCH)));
      if (out.pouches) { out.pouches.classList.remove('is-pop'); void out.pouches.offsetWidth; out.pouches.classList.add('is-pop'); }
    }
  }
  function settle(p) {
    const G = geo(), fill = Math.min(1, grams / POUCH);
    const spread = (G.rT - G.r1 - S * 0.03) * (0.3 + 0.7 * fill);
    const r = G.r1 + S * 0.006 + Math.pow(Math.random(), 1.7) * spread;
    const hz = S * 0.028 * (0.3 + fill) * Math.max(0, 1 - (r - G.r1) / (spread + 1));
    settled.push({ a: p.a, r, z: Math.random() * hz, s: p.s, al: p.al });
    if (settled.length > 3200) settled.splice(0, settled.length - 3200);
  }

  // projection of a floor-relative point: polar (r, a) on the tray floor, height z above it
  const P = (r, a, z) => [cx + Math.cos(a) * r, yF + Math.sin(a) * r * K - z];

  function cylinder(rx, yTop, h, fillSide, stroke) {
    const ry = rx * K;
    ctx.beginPath();
    ctx.moveTo(cx - rx, yTop); ctx.lineTo(cx - rx, yTop + h);
    ctx.ellipse(cx, yTop + h, rx, ry, 0, Math.PI, 0, true);
    ctx.lineTo(cx + rx, yTop);
    ctx.ellipse(cx, yTop, rx, ry, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.fillStyle = fillSide; ctx.fill();
    ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.stroke();
  }
  function sideGrad(rx) {
    const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    g.addColorStop(0, '#141414'); g.addColorStop(0.3, '#3a3a3a'); g.addColorStop(0.6, '#2a2a2a'); g.addColorStop(1, '#111111');
    return g;
  }
  function sideTexture(rx, yTop, h, rot, pts, grooves) {
    const ry = rx * K;
    for (let i = 0; i < grooves; i++) {                 // chisel marks: they slide as the stone turns
      const a = (i / grooves) * TAU + rot, s = Math.sin(a);
      if (s < 0.08) continue;
      const x = cx + Math.cos(a) * rx, y = yTop + s * ry;
      ctx.strokeStyle = `rgba(255,255,255,${0.05 + 0.12 * s})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x, y + h - 2); ctx.stroke();
    }
    for (const p of pts) {
      const a = p.a + rot, s = Math.sin(a);
      if (s < 0.05) continue;
      ctx.fillStyle = `rgba(255,255,255,${p.al * (0.4 + 0.6 * s)})`;
      ctx.fillRect(cx + Math.cos(a) * rx * 0.995 - p.s / 2, yTop + s * ry + p.h * (h - 3) + 1, p.s, p.s);
    }
  }

  // the handle: a wooden peg standing near the rim of the upper stone
  function handle(G) {
    const pr = G.r2 * 0.8;
    const base = [cx + Math.cos(angle) * pr, G.yU + Math.sin(angle) * pr * K];
    const top = [base[0], base[1] - S * 0.14];
    const w = Math.max(6, S * 0.03), hot = !!drag;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.ellipse(base[0] + w * 0.6, base[1] + 2, w * 1.1, w * 0.45, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#060606';
    ctx.beginPath(); ctx.ellipse(base[0], base[1], w * 0.75, w * 0.32, 0, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(base[0] - w / 2, 0, base[0] + w / 2, 0);
    g.addColorStop(0, `rgba(${ORANGE},1)`); g.addColorStop(0.45, '#ff6a4f'); g.addColorStop(1, '#c42a14');
    ctx.fillStyle = g;
    ctx.fillRect(base[0] - w / 2, top[1], w, base[1] - top[1]);
    ctx.beginPath(); ctx.ellipse(base[0], base[1], w / 2, w * 0.2, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = hot ? '#ff7a62' : '#ff5a3d';
    ctx.beginPath(); ctx.ellipse(top[0], top[1], w / 2, w * 0.2, 0, 0, TAU); ctx.fill();
    if (!touched && !reduce) {               // gentle pulse around the peg until first use
      const p = (performance.now() / 1300) % 1;
      ctx.strokeStyle = `rgba(${ORANGE},${0.6 * (1 - p)})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(base[0], base[1], w * (1 + p * 2.6), w * (0.4 + p * 1.05), 0, 0, TAU); ctx.stroke();
    }
  }

  function label(x, y, tx, ty, text, align) {
    const fs = Math.max(9, Math.round(S * 0.021));
    ctx.font = `700 ${fs}px ${MONO}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width + 8;
    const pad = Math.max(24, W * 0.05);
    tx = align === 'right' ? Math.max(tx, tw + pad) : Math.min(tx, W - tw - pad);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fillText(text, tx + (align === 'left' ? 6 : -6), ty);
  }

  function grain(p) {
    const [x, y] = P(p.r, p.a, p.z);
    ctx.fillStyle = `rgba(${GREEN},${p.al})`; ctx.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s);
  }

  function draw(dt) {
    const G = geo();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // floor glow + shadow
    const glow = ctx.createRadialGradient(cx, yF, S * 0.1, cx, yF, S * 0.7);
    glow.addColorStop(0, `rgba(${ORANGE},0.09)`); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.ellipse(cx, yF + S * 0.05, G.rT * 1.04, G.rT * K * 1.05, 0, 0, TAU); ctx.fill();

    // tray: wall + floor
    cylinder(G.rT, yF - G.dT, G.dT + S * 0.012, sideGrad(G.rT), 'rgba(255,255,255,0.5)');
    ctx.beginPath(); ctx.ellipse(cx, yF - G.dT, G.rT, G.rT * K, 0, 0, TAU);
    ctx.fillStyle = '#121212'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, yF - G.dT + 3, G.rT - 6, (G.rT - 6) * K, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.stroke();

    // powder: flat band on the floor, then the back half of the heap
    const fill = Math.min(1, grams / POUCH);
    if (fill > 0.002) {
      const ro = G.r1 + (G.rT - G.r1 - S * 0.02) * (0.35 + 0.65 * fill);
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, yF, ro, ro * K, 0, 0, TAU); ctx.clip();
      ctx.fillStyle = `rgba(${GREEN},${0.08 + 0.3 * fill})`; ctx.fill(); ctx.restore();
    }
    for (const p of settled) if (Math.sin(p.a) < 0) grain(p);

    // falling powder: update, draw the back ones now
    const gr = S * 2.2;
    for (const p of falling) {
      p.vz -= gr * dt; p.z += p.vz * dt; p.r += p.vr * dt;
      if (p.z <= 0) { p.dead = true; settle(p); }
    }
    falling = falling.filter((p) => !p.dead);
    for (const p of falling) if (Math.sin(p.a) < 0) grain(p);

    // lower stone (still)
    cylinder(G.r1, G.yL, G.h1, sideGrad(G.r1), 'rgba(255,255,255,0.55)');
    sideTexture(G.r1, G.yL, G.h1, 0, sideL, 0);
    // upper stone (turns)
    cylinder(G.r2, G.yU, G.h2, sideGrad(G.r2), 'rgba(255,255,255,0.75)');
    sideTexture(G.r2, G.yU, G.h2, angle, sideU, 28);
    // seam line
    ctx.strokeStyle = `rgba(${GREEN},${0.25 + 0.35 * Math.min(1, Math.abs(vel) / 3)})`; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(cx, G.yS, G.r1, G.r1 * K, 0, 0, Math.PI); ctx.stroke();
    // top face
    ctx.beginPath(); ctx.ellipse(cx, G.yU, G.r2, G.r2 * K, 0, 0, TAU);
    const tg = ctx.createLinearGradient(cx - G.r2, G.yU - G.r2 * K, cx + G.r2, G.yU + G.r2 * K);
    tg.addColorStop(0, '#4a4a4a'); tg.addColorStop(1, '#262626');
    ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
    for (const p of topU) {
      const a = p.a + angle;
      ctx.fillStyle = `rgba(255,255,255,${p.al})`;
      ctx.fillRect(cx + Math.cos(a) * p.r * G.r2 * 0.96 - p.s / 2, G.yU + Math.sin(a) * p.r * G.r2 * K * 0.96 - p.s / 2, p.s, p.s * 0.7);
    }
    ctx.beginPath(); ctx.ellipse(cx, G.yU, G.r2 * 0.62, G.r2 * 0.62 * K, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
    // feed hole with tencha
    const fr = S * 0.036, fo = G.r2 * 0.4, fa = angle + Math.PI * 0.9;
    const fx = cx + Math.cos(fa) * fo, fy = G.yU + Math.sin(fa) * fo * K;
    ctx.beginPath(); ctx.ellipse(fx, fy, fr, fr * K * 1.1, 0, 0, TAU);
    ctx.fillStyle = '#070707'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
    for (const f of flakes) {
      const a = f.a + angle;
      ctx.fillStyle = `rgba(${GREEN},0.85)`;
      ctx.fillRect(fx + Math.cos(a) * f.r * fr - f.s, fy + Math.sin(a) * f.r * fr * K - f.s * 0.4, f.s * 2, f.s * 0.8);
    }
    // spindle cap
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(cx, G.yU, 3, 3 * K + 0.6, 0, 0, TAU); ctx.fill();

    handle(G);
    // front powder
    for (const p of settled) if (Math.sin(p.a) >= 0) grain(p);
    for (const p of falling) if (Math.sin(p.a) >= 0) grain(p);

    // labels
    const left = cx - G.rT - S * 0.04, right = cx + G.rT + S * 0.04;
    label(fx, fy, left, G.yU - S * 0.13, L.feed, 'right');
    const sa = Math.PI * 0.3;
    label(cx + Math.cos(sa) * G.r2, G.yU + G.h2 * 0.5 + Math.sin(sa) * G.r2 * K, right, G.yU - S * 0.02, L.stone, 'left');
    const ma = Math.PI * 0.62, mr = G.r1 + (G.rT - G.r1) * 0.45;
    const [mx, my] = P(mr, ma, 0);
    label(mx, my, left, yF + G.rT * K + S * 0.06, L.out, 'right');

    // hint under the tray until first use
    if (!touched) {
      ctx.font = `700 ${Math.max(10, Math.round(S * 0.022))}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(${ORANGE},0.9)`;
      ctx.fillText(L.hint, cx, Math.min(H - 14, yF + G.rT * K + S * 0.12));
    }
    // pouch flash
    if (flash > 0) {
      ctx.font = `700 ${Math.max(12, Math.round(S * 0.032))}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(${ORANGE},${Math.min(1, flash * 1.6)})`;
      ctx.fillText(L.pouch, cx, G.yU - G.r2 * K - S * 0.12 - (1 - flash) * S * 0.04);
      ctx.strokeStyle = `rgba(${ORANGE},${flash})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, yF - G.dT, G.rT + (1 - flash) * S * 0.05, (G.rT + (1 - flash) * S * 0.05) * K, 0, 0, TAU); ctx.stroke();
      flash = Math.max(0, flash - dt * 0.5);
    }
  }

  function frame(t) {
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
    if (!drag) {
      vel += (IDLE - vel) * Math.min(1, dt * 1.1);
      const d = vel * dt; angle += d; if (d) grind(d);
    }
    draw(dt); readout();
    if (visible) requestAnimationFrame(frame); else last = 0;
  }

  // ----- interaction: drag sideways like pushing the handle -----
  const touch = () => { if (!touched) { touched = true; root.classList.add('mill-touched'); } };
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, t: performance.now() };
    canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-grabbing'); touch();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const G = geo();
    const d = -(e.clientX - drag.x) / (G.r2 * 0.9);
    const now = performance.now(), dt = Math.max(8, now - drag.t) / 1000;
    angle += d; grind(d);
    vel = vel * 0.5 + (d / dt) * 0.5;
    drag.x = e.clientX; drag.t = now;
    if (reduce) { draw(0); readout(); }
  });
  const end = (e) => { if (!drag) return; drag = null; canvas.classList.remove('is-grabbing'); try { canvas.releasePointerCapture(e.pointerId); } catch (_) {} };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); touch();
    const d = (e.key === 'ArrowLeft' ? 1 : -1) * TAU / 8;
    angle += d; grind(d);
    if (reduce) { draw(0); readout(); }
  });

  resize();
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); if (reduce) draw(0); }).observe(canvas);
  else window.addEventListener('resize', resize);

  if (reduce) { grind(TAU * 4); draw(0); readout(); return; }
  new IntersectionObserver((es) => {
    const v = es[0].isIntersecting;
    if (v && !visible) { visible = true; requestAnimationFrame(frame); }
    visible = v;
  }, { rootMargin: '100px' }).observe(canvas);
  requestAnimationFrame(frame);
})();

/* Formats: segmented picker that swaps the spec sheet and the big number. */
(() => {
  const box = document.querySelector('[data-formats]');
  if (!box) return;
  const tabs = [...box.querySelectorAll('[role="tab"]')];
  const panels = [...box.querySelectorAll('[role="tabpanel"]')];
  const pick = (i, focus) => {
    tabs.forEach((t, j) => { const on = i === j; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; panels[j].hidden = !on; });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(i));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); pick((i + d + tabs.length) % tabs.length, true); }
    });
  });
})();
