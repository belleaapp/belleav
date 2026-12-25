# Soumi-Store — Plateforme de vente de vêtements modestes

Plateforme complète pour vendre des **hijabs, abayas, khimars, robes et ensembles pour femmes**, avec un **petit espace Fillettes** (2–12 ans).

La plateforme est répartie sur **deux dépôts GitHub**, donc **deux sites GitHub Pages** :

| Dépôt | Site | Rôle |
|---|---|---|
| `soumi-store` (celui-ci) | https://belleaapp.github.io/belleav/ | **Boutique** des clientes, installable comme application (PWA « Soumi-Store ») + règles Firebase |
| `soumi-store-admin` | https://belleaapp.github.io/soumi-store-admin/ | **Administration** : gère les produits, commandes, stocks et paramètres de la boutique |

Les deux sites partagent la même base Firebase (`soumistore-86e14`). L'admin écrit dans Firebase et publie le catalogue ; la boutique ne fait que l'afficher.

Aucune étape de compilation : HTML, CSS et JavaScript purs (modules ES). Le SDK Firebase est chargé depuis le CDN de Google.

---

## 1. Essayer tout de suite (mode démo, sans Firebase)

```bash
cd belleav
python3 -m http.server 8080
```

- Boutique : http://localhost:8080/ (dans ce dépôt)
- Admin : lancez le même serveur dans le dépôt `soumi-store-admin` — identifiants démo : `admin@soumi-store.dz` / `admin123`

En mode démo, tout est stocké dans le navigateur. Les deux sites partagent les mêmes données (même origine) : une commande passée sur la boutique **apparaît en temps réel** dans l'admin, et un produit publié depuis l'admin apparaît sur la boutique.

---

## 2. Architecture : comment le client ne provoque aucune lecture

```
 ADMIN (connecté)                       FIREBASE                        SITE GITHUB PAGES
 ───────────────                        ────────                        ─────────────────
 Produits, catégories,  ── écrit ──►  Firestore (privé)
 promos, paramètres
        │
        └── « Publier » ─────────────────────────────────────────►  data/catalog.json, media/…
                                                                              │
 Commandes, messages    ◄── lit ───   Firestore  ◄── crée seulement ── Boutique (cliente)
```

- **Le catalogue** est un fichier du site, remplacé à chaque publication depuis l'admin. La boutique le télécharge comme une image : **aucune lecture Firestore ni Storage**, quel que soit le nombre de visites. Il est gardé dans le navigateur (affichage immédiat), puis vérifié en arrière-plan.
- **Publication automatique** (activée par défaut) : les modifications rapprochées partent ensemble, environ 40 secondes après la dernière. Les simples mouvements de stock sont regroupés sur 10 minutes au plus. GitHub Pages met ensuite le site à jour en une minute environ. Le bouton « Publier » envoie tout de suite.
- **Les clientes n'écrivent que** des commandes et des messages (création seule, contenu validé par les règles).
- **Suivi de commande** : seule exception, une lecture ponctuelle d'**un seul** document, déclenchée par la cliente avec son numéro (non devinable) et son téléphone.
- **Codes promo** publiés sous forme d'empreinte (SHA-256) : ils ne sont pas lisibles dans le code de la boutique. Un code « première commande » ou « une fois » est refusé sur un appareil qui a déjà commandé ; l'admin vérifie ensuite le numéro de téléphone.
- **Commandes en double ou fausses** : la même commande renvoyée dans les 24 heures, ou la cinquième en une heure, demande une confirmation. Un champ invisible arrête les robots simples.

### Langues, avis, retours en stock

- **Français et arabe** : la boutique suit la langue du téléphone, un bouton permet d'en changer. Les textes du site sont traduits dans `js/ar.js`. Les noms arabes des produits et catégories se remplissent dans l'admin. Les commandes arrivent toujours en français.
- **Avis vérifiés** : le formulaire (`#/avis/NUMÉRO`) ne s'ouvre que pour une commande livrée, avec le bon téléphone. L'avis arrive dans *Messages* de l'admin et n'apparaît sur la fiche qu'après publication.
- **« Prévenez-moi »** : une demande de retour en stock arrive aussi dans *Messages*, avec le message WhatsApp déjà prêt.
- **Coupures de réseau** : une commande sans réponse après 15 secondes peut être renvoyée avec le même numéro. Elle n'est jamais enregistrée deux fois.
- **À chaque modification du code**, changez `V` dans `sw.js`.

---

## 3. Brancher Firebase (quand vous êtes prêt)

