/*
 * "From idea to shelf" as a split-flap order tracker. Every .flap element
 * becomes a row of flap cells; changing its text makes each cell riffle
 * through characters before it lands. When the board scrolls into view the
 * values flip in, then each step boards and departs in turn, on a loop.
 * Clicking a row opens its description. The clock shows Montréal time.
 */
(function () {
  const board = document.querySelector('[data-board]');
  if (!board) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+–·:';

  // --- flap component ----------------------------------------------------------
  const flaps = [...board.querySelectorAll('.flap')].map((el) => {
    const len = +el.dataset.len || el.textContent.length;
    const text = el.textContent;
    el.textContent = '';
    el.setAttribute('role', 'text');
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', text);
    const cells = [];
    for (let i = 0; i < len; i++) {
      const c = document.createElement('i');
      c.textContent = ' ';
      c.setAttribute('aria-hidden', 'true');
      el.appendChild(c);
      cells.push(c);
    }
    return { el, cells, len, text, cur: ' '.repeat(len), timers: [] };
  });

  function pad(f, t) { return (t + ' '.repeat(f.len)).slice(0, f.len); }

  function setFlap(f, text, opts = {}) {
    const target = pad(f, text.toUpperCase());
    if (!opts.label) f.el.setAttribute('aria-label', text);
    f.timers.forEach(clearTimeout); f.timers = [];
    [...target].forEach((ch, i) => {
      const cell = f.cells[i];
      if (reduce) { cell.textContent = ch; return; }
      // compare with what the cell actually shows: an interrupted riffle can leave
      // it on a random or blank character even though f.cur already holds the target
      if (cell.textContent === ch && !opts.force) return;
      const spins = 3 + Math.floor(Math.random() * 6);
      const delay = (opts.stagger ?? 28) * i;
      for (let k = 0; k <= spins; k++) {
        f.timers.push(setTimeout(() => {
          cell.textContent = k === spins ? ch : CHARS[Math.floor(Math.random() * CHARS.length)];
          cell.classList.remove('is-flip'); void cell.offsetWidth; cell.classList.add('is-flip');
        }, delay + k * 55));
      }
    });
    f.cur = target;
  }

  // --- status loop -------------------------------------------------------------
  const statusFlaps = flaps.filter((f) => f.el.hasAttribute('data-status'));
  const clockFlap = flaps.find((f) => f.el.hasAttribute('data-clock'));
  const rows = [...board.querySelectorAll('.board__row')];
  const STATE = { sched: 'UP NEXT', board: 'UNDERWAY', done: 'COMPLETE' };

  // show every value straight away: figures as written, every step UP NEXT.
  // The opening riffle and the step loop start from this state once in view.
  flaps.forEach((f) => {
    const t = pad(f, (f.el.hasAttribute('data-status') ? STATE.sched : f.text).toUpperCase());
    [...t].forEach((ch, i) => { f.cells[i].textContent = ch; });
    f.cur = t;
    if (f.el.hasAttribute('data-status')) { f.el.classList.add('is-sched'); f.el.setAttribute('aria-label', STATE.sched); }
  });

  function setStatus(i, s) {
    const f = statusFlaps[i];
    f.el.classList.remove('is-sched', 'is-board', 'is-done');
    f.el.classList.add(`is-${s}`);
    rows[i].classList.toggle('is-live', s === 'board');
    setFlap(f, STATE[s]);
  }

  let loopTimer = null, step = -1;
  function tick() {
    if (step >= 0 && step < rows.length) setStatus(step, 'done');
    step++;
    if (step < rows.length) {
      setStatus(step, 'board');
      loopTimer = setTimeout(tick, 1900);
    } else {
      // all departed: hold, then reset the board and go again
      loopTimer = setTimeout(() => {
        rows.forEach((_, i) => setStatus(i, 'sched'));
        step = -1;
        loopTimer = setTimeout(tick, 1600);
      }, 4200);
    }
  }

  function clock() {
    if (!clockFlap) return;
    const t = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    if (t !== clockFlap.cur) setFlap(clockFlap, t, { label: true });
  }

  // --- start when visible ------------------------------------------------------
  let started = false;
  function start() {
    if (started) return;
    started = true;
    flaps.forEach((f, n) => {
      if (f === clockFlap) return;
      if (/is-(sched|board|done)/.test(f.el.className)) return; // already set by a click
      const t = f.el.hasAttribute('data-status') ? STATE.sched : f.text;
      setTimeout(() => setFlap(f, t, { label: true, force: true }), reduce ? 0 : n * 40);
    });
    clock(); setInterval(clock, 15000);
    if (reduce) { rows.forEach((_, i) => setStatus(i, 'done')); return; }
    if (rows.some((r) => r.querySelector(".board__btn").getAttribute("aria-expanded") === "true")) return;
    loopTimer = setTimeout(tick, 1400);
  }
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { start(); io.disconnect(); } }, { threshold: 0.25 });
  io.observe(board);

  // --- click a row to open its description -------------------------------------
  // The statuses follow the open step: earlier steps COMPLETE, this one UNDERWAY,
  // later ones UP NEXT. The loop holds while a step is open and resumes from it
  // when it is closed.
  function showStep(i) {
    clearTimeout(loopTimer);
    rows.forEach((_, k) => {
      const s = k < i ? 'done' : k === i ? 'board' : 'sched';
      if (!statusFlaps[k].el.classList.contains(`is-${s}`)) setStatus(k, s);
    });
    step = i;
  }
  rows.forEach((row, i) => {
    const btn = row.querySelector('.board__btn');
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      rows.forEach((r) => r.querySelector('.board__btn').setAttribute('aria-expanded', 'false'));
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { started = true; flaps.forEach((f) => { if (!f.el.hasAttribute("data-status") && f !== clockFlap && f.cur.trim() === "") setFlap(f, f.text, { label: true, force: true }); }); showStep(i); }
      else if (!reduce) { clearTimeout(loopTimer); loopTimer = setTimeout(tick, 1900); }
    });
  });
})();
