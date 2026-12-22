// Pages de la boutique
import { $, $$, esc, debounce, productImages, norm, cleanPhone, phoneOk, genOrderCode, promoHash, writeLS, delLS, media, imageForColor, fmtDate } from './utils.js';
import { WILAYAS, feesFor, wilayaName, communesOf } from './wilayas.js';
import { LEGAL_PAGES } from './legal.js';
import { I } from './icons.js';
import { cat, g, mainGroup, groupOf, catsOf, catLabel, query, facets, related, forYou, complements } from './catalog.js';
import { calm, reveal, petals } from './motion.js';
import { cart, wishlist, recent, customer, searches } from './store.js';
import { fmt, toast, go, setParams, openModal } from './ui.js';
import { card, grid, rail, priceHtml, buyBox, bindBuyBox, cartLines, totals, freeBar, lineHtml, bindLines, href, waLink, hasWa, zones, STATUS, getPromo } from './components.js';
import { placeOrder, getOrder, sendMessage, warmUp } from './orders.js';
import { CONFIG, STORE } from './config.js';

const view = () => $('#view');
const shopName = () => cat.settings.storeName || cat.site.name;
const title = (t) => (document.title = t ? `${t} · ${shopName()}` : `${shopName()} — ${cat.settings.tagline || 'Mode'}`);
const nl2p = (s) => esc(s || '').split(/\n{2,}/).map((b) => `<p>${b.replace(/\n/g, '<br>')}</p>`).join('');
const crumbs = (items) => `<nav class="crumbs" aria-label="Fil d'Ariane"><a href="#/">Accueil</a>${items.map(([l, h]) => (h ? ` / <a href="${h}">${esc(l)}</a>` : ` / <span>${esc(l)}</span>`)).join('')}</nav>`;

