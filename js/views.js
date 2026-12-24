// Pages de la boutique
import { $, $$, esc, debounce, productImages, media, imageForColor, fmtDate, thumb } from './utils.js';
import { FABRICS, OPACITY, CUT, LENGTH, OCCASIONS, TYPES, HEEL, labelOf } from './attrs.js';
import { tr } from './i18n.js';
import { I } from './icons.js';
import { cat, g, mainGroup, groupOf, catsOf, catsUsed, catLabel, query, facets, related, forYou, complements, closest, isPointure } from './catalog.js';
import { calm, reveal } from './motion.js';
import { wishlist, recent, searches } from './store.js';
import { fmt, toast, setParams, openModal, openSheet, closeSheet, currency } from './ui.js';
import { card, grid, rail, priceHtml, buyBox, bindBuyBox, cartLines, totals, href, waLink, hasWa, zones, pic, stars, rateHtml, factsHtml, shipHtml, slideAt, etaHtml, shoeGuide } from './components.js';
import { CONFIG, STORE } from './config.js';

export const view = () => $('#view');
export const shopName = () => cat.settings.storeName || cat.site.name;
export const title = (t) => (document.title = t ? `${tr(t)} · ${shopName()}` : `${shopName()} — ${cat.settings.tagline || 'Mode'}`);
export const nl2p = (s) => esc(s || '').split(/\n{2,}/).map((b) => `<p>${b.replace(/\n/g, '<br>')}</p>`).join('');
export const crumbs = (items) => `<nav class="crumbs" aria-label="Fil d'Ariane"><a href="#/">Accueil</a>${items.map(([l, h]) => (h ? ` / <a href="${h}">${esc(l)}</a>` : ` / <span>${esc(l)}</span>`)).join('')}</nav>`;