1. **Créer le projet** sur https://console.firebase.google.com → *Ajouter un projet*.
2. **Rester sur le forfait gratuit (Spark)** : aucune carte bancaire. Firebase Storage n'est pas utilisé, les photos et le catalogue sont sur GitHub.
3. **Activer les services** :
   - *Authentication* → Méthode de connexion → **E-mail/Mot de passe**, puis *Utilisateurs* → *Ajouter un utilisateur* (votre compte admin).
   - *Firestore Database* → Créer (région `europe-west`, mode production).
4. **Déclarer l'administratrice** : Firestore → *Commencer une collection* `admins` → ID du document = **UID** de l'utilisateur (visible dans Authentication), avec un champ libre, par ex. `email`. Astuce : si vous vous connectez à l'admin avant cette étape, l'UID s'affiche à l'écran avec un bouton pour le copier.
5. **Coller la configuration Web** (Paramètres du projet → Vos applications → `</>` Web) dans les **deux** fichiers :
   - `js/config.js` de ce dépôt → `export const firebaseConfig = { ... }`
   - `js/config.js` du dépôt `soumi-store-admin` → même objet
6. **Publier les règles** : Firestore → *Règles*, collez le contenu de `firestore.rules`, puis *Publier*.
7. **Premier remplissage** : dans l'admin, *Paramètres → Données & sauvegarde → Importer les exemples* (43 produits de démonstration), ou créez directement vos propres produits. Le catalogue est publié automatiquement.
8. Dans `js/config.js` de l'admin, renseignez `SHOP_URL` avec l'adresse de la boutique (pour les liens « Voir sur la boutique »).

9. **Mise en ligne** : dans l'admin, *Boutiques → Mise en ligne*, connectez GitHub. Le catalogue (`data/…json`) et les photos (`media/…`) sont envoyés dans ce dépôt.

---

## 4. Fonctionnalités

### Boutique cliente
- Accueil : bannière, univers (catégories), nouveautés, promotions, coups de cœur, **espace Fillettes**, meilleures ventes, vus récemment, arguments de réassurance
- **Recherche instantanée** tolérante aux fautes et aux accents (« abaia » → abaya), synonymes (voile → hijab), recherches récentes, suggestions
- **Chaussures et accessoires** : types avec photo (baskets, sandales, sacs, broches…) reconnus d'après le nom du produit ou choisis dans l'admin, hauteur de talon, pointures séparées des tailles de vêtement, conseil de pointure d'après la longueur du pied
- **Filtres** : catégories, tailles disponibles, couleurs, prix (saisie + tranches), en stock, promotions, nouveautés ; filtres actifs sous forme de pastilles ; état conservé dans l'URL (partageable)
- **Tri** : pertinence, nouveautés, meilleures ventes, prix croissant/décroissant, plus fortes remises, A→Z ; chargement progressif
- **Fiche produit** : galerie (swipe mobile, miniatures, zoom), couleurs, tailles avec stock (épuisé barré, « plus que 2 »), quantité, guide des tailles, dates de livraison estimées (calculées depuis *Paramètres → Livraison → Délai affiché*, vendredi non compté), mention « vous ouvrez le colis avant de payer » (à activer au même endroit), partage WhatsApp/Facebook, produits similaires, barre d'achat fixe sur mobile
- Ajout rapide depuis les listes, **favoris**, panier latéral + page panier, barre « livraison offerte dès… », **codes promo**
- **Commande en une page** : 69 wilayas, livraison domicile / stop desk avec tarifs par wilaya, validation du téléphone algérien, mémorisation des coordonnées, **paiement à la livraison**
- Page de confirmation + bouton « Confirmer sur WhatsApp », **suivi de commande** avec frise chronologique, historique « Mes commandes » sur l'appareil
- Contact (formulaire → admin), pages Livraison, Retours, Guide des tailles, FAQ, À propos
- **Application installable** (PWA : icône, plein écran, raccourcis, fonctionnement hors-ligne de base), design responsive mobile d'abord, accessibilité clavier