/* =========================== ACCUEIL =========================== */
const words = (t) => esc(t).split(/\s+/).map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`).join(' ');

/** Scène d'accueil : le fond prend la couleur de la pièce présentée. */
function stageHtml(s, items) {
  // les pièces les plus colorées ouvrent la scène
  const sat = (p) => { const n = parseInt((p.colors?.[0]?.hex || '#888888').slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255]; return Math.max(...c) - Math.min(...c); };
  items = [...items].sort((a, b) => sat(b) - sat(a));
  const slides = [...(s.hero?.image ? [{ src: media(s.hero.image), hex: getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() }] : []),
    ...items.map((p) => ({ p, src: productImages(p)[0], hex: p.colors?.[0]?.hex || '#c9a27e' }))].slice(0, 5);
  const other = cat.groups.slice(1).find((x) => cat.products.some((p) => groupOf(p.category) === x.id));
  return { slides, html: `<section class="stage" id="stage" style="--tint:${slides[0]?.hex || '#c9a27e'}">
    <div class="container stage-in">
      <div class="stage-txt">
        <span class="eyebrow">${esc(s.tagline || '')}</span>
        <h1>${words(s.hero?.title || 'La nouvelle collection')}</h1>
        <p>${esc(s.hero?.subtitle || '')}</p>
        <div class="hero-cta"><a href="#/boutique?sort=nouveautes" class="btn btn-dark btn-lg">${esc(s.hero?.cta || 'Découvrir')}</a><a href="#/decouvrir" class="btn btn-line btn-lg">Faire défiler les modèles</a></div>
        <ul class="hero-points"><li>${I.truck} ${zones()}</li><li>${I.cash} Paiement à la livraison</li>${other ? `<li><a href="#/boutique?group=${other.id}">${esc(other.title || other.label)} ${I.chevron}</a></li>` : ''}</ul>
      </div>
      <div class="stage-vis" id="stageVis">
        <div class="stage-arch"></div>
        ${slides.map((x, i) => `<figure class="stage-f ${i ? '' : 'on'}" data-s="${i}">${x.p ? `<a href="${href(x.p)}" tabindex="${i ? -1 : 0}" aria-label="${esc(x.p.name)}">` : ''}<img src="${x.src}" alt="${x.p ? esc(x.p.name) : ''}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>${x.p ? '</a>' : ''}</figure>`).join('')}
        <a class="stage-tag" id="stageTag" href="#/boutique"></a>
        ${slides.length > 1 ? `<div class="stage-nav"><button class="stage-pause" id="stagePause" aria-label="Mettre en pause"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path class="p1" d="M7 5h4v14H7zM13 5h4v14h-4z"/><path class="p2" d="M8 5l11 7-11 7z"/></svg></button>${slides.map((x, i) => `<button class="stage-dot ${i ? '' : 'on'}" data-go="${i}" aria-label="Modèle ${i + 1}" style="--c:${x.hex}"><i></i></button>`).join('')}</div>` : ''}
      </div>
    </div></section>` };
}
function bindStage(slides) {
  const st = $('#stage'), vis = $('#stageVis'), tag = $('#stageTag');
  const N = slides.length;
  // Au doigt, rien ne défile tout seul : on ne peut pas survoler pour arrêter. Un geste choisit le modèle.
  let cur = 0, timer = null, stopped = calm() || matchMedia('(hover: none)').matches, hover = false, seen = true;
  const show = (i) => {
    cur = (i + N) % N;
    const x = slides[cur];
    st.style.setProperty('--tint', x.hex);
    $$('.stage-f', vis).forEach((f, j) => {
      f.classList.toggle('on', j === cur);
      f.classList.toggle('next', j === (cur + 1) % N && N > 2);
      f.classList.toggle('prev', j === (cur - 1 + N) % N && N > 1);
      const a = f.querySelector('a'); if (a) a.tabIndex = j === cur ? 0 : -1;
    });
    $$('.stage-dot', vis).forEach((d, j) => { d.classList.remove('on'); void d.offsetWidth; d.classList.toggle('on', j === cur); });
    tag.hidden = !x.p;
    if (x.p) { tag.href = href(x.p); tag.innerHTML = `<b>${esc(x.p.name)}</b><span>${fmt(x.p.price)}</span>${I.chevron}`; }
    plan();
  };
  const plan = () => {
    clearTimeout(timer);
    const run = !stopped && !hover && seen && !document.hidden && N > 1;
    st.classList.toggle('run', run);
    if (run) timer = setTimeout(() => show(cur + 1), 5000);
  };
  const pause = $('#stagePause');
  const drawPause = () => { pause?.classList.toggle('is-off', stopped); pause?.setAttribute('aria-label', stopped ? 'Reprendre' : 'Mettre en pause'); };
  pause?.addEventListener('click', () => { stopped = !stopped; drawPause(); plan(); });
  vis.addEventListener('click', (e) => {
    const d = e.target.closest('[data-go]'); if (d) { stopped = true; drawPause(); return show(Number(d.dataset.go)); }
    const f = e.target.closest('.stage-f:not(.on)'); if (f) { e.preventDefault(); stopped = true; drawPause(); show(Number(f.dataset.s)); }
  });
  vis.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hover = true; plan(); } });
  vis.addEventListener('pointerleave', () => { hover = false; plan(); vis.style.setProperty('--px', 0); vis.style.setProperty('--py', 0); });
  if (!calm()) vis.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = vis.getBoundingClientRect();
    vis.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    vis.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  });
  let x0 = null;
  vis.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; vis.classList.add('drag'); }, { passive: true });
  vis.addEventListener('touchmove', (e) => { vis.style.setProperty('--px', ((e.touches[0].clientX - x0) / 32).toFixed(2)); }, { passive: true }); // la pièce suit le doigt
  vis.addEventListener('touchcancel', () => { vis.classList.remove('drag'); vis.style.setProperty('--px', 0); }, { passive: true });
  vis.addEventListener('touchend', (e) => { vis.classList.remove('drag'); vis.style.setProperty('--px', 0); const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) show(cur + (d < 0 ? 1 : -1)); }, { passive: true });
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; plan(); });
  io.observe(st);
  document.addEventListener('visibilitychange', plan);
  drawPause(); show(0);
  return () => { clearTimeout(timer); io.disconnect(); document.removeEventListener('visibilitychange', plan); };
}

export function home() {
  title();
  const s = cat.settings;
  const main = mainGroup();
  const P = cat.products.filter((p) => p._stock > 0);
  const feat = P.filter((p) => p.featured && groupOf(p.category) === main);
  const maxDisc = Math.max(0, ...P.map((p) => p._disc));
  const rec = recent.ids.map((id) => cat.byId.get(id)).filter(Boolean).slice(0, 8);
  // Chaque modèle n'apparaît qu'une fois : descendre dans la page montre toujours du nouveau
  const shown = new Set();
  const take = (l, n = 8, min = 4) => { const r = l.filter((p) => !shown.has(p.id)).slice(0, n); if (r.length < min) return []; r.forEach((p) => shown.add(p.id)); return r; };
  const mine = take(forYou(recent.ids, wishlist.ids));
  const news = take([...P].sort((a, b) => b.createdAt - a.createdAt), 8, 1);
  const picks = take(feat);
  const best = take(P.filter((p) => p.sold > 0).sort((a, b) => b.sold - a.sold));
  const lines = cartLines().filter((l) => !l.out);
  // Trois modèles par tuile : la catégorie se montre au lieu de se décrire
  const tile = (c) => {
    const ps = cat.products.filter((p) => p.category === c.id);
    const imgs = [...new Set([...(c.image ? [media(c.image)] : []), ...ps.slice(0, 3).map((p) => productImages(p)[0])])].slice(0, 3);
    if (!imgs.length) imgs.push(productImages({ category: c.id })[0]);
    return `<a href="#/boutique?cat=${c.id}" class="cat-tile n${imgs.length}">${imgs.map((src) => `<img src="${src}" alt="" loading="lazy">`).join('')}<span><b>${esc(catLabel(c))}</b><small>${ps.length} modèle${ps.length > 1 ? 's' : ''}</small></span></a>`;
  };
  const { slides, html } = stageHtml(s, feat.length ? feat : P);

  view().innerHTML = `${html}
  ${lines.length ? `<div class="container"><a href="#/panier" class="resume"><span class="resume-imgs">${lines.slice(0, 3).map((l) => `<img src="${l.img}" alt="">`).join('')}</span><span><b>Votre panier vous attend</b><small>${lines.length} article${lines.length > 1 ? 's' : ''} · ${fmt(totals({ lines }).subtotal)}</small></span><em>Reprendre ${I.chevron}</em></a></div>` : ''}

  <section class="section"><div class="container">
    <div class="sec-head" data-reveal><div><h2>Par où commencer ?</h2></div><a href="#/boutique" class="link-more">Toute la boutique ${I.chevron}</a></div>
    <div class="cats">${catsOf(main).map(tile).join('')}</div>
  </div></section>

  ${mine.length ? rail('Choisis pour vous', mine, null, "D'après les modèles que vous avez regardés") : ''}
  ${rail('Nouveautés', news, '#/boutique?sort=nouveautes', 'Les dernières pièces arrivées en boutique')}

  ${picks.length ? `<section class="section"><div class="container"><div class="sec-head" data-reveal><div><h2>Coups de cœur</h2><p>Notre sélection du moment</p></div></div>${grid(picks)}</div></section>` : ''}

  ${maxDisc ? `<section class="section"><div class="container"><a href="#/boutique?promo=1" class="promo-band" data-reveal><div><h2>Jusqu'à -${maxDisc}% sur une sélection</h2><p>Dans la limite des stocks disponibles</p></div><span class="btn btn-light">Voir les promos ${I.chevron}</span></a></div></section>` : ''}

  ${cat.groups.slice(1).map((gr) => {
    const kids = take(P.filter((p) => groupOf(p.category) === gr.id), 4, 1);
    return kids.length ? `<section class="section"><div class="container"><div class="kids-space" data-reveal>
    <div class="kids-txt"><h2>${esc(gr.label)}</h2><p>${esc(gr.text || '')}</p>
      <div class="chips">${catsOf(gr.id).map((c) => `<a href="#/boutique?cat=${c.id}" class="chip">${esc(catLabel(c))}</a>`).join('')}</div>
      <a href="#/boutique?group=${gr.id}" class="btn btn-dark">${esc(gr.title || gr.label)}</a></div>
    <div class="grid grid-4 kids-grid">${kids.map(card).join('')}</div></div></div></section>` : '';
  }).join('')}

  ${best.length ? rail('Meilleures ventes', best, '#/boutique?sort=populaires', `Les ${g('favorites de nos clientes', 'favoris de nos clients')}`) : ''}

  <section class="section"><div class="container"><div class="trust" data-reveal>
    <div>${I.truck}<b>${zones()}</b><span>${esc(s.deliveryDelay || '24 à 72 h')}${s.freeShippingThreshold ? ` · offerte dès ${fmt(s.freeShippingThreshold)}` : ''}</span></div>
    <div>${I.cash}<b>Paiement à la livraison</b><span>Vous payez en espèces à réception</span></div>
    <div>${I.refresh}<b>Échange sous 7 jours</b><span><a href="#/page/retours">Voir les conditions</a></span></div>
    ${hasWa() ? `<div>${I.whatsapp}<b>Conseil sur WhatsApp</b><span><a href="${waLink('Bonjour, je voudrais un conseil.')}" target="_blank" rel="noopener">Écrire maintenant</a></span></div>` : `<div>${I.mail}<b>Une question ?</b><span><a href="#/contact">Nous écrire</a></span></div>`}
  </div></div></section>

  ${rec.length && !mine.length ? rail('Vus récemment', rec) : ''}`;
  return { destroy: slides.length ? bindStage(slides) : undefined };
}

/* =========================== DÉCOUVRIR =========================== */
/** Un modèle par écran, plein cadre, teinté de sa couleur. Les modèles déjà vus passent en dernier. */
export function discover(ctx) {
  title('Découvrir');
  document.body.classList.add('immersive');
  const grp = ctx.params.group || '';
  const seen = new Set(recent.ids);
  const fav = forYou(recent.ids, wishlist.ids, 60).map((p) => p.id);
  const rank = (p) => (seen.has(p.id) ? -5 : 0) + (fav.includes(p.id) ? 2 - fav.indexOf(p.id) / 30 : 0) + (p.featured ? 1 : 0) + (p.isNew ? 1 : 0) + Math.min(1, (p.sold || 0) / 100) + (p._disc ? 0.4 : 0);
  const sorted = cat.products.filter((p) => p._stock > 0 && (!grp || groupOf(p.category) === grp)).sort((a, b) => rank(b) - rank(a));
  // on évite deux modèles de la même catégorie à la suite
  const list = [];
  while (sorted.length) { const last = list[list.length - 1]; const i = Math.max(0, sorted.slice(0, 8).findIndex((p) => p.category !== last?.category)); list.push(sorted.splice(i, 1)[0]); }
  view().innerHTML = `<div class="deck-top">${cat.groups.length > 1 ? `<div class="chips"><a href="#/decouvrir" class="chip ${grp ? '' : 'on'}">Tout</a>${cat.groups.map((x) => `<a href="#/decouvrir?group=${x.id}" class="chip ${grp === x.id ? 'on' : ''}">${esc(x.label)}</a>`).join('')}</div>` : ''}<span id="deckN" aria-live="off"></span></div>
  <div class="deck" id="deck" tabindex="0" aria-label="Modèles à faire défiler">${list.map((p, i) => `<article class="deck-item" data-id="${p.id}" data-n="${i + 1}" style="--tint:${p.colors?.[0]?.hex || '#c9a27e'}">
      <a class="deck-img" href="${href(p)}"><img src="${productImages(p)[0]}" alt="${esc(p.name)}" ${i > 1 ? 'loading="lazy"' : ''}></a>
      <div class="deck-info"><span class="card-cat">${esc(catLabel(cat.cats.get(p.category)))}</span><h2><a href="${href(p)}">${esc(p.name)}</a></h2>${priceHtml(p, true)}
        ${(p.colors || []).length > 1 ? `<div class="swatches">${p.colors.map((c, j) => `<button class="sw ${j ? '' : 'on'}" data-dc="${j}" style="--c:${c.hex}" aria-label="${esc(c.name)}" title="${esc(c.name)}"></button>`).join('')}</div>` : ''}
        ${p._stock <= 3 ? `<p class="warn">Plus que ${p._stock} en stock</p>` : ''}
        <div class="deck-act"><button class="btn btn-dark btn-lg btn-grow" data-quick="${p.id}">${I.bag} Ajouter au panier</button><button class="icon-btn round ${wishlist.has(p.id) ? 'on' : ''} card-heart" data-wish="${p.id}" aria-label="Favoris">${wishlist.has(p.id) ? I.heartFill : I.heart}</button></div></div>
    </article>`).join('')}
    <article class="deck-item deck-end"><div class="deck-info"><h2>Vous avez fait le tour</h2><p>Retrouvez vos coups de cœur dans vos favoris.</p><div class="deck-act"><a class="btn btn-dark btn-lg" href="#/favoris">Mes favoris</a><a class="btn btn-ghost btn-lg" href="#/boutique">Toute la boutique</a></div></div></article></div>`;
  const deck = $('#deck');
  const io = new IntersectionObserver((en) => en.forEach((e) => {
    e.target.classList.toggle('on', e.isIntersecting);
    if (e.isIntersecting) $('#deckN').textContent = e.target.dataset.n ? `${e.target.dataset.n} / ${list.length}` : '';
  }), { root: deck, threshold: 0.55 });
  $$('.deck-item', deck).forEach((d) => io.observe(d));
  deck.addEventListener('click', (e) => {
    const b = e.target.closest('[data-dc]'); if (!b) return;
    const it = b.closest('.deck-item'), p = cat.byId.get(it.dataset.id), i = Number(b.dataset.dc);
    $$('.sw', it).forEach((x) => x.classList.toggle('on', x === b));
    it.style.setProperty('--tint', p.colors[i].hex);
    const k = imageForColor(p, i); if (k >= 0) $('.deck-img img', it).src = productImages(p)[k];
  });
  deck.focus({ preventScroll: true });
  return { destroy: () => { io.disconnect(); document.body.classList.remove('immersive'); } };
}

/* =========================== BOUTIQUE =========================== */
const SORTS = [['pertinence', 'Pertinence'], ['nouveautes', 'Nouveautés'], ['populaires', 'Meilleures ventes'], ['prix-asc', 'Prix croissant'], ['prix-desc', 'Prix décroissant'], ['remises', 'Plus fortes remises'], ['az', 'Nom A → Z']];

export function shop(ctx) {
  let shown = CONFIG.pageSize;
  let io;
  view().innerHTML = `<div class="container shop">
    <div class="shop-head" id="shopHead"></div>
    <div class="shop-layout">
      <aside class="filters" id="filters" aria-label="Filtres"></aside>
      <div class="shop-main">
        <div class="toolbar">
          <button class="btn btn-ghost btn-sm only-mobile" id="openFilters">${I.filter} Filtres <span class="fcount" id="fcount"></span></button>
          <span class="muted" id="resCount"></span>
          <label class="sort">Trier par <select id="sortSel">${SORTS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
        </div>
        <div class="active-filters" id="activeF"></div>
        <div id="results"></div>
        <div id="more" class="more"></div>
      </div>
    </div></div>`;

  const params = () => ({ ...ctx.params });
  const upd = (patch) => setParams({ ...ctx.params, ...patch });
  const toggleIn = (key, val) => {
    const set = new Set((ctx.params[key] || '').split(',').filter(Boolean));
    set.has(val) ? set.delete(val) : set.add(val);
    upd({ [key]: [...set].join(',') });
  };

  function renderAll() {
    const f = params();
    const list = query(f);
    // facettes calculées sur la sélection catégorie/groupe/recherche
    const base = query({ q: f.q, cat: f.cat, group: f.group });
    const fc = facets(base);
    const allFc = facets(query({ q: f.q, group: f.group }));
    const c = f.cat && !f.cat.includes(',') ? cat.cats.get(f.cat) : null;
    const gr = f.group ? cat.groups.find((x) => x.id === f.group) : null;
    const h = f.q ? `Résultats pour « ${esc(f.q)} »` : c ? esc(c.name) : gr ? esc(gr.title || gr.label) : f.promo ? 'Promotions' : f.new ? 'Nouveautés' : 'Toute la boutique';
    title(f.q ? `Recherche : ${f.q}` : c ? c.name : 'Boutique');
    const groupCats = f.group ? catsOf(f.group) : [...cat.cats.values()];
    $('#shopHead').innerHTML = `${crumbs([['Boutique', f.cat || f.q || f.group ? '#/boutique' : null], ...(c || f.q || f.group ? [[c ? c.name : f.q ? 'Recherche' : gr?.label || '']] : [])])}
      <h1>${h}</h1>${c?.description ? `<p class="muted">${esc(c.description)}</p>` : ''}
      <div class="chips scroll">${!f.group ? `<a href="#/boutique${f.q ? '?q=' + encodeURIComponent(f.q) : ''}" class="chip ${!f.cat ? 'on' : ''}">Tout</a>` : `<a href="#/boutique?group=${esc(f.group)}" class="chip ${!f.cat ? 'on' : ''}">Tout ${esc(gr?.label || '')}</a>`}${groupCats.map((x) => `<button class="chip ${f.cat === x.id ? 'on' : ''}" data-chipcat="${x.id}">${esc(x.name)}</button>`).join('')}</div>`;

    const nF = ['size', 'color', 'min', 'max', 'promo', 'stock', 'new'].reduce((a, k) => a + (f[k] ? (['size', 'color'].includes(k) ? f[k].split(',').length : 1) : 0), 0) + (f.cat ? f.cat.split(',').length : 0);
    $('#fcount').textContent = nF ? nF : '';
    const sel = (k, v) => (f[k] || '').split(',').includes(v);
    $('#filters').innerHTML = `<div class="filters-head only-mobile"><h3>Filtres</h3><button class="icon-btn" data-closef aria-label="Fermer">${I.close}</button></div>
      <div class="filters-body">
      <div class="fgroup"><label class="search-inline">${I.search}<input type="search" id="shopQ" placeholder="Rechercher un article…" value="${esc(f.q || '')}"></label></div>
      <details class="fgroup" open><summary>Catégories</summary>${groupCats.map((x) => `<label class="check"><input type="checkbox" data-fcat="${x.id}" ${sel('cat', x.id) ? 'checked' : ''}><span>${esc(x.name)}</span><em>${allFc.cats.get(x.id) || 0}</em></label>`).join('')}</details>
      ${fc.sizes.length ? `<details class="fgroup" open><summary>Tailles</summary><div class="fsizes">${fc.sizes.map((s) => `<button class="sz sm ${sel('size', s) ? 'on' : ''}" data-fsize="${esc(s)}">${esc(s)}</button>`).join('')}</div></details>` : ''}
      ${fc.colors.length ? `<details class="fgroup" open><summary>Couleurs</summary><div class="fcolors">${fc.colors.map(([n, hex]) => `<button class="fcolor ${sel('color', n) ? 'on' : ''}" data-fcolor="${esc(n)}"><i style="background:${hex}"></i>${esc(n)}</button>`).join('')}</div></details>` : ''}
      <details class="fgroup" open><summary>Prix (${CONFIG.currency})</summary>
        <div class="price-range"><input type="number" inputmode="numeric" id="pmin" placeholder="${fc.min}" value="${esc(f.min || '')}" min="0"><span>—</span><input type="number" inputmode="numeric" id="pmax" placeholder="${fc.max}" value="${esc(f.max || '')}" min="0"></div>
        <div class="chips small">${[[0, 2000], [2000, 5000], [5000, 8000], [8000, 0]].map(([a, b]) => `<button class="chip ${String(f.min || '') === String(a || '') && String(f.max || '') === String(b || '') ? 'on' : ''}" data-prange="${a}-${b}">${b ? (a ? `${a / 1000}k – ${b / 1000}k` : `< ${b / 1000}k`) : `> ${a / 1000}k`}</button>`).join('')}</div></details>
      <details class="fgroup" open><summary>Affiner</summary>
        <label class="switch"><input type="checkbox" data-fbool="stock" ${f.stock ? 'checked' : ''}><span></span>En stock uniquement</label>
        <label class="switch"><input type="checkbox" data-fbool="promo" ${f.promo ? 'checked' : ''}><span></span>En promotion</label>
        <label class="switch"><input type="checkbox" data-fbool="new" ${f.new ? 'checked' : ''}><span></span>Nouveautés</label></details>
      </div>
      <div class="filters-foot only-mobile"><button class="btn btn-ghost" data-clear>Effacer</button><button class="btn btn-dark" data-closef>Voir ${list.length} article${list.length > 1 ? 's' : ''}</button></div>`;

    const pills = [];
    if (f.q) pills.push(['q', null, `« ${f.q} »`]);
    (f.cat || '').split(',').filter(Boolean).forEach((v) => pills.push(['cat', v, cat.cats.get(v)?.name || v]));
    (f.size || '').split(',').filter(Boolean).forEach((v) => pills.push(['size', v, 'Taille ' + v]));
    (f.color || '').split(',').filter(Boolean).forEach((v) => pills.push(['color', v, v]));
    if (f.min || f.max) pills.push(['price', null, `${f.min || 0} – ${f.max || '∞'} ${CONFIG.currency}`]);
    if (f.stock) pills.push(['stock', null, 'En stock']);
    if (f.promo) pills.push(['promo', null, 'Promotions']);
    if (f.new) pills.push(['new', null, 'Nouveautés']);
    if (f.group) pills.push(['group', null, gr?.label || f.group]);
    $('#activeF').innerHTML = pills.length ? pills.map(([k, v, l]) => `<button class="pill" data-rm="${k}" data-v="${esc(v || '')}">${esc(l)} ${I.close}</button>`).join('') + `<button class="pill-clear" data-clear>Tout effacer</button>` : '';
    $('#sortSel').value = f.sort || (f.q ? 'pertinence' : 'nouveautes');
    $('#resCount').textContent = `${list.length} article${list.length > 1 ? 's' : ''}`;
    renderResults(list);
  }

  function renderResults(list, keep = false) {
    const r = $('#results');
    if (!list.length) {
      const sugg = query({ sort: 'populaires' }).slice(0, 4);
      r.innerHTML = `<div class="empty big">${I.search}<h3>Aucun article ne correspond</h3><p>Essayez d'autres mots-clés ou retirez quelques filtres.</p><button class="btn btn-dark" data-clear>Réinitialiser les filtres</button></div><h3 class="mt">Nos meilleures ventes</h3>${grid(sugg)}`;
      $('#more').innerHTML = '';
      return;
    }
    // « Afficher plus » ajoute à la suite, sans redessiner ce qui est déjà à l'écran
    const have = keep ? r.querySelectorAll('.grid > .card').length : 0;
    if (have && have < shown) r.querySelector('.grid').insertAdjacentHTML('beforeend', list.slice(have, shown).map(card).join(''));
    else r.innerHTML = grid(list.slice(0, shown));
    reveal(r);
    const rest = list.length - shown;
    $('#more').innerHTML = rest > 0 ? `<p class="muted">${shown} sur ${list.length} articles</p><div class="bar"><i style="width:${(shown / list.length) * 100}%"></i></div><button class="btn btn-ghost" id="loadMore">Afficher plus</button>` : '';
    io?.disconnect();
    if (rest > 0 && 'IntersectionObserver' in window) {
      io = new IntersectionObserver((en) => { if (en[0].isIntersecting) { shown += CONFIG.pageSize; renderResults(list, true); } }, { rootMargin: '600px' });
      io.observe($('#more'));
    }
    $('#loadMore')?.addEventListener('click', () => { shown += CONFIG.pageSize; renderResults(list, true); });
  }

  const root = view();
  const ac = new AbortController(); // #view survit aux changements de page : ses écouteurs doivent être retirés
  root.addEventListener('click', (e) => {
    const t = e.target;
    const cc = t.closest('[data-chipcat]');
    if (cc) return upd({ cat: ctx.params.cat === cc.dataset.chipcat ? '' : cc.dataset.chipcat });
    const fs = t.closest('[data-fsize]'); if (fs) return toggleIn('size', fs.dataset.fsize);
    const fcl = t.closest('[data-fcolor]'); if (fcl) return toggleIn('color', fcl.dataset.fcolor);
    const pr = t.closest('[data-prange]');
    if (pr) { const [a, b] = pr.dataset.prange.split('-'); const same = String(ctx.params.min || '') === (a === '0' ? '' : a) && String(ctx.params.max || '') === (b === '0' ? '' : b); return upd(same ? { min: '', max: '' } : { min: a === '0' ? '' : a, max: b === '0' ? '' : b }); }
    const rm = t.closest('[data-rm]');
    if (rm) {
      const k = rm.dataset.rm, v = rm.dataset.v;
      if (k === 'price') return upd({ min: '', max: '' });
      if (v) return toggleIn(k, v);
      return upd({ [k]: '' });
    }
    if (t.closest('[data-clear]')) { shown = CONFIG.pageSize; return setParams(ctx.params.group ? { group: ctx.params.group } : {}); }
    if (t.closest('#openFilters')) { $('#filters').classList.add('open'); document.body.classList.add('lock'); }
    if (t.closest('[data-closef]')) { $('#filters').classList.remove('open'); document.body.classList.remove('lock'); }
  }, { signal: ac.signal });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'sortSel') upd({ sort: t.value });
    if (t.dataset.fcat) toggleIn('cat', t.dataset.fcat);
    if (t.dataset.fbool) upd({ [t.dataset.fbool]: t.checked ? '1' : '' });
    if (t.id === 'pmin' || t.id === 'pmax') upd({ min: $('#pmin').value, max: $('#pmax').value });
  }, { signal: ac.signal });
  const onQ = debounce((v) => { shown = CONFIG.pageSize; upd({ q: v.trim() }); if (v.trim()) searches.push(v); }, 350);
  root.addEventListener('input', (e) => { if (e.target.id === 'shopQ') onQ(e.target.value); }, { signal: ac.signal });

  renderAll();
  return {
    update(c) {
      const hadFocus = document.activeElement?.id;
      const caret = document.activeElement?.selectionStart;
      const mobileOpen = $('#filters').classList.contains('open');
      ctx = c; shown = CONFIG.pageSize;
      renderAll();
      if (mobileOpen) $('#filters').classList.add('open');
      if (hadFocus === 'shopQ' || hadFocus === 'pmin' || hadFocus === 'pmax') { const el = $('#' + hadFocus); el?.focus(); try { el.setSelectionRange(caret, caret); } catch {} }
    },
    destroy() { ac.abort(); io?.disconnect(); document.body.classList.remove('lock'); },
  };
}

