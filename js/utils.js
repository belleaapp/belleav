// Utilitaires partagés (boutique + admin)
import { kindOf, typeOf, drawingOf } from './attrs.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Normalise un texte pour la recherche : minuscules, sans accents, sans ponctuation. */
export const norm = (s) =>
  String(s ?? '')
    .toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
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

/** Chiffres arabes (٠-٩, ۰-۹) écrits par certains claviers → 0-9 */
export const digits = (s) => String(s || '').replace(/[٠-٩۰-۹]/g, (d) => d.charCodeAt(0) & 15);
/** Téléphone algérien : 05/06/07 + 8 chiffres (accepte +213 / 00213) */
export function cleanPhone(p) {
  let s = digits(p).replace(/[^\d+]/g, '');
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

export function shapeFor(p) {
  const kind = kindOf(p), c = String(p.category || '');
  if (kind !== 'wear') return drawingOf(typeOf(p)) || (kind === 'shoe' ? 'flat' : 'bag');
  if (/pantalon|jean|short|jogging/.test(c)) return 'pants';
  if (/chemise|shirt|polo|veste|pull|sweat|haut/.test(c)) return 'shirt';
  if (c.includes('enfant')) return c.includes('priere') ? 'kidhijab' : 'kid';
  if (c.includes('hijab') || c.includes('khimar')) return 'hijab';
  return 'dress';
}

const BGS = ['#f3ece4', '#ece3d9', '#f6f1eb', '#e8e0d6'];
const HANGER = (y) => `<path d="M300 ${y} v-26 a16 16 0 1 0 -16 -16" fill="none" stroke="#9b8f84" stroke-width="5" stroke-linecap="round"/>`;
// d = silhouette, f = plis, x = détails (derrière), o = détails (devant), h = hauteur du cintre, y = ligne du sol
const SHAPES = {
  dress: { h: 152, d: 'M262 152 Q300 184 338 152 L398 170 Q436 184 450 228 L486 420 L444 434 L408 288 Q412 500 440 706 Q300 730 160 706 Q188 500 192 288 L156 434 L114 420 L150 228 Q164 184 202 170 Z', f: 'M300 186 Q296 440 300 716 M252 300 Q246 520 222 712 M348 300 Q354 520 378 712 M206 292 Q214 330 212 372 M394 292 Q386 330 388 372' },
  hijab: { d: 'M300 150 C222 150 182 220 182 300 C182 345 192 372 204 392 C152 452 124 560 132 690 Q300 716 468 690 C476 560 448 452 396 392 C408 372 418 345 418 300 C418 220 378 150 300 150 Z', f: 'M210 392 Q300 452 392 384 M196 420 Q286 520 402 420 M176 470 Q270 610 424 474 M232 560 Q220 640 226 700 M368 560 Q382 640 376 700', x: '<ellipse cx="300" cy="305" rx="64" ry="84" fill="BG" stroke="none"/>' },
  kid: { h: 236, d: 'M272 236 Q300 258 328 236 L366 250 L404 340 L374 354 L352 312 Q356 470 398 606 Q300 626 202 606 Q244 470 248 312 L226 354 L196 340 L234 250 Z', f: 'M300 262 L300 616 M264 330 Q258 480 236 610 M336 330 Q342 480 364 610' },
  kidhijab: { d: 'M300 220 C244 220 216 270 216 328 C216 360 222 380 232 394 C196 436 176 512 182 604 Q300 626 418 604 C424 512 404 436 368 394 C378 380 384 360 384 328 C384 270 356 220 300 220 Z', f: 'M236 396 Q300 440 366 390 M212 440 Q290 530 390 440 M250 520 Q240 570 244 612 M352 520 Q362 570 358 612', x: '<ellipse cx="300" cy="330" rx="46" ry="60" fill="BG" stroke="none"/>' },
  shirt: { h: 214, d: 'M258 214 Q300 246 342 214 L410 236 Q440 248 450 280 L478 420 L424 432 L408 342 L412 632 Q300 648 188 632 L192 342 L176 432 L122 420 L150 280 Q160 248 190 236 Z', f: 'M300 246 L300 640 M236 330 Q228 480 232 634 M364 330 Q372 480 368 634' },
  pants: { h: 190, d: 'M206 200 H394 L420 690 L330 696 L300 350 L270 696 L180 690 Z', f: 'M300 232 L300 350 M242 240 L224 684 M358 240 L376 684 M206 232 H394' },
  bag: { y: 690, d: 'M222 330 h156 a20 20 0 0 1 20 19 l22 300 a20 20 0 0 1 -20 21 h-200 a20 20 0 0 1 -20 -21 l22 -300 a20 20 0 0 1 20 -19 z', f: 'M206 420 H394 M300 420 V452', x: '<path d="M252 330 v-36 a48 48 0 0 1 96 0 v36" fill="none" stroke="FG" stroke-width="16"/>' },
  // Chaussures, vues de profil, pointe à gauche
  flat: { y: 512, d: 'M92 470 C104 432 156 420 206 410 C246 402 262 436 306 444 C366 454 414 432 446 396 C458 384 484 386 490 404 C500 436 506 466 504 494 L100 494 C90 492 88 482 92 470 Z', f: 'M112 474 C160 466 210 470 262 462 M452 402 C462 430 466 460 466 488', o: '<path d="M88 492 H506 V502 H96 Q88 502 88 492 Z" fill="#000" opacity=".38"/><path d="M196 414 q-26 -26 -36 -4 q10 16 36 4 q26 -26 38 -8 q-8 20 -38 8 Z" fill="FG" stroke="#000" stroke-opacity=".25" stroke-width="3"/>' },
  sneaker: { y: 536, d: 'M86 474 C96 436 160 432 206 408 C246 386 272 350 300 330 C322 314 346 330 364 344 C392 366 424 362 444 338 C454 326 482 326 490 344 C504 380 508 430 508 474 Z', f: 'M232 398 L270 428 M256 378 L294 408 M280 354 L318 384 M372 356 C366 410 384 446 420 474 M150 432 C184 440 200 456 206 474', o: '<path d="M82 474 H512 V500 Q512 522 490 522 H112 Q82 522 82 494 Z" fill="#fff" stroke="#000" stroke-opacity=".16" stroke-width="3"/>' },
  sandal: { y: 520, d: 'M84 478 C140 470 300 486 508 462 L508 490 Q508 506 490 506 L104 506 Q80 506 84 478 Z', f: 'M100 494 H500', x: '<path d="M150 478 C170 408 216 398 262 480 M262 480 C240 420 200 400 176 430" fill="none" stroke="FG" stroke-width="22" stroke-linecap="round"/><path d="M452 468 C440 400 420 372 392 356 C430 338 476 350 486 380 C494 410 494 440 492 466" fill="none" stroke="FG" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>' },
  mule: { y: 580, d: 'M92 540 C96 470 150 420 214 400 C262 386 300 410 318 446 C366 440 440 420 500 396 L506 414 C446 446 380 470 330 500 C250 548 160 560 92 552 Z', f: 'M128 520 C180 500 250 480 306 452 M214 404 C250 430 268 456 274 478', x: '<path d="M462 424 L508 402 L500 562 H476 Z" fill="FG"/>' },
  loafer: { y: 520, d: 'M88 476 C96 430 150 416 214 396 C262 380 290 366 326 372 C366 378 410 380 446 362 C466 354 488 362 494 384 C504 420 508 456 506 490 L98 490 C88 488 86 484 88 476 Z', f: 'M120 440 C168 446 226 436 286 392 M446 364 C458 404 464 446 466 484', o: '<path d="M84 488 H508 V508 H412 V498 H96 Q84 498 84 488 Z" fill="#000" opacity=".42"/><path d="M236 388 L300 372 L316 402 L250 422 Z" fill="FG" stroke="#000" stroke-opacity=".3" stroke-width="3"/>' },
  heel: { y: 580, d: 'M84 548 C92 506 140 486 186 466 C226 448 256 470 296 462 C360 450 408 400 438 352 C450 336 482 338 490 360 C504 402 510 440 500 470 C468 452 430 470 384 504 C330 544 270 564 200 564 L96 564 C84 562 82 556 84 548 Z', f: 'M108 542 C160 530 220 526 276 502 M446 352 C462 388 468 424 462 458', x: '<path d="M452 440 L504 440 L494 566 H474 Z" fill="FG"/>' },
  boot: { y: 566, d: 'M88 508 C96 470 160 456 214 432 C252 414 270 380 274 330 L282 226 Q388 208 490 226 C494 320 504 420 506 522 L96 522 C86 520 86 514 88 508 Z', f: 'M360 220 C352 290 352 340 372 400 M424 218 C432 290 432 340 412 400 M372 400 Q392 416 412 400 M130 486 C190 474 250 456 292 424', o: '<path d="M84 520 H508 V552 H408 V536 H98 Q84 536 84 520 Z" fill="#000" opacity=".45"/>' },
  // Accessoires
  pin: { y: 620, d: 'M206 300 a34 34 0 1 1 -.1 0 Z M300 260 a34 34 0 1 1 -.1 0 Z M394 300 a34 34 0 1 1 -.1 0 Z', f: 'M192 324 a20 20 0 0 1 14 -10 M286 284 a20 20 0 0 1 14 -10 M380 324 a20 20 0 0 1 14 -10', x: '<path d="M206 366 V600 M300 326 V600 M394 366 V600" fill="none" stroke="#a39a90" stroke-width="7" stroke-linecap="round"/><path d="M206 366 V372 M300 326 V332 M394 366 V372" stroke="FG" stroke-width="8"/>' },
  brooch: { y: 600, d: 'M300 408 C262 376 256 300 300 268 C344 300 338 376 300 408 Z M308 412 C322 364 392 332 432 366 C420 420 352 446 308 412 Z M306 424 C354 418 408 474 392 522 C340 528 298 474 306 424 Z M294 424 C302 474 260 528 208 522 C192 474 246 418 294 424 Z M292 412 C248 446 180 420 168 366 C208 332 278 364 292 412 Z', f: 'M300 392 V300 M324 404 L406 376 M318 436 L374 502 M282 436 L226 502 M276 404 L194 376', o: '<circle cx="300" cy="416" r="26" fill="#fff" stroke="#000" stroke-opacity=".2" stroke-width="3"/><circle cx="292" cy="408" r="7" fill="#fff"/>' },
  cap: { y: 610, d: 'M300 226 C206 226 168 300 170 384 C172 450 196 520 236 584 C278 598 322 598 364 584 C404 520 428 450 430 384 C432 300 394 226 300 226 Z', f: 'M214 300 C236 262 268 246 300 244 M386 300 C364 262 332 246 300 244 M196 420 C206 480 222 530 244 570 M404 420 C394 480 378 530 356 570', o: '<path d="M300 292 C246 292 226 340 228 392 C230 450 262 500 300 500 C338 500 370 450 372 392 C374 340 354 292 300 292 Z" fill="BG"/>' },
  belt: { y: 610, d: 'M300 250 C170 250 128 316 128 400 C128 492 190 560 300 560 C410 560 472 492 472 400 C472 316 430 250 300 250 Z', f: 'M150 470 C180 530 236 548 300 548 C364 548 420 530 450 470', o: '<path d="M300 290 C206 290 170 336 170 392 C170 452 220 494 300 494 C380 494 430 452 430 392 C430 336 394 290 300 290 Z" fill="BG"/><rect x="252" y="482" width="96" height="90" rx="14" fill="none" stroke="#c9a24e" stroke-width="13"/><path d="M300 527 H346" stroke="#c9a24e" stroke-width="10" stroke-linecap="round"/>' },
  cuff: { y: 640, d: 'M170 250 Q222 234 274 250 L286 590 Q232 610 178 590 Z M326 250 Q378 234 430 250 L422 590 Q368 610 314 590 Z', f: 'M172 286 Q222 272 275 286 M180 556 Q232 574 285 556 M325 286 Q378 272 428 286 M315 556 Q368 574 420 556 M206 320 L212 530 M394 320 L388 530' },
};

/** Visuel généré à la volée quand un produit n'a pas encore de photo. */
export function placeholder(p, i = 0) {
  const cols = p.colors && p.colors.length ? p.colors : [{ hex: '#c9a27e' }];
  const fg = cols[i % cols.length].hex || '#c9a27e';
  const bg = BGS[i % BGS.length];
  const S = SHAPES[shapeFor(p)];
  const dark = lum(fg) < 0.3;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="${fg}" stop-opacity=".22"/></linearGradient><linearGradient id="s" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".35" stop-color="#fff" stop-opacity="${dark ? 0.14 : 0.26}"/><stop offset=".65" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient></defs><rect width="600" height="800" fill="${bg}"/><rect width="600" height="800" fill="url(#b)"/>${kindOf(p) === 'shoe' ? '<g transform="translate(-45 -70) scale(1.15)">' : '<g>'}<ellipse cx="300" cy="${S.y || 726}" rx="${S.y ? 214 : 190}" ry="16" fill="#000" opacity=".08"/>${S.h ? HANGER(S.h) : ''}${(S.x || '').includes('FG') ? S.x.replaceAll('FG', fg) : ''}<path d="${S.d}" fill="${fg}"/><path d="${S.d}" fill="url(#s)"/><path d="${S.f}" fill="none" stroke="${dark ? '#fff' : '#000'}" stroke-opacity="${dark ? 0.16 : 0.13}" stroke-width="3" stroke-linecap="round"/>${(S.x || '').includes('BG') ? S.x.replace('BG', bg) : ''}${(S.o || '').replaceAll('FG', fg).replaceAll('BG', bg)}</g></svg>`;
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
