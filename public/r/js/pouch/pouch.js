import * as THREE from './vendor/three.module.min.js';

/*
 * Procedural side-seal stand-up pouch (doypack).
 *
 * Real bag: 7in wide x 9.84in tall + 3in bottom gusset (the 225g EZPZ bag).
 *
 * Construction is three surfaces, not five: a front panel and a back panel that
 * meet each other directly along two sharp side seams, closed by a bottom
 * gusset. The cross-section at any height is therefore a lens - two bulged arcs
 * that come to a point at each seam - and NOT a rounded rectangle. Depth is
 * greatest just above the base and tapers to nothing at the top seal, which is
 * what gives the bag its wedge profile from the side.
 */

export const BAG = {
  // Proportioned to the reference pouch: w:h ≈ 0.86, and a slim d:w ≈ 0.34 - // this is an unfilled bag, not a fat filled one.
  height: 2.10, // square front, like the real 225 g pouch shot head-on
  width: 2.10,
  depth: 0.72,
  fin: 0.044,          // flat side-seal flange sticking out past each seam
  notchT: 0.948,       // tear notch centre height on both side seals (0 = base, 1 = top)
  notchR: 0.0105,      // notch is a rounded slot: half its opening height (world units)
  notchD: 0.034,       // and how deep it cuts in from the seal edge (world units)
  corner: 0.026,       // small 45-degree clip on the two top corners (world units)
  radialSegments: 256, // must be divisible by 4 so seams land on a column
  heightSegments: 320,
};

// --- profile keyframes: [t, value], t = 0 at base, 1 at top seal -------------

// A clean wedge, matching the reference's side view: widest at the very base,
// falling away smoothly and monotonically to a thin sealed lip. No bulge in the
// middle and no gusset step - the taper is continuous the whole way up.
const DEPTH = [
  [0.00, 1.00], [0.08, 0.98], [0.20, 0.92], [0.34, 0.83], [0.48, 0.71],
  [0.62, 0.57], [0.74, 0.42], [0.84, 0.28], [0.92, 0.155], [0.97, 0.065],
  [1.00, 0.030],
];

// Dead constant. Seen head on, the bag is a true rectangle: square 90° corners
// at the base and at the seal. Any pull-in here - even a fraction of a percent
// over the last few rows - shows up as a chamfered nick on the top corners.
const WIDTH = [
  [0.00, 1.00], [1.00, 1.00],
];

// Panel fullness. Higher = flatter face with a crisper turn into the seam.
const FULL = [
  [0.00, 3.30], [0.30, 3.05], [0.60, 2.80], [0.85, 2.55], [1.00, 2.30],
];

// --- helpers ----------------------------------------------------------------

/**
 * Monotone cubic (PCHIP) interpolation over the profile keyframes.
 *
 * These keys are deliberately unevenly spaced - some transitions need to happen
 * over 3% of the bag's height, others over 40%. A plain Catmull-Rom assumes
 * uniform spacing when it estimates tangents and overshoots hard when that
 * assumption breaks, which warps the bag into a funnel. PCHIP is guaranteed
 * never to leave the range of its neighbouring keys.
 */
function makeProfile(keys) {
  const xs = keys.map((k) => k[0]);
  const ys = keys.map((k) => k[1]);
  const n = xs.length;

  const dx = [], delta = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(xs[i + 1] - xs[i]);
    delta.push((ys[i + 1] - ys[i]) / dx[i]);
  }

  const m = new Array(n);
  m[0] = delta[0];
  m[n - 1] = delta[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1] * delta[i] <= 0) {
      m[i] = 0; // local extremum - flatten so we can't overshoot past it
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      m[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    }
  }
  // keep the one-sided end tangents inside the safe band too
  m[0] = Math.sign(delta[0]) * Math.min(Math.abs(m[0]), 3 * Math.abs(delta[0]));
  m[n - 1] = Math.sign(delta[n - 2]) *
    Math.min(Math.abs(m[n - 1]), 3 * Math.abs(delta[n - 2]));

  return (t) => {
    if (t <= xs[0]) return ys[0];
    if (t >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && xs[i + 1] < t) i++;
    const h = dx[i];
    const s = (t - xs[i]) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * ys[i] +
           (s3 - 2 * s2 + s) * h * m[i] +
           (-2 * s3 + 3 * s2) * ys[i + 1] +
           (s3 - s2) * h * m[i + 1];
  };
}

const depthAt = makeProfile(DEPTH);
const widthAt = makeProfile(WIDTH);
const fullAt = makeProfile(FULL);

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

const TAU = Math.PI * 2;

