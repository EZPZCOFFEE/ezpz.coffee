/*
 * Long-form guides: a reading-progress bar along the top, the chapter you're
 * reading highlighted (its number turns orange), and charts that animate in
 * when they scroll into view.
 */
(function () {
  const guide = document.querySelector('.pg');
  if (!guide) return;

  // reading progress across the chapters
  const bar = document.createElement('div');
  bar.className = 'pg-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  function progress() {
    const r = guide.getBoundingClientRect();
    const total = r.height - innerHeight * 0.5;
    const p = Math.min(1, Math.max(0, (-r.top + innerHeight * 0.25) / total));
    bar.style.transform = `scaleX(${p})`;
    bar.classList.toggle('is-on', r.top < innerHeight * 0.6 && r.bottom > 0);
  }
  addEventListener('scroll', progress, { passive: true });
  addEventListener('resize', progress);
  progress();

  // active chapter
  const chapters = [...guide.querySelectorAll('.pg-ch')];
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) chapters.forEach((c) => c.classList.toggle('is-active', c === e.target)); });
  }, { rootMargin: '-45% 0px -50% 0px' });
  chapters.forEach((c) => io.observe(c));

  // charts and anything marked data-reveal animate once when seen
  const rv = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); rv.unobserve(e.target); } });
  }, { threshold: 0.4 });
  document.querySelectorAll('[data-reveal]').forEach((el) => rv.observe(el));
})();
