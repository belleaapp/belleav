// Catalogue : chargé depuis le fichier publié par l'admin (Firebase Storage / Hosting).
// Le client ne fait AUCUNE lecture Firestore pour afficher les produits.
import { firebaseConfig, CONFIG, STORE } from './config.js';
import { norm, readLS, writeLS, totalStock, discountPct } from './utils.js';

const CACHE = 'bv_catalog_cache';
export const cat = { data: null, products: [], byId: new Map(), bySlug: new Map(), cats: new Map(), settings: {}, site: {}, groups: [] };

const DEFAULT_SITE = {
  id: 'main', name: 'Soumi-Store', logo: ['Soumi', 'Store'], gender: 'f', prefix: 'BV',
  groups: [
    { id: 'femme', label: 'Femme' },
    { id: 'enfant', label: 'Fillettes', title: 'Espace Fillettes', text: 'Des tenues douces et modestes de 2 à 12 ans, assorties à maman.' },
  ],
};
/** Accord selon le public de la boutique : g('cliente', 'client') */
export const g = (f, m) => (cat.site.gender === 'm' ? m : f);
export const mainGroup = () => cat.groups[0].id;
export const groupOf = (catId) => cat.cats.get(catId)?.group || mainGroup();
export const catsOf = (gid) => [...cat.cats.values()].filter((c) => (c.group || mainGroup()) === gid);
export const catLabel = (c) => c.name.replace(/^Fillettes\s*—\s*/, '');

/** Les coordonnées d'exemple ne doivent jamais s'afficher : elles mèneraient chez quelqu'un d'autre. */
function cleanSettings(s = {}) {
  const demo = { phone: /^0?550 ?00 ?00 ?00$/, whatsapp: /^0?550 ?00 ?00 ?00$/, email: /^contact@soumi-store\.dz$/, instagram: /instagram\.com\/soumistore\/?$/, facebook: /facebook\.com\/soumistore\/?$/ };
  const o = { ...s, pages: { ...s.pages } };
  for (const k in demo) if (demo[k].test(String(o[k] || '').trim())) o[k] = '';
  // le pays est passé de 58 à 69 wilayas en 2026
  const up = (t) => String(t || '').replace(/les 58 wilayas/g, 'toutes les wilayas');
  o.announcement = up(o.announcement);
  for (const k in o.pages) o.pages[k] = up(o.pages[k]);
  return o;
}

export function setCatalog(data) {
  cat.data = data;
  cat.settings = cleanSettings(data.settings);
  cat.site = { ...DEFAULT_SITE, ...(data.site || {}) };
  cat.groups = cat.site.groups?.length ? cat.site.groups : DEFAULT_SITE.groups;
  applyTheme(cat.site.theme);
  cat.cats = new Map((data.categories || []).map((c) => [c.id, c]));
  cat.products = (data.products || []).filter((p) => cat.cats.has(p.category)).map((p) => ({
    ...p,
    _stock: totalStock(p),
    _disc: discountPct(p),
    _text: norm([p.name, cat.cats.get(p.category)?.name, p.sku, (p.tags || []).join(' '), (p.colors || []).map((c) => c.name).join(' '), p.material, p.description].join(' ')),
    _name: norm(p.name),
  }));
  cat.byId = new Map(cat.products.map((p) => [p.id, p]));
  cat.bySlug = new Map(cat.products.map((p) => [p.slug || p.id, p]));
}