/* =========================== ACCUEIL =========================== */
const words = (t) => esc(tr(t)).split(/\s+/).map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`).join(' ');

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
        ${slides.map((x, i) => `<figure class="stage-f ${i ? '' : 'on'}" data-s="${i}">${x.p ? `<a href="${href(x.p)}" tabindex="${i ? -1 : 0}" aria-label="${esc(x.p.name)}">` : ''}<img ${pic(x.src, '(max-width: 960px) 62vw, 420px')} alt="${x.p ? esc(x.p.name) : ''}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>${x.p ? '</a>' : ''}</figure>`).join('')}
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
    $$('.stage-dot', vis).forEach((d, j) => { if (d.classList.contains('on')) { d.classList.remove('on'); void d.offsetWidth; } d.classList.toggle('on', j === cur); });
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
    return `<a href="#/boutique?cat=${c.id}" class="cat-tile n${imgs.length}">${imgs.map((src) => `<img src="${thumb(src)}" alt="" loading="lazy">`).join('')}<span><b>${esc(catLabel(c))}</b><small>${ps.length} modèle${ps.length > 1 ? 's' : ''}</small></span></a>`;
  };
  const occ = OCCASIONS.filter(([k]) => P.some((p) => p.occasions?.includes(k)));
  const { slides, html } = stageHtml(s, feat.length ? feat : P);

  view().innerHTML = `${html}
  ${lines.length ? `<div class="container"><a href="#/panier" class="resume"><span class="resume-imgs">${lines.slice(0, 3).map((l) => `<img src="${thumb(l.img)}" alt="">`).join('')}</span><span><b>Votre panier vous attend</b><small>${lines.length} article${lines.length > 1 ? 's' : ''} · ${fmt(totals({ lines }).subtotal)}</small></span><em>Reprendre ${I.chevron}</em></a></div>` : ''}

  <section class="section"><div class="container">
    <div class="sec-head" data-reveal><div><h2>Par où commencer ?</h2></div><a href="#/boutique" class="link-more">Toute la boutique ${I.chevron}</a></div>
    <div class="cats">${catsOf(main).map(tile).join('')}</div>
    ${occ.length > 1 ? `<div class="chips occ"><b>Pour quelle occasion ?</b>${occ.map(([k, l]) => `<a class="chip" href="#/boutique?occ=${k}">${l}</a>`).join('')}</div>` : ''}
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
  const back = ctx.back?.n || 0;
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
  let at = back;
  deck.addEventListener('scroll', debounce(() => { at = Math.round(deck.scrollTop / (deck.clientHeight || 1)); }, 80), { passive: true });
  if (back) deck.scrollTo({ top: back * deck.clientHeight, behavior: 'instant' });
  return { place: () => ({ n: at }), destroy: () => { io.disconnect(); document.body.classList.remove('immersive'); } };
}

/* =========================== BOUTIQUE =========================== */
const SORTS = [['pertinence', 'Pertinence'], ['nouveautes', 'Nouveautés'], ['populaires', 'Meilleures ventes'], ['prix-asc', 'Prix croissant'], ['prix-desc', 'Prix décroissant'], ['remises', 'Plus fortes remises'], ['avis', 'Mieux notés'], ['az', 'Nom A → Z']];

const ATTRS = [['type', 'Type', [...TYPES.shoe, ...TYPES.acc]], ['heel', 'Talon', HEEL], ['occ', 'Occasion', OCCASIONS], ['fab', 'Matière', FABRICS], ['opa', 'Opacité', OPACITY], ['cut', 'Coupe', CUT], ['len', 'Longueur', LENGTH]];
const sizeName = (k) => (isPointure(k) ? k.slice(1) : k);
const MULTI = ['size', 'color', ...ATTRS.map((x) => x[0])];
export function shop(ctx) {
  let shown = Math.max(CONFIG.pageSize, ctx.back?.n || 0);
  let io;
  view().innerHTML = `<div class="container shop">
    <div class="shop-head" id="shopHead"></div>
    <div class="shop-layout">
      <aside class="filters" id="filters" aria-label="Filtres"></aside>
      <div class="shop-main">
        <div class="toolbar">
          <button class="btn btn-ghost btn-sm only-mobile" id="openFilters">${I.filter} Filtres <span class="fcount" id="fcount"></span></button>
          <span class="muted" id="resCount" role="status"></span>
          <label class="sort">Trier par <select id="sortSel">${SORTS.filter(([v]) => v !== 'avis' || cat.products.some((p) => p._rate)).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
        </div>
        <div class="active-filters" id="activeF"></div>
        <h2 class="sr">Articles</h2>
        <div id="results"></div>
        <div id="more" class="more"></div>
      </div>
    </div></div>`;

  const params = () => ({ ...ctx.params });
  const upd = (patch, typing) => setParams({ ...ctx.params, ...patch }, typing);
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
    const sel = (k, v) => (f[k] || '').split(',').includes(v);
    // Sous-catégories avec une photo : « Baskets », « Sandales », « Sacs »…
    const types = c ? [...TYPES.shoe, ...TYPES.acc].map(([k, l]) => [k, l, base.find((p) => p._type === k && p._stock > 0) || base.find((p) => p._type === k)]).filter((x) => x[2]) : [];
    const groupCats = f.group ? catsOf(f.group) : catsUsed();
    $('#shopHead').innerHTML = `${crumbs([['Boutique', f.cat || f.q || f.group ? '#/boutique' : null], ...(c || f.q || f.group ? [[c ? c.name : f.q ? 'Recherche' : gr?.label || '']] : [])])}
      <h1>${h}</h1>${c?.description ? `<p class="muted">${esc(c.description)}</p>` : ''}
      <div class="chips scroll">${!f.group ? `<a href="#/boutique${f.q ? '?q=' + encodeURIComponent(f.q) : ''}" class="chip ${!f.cat ? 'on' : ''}">Tout</a>` : `<a href="#/boutique?group=${esc(f.group)}" class="chip ${!f.cat ? 'on' : ''}">Tout ${esc(gr?.label || '')}</a>`}${groupCats.map((x) => `<button class="chip ${f.cat === x.id ? 'on' : ''}" data-chipcat="${x.id}">${esc(x.name)}</button>`).join('')}</div>
      ${types.length > 1 ? `<div class="types" role="group" aria-label="Type">${types.map(([k, l, p]) => `<button class="type ${sel('type', k) ? 'on' : ''}" data-ftype="${k}" aria-pressed="${sel('type', k)}"><img src="${thumb(productImages(p)[0])}" alt="" loading="lazy"><span>${l}</span></button>`).join('')}</div>` : ''}`;

    // La puce active reste visible : « Chaussures » est loin à droite sur un téléphone
    document.querySelectorAll('#shopHead .scroll, #shopHead .types').forEach((b) => { const on = b.querySelector('.on')?.getBoundingClientRect(), r = b.getBoundingClientRect(); if (on) b.scrollLeft += on.left + on.width / 2 - r.left - r.width / 2; });

    const nF = [...MULTI, 'min', 'max', 'promo', 'stock', 'new'].reduce((a, k) => a + (f[k] ? (MULTI.includes(k) ? f[k].split(',').length : 1) : 0), 0) + (f.cat ? f.cat.split(',').length : 0);
    $('#fcount').textContent = nF ? nF : '';
    $('#filters').innerHTML = `<div class="filters-head only-mobile"><h3>Filtres</h3><button class="icon-btn" data-closef aria-label="Fermer">${I.close}</button></div>
      <div class="filters-body">
      <div class="fgroup"><label class="search-inline">${I.search}<input type="search" id="shopQ" aria-label="Rechercher un article" placeholder="Rechercher un article…" value="${esc(f.q || '')}"></label></div>
      <details class="fgroup" open><summary>Catégories</summary>${groupCats.map((x) => `<label class="check"><input type="checkbox" data-fcat="${x.id}" ${sel('cat', x.id) ? 'checked' : ''}><span>${esc(x.name)}</span><em>${allFc.cats.get(x.id) || 0}</em></label>`).join('')}</details>
      ${[['Tailles', fc.sizes], ['Pointures', fc.points]].map(([t, l]) => (l.length ? `<details class="fgroup" ${t === 'Tailles' || !fc.sizes.length || l.some((s) => sel('size', s)) ? 'open' : ''}><summary>${t}</summary><div class="fsizes">${l.map((s) => `<button class="sz sm ${sel('size', s) ? 'on' : ''}" data-fsize="${esc(s)}" aria-pressed="${sel('size', s)}">${esc(sizeName(s))}</button>`).join('')}</div></details>` : '')).join('')}
      ${fc.colors.length ? `<details class="fgroup" open><summary>Couleurs</summary><div class="fcolors">${fc.colors.map(([n, hex]) => `<button class="fcolor ${sel('color', n) ? 'on' : ''}" data-fcolor="${esc(n)}" aria-pressed="${sel('color', n)}"><i style="background:${hex}"></i><span>${esc(n)}</span></button>`).join('')}</div></details>` : ''}
      ${ATTRS.map(([k, l, list]) => { const m = fc.attr[k]; return m.size > 1 || f[k] ? `<details class="fgroup" ${k === 'occ' || f[k] || (c && ['type', 'heel'].includes(k)) ? 'open' : ''}><summary>${l}</summary>${list.filter(([v]) => m.has(v) || sel(k, v)).map(([v, t]) => `<label class="check"><input type="checkbox" data-fattr="${k}" value="${v}" ${sel(k, v) ? 'checked' : ''}><span>${t}</span><em>${m.get(v) || 0}</em></label>`).join('')}</details>` : ''; }).join('')}
      <details class="fgroup" open><summary>Prix (${currency})</summary>
        <div class="price-range"><input type="number" inputmode="numeric" id="pmin" aria-label="Prix minimum" placeholder="${fc.min}" value="${esc(f.min || '')}" min="0"><span>—</span><input type="number" inputmode="numeric" id="pmax" aria-label="Prix maximum" placeholder="${fc.max}" value="${esc(f.max || '')}" min="0"></div>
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
    (f.size || '').split(',').filter(Boolean).forEach((v) => pills.push(['size', v, (isPointure(v) ? 'Pointure ' : 'Taille ') + sizeName(v)]));
    (f.color || '').split(',').filter(Boolean).forEach((v) => pills.push(['color', v, v]));
    ATTRS.forEach(([k, , list]) => (f[k] || '').split(',').filter(Boolean).forEach((v) => pills.push([k, v, labelOf(list, v) || v])));
    if (f.min || f.max) pills.push(['price', null, f.max ? `${f.min || 0} – ${f.max} ${currency}` : `Dès ${f.min} ${currency}`]);
    if (f.stock) pills.push(['stock', null, 'En stock']);
    if (f.promo) pills.push(['promo', null, 'Promotions']);
    if (f.new) pills.push(['new', null, 'Nouveautés']);
    if (f.group) pills.push(['group', null, gr?.label || f.group]);
    $('#activeF').innerHTML = pills.length ? pills.map(([k, v, l]) => `<button class="pill" data-rm="${k}" data-v="${esc(v || '')}" title="Retirer ce filtre"><span>${esc(l)}</span> ${I.close}</button>`).join('') + `<button class="pill-clear" data-clear>Tout effacer</button>` : '';
    $('#sortSel').value = f.sort || (f.q ? 'pertinence' : 'nouveautes');
    $('#resCount').textContent = `${list.length} article${list.length > 1 ? 's' : ''}`;
    renderResults(list);
  }

  function renderResults(list, keep = false) {
    const r = $('#results');
    if (!list.length) {
      const f = ctx.params;
      // Pas d'impasse : quel filtre retirer, et combien d'articles on retrouve
      const names = { cat: 'la catégorie', size: 'la taille', color: 'la couleur', price: 'le prix', stock: '« En stock »', promo: '« En promotion »', new: '« Nouveautés »', ...Object.fromEntries(ATTRS.map(([k, l]) => [k, `« ${l} »`])) };
      const less = Object.entries(names).filter(([k]) => (k === 'price' ? f.min || f.max : f[k])).map(([k, l]) => [k, l, query(k === 'price' ? { ...f, min: '', max: '' } : { ...f, [k]: '' }).length]).filter((x) => x[2]).sort((a, b) => b[2] - a[2]);
      const like = f.q && !less.length ? closest(f.q) : [];
      const sugg = like.length ? like : query({ sort: 'populaires', stock: 1 }).slice(0, 4);
      r.innerHTML = `<div class="empty big">${I.search}<h3>Aucun article ne correspond</h3>${less.length ? `<p>Retirez un filtre pour en retrouver :</p><div class="chips center">${less.slice(0, 4).map(([k, l, n]) => `<button class="chip" data-rm="${k}" data-v=""><span>Sans ${l}</span>&nbsp;<b>(${n})</b></button>`).join('')}</div>` : '<p>Vérifiez l\'orthographe ou essayez un mot plus simple, comme « abaya » ou « hijab ».</p>'}<button class="btn btn-dark" data-clear>Voir toute la boutique</button></div><h3 class="mt">${like.length ? 'Ce qui s\'en approche le plus' : 'Nos meilleures ventes'}</h3>${grid(sugg)}`;
      reveal(r);
      $('#more').innerHTML = '';
      return;
    }
    // « Afficher plus » ajoute à la suite, sans redessiner ce qui est déjà à l'écran
    const have = keep ? r.querySelectorAll('.grid > .card').length : 0;
    if (have && have < shown) r.querySelector('.grid').insertAdjacentHTML('beforeend', list.slice(have, shown).map(card).join(''));
    else r.innerHTML = grid(list.slice(0, shown));
    reveal(r, !keep && !!ctx.back);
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
    const ty = t.closest('[data-ftype]'); if (ty) return toggleIn('type', ty.dataset.ftype);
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
    if (t.closest('#openFilters')) openSheet($('#filters'));
    if (t.closest('[data-closef]')) closeSheet($('#filters'));
  }, { signal: ac.signal });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'sortSel') upd({ sort: t.value });
    if (t.dataset.fcat) toggleIn('cat', t.dataset.fcat);
    if (t.dataset.fattr) toggleIn(t.dataset.fattr, t.value);
    if (t.dataset.fbool) upd({ [t.dataset.fbool]: t.checked ? '1' : '' });
    if (t.id === 'pmin' || t.id === 'pmax') upd({ min: $('#pmin').value, max: $('#pmax').value });
  }, { signal: ac.signal });
  const onQ = debounce((v) => { shown = CONFIG.pageSize; upd({ q: v.trim() }, true); if (v.trim()) searches.push(v); }, 350);
  root.addEventListener('input', (e) => { if (e.target.id === 'shopQ') onQ(e.target.value); }, { signal: ac.signal });

  renderAll();
  return {
    place: () => ({ n: shown }),
    update(c) {
      const hadFocus = document.activeElement?.id;
      const caret = document.activeElement?.selectionStart;
      const mobileOpen = $('#filters').classList.contains('open');
      const fid = document.activeElement?.closest?.('#filters') && [...$('#filters').querySelectorAll('input,button,summary')].indexOf(document.activeElement);
      const scrolled = $('.filters-body')?.scrollTop, side = $('#filters').scrollTop;
      const shut = $$('#filters details').map((d) => [d.querySelector('summary').textContent, d.open]);
      ctx = c; shown = Math.max(CONFIG.pageSize, c.back?.n || 0);
      renderAll();
      // Le panneau garde sa position, ses rubriques ouvertes et le curseur clavier
      $$('#filters details').forEach((d) => { const s = shut.find((x) => x[0] === d.querySelector('summary').textContent); if (s) d.open = s[1]; });
      $('.filters-body').scrollTop = scrolled; $('#filters').scrollTop = side;
      if (fid >= 0 && hadFocus !== 'shopQ') $('#filters').querySelectorAll('input,button,summary')[fid]?.focus({ preventScroll: true });
      if (!c.back && !mobileOpen) { const top = $('.toolbar').getBoundingClientRect().top + scrollY - 140; if (scrollY > top) scrollTo({ top, behavior: 'instant' }); }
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
        <div class="g-thumbs" ${imgs.length < 2 ? 'hidden' : ''}>${imgs.map((src, i) => `<button class="${i === 0 ? 'on' : ''}" data-gi="${i}" aria-label="Image ${i + 1}"><img src="${thumb(src)}" alt=""></button>`).join('')}</div>
        <div class="g-main">
          <div class="g-track" id="gTrack" tabindex="0" role="group" aria-label="Photos du produit">${imgs.map((src, i) => `<img ${pic(src, '(max-width: 960px) 75vw, 560px')} alt="${esc(p.name)} (${i + 1}/${imgs.length})" data-zoom="${i}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>`).join('')}</div>
          <div class="badges">${p._disc ? `<span class="b b-sale">-${p._disc}%</span>` : ''}${p.isNew ? '<span class="b b-new">Nouveau</span>' : ''}</div>
        </div>
      </div>
      <div class="pdp-info">
        <a href="#/boutique?cat=${p.category}" class="card-cat">${esc(c?.name || '')}</a>
        <h1>${esc(p.name)}</h1>
        ${rateHtml(p, true)}
        ${priceHtml(p, true)}
        ${p._disc ? `<p class="save">Vous économisez ${fmt(p.oldPrice - p.price)}</p>` : ''}
        ${buyBox(p)}
        ${shipHtml(p.price)}
        <ul class="perks">
          <li>${I.truck}<span>${etaHtml() ? `<span>${etaHtml()}</span><br><small>${esc(s.deliveryDelay || '24 à 72 h')}</small> <small>après confirmation</small>` : `Livraison <b>${esc(s.deliveryDelay || '24 à 72 h')}</b> après confirmation`}${s.freeShippingThreshold ? ` · offerte dès ${fmt(s.freeShippingThreshold)}` : ''}</span></li>
          <li>${I.cash}<span>Paiement <b>à la livraison</b> en espèces</span></li>
          ${s.openParcel ? `<li>${I.box}<span><b>Vous ouvrez le colis avant de payer</b></span></li>` : ''}
          <li>${I.refresh}<span>Échange sous <b>7 jours</b> · <a href="#/page/retours">conditions</a></span></li>
        </ul>
        ${factsHtml(p)}
        <div class="acc">
          <details open><summary>Description</summary><div>${nl2p(p.description)}${p.sku ? `<p class="muted small">Réf. ${esc(p.sku)}</p>` : ''}</div></details>
          ${(p.material && p.material !== '—') || (p.care && p.care !== '—') ? `<details><summary>Matière & entretien</summary><div>${p.material && p.material !== '—' ? `<p><b>Matière :</b> <span>${esc(p.material)}</span></p>` : ''}${p.care && p.care !== '—' ? `<p><b>Entretien :</b> <span>${esc(p.care)}</span></p>` : ''}</div></details>` : ''}
          <details><summary>Livraison & retours</summary><div>${nl2p(s.pages?.livraison?.split('\n\n').slice(0, 2).join('\n\n'))}<p><a href="#/page/retours">Politique d'échange →</a></p></div></details>
          ${p._kind === 'shoe' ? `<details><summary>Guide des pointures</summary><div>${shoeGuide(p.sizes.map((x) => parseFloat(x.label)).filter((n) => n >= 16 && n <= 50).sort((a, b) => a - b))}</div></details>` : p._kind === 'wear' && p.sizes?.length > 1 ? `<details><summary>Guide des tailles</summary><div>${nl2p(s.pages?.['guide-tailles'])}</div></details>` : ''}
        </div>
        <div class="share"><span>Partager :</span>
          <a class="icon-btn round" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(p.name + ' · ' + fmt(p.price) + ' ' + share)}" aria-label="WhatsApp">${I.whatsapp}</a>
          <a class="icon-btn round" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(share)}" aria-label="Facebook">${I.fb}</a>
          <button class="icon-btn round" id="copyLink" aria-label="Copier le lien">${I.share}</button>
          <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="${waLink(`Bonjour, je suis ${g('intéressée', 'intéressé')} par « ${p.name} » (${fmt(p.price)}). ${location.href}`)}">${I.whatsapp} Une question ?</a>
        </div>
      </div>
    </div></div>
    ${reviewsHtml(p)}
    ${look.length ? rail('Pour compléter la tenue', look) : ''}
    ${rail('Vous aimerez aussi', rel)}
    ${rec.length ? rail('Vus récemment', rec) : ''}
    <div class="sticky-buy" id="stickyBuy"><div><b>${esc(p.name)}</b>${priceHtml(p)}</div><button class="btn btn-dark" id="stickyBtn" ${p._stock ? '' : 'disabled'}>${p._stock ? 'Ajouter' : 'Épuisé'}</button></div>`;

  const track = $('#gTrack');
  const setActive = (i) => {
    $$('.g-thumbs button').forEach((b, j) => b.classList.toggle('on', i === j));
    const on = $('.g-thumbs .on'), box = on?.parentElement;
    if (box) box.scrollTo({ left: on.offsetLeft - box.offsetLeft - box.clientWidth / 2 + 28, behavior: 'smooth' });
  };
  const goImg = (i) => { const x = track.children[i]; track.scrollTo({ left: x.offsetLeft - track.children[0].offsetLeft - (track.clientWidth - x.offsetWidth) / 2, behavior: 'smooth' }); setActive(i); };
  track.addEventListener('scroll', debounce(() => setActive(slideAt(track)), 60));
  $$('.g-thumbs button').forEach((b) => b.addEventListener('click', () => goImg(Number(b.dataset.gi))));
  track.addEventListener('click', (e) => {
    const im = e.target.closest('[data-zoom]');
    if (im) openModal(`<div class="lightbox"><img src="${imgs[im.dataset.zoom]}" alt="${im.alt}"></div>`, (box) => box.addEventListener('click', (ev) => { if (ev.target.tagName === 'IMG') ev.target.classList.toggle('zoomed'); }), 'modal-full', p.name);
  });
  const info = $('.pdp');
  bindBuyBox(view(), p, { onColor: (i) => { const k = imageForColor(p, i); if (k >= 0 && k < imgs.length) goImg(k); info.style.setProperty('--tint', p.colors[i].hex); } });
  $('#copyLink').addEventListener('click', async () => { try { await navigator.clipboard.writeText(share); toast('Lien copié'); } catch { toast('Copie impossible', { type: 'err' }); } });
  $('[data-toavis]')?.addEventListener('click', () => $('#avis').scrollIntoView({ behavior: 'smooth' }));
  $('#moreRev')?.addEventListener('click', (e) => { $('#avis').classList.add('all'); e.target.remove(); });
  const sb = $('#stickyBuy');
  const addBtn = $('.buybox [data-add]');
  const io = new IntersectionObserver(([e]) => sb.classList.toggle('show', !e.isIntersecting && e.boundingClientRect.top < 0));
  io.observe(addBtn);
  $('#stickyBtn').addEventListener('click', () => { addBtn.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => addBtn.click(), 400); });
  return { destroy: () => io.disconnect() };
}

/* ---------- Avis : uniquement ceux publiés par la boutique après une vraie commande livrée ---------- */
export const fitsOf = (p) => (p?._kind === 'shoe' ? [['petit', 'Chausse petit'], ['normal', 'Pointure juste'], ['grand', 'Chausse grand']] : [['petit', 'Taille petit'], ['normal', 'Taille juste'], ['grand', 'Taille grand']]);
function reviewsHtml(p) {
  const r = p._rate; if (!r) return '';
  const list = [...p.reviews].sort((a, b) => (b.d || 0) - (a.d || 0));
  return `<section class="reviews" id="avis"><h2>Avis</h2><div class="rev-top"><div class="rev-avg"><b>${r.avg.toFixed(1).replace('.', ',')}</b>${stars(r.avg)}<small>${r.n} avis après livraison</small></div>
    ${r.fits ? `<div class="rev-fit">${fitsOf(p).map(([k, l]) => `<div><span>${l}</span><i><u style="width:${(r.fit[k] / r.fits) * 100}%"></u></i><small>${r.fit[k]}</small></div>`).join('')}</div>` : ''}</div>
    <div class="rev-list">${list.map((x) => `<article><div>${stars(x.r)}<b translate="no">${esc(x.n || '')}</b><small>${fmtDate(x.d, false)}</small></div>${x.s || x.f ? `<small>${[x.s ? `<span>${p._kind === 'shoe' ? 'Pointure' : 'Taille'} ${esc(x.s)}</span>` : '', x.f ? `<span>${labelOf(fitsOf(p), x.f)}</span>` : ''].filter(Boolean).join(' · ')}</small>` : ''}${x.t ? `<p translate="no" dir="auto">${esc(x.t)}</p>` : ''}</article>`).join('')}</div>
    ${list.length > 4 ? `<button class="btn btn-ghost" id="moreRev">Voir les ${list.length} avis</button>` : ''}</section>`;
}
export function quickView(p) {
  const imgs = productImages(p);
  openModal(`<div class="qv"><div class="qv-img"><img src="${imgs[0]}" alt="" id="qvImg"></div><div class="qv-info"><span class="card-cat">${esc(cat.cats.get(p.category)?.name || '')}</span><h3>${esc(p.name)}</h3>${priceHtml(p, true)}${buyBox(p)}${shipHtml(p.price)}<a href="${href(p)}" class="link-more" data-close>Voir la fiche complète ${I.chevron}</a></div></div>`, (box) => {
    bindBuyBox(box, p, { onColor: (i) => { const k = imageForColor(p, i); if (k >= 0) $('#qvImg').src = imgs[k] || imgs[0]; }, onAdded: () => $('#modal [data-close]')?.click() });
  }, '', p.name);
}

export function notFound() {
  title('Page introuvable');
  view().innerHTML = `<div class="container"><div class="empty big"><h1 class="big404">404</h1><h3>Cette page n'existe pas (ou plus)</h3><p>L'article a peut-être été retiré du catalogue.</p><a href="#/boutique" class="btn btn-dark">Retour à la boutique</a></div>${rail('Nos nouveautés', query({ sort: 'nouveautes', stock: 1 }).slice(0, 10))}</div>`;
}
