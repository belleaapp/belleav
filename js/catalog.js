// Catalogue : chargé depuis le fichier publié par l'admin (Firebase Storage / Hosting).
// Le client ne fait AUCUNE lecture Firestore pour afficher les produits.
import { firebaseConfig, CONFIG, STORE } from './config.js';
import { norm, readLS, writeLS, totalStock, discountPct } from './utils.js';
import { FABRICS, TYPES, kindOf, typeOf, labelOf } from './attrs.js';
import { lang } from './i18n.js';

const CACHE = 'bv_catalog_cache';
export const cat = { data: null, products: [], byId: new Map(), bySlug: new Map(), cats: new Map(), settings: {}, site: {}, groups: [] };

const DEFAULT_SITE = {
  id: 'main', name: 'Soumi-Store', logo: ['Soumi', 'Store'], gender: 'f', prefix: 'SO',
  groups: [
    { id: 'femme', label: 'Femme' },
    { id: 'enfant', label: 'Fillettes', title: 'Espace Fillettes', text: 'Des tenues douces et modestes de 2 à 12 ans, assorties à maman.' },
  ],
};
/** Accord selon le public de la boutique : g('cliente', 'client') */
export const g = (f, m) => (cat.site.gender === 'm' ? m : f);
export const mainGroup = () => cat.groups[0].id;
export const groupOf = (catId) => cat.cats.get(catId)?.group || mainGroup();
/** Catégories qui ont au moins un produit : une catégorie vide ne se montre pas. */
export const catsUsed = () => { const used = new Set(cat.products.map((p) => p.category)); return [...cat.cats.values()].filter((c) => used.has(c.id)); };
export const catsOf = (gid) => catsUsed().filter((c) => (c.group || mainGroup()) === gid);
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
  // En arabe : le nom arabe s'il est renseigné dans l'admin, sinon le français. Les commandes gardent toujours le nom français.
  const L = (o, k) => (lang === 'ar' && o[k + 'Ar']) || o[k];
  if (lang === 'ar') cat.settings = { ...cat.settings, ...Object.fromEntries(Object.entries(cat.settings.ar || {}).filter(([k, v]) => v && k !== 'hero' && k !== 'pages')), hero: { ...cat.settings.hero, ...Object.fromEntries(Object.entries(cat.settings.ar?.hero || {}).filter(([, v]) => v)) } };
  cat.cats = new Map((data.categories || []).map((c) => [c.id, { ...c, _fr: c.name, name: L(c, 'name'), description: L(c, 'description') }]));
  cat.products = (data.products || []).filter((p) => cat.cats.has(p.category)).map((p) => ({
    ...p,
    _fr: p.name,
    name: L(p, 'name'),
    description: L(p, 'description'),
    _stock: totalStock(p),
    _disc: discountPct(p),
    _rate: rating(p.reviews),
    _kind: kindOf(p),
    get _type() { return once(this, '_type', typeOf(this)); },
    // Index de recherche : calculé à la première recherche, pas à l'ouverture
    get _fab() { return once(this, '_fab', FABRICS.filter(([, ...w]) => w.some((x) => ` ${norm(p.material + ' ' + p.name)} `.includes(` ${norm(x).split(' ')[0]} `))).map((x) => x[0])); },
    get _text() { return once(this, '_text', norm([p.name, p.nameAr, cat.cats.get(p.category)?._fr, cat.cats.get(p.category)?.nameAr, p.sku, labelOf(TYPES[this._kind] || [], this._type), (p.tags || []).join(' '), (p.occasions || []).join(' '), (p.colors || []).map((c) => c.name).join(' '), p.material, p.description, p.descriptionAr].join(' '))); },
    get _name() { return once(this, '_name', norm(p.name + ' ' + (p.nameAr || ''))); },
  }));
  cat.byId = new Map(cat.products.map((p) => [p.id, p]));
  cat.bySlug = new Map(cat.products.map((p) => [p.slug || p.id, p]));
}

