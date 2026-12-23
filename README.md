# PumpGains — كول باش تولي غوووووول

**SUPPLEMENTS · GEAR · SPORT**

Application e-commerce front-end pour le marche marocain (prix en dirhams `DH`), dediee a la nutrition sportive, aux equipements de musculation, aux accessoires et aux vetements de sport.

## Lancer le projet en local

Open the project with the Live Server extension (right click on index.html > Open with Live Server).

> **Note :** `crypto.subtle` (hachage PBKDF2 des mots de passe) exige `http://127.0.0.1:5500` (ou `localhost`) fourni par Live Server. Ne pas ouvrir `index.html` directement en `file://`.

## Comptes de demonstration

Visibles sur la page de connexion lorsque `SHOW_DEMO_ACCOUNTS = true` dans `js/config.js` :

| Role | Email | Mot de passe |
| :--- | :--- | :--- |
| **Admin** | `admin@pumpgains.ma` | `Admin@123` |
| **Client** | `client@pumpgains.ma` | `Client@123` |

## Fonctionnalites principales

- **Catalogue 100 produits** sur 10 categories (Proteines, Creatine, Acides amines, Vitamines, Bruleurs, Halteres, Bancs/Cardio, Accessoires, Vetements, Sacs/Shakers), avec photos locales hors-ligne et images de secours SVG.
- **Boutique avancee** : recherche instantanee (debounce 300 ms + suggestions), filtres multi-criteres (categorie, marque, objectif, note min, prix max, stock), tri (dont meilleur *Pump Score*), pagination, vue grille/liste et skeletons.
- **Fiches produits & Signatures** :
  - **Pump Score (0-100)**, cout par dose et cout pour 25 g de proteines.
  - **Gorilla Coach (`#/coach`)** : calcul Mifflin-St Jeor (calories + macros + graphique Chart.js), construction gloutonne d'un stack adapte au budget en DH, ajout complet au panier en 1 clic.
  - **Gorilla Rank** : 5 paliers de fidelite (`Bebe Singe`, `Chimpanze`, `Orang-outan`, `Gorille`, `Dos Argente`) calcules sur les commandes livrees, avec remise automatique.
  - **Flash Pump** : 3 offres quotidiennes deterministes a `-20%` avec compte a rebours vers minuit (ou selection manuelle admin).
  - **Comparateur (`#/compare`)** : jusqu'a 3 produits cote a cote + radar Chart.js.
- **Panier, Coupons, Checkout WhatsApp & Facture PDF** : tiroir anime, fusion panier invite/utilisateur, recalcul strict des prix depuis le catalogue, paiement a la livraison, message WhatsApp pre-rempli en francais vers `+212776470690`, facture PDF generee localement via `html2pdf.js` (FR/AR RTL/EN).
- **Espace Administration (`#/admin/dashboard`)** : 6 KPIs animes, 6 graphiques Chart.js de types differents avec filtres periode/categorie, CRUD complet pour 5 entites (`Produits`, `Categories`, `Commandes`, `Utilisateurs`, `Coupons`) avec un `BaseRepository` unique, export CSV/PDF, parametres globaux, sauvegarde/restauration JSON et mode maintenance.
- **Multilingue & Themes** : Francais, Arabe (RTL complet via `dir="rtl"` et utilitaires logiques Tailwind `ms-*`/`me-*`/`ps-*`/`pe-*`), Anglais, theme sombre par defaut et theme clair.

## Securite front-end (et limites honnetes)

Une application purement front-end stockee dans `localStorage` possede des **limites structurelles** : tout utilisateur ayant acces aux DevTools du navigateur peut inspecter ou modifier son `localStorage`, et il n'existe aucun serveur pour verifier l'integrite des jetons ou stocker des secrets. Dans ce cadre purement client, PumpGains applique les bonnes pratiques suivantes :

1. **PBKDF2 SHA-256 (100 000 iterations)** via `crypto.subtle` avec un sel aleatoire de 16 octets par utilisateur (aucun mot de passe en clair).
2. **Protection anti brute-force** : 5 echecs de connexion sur un email verrouillent les tentatives pendant 5 minutes.
3. **Jetons de session** generes par `crypto.getRandomValues` avec expiration (2h ou 7 jours avec *Rester connecte*) et re-validation dans `getCurrentUser()`.
4. **Gardes de routes et controle d'acces metier** : `requireAdmin()` est appele a l'entree de chaque fonction d'administration (jamais uniquement dans l'interface).
5. **Protection XSS & Validation** : echappement systematiquement applique via `esc()`, utilisation de `textContent`, bornage des nombres via `clampNumber()`, recalcul integral des prix du panier a partir du catalogue au checkout, champ honeypot a l'inscription et balise `<meta http-equiv="Content-Security-Policy">`.

## Notes d'implementation

- Les visuels de marque (`assets/brand/*.png`) et les polices (`assets/fonts/*.ttf`) sont stockes localement afin que le site fonctionne entierement hors-ligne.
- Toutes les bibliotheques JS (`libs/`) sont des versions locales epinglees sans aucune dependance distante au chargement.
