// Composants métier réutilisables : carte produit, bloc d'achat, panier, totaux
import { esc, productImages, readLS, delLS, imageForColor, thumb, phoneOk, cleanPhone } from './utils.js';
import { WILAYAS, feesFor } from './wilayas.js';
import { I } from './icons.js';
import { cat, complements } from './catalog.js';
import { flyToCart } from './motion.js';
import { cart, wishlist, place, customer } from './store.js';
import { fmt, toast, go } from './ui.js';
import { lang } from './i18n.js';
import { OPACITY, CUT, LENGTH, OCCASIONS, TYPES, HEEL, footMax, labelOf } from './attrs.js';

export const href = (p) => `#/produit/${encodeURIComponent(p.slug || p.id)}`;

export function priceHtml(p, big = false) {
  return `<div class="price ${big ? 'price-lg' : ''}"><span class="now ${p._disc ? 'sale' : ''}">${fmt(p.price)}</span>${p._disc ? `<s>${fmt(p.oldPrice)}</s><span class="pct">-${p._disc}%</span>` : ''}</div>`;
}

/** Photo adaptée à l'écran : la version légère dans les listes, la grande si l'écran la demande. */
export const pic = (u, sizes) => (thumb(u) === u ? `src="${u}"` : `src="${thumb(u)}" srcset="${thumb(u)} 480w, ${u} 1125w" sizes="${sizes}"`);
const CARD = '(max-width: 640px) 46vw, (max-width: 1180px) 30vw, 300px';

export const stars = (n) => `<span class="stars" style="--n:${n}" aria-hidden="true">${I.star.repeat(5)}</span>`;
export const rateHtml = (p, link = false) => (p._rate ? `<${link ? 'button type="button" data-toavis' : 'span'} class="rate" aria-label="Note ${p._rate.avg.toFixed(1).replace('.', ',')} sur 5, ${p._rate.n} avis">${stars(p._rate.avg)}<small>${p._rate.avg.toFixed(1).replace('.', ',')} (${p._rate.n})</small></${link ? 'button' : 'span'}>` : '');

export function card(p) {
  const imgs = productImages(p);
  const fresh = p.isNew || Date.now() - p.createdAt < 21 * 864e5;
  const low = p._stock > 0 && p._stock <= 3;
  return `<article class="card" data-id="${p.id}">
    <div class="card-top"><a href="${href(p)}" class="card-media" aria-label="${esc(p.name)}">
      <img ${pic(imgs[0], CARD)} alt="${esc(p.name)}" loading="lazy" decoding="async">
      ${imgs[1] ? `<img class="alt" ${pic(imgs[1], CARD)} alt="" loading="lazy" decoding="async">` : ''}
      <div class="badges">${p._stock === 0 ? '<span class="b b-out">Épuisé</span>' : ''}${p._disc ? `<span class="b b-sale">-${p._disc}%</span>` : ''}${fresh && p._stock ? '<span class="b b-new">Nouveau</span>' : ''}</div>
      ${low ? `<span class="card-low">Plus que ${p._stock} !</span>` : ''}
    </a>
    <button class="card-wish ${wishlist.has(p.id) ? 'on' : ''}" data-wish="${p.id}" aria-pressed="${wishlist.has(p.id)}" aria-label="Favori">${wishlist.has(p.id) ? I.heartFill : I.heart}</button>
    ${p._stock ? `<button class="card-quick" data-quick="${p.id}" aria-label="Ajout rapide">${I.plus}<span>Ajout rapide</span></button>` : ''}</div>
    <div class="card-body">
      <span class="card-cat">${esc(cat.cats.get(p.category)?.name || '')}</span>
      <a href="${href(p)}" class="card-title">${esc(p.name)}</a>
      ${rateHtml(p)}
      ${priceHtml(p)}
      ${(p.colors || []).length > 1 ? `<div class="dots">${p.colors.slice(0, 5).map((c, i) => (imageForColor(p, i) >= 0 ? `<button data-dot="${i}" style="--c:${c.hex}" title="${esc(c.name)}" aria-label="Voir en ${esc(c.name)}"></button>` : `<i style="background:${c.hex}" title="${esc(c.name)}"></i>`)).join('')}${p.colors.length > 5 ? `<em>+${p.colors.length - 5}</em>` : ''}</div>` : ''}
    </div>
  </article>`;
}