/* =========================== PRODUIT =========================== */
export function product(ctx) {
  const p = cat.bySlug.get(decodeURIComponent(ctx.m[1])) || cat.byId.get(decodeURIComponent(ctx.m[1]));
  if (!p) return notFound();
  title(p.name);
  recent.push(p.id);
  const c = cat.cats.get(p.category);
  const imgs = productImages(p);
  const s = cat.settings;
  const rel = related(p);
  const look = complements([p.id], 8);
  const rec = recent.ids.filter((id) => id !== p.id).map((id) => cat.byId.get(id)).filter(Boolean).slice(0, 8);

  // Page de partage publiée par l'admin : WhatsApp et Facebook y lisent la photo et le prix
  const share = cat.data.via === 'github' && p.images?.length ? new URL(`p/${STORE === 'main' ? '' : STORE + '-'}${p.slug}.html`, location.href).href : location.href;

  view().innerHTML = `<div class="container">
    ${crumbs([[c?.name || 'Boutique', `#/boutique?cat=${p.category}`], [p.name]])}
    <div class="pdp" style="--tint:${p.colors?.[0]?.hex || '#c9a27e'}">
      <div class="gallery">
        <div class="g-thumbs">${imgs.map((src, i) => `<button class="${i === 0 ? 'on' : ''}" data-gi="${i}" aria-label="Image ${i + 1}"><img src="${src}" alt=""></button>`).join('')}</div>
        <div class="g-main">
          <div class="g-track" id="gTrack">${imgs.map((src, i) => `<img src="${src}" alt="${esc(p.name)} — vue ${i + 1}" data-zoom="${i}" ${i ? 'loading="lazy"' : ''}>`).join('')}</div>
          <div class="badges">${p._disc ? `<span class="b b-sale">-${p._disc}%</span>` : ''}${p.isNew ? '<span class="b b-new">Nouveau</span>' : ''}</div>
          <div class="g-dots">${imgs.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>
        </div>
      </div>
      <div class="pdp-info">
        <a href="#/boutique?cat=${p.category}" class="card-cat">${esc(c?.name || '')}</a>
        <h1>${esc(p.name)}</h1>
        ${priceHtml(p, true)}
        ${p._disc ? `<p class="save">Vous économisez ${fmt(p.oldPrice - p.price)}</p>` : ''}
        ${buyBox(p)}
        <ul class="perks">
          <li>${I.truck}<span>Livraison <b>${esc(s.deliveryDelay || '24 à 72 h')}</b> après confirmation${s.freeShippingThreshold ? ` · offerte dès ${fmt(s.freeShippingThreshold)}` : ''}</span></li>
          <li>${I.cash}<span>Paiement <b>à la livraison</b> en espèces</span></li>
          <li>${I.refresh}<span>Échange sous <b>7 jours</b> · <a href="#/page/retours">conditions</a></span></li>
        </ul>
        <div class="acc">
          <details open><summary>Description</summary><div>${nl2p(p.description)}${p.sku ? `<p class="muted small">Réf. ${esc(p.sku)}</p>` : ''}</div></details>
          ${p.material || p.care ? `<details><summary>Matière & entretien</summary><div>${p.material ? `<p><b>Matière :</b> ${esc(p.material)}</p>` : ''}${p.care ? `<p><b>Entretien :</b> ${esc(p.care)}</p>` : ''}</div></details>` : ''}
          <details><summary>Livraison & retours</summary><div>${nl2p(s.pages?.livraison?.split('\n\n').slice(0, 2).join('\n\n'))}<p><a href="#/page/retours">Politique d'échange →</a></p></div></details>
          <details><summary>Guide des tailles</summary><div>${nl2p(s.pages?.['guide-tailles'])}</div></details>
        </div>
        <div class="share"><span>Partager :</span>
          <a class="icon-btn round" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(p.name + ' · ' + fmt(p.price) + ' ' + share)}" aria-label="WhatsApp">${I.whatsapp}</a>
          <a class="icon-btn round" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(share)}" aria-label="Facebook">${I.fb}</a>
          <button class="icon-btn round" id="copyLink" aria-label="Copier le lien">${I.share}</button>
          <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="${waLink(`Bonjour, je suis ${g('intéressée', 'intéressé')} par « ${p.name} » (${fmt(p.price)}). ${location.href}`)}">${I.whatsapp} Une question ?</a>
        </div>
      </div>
    </div></div>
    ${look.length ? rail('Pour compléter la tenue', look) : ''}
    ${rail('Vous aimerez aussi', rel)}
    ${rec.length ? rail('Vus récemment', rec) : ''}
    <div class="sticky-buy" id="stickyBuy"><div><b>${esc(p.name)}</b>${priceHtml(p)}</div><button class="btn btn-dark" id="stickyBtn" ${p._stock ? '' : 'disabled'}>${p._stock ? 'Ajouter' : 'Épuisé'}</button></div>`;

  const track = $('#gTrack');
  const setActive = (i) => {
    $$('.g-thumbs button').forEach((b, j) => b.classList.toggle('on', i === j));
    $$('.g-dots i').forEach((b, j) => b.classList.toggle('on', i === j));
  };
  const goImg = (i) => { track.scrollTo({ left: track.clientWidth * i, behavior: 'smooth' }); setActive(i); };
  track.addEventListener('scroll', debounce(() => setActive(Math.round(track.scrollLeft / track.clientWidth)), 60));
  $$('.g-thumbs button').forEach((b) => b.addEventListener('click', () => goImg(Number(b.dataset.gi))));
  track.addEventListener('click', (e) => {
    const im = e.target.closest('[data-zoom]');
    if (im) openModal(`<div class="lightbox"><img src="${im.src}" alt=""></div>`, null, 'modal-full');
  });
  const info = $('.pdp');
  bindBuyBox(view(), p, { onColor: (i) => { const k = imageForColor(p, i); if (k >= 0 && k < imgs.length) goImg(k); info.style.setProperty('--tint', p.colors[i].hex); } });
  $('#copyLink').addEventListener('click', async () => { try { await navigator.clipboard.writeText(share); toast('Lien copié'); } catch { toast('Copie impossible', { type: 'err' }); } });
  const sb = $('#stickyBuy');
  const addBtn = $('.buybox [data-add]');
  const io = new IntersectionObserver(([e]) => sb.classList.toggle('show', !e.isIntersecting && e.boundingClientRect.top < 0));
  io.observe(addBtn);
  $('#stickyBtn').addEventListener('click', () => { addBtn.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => addBtn.click(), 400); });
  return { destroy: () => io.disconnect() };
}

export function quickView(p) {
  const imgs = productImages(p);
  openModal(`<div class="qv"><div class="qv-img"><img src="${imgs[0]}" alt="" id="qvImg"></div><div class="qv-info"><span class="card-cat">${esc(cat.cats.get(p.category)?.name || '')}</span><h3>${esc(p.name)}</h3>${priceHtml(p, true)}${buyBox(p)}<a href="${href(p)}" class="link-more" data-close>Voir la fiche complète ${I.chevron}</a></div></div>`, (box) => {
    bindBuyBox(box, p, { onColor: (i) => { const k = imageForColor(p, i); if (k >= 0) $('#qvImg').src = imgs[k] || imgs[0]; }, onAdded: () => $('#modal [data-close]')?.click() });
  });
}

/* =========================== PANIER =========================== */
export function cartPage() {
  title('Panier');
  const draw = () => {
    const lines = cartLines();
    const t = totals({ lines });
    const ids = new Set(lines.map((l) => l.productId));
    const upsell = query({ sort: 'populaires', stock: 1 }).filter((p) => !ids.has(p.id) && p.price < 3000).slice(0, 4);
    const promo = getPromo();
    view().innerHTML = `<div class="container narrow-top">${crumbs([['Panier']])}<h1>Mon panier</h1>
    ${lines.length ? `<div class="cart-layout"><div><div class="lines big" id="lines">${lines.map((l) => lineHtml(l)).join('')}</div><a href="#/boutique" class="link-more">${I.chevronL} Continuer mes achats</a></div>
      <aside class="summary card-box"><h3>Récapitulatif</h3>${freeBar(t)}
        ${promoBox(promo, t)}
        <div class="row"><span>Sous-total (${t.count})</span><b>${fmt(t.subtotal)}</b></div>
        ${t.discount ? `<div class="row accent"><span>Code ${esc(promo.code)}</span><b>-${fmt(t.discount)}</b></div>` : ''}
        <div class="row"><span>Livraison</span><span class="muted">${t.free ? 'Offerte' : "Selon la wilaya"}</span></div>
        <div class="row total"><span>Total</span><b>${fmt(t.subtotal - t.discount)}</b></div>
        <a href="#/commande" class="btn btn-dark btn-block btn-lg">Passer la commande</a>
        <p class="muted small center">${I.shield} Paiement à la livraison · aucune carte requise</p>
      </aside></div>
      ${upsell.length ? `<section class="section"><h3>Complétez votre look</h3>${grid(upsell, 'grid-4')}</section>` : ''}`
      : `<div class="empty big">${I.bag}<h3>Votre panier est vide</h3><p>Il n'attend que vous ! Découvrez nos nouveautés.</p><a href="#/boutique" class="btn btn-dark">Découvrir la boutique</a></div>${rail('Meilleures ventes', query({ sort: 'populaires', stock: 1 }).slice(0, 10))}`}</div>`;
    if (lines.length) { bindLines($('#lines')); bindPromo(view(), draw); }
  };
  draw();
  const off = () => draw();
  window.addEventListener('bv-cart', off);
  return { destroy: () => window.removeEventListener('bv-cart', off) };
}

function promoBox(promo, t) {
  return `<div class="promo-box">${promo
    ? `<div class="promo-on ${t.promoOk ? '' : 'invalid'}">${I.tag}<div><b>${esc(promo.code)}</b><small>${t.promoOk ? esc(promo.label || 'Code appliqué') : `Minimum d'achat : ${fmt(promo.minTotal)}`}</small></div><button class="link" data-promo-rm>Retirer</button></div>`
    : `<form class="promo-form" data-promo><input name="code" placeholder="Code promo" autocomplete="off" aria-label="Code promo"><button class="btn btn-ghost btn-sm">Appliquer</button></form>`}</div>`;
}
function bindPromo(root, redraw) {
  root.querySelector('[data-promo]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = e.target.code.value.trim().toUpperCase();
    if (!code) return;
    const h = await promoHash(code);
    const pr = (cat.data.promos || []).find((x) => x.hash === h);
    if (!pr || (pr.expiresAt && pr.expiresAt < Date.now())) return toast('Code promo invalide ou expiré', { type: 'err' });
    writeLS('bv_promo', { ...pr, code });
    toast('Code promo appliqué');
    redraw();
  });
  root.querySelector('[data-promo-rm]')?.addEventListener('click', () => { delLS('bv_promo'); redraw(); });
}

/* =========================== COMMANDE =========================== */
export function checkout() {
  title('Commande');
  if (!cartLines().filter((l) => !l.out).length) {
    view().innerHTML = `<div class="container"><div class="empty big">${I.bag}<h3>Votre panier est vide</h3><a href="#/boutique" class="btn btn-dark">Découvrir la boutique</a></div></div>`;
    return;
  }
  document.body.classList.add('focus-mode');
  warmUp();
  let draft = {};
  try { draft = JSON.parse(sessionStorage.getItem('bv_draft')) || {}; } catch {}
  const saved = { type: 'home', ...customer.get(), ...draft };
  view().innerHTML = `<div class="container narrow-top">${crumbs([['Panier', '#/panier'], ['Commande']])}
  <div class="steps"><span class="done">1. Panier</span><span class="on">2. Livraison</span><span>3. Confirmation</span></div>
  <div class="checkout">
    <form id="coForm" novalidate class="card-box">
      <h2>Vos coordonnées</h2>
      <label class="field"><span>Prénom et nom *</span><input name="fullName" required maxlength="110" autocomplete="name" value="${esc(saved.fullName || [saved.firstName, saved.lastName].filter(Boolean).join(' '))}"></label>
      <label class="field"><span>Téléphone *</span><input name="phone" type="tel" inputmode="tel" required placeholder="05 / 06 / 07 XX XX XX XX" autocomplete="tel" value="${esc(saved.phone || '')}"><small>Nous vous appellerons pour confirmer la commande</small></label>
      <button type="button" class="link add-opt" data-opt="phone2" ${saved.phone2 ? 'hidden' : ''}>+ Ajouter un deuxième numéro</button>
      <label class="field" data-optf="phone2" ${saved.phone2 ? '' : 'hidden'}><span>Deuxième numéro <em>(facultatif)</em></span><input name="phone2" type="tel" inputmode="tel" value="${esc(saved.phone2 || '')}"></label>
      <h2>Livraison</h2>
      <div class="frow">
        <label class="field"><span>Wilaya *</span><select name="wilaya" required><option value="">Choisir…</option>${WILAYAS.filter((w) => feesFor(cat.settings, w.code).active !== false).map((w) => `<option value="${w.code}" ${Number(saved.wilaya) === w.code ? 'selected' : ''}>${String(w.code).padStart(2, '0')} - ${esc(w.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Commune *</span><select name="commune" required disabled><option value="">Choisissez d'abord la wilaya</option></select></label>
      </div>
      <div class="dtypes" id="dtypes"></div>
      <label class="field" id="addrField"><span>Adresse complète *</span><input name="address" autocomplete="street-address" placeholder="Rue, quartier, n° de bâtiment…" value="${esc(saved.address || '')}"></label>
      <button type="button" class="link add-opt" data-opt="notes" ${saved.notes ? 'hidden' : ''}>+ Ajouter une note pour le livreur</button>
      <label class="field" data-optf="notes" ${saved.notes ? '' : 'hidden'}><span>Note pour le livreur <em>(facultatif)</em></span><textarea name="notes" rows="2" placeholder="Ex : appeler avant de passer, disponible l'après-midi…">${esc(saved.notes || '')}</textarea></label>
      <label class="check"><input type="checkbox" name="remember" ${saved.fullName || saved.firstName ? 'checked' : ''}><span>Mémoriser mes informations sur cet appareil</span></label>
      <div class="pay-box">${I.cash}<div><b>Paiement à la livraison</b><small>Vous payez en espèces au livreur à la réception de votre colis.</small></div></div>
    </form>
    <aside class="summary card-box" id="coSum"></aside>
  </div></div><div class="pay-bar" id="payBar"></div>`;

  const form = $('#coForm');
  const state = { type: saved.type || 'home' };
  // Communes : un fichier du site, chargé seulement ici. S'il manque, on revient à la saisie libre.
  let communes = null, wantCommune = saved.commune || '';
  const drawCommunes = () => {
    const w = form.wilaya.value, old = form.commune, l = communes && w ? communesOf(communes, w) : [];
    if (communes === false) {
      if (old.tagName === 'SELECT') old.outerHTML = `<input name="commune" required maxlength="80" value="${esc(wantCommune)}">`;
      return;
    }
    old.disabled = !l.length;
    old.innerHTML = l.length ? `<option value="">Choisir…</option>${l.map((c) => `<option ${norm(c) === norm(wantCommune) ? 'selected' : ''}>${esc(c)}</option>`).join('')}` : `<option value="">${w ? 'Chargement…' : "Choisissez d'abord la wilaya"}</option>`;
  };
  fetch('data/communes.json').then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { communes = d; }).catch(() => { communes = false; }).finally(() => { if (form.isConnected) drawCommunes(); });
  const drawTypes = () => {
    const w = Number(form.wilaya.value);
    const f = w ? feesFor(cat.settings, w) : null;
    const t = totals({ lines: cartLines(), wilaya: w, type: 'home' });
    if (f && !(f.desk > 0) && state.type === 'desk') state.type = 'home';
    $('#dtypes').innerHTML = [['home', 'À domicile', 'Livré à votre adresse', f?.home], ['desk', 'Au bureau (Stop desk)', "Retrait à l'agence de livraison", f?.desk]]
      .map(([v, l, d, price]) => `<label class="dtype ${state.type === v ? 'on' : ''} ${f && v === 'desk' && !(price > 0) ? 'disabled' : ''}"><input type="radio" name="dtype" value="${v}" ${state.type === v ? 'checked' : ''} ${f && v === 'desk' && !(price > 0) ? 'disabled' : ''}><span class="radio"></span><span><b>${l}</b><small>${d}</small></span><em>${!f ? '—' : v === 'desk' && !(price > 0) ? 'Indisponible' : t.free ? '<s>' + fmt(price) + '</s> Offerte' : fmt(price)}</em></label>`).join('');
    $('#addrField').style.display = state.type === 'home' ? '' : 'none';
  };
  const drawSum = () => {
    const lines = cartLines();
    const promo = getPromo();
    const t = totals({ lines, wilaya: Number(form.wilaya.value), type: state.type });
    $('#coSum').innerHTML = `<h3>Votre commande <small>(${t.count})</small></h3>
      <div class="mini-lines">${lines.map((l) => `<div class="mini ${l.out ? 'is-out' : ''}"><span class="mini-img"><img src="${l.img}" alt=""><b>${l.qty}</b></span><span><b>${esc(l.p.name)}</b><small>${[l.color, l.size].filter(Boolean).map(esc).join(' · ')}${l.out ? ' — épuisé' : ''}</small></span><em>${fmt(l.price * l.qty)}</em></div>`).join('')}</div>
      ${promoBox(promo, t)}
      <div class="row"><span>Sous-total</span><b>${fmt(t.subtotal)}</b></div>
      ${t.discount ? `<div class="row accent"><span>Réduction (${esc(promo.code)})</span><b>-${fmt(t.discount)}</b></div>` : ''}
      <div class="row"><span>Livraison ${state.type === 'desk' ? '(bureau)' : '(domicile)'}</span><b>${t.shipping == null ? '<span class="muted">Choisir la wilaya</span>' : t.shipping === 0 ? 'Offerte' : fmt(t.shipping)}</b></div>
      <div class="row total"><span>Total à payer</span><b>${fmt(t.total)}</b></div>
      <button class="btn btn-dark btn-block btn-lg" id="placeBtn" form="coForm">Confirmer la commande</button>
      <p class="muted small center">${I.shield} En confirmant, vous acceptez nos <a href="#/page/conditions">conditions de vente</a>. Nous vous appelons avant l'envoi.</p>`;
    bindPromo($('#coSum'), drawSum);
    $('#placeBtn').addEventListener('click', (e) => { e.preventDefault(); submit(); });
    $('#payBar').innerHTML = `<div><small>${t.shipping == null ? 'Total hors livraison' : 'Total à payer'}</small><b>${fmt(t.total)}</b></div><button class="btn btn-dark btn-lg" id="payBtn">Confirmer</button>`;
    $('#payBtn').addEventListener('click', submit);
  };
  form.addEventListener('change', (e) => {
    if (e.target.name === 'dtype') state.type = e.target.value;
    if (e.target.name === 'commune') wantCommune = e.target.value;
    if (e.target.name === 'wilaya') drawCommunes();
    if (e.target.name === 'wilaya' || e.target.name === 'dtype') { drawTypes(); drawSum(); }
  });
  form.addEventListener('input', (e) => {
    e.target.closest('.field')?.classList.remove('err');
    const { remember, dtype, ...d } = Object.fromEntries(new FormData(form));
    try { sessionStorage.setItem('bv_draft', JSON.stringify({ ...d, commune: d.commune || wantCommune, type: state.type })); } catch {}
  });
  // Le numéro est vérifié dès qu'on quitte le champ, pas à la fin
  form.addEventListener('focusout', (e) => {
    const t = e.target;
    if (!/^phone/.test(t.name) || !t.value.trim()) return;
    const ok = phoneOk(t.value);
    t.closest('.field').classList.toggle('err', !ok);
    t.closest('.field').classList.toggle('good', ok);
    if (ok) t.value = cleanPhone(t.value).replace(/(\d{4})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4');
  });
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-opt]'); if (!b) return;
    b.hidden = true;
    const f = form.querySelector(`[data-optf="${b.dataset.opt}"]`);
    f.hidden = false; f.querySelector('input,textarea').focus();
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  drawTypes(); drawSum();

  let busy = false;
  async function submit() {
    if (busy) return;
    const d = Object.fromEntries(new FormData(form));
    const errs = [];
    const need = ['fullName', 'phone', 'wilaya', 'commune', ...(state.type === 'home' ? ['address'] : [])];
    $$('.field', form).forEach((f) => f.classList.remove('err'));
    for (const k of need) if (!String(d[k] || '').trim()) errs.push(k);
    const [first, ...rest] = String(d.fullName || '').trim().split(/\s+/), last = rest.join(' ');
    if (first && !last) errs.unshift('fullName');
    if (d.phone && !phoneOk(d.phone)) errs.push('phone');
    if (d.phone2 && !phoneOk(d.phone2)) errs.push('phone2');
    if (errs.length) {
      errs.forEach((k) => form[k]?.closest('.field')?.classList.add('err'));
      form[errs[0]]?.focus();
      return toast(errs[0] === 'fullName' && first ? 'Indiquez votre prénom et votre nom' : errs.includes('phone') && d.phone ? 'Numéro de téléphone invalide (ex : 0550 12 34 56)' : 'Veuillez compléter les champs obligatoires', { type: 'err' });
    }
    const lines = cartLines().filter((l) => !l.out);
    const promo = getPromo();
    const t = totals({ lines, wilaya: Number(d.wilaya), type: state.type, promo });
    const order = {
      id: genOrderCode(cat.site.prefix || 'BV'),
      status: 'nouvelle',
      source: 'site',
      customer: {
        firstName: first.slice(0, 60), lastName: last.slice(0, 60), phone: cleanPhone(d.phone), phone2: d.phone2 ? cleanPhone(d.phone2) : '',
        wilaya: Number(d.wilaya), wilayaName: wilayaName(d.wilaya), commune: d.commune.trim(), address: state.type === 'home' ? d.address.trim() : '', notes: (d.notes || '').trim().slice(0, 500),
      },
      delivery: { type: state.type, price: t.shipping || 0 },
      items: lines.map((l) => ({ productId: l.p.id, name: l.p.name, sku: l.p.sku || '', price: l.price, qty: Math.min(l.qty, l.max), size: l.size || '', color: l.color || '', image: l.p.images?.[0] || '' })),
      subtotal: t.subtotal, discount: t.discount, promoCode: t.promoOk ? promo.code : '', total: t.total,
    };
    busy = true;
    const btn = $('#placeBtn');
    const bar = $('#payBtn');
    btn.disabled = bar.disabled = true; btn.innerHTML = '<span class="spinner"></span> Envoi en cours…'; bar.innerHTML = '<span class="spinner"></span>';
    try {
      await placeOrder(order);
      if (d.remember) customer.set({ fullName: d.fullName, phone: d.phone, phone2: d.phone2, wilaya: d.wilaya, commune: d.commune, address: d.address, type: state.type });
      else customer.set({});
      customer.addOrder({ id: order.id, total: order.total, at: Date.now(), phone: order.customer.phone });
      sessionStorage.setItem('bv_last_order', JSON.stringify(order));
      sessionStorage.removeItem('bv_draft');
      cart.clear();
      delLS('bv_promo');
      go('/merci/' + order.id);
    } catch (err) {
      console.error(err);
      toast("La commande n'a pas pu être envoyée. Vérifiez votre connexion puis réessayez : rien n'est perdu.", { type: 'err', ms: 6000 });
      btn.disabled = bar.disabled = false; btn.textContent = bar.textContent = 'Réessayer';
      busy = false;
    }
  }
  return { destroy: () => document.body.classList.remove('focus-mode') };
}

