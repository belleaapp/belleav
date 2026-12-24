// Composants d'interface génériques : toasts, modale, tiroirs, navigation
import { $, money, esc } from './utils.js';
import { CONFIG } from './config.js';
import { I } from './icons.js';

export const currency = document.documentElement.lang === 'ar' ? 'دج' : CONFIG.currency;
export const fmt = (n) => money(n, currency);

/* ---------- Bouton Retour ----------
   Il ferme d'abord ce qui est ouvert (panier, filtres, photo…), annule ensuite les filtres un par un,
   et ramène à l'endroit exact où l'on était dans la liste. */
const POS = (globalThis.__BV_NS || '') + 'bv_pos';
let places = {}, here = null, undo = 0;
try { places = JSON.parse(sessionStorage.getItem(POS)) || {}; } catch {}
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const overlaid = () => !!history.state?.ov;

/** Retient où l'on en est sur la page affichée (défilement, nombre d'articles chargés…). */
export function keepPlace(more) {
  if (!here) return;
  places[here] = { y: Math.round(scrollY), ...more };
  const ks = Object.keys(places);
  if (ks.length > 60) ks.slice(0, 20).forEach((k) => delete places[k]);
  try { sessionStorage.setItem(POS, JSON.stringify(places)); } catch {}
}
/** À chaque changement de page. Renvoie la place retenue si l'on revient en arrière, sinon null. */
export function arrive() {
  if (undo || document.querySelector('.filters.open')) return null; // même page, un panneau est en cours
  const k = history.state?.k;
  const back = k && k !== here ? places[k] || null : null;
  here = k || newKey();
  if (!k || overlaid()) history.replaceState({ k: here }, '');
  return back;
}
const enterOverlay = () => { clearTimeout(undo); undo = 0; if (!overlaid()) history.pushState({ k: here, ov: 1 }, ''); };
const leaveOverlay = () => { if (overlaid() && !undo) undo = setTimeout(() => { undo = 0; if (overlaid()) history.back(); }, 0); };

export function go(path) {
  const h = '#' + path;
  if (location.hash === h) { leaveOverlay(); window.dispatchEvent(new Event('route')); }
  else if (overlaid()) { clearTimeout(undo); undo = 0; location.replace(h); } // le tiroir ouvert ne laisse pas d'étape vide dans l'historique
  else location.hash = path;
}
/** Filtres et tri. replace : frappe en cours, qui ne doit pas créer une étape par lettre. */
export function setParams(params, replace = false) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== false)).toString();
  const url = '#/boutique' + (qs ? '?' + qs : '');
  if (url === location.hash) return;
  if (replace || overlaid()) history.replaceState(history.state, '', url);
  else history.pushState({ k: newKey() }, '', url);
  window.dispatchEvent(new Event('route'));
}
/** Panneau de filtres sur téléphone : Retour revient à la liste d'avant, « Voir les articles » la garde filtrée. */
export function openSheet(el) { lastFocus = document.activeElement; el.classList.add('open'); document.body.classList.add('lock'); el.dataset.from = location.hash; enterOverlay(); el.querySelector('button')?.focus({ preventScroll: true }); }
export function closeSheet(el) {
  el.classList.remove('open'); document.body.classList.remove('lock');
  if (el.dataset.from === location.hash) leaveOverlay(); else { history.replaceState({ k: newKey() }, ''); arrive(); }
  lastFocus?.focus?.({ preventScroll: true });
}
window.addEventListener('popstate', () => {
  if (history.state?.ov) { if (!document.querySelector('.open')) history.replaceState({ k: history.state.k }, ''); return; }
  const s = document.querySelector('.filters.open');
  if (s) { s.classList.remove('open'); document.body.classList.remove('lock'); }
  if (document.querySelector('.drawer.open,.search-panel.open,.modal.open')) closeAll();
});

export function toast(msg, { type = 'ok', action, href, ms = 3200 } = {}) {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast toast-' + type;
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="toast-ic">${type === 'ok' ? I.check : I.close}</span><span>${esc(msg)}</span>${action ? `<a href="${href}" class="toast-act">${esc(action)}</a>` : ''}`;
  box.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, ms);
}

let lastFocus = null;
const BEHIND = ['.skip', '#announce', '#header', '#view', '#footer', '.bottom-nav'];
const behind = (off) => BEHIND.forEach((s) => { const e = $(s); if (e) e.inert = off; });
export function openPanel(id) {
  const from = document.activeElement;
  closeAll(false);
  lastFocus = from === document.body ? null : from;
  enterOverlay();
  behind(true); // clavier et lecteur d'écran restent dans le panneau ouvert
  $('#' + id).classList.add('open');
  $('#overlay').classList.add('show');
  document.body.classList.add('lock');
  setTimeout(() => $('#' + id).querySelector('input,button,a')?.focus({ preventScroll: true }), 50);
}
export function closeAll(restore = true) {
  document.querySelectorAll('.drawer.open,.search-panel.open,.modal.open').forEach((e) => e.classList.remove('open'));
  behind(false);
  leaveOverlay();
  $('#overlay').classList.remove('show');
  document.body.classList.remove('lock');
  if (restore && lastFocus) { lastFocus.focus?.({ preventScroll: true }); lastFocus = null; }
}

export function openModal(html, onMount, cls = '', label = '') {
  const m = $('#modal');
  m.className = 'modal ' + cls;
  m.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" ${label ? `aria-label="${esc(label)}"` : ''}><button class="modal-x icon-btn" data-close aria-label="Fermer">${I.close}</button>${html}</div>`;
  openPanel('modal');
  onMount?.(m.querySelector('.modal-box'));
}
