/*
 * Wholesale: a coffee roaster drawn in the outline style of the home bag and
 * the origins globe. White wireframe on black, orange for heat. Green beans
 * pour in from the hopper, tumble in the drum and darken, pop at first crack,
 * then drop into the cooling tray. Each step opens a tag (leader line + card)
 * and lights its line in the list. Drag to rotate, click to roast again,
 * click a list line to jump to that step.
 */
(function () {
  const host = document.querySelector('[data-roast-drum]');
  if (!host) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const OR = '255,56,29';
  const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
  const TAU = Math.PI * 2;

  let TAGS = [
    { k: 'Charge', v: 'Green coffee in', s: 'Specialty grade, weighed for your order' },
    { k: 'Roast', v: 'Your profile, locked', s: 'Same time and temperature, batch after batch' },
    { k: 'First crack', v: 'Roasted to order', s: 'Only once your order is in, never from a shelf' },
    { k: 'Drop', v: 'Shipped on your schedule', s: 'Cooled, bagged and sent on the rhythm you set' },
  ];
  try { if (host.dataset.tags) TAGS = JSON.parse(host.dataset.tags); } catch (e) { /* defaults */ }
  const HUD = host.dataset.hud || 'BATCH 0412 · ROASTED TO ORDER';
  const LIVE = host.dataset.live || 'LIVE';
  const HINT = host.dataset.hint || 'DRAG TO ROTATE · CLICK TO ROAST AGAIN';
  const HINT_N = host.dataset.hintNarrow || 'DRAG TO ROTATE';
  const STEP = host.dataset.step || 'STEP';

  const cv = document.createElement('canvas');
  cv.className = 'bag3d__gl';
  host.appendChild(cv);
  const ctx = cv.getContext('2d');
  const pop = document.createElement('div');
  pop.className = 'bag3d__pop';
  pop.setAttribute('aria-live', 'polite');
  host.appendChild(pop);

  // --- timeline (ms) -------------------------------------------------------
  const T_CHARGE = 0, T_ROAST = 2600, T_CRACK = 7600, T_DROP = 10400, T_HOLD = 14600, T_FADE = 15800, CYCLE = 16600;
  const STARTS = [T_CHARGE, T_ROAST, T_CRACK, T_DROP];
  const stageAt = (c) => (c >= T_DROP ? 3 : c >= T_CRACK ? 2 : c >= T_ROAST ? 1 : 0);

  // --- scene geometry (world units; drum radius 1, axis along x) ----------
  const DR = 1, DX = 1.2;                       // drum radius, half length
  const HOP = { x: -0.25, top: 2.25, bot: 1.38, neck: 1.02, a: 0.52, b: 0.13 };
  const STACK = { x: -0.95, z: -0.25, r: 0.17, y0: 0.9, y1: 2.5 };
  const DOOR = { x: DX + 0.02, y: -0.3, r: 0.4 };
  const TRAY = { x: 2.45, y: -1.42, r: 0.9, h: 0.22 };
  const SIGHT = { y: 0.42, z: 0.36, r: 0.14 };
  const CX0 = 0.75;                             // scene centre on x

  // beans
  const N = 64;
  const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const beans = Array.from({ length: N }, (_, i) => ({
    u: (rnd() * 2 - 1) * 0.85, a0: rnd(), rr: 0.3 + rnd() * 0.58, rot: rnd() * TAU,
    dc: (i / N) * 1700 + rnd() * 200, dd: (i / N) * 2000 + rnd() * 150,
    tr: 0.15 + Math.sqrt(rnd()) * 0.65, hx: rnd() * 2 - 1, hz: rnd() * 2 - 1,
  }));
  const pops = [];

  // --- camera ---------------------------------------------------------------
  let W = 0, H = 0, narrow = false, F = 1, ox = 0, oy = 0, dpr = 1;
  let yaw = -0.55, pitch = -0.34, vel = 0;
  const DIST = 12;
  function P(x, y, z) {
    x -= CX0;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const s = F / (DIST - z2);
    return [ox + x1 * s, oy - y2 * s, z2, s];
  }
  function resize() {
    const r = host.getBoundingClientRect();
    W = r.width; H = r.height; narrow = W < 560;
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const k = Math.min((W * (narrow ? 0.74 : 0.52)) / 4.8, (H * 0.6) / 4.6);
    F = k * DIST;
    ox = W * (narrow ? 0.42 : 0.34); oy = H * (narrow ? 0.5 : 0.54);
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // --- line drawing, split into back / front passes --------------------------
  let segs = [];
  function line(pts, w = 1, glow = 0) {
    for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1], pts[i], w, glow]);
  }
  function ring3(fn, n = 48) { const out = []; for (let i = 0; i <= n; i++) out.push(P(...fn((i / n) * TAU))); return out; }
  function strokeSegs(pass, fade) {
    for (const [a, b, w, glow] of segs) {
      const z = (a[2] + b[2]) / 2;
      if ((pass === 0) !== (z < 0)) continue;
      const al = Math.max(0.12, Math.min(0.92, 0.5 + z * 0.28)) * fade;
      ctx.strokeStyle = glow ? `rgba(${OR},${al * glow})` : `rgba(255,255,255,${al})`;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
  }

  function buildRig(spin, doorOpen, heat) {
    segs = [];
    // drum shell: end rings, two faint mid rings, rotating ribs
    for (const x of [-DX, DX]) line(ring3((a) => [x, Math.sin(a) * DR, Math.cos(a) * DR]), 1.3);
    for (const x of [-DX / 3, DX / 3]) line(ring3((a) => [x, Math.sin(a) * DR, Math.cos(a) * DR]), 0.6);
    for (let k = 0; k < 14; k++) {
      const a = spin + (k / 14) * TAU;
      line([P(-DX, Math.sin(a) * DR, Math.cos(a) * DR), P(DX, Math.sin(a) * DR, Math.cos(a) * DR)], 0.6);
    }
    // front face plate: bigger ring, sight glass, door
    line(ring3((a) => [DX + 0.04, Math.sin(a) * 1.1, Math.cos(a) * 1.1]), 1.3);
    line(ring3((a) => [DX + 0.05, SIGHT.y + Math.sin(a) * SIGHT.r, SIGHT.z + Math.cos(a) * SIGHT.r], 24), 1, heat > 0.05 ? 0.4 + heat * 0.6 : 0);
    // door hinged on its +z edge, swings out toward the tray
    const hz = DOOR.r, ang = doorOpen * 1.35;
    line(ring3((a) => {
      const dz = Math.cos(a) * DOOR.r - hz;            // relative to hinge
      return [DOOR.x + 0.02 - dz * Math.sin(ang), DOOR.y + Math.sin(a) * DOOR.r, hz + dz * Math.cos(ang)];
    }, 32), 1.3);
    if (doorOpen > 0.02) line(ring3((a) => [DOOR.x + 0.03, DOOR.y + Math.sin(a) * DOOR.r, Math.cos(a) * DOOR.r], 32), 0.6);
    // back plate + motor box
    line(ring3((a) => [-DX - 0.04, Math.sin(a) * 1.1, Math.cos(a) * 1.1]), 1);
    const mb = [[-DX - 0.05, -0.35, -0.35], [-DX - 0.05, 0.35, -0.35], [-DX - 0.05, 0.35, 0.35], [-DX - 0.05, -0.35, 0.35]];
    const mf = mb.map(([x, y, z]) => [x - 0.45, y, z]);
    line([...mf, mf[0]].map((p) => P(...p)), 1);
    for (let i = 0; i < 4; i++) line([P(...mb[i]), P(...mf[i])], 0.8);
    // hopper: square funnel + neck
    const sq = (y, h) => [[HOP.x - h, y, -h], [HOP.x + h, y, -h], [HOP.x + h, y, h], [HOP.x - h, y, h]];
    const top = sq(HOP.top, HOP.a), bot = sq(HOP.bot, HOP.b), nk = sq(HOP.neck, HOP.b);
    for (const q of [top, bot]) line([...q, q[0]].map((p) => P(...p)), 1.2);
    for (let i = 0; i < 4; i++) { line([P(...top[i]), P(...bot[i])], 1); line([P(...bot[i]), P(...nk[i])], 0.8); }
    // exhaust stack
    for (const y of [STACK.y0, STACK.y1]) line(ring3((a) => [STACK.x + Math.cos(a) * STACK.r, y, STACK.z + Math.sin(a) * STACK.r], 24), 1);
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) line([P(STACK.x + Math.cos(a) * STACK.r, STACK.y0, STACK.z + Math.sin(a) * STACK.r), P(STACK.x + Math.cos(a) * STACK.r, STACK.y1, STACK.z + Math.sin(a) * STACK.r)], 0.7);
    line([P(STACK.x, STACK.y0, STACK.z), P(STACK.x, 0.98, STACK.z)], 0.7);
    // stand: four legs + rails
    const legs = [[-DX + 0.15, -0.7], [-DX + 0.15, 0.7], [DX - 0.15, -0.7], [DX - 0.15, 0.7]];
    for (const [x, z] of legs) line([P(x, -Math.sqrt(Math.max(0, 1 - z * z)) * 0.98, z), P(x, -2.05, z)], 1);
    line([P(-DX + 0.15, -2.05, -0.7), P(DX - 0.15, -2.05, -0.7)], 0.7);
    line([P(-DX + 0.15, -2.05, 0.7), P(DX - 0.15, -2.05, 0.7)], 0.7);
    // burner bar under the drum
    line([P(-DX + 0.25, -1.28, 0), P(DX - 0.25, -1.28, 0)], 1.4, heat > 0.02 ? 0.35 + heat * 0.65 : 0);
    // chute from the door down to the tray
    const c0 = [DOOR.x + 0.06, DOOR.y - DOOR.r + 0.05], c1 = [TRAY.x - TRAY.r * 0.45, TRAY.y + 0.12];
    line([P(c0[0], c0[1], -0.22), P(c1[0], c1[1], -0.3)], 1);
    line([P(c0[0], c0[1], 0.22), P(c1[0], c1[1], 0.3)], 1);
    line([P(c0[0], c0[1], -0.22), P(c0[0], c0[1], 0.22)], 0.8);
    // cooling tray: two rings + base ring + legs + stirring arm
    line(ring3((a) => [TRAY.x + Math.cos(a) * TRAY.r, TRAY.y, Math.sin(a) * TRAY.r]), 1.3);
    line(ring3((a) => [TRAY.x + Math.cos(a) * TRAY.r, TRAY.y - TRAY.h, Math.sin(a) * TRAY.r]), 0.9);
    line(ring3((a) => [TRAY.x + Math.cos(a) * TRAY.r * 0.25, TRAY.y - TRAY.h, Math.sin(a) * TRAY.r * 0.25], 20), 0.6);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4;
      line([P(TRAY.x + Math.cos(a) * TRAY.r, TRAY.y, Math.sin(a) * TRAY.r), P(TRAY.x + Math.cos(a) * TRAY.r, TRAY.y - TRAY.h, Math.sin(a) * TRAY.r)], 0.7);
      line([P(TRAY.x + Math.cos(a) * TRAY.r * 0.7, TRAY.y - TRAY.h, Math.sin(a) * TRAY.r * 0.7), P(TRAY.x + Math.cos(a) * TRAY.r * 0.7, -2.05, Math.sin(a) * TRAY.r * 0.7)], 0.8);
    }
    const arm = spin * 0.6;
    line([P(TRAY.x, TRAY.y - TRAY.h + 0.04, 0), P(TRAY.x + Math.cos(arm) * TRAY.r * 0.92, TRAY.y - TRAY.h + 0.04, Math.sin(arm) * TRAY.r * 0.92)], 1.1);
    line([P(TRAY.x, TRAY.y - TRAY.h, 0), P(TRAY.x, TRAY.y + 0.15, 0)], 0.8);
  }

  // --- beans ---------------------------------------------------------------
  const STOPS = [[0, [143, 168, 106]], [0.25, [201, 179, 107]], [0.5, [176, 122, 69]], [0.78, [122, 74, 42]], [1, [74, 44, 26]]];
  function roastColor(q) {
    for (let i = 1; i < STOPS.length; i++) {
      if (q <= STOPS[i][0]) {
        const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], f = (q - a) / (b - a);
        return ca.map((v, j) => Math.round(v + (cb[j] - v) * f));
      }
    }
    return STOPS[STOPS.length - 1][1];
  }
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  function heapPos(b, t, spin) {
    // beans ride up the rising side of the drum and tumble back down
    const k = (t / 1000) * 0.55 + b.a0;
    const fr = k - Math.floor(k);
    const lift = fr < 0.2 ? Math.sin((fr / 0.2) * Math.PI) * 0.9 : 0;
    const phi = -Math.PI / 2 + 0.5 + 0.32 * Math.sin((t / 1000) * 1.9 + b.a0 * 9) + lift;
    const rr = b.rr * (1 - lift * 0.25);
    return [b.u, Math.sin(phi) * rr, Math.cos(phi) * rr];
  }
  function beanPos(b, c, spin) {
    const hopY = HOP.bot + 0.12 + ((b.a0 * 7) % 1) * 0.6;
    const hop = [HOP.x + b.hx * 0.12 * (1 + (hopY - HOP.bot) * 1.6), hopY, b.hz * 0.12 * (1 + (hopY - HOP.bot) * 1.6)];
    if (c < b.dc) return hop;
    const tf = (c - b.dc) / 520;
    if (tf < 1) {
      const end = heapPos(b, c, spin);
      const e = tf * tf;
      return [hop[0] + (end[0] - hop[0]) * e, hop[1] + (end[1] - hop[1]) * e, hop[2] + (end[2] - hop[2]) * e];
    }
    const tdrop = T_DROP + 500 + b.dd;
    if (c < tdrop) return heapPos(b, c, spin);
    const tc = (c - tdrop) / 600;
    const door = [DOOR.x + 0.1, DOOR.y - DOOR.r * 0.6, (b.hz) * 0.18];
    const trayAng = b.a0 * TAU + ((c - tdrop) / 1000) * 0.9;
    const tray = [TRAY.x + Math.cos(trayAng) * b.tr * TRAY.r, TRAY.y - TRAY.h + 0.08, Math.sin(trayAng) * b.tr * TRAY.r];
    if (tc < 1) {
      const from = tc < 0.25 ? heapPos(b, tdrop, spin) : door;
      if (tc < 0.25) { const e = tc / 0.25; return from.map((v, j) => v + (door[j] - v) * e); }
      const e = (tc - 0.25) / 0.75, ee = e * e;
      return [door[0] + (tray[0] - door[0]) * e, door[1] + (tray[1] - door[1]) * ee, door[2] + (tray[2] - door[2]) * e];
    }
    return tray;
  }
  function drawBean(p, q, rot, fade) {
    const s = p[3], rx = 0.075 * s, ry = 0.052 * s;
    const [r, g, bb] = roastColor(q);
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(rot);
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.fillStyle = `rgba(${r},${g},${bb},${fade})`; ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * fade})`; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-rx * 0.7, 0); ctx.quadraticCurveTo(0, ry * 0.5, rx * 0.7, 0);
    ctx.strokeStyle = `rgba(0,0,0,${0.5 * fade})`; ctx.stroke();
    ctx.restore();
  }

  // --- tags ------------------------------------------------------------------
  const anchors = [
    () => [HOP.x + HOP.a, HOP.top, HOP.a],
    () => [0.2, DR * 0.98, 0.18],
    () => [DX + 0.05, SIGHT.y, SIGHT.z],
    () => [TRAY.x + TRAY.r * 0.2, TRAY.y, TRAY.r * 0.98],
  ];
  const traceEls = [...(host.closest('section') || document).querySelectorAll('[data-trace]')];
  let shown = -1, shownAt = 0;
  function showTag(i, now) {
    if (i === shown) return;
    shown = i; shownAt = now;
    traceEls.forEach((el) => { const on = +el.dataset.trace === i; el.classList.toggle('is-active', on); el.setAttribute('aria-current', on ? 'step' : 'false'); });
    pop.classList.remove('is-open');
    if (i >= 0) { const t = TAGS[i]; pop.innerHTML = `<span class="bag3d__pop-k">${String(i + 1).padStart(2, '0')} · ${t.k}</span><b>${t.v}</b><p>${t.s}</p>`; }
  }

  // --- input -------------------------------------------------------------------
  let cycleStart = performance.now();
  let dragging = false, moved = 0, lastX = 0;
  host.addEventListener('pointerdown', (e) => { dragging = true; moved = 0; lastX = e.clientX; host.classList.add('is-grabbing'); host.setPointerCapture?.(e.pointerId); });
  host.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx);
    vel = dx * 0.006; yaw += vel;
  });
  const end = () => {
    if (!dragging) return;
    dragging = false; host.classList.remove('is-grabbing');
    if (moved < 5) { cycleStart = performance.now(); pops.length = 0; }
  };
  host.addEventListener('pointerup', end);
  host.addEventListener('pointercancel', () => { dragging = false; host.classList.remove('is-grabbing'); });
  traceEls.forEach((el) => {
    el.setAttribute('role', 'button');
    const go = () => { cycleStart = performance.now() - STARTS[+el.dataset.trace] - 1; pops.length = 0; };
    el.addEventListener('click', go);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  // --- frame -----------------------------------------------------------------
  let running = false, last = performance.now();
  function frame(now) {
    if (!running) return;
    const dt = Math.min(50, now - last); last = now;
    let c = reduce ? T_DROP + 3600 : now - cycleStart;
    if (c > CYCLE) { cycleStart = now; c = 0; pops.length = 0; }
    if (!dragging && !reduce) { vel *= 0.94; yaw += vel + Math.sin(now / 3400) * 0.0006 * dt / 16; }

    const stage = stageAt(c);
    const q = c < T_ROAST ? 0 : c < T_CRACK ? 0.62 * ease((c - T_ROAST) / (T_CRACK - T_ROAST)) : 0.62 + 0.3 * ease((c - T_CRACK) / (T_DROP - T_CRACK));
    const heat = c < T_ROAST ? 0.35 : c < T_DROP ? 0.55 + 0.45 * Math.min(1, (c - T_ROAST) / 4000) : Math.max(0, 1 - (c - T_DROP) / 900);
    const doorOpen = ease((c - T_DROP) / 500) * (1 - ease((c - T_HOLD + 300) / 600));
    const spin = reduce ? 0.3 : (now / 1000) * 0.9;
    const fade = c > T_FADE ? Math.max(0, 1 - (c - T_FADE) / (CYCLE - T_FADE)) : Math.min(1, c / 250 + (c < 250 ? 0.2 : 0));
    const temp = c < T_ROAST ? 22 : c < T_CRACK ? 95 + 101 * ease((c - T_ROAST) / (T_CRACK - T_ROAST)) : c < T_DROP ? 196 + 14 * ((c - T_CRACK) / (T_DROP - T_CRACK)) : Math.max(35, 210 - (c - T_DROP) / 28);

    ctx.clearRect(0, 0, W, H);
    // floor shadow + heat glow
    const g0 = P(0.7, -2.05, 0);
    ctx.save(); ctx.translate(g0[0], g0[1]); ctx.scale(1, 0.22);
    const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, g0[3] * 2.6);
    sh.addColorStop(0, 'rgba(255,255,255,0.05)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, g0[3] * 2.6, 0, TAU); ctx.fill(); ctx.restore();
    const hc = P(0, -0.5, 0);
    const hg = ctx.createRadialGradient(hc[0], hc[1], 0, hc[0], hc[1], hc[3] * 1.5);
    hg.addColorStop(0, `rgba(${OR},${0.16 * heat * fade})`); hg.addColorStop(1, `rgba(${OR},0)`);
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);

    buildRig(spin, doorOpen, heat * fade);
    // flame ticks under the drum
    if (heat > 0.02) {
      for (let k = 0; k < 11; k++) {
        const x = -DX + 0.3 + (k / 10) * (DX * 2 - 0.6);
        const fl = 0.1 + 0.08 * heat * (0.6 + 0.4 * Math.sin(now / 90 + k * 1.7));
        line([P(x, -1.27, 0), P(x, -1.27 + fl, 0)], 1.4, heat);
      }
    }
    ctx.lineCap = 'round';
    strokeSegs(0, fade);
    // beans, back to front
    const list = beans.map((b) => {
      const p = P(...beanPos(b, c, spin));
      return { p, b };
    }).sort((a, z) => a.p[2] - z.p[2]);
    for (const { p, b } of list) drawBean(p, q, b.rot + (c < T_DROP + 500 + b.dd ? spin * 1.6 : 0), fade);
    strokeSegs(1, fade);

    // first crack pops
    if (!reduce && c >= T_CRACK && c < T_DROP && Math.random() < dt / 70) {
      const b = beans[(Math.random() * N) | 0];
      pops.push({ p: heapPos(b, c, spin), t: now, chaff: Array.from({ length: 4 }, () => [Math.random() * TAU, 0.6 + Math.random() * 0.8]) });
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const pp = pops[i], k = (now - pp.t) / 520;
      if (k > 1) { pops.splice(i, 1); continue; }
      const p = P(...pp.p);
      ctx.strokeStyle = `rgba(${OR},${(1 - k) * 0.95})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(p[0], p[1], 0.04 * p[3] + k * 0.16 * p[3], 0, TAU); ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${(1 - k) * 0.85})`;
      for (const [a, sp] of pp.chaff) ctx.fillRect(p[0] + Math.cos(a) * k * sp * 0.25 * p[3], p[1] + Math.sin(a) * k * sp * 0.25 * p[3] - k * k * 6, 1.6, 1.6);
    }
    // steam from the tray while cooling
    if (c > T_DROP + 900 && c < T_FADE) {
      for (let k = 0; k < 3; k++) {
        const ph = ((now / 1600) + k / 3) % 1;
        const b = P(TRAY.x - 0.3 + k * 0.3, TRAY.y + 0.1 + ph * 0.8, 0);
        ctx.strokeStyle = `rgba(255,255,255,${0.22 * Math.sin(ph * Math.PI) * fade})`; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let j = 0; j <= 10; j++) { const yy = b[1] - j * 2.2; const xx = b[0] + Math.sin(j * 0.7 + now / 300 + k) * 3; j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
        ctx.stroke();
      }
    }

    drawHUD(now, stage, temp);
    // tag for the current step
    if (c < T_FADE) showTag(stage, now); else showTag(-1, now);
    drawTag(now, fade);
    requestAnimationFrame(frame);
  }

  function drawHUD(now, stage, temp) {
    const fs = narrow ? 9 : 10.5;
    ctx.font = `500 ${fs}px ${MONO}`; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.fillText(HUD, 22, 22);
    ctx.textAlign = 'right'; ctx.fillText(LIVE, W - 22, 22);
    ctx.fillStyle = `rgba(${OR},${Math.floor(now / 600) % 2 ? 1 : 0.3})`;
    ctx.beginPath(); ctx.arc(W - 22 - ctx.measureText(LIVE).width - 9, 22 + fs * 0.55, 2.6, 0, TAU); ctx.fill();
    ctx.textBaseline = 'bottom'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.fillText(`${STEP} ${String(stage + 1).padStart(2, '0')}/04 · ${Math.round(temp)}°C`, 22, H - 20);
    ctx.textAlign = 'right'; ctx.fillText(narrow ? HINT_N : HINT, W - 22, H - 20);
  }

  function drawTag(now, fade) {
    if (shown < 0) { pop.classList.remove('is-open'); return; }
    const a = P(...anchors[shown]());
    const popW = pop.offsetWidth || 220;
    const px = W - popW - (narrow ? 12 : 24);
    const ay = Math.max(70, Math.min(H - 80, a[1]));
    const p = Math.min(1, (now - shownAt) / 380) * fade;
    if (p <= 0.01 || a[0] > px - 12) { pop.classList.remove('is-open'); return; }
    ctx.strokeStyle = `rgba(${OR},${p})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]);
    const mx = a[0] + Math.min(28, (px - a[0]) * 0.3);
    ctx.lineTo(mx, ay); ctx.lineTo(mx + (px - mx) * p, ay); ctx.stroke();
    ctx.fillStyle = `rgba(${OR},${p})`; ctx.fillRect(a[0] - 3, a[1] - 3, 6, 6);
    ctx.strokeStyle = `rgba(${OR},${p * 0.5})`; ctx.strokeRect(a[0] - 7, a[1] - 7, 14, 14);
    pop.style.left = `${px}px`; pop.style.top = `${ay}px`;
    pop.classList.toggle('is-open', p > 0.85);
  }

  new IntersectionObserver((es) => {
    const on = es[0].isIntersecting;
    if (on && !running) { running = true; last = performance.now(); cycleStart = performance.now(); requestAnimationFrame(frame); }
    else if (!on) running = false;
  }).observe(host);
})();