/** Moyenne et « comment ça taille » à partir des avis publiés. Aucun avis : rien n'est affiché. */
export function rating(list) {
  const l = (list || []).filter((r) => r.r >= 1 && r.r <= 5);
  if (!l.length) return null;
  const fit = { petit: 0, normal: 0, grand: 0 };
  l.forEach((r) => { if (r.f in fit) fit[r.f]++; });
  return { n: l.length, avg: l.reduce((a, r) => a + r.r, 0) / l.length, fit, fits: fit.petit + fit.normal + fit.grand };
}

const once = (o, k, value) => (Object.defineProperty(o, k, { value }), value);

/** Fonce une couleur jusqu'à ce qu'un texte de cette couleur se lise bien sur le fond (contraste 4,5). */
function readable(hex, bg) {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16) || 0);
  const L = (c) => c.map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const b = L(rgb(bg));
  if (b < 0.4) return hex;
  let c = rgb(hex);
  for (let i = 0; i < 30 && (b + 0.05) / (L(c) + 0.05) < 4.6; i++) c = c.map((v) => v * 0.96);
  return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/** Couleurs de la boutique (choisies dans l'admin) : quelques variables suffisent, le reste en découle. */
export function applyTheme(t) {
  const st = document.documentElement.style;
  if (t?.accent) t = { ...t, accent: readable(t.accent, t.bg || '#fbf8f4') };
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

async function fetchFresh(early) {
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
  if (local) early(local); // affiché tout de suite : la vérification ci-dessous ne doit pas faire attendre
  const r = await loadScript(storageUrl(name + '.js')).catch(() => null);
  if (r && (!local || r.publishedAt >= local.publishedAt)) return r;
  if (!local) throw new Error('catalogue introuvable');
  return local;
}

/** Affiche immédiatement le cache, puis rafraîchit en arrière-plan. */
export async function loadCatalog(onFresh) {
  const cached = readLS(CACHE, null);
  if (cached) setCatalog(cached);
  let shown = cached;
  const show = (d) => {
    if (!d?.products || d.version === shown?.version) return;
    setCatalog(d);
    writeLS(CACHE, d);
    if (shown) onFresh?.();
    shown = d;
  };
  let first;
  const ready = new Promise((r) => (first = r));
  const p = fetchFresh((d) => { if (!cached) { show(d); first(); } }).then(show);
  if (cached) p.catch((e) => console.warn(e));
  else await Promise.race([ready, p]);
}

/* ---------------- Recherche ---------------- */
/** a et b diffèrent-ils d'au plus `max` lettres (faute, oubli, inversion) ? */
function near(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
      best = Math.min(best, c[j]);
    }
    if (best > max) return false;
    p2 = p; p = c;
  }
  return p[b.length] <= max;
}