/** Couleurs de la boutique (choisies dans l'admin) : quelques variables suffisent, le reste en découle. */
export function applyTheme(t) {
  const st = document.documentElement.style;
  for (const k of ['ink', 'accent', 'gold', 'bg']) if (/^#[0-9a-f]{6}$/i.test(t?.[k] || '')) st.setProperty('--' + k, t[k]); else st.removeProperty('--' + k);
}

function storageUrl(file) {
  const b = firebaseConfig.storageBucket;
  return `https://firebasestorage.googleapis.com/v0/b/${b}/o/${encodeURIComponent('catalog/' + file)}?alt=media`;
}

// Chargement via <script> : aucune configuration CORS nécessaire sur le bucket
function loadScript(url) {
  return new Promise((res, rej) => {
    delete window.__BELLEAV_CATALOG__;
    const s = document.createElement('script');
    s.src = url + (url.includes('?') ? '&' : '?') + 't=' + Math.floor(Date.now() / 60000);
    s.onload = () => (window.__BELLEAV_CATALOG__ ? res(window.__BELLEAV_CATALOG__) : rej(new Error('catalogue vide')));
    s.onerror = () => rej(new Error('catalogue introuvable'));
    document.head.appendChild(s);
    setTimeout(() => { s.remove(); rej(new Error('catalogue trop lent')); }, 3000);
  });
}

async function fetchFresh() {
  if (CONFIG.catalogUrl) {
    if (CONFIG.catalogUrl.endsWith('.js')) return loadScript(CONFIG.catalogUrl);
    return (await fetch(CONFIG.catalogUrl, { cache: 'no-cache' })).json();
  }
  const name = STORE === 'main' ? 'catalog' : STORE;
  const file = () => (window.__BV_FILE || fetch(`data/${name}.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  if (!firebaseConfig) {
    const demo = readLS('bv_demo_catalog', null); // publié depuis l'admin en mode démo (même navigateur)
    const d = demo || (await file());
    if (!d) throw new Error('catalogue introuvable');
    return d;
  }
  // Fichier du site d'abord (même serveur, le plus rapide). S'il a été publié par l'admin, il fait foi.
  const local = await file();
  if (local?.via === 'github') return local;
  const remote = loadScript(storageUrl(name + '.js')).catch(() => null);
  const r = await remote;
  if (r && (!local || r.publishedAt >= local.publishedAt)) return r;
  if (!local) throw new Error('catalogue introuvable');
  return local;
}

/** Affiche immédiatement le cache, puis rafraîchit en arrière-plan. */
export async function loadCatalog(onFresh) {
  const cached = readLS(CACHE, null);
  if (cached) setCatalog(cached);
  const p = fetchFresh().then((d) => {
    if (!d || !d.products) return;
    if (!cached || d.version !== cached.version) {
      setCatalog(d);
      writeLS(CACHE, d);
      if (cached) onFresh?.();
    }
  });
  if (cached) p.catch((e) => console.warn(e));
  else await p;
}

/* ---------------- Recherche ---------------- */
function lev1(a, b) { // distance d'édition ≤ 1 ?
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++d > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return d + (a.length - i) + (b.length - j) <= 1;
}
const SYN = { voile: 'hijab', foulard: 'hijab', echarpe: 'hijab', jupe: 'jilbab', fille: 'fillette', enfant: 'fillette', enfants: 'fillette', bebe: 'fillette', priere: 'priere isdal', robe: 'robe', abaya: 'abaya', abayat: 'abaya' };

export function score(p, q) {
  if (!q) return 1;
  const toks = q.split(' ').filter(Boolean);
  let sc = 0;
  for (let t of toks) {
    const alt = SYN[t];
    const words = p._text.split(' ');
    if (p._name.includes(t)) sc += p._name.startsWith(t) ? 6 : 4;
    else if (p._text.includes(t)) sc += 2;
    else if (alt && alt.split(' ').some((a) => p._text.includes(a))) sc += 2;
    else if (t.length > 3 && words.some((w) => lev1(w, t) || (w.length > 4 && lev1(w.slice(0, t.length), t)))) sc += 1;
    else return 0;
  }
  return sc;
}

export function query(f = {}) {
  const q = norm(f.q || '');
  let list = cat.products.map((p) => ({ p, s: score(p, q) })).filter((x) => x.s > 0);
  if (f.cat) {
    const cs = f.cat.split(',');
    list = list.filter((x) => cs.includes(x.p.category));
  }
  if (f.group) list = list.filter((x) => groupOf(x.p.category) === f.group);
  if (f.size) {
    const ss = f.size.split(',');
    list = list.filter((x) => (x.p.sizes || []).some((s) => ss.includes(s.label) && s.stock > 0));
  }
  if (f.color) {
    const cs = f.color.split(',');
    list = list.filter((x) => (x.p.colors || []).some((c) => cs.includes(c.name)));
  }
  if (f.min) list = list.filter((x) => x.p.price >= Number(f.min));
  if (f.max) list = list.filter((x) => x.p.price <= Number(f.max));
  if (f.promo) list = list.filter((x) => x.p._disc > 0);
  if (f.stock) list = list.filter((x) => x.p._stock > 0);
  if (f.new) list = list.filter((x) => x.p.isNew || Date.now() - x.p.createdAt < 21 * 864e5);
  const sorts = {
    pertinence: (a, b) => b.s - a.s || (b.p._stock > 0) - (a.p._stock > 0) || b.p.sold - a.p.sold,
    nouveautes: (a, b) => b.p.createdAt - a.p.createdAt,
    'prix-asc': (a, b) => a.p.price - b.p.price,
    'prix-desc': (a, b) => b.p.price - a.p.price,
    populaires: (a, b) => (b.p.sold || 0) - (a.p.sold || 0),
    remises: (a, b) => b.p._disc - a.p._disc,
    az: (a, b) => a.p.name.localeCompare(b.p.name, 'fr'),
  };
  const sort = f.sort || (q ? 'pertinence' : 'nouveautes');
  list.sort(sorts[sort] || sorts.pertinence);
  // les ruptures en dernier (sauf tri explicite par prix/nom)
  if (!['prix-asc', 'prix-desc', 'az'].includes(sort)) list.sort((a, b) => (b.p._stock > 0) - (a.p._stock > 0));
  return list.map((x) => x.p);
}

export function facets(products) {
  const sizes = new Map(), colors = new Map(), cats = new Map();
  let min = Infinity, max = 0;
  for (const p of products) {
    cats.set(p.category, (cats.get(p.category) || 0) + 1);
    for (const s of p.sizes || []) sizes.set(s.label, (sizes.get(s.label) || 0) + 1);
    for (const c of p.colors || []) if (!colors.has(c.name)) colors.set(c.name, c.hex);
    min = Math.min(min, p.price); max = Math.max(max, p.price);
  }
  const order = ['XS', 'S', 'S/M', 'M', 'L', 'L/XL', 'XL', 'XXL', '3XL', 'Taille unique'];
  const sizeList = [...sizes.keys()].sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    return (parseInt(a) || 999) - (parseInt(b) || 999) || a.localeCompare(b);
  });
  return { sizes: sizeList, colors: [...colors.entries()], cats, min: min === Infinity ? 0 : min, max };
}

export function related(p, n = 8) {
  return cat.products
    .filter((x) => x.id !== p.id && x._stock > 0)
    .map((x) => ({ x, s: (x.category === p.category ? 10 : 0) + (groupOf(x.category) === groupOf(p.category) ? 2 : 0) - Math.abs(x.price - p.price) / 2000 }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map((o) => o.x);
}

/** « Pour vous » : classé d'après ce que la personne a regardé ou aimé, sur son appareil uniquement. */
export function forYou(seen, liked, n = 12) {
  const w = new Map(), col = new Map();
  const add = (id, v) => {
    const p = cat.byId.get(id);
    if (!p) return;
    w.set(p.category, (w.get(p.category) || 0) + v);
    (p.colors || []).forEach((c) => col.set(c.name, (col.get(c.name) || 0) + v / 3));
  };
  seen.forEach((id, i) => add(id, 2 / (1 + i * 0.3)));
  liked.forEach((id) => add(id, 3));
  if (!w.size) return [];
  const skip = new Set([...seen.slice(0, 6), ...liked]);
  return cat.products
    .filter((p) => p._stock > 0 && !skip.has(p.id))
    .map((p) => ({ p, s: (w.get(p.category) || 0) * 2 + (p.colors || []).reduce((a, c) => a + (col.get(c.name) || 0), 0) + (p.featured ? 0.6 : 0) + Math.min(1, (p.sold || 0) / 100) }))
    .filter((x) => x.s > 1).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.p);
}

/** Pièces qui complètent un panier : autres catégories du même rayon, petits prix d'abord. */
export function complements(ids, n = 3) {
  const inCart = ids.map((id) => cat.byId.get(id)).filter(Boolean);
  if (!inCart.length) return [];
  const cats = new Set(inCart.map((p) => p.category)), grs = new Set(inCart.map((p) => groupOf(p.category)));
  const avg = inCart.reduce((a, p) => a + p.price, 0) / inCart.length;
  return cat.products
    .filter((p) => p._stock > 0 && !ids.includes(p.id) && !cats.has(p.category) && grs.has(groupOf(p.category)))
    .map((p) => ({ p, s: (p.price <= avg * 0.7 ? 3 : 0) + Math.min(2, (p.sold || 0) / 60) + (p.featured ? 0.5 : 0) }))
    .sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.p);
}
