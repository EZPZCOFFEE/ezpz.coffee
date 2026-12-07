/* "Ready in seconds": a glass of hot water inside a quiet stopwatch dial. An EZPZ pouch,
   drawn in the same line style, tips in and pours freeze-dried crystals; they sink and bloom
   into coffee. Stir in circles: the spoon goes round the glass with your pointer (hover with a
   mouse, drag on touch) and the swirl follows your direction. The stopwatch stops when the last
   crystal has dissolved. */
(() => {
  const canvas = document.querySelector('[data-instant-cup]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ORANGE = '255,56,29';
  const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
  const TAU = Math.PI * 2, K = 0.28, N = 64, DIAL = 15;
  const root = canvas.closest('section') || document;
  const q = (k) => root.querySelector(`[data-cup="${k}"]`);
  const out = { secs: q('secs'), pct: q('pct'), stirs: q('stirs'), cups: q('cups'), bar: q('bar') };
  const L = {
    pouring: canvas.dataset.lPouring || 'POURING',
    dissolving: canvas.dataset.lDissolving || 'DISSOLVING',
    ready: canvas.dataset.lReady || 'READY IN',
    hint: canvas.dataset.lHint || 'MOVE THE SPOON TO STIR',
  };

  let W = 0, H = 0, dpr = 1, S = 0, cx = 0, cy = 0;
  let energy = 0, omega = 0.3, swirlT = 0, stirred = 0;
  let su = 0.3, sv = 0.2, tu = 0.3, tv = 0.2, svx = 0, svy = 0, dir = 1;   // spoon bowl, top view, unit circle = glass
  let state = 'pour', tState = 0, elapsed = 0, cups = 0, touched = false, started = false;
  let crystals = [], plumes = [], ripples = [], poured = 0, active = false, idleT = 9, visible = false, last = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);

  const blob = document.createElement('canvas'); blob.width = blob.height = 64;
  { const b = blob.getContext('2d'), g = b.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(112,64,26,1)'); g.addColorStop(0.45, 'rgba(98,56,22,0.5)'); g.addColorStop(1, 'rgba(80,46,18,0)');
    b.fillStyle = g; b.fillRect(0, 0, 64, 64); }

  function geo() {
    const g = { yT: cy - S * 0.19, yB: cy + S * 0.27, Rt: S * 0.19, Rb: S * 0.158, wall: S * 0.011, base: S * 0.045 };
    g.yIB = g.yB - g.base; g.yL = g.yT + S * 0.08;
    g.dy = (g.yT + g.yB) / 2 - S * 0.02; g.Rd = S * 0.43;
    return g;
  }
  const Rout = (G, y) => G.Rb + (G.Rt - G.Rb) * (G.yB - y) / (G.yB - G.yT);
  const Rin = (G, y) => Rout(G, y) - G.wall;
  const P = (G, r, a, y) => { const R = Rin(G, y) * r; return [cx + Math.cos(a) * R, y + Math.sin(a) * R * K]; };

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    S = Math.min(W * (W < 520 ? 0.98 : 0.86), H * 0.95);
    cx = W / 2; cy = H / 2 + S * 0.03;
  }

  function newCup() { crystals = []; plumes = []; ripples = []; poured = 0; state = 'pour'; tState = 0; elapsed = 0; started = false; }
  const dissolved = () => Math.max(0, 1 - crystals.reduce((s, c) => s + c.m, 0) / N - (N - crystals.length) / N);

  function readout() {
    const d = dissolved();
    if (out.secs) out.secs.textContent = `${elapsed.toFixed(1)} s`;
    if (out.pct) out.pct.textContent = `${Math.round(d * 100)}%`;
    if (out.stirs) out.stirs.textContent = String(Math.floor(stirred));
    if (out.cups) out.cups.textContent = String(cups);
    if (out.bar) out.bar.style.transform = `scaleX(${d})`;
  }

  // pouch placement: its open top edge points down into the glass
  // pour choreography (seconds into 'pour'): glide in upright, tip over, pour, tip back and leave
  const P_IN = 0.45, P_TIP = 0.85, P_END = 2.25, P_OUT = 2.75;
  const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  function pouchPose(G) {
    const t = state === 'pour' ? tState : P_OUT;
    const tip = t < P_END ? ease((t - P_IN) / (P_TIP - P_IN)) : 1 - ease((t - P_END) / (P_OUT - P_END));
    const tilt = 0.25 + tip * 1.95;                                   // upright-ish -> mouth pointing down into the glass
    const slide = 1 - ease(t / P_IN) + ease((t - P_END) / (P_OUT - P_END));
    const pw = S * 0.15, ph = S * 0.2;
    const mouth = [cx - G.Rt * 0.12 - slide * S * 0.18, G.yT - S * 0.1 - slide * S * 0.06];
    const ox = Math.sin(tilt) * ph / 2, oy = -Math.cos(tilt) * ph / 2;     // centre -> top-edge vector after rotation
    const len = Math.hypot(ox, oy);
    return { tilt, tip, pw, ph, mouth, out: [ox / len, oy / len], c: [mouth[0] - ox, mouth[1] - oy],
      alpha: Math.min(1, t / 0.25) * (1 - ease((t - P_END - 0.2) / (P_OUT - P_END - 0.2))) };
  }

  function update(dt) {
    const G = geo();
    tState += dt; idleT += dt;
    // the spoon eases to the pointer; its speed is the stirring
    // the spoon eases to the pointer; how fast it travels is the stirring, its turn sets the swirl
    if (!active && idleT > 1.5) { const t = performance.now() / 3000; tu = 0.32 * Math.cos(t); tv = 0.32 * Math.sin(t); }
    const pu = su, pv = sv;
    su += (tu - su) * Math.min(1, dt * 16); sv += (tv - sv) * Math.min(1, dt * 16);
    const du = su - pu, dv = sv - pv;
    svx = du / Math.max(dt, 1e-3); svy = dv / Math.max(dt, 1e-3);
    const speed = Math.hypot(du, dv) / Math.max(dt, 1e-3);
    const target = Math.min(1, speed / 3.2);
    energy += (target - energy) * Math.min(1, dt * (target > energy ? 8 : 1.2));
    const turn = pu * dv - pv * du;
    if (Math.abs(turn) > 1e-4) dir += (Math.sign(turn) - dir) * Math.min(1, dt * 4);
    stirred += Math.hypot(du, dv) / 3;
    omega = (0.3 + 5.5 * energy) * dir;
    swirlT += omega * dt;

    if (state === 'pour') {
      const want = Math.min(N, Math.floor(Math.max(0, tState - P_TIP + 0.1) / (P_END - P_TIP) * N));
      const pp = pouchPose(G);
      while (poured < want) {
        // a steady trickle from along the open edge, nudged out of the mouth
        const along = rnd(-0.3, 0.3) * pp.pw, v0 = S * rnd(0.08, 0.16);
        crystals.push({ x: pp.mouth[0] - pp.out[1] * along * 0.3, y: pp.mouth[1] + pp.out[0] * along * 0.3,
          vx: pp.out[0] * v0 + rnd(-1, 1) * S * 0.01, vy: pp.out[1] * v0, inL: false, m: 1, r: 0, a: 0, ly: 0,
          size: rnd(0.006, 0.013), rot: rnd(0, TAU), spin: rnd(-4, 4), shade: rnd(0.75, 1.15),
          verts: Array.from({ length: 5 }, (_, k) => ({ a: (k / 5) * TAU + rnd(-0.4, 0.4), r: rnd(0.55, 1) })) });
        poured++;
      }
      if (poured >= N && tState > P_OUT) { state = 'dissolve'; tState = 0; }
    }
    const g = S * 2.4;
    for (const c of crystals) {
      if (!c.inL) {
        c.vy += g * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.spin * dt;
        const Rs = Rin(G, G.yL);
        if (c.y >= G.yL + rnd(-1, 1) * Rs * K * 0.6) {
          const fx = Math.max(-0.95, Math.min(0.95, (c.x - cx) / Rs));
          c.r = Math.min(0.92, Math.abs(fx) + rnd(0.05, 0.35));
          const ca = Math.acos(Math.max(-1, Math.min(1, fx / c.r)));
          c.a = Math.random() < 0.5 ? ca : -ca;
          c.ly = G.yL; c.inL = true; c.sink = rnd(0.05, 0.14) * S;
          if (Math.random() < 0.4) ripples.push({ x: c.x, t: 0 });
          started = true;
        }
      } else if (c.m > 0) {
        c.ly = Math.min(G.yIB - S * 0.01, c.ly + c.sink * dt * (1 - energy * 0.7));
        c.a += omega * (1.3 - 0.6 * c.r) * dt;
        c.rot += (c.spin * 0.3 + omega) * dt;
        const k = 0.075 + 0.42 * energy;                      // ~15 s on its own, ~3-4 s stirred well
        const dm = Math.min(c.m, k * dt * c.shade);
        c.m -= dm;
        if (Math.random() < dm * 30 && plumes.length < 700)
          plumes.push({ r: c.r, a: c.a, y: c.ly, s: rnd(0.02, 0.04) * S, al: rnd(0.45, 0.75), vy: rnd(0.01, 0.05) * S, t: 0, ph: rnd(0, TAU) });
      }
    }
    for (const p of plumes) {
      p.t += dt;
      p.a += omega * (1.3 - 0.6 * p.r) * dt + Math.sin(p.t * 1.7 + p.ph) * 0.15 * dt;
      p.r = Math.min(0.95, Math.max(0.02, p.r + dt * (0.03 + 0.1 * energy) * Math.sin(p.ph + p.t)));
      p.y = Math.min(G.yIB - 4, p.y + p.vy * dt * (1 - energy * 0.5));
      p.s += dt * S * (0.018 + 0.04 * energy);
      p.al *= Math.pow(0.8, dt);
    }
    plumes = plumes.filter((p) => p.al > 0.02);
    for (const r of ripples) r.t += dt;
    ripples = ripples.filter((r) => r.t < 0.8);

    if (started && state !== 'ready' && state !== 'drain') elapsed += dt;
    if (state === 'dissolve' && dissolved() >= 0.999) {
      state = 'ready'; tState = 0; cups += 1;
      if (out.cups) { out.cups.classList.remove('is-pop'); void out.cups.offsetWidth; out.cups.classList.add('is-pop'); }
    }
    if (state === 'ready' && tState > 3.4) { state = 'drain'; tState = 0; }
    if (state === 'drain' && tState > 0.9) newCup();
  }

  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

  function liquidPath(G, keep) {
    const Rs = Rin(G, G.yL), Rb = Rin(G, G.yIB);
    if (!keep) ctx.beginPath();
    ctx.moveTo(cx - Rs, G.yL); ctx.lineTo(cx - Rb, G.yIB);
    ctx.ellipse(cx, G.yIB, Rb, Rb * K, 0, Math.PI, 0, true);
    ctx.lineTo(cx + Rs, G.yL);
    ctx.ellipse(cx, G.yL, Rs, Rs * K, 0, 0, -Math.PI, true);
    ctx.closePath();
  }

  function crystal(c, x, y, sz, al) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(c.rot);
    ctx.beginPath();
    c.verts.forEach((v, i) => { const px = Math.cos(v.a) * v.r * sz, py = Math.sin(v.a) * v.r * sz; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath();
    ctx.fillStyle = `rgba(${Math.round(122 * c.shade)},${Math.round(72 * c.shade)},${Math.round(30 * c.shade)},${al})`; ctx.fill();
    ctx.fillStyle = `rgba(236,186,120,${0.55 * al})`;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(c.verts[0].a) * sz * 0.9, Math.sin(c.verts[0].a) * sz * 0.9); ctx.lineTo(Math.cos(c.verts[1].a) * sz * 0.8, Math.sin(c.verts[1].a) * sz * 0.8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function dial(G) {
    const x = cx, y = G.dy, R = G.Rd;
    ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
    for (let i = 0; i < DIAL; i++) {
      const a = -Math.PI / 2 + (i / DIAL) * TAU, l = i % 5 === 0 ? S * 0.02 : S * 0.01;
      ctx.strokeStyle = `rgba(255,255,255,${i % 5 === 0 ? 0.35 : 0.16})`;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (R - l), y + Math.sin(a) * (R - l)); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); ctx.stroke();
    }
    if (state === 'ready' && tState < 1.2) {
      ctx.strokeStyle = `rgba(${ORANGE},${0.5 * (1 - tState / 1.2)})`; ctx.lineWidth = S * 0.012 * (1 - tState / 1.2) + 1;
      ctx.beginPath(); ctx.arc(x, y, R + S * 0.03 * tState, 0, TAU); ctx.stroke();
    }
    const f = Math.min(1, elapsed / DIAL);
    if (f > 0) {
      const a1 = -Math.PI / 2 + f * TAU;
      ctx.strokeStyle = `rgba(${ORANGE},0.95)`; ctx.lineWidth = Math.max(2, S * 0.005);
      ctx.beginPath(); ctx.arc(x, y, R, -Math.PI / 2, a1); ctx.stroke();
      ctx.fillStyle = `rgb(${ORANGE})`;
      ctx.beginPath(); ctx.arc(x + Math.cos(a1) * R, y + Math.sin(a1) * R, Math.max(3.5, S * 0.008), 0, TAU); ctx.fill();
    }
  }

  // ---- teaspoon, drawn in the same line style as the glass ----
  function spoonGeom(G) {
    const yb = G.yL + (G.yIB - G.yL) * 0.62, Rb = Rin(G, yb) * 0.72;
    const bowl = [cx + su * Rb, yb + sv * Rb * K];
    // the handle always rests on the front-right of the rim, so it never cuts through the glass
    const rim = [cx + G.Rt * (0.5 + 0.28 * su), G.yT + G.Rt * K * (0.55 + 0.3 * sv)];
    const top = [bowl[0] + (rim[0] - bowl[0]) * 1.5, bowl[1] + (rim[1] - bowl[1]) * 1.5];
    return { bowl, top };
  }
  // a teaspoon: rounded paddle, long tapering handle, slim neck, egg-shaped bowl (a third of its length)
  const ss = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const BOWL0 = 0.64;
  function spoonWidth(t) {
    const pk = 0.0135, hd = 0.0072, nk = 0.0036, bw = 0.0235;
    if (t < 0.05) return S * pk * Math.sqrt(Math.max(0, 1 - Math.pow((0.05 - t) / 0.05, 2)));
    if (t < 0.42) return S * (pk - (pk - hd) * ss((t - 0.05) / 0.37));
    if (t < BOWL0) return S * (hd - (hd - nk) * ss((t - 0.42) / (BOWL0 - 0.42)));
    const q = (t - BOWL0) / (1 - BOWL0);                      // 0..1 along the bowl
    const egg = bw * Math.sqrt(Math.max(0, 1 - Math.pow((q - 0.56) / 0.44, 2))) * (1 - 0.12 * q);
    return S * Math.max(q < 0.3 ? nk : 0, egg);
  }
  function outline(sp, from, to, scale, off) {
    const dx = sp.bowl[0] - sp.top[0], dy = sp.bowl[1] - sp.top[1], len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux, M = 360, L2 = [], R2 = [];
    for (let i = 0; i <= M; i++) {
      const t = from + (to - from) * i / M, w = spoonWidth(t) * scale(t), o = off ? off(t) : 0;
      const x = sp.top[0] + ux * len * t + nx * o, y = sp.top[1] + uy * len * t + ny * o;
      L2.push([x + nx * w, y + ny * w]); R2.push([x - nx * w, y - ny * w]);
    }
    ctx.beginPath();
    L2.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    for (let i = R2.length - 1; i >= 0; i--) ctx.lineTo(R2[i][0], R2[i][1]);
    ctx.closePath();
    return { ux, uy, nx, ny, len };
  }
  function drawSpoon(sp, alpha, shift) {
    ctx.save(); ctx.translate(shift, 0);
    const g = outline(sp, 0, 1, () => 1);
    ctx.fillStyle = `rgba(24,24,24,${alpha})`; ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${0.92 * alpha})`; ctx.lineWidth = 1.3; ctx.lineJoin = 'round'; ctx.stroke();
    // polished face of the handle: a soft band that follows the taper
    outline(sp, 0.035, 0.6, (t) => 0.34, (t) => -spoonWidth(t) * 0.35);
    ctx.fillStyle = `rgba(255,255,255,${0.2 * alpha})`; ctx.fill();
    // the dished bowl: a lighter hollow set towards the tip, with a glint
    const b0 = BOWL0 + 0.06 * (1 - BOWL0), b1 = 1 - 0.07 * (1 - BOWL0);
    outline(sp, b0, b1, () => 0.7, (t) => spoonWidth(t) * 0.12);
    const bc = [sp.top[0] + g.ux * g.len * 0.86, sp.top[1] + g.uy * g.len * 0.86];
    const rg = ctx.createRadialGradient(bc[0] - g.nx * S * 0.006, bc[1] - g.ny * S * 0.006, 0, bc[0], bc[1], S * 0.03);
    rg.addColorStop(0, `rgba(255,255,255,${0.3 * alpha})`); rg.addColorStop(1, `rgba(255,255,255,${0.04 * alpha})`);
    ctx.fillStyle = rg; ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${0.45 * alpha})`; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${0.75 * alpha})`;
    ctx.beginPath(); ctx.ellipse(bc[0] - g.nx * S * 0.008 - g.ux * S * 0.008, bc[1] - g.ny * S * 0.008 - g.uy * S * 0.008, S * 0.0055, S * 0.0022, Math.atan2(g.uy, g.ux), 0, TAU); ctx.fill();
    ctx.restore();
  }

  // a stand-up pouch in the module's line style: dark body, white outline, the real EZPZ logo
  const logo = new Image(); logo.src = '/assets/ezpz-logo-white.svg';
  function drawPouch(pp, a) {
    const w = pp.pw, h = pp.ph, x0 = -w / 2, y0 = -h / 2, r = w * 0.08;
    ctx.save(); ctx.translate(pp.c[0], pp.c[1]); ctx.rotate(pp.tilt); ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(x0 + w, y0);
    ctx.lineTo(x0 + w, y0 + h - r); ctx.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
    ctx.lineTo(x0 + r, y0 + h); ctx.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); ctx.closePath();
    ctx.fillStyle = '#161616'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.3; ctx.lineJoin = 'round'; ctx.stroke();
    // torn open: the top edge parts into a dark mouth as it tips
    const gap = w * 0.07 * pp.tip;
    if (gap > 0.5) {
      ctx.beginPath(); ctx.moveTo(x0 + w * 0.04, y0);
      ctx.quadraticCurveTo(0, y0 - gap * 2, x0 + w * 0.96, y0);
      ctx.quadraticCurveTo(0, y0 + gap * 0.6, x0 + w * 0.04, y0); ctx.closePath();
      ctx.fillStyle = '#050505'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) { const y = y0 + h * 0.035 * i; ctx.beginPath(); ctx.moveTo(x0 + w * 0.06, y); ctx.lineTo(x0 + w * 0.94, y); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x0 + w * 0.06, y0 + h * 0.16); ctx.lineTo(x0 + w * 0.94, y0 + h * 0.16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0 + w * 0.18, y0 + h); ctx.quadraticCurveTo(x0 + w / 2, y0 + h * 0.9, x0 + w * 0.82, y0 + h); ctx.stroke();
    if (logo.complete && logo.naturalWidth) {
      const lw = w * 0.6, lh = lw * (1226.61 / 1517.82);
      ctx.drawImage(logo, -lw / 2, y0 + h * 0.26, lw, lh);
    }
    ctx.fillStyle = `rgb(${ORANGE})`; ctx.fillRect(-w * 0.12, y0 + h * 0.74, w * 0.24, Math.max(1.5, h * 0.008));
    ctx.font = `700 ${Math.max(6, Math.round(w * 0.072))}px ${MONO}`; ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('INSTANT COFFEE', 0, y0 + h * 0.83);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillText('FREEZE-DRIED', 0, y0 + h * 0.9);
    ctx.restore();
  }

  function draw() {
    const G = geo(), now = performance.now() / 1000;
    const d = dissolved(), drain = state === 'drain' ? Math.min(1, tState / 0.9) : 0;
    const conc = Math.min(1, d * 1.05) * (1 - drain);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(cx, G.dy, S * 0.05, cx, G.dy, S * 0.6);
    glow.addColorStop(0, `rgba(${ORANGE},${0.05 + 0.06 * conc})`); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    dial(G);

    // one soft contact shadow, centred under the glass
    ctx.save(); ctx.translate(cx, G.yB + S * 0.006); ctx.scale(1, K * 1.1);
    const sh = ctx.createRadialGradient(0, 0, G.Rb * 0.6, 0, 0, G.Rb * 1.45);
    sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, G.Rb * 1.45, 0, TAU); ctx.fill();
    ctx.restore();

    // glass back
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.beginPath(); ctx.moveTo(cx - G.Rt, G.yT); ctx.lineTo(cx - G.Rb, G.yB); ctx.ellipse(cx, G.yB, G.Rb, G.Rb * K, 0, Math.PI, 0, true); ctx.lineTo(cx + G.Rt, G.yT); ctx.ellipse(cx, G.yT, G.Rt, G.Rt * K, 0, 0, -Math.PI, true); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, G.yT, G.Rt, G.Rt * K, 0, Math.PI, TAU); ctx.stroke();

    // liquid
    const top = mix([22, 28, 31], [96, 56, 24], conc), bot = mix([16, 20, 23], [46, 25, 10], conc);
    liquidPath(G);
    const lg = ctx.createLinearGradient(0, G.yL, 0, G.yIB);
    lg.addColorStop(0, `rgba(${top},0.88)`); lg.addColorStop(1, `rgba(${bot},0.96)`);
    ctx.fillStyle = lg; ctx.fill();
    ctx.save(); liquidPath(G); ctx.clip();
    for (const pass of [0, 1]) for (const p of plumes) {
      if ((Math.sin(p.a) >= 0) !== !!pass) continue;
      const [x, y] = P(G, p.r, p.a, p.y);
      ctx.globalAlpha = p.al * (pass ? 1 : 0.55) * (1 - drain);
      ctx.drawImage(blob, x - p.s, y - p.s * 0.85, p.s * 2, p.s * 1.7);
    }
    ctx.globalAlpha = 1;
    for (const c of crystals) {
      if (!c.inL || c.m <= 0.02) continue;
      const [x, y] = P(G, c.r, c.a, c.ly);
      crystal(c, x, y, c.size * S * Math.sqrt(c.m), Math.sin(c.a) > 0 ? 1 : 0.5);
    }
    const cg = ctx.createLinearGradient(cx - G.Rt, 0, cx + G.Rt, 0);
    cg.addColorStop(0, 'rgba(0,0,0,0.4)'); cg.addColorStop(0.28, 'rgba(255,255,255,0.05)'); cg.addColorStop(0.4, 'rgba(255,255,255,0)'); cg.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = cg; ctx.fillRect(cx - G.Rt, G.yL - S * 0.05, G.Rt * 2, G.yIB - G.yL + S * 0.1);
    ctx.restore();

    // surface + vortex
    const Rs = Rin(G, G.yL);
    ctx.beginPath(); ctx.ellipse(cx, G.yL, Rs, Rs * K, 0, 0, TAU);
    ctx.fillStyle = `rgba(${mix([34, 42, 46], [124, 78, 38], conc)},0.96)`; ctx.fill();
    if (conc > 0.5) {
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, G.yL, Rs, Rs * K, 0, 0, TAU); ctx.clip();
      ctx.translate(cx, G.yL); ctx.scale(1, K);
      const cr = ctx.createRadialGradient(0, 0, Rs * 0.35, 0, 0, Rs);
      cr.addColorStop(0, 'rgba(190,130,70,0)'); cr.addColorStop(1, `rgba(206,150,86,${(conc - 0.5) * 1.3})`);
      ctx.fillStyle = cr; ctx.fillRect(-Rs, -Rs, Rs * 2, Rs * 2); ctx.restore();
    }
    for (let i = 1; i <= 4; i++) {
      const rr = Rs * (0.2 + i * 0.17) * (1 - energy * 0.12), a0 = swirlT * (2 - i * 0.3) + i;
      ctx.strokeStyle = `rgba(255,255,255,${0.05 + energy * 0.14})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, G.yL + energy * S * 0.012 * (4 - i) / 4, rr, rr * K, 0, a0, a0 + 2.2); ctx.stroke();
    }
    if (energy > 0.05) {
      ctx.fillStyle = `rgba(0,0,0,${0.4 * energy})`;
      ctx.beginPath(); ctx.ellipse(cx, G.yL + energy * S * 0.01, Rs * 0.2 * energy + 2, Rs * 0.2 * energy * K + 1, 0, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, G.yL, Rs, Rs * K, 0, 0, TAU); ctx.stroke();
    for (const r of ripples) {
      ctx.strokeStyle = `rgba(255,255,255,${0.4 * (1 - r.t / 0.8)})`;
      const rr = S * (0.006 + r.t * 0.04);
      ctx.beginPath(); ctx.ellipse(r.x, G.yL, rr, rr * K, 0, 0, TAU); ctx.stroke();
    }

    // spoon: one continuous drawing; below the surface the coffee tints it more the deeper it goes
    const sp = spoonGeom(G);
    drawSpoon(sp, 1, 0);
    ctx.save();
    liquidPath(G); ctx.clip();
    outline(sp, 0, 1, () => 1.25); ctx.clip();
    const tint = ctx.createLinearGradient(0, G.yL - Rs * K, 0, G.yIB);
    tint.addColorStop(0, `rgba(${top},0.12)`); tint.addColorStop(0.3, `rgba(${top},0.4)`); tint.addColorStop(1, `rgba(${bot},0.72)`);
    ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // glass front
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(cx - G.Rt, G.yT); ctx.lineTo(cx - G.Rb, G.yB); ctx.ellipse(cx, G.yB, G.Rb, G.Rb * K, 0, Math.PI, 0, true); ctx.lineTo(cx + G.Rt, G.yT); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, G.yT, G.Rt, G.Rt * K, 0, 0, Math.PI); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.ellipse(cx, G.yT, G.Rt - G.wall, (G.Rt - G.wall) * K, 0, 0, TAU); ctx.stroke();
    const Rbi = Rin(G, G.yIB);
    ctx.beginPath(); ctx.ellipse(cx, G.yIB, Rbi, Rbi * K, 0, 0, Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.moveTo(cx - Rbi, G.yIB); ctx.ellipse(cx, G.yIB, Rbi, Rbi * K, 0, Math.PI, 0, true); ctx.lineTo(cx + G.Rb, G.yB); ctx.ellipse(cx, G.yB, G.Rb, G.Rb * K, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
    const hl = (x0, w, a) => {
      const g = ctx.createLinearGradient(0, G.yT, 0, G.yB);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.7, `rgba(255,255,255,${a * 0.4})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(cx - G.Rt * x0, G.yT + G.Rt * K * 0.9); ctx.lineTo(cx - G.Rt * (x0 - w), G.yT + G.Rt * K * 0.95);
      ctx.lineTo(cx - G.Rb * (x0 - w), G.yB - S * 0.02); ctx.lineTo(cx - G.Rb * x0, G.yB - S * 0.02); ctx.closePath(); ctx.fill();
    };
    hl(0.84, 0.09, 0.18); hl(0.64, 0.025, 0.1);

    // the EZPZ pouch, tipped in to pour
    if (state === 'pour') { const pp = pouchPose(G); if (pp.alpha > 0) drawPouch(pp, pp.alpha); }
    for (const c of crystals) if (!c.inL) crystal(c, c.x, c.y, c.size * S, 1);

    // steam
    const stA = 0.025 + 0.08 * conc;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ph = now * 0.7 + i * 2.2, x0 = cx + (i - 1) * G.Rt * 0.4;
      for (let k2 = 0; k2 < 2; k2++) {
        ctx.strokeStyle = `rgba(255,255,255,${stA * (k2 ? 0.5 : 1) * (0.6 + 0.4 * Math.sin(ph))})`; ctx.lineWidth = S * (k2 ? 0.022 : 0.008);
        ctx.beginPath();
        for (let k = 0; k <= 14; k++) { const t = k / 14, y = G.yL - S * 0.03 - t * S * 0.22, x = x0 + Math.sin(ph + t * 4.5) * S * 0.028 * (0.3 + t); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';

    // one status line under the glass, nothing else
    const fs = Math.max(10, Math.round(S * 0.022));
    ctx.font = `700 ${fs}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ys = Math.min(H - fs * 2.4, G.yB + S * 0.075);
    let txt, col = 'rgba(255,255,255,0.6)';
    if (state === 'pour') txt = L.pouring;
    else if (state === 'dissolve') txt = `${L.dissolving} · ${Math.round(d * 100)}%`;
    else { txt = `${L.ready} ${elapsed.toFixed(1)} S`; col = `rgb(${ORANGE})`; ctx.font = `700 ${Math.round(fs * 1.5)}px ${MONO}`; }
    ctx.fillStyle = col; ctx.fillText(txt, cx, ys);
    ctx.font = `700 ${fs}px ${MONO}`;
    if (!touched) {
      const a = 0.55 + 0.35 * Math.sin(now * 3);
      ctx.fillStyle = `rgba(${ORANGE},${a})`; ctx.fillText(`↻ ${L.hint}`, cx, ys + fs * 1.6);
    }
  }

  function frame(t) {
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
    update(dt); draw(); readout();
    if (visible) requestAnimationFrame(frame); else last = 0;
  }

  // ---- the spoon follows the pointer ----
  function aim(e) {
    const r = canvas.getBoundingClientRect(), G = geo();
    const R = Rin(G, G.yL) * 0.9;
    let u = (e.clientX - r.left - cx) / R, v = (e.clientY - r.top - (G.yL + G.yIB) / 2) / R;
    const m = Math.hypot(u, v); if (m > 1) { u /= m; v /= m; }
    tu = u; tv = v;
    active = true; idleT = 0; touched = true; root.classList.add('cup-touched');
  }
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); aim(e); });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || e.buttons) aim(e);
    if (reduce) { update(0.016); draw(); readout(); }
  });
  const end = (e) => { active = false; try { canvas.releasePointerCapture(e.pointerId); } catch (_) {} };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { active = false; });
  canvas.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); touched = true; idleT = 0; active = false;
    const a0 = Math.atan2(tv, tu) + (e.key === 'ArrowRight' ? 0.9 : -0.9);
    tu = 0.7 * Math.cos(a0); tv = 0.7 * Math.sin(a0);
  });

  resize(); newCup();
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); if (!visible) draw(); }).observe(canvas);
  else window.addEventListener('resize', resize);
  if (reduce) { for (let i = 0; i < 90; i++) update(0.05); draw(); readout(); return; }
  new IntersectionObserver((es) => {
    const v = es[0].isIntersecting;
    if (v && !visible) { visible = true; requestAnimationFrame(frame); }
    visible = v;
  }).observe(canvas);
  draw();
})();
