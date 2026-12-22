// ⚙️ Configuration de la boutique Soumi-Store
// 1) Console Firebase > Paramètres du projet > Vos applications > Application Web > "Config"
// 2) Collez l'objet ci-dessous (le même que dans admin/js/config.js).
// Tant que firebaseConfig vaut null, la boutique tourne en MODE DÉMO :
//    catalogue local (data/catalog.json) + commandes stockées dans le navigateur.
export const firebaseConfig = {
  apiKey: "AIzaSyB0m0B7hXeXwcVofAkzqIMk52X9T9eHF1U",
  authDomain: "soumistore-86e14.firebaseapp.com",
  projectId: "soumistore-86e14",
  storageBucket: "soumistore-86e14.firebasestorage.app",
  messagingSenderId: "481578859376",
  appId: "1:481578859376:web:dd8bfbb8d30a2088c1adb5",
};
// Boutique affichée. Se règle dans index.html : <html data-store="main">.
// Un même site peut aussi montrer une autre boutique avec ?store=homme (créée depuis l'admin).
export const STORE = globalThis.__BV_STORE || 'main';
/** Emplacement Firestore : la boutique principale est à la racine, les autres sous boutiques/{id}. */
export const colPath = (col) => (STORE === 'main' ? col : `boutiques/${STORE}/${col}`);

export const CONFIG = {
  // Adresse forcée du catalogue. null = automatique : le fichier publié sur GitHub (data/…json),
  // ou celui de Firebase Storage s'il est plus récent.
  catalogUrl: null,
  firebaseSdk: 'https://www.gstatic.com/firebasejs/10.12.2',
  pageSize: 24,
  currency: 'DA',
};
