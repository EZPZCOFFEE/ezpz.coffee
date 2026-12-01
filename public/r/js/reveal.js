/*
 * Scroll reveal: card grids, timelines, diagrams and number tiles get .is-in
 * once they are on screen, which starts their CSS entrance (cards rise in, the
 * timeline line draws across). Number tiles count up to their value.
 * Without JS, or with reduced motion, everything simply shows.
 */
(function () {
  const els = document.querySelectorAll('.cr-crits, [data-reveal], .cr-proof, main .facts');
  if (!els.length) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!('IntersectionObserver' in window) || reduce) { els.forEach((el) => el.classList.add('is-in')); return; }
  document.documentElement.classList.add('js-reveal');

  // count the first number in each tile up from zero, keeping its prefix/suffix
  function countUp(root) {
    root.querySelectorAll('.cr-proof dd, .fact b').forEach((el) => {
      const node = [...el.childNodes].find((n) => n.nodeType === 3 && /\d/.test(n.textContent));
      if (!node || /[–-]\s*\d/.test(node.textContent)) return; // leave ranges like 7–10 as they are
      const m = node.textContent.match(/^(\D*)([\d,]+)(.*)$/s);
      if (!m) return;
      const target = parseInt(m[2].replace(/,/g, ''), 10);
      if (!(target > 1)) return;
      const comma = m[2].includes(',');
      const t0 = performance.now(), dur = 1100;
      const fmt = (v) => (comma ? v.toLocaleString('en-CA') : String(v));
      (function step(now) {
        const k = Math.min(1, (now - t0) / dur);
        const v = Math.round(target * (1 - Math.pow(1 - k, 3)));
        node.textContent = m[1] + fmt(v) + m[3];
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    });
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      if (e.target.matches('.cr-proof, .facts')) countUp(e.target);
      io.unobserve(e.target);
    });
  }, { threshold: 0.25 });
  els.forEach((el) => io.observe(el));
})();
