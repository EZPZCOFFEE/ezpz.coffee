/*
 * EZPZ site services for the redesign (loaded before site.js on every page):
 *  - language: link + label localisation for the JS-built header/footer, EN | FR switch
 *  - cart: real Shopify Storefront cart (same storage key as the store pages: shopifyCartId)
 *  - consent: cookie banner; Google Analytics, Google Ads and Meta Pixel load only after "Accept"
 *  - forms: newsletter (/api/subscribe), quote/contact/careers (/api/contact)
 */
(function () {
  const CFG = window.EZPZ_CFG || {};
  const LANG = CFG.lang === 'fr' ? 'fr' : 'en';
  const FR = LANG === 'fr';

  /* ------------------------------------------------------------------ language */
  const ROUTE_ALIAS_FR = {}; // same slugs in both languages (old French-only URLs redirect via aliases)

  function routeOf(file) {
    const stem = file.replace(/\.html$/, '');
    return stem === 'index' ? '' : stem.replace(/--/g, '/');
  }
  function href(h) {
    if (!h || /^(https?:|mailto:|tel:|#|\/|javascript:)/.test(h)) return h;
    const [pathq, frag] = h.split('#');
    const [path, query] = pathq.split('?');
    if (!/\.html$/.test(path)) return h;
    let r = routeOf(path);
    if (FR && ROUTE_ALIAS_FR[r]) r = ROUTE_ALIAS_FR[r];
    return `/${LANG}${r ? '/' + r : ''}${query ? '?' + query : ''}${frag ? '#' + frag : ''}`;
  }

  // Chrome strings (header, menu, footer, cart, banner). Longest first so phrases win over words.
  const FR_TEXT = {
    'Custom bags': 'Sacs personnalisés',
    'For business': 'Entreprises',
    'Learn': 'Ressources',
    'About': 'À propos',
    'Design your bag': 'Créez votre sac',
    'Custom coffee bags': 'Sacs de café personnalisés',
    'How it works': 'Comment ça marche',
    'Get a quote': 'Obtenir une soumission',
    'No minimum order': 'Aucun minimum de commande',
    'What goes inside': 'Ce qu’il y a dedans',
    'Our 4 origins': 'Nos 4 origines',
    'Roasted in Montréal': 'Torréfié à Montréal',
    'Custom products': 'Produits personnalisés',
    'White label coffee': 'Café en marque blanche',
    'Dropshipping (Shopify)': 'Dropshipping (Shopify)',
    'Nespresso capsules': 'Capsules Nespresso',
    'Ready-to-drink cans': 'Canettes prêtes à boire',
    'Instant coffee': 'Café instantané',
    'Wholesale beans': 'Grains en gros',
    'All services': 'Tous les services',
    'Who we serve': 'Nos clients',
    'Restaurants &amp; cafés': 'Restaurants et cafés',
    'Restaurants & cafés': 'Restaurants et cafés',
    'Hotels': 'Hôtels',
    'Retail &amp; boutiques': 'Commerces et boutiques',
    'Retail & boutiques': 'Commerces et boutiques',
    'Offices &amp; gyms': 'Bureaux et gyms',
    'Offices & gyms': 'Bureaux et gyms',
    'Corporate gifts': 'Cadeaux corporatifs',
    'Canadian markets': 'Marchés canadiens',
    'US markets': 'Marchés américains',
    'Guides': 'Guides',
    'What is white label coffee?': 'Qu’est-ce que le café en marque blanche?',
    'How much do custom bags cost?': 'Combien coûtent les sacs personnalisés?',
    'Best supplier in Canada': 'Meilleur fournisseur au Canada',
    'EZPZ vs competitors': 'EZPZ vs concurrents',
    'Label vs fully printed bags': 'Étiquette ou sac imprimé',
    'Stories': 'Histoires',
    'Case studies': 'Études de cas',
    'Blog': 'Blogue',
    'Brew guides': 'Guides d’infusion',
    'Company': 'Entreprise',
    'Our story': 'Notre histoire',
    'Careers · We’re hiring': 'Carrières · On embauche',
    'Help': 'Aide',
    'Contact us': 'Nous joindre',
    'Contact': 'Contact',
    'FAQ': 'FAQ',
    'Shipping': 'Livraison',
    'Leave a Google review': 'Laissez un avis Google',
    'Leave us a Google review': 'Laissez-nous un avis Google',
    'Help &amp; FAQ': 'Aide et FAQ',
    'Roasted in Montréal · Ships across Canada &amp; USA': 'Torréfié à Montréal · Livré partout au Canada et aux États-Unis',
    '15% off your first order when you join the list.': '15 % de rabais sur votre première commande en vous inscrivant.',
    'Join the list →': 'S’inscrire →',
    'Businesses: custom coffee bags with zero minimum.': 'Entreprises : sacs de café personnalisés sans minimum.',
    'Design your bag →': 'Créez votre sac →',
    'We’re hiring in Montréal, Toronto &amp; Vancouver.': 'On embauche à Montréal, Toronto et Vancouver.',
    'See open roles →': 'Voir les postes →',
    'Your cart': 'Votre panier',
    'Subtotal': 'Sous-total',
    'Taxes and shipping calculated at checkout.': 'Taxes et livraison calculées au paiement.',
    'Checkout': 'Passer à la caisse',
    'Join 2,000+ coffee entrepreneurs on our list': 'Rejoignez plus de 2 000 entrepreneurs du café sur notre liste',
    '15% off your first order, plus monthly tips on origins, brand building and behind-the-scenes from the roastery.':
      '15 % de rabais sur votre première commande, et chaque mois des conseils sur les origines, la création de marque et les coulisses de la torréfaction.',
    'Join the list': 'M’inscrire',
    'No spam. Unsubscribe anytime.': 'Aucun pourriel. Désabonnement en tout temps.',
    'White label': 'Marque blanche',
    'Dropshipping': 'Dropshipping',
    'Industries we serve': 'Industries desservies',
    'No minimum coffee bags': 'Sacs de café sans minimum',
    'Coffee bag pricing': 'Prix des sacs de café',
    'Coffee for restaurants': 'Café pour restaurants',
    'Our coffee': 'Notre café',
    'All rights reserved': 'Tous droits réservés',
    'Terms of use': 'Conditions d’utilisation',
    'Privacy': 'Confidentialité',
    'Cookie settings': 'Paramètres des témoins',
    'Privacy policy': 'Politique de confidentialité',
    'By joining, you agree to get emails from EZPZ Coffee.': 'En vous inscrivant, vous acceptez de recevoir des courriels d’EZPZ Coffee.',
    'Read the blog': 'Lire le blogue',
    'Join the team': 'Joignez l’équipe',
  };
  const FR_ATTR = {
    'Open menu': 'Ouvrir le menu', 'Close menu': 'Fermer le menu', 'Cart': 'Panier', 'Close cart': 'Fermer le panier',
    'Close announcement': 'Fermer l’annonce', 'Main': 'Principal', 'Menu': 'Menu', 'Announcements': 'Annonces', 'EZPZ home': 'Accueil EZPZ',
  };
  const frKeys = Object.keys(FR_TEXT).sort((a, b) => b.length - a.length);
  function translate(html) {
    if (!FR) return html;
    for (const k of frKeys) html = html.split('>' + k + '<').join('>' + FR_TEXT[k] + '<').split('>' + k + ' <').join('>' + FR_TEXT[k] + ' <');
    for (const k of frKeys) html = html.split(k).join(FR_TEXT[k]); // phrases inside mixed nodes
    html = html.replace(/aria-label="([^"]+)"/g, (m, v) => `aria-label="${FR_ATTR[v] || v}"`);
    return html;
  }
  function localizeHTML(html) {
    html = html
      .replace(/(href|src)="([^"]*)"/g, (m, a, v) => {
        if (a === 'href') return `href="${href(v)}"`;
        return `src="${v.startsWith('assets/') ? '/' + v : v}"`;
      })
      .replace(/<button class="icon-btn" type="button" aria-label="Search">[\s\S]*?<\/button>/, '')
      .replace(/<a class="icon-btn" href="[^"]*" aria-label="Account">[\s\S]*?<\/a>/, '');
    return translate(html);
  }
  const t = (en) => (FR && FR_TEXT[en]) || en;

  function langSwitch() {
    const path = location.pathname.replace(/^\/(en|fr)(?=\/|$)/, '');
    const other = (l) => `/${l}${path}${location.search}${location.hash}`;
    return `<a href="${esc(other('en'))}" ${LANG === 'en' ? 'aria-current="true"' : ''} lang="en">EN</a> <span aria-hidden="true">|</span> <a href="${esc(other('fr'))}" ${LANG === 'fr' ? 'aria-current="true"' : ''} lang="fr">FR</a>`;
  }

  /* ------------------------------------------------------------------ helpers */
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = (m) => {
    if (!m) return '';
    try {
      return new Intl.NumberFormat(FR ? 'fr-CA' : 'en-CA', { style: 'currency', currency: m.currencyCode }).format(+m.amount);
    } catch (e) { return `$${(+m.amount).toFixed(2)}`; }
  };
  const say = (msg) => (typeof window.toast === 'function' ? window.toast(msg) : null);

  /* ------------------------------------------------------------------ storefront cart */
  const KEY = 'shopifyCartId';
  const endpoint = `https://${CFG.storefrontId || 'ezpz-coffee'}.myshopify.com/api/${CFG.apiVersion || '2026-01'}/graphql.json`;
  const CTX = `@inContext(country: CA, language: ${FR ? 'FR' : 'EN'})`;
  const CART_FIELDS = `id checkoutUrl totalQuantity
    cost { subtotalAmount { amount currencyCode } }
    lines(first: 100) { nodes { id quantity attributes { key value }
      cost { totalAmount { amount currencyCode } }
      merchandise { ... on ProductVariant { id title image { url altText } product { title handle } } } } }`;

  async function gql(query, variables) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': CFG.storefrontToken || '' },
      body: JSON.stringify({ query, variables }),
    });
    const json = await res.json();
    if (json.errors) throw new Error(json.errors.map((e) => e.message).join('; '));
    return json.data;
  }
  const store = {
    get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    set(id) { try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch (e) { /* private mode */ } },
  };

  let current = null;
  let busy = false;

  async function fetchCart() {
    const id = store.get();
    if (!id) return null;
    try {
      const d = await gql(`query Cart($id: ID!) ${CTX} { cart(id: $id) { ${CART_FIELDS} } }`, { id });
      if (!d.cart) { store.set(null); return null; }
      return d.cart;
    } catch (e) { console.warn('[cart] fetch failed', e); return null; }
  }

  async function mutate(kind, vars) {
    busy = true; render();
    try {
      let cart = current;
      const errs = (p) => (p.userErrors || []).map((e) => e.message).join('; ');
      if (kind === 'add' && !store.get()) {
        const d = await gql(`mutation Create($lines: [CartLineInput!]) ${CTX} { cartCreate(input: { lines: $lines, buyerIdentity: { countryCode: CA } }) { cart { ${CART_FIELDS} } userErrors { message } } }`, { lines: vars.lines });
        if (errs(d.cartCreate)) throw new Error(errs(d.cartCreate));
        cart = d.cartCreate.cart; store.set(cart.id);
      } else if (kind === 'add') {
        const d = await gql(`mutation Add($id: ID!, $lines: [CartLineInput!]!) ${CTX} { cartLinesAdd(cartId: $id, lines: $lines) { cart { ${CART_FIELDS} } userErrors { message } } }`, { id: store.get(), lines: vars.lines });
        if (!d.cartLinesAdd.cart) { store.set(null); return mutate('add', vars); } // stale cart id
        if (errs(d.cartLinesAdd)) throw new Error(errs(d.cartLinesAdd));
        cart = d.cartLinesAdd.cart;
      } else if (kind === 'update') {
        const d = await gql(`mutation Upd($id: ID!, $lines: [CartLineUpdateInput!]!) ${CTX} { cartLinesUpdate(cartId: $id, lines: $lines) { cart { ${CART_FIELDS} } userErrors { message } } }`, { id: store.get(), lines: [{ id: vars.lineId, quantity: vars.quantity }] });
        if (errs(d.cartLinesUpdate)) throw new Error(errs(d.cartLinesUpdate));
        cart = d.cartLinesUpdate.cart;
      } else if (kind === 'remove') {
        const d = await gql(`mutation Rm($id: ID!, $ids: [ID!]!) ${CTX} { cartLinesRemove(cartId: $id, lineIds: $ids) { cart { ${CART_FIELDS} } userErrors { message } } }`, { id: store.get(), ids: [vars.lineId] });
        if (errs(d.cartLinesRemove)) throw new Error(errs(d.cartLinesRemove));
        cart = d.cartLinesRemove.cart;
      }
      current = cart;
      return cart;
    } finally { busy = false; render(); }
  }

  function render() {
    const count = current ? current.totalQuantity : 0;
    document.querySelectorAll('[data-cart-count]').forEach((c) => { c.textContent = count; c.hidden = count === 0; });
    const body = document.querySelector('[data-cart-body]');
    const foot = document.querySelector('[data-cart-foot]');
    if (!body) return;
    if (foot) foot.hidden = count === 0;
    const sub = document.querySelector('[data-cart-subtotal]');
    if (sub) sub.textContent = current ? money(current.cost.subtotalAmount) : '';
    const co = document.querySelector('[data-checkout]');
    if (co) co.disabled = busy || !current || !current.checkoutUrl;
    if (!count) {
      body.innerHTML = `<div class="cart-empty"><img src="/assets/illustrations/empty-cart.svg" alt="" width="150" height="150" style="margin:0 auto"><p style="font-weight:800;color:#111;font-size:18px">${t('Your cart is empty')}<span class="dot">.</span></p><a class="btn btn--orange" href="/${LANG}/design">${t('Design your bag')}</a></div>`;
      return;
    }
    body.innerHTML = current.lines.nodes.map((l) => {
      const v = l.merchandise || {};
      const img = v.image ? `<img src="${esc(v.image.url)}&width=160" alt="${esc(v.image.altText || '')}">` : '<span class="cart-line__ph"></span>';
      const attrs = (l.attributes || []).filter((a) => !a.key.startsWith('_')).map((a) => `<small>${esc(a.key)}: ${esc(a.value)}</small>`).join('');
      const label = (l.attributes || []).find((a) => a.key === '_labelImage');
      const variant = v.title && v.title !== 'Default Title' ? `<small>${esc(v.title)}</small>` : '';
      // a label uploaded as a PDF can't be shown as an image, so the bag photo stands in
      const labelImg = label && !/\.pdf$/i.test(label.value) ? `<img src="${esc(label.value)}" alt="">` : '';
      return `<div class="cart-line" data-line="${esc(l.id)}">${labelImg || img}
        <div class="cart-line__info"><b>${esc(v.product ? v.product.title : '')}</b>${variant}${attrs}
          <div class="cart-line__qty"><button type="button" class="icon-btn" data-qty="-1" aria-label="${t('Decrease quantity')}" ${busy ? 'disabled' : ''}>−</button><span>${l.quantity}</span><button type="button" class="icon-btn" data-qty="1" aria-label="${t('Increase quantity')}" ${busy ? 'disabled' : ''}>+</button>
          <button type="button" class="cart-line__rm" data-rm ${busy ? 'disabled' : ''}>${t('Remove')}</button></div></div>
        <b class="cart-line__price">${money(l.cost.totalAmount)}</b></div>`;
    }).join('');
  }
  Object.assign(FR_TEXT, {
    'Your cart is empty': 'Votre panier est vide', 'Decrease quantity': 'Réduire la quantité',
    'Increase quantity': 'Augmenter la quantité', 'Remove': 'Retirer', 'Added to your cart.': 'Ajouté à votre panier.',
    'View cart': 'Voir le panier', 'Something went wrong. Please try again.': 'Une erreur est survenue. Veuillez réessayer.',
  });

  const cart = {
    get: () => current,
    render,
    async refresh() { current = await fetchCart(); render(); return current; },
    /** lines: [{ merchandiseId, quantity, attributes: [{key, value}] }] */
    async add(lines, { open = true } = {}) {
      try {
        await mutate('add', { lines });
        track('add_to_cart');
        if (open && typeof window.openDrawer === 'function') window.openDrawer('cart');
        else say(`${t('Added to your cart.')} <a href="#" data-open="cart">${t('View cart')}</a>`);
        return current;
      } catch (e) { console.error('[cart] add failed', e); say(t('Something went wrong. Please try again.')); throw e; }
    },
    async update(lineId, quantity) { return quantity > 0 ? mutate('update', { lineId, quantity }) : mutate('remove', { lineId }); },
    async remove(lineId) { return mutate('remove', { lineId }); },
    checkout() { if (current && current.checkoutUrl) { track('begin_checkout'); location.href = current.checkoutUrl; } },
  };

  document.addEventListener('click', (e) => {
    const line = e.target.closest('[data-line]');
    if (line && e.target.closest('[data-qty]')) {
      const l = current.lines.nodes.find((n) => n.id === line.dataset.line);
      cart.update(l.id, l.quantity + Number(e.target.closest('[data-qty]').dataset.qty)).catch(() => say(t('Something went wrong. Please try again.')));
    } else if (line && e.target.closest('[data-rm]')) {
      cart.remove(line.dataset.line).catch(() => say(t('Something went wrong. Please try again.')));
    } else if (e.target.closest('[data-checkout]')) {
      cart.checkout();
    }
  });
  // store pages (React) dispatch this after their own add-to-cart
  window.addEventListener('ezpz:cart-changed', () => {
    // the React store pages add lines through their own client; give the mutation time to land
    setTimeout(() => cart.refresh().then(() => window.openDrawer && window.openDrawer('cart')), 900);
    setTimeout(() => cart.refresh(), 2500);
  });

  /* ------------------------------------------------------------------ consent + tracking */
  const CKEY = 'cookie-consent';
  const consent = () => { try { return localStorage.getItem(CKEY); } catch (e) { return null; } };
  let tagsLoaded = false;
  function loadScript(src) { const s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }
  function loadTags() {
    if (tagsLoaded) return; tagsLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    // Google Consent Mode v2 (basic): tags only load after "Accept"; they start from "denied" and are
    // updated to "granted", so Google records the consent signal and can model conversions it doesn't see
    gtag('consent', 'default', { ad_storage: 'denied', analytics_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    gtag('consent', 'update', { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' });
    gtag('js', new Date());
    gtag('config', CFG.gaId);
    gtag('config', CFG.adsId);
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${CFG.gaId}`);
    /* Meta Pixel */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', CFG.pixelId);
    fbq('track', 'PageView');
  }
  function track(event) {
    if (!tagsLoaded) return;
    if (event === 'add_to_cart') {
      gtag('event', 'add_to_cart', { currency: 'CAD' });
      gtag('event', 'conversion', { send_to: CFG.adsCartConversion, value: 25.0, currency: 'CAD', transaction_id: Date.now().toString() });
      fbq('track', 'AddToCart');
    } else if (event === 'begin_checkout') {
      gtag('event', 'begin_checkout', { currency: 'CAD' });
      fbq('track', 'InitiateCheckout');
    } else if (event === 'lead') {
      gtag('event', 'generate_lead');
      fbq('track', 'Lead');
    } else if (event === 'subscribe') {
      gtag('event', 'sign_up', { method: 'newsletter' });
      fbq('track', 'CompleteRegistration');
    }
  }
  function consentBanner() {
    if (consent()) return;
    const el = document.createElement('div');
    el.className = 'consent';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', FR ? 'Témoins' : 'Cookies');
    el.innerHTML = FR
      ? `<p>Nous utilisons des témoins pour mesurer l’audience et nos publicités (Google, Meta), seulement si vous acceptez. <a href="/fr/privacy-policy">En savoir plus</a></p><div class="consent__btns"><button class="btn btn--orange" type="button" data-consent="accepted">Tout accepter</button><button class="btn" type="button" data-consent="declined">Refuser</button></div>`
      : `<p>We use cookies to measure traffic and our ads (Google, Meta), only if you accept. <a href="/en/privacy-policy">Learn more</a></p><div class="consent__btns"><button class="btn btn--orange" type="button" data-consent="accepted">Accept all</button><button class="btn" type="button" data-consent="declined">Decline</button></div>`;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-consent]'); if (!b) return;
      try { localStorage.setItem(CKEY, b.dataset.consent); } catch (err) { /* ignore */ }
      if (b.dataset.consent === 'accepted') loadTags();
      else if (tagsLoaded) { clearTrackingCookies(); location.reload(); return; }
      el.remove();
    });
    document.body.appendChild(el);
  }
  // remove Google / Meta cookies when consent is withdrawn
  function clearTrackingCookies() {
    const host = location.hostname.split('.');
    const domains = ['', location.hostname, '.' + host.slice(-2).join('.')];
    document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^(_ga|_gid|_gat|_gcl|_fbp|_fbc)/.test(n))
      .forEach((n) => domains.forEach((d) => { document.cookie = `${n}=; Max-Age=0; path=/${d ? '; domain=' + d : ''}`; }));
  }
  // "Cookie settings" link in the footer: show the banner again so the choice can be changed
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-cookie-settings]')) return;
    try { localStorage.removeItem(CKEY); } catch (err) { /* ignore */ }
    document.querySelectorAll('.consent').forEach((n) => n.remove());
    consentBanner();
  });

  /* ------------------------------------------------------------------ forms */
  async function post(url, data) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.error || 'failed');
    return json;
  }
  function newsletter(form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = form.querySelector('input[type="email"]');
      const btn = form.querySelector('button[type="submit"]');
      if (!input.value.trim()) return input.focus();
      btn.disabled = true;
      try {
        await post('/api/subscribe', { email: input.value.trim(), website: form.querySelector('[name="website"]')?.value || '' });
        track('subscribe');
        input.value = '';
        say(FR ? 'Merci! Surveillez votre boîte de réception pour votre 15 % de rabais.' : 'Thanks! Check your inbox for 15% off.');
      } catch (err) {
        say(FR ? 'Inscription impossible pour le moment. Réessayez plus tard.' : 'We couldn’t sign you up right now. Please try again later.');
      } finally { btn.disabled = false; }
    });
  }

  window.EZPZ = {
    lang: LANG,
    href,
    t,
    localizeHTML,
    langSwitch,
    cart,
    track,
    sendContact: (data) => post('/api/contact', data).then((r) => { track('lead'); return r; }),
    newsletter,
  };

  document.addEventListener('DOMContentLoaded', () => {
    // runs after site.js has built the chrome (site.js registers its listener first)
    setTimeout(() => {
      document.querySelectorAll('[data-lang-switch]').forEach((el) => { el.innerHTML = langSwitch(); });
      document.querySelectorAll('form[data-newsletter]').forEach(newsletter);
      cart.refresh();
      if (consent() === 'accepted') loadTags();
      consentBanner();
    }, 0);
  });
})();