export const grid = (list, cls = '') => `<div class="grid ${cls}">${list.map(card).join('')}</div>`;

export function rail(title, list, link, sub = '') {
  if (!list.length) return '';
  return `<section class="section"><div class="container">
    <div class="sec-head" data-reveal><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>
      <div class="rail-ctrl">${link ? `<a href="${link}" class="link-more">Tout voir ${I.chevron}</a>` : ''}<button class="icon-btn round" data-rail="-1" aria-label="Précédent">${I.chevronL}</button><button class="icon-btn round" data-rail="1" aria-label="Suivant">${I.chevron}</button></div></div>
    <div class="rail">${list.map(card).join('')}</div></div></section>`;
}

/* ---------- Aide au choix de la taille (abayas 52 → 60) ----------
   Une mauvaise taille est une cause classique de retour : on la calcule à partir de la stature. */
const INCHES = [['52', 155], ['54', 160], ['56', 165], ['58', 170], ['60', 999]];
const abayaSizes = (sizes) => sizes.filter((s) => INCHES.some(([l]) => l === s.label)).length >= 3;
const isShoe = (p) => p._kind === 'shoe';
/** Pointures proposées, avec la longueur de pied qui va avec. */
const points = (sizes) => sizes.map((s) => [s, parseFloat(s.label)]).filter(([, n]) => n >= 16 && n <= 50).sort((a, b) => a[1] - b[1]);
export const cm = (n) => n.toFixed(1).replace('.', ',') + ' cm';
export function shoeGuide(list) {
  return `<p>Posez le pied sur une feuille, talon contre un mur. Marquez le bout de l'orteil le plus long, puis mesurez. Prenez le pied le plus long des deux.</p>
    <table class="points"><thead><tr><th>Pointure</th><th>Longueur du pied</th></tr></thead><tbody>${list.map((n) => `<tr><td>${String(n).replace('.', ',')}</td><td>jusqu'à ${cm(footMax(n))}</td></tr>`).join('')}</tbody></table>
    <p class="muted small">Repère calculé avec 1 cm d'aisance. Entre deux pointures, prenez la plus grande.</p>`;
}
function sizeFinder(sizes, p) {
  if (p && isShoe(p)) {
    const l = points(sizes); if (l.length < 2) return '';
    const min = footMax(l[0][1]) - 0.8, max = footMax(l[l.length - 1][1]) + 0.4;
    return `<details class="finder"><summary>${I.ruler} Quelle pointure me va ?</summary><div><p>Posez le pied sur une feuille, talon contre un mur, et mesurez jusqu'au bout de l'orteil le plus long.</p><label>Mon pied mesure <b data-fh></b><input type="range" min="${min.toFixed(1)}" max="${max.toFixed(1)}" step="0.1" value="${(footMax(l[Math.floor(l.length / 2)][1]) - 0.3).toFixed(1)}" data-finder="foot" aria-label="Longueur de votre pied en centimètres"></label><p data-fres></p></div></details>`;
  }
  if (!abayaSizes(sizes)) return '';
  return `<details class="finder"><summary>${I.ruler} Quelle taille me va ?</summary><div><label>Je mesure <b data-fh>1 m 63</b><input type="range" min="148" max="182" value="163" data-finder aria-label="Votre taille en centimètres"></label><p data-fres></p></div></details>`;
}
function bindFinder(box, sizes, pick) {
  const r = box.querySelector('[data-finder]');
  if (!r) return;
  const say = (label, s) => (!s ? `Il vous faut du <b>${label}</b>, non proposé sur ce modèle.` : s.stock > 0 ? `Nous vous conseillons le <b>${label}</b> <button type="button" class="link" data-pick="${esc(label)}">${r.dataset.finder === 'foot' ? 'Choisir cette pointure' : 'Choisir cette taille'}</button>` : `Il vous faut du <b>${label}</b>, actuellement épuisé.`);
  const foot = () => {
    const v = Number(r.value), l = points(sizes), hit = l.find(([, n]) => v <= footMax(n) + 0.01);
    box.querySelector('[data-fh]').textContent = cm(v);
    box.querySelector('[data-fres]').innerHTML = hit ? say(hit[0].label, hit[0]) : `Il vous faut plus grand que le <b>${esc(l[l.length - 1][0].label)}</b>, non proposé sur ce modèle.`;
  };
  const run = r.dataset.finder === 'foot' ? foot : () => {
    const h = Number(r.value);
    const label = INCHES.find(([, max]) => h <= max)[0];
    const s = sizes.find((x) => x.label === label);
    box.querySelector('[data-fh]').textContent = `1 m ${String(h - 100).padStart(2, '0')}`;
    box.querySelector('[data-fres]').innerHTML = say(label, s);
  };
  r.addEventListener('input', run);
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b) pick(b.dataset.pick); });
  run();
}

