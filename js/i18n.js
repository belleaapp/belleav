// Langue de la boutique. Le site est écrit en français ; en arabe, js/ar.js traduit chaque texte
// au moment où il apparaît. Les clientes francophones ne téléchargent rien de plus.
export const lang = document.documentElement.lang === 'ar' ? 'ar' : 'fr';
let T = (s) => s;
/** Traduit un texte qui ne passe pas par la page (titre de l'onglet…). */
export const tr = (s) => T(s);

const ATTRS = ['placeholder', 'aria-label', 'title'];
const SKIP = 'script,style,textarea,[translate="no"]';
const node = (n) => {
  const t = n.data;
  if (!/[A-Za-zÀ-ÿ]/.test(t) || n.parentElement?.closest(SKIP)) return;
  const x = T(t);
  if (x !== t) n.data = x;
};
const attrs = (el) => {
  if (el.closest?.('[translate="no"]')) return;
  for (const a of ATTRS) {
    const v = el.getAttribute?.(a);
    if (!v) continue;
    const x = T(v);
    if (x !== v) el.setAttribute(a, x);
  }
};
function walk(root) {
  if (root.nodeType === 3) return node(root);
  if (root.nodeType !== 1) return;
  attrs(root);
  root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(attrs);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) node(w.currentNode);
}
export async function startLang() {
  if (lang !== 'ar') return;
  T = (await import('./ar.js')).translate;
  walk(document.body);
  // Appelé avant l'affichage : le français n'apparaît jamais à l'écran
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') node(m.target);
      else attrs(m.target);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
export function setLang(l) {
  try { localStorage.setItem('bv_lang', l); } catch {}
  location.reload();
}
