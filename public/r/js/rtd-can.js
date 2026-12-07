/* "What's in the can": a finished EZPZ can, drawn in the site's line style, that comes apart
   into its six parts (can, label, cold brew, nitrogen, lid, tab). Tap the can to pull it apart,
   tap a part to read about it, tap empty space to put it back together. Drag up or down to
   scrub the teardown. Left alone, it takes itself apart, walks through the parts and reassembles. */
(() => {
  const canvas = document.querySelector('[data-rtd-can]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ORANGE = '255,56,29';
  const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
  const TAU = Math.PI * 2, K = 0.26;
  const root = canvas.closest('section') || document;
  const q = (k) => root.querySelector(`[data-rtd="${k}"]`);
  const out = { part: q('part'), name: q('name'), desc: q('desc'), bar: q('bar') };
  let PARTS = [];
  try { PARTS = JSON.parse(canvas.dataset.parts || '[]'); } catch (_) {}
  while (PARTS.length < 6) PARTS.push({ name: '', desc: '' });
  const HINT = canvas.dataset.lHint || 'TAP TO TAKE IT APART';
  const FLAVOUR = canvas.dataset.lFlavour || 'COLD BREW';
  const logo = new Image(); logo.src = '/assets/ezpz-logo-white.svg';

  let W = 0, H = 0, dpr = 1, S = 0, cx = 0, cy = 0;
  let E = 0, Egoal = 0, focus = -1, shown = -1, visible = false, last = 0, touched = false;
  let userT = 99, autoPhase = 'closed', autoT = 0, autoK = 0, hover = -1;
  const clamp = (k) => Math.max(0, Math.min(1, k));
  const ease = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
  const lerp = (a, b, t) => a + (b - a) * t;

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    S = Math.min(W * (W < 520 ? 1.0 : 0.92), H * 0.96);
    cx = W / 2; cy = H / 2;
  }

  // ---- the can's dimensions at full size ----
  function dims() {
    const r = S * 0.105, hh = S * 0.2;
    return { r, hh, rl: r * 0.86, nk: S * 0.045, ch: S * 0.025 };
  }

  // where each part sits, assembled (a) and pulled apart (b): [x, y, scale]
  // order: 0 can, 1 label, 2 cold brew, 3 nitrogen, 4 lid, 5 tab
  function layout() {
    const D = dims(), C = [cx, cy + S * 0.05];
    const col = [cx - S * 0.31, cx, cx + S * 0.31], bot = cy + S * 0.16, top = cy - S * 0.27, s = 0.7;
    return {
      D,
      a: [[C[0], C[1], 1], [C[0], C[1], 1], [C[0], C[1], 1], [C[0], C[1] - D.hh * 0.6, 0.4], [C[0], C[1] - D.hh, 1], [C[0], C[1] - D.hh, 1]],
      b: [[col[0], bot, s], [col[1], bot, s], [col[2], bot, s], [col[0], top, 1], [col[1], top, 1.05], [col[2], top, 2.4]],
    };
  }
  const stagger = (i) => ease((E - i * 0.05) / 0.75);
  function pose(Ly, i) {
    const e = stagger(i), a = Ly.a[i], b = Ly.b[i];
    return { x: lerp(a[0], b[0], e), y: lerp(a[1], b[1], e) - Math.sin(Math.PI * e) * S * 0.035, s: lerp(a[2], b[2], e), e };
  }

  // ---- drawing helpers ----
  function canPath(D, top) {   // can profile; top=false leaves the mouth open (a ring, no lid)
    const { r, hh, rl, nk, ch } = D, rb = r * 0.88;
    ctx.beginPath();
    ctx.moveTo(-rl, -hh);
    ctx.bezierCurveTo(-rl, -hh + nk * 0.45, -r, -hh + nk * 0.5, -r, -hh + nk);
    ctx.lineTo(-r, hh - ch);
    ctx.quadraticCurveTo(-r, hh - ch * 0.2, -rb, hh);
    ctx.ellipse(0, hh, rb, rb * K, 0, Math.PI, 0, true);
    ctx.quadraticCurveTo(r, hh - ch * 0.2, r, hh - ch);
    ctx.lineTo(r, -hh + nk);
    ctx.bezierCurveTo(r, -hh + nk * 0.5, rl, -hh + nk * 0.45, rl, -hh);
    ctx.ellipse(0, -hh, rl, rl * K, 0, 0, -Math.PI, true);
    ctx.closePath();
  }
  const edge = (hot, a = 0.85) => (hot ? `rgba(${ORANGE},0.95)` : `rgba(255,255,255,${a})`);
  const bandY = (D) => [-D.hh + D.nk + S * 0.012, D.hh - D.ch - S * 0.006];

  function drawCan(D, lw, hot) {
    const { r, hh, rl } = D, [y0, y1] = bandY(D);
    canPath(D); ctx.fillStyle = '#111'; ctx.fill();
    ctx.save(); canPath(D); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = lw * 0.8;
    for (let i = 1; i < 8; i++) { const y = y0 + (y1 - y0) * i / 8; ctx.beginPath(); ctx.ellipse(0, y, r, r * K, 0, 0, Math.PI); ctx.stroke(); }
    for (let k = -3; k <= 3; k++) { const x = Math.sin(k / 3 * Math.PI / 2) * r; ctx.beginPath(); ctx.moveTo(x, -hh); ctx.lineTo(x, hh + r); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = lw * 0.8;
    ctx.beginPath(); ctx.ellipse(0, -hh + D.nk, r, r * K, 0, 0, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, hh - D.ch, r, r * K, 0, 0, Math.PI); ctx.stroke();
    canPath(D); ctx.strokeStyle = edge(hot); ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke();
    // the open mouth
    ctx.beginPath(); ctx.ellipse(0, -hh, rl, rl * K, 0, 0, TAU); ctx.fillStyle = '#050505'; ctx.fill();
    ctx.strokeStyle = edge(hot); ctx.stroke();
  }

  function drawLabel(D, lw, hot, open) {
    const R = D.r * 1.012, [y0, y1] = bandY(D);
    if (open > 0.01) {   // it's a sleeve: show the hollow top once it's off the can
      ctx.globalAlpha *= open;
      ctx.beginPath(); ctx.ellipse(0, y0, R, R * K, 0, 0, TAU); ctx.fillStyle = '#070707'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = lw; ctx.stroke();
      ctx.globalAlpha /= open;
    }
    ctx.beginPath();
    ctx.moveTo(-R, y0); ctx.lineTo(-R, y1);
    ctx.ellipse(0, y1, R, R * K, 0, Math.PI, 0, true);
    ctx.lineTo(R, y0);
    ctx.ellipse(0, y0, R, R * K, 0, 0, Math.PI, false);
    ctx.closePath();
    const g = ctx.createLinearGradient(-R, 0, R, 0);
    g.addColorStop(0, '#0e0e0e'); g.addColorStop(0.3, '#1b1b1b'); g.addColorStop(1, '#0c0c0c');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = edge(hot); ctx.lineWidth = lw; ctx.stroke();
    // print
    const mid = (y0 + y1) / 2;
    if (logo.complete && logo.naturalWidth) {
      const w = R * 1.0, h = w * (1226.61 / 1517.82);
      ctx.drawImage(logo, -w / 2, mid - h * 0.95, w, h);
    }
    const fs = S * 0.0145;
    ctx.font = `700 ${fs}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let t = FLAVOUR; const maxW = R * 1.6;
    let lines = [t];
    if (ctx.measureText(t).width > maxW && t.includes(' ')) { const i = t.lastIndexOf(' ', Math.ceil(t.length / 2) + 2); lines = [t.slice(0, i), t.slice(i + 1)]; }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    lines.forEach((l, i) => ctx.fillText(l, 0, mid + fs * 1.0 + i * fs * 1.25));
    ctx.fillStyle = `rgb(${ORANGE})`;
    ctx.fillRect(-R * 0.16, mid + fs * 1.0 + lines.length * fs * 1.25, R * 0.32, Math.max(1, S * 0.003));
  }

  function drawCoffee(D, lw, hot, now) {
    const rr = D.r * 0.94, yT = -D.hh + D.nk * 0.55, yB = D.hh - D.ch * 0.4, rb = rr * 0.9;
    ctx.beginPath();
    ctx.moveTo(-rr, yT); ctx.lineTo(-rr, yB - D.ch * 0.6);
    ctx.quadraticCurveTo(-rr, yB, -rb, yB);
    ctx.ellipse(0, yB, rb, rb * K, 0, Math.PI, 0, true);
    ctx.quadraticCurveTo(rr, yB, rr, yB - D.ch * 0.6);
    ctx.lineTo(rr, yT);
    ctx.ellipse(0, yT, rr, rr * K, 0, 0, Math.PI, false);
    ctx.closePath();
    const g = ctx.createLinearGradient(-rr, 0, rr, 0);
    g.addColorStop(0, 'rgb(30,16,8)'); g.addColorStop(0.28, 'rgb(74,42,20)'); g.addColorStop(0.45, 'rgb(44,24,11)'); g.addColorStop(1, 'rgb(16,8,4)');
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    // a few nitro bubbles drifting up
    for (let i = 0; i < 16; i++) {
      const span = yB - yT, y = yB - ((now * S * 0.05 + i * 97.3) % span), x = Math.sin(i * 12.9898) * rr * 0.82 + Math.sin(now * 2 + i) * rr * 0.03;
      ctx.fillStyle = `rgba(245,228,200,${0.18 + 0.25 * ((i * 7) % 5) / 5})`;
      ctx.beginPath(); ctx.arc(x, y, S * 0.0022 * (1 + (i % 3) * 0.4), 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = edge(hot, 0.6); ctx.lineWidth = lw; ctx.stroke();
    // the creamy top
    ctx.beginPath(); ctx.ellipse(0, yT, rr, rr * K, 0, 0, TAU);
    const sg = ctx.createRadialGradient(-rr * 0.3, yT - rr * K * 0.3, 0, 0, yT, rr);
    sg.addColorStop(0, 'rgb(244,230,204)'); sg.addColorStop(1, 'rgb(208,172,126)');
    ctx.fillStyle = sg; ctx.fill(); ctx.strokeStyle = edge(hot, 0.6); ctx.stroke();
  }

  function drawNitro(lw, hot, now) {
    const d = S * 0.042;
    ctx.beginPath();
    ctx.moveTo(0, -d * 1.75);
    ctx.bezierCurveTo(d * 0.35, -d * 1.1, d, -d * 0.55, d, 0);
    ctx.arc(0, 0, d, 0, Math.PI);
    ctx.bezierCurveTo(-d, -d * 0.55, -d * 0.35, -d * 1.1, 0, -d * 1.75);
    ctx.closePath();
    ctx.fillStyle = '#111'; ctx.fill(); ctx.strokeStyle = edge(hot); ctx.lineWidth = lw; ctx.stroke();
    ctx.font = `700 ${d * 0.62}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = hot ? `rgb(${ORANGE})` : 'rgba(255,255,255,0.9)'; ctx.fillText('N₂', 0, d * 0.05);
    // cold vapour curling off it
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = lw * 0.8;
    for (let k = 0; k < 2; k++) {
      const ph = (now * 0.6 + k * 0.5) % 1, x0 = (k ? 1 : -1) * d * 1.35;
      ctx.globalAlpha *= (1 - ph);
      ctx.beginPath();
      for (let j = 0; j <= 10; j++) { const t = j / 10, y = d * 0.6 - t * d * 1.6 - ph * d * 0.6, x = x0 + Math.sin(t * 6 + now * 3 + k) * d * 0.12; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      ctx.globalAlpha /= (1 - ph) || 1;
    }
  }

  function drawLid(D, lw, hot, solo) {
    const { rl } = D, th = S * 0.008;
    if (solo > 0.01) {   // edge thickness, seen once it's lifted off
      ctx.globalAlpha *= solo;
      ctx.beginPath(); ctx.moveTo(-rl, 0); ctx.lineTo(-rl, th); ctx.ellipse(0, th, rl, rl * K, 0, Math.PI, 0, true); ctx.lineTo(rl, 0);
      ctx.fillStyle = '#0d0d0d'; ctx.fill(); ctx.strokeStyle = edge(hot); ctx.lineWidth = lw; ctx.stroke();
      ctx.globalAlpha /= solo;
    }
    ctx.beginPath(); ctx.ellipse(0, 0, rl, rl * K, 0, 0, TAU); ctx.fillStyle = '#161616'; ctx.fill();
    ctx.strokeStyle = edge(hot); ctx.lineWidth = lw; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.ellipse(0, S * 0.002, rl * 0.82, rl * 0.82 * K, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([2, 2]); ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(0, -rl * K * 0.45, rl * 0.3, rl * 0.3 * K * 1.3, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }

  function drawTab(D, lw, hot) {
    const wt = D.rl * 0.19, len = D.rl * 0.62;
    ctx.save(); ctx.scale(1, K * 1.6);   // lying flat on the lid
    ctx.translate(0, len * 0.15);
    ctx.beginPath();
    ctx.moveTo(-wt * 0.8, 0); ctx.lineTo(-wt, len - wt); ctx.arc(0, len - wt, wt, Math.PI, 0, true); ctx.lineTo(wt * 0.8, 0);
    ctx.arc(0, 0, wt * 0.8, 0, Math.PI, true); ctx.closePath();
    ctx.restore();
    ctx.fillStyle = '#1a1a1a'; ctx.fill(); ctx.strokeStyle = edge(hot); ctx.lineWidth = lw; ctx.stroke();
    ctx.save(); ctx.scale(1, K * 1.6); ctx.translate(0, len * 0.15);
    ctx.beginPath(); ctx.ellipse(0, len - wt * 1.1, wt * 0.5, wt * 0.55, 0, 0, TAU);
    ctx.restore();
    ctx.strokeStyle = edge(hot, 0.5); ctx.stroke();
    ctx.fillStyle = edge(hot, 0.7); ctx.beginPath(); ctx.arc(0, len * 0.15 * K * 1.6, Math.max(1, wt * 0.2), 0, TAU); ctx.fill();
  }

  // ---- frame ----
  function draw() {
    const Ly = layout(), D = Ly.D, now = performance.now() / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const P = [0, 1, 2, 3, 4, 5].map((i) => pose(Ly, i));
    const active = focus >= 0 ? focus : hover;

    // floor shadows, under the can when whole, under each tall part when apart
    for (const i of [0, 1, 2]) {
      const p = P[i], a = i === 0 ? 1 : p.e;
      if (a < 0.02) continue;
      ctx.save(); ctx.translate(p.x, p.y + D.hh * p.s + S * 0.004); ctx.scale(1, K);
      const rr = D.r * p.s * 1.5, sg = ctx.createRadialGradient(0, 0, rr * 0.25, 0, 0, rr);
      sg.addColorStop(0, `rgba(0,0,0,${0.55 * a})`); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.fill(); ctx.restore();
    }

    const put = (i, fn) => {
      const p = P[i];
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.s, p.s);
      fn(1.2 / p.s, active === i && E > 0.6, p.e);
      ctx.restore();
    };
    // back to front: the can, the coffee (only once it's out), the label over it, then the top
    put(0, (lw, hot) => drawCan(D, lw, hot));
    if (P[2].e > 0.02) { ctx.globalAlpha = clamp(P[2].e * 3); put(2, (lw, hot) => drawCoffee(D, lw, hot, now)); ctx.globalAlpha = 1; }
    put(1, (lw, hot, e) => drawLabel(D, lw, hot, clamp(e * 3)));
    put(4, (lw, hot, e) => drawLid(D, lw, hot, clamp(e * 3)));
    put(5, (lw, hot) => drawTab(D, lw, hot));
    if (P[3].e > 0.02) { ctx.globalAlpha = clamp(P[3].e * 2.5); put(3, (lw, hot) => drawNitro(lw, hot, now)); ctx.globalAlpha = 1; }

    // part numbers and names under each part
    const fs = Math.max(9, Math.round(S * 0.017));
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let i = 0; i < 6; i++) {
      const p = P[i], a = clamp((p.e - 0.6) / 0.4);
      if (a < 0.02) continue;
      const tall = i < 3, below = tall ? D.hh * p.s + S * 0.045 : S * (i === 5 ? 0.085 : 0.065);
      const hot = active === i;
      ctx.globalAlpha = a;
      ctx.font = `500 ${fs}px ${MONO}`;
      ctx.fillStyle = hot ? `rgb(${ORANGE})` : 'rgba(255,255,255,0.4)';
      ctx.fillText(String(i + 1).padStart(2, '0'), p.x, p.y + below);
      ctx.font = `700 ${fs}px ${MONO}`;
      ctx.fillStyle = hot ? `rgb(${ORANGE})` : 'rgba(255,255,255,0.85)';
      ctx.fillText((PARTS[i].name || '').toUpperCase(), p.x, p.y + below + fs * 1.4);
      ctx.globalAlpha = 1;
    }

    // a nudge while it's whole and nobody has touched it
    if (!touched && E < 0.05) {
      ctx.font = `700 ${fs}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(${ORANGE},${0.6 + 0.35 * Math.sin(now * 3)})`;
      ctx.fillText(HINT, cx, P[0].y + D.hh + S * 0.075);
    }
  }

  // ---- behaviour ----
  function setFocus(i) {
    focus = i;
    if (i < 0 || i === shown) return;
    shown = i;
    if (out.part) out.part.textContent = `${String(i + 1).padStart(2, '0')} / 06`;
    if (out.name) out.name.textContent = PARTS[i].name;
    if (out.desc) out.desc.textContent = PARTS[i].desc;
  }
  function update(dt) {
    userT += dt;
    E += (Egoal - E) * (1 - Math.exp(-dt * 4.2));
    if (Math.abs(Egoal - E) < 0.001) E = Egoal;
    if (out.bar) out.bar.style.transform = `scaleX(${E})`;
    if (userT < 9) return;
    // the self-running demo
    autoT += dt;
    if (autoPhase === 'closed' && autoT > (touched ? 2.5 : 1.6)) { autoPhase = 'open'; autoT = 0; autoK = -1; Egoal = 1; }
    else if (autoPhase === 'open' && E > 0.9 && autoT > (autoK < 0 ? 0.4 : 2.4)) {
      autoT = 0; autoK += 1;
      if (autoK > 5) { autoPhase = 'closing'; focus = -1; Egoal = 0; } else setFocus(autoK);
    } else if (autoPhase === 'closing' && E < 0.05) { autoPhase = 'closed'; autoT = 0; }
  }
  function frame(t) {
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
    update(dt); draw();
    if (visible) requestAnimationFrame(frame); else last = 0;
  }

  function hit(x, y) {
    const Ly = layout(), D = Ly.D;
    for (let i = 0; i < 6; i++) {
      const p = pose(Ly, i);
      const hw = i < 3 ? D.r * p.s * 1.2 : S * 0.09, hhh = i < 3 ? D.hh * p.s * 1.15 : S * 0.08;
      if (Math.abs(x - p.x) < hw && Math.abs(y - p.y) < hhh) return i;
    }
    return -1;
  }
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    touched = true; userT = 0; autoPhase = 'closed'; autoT = 0;
    canvas.setPointerCapture(e.pointerId);
    down = { y: e.clientY, E0: Egoal, drag: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!down) {
      if (E > 0.6) { const [x, y] = local(e); const h = hit(x, y); hover = h; canvas.style.cursor = h >= 0 ? 'pointer' : 'default'; }
      else canvas.style.cursor = 'pointer';
      return;
    }
    if (e.pointerType === 'mouse' && Math.abs(e.clientY - down.y) > 6) down.drag = true;   // scrub with a mouse; on touch a vertical swipe scrolls the page
    if (down.drag) { Egoal = clamp(down.E0 + (down.y - e.clientY) / (S * 0.35)); E = Egoal; userT = 0; }
  });
  const up = (e) => {
    if (!down) return;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    userT = 0;
    if (down.drag) { Egoal = Egoal > 0.5 ? 1 : 0; if (!Egoal) focus = -1; }
    else if (E < 0.5) { Egoal = 1; }
    else {
      const [x, y] = local(e), h = hit(x, y);
      if (h >= 0) setFocus(h); else { Egoal = 0; focus = -1; }
    }
    down = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', () => { down = null; });   // the browser took the gesture to scroll
  canvas.addEventListener('pointerleave', () => { hover = -1; });
  canvas.addEventListener('keydown', (e) => {
    const k = e.key;
    if (!['Enter', ' ', 'ArrowRight', 'ArrowLeft', 'Escape'].includes(k)) return;
    e.preventDefault(); touched = true; userT = 0;
    if (k === 'Escape') { Egoal = 0; focus = -1; return; }
    if (Egoal < 1) { Egoal = 1; setFocus(0); return; }
    if (k === 'ArrowLeft') setFocus((Math.max(0, focus) + 5) % 6);
    else setFocus((focus + 1) % 6);
  });

  resize();
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); if (!visible) draw(); }).observe(canvas);
  else window.addEventListener('resize', resize);
  if (reduce) { E = Egoal = 1; touched = true; setFocus(0); userT = -1e9; draw(); if (out.bar) out.bar.style.transform = 'scaleX(1)'; return; }
  new IntersectionObserver((es) => {
    const v = es[0].isIntersecting;
    if (v && !visible) { visible = true; requestAnimationFrame(frame); }
    visible = v;
  }).observe(canvas);
  logo.onload = () => { if (!visible) draw(); };
  draw();
})();