const FIT_SHOE = { petit: 'Chausse petit : prenez une pointure au-dessus.', normal: 'Chausse normalement : prenez votre pointure habituelle.', grand: 'Chausse grand : prenez une pointure en dessous.' };
const FIT = { petit: 'Taille petit : prenez une taille au-dessus.', normal: 'Taille normalement : prenez votre taille habituelle.', grand: 'Taille grand : prenez une taille en dessous.' };
const fitNote = (p) => (FIT[p.fit] || p.model ? `<p class="fit">${[(isShoe(p) ? FIT_SHOE : FIT)[p.fit], p.model ? `Sur la photo : ${esc(p.model)}.` : ''].filter(Boolean).join(' ')}</p>` : '');

/** Ce que l'avis des autres dit de la taille, quand il y en a assez. */
const fitVotes = (p) => {
  const r = p._rate; if (!r || r.fits < 3) return '';
  const [k, n] = Object.entries(r.fit).sort((a, b) => b[1] - a[1])[0];
  return `<p class="fit"><b>${Math.round((n / r.fits) * 100)} %</b> <span>${{ petit: isShoe(p) ? 'trouvent que ce modèle chausse petit' : 'trouvent que ce modèle taille petit', normal: isShoe(p) ? 'trouvent la pointure habituelle juste' : 'trouvent la taille habituelle juste', grand: isShoe(p) ? 'trouvent que ce modèle chausse grand' : 'trouvent que ce modèle taille grand' }[k]}</span></p>`;
};

