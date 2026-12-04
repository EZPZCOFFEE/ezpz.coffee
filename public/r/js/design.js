// Design your bag: form state, flat label painter and the 3D pouch preview.
import { createStage } from './pouch/scene.js?v=28';
import { LABEL_W, LABEL_H, logoReady } from './pouch/skin.js?v=28';
const $ = (s) => document.querySelector(s);
const COLORS = ['#FFFFFF','#000000','#E9E9E9','#F6EBE4','#CDCCA9','#EFD2CE','#FFFFE8','#E6EDF1','#FF6000','#BED560','#E65E9A','#F1D64A','#9FCFF8','#7D1800','#197755','#AF2051','#F1814A','#194491'];
// [id, label, Google family]: same 38 fonts and order as the live builder
const FONTS = [['dm-sans','DM Sans'],['inter','Inter'],['poppins','Poppins'],['manrope','Manrope'],['alegreya-sans','Alegreya Sans'],['archivo-narrow','Archivo Narrow'],['chivo','Chivo'],['fira-sans','Fira Sans'],['ibm-plex-sans','IBM Plex Sans'],['karla','Karla'],['libre-franklin','Libre Franklin'],['montserrat','Montserrat'],['open-sans','Open Sans'],['proza-libre','Proza Libre'],['pt-sans','PT Sans'],['raleway','Raleway'],['roboto','Roboto'],['rubik','Rubik'],['source-sans','Source Sans','Source Sans 3'],['work-sans','Work Sans'],['playfair-display','Playfair Display'],['lora','Lora'],['libre-baskerville','Libre Baskerville'],['alegreya','Alegreya'],['cardo','Cardo'],['cormorant','Cormorant'],['eczar','Eczar'],['neuton','Neuton'],['pt-serif','PT Serif'],['source-serif','Source Serif','Source Serif 4'],['spectral','Spectral'],['fraunces','Fraunces'],['space-grotesk','Space Grotesk'],['bio-rhyme','BioRhyme'],['inknut-antiqua','Inknut Antiqua'],['syne','Syne'],['inconsolata','Inconsolata'],['space-mono','Space Mono']];
const GROUPS = [[0, 'Sans serif'], [20, 'Serif'], [32, 'Display & mono']];
const WEIGHTS = [[100,'Thin'],[200,'Extra Light'],[300,'Light'],[400,'Regular'],[500,'Medium'],[600,'Semi Bold'],[700,'Bold'],[800,'Extra Bold'],[900,'Black']];
const TEMPLATES = [
  { id: 'brutalist', name: 'Brutalist', font: 'source-serif', weight: 500, ink: '#FFFFFF', surface: '#000000' },
  { id: 'minimal', name: 'Minimal', font: 'pt-sans', weight: 700, ink: '#000000', surface: '#1565C0' },
  { id: 'modern', name: 'Modern', font: 'space-mono', weight: 700, ink: '#FFFFFF', surface: '#FF5500' },
  { id: 'classic', name: 'Classic', font: 'space-mono', weight: 700, ink: '#000000', surface: '#FFFFFF' },
  { id: 'playful', name: 'Playful', font: 'inknut-antiqua', weight: 700, ink: '#FF6EB4', surface: '#CECCA5' },
];
const TIERS = [[1, 32.5], [5, 30], [12, 27.5], [25, 25], [50, 22.5], [100, 20], [200, 17.5], [500, 15]];
const R = { light: 'Light Roast', medium: 'Medium Roast', dark: 'Dark Roast' };
const G = { fine: 'Fine grind', coarse: 'Coarse grind', bean: 'Whole bean' };
const S = { name: '', font: 'source-serif', weight: 500, size: 'm', roast: 'medium', grind: 'bean', tpl: 'brutalist', ink: '#FFFFFF', surface: '#000000', qty: 1, art: null, zoom: 1, ox: 0, oy: 0 };
const fam = (id) => { const f = FONTS.find((x) => x[0] === id); return f[2] || f[1]; };
const money = (n) => '$' + n.toFixed(2);
const form = $('[data-design]');

