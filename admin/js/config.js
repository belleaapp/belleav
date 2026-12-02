// ⚙️ Configuration du panneau d'administration Soumi-Store
// Collez ici la MÊME configuration Firebase que dans boutique/js/config.js.
// Tant que firebaseConfig vaut null : MODE DÉMO (données dans ce navigateur,
// identifiants : admin@soumi-store.dz / admin123).
export const firebaseConfig = {
  apiKey: "AIzaSyB0m0B7hXeXwcVofAkzqIMk52X9T9eHF1U",
  authDomain: "soumistore-86e14.firebaseapp.com",
  projectId: "soumistore-86e14",
  storageBucket: "soumistore-86e14.firebasestorage.app",
  messagingSenderId: "481578859376",
  appId: "1:481578859376:web:dd8bfbb8d30a2088c1adb5",
};
/* Exemple :
export const firebaseConfig = {
  apiKey: "AIza....",
  authDomain: "belleav-xxxx.firebaseapp.com",
  projectId: "belleav-xxxx",
  storageBucket: "belleav-xxxx.firebasestorage.app",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:xxxxxxxx"
};
*/
export const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
// Adresse publique de la boutique (pour les liens "Voir sur la boutique")
// Adresse de la boutique (site séparé). En local, on utilise le dossier voisin.
export const SHOP_URL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '../boutique/' : 'https://soumi-store.web.app/';
export const CURRENCY = 'DA';
