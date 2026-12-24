// Utilitaires partagés (boutique + admin)
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Normalise un texte pour la recherche : minuscules, sans accents, sans ponctuation. */
export const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[^a-z0-9؀-ۿ]+/g, ' ')
    .trim();

export const slugify = (s) => norm(s).replace(/\s+/g, '-').slice(0, 80) || 'produit';

export const money = (n, cur = 'DA') =>
  `${String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+$)/g, '\u00a0')}\u00a0${cur}`;

export const debounce = (fn, ms = 250) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};

export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

/* Chaque boutique a son propre espace dans le navigateur (panier, favoris, cache).
   La boutique définit globalThis.__BV_NS avant le chargement ; l'admin le laisse vide. */
const NS = globalThis.__BV_NS || '';
export const delLS = (k) => { try { localStorage.removeItem(NS + k); } catch {} };
export const readLS = (k, d) => {
  try {
    const v = localStorage.getItem(NS + k);
    return v == null ? d : JSON.parse(v);
  } catch {
    return d;
  }
};
export const writeLS = (k, v) => {
  try {
    localStorage.setItem(NS + k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const promoHash = (code) => sha256('belleav:' + String(code).trim().toUpperCase());

/** Code de commande lisible et difficile à deviner : BV-7K3P9Q2X (préfixe propre à chaque boutique) */
export function genOrderCode(prefix = 'BV') {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint8Array(8));
  return prefix + '-' + [...r].map((b) => A[b % A.length]).join('');
}

/** Téléphone algérien : 05/06/07 + 8 chiffres (accepte +213 / 00213) */
export function cleanPhone(p) {
  let s = String(p || '').replace(/[^\d+]/g, '');
  if (s.startsWith('+213')) s = '0' + s.slice(4);
  else if (s.startsWith('00213')) s = '0' + s.slice(5);
  else if (s.startsWith('213') && s.length === 12) s = '0' + s.slice(3);
  return s;
}
export const phoneOk = (p) => /^0[5-7]\d{8}$/.test(cleanPhone(p));
export const phoneIntl = (p) => '213' + cleanPhone(p).replace(/^0/, '');

export const toMs = (v) => {
  if (!v) return 0;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (v.seconds) return v.seconds * 1000;
  const d = Date.parse(v);
  return isNaN(d) ? 0 : d;
};
export const fmtDate = (v, withTime = true) => {
  const ms = toMs(v);
  if (!ms) return '—';
  return new Date(ms).toLocaleString(globalThis.document?.documentElement.lang === 'ar' ? 'ar-DZ' : 'fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
};
export const timeAgo = (v) => {
  const s = Math.floor((Date.now() - toMs(v)) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 7) return `il y a ${Math.floor(s / 86400)} j`;
  return fmtDate(v, false);
};

/* ---------- Produits ---------- */
export const totalStock = (p) => (p.sizes || []).reduce((a, s) => a + (Number(s.stock) || 0), 0);
export const discountPct = (p) =>
  p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;

export function shapeFor(cat = '') {
  const c = String(cat);
  if (/access|chauss|sac|basket/.test(c)) return 'acc';
  if (/pantalon|jean|short|jogging/.test(c)) return 'pants';
  if (/chemise|shirt|polo|veste|pull|sweat|haut/.test(c)) return 'shirt';
  if (c.includes('enfant')) return c.includes('priere') ? 'kidhijab' : 'kid';
  if (c.includes('hijab') || c.includes('khimar')) return 'hijab';
  return 'dress';
}

const BGS = ['#f3ece4', '#ece3d9', '#f6f1eb', '#e8e0d6'];
const HANGER = (y) => `<path d="M300 ${y} v-26 a16 16 0 1 0 -16 -16" fill="none" stroke="#9b8f84" stroke-width="5" stroke-linecap="round"/>`;
// d = silhouette, f = plis du tissu, x = détails, h = hauteur du cintre
const SHAPES = {
  dress: { h: 152, d: 'M262 152 Q300 184 338 152 L398 170 Q436 184 450 228 L486 420 L444 434 L408 288 Q412 500 440 706 Q300 730 160 706 Q188 500 192 288 L156 434 L114 420 L150 228 Q164 184 202 170 Z', f: 'M300 186 Q296 440 300 716 M252 300 Q246 520 222 712 M348 300 Q354 520 378 712 M206 292 Q214 330 212 372 M394 292 Q386 330 388 372' },
  hijab: { d: 'M300 150 C222 150 182 220 182 300 C182 345 192 372 204 392 C152 452 124 560 132 690 Q300 716 468 690 C476 560 448 452 396 392 C408 372 418 345 418 300 C418 220 378 150 300 150 Z', f: 'M210 392 Q300 452 392 384 M196 420 Q286 520 402 420 M176 470 Q270 610 424 474 M232 560 Q220 640 226 700 M368 560 Q382 640 376 700', x: '<ellipse cx="300" cy="305" rx="64" ry="84" fill="BG" stroke="none"/>' },
  kid: { h: 236, d: 'M272 236 Q300 258 328 236 L366 250 L404 340 L374 354 L352 312 Q356 470 398 606 Q300 626 202 606 Q244 470 248 312 L226 354 L196 340 L234 250 Z', f: 'M300 262 L300 616 M264 330 Q258 480 236 610 M336 330 Q342 480 364 610' },
  kidhijab: { d: 'M300 220 C244 220 216 270 216 328 C216 360 222 380 232 394 C196 436 176 512 182 604 Q300 626 418 604 C424 512 404 436 368 394 C378 380 384 360 384 328 C384 270 356 220 300 220 Z', f: 'M236 396 Q300 440 366 390 M212 440 Q290 530 390 440 M250 520 Q240 570 244 612 M352 520 Q362 570 358 612', x: '<ellipse cx="300" cy="330" rx="46" ry="60" fill="BG" stroke="none"/>' },
  shirt: { h: 214, d: 'M258 214 Q300 246 342 214 L410 236 Q440 248 450 280 L478 420 L424 432 L408 342 L412 632 Q300 648 188 632 L192 342 L176 432 L122 420 L150 280 Q160 248 190 236 Z', f: 'M300 246 L300 640 M236 330 Q228 480 232 634 M364 330 Q372 480 368 634' },
  pants: { h: 190, d: 'M206 200 H394 L420 690 L330 696 L300 350 L270 696 L180 690 Z', f: 'M300 232 L300 350 M242 240 L224 684 M358 240 L376 684 M206 232 H394' },
  acc: { d: 'M222 330 h156 a20 20 0 0 1 20 19 l22 300 a20 20 0 0 1 -20 21 h-200 a20 20 0 0 1 -20 -21 l22 -300 a20 20 0 0 1 20 -19 z', f: 'M206 420 H394 M300 420 V452', x: '<path d="M252 330 v-36 a48 48 0 0 1 96 0 v36" fill="none" stroke="FG" stroke-width="16"/>' },
};

/** Visuel généré à la volée quand un produit n'a pas encore de photo. */
export function placeholder(p, i = 0) {
  const cols = p.colors && p.colors.length ? p.colors : [{ hex: '#c9a27e' }];
  const fg = cols[i % cols.length].hex || '#c9a27e';
  const bg = BGS[i % BGS.length];
  const S = SHAPES[shapeFor(p.category)];
  const dark = lum(fg) < 0.3;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="${fg}" stop-opacity=".22"/></linearGradient><linearGradient id="s" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".35" stop-color="#fff" stop-opacity="${dark ? 0.14 : 0.26}"/><stop offset=".65" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient></defs><rect width="600" height="800" fill="${bg}"/><rect width="600" height="800" fill="url(#b)"/><ellipse cx="300" cy="726" rx="190" ry="16" fill="#000" opacity=".08"/>${S.h ? HANGER(S.h) : ''}${(S.x || '').includes('FG') ? S.x.replace('FG', fg) : ''}<path d="${S.d}" fill="${fg}"/><path d="${S.d}" fill="url(#s)"/><path d="${S.f}" fill="none" stroke="${dark ? '#fff' : '#000'}" stroke-opacity="${dark ? 0.16 : 0.13}" stroke-width="3" stroke-linecap="round"/>${(S.x || '').includes('BG') ? S.x.replace('BG', bg) : ''}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** Luminosité perçue d'une couleur #rrggbb (0 = noir, 1 = blanc) */
export function lum(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

/** Adresse affichable d'une image. Les photos publiées sur GitHub sont relatives à la boutique ("media/…") :
    l'admin, hébergé ailleurs, renseigne globalThis.__BV_MEDIA (préfixe) et __BV_PREVIEW (envois pas encore en ligne). */
export function media(u) {
  if (!u || /^(https?:|data:|blob:)/.test(u)) return u || '';
  return globalThis.__BV_PREVIEW?.[u] || (globalThis.__BV_MEDIA || '') + u;
}

/** Version légère d'une photo pour les listes. L'admin envoie les deux : « …-l.webp » et « …-s.webp ». */
export const thumb = (u) => String(u).replace(/-l\.webp$/, '-s.webp');

export function productImages(p) {
  if (p.images && p.images.length) return p.images.map(media);
  const n = Math.max(2, (p.colors || []).length);
  return Array.from({ length: n }, (_, i) => placeholder(p, i));
}
/** Index de la photo à montrer pour une couleur (-1 = pas de photo associée) */
export function imageForColor(p, i) {
  if (!p.images?.length) return i;
  const c = p.colors?.[i];
  return c?.img ? p.images.indexOf(c.img) : -1;
}
