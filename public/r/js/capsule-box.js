/* "Fill the box": an open box of EZPZ capsules seen from above, drawn in the site's line style.
   Tap a coffee (Ethiopia, Colombia, Brazil) to drop a capsule into the next empty slot, tap a
   capsule to swap it for the selected coffee (or lift it out if it already is that one), and
   switch between boxes of 10 and 20. The readout counts the mix and the average intensity.
   Left alone, it fills itself with a sample mix, empties and starts again. */
(() => {
  const canvas = document.querySelector('[data-capsule-box]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ORANGE = '255,56,29';
  const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
  const TAU = Math.PI * 2;
  const ROAST = [[214, 170, 118], [150, 98, 56], [82, 47, 24]];
  const root = canvas.closest('section') || document;
  const q = (k) => root.querySelector(`[data-cp="${k}"]`);
  const out = { c0: q('c0'), c1: q('c1'), c2: q('c2'), int: q('int'), bar: q('bar') };
  const d = canvas.dataset;
  let O = [];
  try { O = JSON.parse(d.origins || '[]'); } catch (_) {}
  const DEF = [{ name: 'Ethiopia', code: 'ETH', int: 'Mild' }, { name: 'Colombia', code: 'COL', int: 'Balanced' }, { name: 'Brazil', code: 'BRA', int: 'Intense' }];
  O = DEF.map((o, i) => Object.assign({}, o, O[i] || {}));
  const L = { box: d.lBox || 'BOX OF', caps: d.lCaps || 'CAPSULES', hint: d.lHint || 'TAP A COFFEE TO ADD IT' };
  const logo = new Image(); logo.src = '/assets/ezpz-logo-white.svg';

  let W = 0, H = 0, dpr = 1, S = 0, cx = 0, cy = 0, visible = false, last = 0;
  let size = 20, rowsA = 4, sel = 1, touched = false, hover = null;
  let slots = new Array(20).fill(null);         // {o, t, out}
  let auto = { phase: 'fill', t: 0, k: 0, mix: 0 };
  const clamp = (k) => Math.max(0, Math.min(1, k));
  const easeOutBack = (k) => { k = clamp(k); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  const MIXES = [
    [1, 0, 1, 2, 1, 0, 1, 1, 2, 0, 1, 2, 0, 1, 1, 2, 0, 1, 2, 1],
    [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 2, 0, 1, 0],
    [2, 1, 2, 2, 1, 2, 2, 1, 2, 1],
  ];

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    S = Math.min(W * (W < 520 ? 1.06 : 0.95), H * 0.98);
    cx = W / 2; cy = H / 2;
  }

  function layout() {
    const cols = 5, cell = S * 0.14, pad = S * 0.03, band = S * 0.068;
    const bw = cols * cell + pad * 2, bh = rowsA * cell + pad * 2 + band;
    const topH = S * 0.05, g1 = S * 0.03, g2 = S * 0.04, ph = S * 0.08, hintH = S * 0.06;
    const total = topH + g1 + bh + g2 + ph + hintH;
    const y0 = cy - total / 2, bx = cx - bw / 2, by = y0 + topH + g1;
    const pg = S * 0.02, pw = (bw - pg * 2) / 3, py = by + bh + g2;
    return { cols, cell, pad, band, bw, bh, bx, by, y0, topH, pg, pw, py, ph, R: cell * 0.4, hintY: py + ph + hintH * 0.55 };
  }
  const slotXY = (G, i) => [G.bx + G.pad + G.cell * ((i % 5) + 0.5), G.by + G.pad + G.cell * (Math.floor(i / 5) + 0.5)];
  const filled = () => slots.slice(0, size).filter((s) => s && !s.out).length;
  const nextEmpty = () => { for (let i = 0; i < size; i++) if (!slots[i] || slots[i].out) return i; return -1; };

  function place(i, o) { slots[i] = { o, t: 0 }; }
  function lift(i) { if (slots[i] && !slots[i].out) { slots[i].out = true; slots[i].t = 0; } }
  function add(o) { const i = nextEmpty(); if (i >= 0) place(i, o); }
  function setSize(n) {
    if (n === size) return;
    size = n;
    if (n === 10) for (let i = 10; i < 20; i++) lift(i);
  }

  function readout() {
    const c = [0, 0, 0];
    for (let i = 0; i < size; i++) { const s = slots[i]; if (s && !s.out) c[s.o]++; }
    const n = c[0] + c[1] + c[2];
    if (out.c0) out.c0.textContent = String(c[0]);
    if (out.c1) out.c1.textContent = String(c[1]);
    if (out.c2) out.c2.textContent = String(c[2]);
    if (out.int) out.int.textContent = n ? O[Math.round((c[1] + c[2] * 2) / n)].int : '—';
    if (out.bar) out.bar.style.transform = `scaleX(${n / size})`;
  }

  function update(dt) {
    rowsA += ((size / 5) - rowsA) * (1 - Math.exp(-dt * 9));
    for (let i = 0; i < 20; i++) {
      const s = slots[i]; if (!s) continue;
      s.t += dt;
      if (s.out && s.t > 0.3) slots[i] = null;
    }
    if (touched) return;
    // the self-running demo
    auto.t += dt;
    if (auto.phase === 'fill' && auto.t > 0.16) {
      auto.t = 0;
      const mix = MIXES[auto.mix % MIXES.length], i = nextEmpty();
      if (i < 0) { auto.phase = 'hold'; auto.t = 0; }
      else { sel = mix[i % mix.length]; place(i, sel); }
    } else if (auto.phase === 'hold' && auto.t > 2.8) { auto.phase = 'clear'; auto.t = 0; auto.k = size - 1; }
    else if (auto.phase === 'clear' && auto.t > 0.045) {
      auto.t = 0; lift(auto.k); auto.k -= 1;
      if (auto.k < 0) {
        auto.mix += 1; auto.phase = 'pause';
        setSize(MIXES[auto.mix % MIXES.length].length);
      }
    } else if (auto.phase === 'pause' && auto.t > 0.7) { auto.phase = 'fill'; auto.t = 0; }
  }

  // ---- drawing ----
  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function capsule(x, y, R, o, k, a, hot) {
    const s = 0.6 + 0.4 * easeOutBack(k), lift = (1 - clamp(k * 1.6)) * R * 0.5;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y - lift); ctx.scale(s, s);
    // shadow
    const sh = ctx.createRadialGradient(R * 0.08, R * 0.18 + lift, R * 0.6, R * 0.08, R * 0.18 + lift, R * 1.25);
    sh.addColorStop(0, 'rgba(0,0,0,0.6)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(R * 0.08, R * 0.18 + lift, R * 1.25, 0, TAU); ctx.fill();
    // flange
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = '#161616'; ctx.fill();
    ctx.strokeStyle = hot ? `rgba(${ORANGE},0.95)` : 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.1 / s; ctx.stroke();
    // the domed body, in its roast colour
    const c = ROAST[o], g = ctx.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.05, 0, 0, R * 0.8);
    g.addColorStop(0, `rgb(${c.map((v) => Math.min(255, v + 45))})`); g.addColorStop(1, `rgb(${c.map((v) => Math.round(v * 0.62))})`);
    ctx.beginPath(); ctx.arc(0, 0, R * 0.8, 0, TAU); ctx.fillStyle = g; ctx.fill();
    // faint ribs, like the globe's contours
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1 / s;
    for (const f of [0.72, 0.64]) { ctx.beginPath(); ctx.arc(0, 0, R * f, 0, TAU); ctx.stroke(); }
    // the top, with the code and intensity marks
    ctx.beginPath(); ctx.arc(0, 0, R * 0.54, 0, TAU); ctx.fillStyle = '#121212'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.stroke();
    ctx.font = `700 ${R * 0.3}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillText(O[o].code, 0, -R * 0.07);
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = j <= o ? `rgba(${ORANGE},0.95)` : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc((j - 1) * R * 0.14, R * 0.23, R * 0.045, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function draw() {
    const G = layout(), now = performance.now() / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const fs = Math.max(9, Math.round(S * 0.018));

    // top row: "BOX OF [10|20]" on the left, the count on the right
    ctx.font = `500 ${fs}px ${MONO}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const ty = G.y0 + G.topH / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillText(L.box, G.bx, ty);
    const tx = G.bx + ctx.measureText(L.box).width + S * 0.018, sw = S * 0.065, shh = G.topH * 0.9;
    G.toggle = [];
    [10, 20].forEach((n, k) => {
      const x = tx + k * sw, on = size === n;
      rrect(x, ty - shh / 2, sw, shh, k ? 0 : 0);
      ctx.strokeStyle = on ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1; ctx.stroke();
      if (on) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill(); }
      ctx.font = `700 ${fs}px ${MONO}`; ctx.textAlign = 'center';
      ctx.fillStyle = on ? '#111' : 'rgba(255,255,255,0.55)'; ctx.fillText(String(n), x + sw / 2, ty + 1);
      G.toggle.push([x, ty - shh / 2, sw, shh, n]);
    });
    const n = filled();
    ctx.font = `700 ${fs}px ${MONO}`; ctx.textAlign = 'right';
    ctx.fillStyle = n === size ? `rgb(${ORANGE})` : 'rgba(255,255,255,0.85)';
    ctx.fillText(`${String(n).padStart(2, '0')} / ${size}`, G.bx + G.bw, ty);

    // the box
    const r = S * 0.018;
    ctx.save(); ctx.translate(0, S * 0.012); rrect(G.bx, G.by, G.bw, G.bh, r); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill(); ctx.restore();
    rrect(G.bx, G.by, G.bw, G.bh, r); ctx.fillStyle = '#141414'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2; ctx.stroke();
    const trayH = G.bh - G.band;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
    rrect(G.bx + G.pad * 0.45, G.by + G.pad * 0.45, G.bw - G.pad * 0.9, trayH - G.pad * 0.9, r * 0.6); ctx.stroke();
    // the printed band along the front of the box
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.moveTo(G.bx, G.by + trayH); ctx.lineTo(G.bx + G.bw, G.by + trayH); ctx.stroke();
    const bandMid = G.by + trayH + G.band / 2;
    if (logo.complete && logo.naturalWidth) {
      const lh = G.band * 0.52, lw = lh * (1517.82 / 1226.61);
      ctx.drawImage(logo, G.bx + G.pad, bandMid - lh / 2, lw, lh);
    }
    ctx.font = `500 ${Math.max(8, Math.round(fs * 0.85))}px ${MONO}`; ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillText(`${size} ${L.caps}`, G.bx + G.bw - G.pad, bandMid);

    // slots and capsules, clipped to the tray while the box resizes
    ctx.save(); ctx.beginPath(); ctx.rect(G.bx, G.by, G.bw, trayH - G.pad * 0.45); ctx.clip();
    const ne = nextEmpty();
    for (let i = 0; i < 20; i++) {
      const [x, y] = slotXY(G, i);
      if (y - G.R > G.by + trayH || (i >= size && Math.abs(rowsA - size / 5) < 0.04 && !slots[i])) continue;
      ctx.beginPath(); ctx.arc(x, y, G.R * 1.02, 0, TAU); ctx.fillStyle = '#0c0c0c'; ctx.fill();
      const nextUp = i === ne && i < size;
      if (nextUp) {
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = `rgba(${ORANGE},${0.45 + 0.35 * Math.sin(now * 4)})`; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
      } else { ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1; ctx.stroke(); }
      const s = slots[i];
      if (s) {
        const k = s.out ? 1 : clamp(s.t / 0.42), a = s.out ? 1 - clamp(s.t / 0.3) : clamp(s.t / 0.12);
        capsule(x, y - (s.out ? clamp(s.t / 0.3) * G.R * 0.6 : 0), G.R, s.o, k, a, hover && hover.kind === 'slot' && hover.i === i);
      }
    }
    ctx.restore();

    // the three coffees
    G.pills = [];
    for (let o = 0; o < 3; o++) {
      const x = G.bx + o * (G.pw + G.pg), y = G.py, on = sel === o, hv = hover && hover.kind === 'pill' && hover.i === o;
      rrect(x, y, G.pw, G.ph, G.ph / 2);
      ctx.fillStyle = on ? 'rgba(255,56,29,0.08)' : '#121212'; ctx.fill();
      ctx.strokeStyle = on ? `rgba(${ORANGE},0.95)` : hv ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.2; ctx.stroke();
      const dr = G.ph * 0.2, dx = x + G.ph * 0.45;
      ctx.beginPath(); ctx.arc(dx, y + G.ph / 2, dr, 0, TAU); ctx.fillStyle = `rgb(${ROAST[o]})`; ctx.fill();
      ctx.textAlign = 'left';
      const lx = dx + dr + S * 0.012, maxW = x + G.pw - lx - G.ph * 0.25;
      let f1 = Math.max(8, Math.round(fs * 0.95));
      ctx.font = `700 ${f1}px ${MONO}`;
      const nm = O[o].name.toUpperCase(), wn = ctx.measureText(nm).width;
      if (wn > maxW) { f1 = Math.max(7, Math.floor(f1 * maxW / wn)); ctx.font = `700 ${f1}px ${MONO}`; }
      ctx.fillStyle = on ? `rgb(${ORANGE})` : 'rgba(255,255,255,0.9)'; ctx.fillText(nm, lx, y + G.ph * 0.36);
      ctx.font = `500 ${Math.max(7, Math.round(f1 * 0.85))}px ${MONO}`; ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillText(O[o].int.toUpperCase(), lx, y + G.ph * 0.68);
      G.pills.push([x, y, G.pw, G.ph, o]);
    }
    if (!touched) {
      ctx.font = `700 ${fs}px ${MONO}`; ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(${ORANGE},${0.6 + 0.35 * Math.sin(now * 3)})`; ctx.fillText(L.hint, cx, G.hintY);
    }
    lastG = G;
  }
  let lastG = null;

  function frame(t) {
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
    update(dt); draw(); readout();
    if (visible) requestAnimationFrame(frame); else last = 0;
  }

  // ---- input ----
  function hit(x, y) {
    const G = lastG; if (!G) return null;
    const inR = (r) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
    for (const t of G.toggle || []) if (inR(t)) return { kind: 'size', n: t[4] };
    for (const p of G.pills || []) if (inR(p)) return { kind: 'pill', i: p[4] };
    for (let i = 0; i < size; i++) { const [sx, sy] = slotXY(G, i); if (Math.hypot(x - sx, y - sy) < G.R * 1.1) return { kind: 'slot', i }; }
    return null;
  }
  function takeOver() {
    if (touched) return;
    touched = true;
    for (let i = 0; i < 20; i++) if (slots[i] && !slots[i].out) { /* keep what the demo left */ }
  }
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = local(e), h = hit(x, y);
    if (!h) return;
    takeOver();
    if (h.kind === 'size') setSize(h.n);
    else if (h.kind === 'pill') { sel = h.i; add(sel); }
    else if (h.kind === 'slot') {
      const s = slots[h.i];
      if (!s || s.out) place(h.i, sel);
      else if (s.o === sel) lift(h.i);
      else { s.o = sel; s.t = 0.2; }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = local(e); hover = hit(x, y);
    canvas.style.cursor = hover ? 'pointer' : 'default';
  });
  canvas.addEventListener('pointerleave', () => { hover = null; });
  canvas.addEventListener('keydown', (e) => {
    const k = e.key;
    if (['1', '2', '3'].includes(k)) { takeOver(); sel = +k - 1; add(sel); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { takeOver(); sel = (sel + (k === 'ArrowLeft' ? 2 : 1)) % 3; }
    else if (k === 'Enter' || k === ' ') { takeOver(); add(sel); }
    else if (k === 'Backspace' || k === 'Delete') { takeOver(); for (let i = size - 1; i >= 0; i--) if (slots[i] && !slots[i].out) { lift(i); break; } }
    else if (k === 't' || k === 'T') { takeOver(); setSize(size === 20 ? 10 : 20); }
    else return;
    e.preventDefault();
  });

  resize();
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); if (!visible) draw(); }).observe(canvas);
  else window.addEventListener('resize', resize);
  if (reduce) {
    touched = true; MIXES[0].forEach((o, i) => { slots[i] = { o, t: 1 }; });
    draw(); readout(); return;
  }
  new IntersectionObserver((es) => {
    const v = es[0].isIntersecting;
    if (v && !visible) { visible = true; requestAnimationFrame(frame); }
    visible = v;
  }).observe(canvas);
  logo.onload = () => { if (!visible) draw(); };
  draw(); readout();
})();
