import { BAG } from './pouch.js?v=28';

/*
 * Paints the whole pouch skin. The bag stock stays white; the customer's label
 * (drawn flat by the designer, same canvas as the 2D preview) is placed on the
 * front panel. Adapted from the pouch-3d prototype's label.js: the stock,
 * seam shading, seal band and back print are kept; the label art now comes
 * from the live builder's five templates instead of the prototype's styles.
 */

export const TEX_W = 4096;
export const TEX_H = 2048;

// Off-white stock: at pure white the top of the bag dissolves into the backdrop.
const STOCK = '#F7F5F2';

// Label proportions follow the real bag: 912 x 806 art, ~88% of the front
// panel's width, sitting just above the base and clear of the zipper.
export const LABEL_W = 912, LABEL_H = 806;
const LABEL_SPAN = 0.88, LABEL_BOTTOM = 0.028;

// Back-panel logo: the speech-bubble mark, loaded once and redrawn when ready.
let logo = null;
export const logoReady = fetch('/assets/ezpz-logo-black.svg')
  .then((r) => r.text())
  .then((svg) => new Promise((res) => {
    const sized = svg.replace('<svg ', '<svg width="1518" height="1227" ');
    const img = new Image();
    img.onload = () => { logo = img; res(img); };
    img.onerror = () => res(null);
    img.src = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }));
  }))
  .catch(() => null);

function tracked(ctx, text, x, y, spacing, align = 'left') {
  const chars = [...text];
  const total = chars.reduce((a, c) => a + ctx.measureText(c).width + spacing, 0) - spacing;
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  for (const c of chars) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + spacing; }
}

export function labelRect() {
  const pxX = TEX_W / BAG.perimeter;
  const pxY = TEX_H / BAG.frontArc;
  const wW = LABEL_SPAN * BAG.perimeter / 2;      // world units
  const hW = wW * LABEL_H / LABEL_W;
  const w = wW * pxX, h = hW * pxY;
  return { x: TEX_W * 0.5 - w / 2, y: TEX_H * (1 - LABEL_BOTTOM) - h, w, h };
}

/**
 * @param {HTMLCanvasElement} canvas  the 4096x2048 skin
 * @param {HTMLCanvasElement} label   flat label art (LABEL_W:LABEL_H ratio)
 */
export function drawSkin(canvas, label) {
  const ctx = canvas.getContext('2d');
  ctx.save();
  const k = canvas.width / TEX_W; // phones use a half-size canvas; paint in full-size units
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = STOCK;
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  // soft occlusion into the two physical side seams (uv.x 0.25 / 0.75 only)
  const band = TEX_W * 0.032;
  const shade = (cx, dir) => {
    const g = ctx.createLinearGradient(cx, 0, cx + band * dir, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(cx, cx + band * dir), 0, band, TEX_H);
  };
  for (const cx of [TEX_W * 0.25, TEX_W * 0.75]) { shade(cx, -1); shade(cx, 1); }

  // top heat seal: a flat band with fine vertical knurling pressed into it
  const sealH = TEX_H * 0.050;
  ctx.fillStyle = '#EEEBE6';
  ctx.fillRect(0, 0, TEX_W, sealH);
  for (let y = 4; y < sealH - 2; y += 6) {
    ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(0, y, TEX_W, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(0, y + 2, TEX_W, 1);
  }
  // seal edge: a soft shadow line where the crimp meets the panel
  const sg = ctx.createLinearGradient(0, sealH, 0, sealH + TEX_H * 0.012);
  sg.addColorStop(0, 'rgba(0,0,0,0.10)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, sealH, TEX_W, TEX_H * 0.012);

  // press-to-close zipper: two embossed ridges, each lit from above
  const zy = TEX_H * 0.116, zh = TEX_H * 0.0045;
  for (const y of [zy, zy + zh * 2.4]) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(0, y - 2, TEX_W, 2);
    ctx.fillStyle = '#E2DFD9'; ctx.fillRect(0, y, TEX_W, zh);
    ctx.fillStyle = 'rgba(0,0,0,0.09)'; ctx.fillRect(0, y + zh, TEX_W, 3);
  }

  // bottom gusset seal: a faint crimp band along the base
  const by = TEX_H * 0.988;
  ctx.fillStyle = 'rgba(0,0,0,0.035)';
  ctx.fillRect(0, by, TEX_W, TEX_H - by);
  for (let x = 0; x < TEX_W; x += 9) { ctx.fillStyle = 'rgba(0,0,0,0.03)'; ctx.fillRect(x, by, 2, TEX_H - by); }

// Back panel: logo + website, centred low on the panel. The back is centred
// on the texture wrap (uv.x = 0), so draw at both edges and let the halves
// meet. Scaled so 1 unit = 1 world unit * pxX on both axes (no stretch).
const pxX = TEX_W / BAG.perimeter;
const pxY = TEX_H / BAG.frontArc;
const u = pxX;
const panelW = BAG.perimeter / 2;
for (const cx of [0, TEX_W]) {
  ctx.save();
  ctx.translate(cx, 0);
  ctx.scale(1, pxY / pxX);
  if (logo) {
    const lw = panelW * 0.22 * u, lh = lw * logo.height / logo.width;
    ctx.drawImage(logo, -lw / 2, BAG.frontArc * 0.70 * u - lh / 2, lw, lh);
  }
  ctx.fillStyle = "#111";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 ${Math.round(panelW * 0.045 * u)}px Inter, "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText("ezpz.coffee", 0, BAG.frontArc * 0.865 * u);
  ctx.restore();
}

  if (label) {
    const r = labelRect();
    ctx.drawImage(label, r.x, r.y, r.w, r.h);
  }

  // Baked light falloff over everything, label included: the filled lower
  // half bulges toward the key and the base curls away from it, so the bag
  // reads brightest just under the zipper and darkens softly into the base.
  const fall = ctx.createLinearGradient(0, 0, 0, TEX_H);
  fall.addColorStop(0.00, 'rgba(0,0,0,0.00)');
  fall.addColorStop(0.18, 'rgba(255,255,255,0.05)');
  fall.addColorStop(0.62, 'rgba(0,0,0,0.00)');
  fall.addColorStop(0.90, 'rgba(0,0,0,0.06)');
  fall.addColorStop(1.00, 'rgba(0,0,0,0.13)');
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, TEX_W, TEX_H);
  ctx.restore();
}
