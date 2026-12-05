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
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.66, metalness: 0, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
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