/** Couvrance, coupe, tissu : les questions qu'on se pose avant d'acheter un vêtement modeste. */
export function factsHtml(p) {
  const t = labelOf(TYPES[p._kind] || [], p._type);
  const f = [['Type', t ? `<a href="#/boutique?cat=${p.category}&type=${p._type}">${t}</a>` : ''], ['Talon', labelOf(HEEL, p.heel)], ['Matière', p.material && p.material !== '—' ? esc(p.material) : ''], ['Opacité', labelOf(OPACITY, p.opacity)], ['Coupe', labelOf(CUT, p.cut)], ['Longueur', labelOf(LENGTH, p.length)],
    ['Occasions', (p.occasions || []).map((o) => `<a href="#/boutique?occ=${o}">${labelOf(OCCASIONS, o)}</a>`).join('')]].filter(([, v]) => v);
  return f.length > 1 ? `<dl class="facts">${f.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '';
}

/* ---------- Prix de livraison, visible avant la commande ---------- */
export const wilayaOptions = (sel, first = 'Choisir…') => `<option value="">${first}</option>${WILAYAS.filter((w) => feesFor(cat.settings, w.code).active !== false).map((w) => `<option value="${w.code}" ${Number(sel) === w.code ? 'selected' : ''}>${String(w.code).padStart(2, '0')} - ${esc(w.name)}</option>`).join('')}`;
function shipText(amount) {
  const w = place.get();
  if (!w) return '';
  const f = feesFor(cat.settings, w), thr = Number(cat.settings.freeShippingThreshold) || 0;
  if (thr && amount >= thr) return '<b class="ok">Livraison offerte</b>';
  const low = f.desk > 0 ? Math.min(f.desk, f.home) : f.home;
  return `<span>À domicile <b>${fmt(f.home)}</b></span>${f.desk > 0 ? `<span>Au bureau <b>${fmt(f.desk)}</b></span>` : ''}${amount ? `<span class="ship-tot">Total livré dès <b>${fmt(amount + low)}</b></span>` : ''}`;
}
export function shipHtml(amount = 0) {
  return `<div class="ship" data-ship="${amount}"><label>${I.truck}<span>Livraison vers</span><select data-wilaya aria-label="Votre wilaya">${wilayaOptions(place.get(), 'Votre wilaya ?')}</select></label><p>${shipText(amount)}</p></div>`;
}
export function fillShip(box) {
  box.querySelector('select').value = place.get() || '';
  box.querySelector('p').innerHTML = shipText(Number(box.dataset.ship) || 0);
}

/* ---------- Bloc d'achat (fiche produit + ajout rapide) ---------- */
export function buyBox(p) {
  const sizes = p.sizes || [], shoe = isShoe(p), one = sizes.length === 1 && !/\d/.test(sizes[0].label);
  return `<div class="buybox" data-pid="${p.id}">
    ${(p.colors || []).length ? `<div class="opt"><div class="opt-label">Couleur : <b data-colorname>${esc(p.colors[0].name)}</b></div>
      <div class="swatches">${p.colors.map((c, i) => `<button class="sw ${i === 0 ? 'on' : ''}" data-color="${esc(c.name)}" data-i="${i}" style="--c:${c.hex}" title="${esc(c.name)}" aria-label="${esc(c.name)}" aria-pressed="${i === 0}"></button>`).join('')}</div></div>` : ''}
    ${sizes.length ? `<div class="opt"><div class="opt-label">${shoe ? 'Pointure :' : 'Taille :'} <b data-sizename>${sizes.length === 1 ? esc(sizes[0].label) : 'choisissez'}</b>${one ? '' : `<a href="#/page/guide-tailles" class="opt-link">${I.ruler} ${shoe ? 'Guide des pointures' : 'Guide des tailles'}</a>`}</div>
      <div class="sizes" ${one ? 'hidden' : ''}>${sizes.map((s) => `<button class="sz ${sizes.length === 1 && s.stock > 0 ? 'on' : ''}" data-size="${esc(s.label)}" ${s.stock > 0 ? '' : 'disabled title="Épuisé"'}>${esc(s.label)}</button>`).join('')}</div>
      <div class="stock-note" data-stocknote role="status"></div>${fitNote(p)}${fitVotes(p)}${sizeFinder(sizes, p)}</div>` : ''}
    <div class="buy-row">
      <div class="qty"><button data-q="-1" aria-label="Moins">${I.minus}</button><input type="number" value="1" min="1" data-qty aria-label="Quantité"><button data-q="1" aria-label="Plus">${I.plus}</button></div>
      <button class="btn btn-dark btn-grow" data-add ${p._stock ? '' : 'disabled'}>${I.bag} ${p._stock ? 'Ajouter au panier' : 'Épuisé'}</button>
      <button class="icon-btn round wish-btn ${wishlist.has(p.id) ? 'on' : ''}" data-wish="${p.id}" aria-pressed="${wishlist.has(p.id)}" aria-label="Favori">${wishlist.has(p.id) ? I.heartFill : I.heart}</button>
    </div>
    ${p._stock ? '<button class="btn btn-accent btn-block" data-buynow>Commander maintenant · paiement à la livraison</button>' : ''}
    ${backHtml(p)}
  </div>`;
}

/* ---------- « Prévenez-moi » : la demande arrive dans les messages de l'admin ---------- */
function backHtml(p) {
  const out = (p.sizes || []).filter((s) => !(s.stock > 0));
  if (!out.length) return '';
  return `<details class="notify" ${p._stock ? '' : 'open'}><summary>${p._stock ? (isShoe(p) ? 'Votre pointure est épuisée ?' : 'Votre taille est épuisée ?') : 'Me prévenir du retour en stock'}</summary>
    <form novalidate>${out.length > 1 ? `<label class="field"><span>${isShoe(p) ? 'Pointure' : 'Taille'}</span><select name="size">${out.map((s) => `<option value="${esc(s.label)}">${esc(s.label)}</option>`).join('')}</select></label>` : `<input type="hidden" name="size" value="${esc(out[0].label)}">`}
      <label class="field"><span>Téléphone</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="05 / 06 / 07 XX XX XX XX" value="${esc(readLS('bv_customer', {}).phone || '')}"></label>
      <button class="btn btn-ghost">Prévenez-moi</button></form></details>`;
}
function bindBack(box, p, st) {
  const f = box.querySelector('.notify form');
  f?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!phoneOk(f.phone.value)) { f.phone.focus(); return toast('Numéro de téléphone invalide (ex : 0550 12 34 56)', { type: 'err' }); }
    const b = f.querySelector('button'), size = f.size.value;
    b.disabled = true;
    try {
      await (await import('./orders.js')).sendMessage({ name: readLS('bv_customer', {}).fullName || 'Demande du site', phone: cleanPhone(f.phone.value), subject: 'Retour en stock', message: [p._fr, size, st.color].filter(Boolean).join(' · ') + `\n#${p.id}` });
      f.outerHTML = '<p class="ok" role="status">C\'est noté : nous vous contactons dès son retour.</p>';
    } catch { toast('Envoi impossible. Vérifiez votre connexion puis réessayez.', { type: 'err' }); b.disabled = false; }
  });
}