/* =========================== MERCI =========================== */
export function thanks(ctx) {
  title('Merci !');
  const code = decodeURIComponent(ctx.m[1]);
  let o = null;
  try { o = JSON.parse(sessionStorage.getItem('bv_last_order')); } catch {}
  if (o && o.id !== code) o = null;
  const msg = o ? `Bonjour ${shopName()}, je viens de passer la commande ${o.id} (${fmt(o.total)}) au nom de ${o.customer.firstName} ${o.customer.lastName}.` : `Bonjour, ma commande ${code}`;
  view().innerHTML = `<div class="container narrow"><div class="thanks card-box">
    <div class="thanks-ic">${I.check}</div>
    <h1>Merci${o ? ' ' + esc(o.customer.firstName) : ''} !</h1>
    <p>Votre commande <b class="code">${esc(code)}</b> a bien été enregistrée.</p>
    <p class="muted">Notre équipe vous appellera${o ? ` au <b>${esc(o.customer.phone)}</b>` : ''} très prochainement pour la confirmer. Gardez votre téléphone à portée de main 📞</p>
    ${o ? `<div class="mini-lines">${o.items.map((i) => { const p = cat.byId.get(i.productId); return `<div class="mini"><span class="mini-img"><img src="${p ? productImages(p)[0] : ''}" alt=""><b>${i.qty}</b></span><span><b>${esc(i.name)}</b><small>${[i.color, i.size].filter(Boolean).map(esc).join(' · ')}</small></span><em>${fmt(i.price * i.qty)}</em></div>`; }).join('')}</div>
      <div class="row"><span>Livraison (${o.delivery.type === 'desk' ? 'bureau' : 'domicile'} — ${esc(o.customer.wilayaName)})</span><b>${o.delivery.price ? fmt(o.delivery.price) : 'Offerte'}</b></div>
      ${o.discount ? `<div class="row accent"><span>Réduction</span><b>-${fmt(o.discount)}</b></div>` : ''}
      <div class="row total"><span>Total à payer à la livraison</span><b>${fmt(o.total)}</b></div>` : ''}
    <div class="thanks-cta">
      <a href="${waLink(msg)}" target="_blank" rel="noopener" class="btn btn-accent">${I.whatsapp} Confirmer sur WhatsApp</a>
      <a href="#/suivi/${encodeURIComponent(code)}" class="btn btn-ghost">Suivre ma commande</a>
      <a href="#/boutique" class="btn btn-ghost">Continuer mes achats</a>
    </div></div></div>`;
  if (o) petals($('.thanks'), o.items.flatMap((i) => (cat.byId.get(i.productId)?.colors || []).map((c) => c.hex)).concat('#c9a27e', '#e6c1bb'));
}