// Façons d'écrire courantes en Algérie : français, arabe, arabe en lettres latines
const SYN = {};
for (const [to, from] of Object.entries({
  hijab: 'voile foulard echarpe chale tarha hidjab hidjeb hijeb hejab hidjabe حجاب حجابات طرحه شال فولار',
  jilbab: 'jelbab djilbab djelbab jilbeb jelbeb jupe جلباب جلابيب تنوره',
  khimar: 'khemar khimare khmar خمار خمارات',
  abaya: 'abayat abeya abaia abayas abya 3baya عبايه عبايات عباءه',
  robe: 'roba robba fostan fustan fustane fistan فستان فساتين روب',
  ensemble: 'tenue completes ensemblat طقم اطقم',
  isdal: 'priere prieres salat sala isdale sdal اسدال صلاه',
  fillette: 'fille filles enfant enfants bebe petite bnat bnati bent tofla atfal بنات بنت طفله اطفال',
  pantalon: 'sarwal serwal seroual سروال بنطلون',
  sac: 'cabas cartable sakoche sakado chanta حقيبه حقائب شنطه صاك',
  epingle: 'epingles aiguille dabous دبوس دبابيس', broche: 'brouche بروش بروشات',
  chaussure: 'chaussures shoes soulier souliers godasse sabat sebat sabbat sebbat spadri حذاء احذيه صباط سباط',
  basket: 'baskets sneaker sneakers tennis espadrille espadrilles سبادري سبرديله باسكيت',
  ballerine: 'ballerines balerine balerina باليرينا', sandale: 'sandales sandal صندل صنادل', mule: 'mules claquette claquettes tongs chlaka شلاكه مول',
  escarpin: 'escarpins talon talons kaab كعب', bottine: 'bottines botte bottes boots بوتين بوت جزمه', mocassin: 'mocassins مقصان موكاسان',
  ceinture: 'ceintures hzam hizam حزام احزمه', manchette: 'manchettes gants gant قفازات اكمام', bonnet: 'bonnets bandeau tahtia بونيه بندانه',
  noir: 'black kahla k7al ka7la اسود سوداء', blanc: 'white bida abyed ابيض بيضاء', beige: 'بيج', rose: 'pink wardi وردي', bordeaux: 'rouge red ahmar احمر عنابي',
  vert: 'green khadra akhdar اخضر', bleu: 'blue marine zarga azrak ازرق', gris: 'gray grey رمادي', moka: 'marron brun kahwi بني',
  fete: 'aid eid 3id عيد حفله', mariage: 'mariee 3ers soiree زفاف عرس سهره',
})) from.split(' ').forEach((w) => { SYN[w] = to; });
/** 7ijab → hijab, 3abaya → abaya, 5imar → khimar */
const arabizi = (t) => (/[a-z]/.test(t) && /\d/.test(t) ? t.replace(/7/g, 'h').replace(/3/g, 'a').replace(/5/g, 'kh').replace(/9/g, 'q').replace(/2/g, '').replace(/aa+/g, 'a') : t);
/** Un mot de la recherche, sous toutes ses formes : [forme, poids] */
function forms(t) {
  const l = [t, arabizi(t), SYN[t], SYN[arabizi(t)]];
  const stem = t.replace(/^ال(?=.{3})/, '').replace(/(es|e|s|x)$/, '');
  if (stem !== t && stem.length > 2) l.push(stem, SYN[stem]);
  return [...new Set(l.filter(Boolean))];
}
/** Début de mot en lettres latines (« talon » ne trouve pas « pantalon ») ; partout en arabe, où l'article se colle au mot. */
const has = (text, x) => (/^[a-z0-9]/.test(x) ? (' ' + text).includes(' ' + x) : text.includes(x));
function wordScore(p, t) {
  for (const x of forms(t)) {
    if (has(p._name, x)) return p._name.startsWith(x) ? 6 : 4;
    if (has(p._text, x)) return 2;
  }
  const a = arabizi(t);
  if (a.length < 4) return 0;
  const max = a.length > 6 ? 2 : 1;
  const words = p._words ||= [...new Set(p._text.split(' ').filter((w) => w.length > 3))];
  if (words.some((w) => near(w, a, max) || (w.length > a.length && near(w.slice(0, a.length), a, 1)))) return 1;
  return Object.keys(SYN).some((k) => k.length > 4 && near(k, a, 1) && p._text.includes(SYN[k])) ? 1 : 0;
}
export function score(p, q) {
  if (!q) return 1;
  let sc = 0;
  for (const t of q.split(' ').filter((x) => x && !STOP.has(x))) {
    const s = wordScore(p, t);
    if (!s) return 0;
    sc += s;
  }
  return sc || 1;
}
const STOP = new Set('de du des la le les un une et a au pour en avec d l pas في من و مع'.split(' '));
/** Rien de trouvé avec tous les mots : les articles qui en contiennent le plus. */
export function closest(q, n = 8) {
  const toks = norm(q).split(' ').filter((x) => x && !STOP.has(x));
  return cat.products.filter((p) => p._stock > 0).map((p) => { const s = toks.map((t) => wordScore(p, t)); return { p, k: s.filter(Boolean).length, s: s.reduce((a, b) => a + b, 0) }; })
    .filter((x) => x.k).sort((a, b) => b.k - a.k || b.s - a.s || (b.p.sold || 0) - (a.p.sold || 0)).slice(0, n).map((x) => x.p);
}