export function bindBuyBox(root, p, { onColor, onAdded } = {}) {
  const box = root.querySelector('.buybox');
  const st = { color: p.colors?.[0]?.name || '', size: null, qty: 1 };
  const sizes = p.sizes || [];
  if (sizes.length === 1 && sizes[0].stock > 0) st.size = sizes[0].label;
  const qty = box.querySelector('[data-qty]');
  const note = box.querySelector('[data-stocknote]');
  const stockOf = () => (st.size ? sizes.find((s) => s.label === st.size)?.stock || 0 : p._stock);
  const inCart = () => cart.items.filter((i) => i.productId === p.id && i.size === st.size).reduce((a, i) => a + i.qty, 0);
  const refreshNote = () => {
    if (!note) return;
    const s = stockOf();
    note.innerHTML = st.size ? (s <= 3 ? `<span class="warn">● Plus que ${s} en stock</span>` : `<span class="ok">● En stock</span>`) : '';
  };
  refreshNote();
  bindBack(box, p, st);
  bindFinder(box, sizes, (l) => box.querySelector(`[data-size="${l}"]`)?.click());
  box.addEventListener('click', (e) => {
    const sw = e.target.closest('[data-color]');
    if (sw) {
      box.querySelectorAll('[data-color]').forEach((b) => { b.classList.toggle('on', b === sw); b.setAttribute('aria-pressed', b === sw); });
      st.color = sw.dataset.color;
      box.querySelector('[data-colorname]').textContent = st.color;
      onColor?.(Number(sw.dataset.i));
    }
    const sz = e.target.closest('[data-size]');
    if (sz && !sz.disabled) {
      box.querySelectorAll('[data-size]').forEach((b) => { b.classList.toggle('on', b === sz); b.setAttribute('aria-pressed', b === sz); });
      st.size = sz.dataset.size;
      box.querySelector('[data-sizename]').textContent = st.size;
      box.querySelector('.sizes').classList.remove('shake');
      refreshNote();
    }
    const q = e.target.closest('[data-q]');
    if (q) qty.value = Math.max(1, Math.min(stockOf() || 1, (Number(qty.value) || 1) + Number(q.dataset.q)));
    const add = e.target.closest('[data-add],[data-buynow]');
    if (add) {
      if (sizes.length && !st.size) {
        const el = box.querySelector('.sizes');
        el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
        toast(isShoe(p) ? 'Veuillez choisir une pointure' : 'Veuillez choisir une taille', { type: 'err' });
        return;
      }
      const n = Math.max(1, Number(qty.value) || 1);
      const left = stockOf() - inCart();
      if (left <= 0) return toast('Quantité maximale déjà dans votre panier', { type: 'err' });
      cart.add(p.id, st.size, st.color, Math.min(n, left), stockOf());
      if (n > left) toast(`Seulement ${left} article(s) ajouté(s) (stock limité)`, { type: 'err' });
      if (add.hasAttribute('data-buynow')) { onAdded?.(); return go('/commande'); }
      const img = box.closest('.qv')?.querySelector('.qv-img img') || visibleImage();
      add.classList.add('added');
      setTimeout(() => add.classList.remove('added'), 1400);
      flyToCart(img).then(() => { onAdded?.(); window.dispatchEvent(new Event('bv-open-cart')); });
    }
  });
  qty.addEventListener('change', () => (qty.value = Math.max(1, Math.min(stockOf() || 1, Number(qty.value) || 1))));
}