/* =========================== FAVORIS =========================== */
export function wishlistPage() {
  title('Mes favoris');
  const draw = () => {
    const list = wishlist.ids.map((id) => cat.byId.get(id)).filter(Boolean);
    view().innerHTML = `<div class="container narrow-top">${crumbs([['Favoris']])}<h1>Mes favoris <small class="muted">(${list.length})</small></h1>
    ${list.length ? grid(list) : `<div class="empty big">${I.heart}<h3>Aucun favori pour l'instant</h3><p>Touchez le cœur sur un article pour le retrouver ici.</p><a href="#/boutique" class="btn btn-dark">Explorer la boutique</a></div>`}</div>`;
  };
  draw();
  const h = () => draw();
  window.addEventListener('bv-wish', h);
  return { destroy: () => window.removeEventListener('bv-wish', h) };
}

/* =========================== SUIVI =========================== */
export function track(ctx) {
  title('Suivi de commande');
  const code = ctx.m[1] ? decodeURIComponent(ctx.m[1]) : '';
  const mine = customer.orders();
  view().innerHTML = `<div class="container narrow">${crumbs([['Suivi de commande']])}<h1>Suivre ma commande</h1>
    <form class="card-box track-form" id="trackForm">
      <label class="field"><span>Numéro de commande</span><input name="code" placeholder="${esc(cat.site.prefix || 'BV')}-XXXXXXXX" value="${esc(code)}" required autocapitalize="characters"></label>
      <label class="field"><span>Téléphone utilisé</span><input name="phone" type="tel" inputmode="tel" placeholder="05XX XX XX XX" value="${esc(mine.find((o) => o.id === code)?.phone || '')}" required></label>
      <button class="btn btn-dark">${I.search} Rechercher</button>
    </form>
    <div id="trackRes"></div>
    ${mine.length ? `<h3 class="mt">Mes commandes sur cet appareil</h3><div class="my-orders">${mine.map((o) => `<a href="#/suivi/${o.id}" class="my-order"><b>${o.id}</b><span>${fmtDate(o.at, false)}</span><em>${fmt(o.total)}</em>${I.chevron}</a>`).join('')}</div>` : ''}
  </div>`;
  const f = $('#trackForm');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = $('#trackRes');
    res.innerHTML = '<div class="loading"><span class="spinner"></span> Recherche…</div>';
    const o = await getOrder(f.code.value);
    if (!o || cleanPhone(o.customer?.phone) !== cleanPhone(f.phone.value)) {
      res.innerHTML = `<div class="card-box empty">${I.box}<h4>Commande introuvable</h4><p>Vérifiez le numéro et le téléphone, ou contactez-nous.</p><a class="btn btn-ghost" target="_blank" rel="noopener" href="${waLink('Bonjour, je souhaite suivre ma commande ' + f.code.value)}">${I.whatsapp} Nous contacter</a></div>`;
      return;
    }
    const flow = ['nouvelle', 'confirmee', 'preparation', 'expediee', 'livree'];
    const idx = flow.indexOf(o.status);
    const bad = ['annulee', 'retournee'].includes(o.status);
    const hist = Object.fromEntries((o.history || []).map((h) => [h.status, h.at]));
    res.innerHTML = `<div class="card-box track-res">
      <div class="track-top"><div><small class="muted">Commande</small><h3>${esc(o.id)}</h3><small class="muted">${fmtDate(o.createdAt)}</small></div><span class="status st-${o.status}">${STATUS[o.status]?.label || o.status}</span></div>
      ${bad ? `<p class="warn">${STATUS[o.status].desc}</p>` : `<ol class="timeline">${flow.map((s, i) => `<li class="${i <= idx ? 'done' : ''} ${i === idx ? 'cur' : ''}"><i>${i <= idx ? I.check : ''}</i><div><b>${STATUS[s].label}</b><small>${i === idx ? STATUS[s].desc : hist[s] ? fmtDate(hist[s]) : ''}</small></div></li>`).join('')}</ol>`}
      ${o.trackingNumber ? `<p>N° de suivi transporteur : <b>${esc(o.trackingNumber)}</b>${o.carrier ? ' (' + esc(o.carrier) + ')' : ''}</p>` : ''}
      <div class="mini-lines">${o.items.map((i) => `<div class="mini"><span><b>${i.qty} × ${esc(i.name)}</b><small>${[i.color, i.size].filter(Boolean).map(esc).join(' · ')}</small></span><em>${fmt(i.price * i.qty)}</em></div>`).join('')}</div>
      <div class="row total"><span>Total</span><b>${fmt(o.total)}</b></div></div>`;
  });
  if (code && f.phone.value) f.requestSubmit();
}

