// Mouvement : apparitions au défilement, article qui vole vers le panier, transitions de page.
// Règles suivies : 100 à 500 ms, uniquement transform/opacity, et tout s'arrête si l'appareil
// demande « réduire les animations ».
import { $, $$ } from './utils.js';

const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => mq.matches;

/* ---------- Apparition au défilement ---------- */
let io = null;
if ('IntersectionObserver' in window) {
  io = new IntersectionObserver((entries) => {
    let i = 0;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.style.setProperty('--d', Math.min(i++, 6) * 55 + 'ms');
      e.target.classList.add('in');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
}
export function reveal(root, now = false) {
  const els = $$('[data-reveal]:not(.in), .grid > .card:not(.in), .cat-tile:not(.in)', root);
  if (!io || calm() || now) return els.forEach((el) => el.classList.add('in'));
  // Articles déjà à l'écran : montrés tout de suite. L'animation est pour ce qui arrive en défilant.
  const seen = els.map((el) => el.matches('.grid > .card') && el.getBoundingClientRect().top < innerHeight);
  els.forEach((el, i) => (seen[i] ? el.classList.add('in', 'now') : io.observe(el)));
}

/* ---------- L'article vole vers le panier ---------- */
export function flyToCart(img) {
  const target = $('#cartBtn');
  if (!img || !target || calm() || !img.animate) return Promise.resolve();
  const a = img.getBoundingClientRect(), b = target.getBoundingClientRect();
  if (!a.width || a.bottom < 0 || a.top > innerHeight) return Promise.resolve();
  const w = Math.min(a.width, 150), h = w * 1.33;
  const x0 = a.left + a.width / 2 - w / 2, y0 = Math.max(70, a.top + a.height / 2 - h / 2);
  const dx = b.left + b.width / 2 - (x0 + w / 2), dy = b.top + b.height / 2 - (y0 + h / 2);
  const g = document.createElement('img');
  g.src = img.currentSrc || img.src;
  g.alt = '';
  g.className = 'fly';
  g.style.cssText = `left:${x0}px;top:${y0}px;width:${w}px;height:${h}px`;
  document.body.appendChild(g);
  const an = g.animate([
    { transform: 'none', opacity: 1, borderRadius: '16px' },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 60}px) scale(.62) rotate(-4deg)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.08)`, opacity: 0.3, borderRadius: '80px' },
  ], { duration: 560, easing: 'cubic-bezier(.5,0,.3,1)' });
  return an.finished.catch(() => {}).then(() => g.remove());
}

/* ---------- Transition de page : la photo touchée devient la photo de la fiche ---------- */
let tapped = null, plain = true; // plain : clic hors de la page (tiroir, recherche…), déjà animé de son côté
document.addEventListener('click', (e) => {
  plain = !e.target.closest('#view, .header, .bottom-nav');
  const a = e.target.closest('a[href^="#/produit/"]');
  tapped = a ? (a.closest('.card, .deck-item, .stage')?.querySelector('.card-media img, .deck-img img, .stage-f.on img') || a.querySelector('img')) : null;
}, true);

export function transition(update) {
  const from = tapped;
  tapped = null;
  if (!document.startViewTransition || plain || calm() || document.hidden) return update();
  if (from?.isConnected) from.style.viewTransitionName = 'piece';
  const vt = document.startViewTransition(() => {
    if (from) from.style.viewTransitionName = '';
    update();
    const to = from && $('.g-main');
    if (to) to.style.viewTransitionName = 'piece';
  });
  vt.finished.catch(() => {}).then(() => { const to = $('.g-main'); if (to) to.style.viewTransitionName = ''; });
}

/* ---------- Pétales sur la page de remerciement (une seule fois) ---------- */
export function petals(host, colors) {
  if (calm()) return;
  const box = document.createElement('div');
  box.className = 'petals';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--c:${colors[i % colors.length]};--t:${2.2 + (i % 5) * 0.35}s;--w:${(i % 7) * 0.12}s;--x:${((i * 53) % 120) - 60}px"></i>`).join('');
  host.appendChild(box);
  setTimeout(() => box.remove(), 5500);
}
