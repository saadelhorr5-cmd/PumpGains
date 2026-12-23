# CODE_GUIDE.md — Guide de soutenance orale (PumpGains)

Ce document explique le role de chaque fichier du projet et les lignes cles a savoir presenter devant un jury.

---

## 1. `index.html`
- **Role** : Squelette HTML5 semantique unique (Single Page Application avec routeur hash `#/...`). Contient l'en-tete verre (`header`), la navigation bureau et mobile, la zone de rendu principale (`#app`), le pied de page, le tiroir panier (`#cart-drawer`), la zone toasts (`#toast-root`), la banniere hors-ligne (`#offline-banner`) et la zone cachee `#pdf-stage` pour la generation de factures.
- **Points cles** :
  - Chargement **100 % local** des bibliotheques (`libs/tailwind.js`, `chart.umd.min.js`, `gsap.min.js`, `sweetalert2.all.min.js`, `html2pdf.bundle.min.js`) et entree unique ES Module (`<script type="module" src="js/main.js">`).
  - Balise `<meta http-equiv="Content-Security-Policy">` limitant les scripts a `'self'`.
  - Utilisation exclusive de proprietes logiques Tailwind (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`) afin que le passage en arabe RTL fonctionne sans duplication de classes.

## 2. `css/theme.css`
- **Role** : Definit les polices locales `@font-face` (`Archivo Black` et `Tajawal`), les variables CSS des themes sombre (`[data-theme="dark"]`) et clair (`[data-theme="light"]`), les animations (marquee, pulse du bouton panier, skeleton, tiroir, apparition `.pg-reveal`), les separateurs obliques (`clip-path`) et les styles d'impression.
- **Points cles** :
  - La mascotte utilise `mix-blend-mode: lighten` en mode sombre pour se fondre dans le fond noir, et s'affiche dans une carte noire avec halo vert en mode clair.
  - `@media (prefers-reduced-motion: reduce)` desactive les animations pour l'accessibilite.

## 3. `js/config.js`
- **Role** : Centralise toutes les constantes globales (`APP_NAME`, `SLOGAN_AR`, `WHATSAPP_NUMBER`, `CURRENCY`, `DEFAULT_LANG`, `SHOW_DEMO_ACCOUNTS`), la liste des villes marocaines, les paliers `GORILLA_RANKS`, les cles `STORAGE_KEYS` et l'objet `UI` contenant les classes Tailwind reutilisables.

## 4. `js/utils.js`
- **Role** : Boite a outils transversale partagee par tous les modules.
- **Fonctions cles** :
  - `esc(value)` : echappe `& < > " '` pour prevenir toute attaque XSS dans les templates HTML.
  - `debounce(fn, wait)` : retarde l'execution d'une recherche (300 ms).
  - `calcPumpScore(product)` et `calcSupplementMetrics(product)` : calcul du score qualite/prix (0-100), cout par dose et cout pour 25 g de proteines.
  - `exportCSV()` : cree un `Blob` UTF-8 avec BOM pour telecharger un fichier CSV compatible Excel.
  - `resizeImageFile()` : redimensionne via `<canvas>` une image importee par l'admin sous 300 Ko en base64.
  - `makeFallbackSvg()` et `bindImageFallbacks()` : garantissent qu'aucune image ne reste cassee.

## 5. `js/i18n.js`
- **Role** : Systeme multilingue maison base sur 3 dictionnaires (`fr`, `en`, `ar`) et la fonction `t(key)`.
- **Points cles** : `setLang(lang)` met a jour `document.documentElement.lang` et `document.documentElement.dir` (`rtl` pour l'arabe, `ltr` sinon), sauvegarde dans `localStorage` et rafraichit tous les elements `[data-i18n]`.

## 6. `data/products.js`
- **Role** : Catalogue complet des **100 produits** repartis equitablement sur 10 categories (10 produits par categorie), plus les 10 categories et des avis initiaux. Chaque produit inclut `id`, `sku`, `name`, `category`, `brand`, `price`, `stock`, `rating`, `image`, `description`, `goals[]`, `options[]`, et pour les complements `servings`, `proteinPerServing`, `servingSize`.

## 7. `js/storage.js`
- **Role** : Couche de persistance `localStorage`.
- **Points cles** :
  - Classe ES6 `BaseRepository` (`getAll`, `getById`, `create`, `update`, `remove`, `reset`) instanciee une fois pour chacune des 5 entites (`productsRepo`, `categoriesRepo`, `ordersRepo`, `usersRepo`, `couponsRepo`).
  - `ensureSeeded()` : initialise les 100 produits, 9 utilisateurs (dont `admin@pumpgains.ma` et `client@pumpgains.ma`), 4 coupons et 45 commandes deterministes sur les 6 derniers mois.
  - `getGorillaRank(userId)` : calcule le niveau de fidelite selon le total des commandes au statut `delivered`.
  - `getFlashPumpProducts()` : choisit 3 produits deterministes par date (`todayKey()`) ou ceux configures par l'admin.

## 8. `js/auth.js`
- **Role** : Inscription, connexion, gestion de session et controles d'acces.
- **Points cles** :
  - `hashPassword(password, saltHex)` : utilise l'API WebCrypto `crypto.subtle` avec **PBKDF2 SHA-256 (100 000 iterations)** et un sel aleatoire de 16 octets.
  - Protection brute-force : `recordFailure()` bloque un email pendant 5 minutes apres 5 tentatives echouees.
  - `getCurrentUser()` verifie le jeton, l'expiration et que l'utilisateur n'est ni supprime ni bloque.
  - `requireAdmin()` leve une erreur si l'utilisateur n'a pas le role `"admin"`.

## 9. `js/cart.js`
- **Role** : Gestion du panier (tiroir + page dediee), coupons, checkout, message WhatsApp et export PDF.
- **Points cles** :
  - `computeCartSummary()` : **recalcule toujours** les prix unitaires depuis `productsRepo` (jamais depuis le panier stocke) puis applique dans l'ordre la remise coupon, la remise Gorilla Rank et la regle de livraison gratuite.
  - Au checkout : verification finale du stock, decrementation du stock, creation de la commande `PG-YYYY-XXXX`, puis ouverture directe de `https://wa.me/...` depuis le gestionnaire `submit` pour eviter le blocage des popups.
  - `downloadOrderPDF()` : injecte un gabarit HTML utilisant uniquement des couleurs hexadecimales dans `#pdf-stage` avec alignement RTL dynamique, charge les 4 graisses locales de `Tajawal` via `URL(..., window.location.href)` et retire les feuilles Tailwind v4 (`oklch`/`color-mix`) dans `onclone` avant d'appeler `html2pdf()`.

## 10. `js/shop.js`
- **Role** : Vues publiques du magasin (`Accueil`, `Boutique`, `Fiche produit`, `Mon Compte`).
- **Points cles** :
  - Recherche avec debounce et suggestions en direct, 6 filtres combines (categorie, marque, objectif, note min, prix max, stock), 6 modes de tri, pagination et bascule grille/liste.
  - Compte a rebours vers minuit sur les offres Flash Pump et gestion des avis clients.

## 11. `js/coach.js`
- **Role** : Fonctionnalites signatures **Gorilla Coach** et **Comparateur**.
- **Points cles** :
  - Formule de Mifflin-St Jeor pour les calories/macros + graphique doughnut Chart.js.
  - Algorithme glouton `buildStack(goal, budget)` selectionnant le meilleur complement par categorie dans le budget mensuel.
  - Comparateur jusqu'a 3 produits avec graphique radar Chart.js.

## 12. `js/admin.js`
- **Role** : Back-office complet protege par `requireAdmin()`.
- **Points cles** :
  - Tableau de bord : 6 KPIs animes et 6 graphiques Chart.js de types differents (`line`, `doughnut`, `bar`, `bar` horizontal, `pie`, `polarArea`) mis a jour avec `chart.update()` selon la periode et la categorie.
  - Un seul objet de configuration `getEntityConfig(entity)` pilote les listes paginables (`10/25/50`), triables, filtrables, l'export CSV, les formulaires dynamiques (avec options/objectifs produits et synchronisation de stock sur statut commande) et les fiches details PDF des **5 entites CRUD**.
  - Protection empechant un admin de se bloquer ou se retrograder lui-meme.

## 13. `js/main.js`
- **Role** : Point d'entree de l'application (`boot()`), routeur hash `#/...`, synchronisation du mode hors-ligne (`navigator.onLine`) et **ecouteur global unique** `document.addEventListener("click")` lisant les attributs `data-action`.