/* =========================== CONTACT & PAGES =========================== */
export function contact() {
  title('Contact');
  const s = cat.settings;
  view().innerHTML = `<div class="container narrow-top">${crumbs([['Contact']])}<h1>Contactez-nous</h1>
  <div class="contact">
    <div class="contact-info card-box">
      <p>Une question sur une taille, une commande ou un échange ? Notre équipe vous répond avec plaisir.</p>
      ${s.whatsapp ? `<a class="c-item" target="_blank" rel="noopener" href="${waLink(`Bonjour ${shopName()} !`)}">${I.whatsapp}<span><b>WhatsApp</b>${esc(s.whatsapp)}</span></a>` : ''}
      ${s.phone ? `<a class="c-item" href="tel:${esc(s.phone.replace(/\s/g, ''))}">${I.phone}<span><b>Téléphone</b>${esc(s.phone)}</span></a>` : ''}
      ${s.email ? `<a class="c-item" href="mailto:${esc(s.email)}">${I.mail}<span><b>E-mail</b>${esc(s.email)}</span></a>` : ''}
      ${s.address ? `<div class="c-item">${I.pin}<span><b>Adresse</b>${esc(s.address)}</span></div>` : ''}
      <div class="socials">${s.instagram ? `<a class="icon-btn round" href="${esc(s.instagram)}" target="_blank" rel="noopener" aria-label="Instagram">${I.insta}</a>` : ''}${s.facebook ? `<a class="icon-btn round" href="${esc(s.facebook)}" target="_blank" rel="noopener" aria-label="Facebook">${I.fb}</a>` : ''}${s.tiktok ? `<a class="icon-btn round" href="${esc(s.tiktok)}" target="_blank" rel="noopener" aria-label="TikTok">${I.tiktok}</a>` : ''}</div>
    </div>
    <form class="card-box" id="contactForm" novalidate>
      <div class="frow"><label class="field"><span>Nom *</span><input name="name" required></label><label class="field"><span>Téléphone *</span><input name="phone" type="tel" required></label></div>
      <label class="field"><span>Sujet</span><select name="subject"><option>Question sur un produit</option><option>Ma commande</option><option>Échange / retour</option><option>Autre</option></select></label>
      <label class="field"><span>Message *</span><textarea name="message" rows="5" required maxlength="2000"></textarea></label>
      <button class="btn btn-dark">Envoyer le message</button>
    </form>
  </div></div>`;
  const f = $('#contactForm');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    if (!d.name.trim() || !phoneOk(d.phone) || d.message.trim().length < 5) return toast('Merci de remplir correctement tous les champs', { type: 'err' });
    const b = f.querySelector('button'); b.disabled = true;
    try {
      await sendMessage({ name: d.name.trim().slice(0, 100), phone: cleanPhone(d.phone), subject: d.subject, message: d.message.trim().slice(0, 2000) });
      f.reset(); toast('Message envoyé, nous vous répondrons rapidement !');
    } catch { toast('Envoi impossible. Vérifiez votre connexion puis réessayez.', { type: 'err' }); }
    b.disabled = false;
  });
}