/** Filtres tirés des caractéristiques du produit (js/attrs.js) */
const ATTR = { type: (p) => (p._type ? [p._type] : []), heel: (p) => (p.heel ? [p.heel] : []), occ: (p) => p.occasions || [], fab: (p) => p._fab, opa: (p) => (p.opacity ? [p.opacity] : []), cut: (p) => (p.cut ? [p.cut] : []), len: (p) => (p.length ? [p.length] : []) };

/** « 38 » en chaussures n'est pas « 38 » en robe : les pointures portent un p dans les filtres (size=M,p38). */
export const sizeKey = (p, label) => (p._kind === 'shoe' ? 'p' : '') + label;
export const isPointure = (k) => /^p\d/.test(k);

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
    list = list.filter((x) => (x.p.sizes || []).some((s) => ss.includes(sizeKey(x.p, s.label)) && s.stock > 0));
  }
  if (f.color) {
    const cs = f.color.split(',');
    list = list.filter((x) => (x.p.colors || []).some((c) => cs.includes(c.name)));
  }
  for (const [k, get] of Object.entries(ATTR)) {
    if (!f[k]) continue;
    const vs = f[k].split(',');
    list = list.filter((x) => get(x.p).some((v) => vs.includes(v)));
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
    avis: (a, b) => (b.p._rate ? b.p._rate.avg - 1 / b.p._rate.n : 0) - (a.p._rate ? a.p._rate.avg - 1 / a.p._rate.n : 0),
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
  const attr = Object.fromEntries(Object.keys(ATTR).map((k) => [k, new Map()]));
  let min = Infinity, max = 0;
  for (const p of products) {
    for (const k in ATTR) for (const v of ATTR[k](p)) attr[k].set(v, (attr[k].get(v) || 0) + 1);
    cats.set(p.category, (cats.get(p.category) || 0) + 1);
    for (const s of p.sizes || []) sizes.set(sizeKey(p, s.label), (sizes.get(sizeKey(p, s.label)) || 0) + 1);
    for (const c of p.colors || []) if (!colors.has(c.name)) colors.set(c.name, c.hex);
    min = Math.min(min, p.price); max = Math.max(max, p.price);
  }
  const order = ['XS', 'S', 'S/M', 'M', 'L', 'L/XL', 'XL', 'XXL', '3XL', 'Taille unique'];
  const sizeList = [...sizes.keys()].sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    return (parseInt(a) || 999) - (parseInt(b) || 999) || a.localeCompare(b);
  });
  return { sizes: sizeList.filter((s) => !isPointure(s)), points: [...sizes.keys()].filter(isPointure).sort((a, b) => parseFloat(a.slice(1)) - parseFloat(b.slice(1))), colors: [...colors.entries()], cats, attr, min: min === Infinity ? 0 : min, max };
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
  const avg = inCart.reduce((a, p) => a + p.price, 0) / inCart.length, turn = new Map();
  return cat.products
    .filter((p) => p._stock > 0 && !ids.includes(p.id) && !cats.has(p.category) && grs.has(groupOf(p.category)))
    .map((p) => ({ p, s: (p.price <= avg * 0.7 ? 3 : 0) + Math.min(2, (p.sold || 0) / 60) + (p.featured ? 0.5 : 0) }))
    .sort((a, b) => b.s - a.s)
    // La meilleure pièce de chaque catégorie d'abord, puis la deuxième : hijab, chaussures, sac… plutôt que quatre épingles
    .map((x) => { const k = turn.get(x.p.category) || 0; turn.set(x.p.category, k + 1); return { p: x.p, k }; })
    .sort((a, b) => a.k - b.k).slice(0, n).map((x) => x.p);
}