/**
 * Soft creases in the laminate, damped to nothing at the side seams so the
 * seams stay dead straight and razor sharp.
 *
 * Every angular frequency here MUST be a whole number. `a` runs 0..2π as u goes
 * 0..1, so a fractional multiplier does not return to the same value at u = 1
 * as it had at u = 0 - that tears the surface open along the back wrap seam,
 * and no amount of normal welding will hide a positional discontinuity.
 */
function wrinkle(u, t, seamFade) {
  const a = u * TAU;
  // No height-dependent phase: a t term in the angle slants every crease into
  // a diagonal streak across the label. Keep only gentle vertical fullness.
  let d = 0.0030 * Math.sin(a * 3) * smooth(0.10, 0.55, t);
  d += 0.0012 * Math.sin(a * 6 + 1.3) * smooth(0.05, 0.40, t);
  // fine grain
  d += 0.0004 * Math.sin(a * 17);
  // Fade every crease out well before the seal. Near the top the panels are
  // almost touching, so a constant outward push pinched a dimple into the
  // front centre. The zipper is printed on the skin instead of modelled.
  return d * seamFade * (1 - smooth(0.62, 0.86, t));
}

// --- geometry ---------------------------------------------------------------

export function buildPouchGeometry() {
  const RS = BAG.radialSegments;
  const HS = BAG.heightSegments;
  const rows = HS + 1;
  const halfW = BAG.width / 2;
  const halfD = BAG.depth / 2;

  // per-row profile values
  const wp = [], dp = [], fl = [], fw = [];
  for (let j = 0; j < rows; j++) {
    const t = j / HS;
    wp.push(widthAt(t));
    dp.push(depthAt(t));
    fl.push(fullAt(t));
    // Constant too: the seal runs the full height, so the outer silhouette
    // stays a rectangle. Ramping it in at the base rounded the bottom corners.
    fw.push(BAG.fin);
  }

  // Column list. The two side seams are duplicated: the quad between a
  // duplicated pair is degenerate, so vertex normals either side of it are
  // computed from that side's panel alone and the seam creases sharply
  // instead of being smoothed over.
  const seamA = RS / 4;        // u = 0.25, bag's left seam
  const seamB = (3 * RS) / 4;  // u = 0.75, bag's right seam
  const colU = [];
  let frontCol = 0, seamColA = 0, seamColB = 0;
  for (let i = 0; i <= RS; i++) {
    const u = i / RS;
    if (i === RS / 2) frontCol = colU.length;
    if (i === seamA) seamColA = colU.length;
    if (i === seamB) seamColB = colU.length;
    colU.push(u);
    if (i === seamA || i === seamB) colU.push(u);
  }
  const cols = colU.length;

  /** Point on the ideal (un-wrinkled) surface. */
  const ideal = (ci, j) => {
    const phi = (colU[ci] - 0.25) * TAU;
    const c = Math.cos(phi);
    const sn = Math.sin(phi);
    // x sweeps seam to seam; z is the panel bulge, which reaches 0 exactly at
    // |c| = 1 - the two seams - with a finite slope, giving a real point.
    const x = -halfW * wp[j] * c;
    const z = Math.sign(sn) * halfD * dp[j] * (1 - Math.pow(Math.abs(c), fl[j]));
    return [x, (j / HS) * BAG.height, z];
  };

  // --- UV: arc-length parametrised in both axes so the label prints square ---

  // horizontal: measured around the cross-section at the label's height
  const jMid = Math.round(0.52 * HS);
  const uvx = new Float32Array(cols);
  {
    let acc = 0;
    let [px, , pz] = ideal(0, jMid);
    for (let i = 1; i < cols; i++) {
      const [x, , z] = ideal(i, jMid);
      acc += Math.hypot(x - px, z - pz);
      uvx[i] = acc;
      px = x; pz = z;
    }
    // No mirroring needed: across the front panel, increasing u walks left to
    // right in world space, matching the texture's own direction.
    for (let i = 0; i < cols; i++) uvx[i] /= acc;
    BAG.perimeter = acc;
  }

  // vertical: measured up the front centre line
  const uvy = new Float32Array(rows);
  {
    let acc = 0;
    let [, py, pz] = ideal(frontCol, 0);
    for (let j = 1; j < rows; j++) {
      const [, y, z] = ideal(frontCol, j);
      acc += Math.hypot(y - py, z - pz);
      uvy[j] = acc;
      py = y; pz = z;
    }
    for (let j = 0; j < rows; j++) uvy[j] /= acc;
    BAG.frontArc = acc;
  }

  const positions = [];
  const uvs = [];
  const indices = [];

  const push = (x, y, z, u, v) => {
    positions.push(x, y, z);
    uvs.push(u, v);
  };

  // --- body ------------------------------------------------------------------

  for (let j = 0; j < rows; j++) {
    const t = j / HS;
    for (let ci = 0; ci < cols; ci++) {
      const [x, y, z] = ideal(ci, j);
      const phi = (colU[ci] - 0.25) * TAU;
      const seamFade = Math.pow(Math.abs(Math.sin(phi)), 0.55);
      const len = Math.hypot(x, z) || 1;
      const d = wrinkle(colU[ci], t, seamFade);
      push(x + (x / len) * d, y, z + (z / len) * d, uvx[ci], uvy[j]);
    }
  }

  for (let j = 0; j < HS; j++) {
    for (let ci = 0; ci < cols - 1; ci++) {
      const a = j * cols + ci;
      const b = a + 1;
      const c = (j + 1) * cols + ci;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // --- caps ------------------------------------------------------------------
  // Each cap gets its OWN copy of the rim rather than sharing the body's first
  // or last row. Sharing means computeVertexNormals averages the panel and the
  // cap together, which bevels the base and the seal into a soft roll; with the
  // rim duplicated, each side keeps its own normal and the edge folds square.

  const capRim = (row, centreY, centreV) => {
    const rim = positions.length / 3;
    for (let ci = 0; ci < cols; ci++) {
      const k = (row * cols + ci) * 3;
      push(positions[k], positions[k + 1], positions[k + 2], uvx[ci], uvy[row]);
    }
    const centre = positions.length / 3;
    push(0, centreY, 0, 0.5, centreV);
    return { rim, centre };
  };

  // base rests on its rim, domed up a hair so it can't z-fight the floor
  const bottom = capRim(0, 0.018, 0);
  const top = capRim(HS, BAG.height, 1);

  for (let ci = 0; ci < cols - 1; ci++) {
    indices.push(bottom.centre, bottom.rim + ci, bottom.rim + ci + 1);
    indices.push(top.centre, top.rim + ci + 1, top.rim + ci);
  }

  // --- side seal flanges -----------------------------------------------------
  // Flat ribbons in the z = 0 plane running out from each seam. The material is
  // double-sided, so one winding is enough.

  // Seal width at height t. Two die-cut details from a real stand-up pouch:
  // a U-shaped tear slot just under the top seal (rounded inner end, straight
  // walls), and a small 45-degree clip on each top corner.
  const sealAt = (t) => {
    let w = BAG.fin;
    const dy = Math.abs(t - BAG.notchT) * BAG.height;
    if (dy < BAG.notchR) w -= BAG.notchD - BAG.notchR + Math.sqrt(BAG.notchR * BAG.notchR - dy * dy);
    const dTop = (1 - t) * BAG.height;
    if (dTop < BAG.corner) w = Math.min(w, BAG.fin - (BAG.corner - dTop));
    return Math.max(0.0015, w);
  };
  // Sample the flange densely around the slot and the corner so both cuts
  // come out crisp; elsewhere one sample per body row is plenty.
  const ts = new Set();
  for (let j = 0; j <= HS; j++) ts.add(j / HS);
  const nT = BAG.notchR / BAG.height, cT = BAG.corner / BAG.height;
  for (let k = -40; k <= 40; k++) ts.add(BAG.notchT + (k / 40) * nT * 1.25);
  for (let k = 0; k <= 24; k++) ts.add(1 - (k / 24) * cT * 1.2);
  const tList = [...ts].filter((t) => t >= 0 && t <= 1).sort((p, q) => p - q);
  const vAt = (t) => { const x = t * HS, j = Math.min(HS - 1, Math.floor(x)), f = x - j; return uvy[j] * (1 - f) + uvy[j + 1] * f; };

  for (const side of [-1, 1]) {
    const su = side < 0 ? uvx[seamColA] : uvx[seamColB];
    const base = positions.length / 3;
    for (const t of tList) {
      const y = t * BAG.height;
      const inner = side * halfW;
      push(inner, y, 0, su, vAt(t));
      push(inner + side * sealAt(t), y, 0, su, vAt(t));
    }
    for (let j = 0; j < tList.length - 1; j++) {
      const a = base + j * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  // --- assemble --------------------------------------------------------------

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  // The wrap seam down the back centre is duplicated so UVs can wrap; weld its
  // normals so it stays smooth. (The side seams are deliberately left split.)
  const nrm = geom.attributes.normal;
  for (let j = 0; j < rows; j++) {
    const a = j * cols;
    const b = j * cols + cols - 1;
    let nx = nrm.getX(a) + nrm.getX(b);
    let ny = nrm.getY(a) + nrm.getY(b);
    let nz = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(nx, ny, nz) || 1;
    nrm.setXYZ(a, nx / l, ny / l, nz / l);
    nrm.setXYZ(b, nx / l, ny / l, nz / l);
  }
  nrm.needsUpdate = true;

  geom.computeBoundingSphere();
  return geom;
}
