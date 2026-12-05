/*
 * Our standard: the builder's 3D pouch, redrawn in the outline style of the
 * origins globe. A dark body with white edge lines and a white silhouette,
 * the real EZPZ logo printed in line on the label, and an orange scan band
 * that sweeps the bag. As it crosses each label row, a leader line draws out
 * to a tag (farm, harvest, farmer). Drag to spin it, click to rescan, and
 * hover a line in the list to light up its tag.
 */
import * as THREE from './pouch/vendor/three.module.min.js';
import { BAG, buildPouchGeometry } from './pouch/pouch.js?v=28';
import { TEX_W, TEX_H, labelRect, logoReady } from './pouch/skin.js?v=28';

// every [data-bag-3d] on the page gets its own bag; tags, HUD and print text can
// be set per bag with data-tags (JSON), data-hud and data-print.
// Started by standard-bag.js only when the bag scrolls near the screen.
export function init(host) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const OR = '255,56,29';
  const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
  const SANS = 'Circular, Inter, system-ui, sans-serif';

  let TAGS = [
    { k: 'Farm', v: 'Yirgacheffe, Ethiopia', s: 'Cooperative at 1,800 m' },
    { k: 'Harvest', v: '2025/26 crop', s: 'Roasted to order in Montréal' },
    { k: 'Farmer', v: '200 smallholder farmers', s: 'Traceable to the producer' },
  ];
  try { if (host.dataset.tags) TAGS = JSON.parse(host.dataset.tags); } catch (e) { /* keep defaults */ }
  const NT = TAGS.length;
  const HUD = host.dataset.hud || 'TRACEABILITY SCAN';
  const PRINT = host.dataset.print || 'Specialty coffee';

  // --- renderer / scene ------------------------------------------------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'bag3d__gl';
  host.appendChild(renderer.domElement);

  const overlay = document.createElement('canvas');
  overlay.className = 'bag3d__ui';
  host.appendChild(overlay);
  const ui = overlay.getContext('2d');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const target = new THREE.Vector3(0, BAG.height * 0.5, 0);

  const geom = buildPouchGeometry();
  geom.translate(0, 0, 0);

  // --- outline texture (the "print" on the bag) ------------------------------
  const S = 0.5;                                  // draw at half the builder's skin size
  const tw = TEX_W * S, th = TEX_H * S;
  const tex = document.createElement('canvas');
  tex.width = tw; tex.height = th;
  const tg = tex.getContext('2d');
  const map = new THREE.CanvasTexture(tex);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const L = labelRect();                          // in builder skin pixels
  const lab = { x: L.x * S, y: L.y * S, w: L.w * S, h: L.h * S };
  // label rows (0 = label top, 1 = bottom), spread evenly over the lower label
  const ROWS = TAGS.map((_, i) => 0.62 + i * (0.24 / Math.max(1, NT - 1)));
  let litRows = TAGS.map(() => false);

  function paint(logo) {
    const g = tg;
    g.fillStyle = '#121212'; g.fillRect(0, 0, tw, th);
    // faint surface contours: give the outline body its 3D read
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1.2;
    for (let y = th * 0.16; y < th; y += th / 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(tw, y); g.stroke(); }
    for (let x = 0; x < tw; x += tw / 64) { g.beginPath(); g.moveTo(x, th * 0.16); g.lineTo(x, th); g.stroke(); }
    // top heat seal + knurling, zipper
    const seal = th * 0.05;
    g.fillStyle = '#161616'; g.fillRect(0, 0, tw, seal);
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1;
    for (let y = 4; y < seal; y += 5) { g.beginPath(); g.moveTo(0, y); g.lineTo(tw, y); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, seal); g.lineTo(tw, seal); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.4;
    [0.116, 0.128].forEach((f) => { g.beginPath(); g.moveTo(0, th * f); g.lineTo(tw, th * f); g.stroke(); });

    // label panel
    const { x, y, w, h } = lab;
    g.fillStyle = '#151515'; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2.4;
    g.strokeRect(x, y, w, h);
    const pad = w * 0.08;
    // logo, recoloured to white
    if (logo && logo.width > 0 && logo.height > 0 && w > 0) {
      const lw = w * 0.32, lh = lw * logo.height / logo.width;
      const c = document.createElement('canvas'); c.width = Math.ceil(lw); c.height = Math.ceil(lh);
      const cg = c.getContext('2d');
      cg.drawImage(logo, 0, 0, lw, lh);
      cg.globalCompositeOperation = 'source-in'; cg.fillStyle = '#fff'; cg.fillRect(0, 0, lw, lh);
      g.drawImage(c, x + pad, y + pad);
    }
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.font = `700 ${Math.round(w * 0.06)}px ${SANS}`;
    g.fillText(PRINT, x + pad, y + h * 0.47);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.font = `500 ${Math.round(w * 0.036)}px ${MONO}`;
    g.fillText('225 G · WHOLE BEAN · ROASTED IN MONTRÉAL', x + pad, y + h * 0.53);
    // divider
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x + pad, y + h * 0.565); g.lineTo(x + w - pad, y + h * 0.565); g.stroke();
    // data rows
    ROWS.forEach((r, i) => {
      const ry = y + h * r;
      const on = litRows[i];
      g.font = `700 ${Math.round(w * 0.04)}px ${MONO}`;
      g.fillStyle = on ? `rgba(${OR},1)` : 'rgba(255,255,255,0.55)';
      g.fillText(TAGS[i].k.toUpperCase(), x + pad, ry);
      g.fillStyle = on ? `rgba(${OR},0.95)` : 'rgba(255,255,255,0.18)';
      g.fillRect(x + w * 0.38, ry - h * 0.013, w * (0.44 - (i % 3) * 0.07), h * 0.011);
      g.beginPath(); g.arc(x + w - pad, ry - h * 0.007, w * 0.012, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.1)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + pad, ry + h * (NT > 3 ? 0.032 : 0.04)); g.lineTo(x + w - pad, ry + h * 0.04); g.stroke();
    });
    map.needsUpdate = true;
  }
  let logoImg = null;
  paint(null);
  logoReady.then((img) => { logoImg = img; paint(img); });

  // --- materials -------------------------------------------------------------
  const uniforms = { uScan: { value: -1 }, uScanOn: { value: 0 } };
  const body = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  body.onBeforeCompile = (sh) => {
    sh.uniforms.uScan = uniforms.uScan; sh.uniforms.uScanOn = uniforms.uScanOn;
    sh.vertexShader = 'varying float vY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vY = position.y;');
    sh.fragmentShader = 'uniform float uScan; uniform float uScanOn; varying float vY;\n' + sh.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
       float d = vY - uScan;
       float line = smoothstep(0.012, 0.0, abs(d));
       float trail = d > 0.0 ? smoothstep(0.38, 0.0, d) * 0.28 : 0.0;
       gl_FragColor.rgb += vec3(1.0, 0.22, 0.11) * (line * 1.2 + trail) * uScanOn;`);
  };
  const bag = new THREE.Mesh(geom, body);

  // white silhouette: a slightly larger white copy drawn first without writing
  // depth; the dark bag then paints over it, leaving only a thin white rim.
  const hullMat = new THREE.MeshBasicMaterial({ color: 0xe8e8e8, side: THREE.DoubleSide, depthWrite: false });
  const hull = new THREE.Mesh(geom, hullMat);
  const HS = 1.014;
  hull.scale.setScalar(HS);
  hull.position.y = -BAG.height * 0.5 * (HS - 1);
  hull.renderOrder = -1;

  // crease lines: seams, fins, notches, gusset edge
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geom, 28),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 })
  );

  const pivot = new THREE.Group();
  pivot.add(hull, bag, edges);
  pivot.position.y = 0;
  scene.add(pivot);

  // floor: two ellipses shaped like the bag's footprint (wide and shallow).
  // They turn with the bag, so seen from the camera they swell and narrow
  // as the bag shows its face or its side.
  const floor = new THREE.Group();
  const ellipse = (sx, sz, op) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.RingGeometry(1, 1.004, 160), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    g.add(m); g.scale.set(sx, 1, sz);
    return g;
  };
  floor.add(ellipse(BAG.width * 0.56, BAG.depth * 0.72, 0.22), ellipse(BAG.width * 0.78, BAG.depth * 1.25, 0.09));
  floor.position.y = 0.002;
  pivot.add(floor);

  // --- label anchors in 3D (found from the UVs) --------------------------------
  const uvA = geom.attributes.uv, posA = geom.attributes.position, nA = geom.attributes.normal;
  function surfaceAt(u, v) {
    let best = -1, bd = Infinity;
    for (let i = 0; i < uvA.count; i++) {
      const du = uvA.getX(i) - u, dv = uvA.getY(i) - v;
      const d = du * du + dv * dv;
      if (d < bd) { bd = d; best = i; }
    }
    return {
      p: new THREE.Vector3(posA.getX(best), posA.getY(best), posA.getZ(best)),
      n: new THREE.Vector3(nA.getX(best), nA.getY(best), nA.getZ(best)),
    };
  }
  const anchors = ROWS.map((r) => {
    const px = lab.x + lab.w - lab.w * 0.08, py = lab.y + lab.h * r - lab.h * 0.007;
    return surfaceAt(px / tw, 1 - py / th);
  });
  const rowY = anchors.map((a) => a.p.y);
  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  const corners = [];
  for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) corners.push(new THREE.Vector3(x, y, z));

  // --- interaction -----------------------------------------------------------
  let rotY = -0.35, rotX = 0.08, velY = 0, dragging = false, moved = 0, lastX = 0, lastY = 0;
  let hover = -1;
  host.addEventListener('pointerdown', (e) => {
    dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY;
    host.setPointerCapture(e.pointerId); host.classList.add('is-grabbing');
  });
  host.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    rotY += dx * 0.007; velY = dx * 0.007;                 // follows the hand
    rotX = Math.max(-0.35, Math.min(0.45, rotX + dy * 0.006));
  });
  const end = () => {
    if (!dragging) return;
    dragging = false; host.classList.remove('is-grabbing');
    if (moved < 6) rescan();                              // a click rescans
  };
  host.addEventListener('pointerup', end);
  host.addEventListener('pointercancel', end);

  // the 01 / 02 / 03 lines open a popup beside the bag
  const pop = document.createElement('div');
  pop.className = 'bag3d__pop';
  pop.setAttribute('aria-live', 'polite');
  host.appendChild(pop);
  let openedAt = 0;
  const traceEls = [...(host.closest('section') || document).querySelectorAll('[data-trace]')];
  function open(i) {
    hover = hover === i ? -1 : i;
    openedAt = performance.now();
    traceEls.forEach((el) => { const on = +el.dataset.trace === hover; el.classList.toggle('is-active', on); el.setAttribute('aria-expanded', on ? 'true' : 'false'); });
    pop.classList.remove('is-open');
    if (hover >= 0) {
      const t = TAGS[hover];
      pop.innerHTML = `<span class="bag3d__pop-k">${String(hover + 1).padStart(2, '0')} · ${t.k}</span><b>${t.v}</b><p>${t.s}</p>`;
      goFront = true;
    }
  }
  traceEls.forEach((el) => {
    el.setAttribute('role', 'button'); el.setAttribute('aria-expanded', 'false');
    el.addEventListener('click', () => open(+el.dataset.trace));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(+el.dataset.trace); } });
  });

  // --- scan timeline -----------------------------------------------------------
  const SCAN = 3600, HOLD = 3800, FADE = 600, CYCLE = SCAN + HOLD + FADE;
  let cycleStart = performance.now();
  const litAt = TAGS.map(() => 0);
  let goFront = false;
  function rescan() { cycleStart = performance.now(); litAt.fill(0); goFront = true; }

  // --- layout ----------------------------------------------------------------
  let W = 0, H = 0, narrow = false, offX = 0;
  function resize() {
    const r = host.getBoundingClientRect();
    W = r.width; H = r.height; narrow = W < 560;
    renderer.setSize(W, H, false);
    const dpr = Math.min(devicePixelRatio, 2);
    overlay.width = Math.round(W * dpr); overlay.height = Math.round(H * dpr);
    ui.setTransform(dpr, 0, 0, dpr, 0, 0);
    camera.aspect = W / H;
    // frame the bag on the left part so the tags have room on the right
    const dist = narrow ? 13.5 : 12.4;
    camera.position.set(0, target.y + 1.1, dist);
    camera.lookAt(target);
    camera.setViewOffset(W, H, offX, 0, W, H);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // --- frame -----------------------------------------------------------------
  const v = new THREE.Vector3(), nW = new THREE.Vector3(), toCam = new THREE.Vector3();
  let running = false, last = performance.now();

  function frame(now) {
    if (!running) return;
    const dt = Math.min(50, now - last); last = now;

    // rotation: drag > ease to front > gentle sway with inertia
    if (!dragging) {
      if (goFront || hover >= 0) {
        rotY += (-0.22 - rotY) * Math.min(1, dt / 260);
        if (Math.abs(rotY + 0.22) < 0.002) goFront = false;
      } else if (!reduce) {
        velY *= 0.94;
        rotY += velY + Math.sin(now / 2600) * 0.0009 * dt / 16;
      }
      rotX += (0.08 - rotX) * Math.min(1, dt / 900);
    }
    pivot.rotation.set(rotX, rotY, 0);
    const wantOff = hover >= 0 ? W * (narrow ? 0.2 : 0.16) : 0;
    if (Math.abs(wantOff - offX) > 0.3) {
      offX += (wantOff - offX) * Math.min(1, dt / 220);
      camera.setViewOffset(W, H, offX, 0, W, H);
      camera.updateProjectionMatrix();
    }

    // scan
    const c = reduce ? SCAN + 1 : (now - cycleStart) % CYCLE;
    if (!reduce && now - cycleStart > CYCLE) { cycleStart = now - c; litAt.fill(0); }
    const fade = c > SCAN + HOLD ? 1 - (c - SCAN - HOLD) / FADE : 1;
    if (c < SCAN) {
      const y = BAG.height * 1.04 - (BAG.height * 1.1) * (c / SCAN);   // sweeps top to bottom
      uniforms.uScan.value = y; uniforms.uScanOn.value = 1;
      rowY.forEach((ry, i) => { if (!litAt[i] && y <= ry) litAt[i] = now; });
    } else {
      uniforms.uScanOn.value = 0;
      rowY.forEach((_, i) => { if (!litAt[i]) litAt[i] = now; });
    }
    const rows = TAGS.map((_, i) => hover === i || (litAt[i] > 0 && fade > 0.4));
    if (rows.some((r, i) => r !== litRows[i])) { litRows = rows; paint(logoImg); }

    renderer.render(scene, camera);
    drawUI(now, fade);
    requestAnimationFrame(frame);
  }

  function drawUI(now, fade) {
    ui.clearRect(0, 0, W, H);
    // HUD
    const fs = narrow ? 9 : 10.5;
    ui.font = `500 ${fs}px ${MONO}`; ui.textBaseline = 'top'; ui.textAlign = 'left';
    ui.fillStyle = 'rgba(255,255,255,0.42)';
    ui.fillText(HUD, 22, 22);
    ui.textAlign = 'right';
    ui.fillText('LIVE', W - 22, 22);
    ui.fillStyle = `rgba(${OR},${Math.floor(now / 600) % 2 ? 1 : 0.3})`;
    ui.beginPath(); ui.arc(W - 22 - ui.measureText('LIVE').width - 9, 22 + fs * 0.55, 2.6, 0, Math.PI * 2); ui.fill();
    ui.textBaseline = 'bottom'; ui.textAlign = 'left';
    ui.fillStyle = 'rgba(255,255,255,0.42)';
    const n = litAt.filter(Boolean).length;
    ui.fillText(`DATA POINTS ${String(n).padStart(2, '0')}/${String(NT).padStart(2, '0')}`, 22, H - 20);
    ui.textAlign = 'right';
    ui.fillText(narrow ? 'DRAG TO ROTATE' : 'DRAG TO ROTATE · CLICK TO SCAN', W - 22, H - 20);

    if (hover < 0) { pop.classList.remove('is-open'); return; }
    let right = -Infinity;
    for (const c of corners) { v.copy(c).applyMatrix4(pivot.matrixWorld).project(camera); right = Math.max(right, (v.x * 0.5 + 0.5) * W); }
    const a0 = anchors[hover];
    v.copy(a0.p).applyMatrix4(pivot.matrixWorld);
    nW.set(0, 0, 1).transformDirection(pivot.matrixWorld);
    toCam.copy(camera.position).sub(v).normalize();
    const vis = Math.max(0, Math.min(1, (nW.dot(toCam) - 0.05) / 0.25));
    v.project(camera);
    const ax = (v.x * 0.5 + 0.5) * W, ay = (-v.y * 0.5 + 0.5) * H;
    const popW = pop.offsetWidth || 220;
    const px = Math.max(ax + 24, Math.min(W - popW - 16, right + (narrow ? 18 : 40)));
    const p = Math.min(1, (now - openedAt) / 320) * vis;
    if (p <= 0.01) { pop.classList.remove('is-open'); return; }
    // one straight horizontal line, anchor to popup
    ui.strokeStyle = `rgba(${OR},${p})`; ui.lineWidth = 1.2;
    ui.beginPath(); ui.moveTo(ax, ay); ui.lineTo(ax + (px - ax) * p, ay); ui.stroke();
    ui.fillStyle = `rgba(${OR},${p})`; ui.fillRect(ax - 3, ay - 3, 6, 6);
    ui.strokeStyle = `rgba(${OR},${p * 0.5})`; ui.strokeRect(ax - 7, ay - 7, 14, 14);
    pop.style.left = `${px}px`; pop.style.top = `${ay}px`;
    pop.classList.toggle('is-open', p > 0.85);
  }

  new IntersectionObserver((es) => {
    const on = es[0].isIntersecting;
    if (on && !running) { running = true; last = performance.now(); rescan(); requestAnimationFrame(frame); }
    else if (!on) running = false;
  }).observe(host);
}