// ---------- controls ----------
$('[data-font]').innerHTML = FONTS.map((f) => `<option value="${f[0]}">${f[1]}</option>`).join('');
$('[data-weight]').innerHTML = WEIGHTS.map((w) => `<option value="${w[0]}">${w[1]}</option>`).join('');
document.querySelectorAll('[data-swatches]').forEach((g) => {
  g.innerHTML = COLORS.map((c) => `<button type="button" class="d-swatch" style="background:${c}" data-c="${c}" aria-label="Select color ${c}" aria-pressed="false"></button>`).join('');
  g.addEventListener('click', (e) => { const b = e.target.closest('.d-swatch'); if (!b) return; S[g.dataset.swatches] = b.dataset.c; sync(); });
});
$('[data-templates]').innerHTML = TEMPLATES.map((t, i) => `<label class="d-tpl"><input type="radio" name="template" value="${t.id}"${i ? '' : ' checked'}><span class="d-tpl__swatch" style="background:${t.surface};color:${t.ink}"></span><span class="d-tpl__num">0${i + 1}</span><b>${t.name}</b></label>`).join('');

form.addEventListener('change', (e) => {
  const t = e.target;
  if (t.name === 'labelFontWeight') S.weight = +t.value;
  if (t.name === 'labelFontSize') S.size = t.value;
  if (t.name === 'roastProfile') S.roast = t.value;
  if (t.name === 'grindSetting') S.grind = t.value;
  if (t.name === 'template') { const p = TEMPLATES.find((x) => x.id === t.value); Object.assign(S, { tpl: p.id, font: p.font, weight: p.weight, ink: p.ink, surface: p.surface }); }
  sync();
});
$('[data-name]').addEventListener('input', (e) => { S.name = e.target.value; draw(); });

// ---------- font picker: every name shown in its own typeface (previews load when the picker is first used) ----------
let pickerFontsLoaded = false;
function loadPickerFonts() {
  if (pickerFontsLoaded) return; pickerFontsLoaded = true;
  const chars = [...new Set(FONTS.map((f) => f[1]).join(''))].join('');
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?' + FONTS.map((f) => 'family=' + (f[2] || f[1]).replace(/ /g, '+')).join('&') + '&text=' + encodeURIComponent(chars) + '&display=swap';
  document.head.appendChild(l);
}
const fpBtn = $('[data-fp-btn]'), fpList = $('[data-fp-list]'), fpCur = $('[data-fp-cur]');
fpList.innerHTML = FONTS.map((f, i) => {
  const g = GROUPS.find((x) => x[0] === i);
  return (g ? `<li class="fp__group" role="presentation">${g[1]}</li>` : '') +
    `<li role="option" id="fp-${f[0]}" data-v="${f[0]}" aria-selected="false" style="font-family:'${f[2] || f[1]}', serif">${f[1]}</li>`;
}).join('');
const opts = [...fpList.querySelectorAll('[role=option]')];
let active = -1;
const openFp = (open) => {
  fpList.hidden = !open; fpBtn.setAttribute('aria-expanded', open);
  if (open) { active = opts.findIndex((o) => o.dataset.v === S.font); focusOpt(active); fpList.focus(); }
};
const focusOpt = (i) => {
  active = Math.max(0, Math.min(opts.length - 1, i));
  opts.forEach((o, j) => o.classList.toggle('is-active', j === active));
  fpList.setAttribute('aria-activedescendant', opts[active].id);
  opts[active].scrollIntoView({ block: 'nearest' });
};
const pickFont = (v) => { S.font = v; openFp(false); fpBtn.focus(); sync(); };
fpBtn.addEventListener('click', () => openFp(fpList.hidden));
['pointerenter', 'focus', 'touchstart'].forEach((ev) => fpBtn.addEventListener(ev, loadPickerFonts, { once: true, passive: true }));
fpList.addEventListener('click', (e) => { const o = e.target.closest('[role=option]'); if (o) pickFont(o.dataset.v); });
fpList.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); focusOpt(active + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); focusOpt(active - 1); }
  else if (e.key === 'Home') { e.preventDefault(); focusOpt(0); }
  else if (e.key === 'End') { e.preventDefault(); focusOpt(opts.length - 1); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickFont(opts[active].dataset.v); }
  else if (e.key === 'Escape' || e.key === 'Tab') { openFp(false); fpBtn.focus(); }
  else if (e.key.length === 1) { const i = opts.findIndex((o, j) => j > active && o.textContent.toLowerCase().startsWith(e.key.toLowerCase())); const k = i >= 0 ? i : opts.findIndex((o) => o.textContent.toLowerCase().startsWith(e.key.toLowerCase())); if (k >= 0) focusOpt(k); }
});
fpBtn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openFp(true); } });
document.addEventListener('click', (e) => { if (!e.target.closest('[data-fp]')) openFp(false); });