/** Photo la plus proche du centre de la galerie (sur mobile, la suivante dépasse un peu pour se faire voir). */
export function slideAt(t) {
  const mid = t.scrollLeft + t.clientWidth / 2;
  if (t.scrollLeft < 4) return 0;
  if (t.scrollLeft + t.clientWidth > t.scrollWidth - 4) return t.children.length - 1;
  const gap = [...t.children].map((x) => Math.abs(x.offsetLeft - t.offsetLeft + x.offsetWidth / 2 - mid));
  return gap.indexOf(Math.min(...gap));
}
function visibleImage() {
  const t = document.querySelector('#gTrack');
  return t ? t.children[slideAt(t)] : null;
}

/** Dates de livraison calculées depuis le délai de l'admin (« 24 à 72 h », « 2 à 5 jours »). Vendredi non compté ;
    passé 17 h, l'appel de confirmation se fait le lendemain. Délai illisible : on garde le texte seul. */
export function etaHtml() {
  const m = String(cat.data?.settings?.deliveryDelay || '24 à 72 h').match(/(\d+)\s*(?:à|a|-|–)\s*(\d+)\s*(h|j)/i);
  if (!m) return '';
  const days = (n) => Math.max(1, Math.ceil(n / (/h/i.test(m[3]) ? 24 : 1)));
  const at = (n) => {
    const d = new Date();
    if (d.getHours() >= 17) n++;
    while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 5) n--; }
    return `<b>${d.toLocaleDateString(lang === 'ar' ? 'ar-DZ' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</b>`;
  };
  const [a, z] = [at(days(m[1])), at(days(m[2]))];
  return lang === 'ar' ? (a === z ? `الاستلام المتوقع ${a}` : `الاستلام المتوقع بين ${a} و${z}`) : a === z ? `Livraison estimée le ${a}` : `Livraison estimée entre le ${a} et le ${z}`;
}

