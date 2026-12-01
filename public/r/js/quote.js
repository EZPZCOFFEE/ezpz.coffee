/*
 * Quote form (contact + pricing): sends through /api/contact (Resend → help@ezpz.coffee);
 * if that fails, offers a pre-filled email instead.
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

    const FR = window.EZPZ && window.EZPZ.lang === 'fr';
    const btn = form.querySelector('[type="submit"]');
    const mailto = `mailto:${TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    if (btn) btn.disabled = true;
    note.classList.remove('is-error');
    note.textContent = FR ? 'Envoi…' : 'Sending…';
    const send = window.EZPZ ? window.EZPZ.sendContact({
      name: f('name'), email: f('email'), inquiry: f('service') || 'Quote', subject,
      message: body, website: f('website'),
    }) : Promise.reject(new Error('unavailable'));
    send.then(() => {
      form.reset();
      note.textContent = FR ? 'Merci! Nous vous répondons d’ici un jour ouvrable.' : 'Thanks! We’ll get back to you within one business day.';
    }).catch(() => {
      note.classList.add('is-error');
      note.innerHTML = FR
        ? `L’envoi n’a pas fonctionné. <a href="${mailto}">Envoyez-nous plutôt un courriel</a> à help@ezpz.coffee.`
        : `That didn’t go through. <a href="${mailto}">Email us instead</a> at help@ezpz.coffee.`;
    }).finally(() => { if (btn) btn.disabled = false; });
  });

  form.addEventListener('input', (e) => {
    const field = e.target.closest('.quote__field');
    if (field) field.classList.remove('is-invalid');
  });
})();
