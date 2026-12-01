/*
 * Quote form: the site has no backend, so on submit we compose an email to
 * help@ezpz.coffee with every field filled in and open the visitor's mail app.
 */
(function () {
  const form = document.querySelector('[data-quote-form]');
  if (!form) return;
  const note = form.querySelector('[data-quote-note]');
  const TO = 'help@ezpz.coffee';

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = (n) => (form.elements[n] ? form.elements[n].value.trim() : '');
    let bad = null;
    form.querySelectorAll('[required]').forEach((el) => {
      const ok = el.value.trim() && (el.type !== 'email' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.value.trim()));
      el.closest('.quote__field').classList.toggle('is-invalid', !ok);
      if (!ok && !bad) bad = el;
    });
    if (bad) { bad.focus(); note.textContent = 'Please add your name and a valid email.'; note.classList.add('is-error'); return; }

    const who = f('company') || f('name');
    const subject = `Quote request: ${who}`;
    const body = [
      `Name: ${f('name')}`,
      `Email: ${f('email')}`,
      f('company') && `Company: ${f('company')}`,
      f('phone') && `Phone: ${f('phone')}`,
      `Need: ${f('service')}`,
      `Quantity: ${f('quantity')}`,
      '',
      f('message'),
    ].filter((l) => l !== '' && l !== false || l === '').join('\n');

    window.location.href = `mailto:${TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    note.classList.remove('is-error');
    note.textContent = 'Your email app should open with the request ready to send. If it doesn’t, write to help@ezpz.coffee.';
  });

  form.addEventListener('input', (e) => {
    const field = e.target.closest('.quote__field');
    if (field) field.classList.remove('is-invalid');
  });
})();
