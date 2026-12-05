import * as THREE from './vendor/three.module.min.js';
import { BAG, buildPouchGeometry } from './pouch.js?v=28';
import { TEX_W, TEX_H, drawSkin } from './skin.js?v=28';

/*
 * Studio rig: white seamless, soft key from the front-left, cool rim behind,
 * contact shadow on the floor. Drag to spin, idle to auto-rotate.
 */

// Phones and tablets get a lighter scene: iOS Safari kills or blanks pages whose
// WebGL textures and shadow maps use too much memory.
const LITE = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 820;

export function createStage(container) {
  const renderer = new THREE.WebGLRenderer({
    antialias: !LITE,
    alpha: true,
    powerPreference: LITE ? 'default' : 'high-performance',
  });
  // Phones need their full pixel density (3x on iPhones) or the bag and label look soft.
  // The preview canvas is small on a phone, so this costs little memory.
  renderer.setPixelRatio(Math.min(devicePixelRatio, LITE ? 3 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Linear rather than ACES: filmic tone mapping desaturates the brand orange
  // into salmon, and a white studio product shot has nothing to roll off.
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const BASE_ELEV = 0.055; // resting camera elevation, just above the target
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  const target = new THREE.Vector3(0, BAG.height * 0.47, 0);
  let baseDist = 8;
  camera.position.set(0, target.y + baseDist * Math.sin(BASE_ELEV), baseDist);
  camera.lookAt(target);

  // --- environment ----------------------------------------------------------
  // Small procedural studio equirect: bright ceiling, soft side panels, one
  // large highlight the laminate can pick up.
  const env = (() => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.00, '#ffffff');
    grad.addColorStop(0.42, '#e9e7e3');
    grad.addColorStop(0.62, '#b8b5b0');
    grad.addColorStop(1.00, '#6e6b67');
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);

    // big soft softbox to the front-left
    const hl = g.createRadialGradient(300, 150, 10, 300, 150, 260);
    hl.addColorStop(0, 'rgba(255,255,255,1)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hl;
    g.fillRect(0, 0, 1024, 512);

    // narrow strip light behind, gives the edge sheen
    const st = g.createRadialGradient(820, 210, 5, 820, 210, 150);
    st.addColorStop(0, 'rgba(255,255,255,0.85)');
    st.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = st;
    g.fillRect(0, 0, 1024, 512);

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromEquirectangular(tex);
    pmrem.dispose();
    tex.dispose();
    return rt.texture;
  })();
  scene.environment = env;

  // --- lights ---------------------------------------------------------------

  // The panels are broad and flat, so almost the whole front face sits at one
  // fixed angle to the key - there are no grazing highlights to lift it. Needs
  // more light than a rounded body did, but not so much that the brand orange
  // clips to pastel.
  // Weighted toward one strongly lateral key rather than lots of ambient. Even
  // light on a near-flat panel produces a flat white shape; raking it across
  // the face is what gives the bulge any form.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xbdb8b0, 0.62));

  const key = new THREE.DirectionalLight(0xfffaf2, 1.85);
  key.position.set(-4.2, 6.4, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048);
  key.shadow.radius = 9;
  key.shadow.bias = -0.0012;
  const cam = key.shadow.camera;
  // Wide enough that the cast shadow never runs off the map - a too-small
  // frustum clips it into a hard-edged rectangle on the floor.
  cam.left = -5; cam.right = 5; cam.top = 6; cam.bottom = -3; cam.near = 0.5; cam.far = 22;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xf2f5ff, 0.42);
  fill.position.set(4.4, 2.2, 3.0);
  scene.add(fill);

  // Two rims: they pick out the side seams and keep the silhouette legible
  // where white stock meets a white backdrop.
  const rim = new THREE.DirectionalLight(0xffffff, 1.60);
  rim.position.set(2.6, 3.4, -4.8);
  scene.add(rim);

  const rimL = new THREE.DirectionalLight(0xffffff, 1.10);
  rimL.position.set(-3.4, 2.6, -3.6);
  scene.add(rimL);

  // --- floor ----------------------------------------------------------------

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.ShadowMaterial({ opacity: 0.16 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // tight contact shadow so the bag doesn't float
  const contact = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(128, 128, 4, 128, 128, 126);
    rg.addColorStop(0.0, 'rgba(0,0,0,0.44)');
    rg.addColorStop(0.45, 'rgba(0,0,0,0.16)');
    rg.addColorStop(1.0, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 256, 256);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(BAG.width * 1.16, BAG.depth * 2.4),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c),
        transparent: true,
        depthWrite: false,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.004;
    return m;
  })();
  scene.add(contact);

  // --- bag ------------------------------------------------------------------

  const skin = document.createElement('canvas');
  // phones: 3/4-size skin (label ~1350 px wide), enough for a sharp label at 3x without full 4096 memory
  skin.width = LITE ? TEX_W * 0.75 : TEX_W;
  skin.height = LITE ? TEX_H * 0.75 : TEX_H;

  const geometry = buildPouchGeometry(); // sets BAG.perimeter / BAG.frontArc

  const map = new THREE.CanvasTexture(skin);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), LITE ? 4 : 16);
  map.wrapS = THREE.RepeatWrapping;

