/*
 * Coffee origins globe: an outline-style, see-through Earth drawn on canvas.
 * Coastlines (Natural Earth 110m via world-atlas) load at runtime; without
 * them the globe still renders as a graticule wireframe. Orange arcs carry
 * light from each origin to the Montréal roastery. Hovering an origin card
 * or list item swings the globe to that country.
 */
(function () {
  const canvas = document.querySelector('[data-origins-globe]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ORANGE = '255,56,29';
  const HUB = { id: 'montreal', name: 'Montréal', sub: 'Roastery', lat: 45.5, lon: -73.57 };
  const ORIGINS = [
    { id: 'ethiopia', name: 'Ethiopia', sub: 'Yirgacheffe', lat: 6.16, lon: 38.2 },
    { id: 'colombia', name: 'Colombia', sub: 'Huila', lat: 2.5, lon: -75.6 },
    { id: 'guatemala', name: 'Guatemala', sub: 'Antigua', lat: 14.56, lon: -90.73 },
    { id: 'brazil', name: 'Brazil', sub: 'Cerrado', lat: -18.9, lon: -47.0 },
  ];

  const D = Math.PI / 180;
  let W = 0, H = 0, R = 0, cx = 0, cy = 0, dpr = 1;
  let rotLon = 40, tilt = -18;            // degrees; tilt < 0 shows the northern hemisphere
  let target = null;                       // longitude to ease toward on hover
  let active = null;                       // highlighted origin id
  let coast = [];                          // arrays of [lon, lat]: arcs used once (shorelines)
  let borders = [];                        // arcs shared by two countries
  let originShapes = [];                   // { id, rings: [[lon, lat], ...] }
  // numeric ids (world-atlas) and ISO-3 ids (Datamaps fallback)
  const ISO = { '231': 'ethiopia', '170': 'colombia', '320': 'guatemala', '076': 'brazil',
    ETH: 'ethiopia', COL: 'colombia', GTM: 'guatemala', BRA: 'brazil' };
  let running = false, last = 0, t0 = performance.now();

  // --- geometry -----------------------------------------------------------
  function vec(lon, lat) {
    const la = lat * D, lo = lon * D;
    return [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)];
  }
  // rotate a unit vector into view space; returns [sx, sy, z]
  function view(v, alt = 1) {
    const r = rotLon * D, t = tilt * D;
    // spin around the polar (y) axis
    const x1 = v[0] * Math.cos(r) - v[2] * Math.sin(r);
    const z1 = v[0] * Math.sin(r) + v[2] * Math.cos(r);
    // tilt around the screen x axis
    const y2 = v[1] * Math.cos(t) - z1 * Math.sin(t);
    const z2 = v[1] * Math.sin(t) + z1 * Math.cos(t);
    return [cx - R * alt * x1, cy - R * alt * y2, z2, alt];
  }
  function project(lon, lat, alt) { return view(vec(lon, lat), alt); }
  function occluded(p) {               // behind the sphere, as seen from the front
    if (p[2] >= 0) return false;
    const dx = p[0] - cx, dy = p[1] - cy;
    return Math.hypot(dx, dy) < R * 1.0005;
  }
  function slerp(a, b, t) {
    const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
    const om = Math.acos(dot), s = Math.sin(om) || 1;
    const k1 = Math.sin((1 - t) * om) / s, k2 = Math.sin(t * om) / s;
    return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
  }

  // --- drawing ------------------------------------------------------------
  function strokePath(points, front, back) {
    // points: projected; draws front-facing runs and back-facing runs separately
    let mode = null;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const m = p[2] >= 0 ? 'f' : 'b';
      if (m !== mode) {
        if (mode) ctx.stroke();
        ctx.beginPath();
        ctx.strokeStyle = m === 'f' ? front : back;
        if (i > 0) { const q = points[i - 1]; ctx.moveTo(q[0], q[1]); } else ctx.moveTo(p[0], p[1]);
        mode = m;
      }
      ctx.lineTo(p[0], p[1]);
    }
    if (mode) ctx.stroke();
  }

  function drawGraticule() {
    ctx.lineWidth = 1;
    for (let lon = -180; lon < 180; lon += 20) {
      const pts = [];
      for (let lat = -90; lat <= 90; lat += 4) pts.push(project(lon, lat));
      strokePath(pts, 'rgba(255,255,255,0.09)', 'rgba(255,255,255,0.025)');
    }
    for (let lat = -80; lat <= 80; lat += 20) {
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 4) pts.push(project(lon, lat));
      strokePath(pts, lat === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.09)', 'rgba(255,255,255,0.025)');
    }
  }

  function drawCoast() {
    ctx.lineJoin = 'round';
    // country borders first (fainter), coastlines on top
    ctx.lineWidth = 0.8;
    for (const line of borders) {
      strokePath(line.map((p) => project(p[0], p[1])), 'rgba(255,255,255,0.26)', 'rgba(255,255,255,0.035)');
    }
    ctx.lineWidth = 1.1;
    for (const line of coast) {
      strokePath(line.map((p) => project(p[0], p[1])), 'rgba(255,255,255,0.62)', 'rgba(255,255,255,0.07)');
    }
  }

  // origin countries: filled orange when fully on the visible side, outlined otherwise
  function drawOriginCountries() {
    for (const c of originShapes) {
      const hot = !active || active === c.id;
      for (const ring of c.rings) {
        const pts = ring.map((p) => project(p[0], p[1]));
        const front = pts.every((p) => p[2] > 0.02);
        if (!pts.some((p) => p[2] > 0)) continue;
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
        if (front) { ctx.fillStyle = `rgba(${ORANGE},${hot ? (active === c.id ? 0.42 : 0.22) : 0.08})`; ctx.fill(); }
        ctx.strokeStyle = `rgba(${ORANGE},${hot ? 0.95 : 0.35})`;
        ctx.lineWidth = active === c.id ? 1.6 : 1.1;
        if (front) ctx.stroke();
      }
    }
  }

  const CONTINENTS = [
    ['NORTH AMERICA', -102, 48], ['SOUTH AMERICA', -60, -22], ['EUROPE', 16, 52], ['AFRICA', 20, 12],
    ['ASIA', 92, 46], ['OCEANIA', 134, -25], ['ANTARCTICA', 20, -78],
  ];
  function drawContinents() {
    const fs = Math.max(9, Math.round(R / 30));
    ctx.font = `700 ${fs}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [name, lon, lat] of CONTINENTS) {
      const p = project(lon, lat);
      if (p[2] < 0.15) continue;
      const a = Math.min(1, (p[2] - 0.15) / 0.35) * 0.42;
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      // letter-spaced by hand so it reads like the site's mono labels
      const chars = [...name], sp = fs * 0.28;
      const w = chars.reduce((s, ch) => s + ctx.measureText(ch).width + sp, -sp);
      let x = p[0] - w / 2;
      ctx.textAlign = 'left';
      for (const ch of chars) { ctx.fillText(ch, x, p[1]); x += ctx.measureText(ch).width + sp; }
      ctx.textAlign = 'center';
    }
  }

  function drawSphere() {
    const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R * 1.25);
    g.addColorStop(0, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.015)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    // soft orange halo
    const h = ctx.createRadialGradient(cx, cy, R * 0.995, cx, cy, R * 1.22);
    h.addColorStop(0, `rgba(${ORANGE},0.11)`);
    h.addColorStop(1, `rgba(${ORANGE},0)`);
    ctx.fillStyle = h;
    // a ring only: the glow sits outside the sphere, never tinting the globe itself
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.22, 0, Math.PI * 2); ctx.arc(cx, cy, R, 0, Math.PI * 2, true); ctx.fill('evenodd');
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  }

  function arcPoints(a, b, n = 72) {
    const va = vec(a.lon, a.lat), vb = vec(b.lon, b.lat);
    const ang = Math.acos(Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
    const lift = 0.06 + ang * 0.16;
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      out.push(view(slerp(va, vb, t), 1 + lift * Math.sin(Math.PI * t)));
    }
    return out;
  }

  function drawArcs(time) {
    ORIGINS.forEach((o, idx) => {
      const pts = arcPoints(o, HUB);
      const hot = !active || active === o.id;
      // base line
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = `rgba(${ORANGE},${hot ? 0.45 : 0.14})`;
      ctx.beginPath();
      let pen = false;
      for (const p of pts) {
        if (occluded(p)) { pen = false; continue; }
        if (!pen) { ctx.moveTo(p[0], p[1]); pen = true; } else ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // travelling pulse
      const speed = 0.00022, phase = ((time * speed) + idx * 0.27) % 1;
      const len = 0.22, n = pts.length - 1;
      const a = Math.floor(Math.max(0, phase - len) * n), b = Math.floor(phase * n);
      for (let i = a; i < b; i++) {
        const p = pts[i], q = pts[i + 1];
        if (occluded(p) || occluded(q)) continue;
        const k = (i - a) / Math.max(1, b - a);
        ctx.strokeStyle = `rgba(${ORANGE},${(hot ? 1 : 0.35) * k})`;
        ctx.lineWidth = 1 + k * 1.6;
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      }
      // spark at the head
      const head = pts[b];
      if (head && !occluded(head) && hot) {
        const g = ctx.createRadialGradient(head[0], head[1], 0, head[0], head[1], 7);
        g.addColorStop(0, `rgba(${ORANGE},0.9)`); g.addColorStop(1, `rgba(${ORANGE},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(head[0], head[1], 7, 0, Math.PI * 2); ctx.fill();
      }
    });
  }

  function drawMarker(m, time, isHub) {
    const p = project(m.lon, m.lat);
    if (p[2] < -0.05) return;
    const fade = Math.min(1, (p[2] + 0.05) / 0.25);
    const hot = isHub || !active || active === m.id;
    const a = fade * (hot ? 1 : 0.4);
    // pulse ring
    const pulse = ((time / 1600) + (m.lat + 90) / 180) % 1;
    ctx.strokeStyle = `rgba(${isHub ? '255,255,255' : ORANGE},${a * (1 - pulse) * 0.8})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(p[0], p[1], 4 + pulse * 16, 0, Math.PI * 2); ctx.stroke();
    // dot
    ctx.fillStyle = isHub ? `rgba(255,255,255,${a})` : `rgba(${ORANGE},${a})`;
    ctx.beginPath(); ctx.arc(p[0], p[1], isHub ? 3.5 : 4.2, 0, Math.PI * 2); ctx.fill();
    // label
    const fs = Math.max(10, Math.round(R / 26));
    ctx.font = `700 ${fs}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;
    ctx.textBaseline = 'middle';
    const right = p[0] < cx + R * 0.55;
    ctx.textAlign = right ? 'left' : 'right';
    const lx = p[0] + (right ? 12 : -12);
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.fillText(m.name.toUpperCase(), lx, p[1] - fs * 0.55);
    ctx.fillStyle = isHub ? `rgba(255,255,255,${a * 0.55})` : `rgba(${ORANGE},${a * 0.9})`;
    ctx.font = `400 ${Math.round(fs * 0.92)}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;
    ctx.fillText(m.sub.toUpperCase(), lx, p[1] + fs * 0.65);
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(64, now - (last || now)); last = now;
    if (target !== null) {
      let d = ((target - rotLon + 540) % 360) - 180;
      rotLon += d * Math.min(1, dt / 420);
      if (Math.abs(d) < 0.05) rotLon = target;
    } else if (!reduce && !drag) {
      rotLon = (rotLon - dt * 0.006 + 360) % 360;
    }
    draw(now - t0);
    requestAnimationFrame(frame);
  }

  function draw(time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawSphere();
    drawGraticule();
    drawCoast();
    drawOriginCountries();
    drawContinents();
    drawArcs(time);
    ORIGINS.forEach((o) => drawMarker(o, time, false));
    drawMarker(HUB, time, true);
  }

  // --- sizing / lifecycle -------------------------------------------------
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    R = Math.min(W, H) * 0.40; cx = W / 2; cy = H / 2;
    if (!running) draw(performance.now() - t0);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const io = new IntersectionObserver((es) => {
    const on = es[0].isIntersecting;
    if (on && !running) { running = true; last = 0; requestAnimationFrame(frame); }
    else if (!on) running = false;
  });
  io.observe(canvas);

  // facing longitude: the point at lon L faces the viewer when rotLon = 90 - L ... derive from view()
  function faceLon(lon) { return ((90 - lon) % 360 + 360) % 360; }

  function focus(id) {
    const o = ORIGINS.find((x) => x.id === id);
    active = o ? o.id : null;
    target = o ? faceLon(o.lon) : null;
    document.querySelectorAll('[data-origin]').forEach((el) => el.classList.toggle('is-active', el.dataset.origin === active));
  }
  // an opened taste profile keeps the globe pointed at its country
  const pinned = () => {
    const open = document.querySelector('.origins-map__item[aria-expanded="true"]');
    return open ? open.dataset.origin : null;
  };
  const items = [...document.querySelectorAll('.origins-map__item[data-origin]')];
  items.forEach((el) => {
    el.addEventListener('mouseenter', () => focus(el.dataset.origin));
    el.addEventListener('focusin', () => focus(el.dataset.origin));
    el.addEventListener('mouseleave', () => focus(pinned()));
    el.addEventListener('focusout', () => focus(pinned()));
    el.addEventListener('click', () => {
      const open = el.getAttribute('aria-expanded') !== 'true';
      items.forEach((x) => x.setAttribute('aria-expanded', x === el && open ? 'true' : 'false'));
      focus(open ? el.dataset.origin : null);
    });
  });

  // drag to spin
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, lon: rotLon, tilt }; canvas.setPointerCapture(e.pointerId); target = null; });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    rotLon = drag.lon + (e.clientX - drag.x) * 0.35;   // the globe follows the hand
    tilt = Math.max(-45, Math.min(20, drag.tilt + (e.clientY - drag.y) * 0.2));
    if (!running) draw(performance.now() - t0);
  });
  const end = () => { drag = null; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // --- coastlines (TopoJSON arcs, delta-decoded; each arc drawn as a line) -
  // Some hosts (the claude.ai preview among them) block data requests to other
  // domains but still allow script files from jsDelivr. So: try the TopoJSON
  // file first, and if that is blocked, load the same kind of world map
  // packaged inside a script (Datamaps embeds a world TopoJSON).
  const DATA_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json';
  const SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/datamaps@0.5.9/dist/datamaps.world.min.js';
  function loadViaScript() {
    return new Promise((resolve, reject) => {
      if (window.Datamap && window.Datamap.prototype.worldTopo) return resolve(window.Datamap.prototype.worldTopo);
      const s = document.createElement('script');
      s.src = SCRIPT_URL; s.async = true;
      s.onload = () => (window.Datamap && window.Datamap.prototype.worldTopo ? resolve(window.Datamap.prototype.worldTopo) : reject(new Error('no topo')));
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  const LOCAL_URL = '/assets/data/countries-110m.json';
  const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const forceScript = /[?&]globe=script/.test(location.search);
  (forceScript ? Promise.reject() : getJSON(LOCAL_URL).catch(() => getJSON(DATA_URL)))
    .catch(loadViaScript)
    .then((topo) => {
      const tr = topo.transform;
      const arcs = topo.arcs.map((arc) => {
        if (!tr) return arc.map(([lon, lat]) => [lon, lat]);
        const [sx, sy] = tr.scale, [tx, ty] = tr.translate;
        let x = 0, y = 0;
        return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; });
      });
      // count how many country rings use each arc: 1 = shoreline, 2 = border
      const uses = new Array(arcs.length).fill(0);
      const obj = topo.objects.countries || topo.objects.world || Object.values(topo.objects)[0];
      const geoms = obj.geometries;
      const ringsOf = (g) => (g.type === 'Polygon' ? g.arcs : g.type === 'MultiPolygon' ? g.arcs.flat() : []);
      geoms.forEach((g) => ringsOf(g).forEach((ring) => ring.forEach((i) => { uses[i < 0 ? ~i : i]++; })));
      coast = arcs.filter((_, i) => uses[i] <= 1);
      borders = arcs.filter((_, i) => uses[i] > 1);
      // stitch the origin countries' rings so they can be filled
      originShapes = geoms.filter((g) => ISO[g.id]).map((g) => ({
        id: ISO[g.id],
        rings: ringsOf(g).map((ring) => ring.flatMap((i, k) => {
          const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i];
          return k ? a.slice(1) : a;
        })),
      }));
      if (!running) draw(performance.now() - t0);
    })
    .catch(() => {});
})();
