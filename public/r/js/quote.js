/*
 * Quote form (contact + pricing): sends through /api/contact (Resend → help@ezpz.coffee);
 * if that fails, offers a pre-filled email instead.
 */
(function () {
  const form = document.querySelector('[data-quote-form]');
  if (!form) return;
  const note = form.querySelector('[data-quote-note]');
  const TO = 'help@ezpz.coffee';

  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function showDone(email, FR) {
    let done = form.parentNode.querySelector('.qf-done');
    if (!done) {
      done = document.createElement('div');
      done.className = 'qf-done';
      done.setAttribute('role', 'status');
      done.setAttribute('tabindex', '-1');
      form.parentNode.insertBefore(done, form.nextSibling);
    }
    done.innerHTML = `<span class="qf-done__icon" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`
      + `<h3>${FR ? 'Message envoyé' : 'Message sent'}<span class="dot">.</span></h3>`
      + `<p>${FR ? 'Merci! Nous avons bien reçu votre demande et vous répondrons' : 'Thanks! We got your request and will reply'}${email ? (FR ? ' à <b>' : ' to <b>') + esc(email) + '</b>' : ''} ${FR ? 'd’ici un jour ouvrable.' : 'within one business day.'}</p>`
      + `<button type="button" class="btn">${FR ? 'Envoyer un autre message' : 'Send another message'}</button>`;
    form.hidden = true;
    done.hidden = false;
    done.querySelector('button').addEventListener('click', () => { done.hidden = true; form.hidden = false; form.querySelector('input, textarea')?.focus(); });
    done.scrollIntoView({ block: 'center' });
    done.focus({ preventScroll: true });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = (n) => (form.elements[n] ? form.elements[n].value.trim() : '');
    let bad = null;
    form.querySelectorAll('[required]').forEach((el) => {
      const ok = el.value.trim() && (el.type !== 'email' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.value.trim()));
      el.closest('.quote__field').classList.toggle('is-invalid', !ok);
      if (!ok && !bad) bad = el;
    });
    if (bad) { bad.focus(); note.textContent = (window.EZPZ && window.EZPZ.lang === 'fr') ? 'Ajoutez votre nom et un courriel valide.' : 'Please add your name and a valid email.'; note.classList.add('is-error'); return; }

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
      const email = f('email');
      form.reset();
      note.textContent = '';
      showDone(email, FR);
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