### Panneau d'administration
- Connexion sécurisée (Firebase Auth + liste `admins`), réinitialisation du mot de passe
- **Tableau de bord** : chiffre d'affaires, commandes, panier moyen, taux de livraison (avec évolution), ventes par jour, statuts, meilleures ventes, top wilayas, alertes de stock faible, commandes à traiter
- **Commandes en temps réel** (son et notification à chaque nouvelle commande) : onglets par statut, recherche, filtres wilaya/dates, tri, pagination, actions groupées
  - Fiche commande : étapes (Nouvelle → Confirmée → En préparation → Expédiée → Livrée / Annulée / Retournée), boutons d'appel et messages WhatsApp pré-remplis (confirmation, expédition), historique des clientes (alerte si annulations répétées), alerte si le prix diffère du catalogue, transporteur, n° de suivi, frais modifiables, note interne
  - **Stock automatique** : déduit à la confirmation, restitué en cas d'annulation ou de retour
  - Commande manuelle (téléphone, Instagram…), **impression des bons de commande**, export CSV (Excel)
- **Produits** : recherche, filtres (rupture, stock faible, promo, sans photo…), tri, pagination, activation en un clic, duplication, actions groupées (mettre en ligne, masquer, changer de catégorie, remise %, supprimer)
  - Éditeur : photos multiples (glisser-déposer, réordonner, photo principale, compression WebP automatique), couleurs (nuancier + couleurs personnalisées), tailles prédéfinies (S→XXL, 52→60, fillettes…) avec stock par taille, prix barré avec calcul de la remise, aperçu en direct, raccourci Ctrl+S
- **Catégories** (espaces Femme / Fillettes, ordre du menu, image, visibilité), **clientes** (segments Fidèle / Régulière / Nouvelle / À risque, historique, export), **codes promo** (%, montant fixe, minimum d'achat, expiration, statistiques d'utilisation), **messages** (boîte de réception, réponse via WhatsApp)
- **Paramètres** : infos de la boutique, réseaux sociaux, bandeau d'annonce, bannière d'accueil, **tarifs de livraison des 69 wilayas** (domicile / bureau / désactivation), seuil de livraison offerte, textes des pages, sauvegarde/restauration JSON, export du catalogue, import des données d'exemple, préférences (publication automatique, son)
- Recherche globale (touche `/`), responsive (gestion possible depuis un téléphone)

---

## 5. Obtenir un vrai fichier APK (Android)

La boutique est déjà une PWA installable (bouton « Installer l'application » dans le menu, ou « Ajouter à l'écran d'accueil »). Pour publier un **APK / AAB sur le Play Store** une fois le site en ligne :

- **Le plus simple** : https://www.pwabuilder.com → saisissez l'adresse de la boutique → *Package for stores* → Android. Vous obtenez un APK signé (Trusted Web Activity) nommé « Soumi-Store ».
- Alternative : Capacitor (`@capacitor/android`), si vous voulez des fonctions natives (notifications push…).

---

## 6. Personnalisation rapide
- Couleurs et polices de la boutique : variables en haut de `css/style.css`
- Logo / icône : `icons/icon.svg` (+ PNG 192/512)
- Tarifs de livraison par défaut : `js/wilayas.js` (modifiables ensuite dans l'admin)
- Tant qu'un produit n'a pas de photo, un visuel élégant est généré automatiquement selon sa catégorie et sa couleur

---

## 7. Lancer une autre boutique (homme, enfant…)
1. Une seule fois : Firebase → Firestore → Règles, collez `firestore.rules`, puis « Publier ».
2. Admin → *Boutiques → Nouvelle boutique* : modèle, nom, identifiant (ex. `homme`). Ajoutez les produits, ils sont publiés.
3. La boutique est visible à l'adresse du site suivie de `?store=homme`.

**Lui donner son propre site** : copiez ce dépôt sous un autre nom, mettez `data-store="homme"` dans la première balise de `index.html`, adaptez le titre, la description, `manifest.webmanifest` et les icônes, activez Pages, puis indiquez l'adresse et le dépôt dans *Boutiques → Identité & couleurs → Adresse et dépôt GitHub*. La clé GitHub de l'admin doit aussi avoir accès à ce dépôt.

Données : la boutique principale est à la racine de Firestore, les autres dans `boutiques/{identifiant}/…`.

## 8. Wilayas, communes, partage
- `js/wilayas.js` : 69 wilayas (loi 26-06 d'avril 2026). Les onze nouvelles reprennent le tarif de leur wilaya d'origine tant que vous ne les modifiez pas.
- `data/communes.json` : 1 541 communes, tirées du paquet npm `geoalgeria` 3.0.0 (noms et codes sous licence MIT, © 2025-2026 Yasser's studio). Chargé seulement sur la page de commande.
- `p/*.html` : créés par l'admin à chaque publication par GitHub, pour que les liens partagés montrent la photo et le prix.
- `js/legal.js` : textes par défaut des conditions de vente et de la confidentialité. À faire relire avant de vendre.
