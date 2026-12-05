/*
 * Loader for the 3D "standard bag" section. The 3D scene (three.js + geometry) costs about
 * 2 s of phone CPU, so it only loads when a [data-bag-3d] block comes within ~1 screen of view.
 */
const hosts = [...document.querySelectorAll('[data-bag-3d]')];
const start = (host) => import('./standard-bag-scene.js?v=29').then((m) => m.init(host)).catch((e) => console.error('[standard bag]', e));
if (hosts.length) {
  if (!('IntersectionObserver' in window)) hosts.forEach(start);
  else {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { io.unobserve(e.target); start(e.target); }
    }), { rootMargin: '600px 0px' });
    hosts.forEach((h) => io.observe(h));
  }
}
