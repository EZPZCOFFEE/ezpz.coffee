/*
 * Careers application form: sends through /api/contact (Resend -> help@ezpz.coffee);
 * if that fails, offers a pre-filled email instead.
 * City tiles link to #apply with data-city to preselect their city.
 */
(function () {
  const form = document.querySelector('[data-apply-form]');
  const FR = document.documentElement.lang === 'fr' || location.pathname.startsWith('/fr');
  if (!form) return;
  const note = form.querySelector('[data-apply-note]');
  const TO = 'help@ezpz.coffee';

  // city tiles and buttons that point at the form preselect a city
  document.querySelectorAll('a[href="#apply"][data-city]').forEach((a) => {
    a.addEventListener('click', () => {
      const r = form.querySelector(`input[name="city"][value="${a.dataset.city}"]`);
      if (r) r.checked = true;
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (n) => {
      const el = form.elements[n];
      if (!el) return '';
      return (el.value || '').trim();
    };
    let bad = null;
    form.querySelectorAll('[required]').forEach((el) => {
      const val = el.value.trim();
      const ok = val && (el.type !== 'email' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val));
      el.closest('.af__field').classList.toggle('is-invalid', !ok);
      if (!ok && !bad) bad = el;
    });
    if (bad) { bad.focus(); note.textContent = FR ? 'Ajoutez votre nom, un courriel valide et le poste.' : 'Please add your name, a valid email and the role.'; note.classList.add('is-error'); return; }

    const city = (form.querySelector('input[name="city"]:checked') || {}).value || 'Any';
    const subject = `Application: ${v('role')} (${city}) - ${v('name')}`;
    const body = [
      `Name: ${v('name')}`,
      `Email: ${v('email')}`,
      `Role: ${v('role')}`,
      `City: ${city}`,
      v('link') && `Resume / portfolio: ${v('link')}`,
      '',
      v('note'),
      '',
      '(Attach your resume to this email before sending.)',
    ].filter((l) => l !== false).join('\n');

    // Send through the site (same as the quote form). Opening the visitor's email app only
    // worked for people with a mail app set up, so it is now the fallback if sending fails.
    const mailto = `mailto:${TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const btn = form.querySelector('[type="submit"]');
    if (btn) btn.disabled = true;
    note.classList.remove('is-error');
    note.textContent = FR ? 'Envoi…' : 'Sending…';
    const send = window.EZPZ && window.EZPZ.sendContact
      ? window.EZPZ.sendContact({ name: v('name'), email: v('email'), inquiry: 'Careers', subject, message: body.replace('\n\n(Attach your resume to this email before sending.)', ''), website: v('website') })
      : Promise.reject(new Error('unavailable'));
    send.then(() => {
      form.reset();
      note.textContent = FR
        ? 'Merci! Votre candidature est envoyée. Si vous avez un CV à joindre, envoyez-le à help@ezpz.coffee.'
        : 'Thanks! Your application is sent. If you have a resume to attach, email it to help@ezpz.coffee.';
    }).catch(() => {
      note.classList.add('is-error');
      note.innerHTML = FR
        ? `L’envoi n’a pas fonctionné. <a href="${mailto}">Envoyez-la plutôt par courriel</a> à help@ezpz.coffee.`
        : `That didn’t go through. <a href="${mailto}">Email it instead</a> to help@ezpz.coffee.`;
    }).finally(() => { if (btn) btn.disabled = false; });
  });

  form.addEventListener('input', (e) => {
    const field = e.target.closest('.af__field');
    if (field) field.classList.remove('is-invalid');
  });
})();