/* ---------- Panier ---------- */
export function cartLines() {
  return cart.items
    .map((it) => {
      const p = cat.byId.get(it.productId);
      if (!p) return null;
      const size = (p.sizes || []).find((s) => s.label === it.size);
      const max = size ? size.stock : p._stock;
      const ci = Math.max(0, (p.colors || []).findIndex((c) => c.name === it.color));
      return { ...it, p, price: p.price, max, img: productImages(p)[Math.max(0, imageForColor(p, ci))] || productImages(p)[0], out: max <= 0 };
    })
    .filter(Boolean);
}

/** Ce code ne peut pas (ou plus) servir ici : la raison, ou ''. L'admin vérifie ensuite le numéro de téléphone. */
export const promoBlock = (pr) => (pr.expiresAt && pr.expiresAt < Date.now() ? 'Code promo invalide ou expiré' : pr.first && customer.orders().length ? 'Ce code est réservé à la première commande' : pr.once && readLS('bv_promos_used', []).includes(pr.hash) ? 'Vous avez déjà utilisé ce code' : '');
/** Code gardé dans le panier, tant qu'il est encore en ligne : un code retiré ou épuisé ne donne plus rien. */
export function getPromo() {
  const kept = readLS('bv_promo', null); if (!kept || !cat.data) return null;
  const pr = (cat.data?.promos || []).find((x) => x.hash === kept.hash);
  if (pr && !promoBlock(pr)) return { ...pr, code: kept.code };
  delLS('bv_promo');
  return null;
}

export function totals({ lines, wilaya, type = 'home', promo = getPromo() }) {
  const s = cat.settings;
  const valid = lines.filter((l) => !l.out);
  const subtotal = valid.reduce((a, l) => a + l.price * Math.min(l.qty, l.max), 0);
  let discount = 0;
  let promoOk = false;
  if (promo && subtotal >= (promo.minTotal || 0) && (!promo.expiresAt || promo.expiresAt > Date.now())) {
    discount = promo.type === 'percent' ? Math.round((subtotal * promo.value) / 100) : Math.min(promo.value, subtotal);
    promoOk = true;
  }
  const thr = Number(s.freeShippingThreshold) || 0;
  const free = thr > 0 && subtotal - discount >= thr;
  let shipping = null;
  if (wilaya) {
    const f = feesFor(s, wilaya);
    shipping = free ? 0 : type === 'desk' ? f.desk : f.home;
  }
  return { subtotal, discount, promoOk, shipping, free, thr, total: subtotal - discount + (shipping || 0), count: valid.reduce((a, l) => a + l.qty, 0) };
}

export function freeBar(t) {
  if (!t.thr) return '';
  const left = t.thr - (t.subtotal - t.discount);
  const pct = Math.min(100, ((t.subtotal - t.discount) / t.thr) * 100);
  return `<div class="freebar"><p>${left > 0 ? `Plus que <b>${fmt(left)}</b> pour la <b>livraison offerte</b>` : `${I.truck} Félicitations, la <b>livraison est offerte</b> !`}</p><div class="bar"><i style="width:${pct}%"></i></div></div>`;
}

export function lineHtml(l, compact = false) {
  return `<div class="line ${l.out ? 'is-out' : ''}" data-key="${esc(l.key)}">
    <a href="${href(l.p)}" class="line-img" aria-label="${esc(l.p.name)}"><img src="${thumb(l.img)}" alt="" loading="lazy"></a>
    <div class="line-info">
      <a href="${href(l.p)}" class="line-name">${esc(l.p.name)}</a>
      <div class="line-meta">${[l.color, l.size].filter(Boolean).map(esc).join(' · ')}</div>
      ${l.out ? '<div class="warn">Épuisé, sera retiré de la commande</div>' : l.qty > l.max ? `<div class="warn">Seulement ${l.max} disponible(s)</div>` : ''}
      <div class="line-bottom">
        ${compact && l.out ? '' : `<div class="qty sm"><button data-lq="-1" aria-label="Moins">${I.minus}</button><span>${l.qty}</span><button data-lq="1" ${l.qty >= l.max ? 'disabled' : ''} aria-label="Plus">${I.plus}</button></div>`}
        <b>${fmt(l.price * l.qty)}</b>
      </div>
    </div>
    <button class="line-x" data-lremove aria-label="Retirer">${I.trash}</button>
  </div>`;
}

