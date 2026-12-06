/*
 * "See it in your space": export the current bag as a life-size AR model.
 * iPhone/iPad opens USDZ in AR Quick Look; Android opens GLB in Google Scene Viewer.
 * Exporters are three.js r160 add-ons, loaded only when someone asks for AR.
 */
import * as THREE from './vendor/three.module.min.js';

const REAL_WIDTH_M = 0.1778; // the 225 g pouch is 7 in wide

export async function exportBag(kind, { geometry, skin, BAG }) {
  // a 2048 px copy of the printed skin keeps the file small enough to open fast on a phone
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 1024;
  c.getContext('2d').drawImage(skin, 0, 0, c.width, c.height);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  // AR viewers draw only the front of each triangle (USDZ has no double-sided option),
  // and the pouch's triangles face inward, so iPhone showed the inside, mirrored.
  // Export every triangle twice, once facing each way, with lighting to match.
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.66, metalness: 0, side: THREE.FrontSide });
  const mesh = new THREE.Mesh(twoSided(geometry), material);
  mesh.scale.setScalar(REAL_WIDTH_M / BAG.width);
  const scene = new THREE.Scene();
  scene.add(mesh);
  scene.updateMatrixWorld(true);
  if (kind === 'usdz') {
    const { USDZExporter } = await import('./vendor/exporters/USDZExporter.js');
    const data = await new USDZExporter().parse(scene);
    return new Blob([data], { type: 'model/vnd.usdz+zip' });
  }
  const { GLTFExporter } = await import('./vendor/exporters/GLTFExporter.js');
  const data = await new GLTFExporter().parseAsync(scene, { binary: true });
  return new Blob([data], { type: 'model/gltf-binary' });
}

function twoSided(src) {
  const g = src.index ? src.toNonIndexed() : src.clone();
  const pos = g.attributes.position.array, nrm = g.attributes.normal.array, uv = g.attributes.uv.array;
  const n = pos.length / 3;
  const P = new Float32Array(pos.length * 2), N = new Float32Array(nrm.length * 2), U = new Float32Array(uv.length * 2);
  P.set(pos); N.set(nrm); U.set(uv);
  for (let t = 0; t < n; t += 3) {
    // copy of the triangle with its corners reversed (0, 2, 1) and normals flipped
    [0, 2, 1].forEach((k, i) => {
      const from = t + k, to = n + t + i;
      for (let c = 0; c < 3; c++) { P[to * 3 + c] = pos[from * 3 + c]; N[to * 3 + c] = -nrm[from * 3 + c]; }
      U[to * 2] = uv[from * 2]; U[to * 2 + 1] = uv[from * 2 + 1];
    });
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return out;
}
