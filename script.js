/* =========================================================
   Portfolio – Abdelwahab Al Barkan  |  script.js
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } }
  };

  /* ---------- Traductions FR / EN / AR ---------- */
  /* ---------- Traductions : chargées à la demande depuis assets/i18n/<langue>.json ----------
     Le HTML contient déjà le texte français : au premier affichage en FR, aucun dictionnaire n'est téléchargé.
     Pour modifier un texte traduit : éditer assets/i18n/fr.json, en.json ou ar.json. */
  const LANGS = ['fr', 'en', 'ar'];
  const I18N = {};
  const loadDict = l => I18N[l]
    ? Promise.resolve(I18N[l])
    : fetch(`assets/i18n/${l}.json`).then(r => r.json()).then(d => (I18N[l] = d));
  // rôles du texte animé : ceux du dictionnaire chargé, sinon le texte déjà affiché
  const rolesOf = l => (I18N[l] && I18N[l].roles) || [typedEl.textContent];

  let lang = 'fr';

  /* ---------- Effet machine à écrire ---------- */
  const typedEl = $('#typed');
  let typeTimer, roleIdx = 0, charIdx = 0, deleting = false;
  function type() {
    const roles = rolesOf(lang), word = roles[roleIdx % roles.length];
    charIdx += deleting ? -1 : 1;
    typedEl.textContent = word.slice(0, charIdx);
    let delay = deleting ? 40 : 90;
    if (!deleting && charIdx === word.length) { deleting = true; delay = 1600; }
    else if (deleting && charIdx === 0) { deleting = false; roleIdx++; delay = 400; }
    typeTimer = setTimeout(type, delay);
  }
  // Performance : au chargement, le 1er rôle s'affiche en entier et immobile (page stable tout de suite) ;
  // l'animation d'écriture ne démarre que 3 s après le chargement complet.
  let typingLive = false;
  function restartTyping() {
    clearTimeout(typeTimer);
    const word = rolesOf(lang)[0];
    if (!typingLive) { typedEl.textContent = word; return; }
    roleIdx = 0; charIdx = word.length; deleting = false;
    typedEl.textContent = word;
    typeTimer = setTimeout(type, 1600);
  }
  const startTyping = () => setTimeout(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    typingLive = true;
    loadDict(lang).then(() => restartTyping()).catch(() => {});
    document.documentElement.classList.add('typing');
    restartTyping();
  }, 3000);
  if (document.readyState === 'complete') startTyping(); else addEventListener('load', startTyping);

  const themeBtn = $("#themeBtn");
  const burger = $("#burger");

  /* ---------- Changement de langue ---------- */
  async function setLang(l, initial = false) {
    lang = LANGS.includes(l) ? l : 'fr';
    // au premier affichage en français, rien à télécharger ni à réécrire
    const dict = initial && lang === 'fr' ? {} : await loadDict(lang).catch(() => ({}));
    // Performance : le HTML est déjà en français → au premier chargement en FR, aucun texte à réécrire.
    // Sinon on ne touche un élément que si son contenu change vraiment (moins de recalculs de mise en page).
    if (!(initial && lang === 'fr')) {
      $$('[data-i18n]').forEach(el => { const v = dict[el.dataset.i18n]; if (v && el.textContent !== v) el.textContent = v; });
      $$('[data-i18n-ph]').forEach(el => { const v = dict[el.dataset.i18nPh]; if (v && el.placeholder !== v) el.placeholder = v; });
      // textes avec balises (uniquement nos propres chaînes, jamais de saisie utilisateur)
      $$('[data-i18n-html]').forEach(el => { const v = dict[el.dataset.i18nHtml]; if (v && el.innerHTML !== v) el.innerHTML = v; });
      $$('[data-i18n-aria]').forEach(el => { const v = dict[el.dataset.i18nAria]; if (v) el.setAttribute('aria-label', v); });
      $$('[data-i18n-alt]').forEach(el => { const v = dict[el.dataset.i18nAlt]; if (v && el.alt !== v) el.alt = v; });
    }
    // texte alternatif des certificats = titre + date affichés dans la langue courante
    $$('.cert').forEach(c => { c.querySelector('img').alt = c.querySelector('h3').textContent + ' — ' + c.querySelector('[data-i18n$="_date"]').textContent; });
    if (dict.doc_title) document.title = dict.doc_title;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    // libellés d'accessibilité
    const a11y = A11Y[lang];
    burger.setAttribute('aria-label', drawerOpen ? a11y.close : a11y.open);
    $('#drawerClose').setAttribute('aria-label', a11y.close);
    $('#langBtn').setAttribute('aria-label', a11y.lang);
    themeBtn.setAttribute('aria-label', a11y.theme);
    // sélecteurs de langue (menu desktop + boutons du tiroir)
    const flags = { fr: 'fr', en: 'gb', ar: 'ma' };
    $('#langFlag').src = `assets/icons/flags/${flags[lang]}-w40.png`;
    $('#langCode').textContent = lang.toUpperCase();
    $$('.lang-menu button').forEach(b => b.setAttribute('aria-current', String(b.dataset.lang === lang)));
    $$('.seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    store.set('lang', lang);
    restartTyping();
    requestAnimationFrame(placeUnderline);
  }
  const A11Y = {
    fr: { open: 'Ouvrir le menu', close: 'Fermer le menu', lang: 'Langue', theme: 'Mode clair / sombre' },
    en: { open: 'Open menu', close: 'Close menu', lang: 'Language', theme: 'Light / dark mode' },
    ar: { open: 'فتح القائمة', close: 'إغلاق القائمة', lang: 'اللغة', theme: 'الوضع الفاتح / الداكن' }
  };

  /* ---------- Menu déroulant des langues (desktop / tablette) ---------- */
  const langSwitch = $('#langSwitch'), langBtn = $('#langBtn');
  const langItems = () => $$('.lang-menu button');
  const setLangMenu = open => {
    langSwitch.classList.toggle('open', open);
    langBtn.setAttribute('aria-expanded', String(open));
    if (open) (langItems().find(b => b.dataset.lang === lang) || langItems()[0]).focus();
  };
  langBtn.addEventListener('click', e => { e.stopPropagation(); setLangMenu(!langSwitch.classList.contains('open')); });
  langItems().forEach(b => b.addEventListener('click', () => { setLang(b.dataset.lang); setLangMenu(false); langBtn.focus(); }));
  $('#langMenu').addEventListener('keydown', e => {
    const items = langItems(), i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    if (e.key === 'Tab') setLangMenu(false);
  });
  document.addEventListener('click', e => { if (!langSwitch.contains(e.target)) setLangMenu(false); });
  $$('.seg button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));

  /* ---------- Thème sombre / clair ---------- */
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    themeBtn.setAttribute('aria-checked', String(t === 'light'));
    store.set('theme2', t);
  }
  themeBtn.addEventListener('click', () =>
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));

  /* ---------- Tiroir mobile ---------- */
  const drawer = $('#drawer'), backdrop = $('#drawerBackdrop');
  let drawerOpen = false;
  const focusables = () => $$('a[href], button:not([disabled])', drawer).filter(el => el.offsetParent !== null);
  function setDrawer(open, { restoreFocus = true } = {}) {
    drawerOpen = open;
    document.documentElement.classList.toggle('menu-open', open);
    document.documentElement.classList.toggle('no-scroll', open);   // bloque le défilement de la page
    drawer.toggleAttribute('inert', !open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? A11Y[lang].close : A11Y[lang].open);
    if (open) setTimeout(() => $('#drawerClose').focus(), 60);
    else if (restoreFocus) burger.focus();
  }
  burger.addEventListener('click', () => setDrawer(!drawerOpen));
  $('#drawerClose').addEventListener('click', () => setDrawer(false));
  backdrop.addEventListener('click', () => setDrawer(false));
  // fermeture automatique après le choix d'un lien
  $$('[data-close]', drawer).forEach(a => a.addEventListener('click', () => setDrawer(false, { restoreFocus: false })));
  // piège de focus + touche Échap
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (drawerOpen) setDrawer(false);
      if (langSwitch.classList.contains('open')) { setLangMenu(false); langBtn.focus(); }
    }
    if (e.key === 'Tab' && drawerOpen) {
      const f = focusables(), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // le tiroir se ferme si l'écran repasse en mode bureau
  matchMedia('(min-width: 1024px)').addEventListener('change', mq => { if (mq.matches && drawerOpen) setDrawer(false, { restoreFocus: false }); });

  /* ---------- Section active : soulignement + liens du tiroir ---------- */
  const sections = $$('main section[id]');
  const links = $$('.nav-links a, .drawer-links a');
  const underline = $('.nav-underline');
  function placeUnderline() {
    const a = $('.nav-links a.active');
    if (!a || !underline || !a.offsetWidth) { if (underline) underline.style.opacity = 0; return; }
    const pad = parseFloat(getComputedStyle(a).paddingLeft) || 0;
    const left = a.getBoundingClientRect().left - underline.parentElement.getBoundingClientRect().left;
    underline.style.left = (left + pad) + 'px';
    underline.style.width = (a.offsetWidth - pad * 2) + 'px';
    underline.style.opacity = 1;
  }
  // Sections sans entrée de menu : on garde actif le lien de la section précédente
  const navTarget = (id, drawer) => (drawer
    ? { mindset: 'trading', langues: 'trading' }
    : { trading: 'experience', mindset: 'experience', langues: 'experience' })[id] || id;
  const spy = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      links.forEach(a => {
        const id = navTarget(en.target.id, !!a.closest('.drawer'));
        const on = a.getAttribute('href') === '#' + id;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
      placeUnderline();
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  addEventListener('resize', placeUnderline);
  if (document.fonts) document.fonts.ready.then(placeUnderline);
  sections.forEach(s => spy.observe(s));


  /* ---------- Animations au scroll (Intersection Observer) ---------- */
  const reveal = new IntersectionObserver((entries, obs) => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('visible');
      $$('.bar-fill', en.target).forEach(b => b.style.width = b.dataset.level + '%');
      $$('[data-count]', en.target).forEach(countUp);
      obs.unobserve(en.target);
    });
  }, { threshold: .15 });
  $$('.reveal').forEach(el => reveal.observe(el));

  /* ---------- Compteurs animés (démarrent quand ils deviennent visibles) ---------- */
  // Le HTML contient déjà la valeur finale : sans JS ou avec « mouvement réduit », rien ne bouge.
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countUp(el) {
    if (reduceMotion || el.dataset.done) return;
    el.dataset.done = '1';
    const target = +el.dataset.count;
    let start = null;
    const step = ts => {
      start ??= ts;
      const p = Math.min((ts - start) / 1400, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));   // ralentit en fin de course
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Visionneuse (certificats et captures de projets) ---------- */
  const lb = $('#lightbox'), lbImg = $('#lbImg'), certs = $$('.cert');
  let lbItems = [], lbIndex = 0, lbOpener = null;
  function showCert(i) {
    lbIndex = (i + lbItems.length) % lbItems.length;
    const it = lbItems[lbIndex];
    lbImg.src = it.src;              // image d'origine (intacte), pas la miniature
    lbImg.alt = it.alt;
    $('#lbTitle').textContent = it.title;
    $('#lbCount').textContent = `${lbIndex + 1} / ${lbItems.length}`;
    lbImg.style.animation = 'none'; void lbImg.offsetWidth; lbImg.style.animation = '';
  }
  function openLb(items, i, opener) {
    lbItems = items; lbOpener = opener;
    showCert(i);
    lb.showModal();
    document.documentElement.classList.add('no-scroll');
  }
  // Les titres sont lus à l'ouverture : ils suivent la langue active
  $$('.cert-thumb').forEach(btn => btn.addEventListener('click', () => openLb(certs.map(card => {
    const img = card.querySelector('img');
    return { src: img.dataset.full || img.getAttribute('src'), alt: img.alt,
      title: card.querySelector('h3').textContent + ' · ' + card.querySelector('[data-i18n$="_date"]').textContent };
  }), +btn.dataset.cert, btn)));
  $$('.proj-gallery').forEach(gal => {
    const name = gal.closest('.proj-card').querySelector('h3').textContent;
    const shots = [...gal.querySelectorAll('.pg-thumb')];
    shots.forEach(btn => btn.addEventListener('click', () => openLb(shots.map(b => {
      const alt = b.querySelector('img').alt;
      return { src: b.dataset.full, alt, title: name + ' · ' + alt };
    }), +btn.dataset.shot, btn)));
  });
  $('#lbClose').addEventListener('click', () => lb.close());
  $('#lbPrev').addEventListener('click', () => showCert(lbIndex - 1));
  $('#lbNext').addEventListener('click', () => showCert(lbIndex + 1));
  lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lb-figure')) lb.close(); });   // clic hors image
  lb.addEventListener('keydown', e => {
    const rtl = document.documentElement.dir === 'rtl';
    if (e.key === 'ArrowRight') showCert(lbIndex + (rtl ? -1 : 1));
    if (e.key === 'ArrowLeft') showCert(lbIndex + (rtl ? 1 : -1));
  });
  lb.addEventListener('close', () => {             // Échap passe aussi par ici (dialog natif)
    document.documentElement.classList.remove('no-scroll');
    if (lbOpener) lbOpener.focus();
  });

  /* ---------- Cartes « mindset » dépliables ---------- */
  $$('.mc-toggle').forEach(btn => btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    btn.closest('.mind-card').classList.toggle('open', open);
  }));

  /* ---------- Domaines d'expertise : onglets accessibles (clic + clavier) ---------- */
  const xpTabs = $$('.xp-tab');
  function selectTab(tab, focus) {
    xpTabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  xpTabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', e => {
      const rtl = document.documentElement.dir === 'rtl';
      const next = { ArrowDown: 1, ArrowRight: rtl ? -1 : 1, ArrowUp: -1, ArrowLeft: rtl ? 1 : -1 }[e.key];
      let j = null;
      if (next) j = (i + next + xpTabs.length) % xpTabs.length;
      if (e.key === 'Home') j = 0;
      if (e.key === 'End') j = xpTabs.length - 1;
      if (j !== null) { e.preventDefault(); selectTab(xpTabs[j], true); }
    });
  });

  /* ---------- Bouton retour en haut + ombre du header ---------- */
  const toTop = $('#toTop');
  const header = $('#header'), progress = $('#progress');
  // Une seule mise à jour par image affichée, et jamais pendant le chargement (évite les recalculs forcés)
  let scrollQueued = false;
  const onScroll = () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      const y = scrollY;
      toTop.classList.toggle('show', y > 500);
      header.classList.toggle('scrolled', y > 10);
      const max = document.documentElement.scrollHeight - innerHeight;
      progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('load', onScroll);
  toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

  /* ---------- Mentions légales (boîte de dialogue) ---------- */
  const legal = $('#legal');
  $$('[data-legal]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); legal.showModal(); }));

  /* ---------- Formulaire : ouvre le client mail (mailto) ---------- */
  $('#form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = `${f.get('message')}\n\n— ${f.get('name')} (${f.get('email')})`;
    location.href = 'mailto:abdelwahabalbarkan2018@gmail.com'
      + '?subject=' + encodeURIComponent(f.get('subject') || 'Contact depuis le portfolio')
      + '&body=' + encodeURIComponent(body);
  });

  /* ---------- Fond du hero : constellation en SVG + animation CSS (voir style.css) — aucun calcul JS ---------- */

  /* ---------- Init ---------- */
  $('#year').textContent = new Date().getFullYear();
  setTheme(store.get('theme2') || 'dark');
  setLang(store.get('lang') || 'fr', true);
})();