// ---------- artwork + cropper (on the flat label) ----------
const cv = $('[data-canvas]'), cx = cv.getContext('2d');
$('[data-art]').addEventListener('change', (e) => {
  const f = e.target.files[0]; if (!f) return;
  const img = new Image(); img.onload = () => { Object.assign(S, { art: img, zoom: 1, ox: 0, oy: 0 }); $('[data-zoom]').value = 1; sync(); };
  img.src = URL.createObjectURL(f);
});
$('[data-zoom]').addEventListener('input', (e) => { S.zoom = +e.target.value; draw(); });
$('[data-art-remove]').addEventListener('click', () => { S.art = null; $('[data-art]').value = ''; sync(); });
let drag = null;
cv.addEventListener('pointerdown', (e) => { if (!S.art) return; drag = { x: e.clientX, y: e.clientY, ox: S.ox, oy: S.oy }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => { if (!drag) return; const k = 912 / cv.getBoundingClientRect().width; S.ox = drag.ox + (e.clientX - drag.x) * k; S.oy = drag.oy + (e.clientY - drag.y) * k; draw(); });
cv.addEventListener('pointerup', () => { drag = null; });

// ---------- quantity + pricing ----------
const unit = (q) => { let u = TIERS[0][1]; TIERS.forEach((t) => { if (q >= t[0]) u = t[1]; }); return u; };
document.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { S.qty = Math.max(1, S.qty + +b.dataset.q); price(); }; });
$('[data-qty]').addEventListener('input', (e) => { S.qty = Math.max(1, parseInt(e.target.value.replace(/\D/g, ''), 10) || 1); price(true); });
function price(typing) {
  const u = unit(S.qty);
  if (!typing) $('[data-qty]').value = S.qty;
  $('[data-unit]').textContent = money(u);
  $('[data-tiers]').innerHTML = TIERS.slice(1).map((t) => `<li${u === t[1] ? ' class="is-on"' : ''}>Buy ${t[0]}+: <b>${money(t[1])}/bag</b></li>`).join('');
  $('[data-qtytxt]').textContent = S.qty + (S.qty === 1 ? ' bag' : ' bags');
  $('[data-subtotal]').textContent = money(u * S.qty);
}
// ---------- add to cart: Shopify variant + uploaded label image (same data as the previous tool) ----------
const ROAST_OPT = { light: 'Light', medium: 'Medium', dark: 'Dark' };
const GRIND_OPT = { bean: 'Bean', coarse: 'Coarse', fine: 'Fine' };
let variantsP = null;
function loadVariants() {
  if (variantsP) return variantsP;
  const C = window.EZPZ_CFG || {};
  variantsP = fetch(`https://${C.storefrontId}.myshopify.com/api/${C.apiVersion}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': C.storefrontToken },
    body: JSON.stringify({ query: '{ product(handle: "custom-coffee") { variants(first: 50) { nodes { id availableForSale selectedOptions { name value } } } } }' }),
  }).then((r) => r.json()).then((j) => j.data.product.variants.nodes).catch((e) => { variantsP = null; throw e; });
  return variantsP;
}
loadVariants().catch(() => {});
function uploadLabel() {
  return new Promise((resolve) => {
    paint(); // make sure the label reflects the latest changes before export
    cv.toBlob(async (blob) => {
      if (!blob) return resolve(null);
      try {
        const fd = new FormData();
        fd.append('file', blob, 'label.png');
        fd.append('pathname', `labels/${(crypto.randomUUID && crypto.randomUUID()) || Date.now()}.png`);
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const json = await res.json();
        resolve(res.ok ? json.url : null);
      } catch (e) { console.error('[label upload failed]', e); resolve(null); }
    }, 'image/png');
  });
}
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = form.querySelector('[type="submit"]') || form.querySelector('button.btn--orange');
  const label = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.textContent = (window.EZPZ && EZPZ.lang === 'fr') ? 'Ajout…' : 'Adding…'; }
  try {
    const variants = await loadVariants();
    const v = variants.find((x) => x.selectedOptions.every((o) => (o.name === 'Roast' ? o.value === ROAST_OPT[S.roast] : o.name === 'Grind' ? o.value === GRIND_OPT[S.grind] : true)));
    if (!v) throw new Error('variant not found');
    const labelUrl = await uploadLabel();
    const attributes = [];
    if (labelUrl) attributes.push({ key: '_labelImage', value: labelUrl });
    if (S.name && S.name.trim()) attributes.push({ key: 'Name', value: S.name.trim() });
    attributes.push({ key: 'Template', value: TEMPLATES.find((t) => t.id === S.tpl).name });
    await window.EZPZ.cart.add([{ merchandiseId: v.id, quantity: S.qty, attributes }]);
  } catch (err) {
    console.error('[add to cart]', err);
    if (typeof toast === 'function') toast((window.EZPZ && EZPZ.lang === 'fr') ? 'Impossible d’ajouter au panier. Réessayez.' : 'Couldn’t add to cart. Please try again.');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = label; }
  }
});

// ---------- fonts for the label (Google Fonts, loaded on demand) ----------
const loaded = {};
function loadFont(id, w, cb) {
  const key = id + w; if (loaded[key]) { cb(); return; }
  const name = fam(id), l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}:wght@${w}&display=swap`;
  const done = () => { loaded[key] = 1; document.fonts.load(`${w} 80px "${name}"`).then(cb, cb); };
  l.onload = done;
  l.onerror = () => { const f = document.createElement('link'); f.rel = 'stylesheet'; f.href = `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}&display=swap`; f.onload = f.onerror = done; document.head.appendChild(f); };
  document.head.appendChild(l);
}

// ---------- flat label (912 x 806 units, drawn at 2x) ----------
const W = LABEL_W, H = LABEL_H;
const font = (px) => `${S.weight} ${px}px "${fam(S.font)}", Georgia, serif`;
function fit(t, px, maxW) { cx.font = font(px); while (cx.measureText(t).width > maxW && px > 10) { px -= 2; cx.font = font(px); } return px; }
function text(t, x, y, px, maxW, align, color) { fit(t, px, maxW); cx.textAlign = align || 'left'; cx.textBaseline = 'alphabetic'; cx.fillStyle = color; cx.fillText(t, x, y); }
function art(r) {
  if (!S.art) return false;
  const a = S.art, sc = Math.max(r.w / a.width, r.h / a.height) * S.zoom, w = a.width * sc, h = a.height * sc;
  const maxX = (w - r.w) / 2, maxY = (h - r.h) / 2;
  S.ox = Math.max(-maxX, Math.min(maxX, S.ox)); S.oy = Math.max(-maxY, Math.min(maxY, S.oy));
  cx.save(); cx.beginPath(); cx.rect(r.x, r.y, r.w, r.h); cx.clip();
  cx.drawImage(a, r.x + (r.w - w) / 2 + S.ox, r.y + (r.h - h) / 2 + S.oy, w, h); cx.restore(); return true;
}
function paint() {
  const k = { s: .8, m: 1, l: 1.25 }[S.size], RR = R[S.roast];
  const name = S.name.trim() || 'Coffee Name', I = S.ink, B = S.surface, x = 0, y = 0, w = W, h = H;
  cx.setTransform(2, 0, 0, 2, 0, 0);
  cx.fillStyle = B; cx.fillRect(0, 0, W, H);
  if (S.tpl === 'brutalist') {
    const box = { x: x + 136, y: y + 92, w: w - 272, h: h - 170 };
    if (!art(box)) { cx.fillStyle = '#696969'; cx.fillRect(box.x, box.y, box.w, box.h); }
    text(name, x + w / 2, y + 120, Math.round(110 * k), w - 60, 'center', I);
    text(RR, x + w / 2 - 120, y + h - 28, Math.round(40 * k), 360, 'center', I);
    text('225g', x + w / 2 + 210, y + h - 28, Math.round(40 * k), 200, 'center', I);
  } else if (S.tpl === 'minimal') {
    art({ x, y, w, h });
    text(name.toLowerCase(), x + 12, y + 210, Math.round(34 * k), w * .6, 'left', I);
    text(RR.toLowerCase(), x + w - 12, y + h - 150, Math.round(34 * k), w * .6, 'right', I);
    text('225g', x + w - 12, y + h - 80, Math.round(34 * k), 300, 'right', I);
  } else if (S.tpl === 'modern') {
    const bh = Math.round(64 * k);
    art({ x, y, w, h: h - bh });
    cx.fillStyle = I; cx.fillRect(x, y + h - bh, w, bh);
    const ty = y + h - bh / 2 + 11 * k;
    text(name.toUpperCase(), x + 22, ty, Math.round(30 * k), w * .5, 'left', B);
    text(RR.toUpperCase(), x + w * .78, ty, Math.round(30 * k), w * .3, 'right', B);
    text('225G', x + w - 22, ty, Math.round(30 * k), 140, 'right', B);
  } else if (S.tpl === 'classic') {
    const ch = Math.round(90 * k);
    art({ x, y: y + ch, w, h: h - ch });
    cx.fillStyle = I; cx.fillRect(x, y, w, ch);
    text(name, x + 24, y + ch / 2 + 16 * k, Math.round(46 * k), w * .58, 'left', B);
    text(RR, x + w * .82, y + ch / 2 + 9 * k, Math.round(24 * k), w * .25, 'right', B);
    text('225g', x + w - 24, y + ch / 2 + 9 * k, Math.round(24 * k), 120, 'right', B);
  } else {
    const ph = Math.round(210 * k);
    art({ x, y: y + ph, w, h: h - ph });
    cx.fillStyle = I; cx.fillRect(x, y, w, ph);
    text(name, x + 24, y + 95 * k, Math.round(70 * k), w - 48, 'left', B);
    text(RR, x + 30, y + 172 * k, Math.round(30 * k), w * .6, 'left', B);
    text('225g', x + w - 30, y + 172 * k, Math.round(30 * k), 160, 'right', B);
  }
}

// ---------- 3D pouch ----------
// fit the stage under the real header (announcement bar + utility row + nav)
{ const h = document.querySelector(".site-header"); if (h) { const b = h.getBoundingClientRect().bottom + scrollY; document.documentElement.style.setProperty("--d3-top", b + "px"); document.documentElement.style.setProperty("--sticky-top", h.offsetHeight + "px"); } }
let stage = null;
try {
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('no webgl');
  stage = createStage($('[data-viewport]'));
  document.querySelectorAll('[data-face]').forEach((b) => b.addEventListener('click', () => {
    const f = b.dataset.face;
    if (f === 'front') stage.faceTo(0); else if (f === 'back') stage.faceTo(Math.PI); else stage.resetView();
  }));
  $('[data-viewport]').addEventListener('pointerdown', () => $('[data-hint]').classList.add('is-gone'), { once: true });
  // pause / play the turntable
  const spinBtn = $('[data-spin]');
  let spinning = true;
  spinBtn.addEventListener('click', () => {
    spinning = !spinning;
    stage.setAutoRotate(spinning);
    spinBtn.setAttribute('aria-pressed', String(!spinning));
    spinBtn.innerHTML = spinning ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg><span>Pause</span>` : `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l12-7z"/></svg><span>Play</span>`;
  });
  logoReady.then(() => draw());
  const gl = $('[data-viewport]').querySelector('canvas');
  if (gl) gl.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stage = null; showFlat(); draw(); });
} catch (err) {
  stage = null;
  showFlat();
}
function showFlat() {
  $('[data-fallback]').hidden = false;
  document.querySelectorAll('.d3-bl, .d3-br').forEach((e) => { e.hidden = true; });
  const gl = $('[data-viewport]').querySelector('canvas'); if (gl) gl.style.display = 'none';
}
let pending = 0;
// coalesce redraws: many changes (font loads, typing, swatches) in one frame paint the label once
function draw() {
  cancelAnimationFrame(pending);
  pending = requestAnimationFrame(() => {
    paint();
    if (stage) stage.update(cv);
    else { const f = $('[data-fallback-canvas]'); f.getContext('2d').drawImage(cv, 0, 0); }
  });
}
function sync() {
  form.labelFont.value = S.font; form.labelFontWeight.value = S.weight;
  const f = FONTS.find((x) => x[0] === S.font);
  fpCur.textContent = f[1]; fpCur.style.fontFamily = `'${f[2] || f[1]}', serif`;
  opts.forEach((o) => o.setAttribute('aria-selected', o.dataset.v === S.font));
  document.querySelectorAll('[data-swatches]').forEach((g) => { const v = S[g.dataset.swatches].toUpperCase(); g.querySelectorAll('.d-swatch').forEach((b) => b.setAttribute('aria-pressed', b.dataset.c === v)); });
  $('[data-surface-name]').textContent = TEMPLATES.find((t) => t.id === S.tpl).name;
  $('[data-spec]').textContent = `${R[S.roast].replace('Roast', 'roast')} · ${G[S.grind]}`;
  $('[data-crop-hint]').hidden = !!S.art; $('[data-crop-tools]').hidden = !S.art; cv.style.cursor = S.art ? 'grab' : '';
  draw(); loadFont(S.font, S.weight, draw);
}
document.fonts.addEventListener('loadingdone', draw);
sync(); price();
