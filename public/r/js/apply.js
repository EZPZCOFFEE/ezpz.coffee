/*
 * Careers application form. No backend: on submit we compose an email to
 * help@ezpz.coffee with every field filled in and open the visitor's mail app.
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

    window.location.href = `mailto:${TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    note.classList.remove('is-error');
    note.textContent = FR ? 'Votre application de courriel devrait s’ouvrir avec votre candidature prête. Joignez votre CV et envoyez.' : 'Your email app should open with your application ready. Attach your resume and hit send.';
  });

  form.addEventListener('input', (e) => {
    const field = e.target.closest('.af__field');
    if (field) field.classList.remove('is-invalid');
  });
})();