export function bindLines(root) {
  root.addEventListener('click', (e) => {
    const line = e.target.closest('[data-key]');
    if (!line) return;
    const k = line.dataset.key;
    const it = cart.items.find((i) => i.key === k);
    if (!it) return;
    if (e.target.closest('[data-lremove]')) { cart.remove(k); toast('Article retiré'); }
    const q = e.target.closest('[data-lq]');
    if (q) {
      const l = cartLines().find((x) => x.key === k);
      cart.setQty(k, Math.min(l?.max || 99, it.qty + Number(q.dataset.lq)));
    }
  });
}

function lookHtml(lines) {
  const list = complements(lines.map((l) => l.productId));
  return list.length ? `<div class="look"><h4>Complétez la tenue</h4>${list.map((p) => `<div class="look-it"><a href="${href(p)}" data-close><img src="${thumb(productImages(p)[0])}" alt="" loading="lazy"><span><b>${esc(p.name)}</b><small>${fmt(p.price)}</small></span></a><button class="btn btn-ghost btn-sm" data-quick="${p.id}">Ajouter</button></div>`).join('')}</div>` : '';
}

export function cartDrawerHtml() {
  const lines = cartLines();
  const t = totals({ lines });
  return `<div class="drawer-head"><h3>Mon panier <small>(${t.count})</small></h3><button class="icon-btn" data-close aria-label="Fermer">${I.close}</button></div>
  ${lines.length ? `${freeBar(t)}<div class="drawer-body lines">${lines.map((l) => lineHtml(l, true)).join('')}${lookHtml(lines)}</div>
  <div class="drawer-foot"><div class="row"><span>Sous-total</span><b>${fmt(t.subtotal)}</b></div>${t.discount ? `<div class="row accent"><span>Réduction</span><b>-${fmt(t.discount)}</b></div>` : ''}
    ${t.free ? '' : shipHtml()}
    <a href="#/commande" class="btn btn-dark btn-block" data-close>Commander · ${fmt(t.subtotal - t.discount)}</a>
    <a href="#/panier" class="btn btn-ghost btn-block" data-close>Voir le panier</a></div>`
    : `<div class="empty">${I.bag}<h4>Votre panier est vide</h4><p>Découvrez nos nouveautés et laissez-vous inspirer.</p><a href="#/boutique" class="btn btn-dark" data-close>Découvrir la boutique</a></div>`}`;
}

export const hasWa = () => !!String(cat.settings.whatsapp || '').trim();
/** « Toutes les wilayas », ou le nombre réellement livré si certaines sont désactivées. */
export const zones = () => { const n = WILAYAS.filter((w) => feesFor(cat.settings, w.code).active !== false).length; return n === WILAYAS.length ? 'Toutes les wilayas' : `${n} wilayas`; };
export function waLink(text) {
  if (!hasWa()) return '#/contact?wa'; // ces boutons sont masqués par le CSS
  const n = String(cat.settings.whatsapp || '').replace(/\D/g, '').replace(/^0/, '213');
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export const STATUS = {
  nouvelle: { label: 'Reçue', desc: 'Votre commande a bien été reçue.' },
  confirmee: { label: 'Confirmée', desc: 'Nous avons confirmé votre commande par téléphone.' },
  preparation: { label: 'En préparation', desc: 'Vos articles sont soigneusement emballés.' },
  expediee: { label: 'Expédiée', desc: 'Votre colis est en route.' },
  livree: { label: 'Livrée', desc: 'Merci pour votre confiance !' },
  annulee: { label: 'Annulée', desc: 'Cette commande a été annulée.' },
  retournee: { label: 'Retournée', desc: 'Cette commande a été retournée.' },
};