export const PAGES = { livraison: 'Livraison', retours: 'Retours & échanges', 'guide-tailles': 'Guide des tailles', 'a-propos': 'À propos', faq: 'Questions fréquentes', conditions: 'Conditions de vente', confidentialite: 'Confidentialité', mentions: 'Mentions légales' };
function mentions() {
  const s = cat.settings, l = s.legal || {};
  return [['Vendeur', l.name || shopName()], ['Registre du commerce', l.rc], ['Identifiant fiscal (NIF)', l.nif], ['Adresse', s.address], ['Téléphone', s.phone], ['E-mail', s.email]].filter(([, x]) => x).map(([k, x]) => `<p><b>${k}</b><br>${esc(x)}</p>`).join('');
}
export function page(ctx) {
  const id = ctx.m[1];
  if (!PAGES[id]) return notFound();
  title(PAGES[id]);
  const txt = cat.settings.pages?.[id] || LEGAL_PAGES[id] || '';
  const body = id === 'mentions' ? mentions() : id === 'faq'
    ? txt.split(/\n{2,}/).map((b) => { const [q, ...a] = b.split('\n'); return `<details class="faq"><summary>${esc(q)}</summary><p>${esc(a.join(' '))}</p></details>`; }).join('')
    : nl2p(txt);
  view().innerHTML = `<div class="container narrow">${crumbs([[PAGES[id]]])}<h1>${PAGES[id]}</h1><div class="prose card-box">${body || '<p class="muted">Contenu bientôt disponible.</p>'}</div>
  <div class="page-links">${Object.entries(PAGES).filter(([k]) => k !== id).map(([k, l]) => `<a href="#/page/${k}" class="chip">${l}</a>`).join('')}<a href="#/contact" class="chip">Contact</a></div></div>`;
}

export function notFound() {
  title('Page introuvable');
  view().innerHTML = `<div class="container"><div class="empty big"><h1 class="big404">404</h1><h3>Cette page n'existe pas (ou plus)</h3><p>L'article a peut-être été retiré du catalogue.</p><a href="#/boutique" class="btn btn-dark">Retour à la boutique</a></div>${rail('Nos nouveautés', query({ sort: 'nouveautes', stock: 1 }).slice(0, 10))}</div>`;
}
