// Écritures client vers Firebase : commandes + messages de contact (SDK chargé uniquement au moment de commander)
import { firebaseConfig, CONFIG, colPath } from './config.js';
import { readLS, writeLS, digits } from './utils.js';

let fbp = null;
function fb() {
  if (!fbp) {
    fbp = Promise.all([import(`${CONFIG.firebaseSdk}/firebase-app.js`), import(`${CONFIG.firebaseSdk}/firebase-firestore.js`)]).then(([a, fs]) => {
      const app = a.getApps()[0] || a.initializeApp(firebaseConfig);
      return { fs, db: fs.getFirestore(app) };
    });
  }
  return fbp;
}
/** Prépare le SDK dès l'arrivée sur la page commande : l'envoi est ensuite immédiat. */
export const warmUp = () => { if (firebaseConfig) fb().catch(() => { fbp = null; }); };
const demoCol = (c) => readLS('bv_db_' + c, {});
const demoSave = (c, v) => writeLS('bv_db_' + c, v);

export async function placeOrder(order) {
  if (!firebaseConfig) {
    const all = demoCol('orders');
    all[order.id] = { ...order, createdAt: Date.now() };
    demoSave('orders', all);
    await new Promise((r) => setTimeout(r, 600));
    return order.id;
  }
  if (navigator.onLine === false) throw new Error('hors ligne');
  const { fs, db } = await soon(fb()).catch((e) => { fbp = null; throw e; });
  const ref = fs.doc(db, colPath('orders'), order.id);
  try {
    await soon(fs.setDoc(ref, { ...order, createdAt: fs.serverTimestamp() }));
  } catch (e) {
    // Un essai précédent est peut-être arrivé sans que la réponse nous parvienne : le même numéro est alors refusé.
    if (e.code === 'permission-denied' && (await soon(fs.getDoc(ref)).catch(() => null))?.exists()) return order.id;
    // Sans réponse, Firestore garderait l'envoi en attente : on l'abandonne pour repartir proprement au prochain essai.
    if (e.slow) { fbp = null; fs.terminate(db).catch(() => {}); }
    throw e;
  }
  return order.id;
}
/** Sur un réseau coupé, Firestore attend sans fin et sans erreur : on rend la main au bout de 15 secondes. */
const soon = (p, ms = 15000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('pas de réponse'), { slow: true })), ms))]);

const seen = new Map(); // la même commande redemandée dans la minute n'est pas relue
/** Suivi : lecture ponctuelle d'UNE commande, uniquement à la demande de la cliente. */
export async function getOrder(code) {
  code = digits(code).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^([A-Z]{2,4})([A-Z0-9]{8})$/, '$1-$2'); // « so aaaa1111 », tiret oublié
  if (!code) return null;
  if (!firebaseConfig) return demoCol('orders')[code] || null;
  if (Date.now() - seen.get(code)?.at < 6e4) return seen.get(code).o;
  try {
    const { fs, db } = await soon(fb());
    const snap = await soon(fs.getDoc(fs.doc(db, colPath('orders'), code)));
    const o = snap.exists() ? snap.data() : null;
    if (o) seen.set(code, { at: Date.now(), o });
    return o;
  } catch (e) {
    console.warn(e);
    return undefined; // pas de réponse : à ne pas confondre avec « commande introuvable »
  }
}

export async function sendMessage(msg) {
  const data = { ...msg, read: false };
  if (!firebaseConfig) {
    const all = demoCol('messages');
    const id = 'm' + Date.now();
    all[id] = { ...data, id, createdAt: Date.now() };
    demoSave('messages', all);
    return;
  }
  if (navigator.onLine === false) throw new Error('hors ligne');
  const { fs, db } = await soon(fb()).catch((e) => { fbp = null; throw e; });
  await soon(fs.addDoc(fs.collection(db, colPath('messages')), { ...data, createdAt: fs.serverTimestamp() }));
}