// Fine paper grain: a tiling noise height map so the stock reads as matte
// laminated kraft rather than smooth plastic. Purely surface detail.
  // Surface relief, painted once in the same UV space as the skin: fine paper
  // grain only, so the stock reads as matte laminated kraft. No painted creases.
  const relief = (() => {
    const W = LITE ? 1024 : 2048, H = LITE ? 512 : 1024, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
    // creases: a light ridge beside a dark valley, blurred into a soft fold
    const crease = (x1, y1, x2, y2, w, a) => {
      g.lineCap = 'round';
      g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = `rgba(0,0,0,${a})`; g.lineWidth = w * 0.8;
      g.beginPath(); g.moveTo(x1 + w * 0.7, y1 + w * 0.3); g.lineTo(x2 + w * 0.7, y2 + w * 0.3); g.stroke();
    };
    // fine grain on top
    const img = g.getImageData(0, 0, W, H), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 26;
      d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, d[i] + n));
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), LITE ? 4 : 16);
    return tex;
  })();
  const grain = relief;

const material = new THREE.MeshPhysicalMaterial({
    map,
    color: 0xffffff,
    // A pouch is a thin-walled shell with flat seal flanges hanging off it, so
    // there is no consistent "outside" to cull against. Rendering both sides
    // also keeps the base closed regardless of cap winding.
    side: THREE.DoubleSide,
    roughness: 0.66,
    bumpMap: grain,
    bumpScale: 1.8,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.55,
    sheen: 0.45,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 0.5,
  });

  const bag = new THREE.Mesh(geometry, material);
  bag.castShadow = true;
  bag.receiveShadow = true;

  const pivot = new THREE.Group();
  pivot.add(bag);
  scene.add(pivot);

  // --- interaction ----------------------------------------------------------

  const spin = { y: -0.34, x: 0.0, vy: 0, vx: 0 };
  let dragging = false;
  let lastX = 0, lastY = 0;
  let idleSince = performance.now();
  let lastMove = 0;
  let hasDragged = false;
  let dolly = 0;
  let autoRotate = true;

  const el = renderer.domElement;
  // pan-y: a vertical swipe on touch screens scrolls the page; a horizontal drag spins the bag.
  el.style.touchAction = 'pan-y';

  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    hasDragged = true;
    lastX = e.clientX; lastY = e.clientY;
    el.setPointerCapture(e.pointerId);
    el.classList.add('grabbing');
  });

  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    // Track the pointer 1:1 while held; remember the last delta so releasing
    // mid-flick carries momentum, and holding still comes to a stop.
    spin.y += dx * 0.0075;
    spin.x += dy * 0.0035;
    spin.vy = dx * 0.0075;
    spin.vx = dy * 0.0035;
    lastMove = performance.now();
    idleSince = lastMove;
  });

  const release = (e) => {
    if (!dragging) return;
    dragging = false;
    // Released after pausing? Let it settle rather than flinging.
    if (performance.now() - lastMove > 90) { spin.vy = 0; spin.vx = 0; }
    idleSince = performance.now();
    el.classList.remove('grabbing');
    if (e.pointerId !== undefined && el.hasPointerCapture?.(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);

  // No wheel handler: scrolling over the bag scrolls the page like anywhere else.

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    // Pull back far enough that the bag clears the frame on whichever axis is
    // tighter - the stage column is narrow on laptops and wide on big screens.
    const vFov = (camera.fov * Math.PI) / 180;
    const needH = BAG.height * 1.34;
    const needW = BAG.width * 1.75; // the bag sweeps wider as it spins
    baseDist = Math.max(
      needH / 2 / Math.tan(vFov / 2),
      needW / 2 / (Math.tan(vFov / 2) * camera.aspect)
    );
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // Plain position check rather than an IntersectionObserver: inside embedded
  // viewers the observer can report the stage as off screen and the bag never draws.
  const onScreenNow = () => { const r = container.getBoundingClientRect(); return r.bottom > 0 && r.top < (innerHeight || 1e6); };
  let frames = 0;

  const clock = new THREE.Clock();

  function tick() {
    const dt = Math.min(0.05, clock.getDelta());

    if (!dragging) {
      spin.y += spin.vy;
      spin.x += spin.vx;
      spin.vy *= 0.92;
      spin.vx *= 0.90;
      // resume the turntable once the user has been still for a beat
      if (autoRotate && performance.now() - idleSince > 2200) spin.y += dt * 0.16;
    }
    spin.x = Math.max(-0.10, Math.min(0.42, spin.x));

    pivot.rotation.y = spin.y;
    // the ground shadow is the bag's footprint, so it turns with it
    contact.rotation.z = spin.y;

    // Vertical drag orbits the camera rather than tipping the bag. Rotating the
    // bag about its base pushed one side below the floor, where it intersected
    // the contact-shadow plane and the shadow appeared to lie across the bag.
    // A bag standing on a surface should also just never tilt.
    const r = baseDist * (1 + dolly * 0.22);
    const elev = BASE_ELEV + spin.x;
    camera.position.set(0, target.y + r * Math.sin(elev), r * Math.cos(elev));
    camera.lookAt(target);

    if (frames++ < 90 || onScreenNow()) renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  tick();

  return {
    /** Repaint the bag skin from the flat label canvas. */
    update(label) {
      drawSkin(skin, label);
      map.needsUpdate = true;
    },
    resetView() {
      spin.y = -0.34; spin.x = 0; spin.vy = 0; spin.vx = 0; dolly = 0;
      idleSince = performance.now();
    },
    /** Spin to a named face. */
    faceTo(turns) {
      spin.vy = 0;
      spin.y = turns;
      idleSince = performance.now();
    },
    hasInteracted: () => hasDragged,
    /** Pose the bag explicitly - used to inspect it from a known angle. */
    setView(y, x) {
      spin.y = y;
      if (x !== undefined) spin.x = x;
      spin.vy = 0; spin.vx = 0;
      idleSince = performance.now();
    },
    setAutoRotate(on) { autoRotate = on; },
    /** What the AR export needs: the bag shape and its printed skin. */
    arAssets: () => ({ geometry, skin, BAG }),
    /**
     * Render the bag alone at w x h (transparent background) for a mockup image.
     * Restores the live view afterwards; the next frame repositions the camera.
     */
    snapshot(w, h, angle = -0.34, fill = 0.8) {
      const prevRatio = renderer.getPixelRatio();
      const prevSize = renderer.getSize(new THREE.Vector2());
      const prevAspect = camera.aspect;
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      pivot.rotation.y = angle; contact.rotation.z = angle;
      const vFov = (camera.fov * Math.PI) / 180;
      const d = Math.max(BAG.height / fill / 2 / Math.tan(vFov / 2), (BAG.width * 1.3) / fill / 2 / (Math.tan(vFov / 2) * camera.aspect));
      const elev = BASE_ELEV + 0.05;
      camera.position.set(0, target.y + d * Math.sin(elev), d * Math.cos(elev));
      camera.lookAt(target);
      renderer.render(scene, camera);
      const out = document.createElement('canvas');
      out.width = w; out.height = h;
      out.getContext('2d').drawImage(renderer.domElement, 0, 0);
      renderer.setPixelRatio(prevRatio);
      renderer.setSize(prevSize.x, prevSize.y, false);
      camera.aspect = prevAspect;
      camera.updateProjectionMatrix();
      return out;
    },
    renderer,
  };
}
