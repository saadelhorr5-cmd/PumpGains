import { DEFAULT_LANG, STORAGE_KEYS } from "./config.js";

// Dictionnaire francais (langue par defaut)
const fr = {
  nav_home: "Accueil", nav_shop: "Boutique", nav_coach: "Gorilla Coach", nav_compare: "Comparer",
  nav_account: "Compte", nav_admin: "Admin", nav_cart: "Panier", nav_login: "Connexion",
  nav_register: "Inscription", nav_logout: "Deconnexion",
  search_placeholder: "Rechercher whey, creatine, halteres...",
  hero_badge: "N°1 Nutrition & Gear au Maroc",
  hero_cta_shop: "Decouvrir la boutique", hero_cta_coach: "Lancer Gorilla Coach",
  stat_products: "Produits", stat_clients: "Athletes actifs", stat_delivery: "Livraison Maroc", stat_satisfaction: "Avis positifs",
  sec_categories: "Nos Categories", sec_categories_sub: "10 univers pour construire ta masse, ta force et ton endurance.",
  sec_flash: "Flash Pump du jour", sec_flash_sub: "3 offres a -20% qui changent chaque jour a minuit.",
  sec_bestsellers: "Meilleures ventes", sec_arrivals: "Nouveautes", sec_brands: "Nos marques exclusives",
  benefit_delivery_t: "Livraison 24/48h", benefit_delivery_d: "Partout au Maroc, gratuite des 500 DH.",
  benefit_wa_t: "Support WhatsApp", benefit_wa_d: "Un conseiller repond rapidement pour confirmer.",
  benefit_cod_t: "Paiement a la livraison", benefit_cod_d: "Commande sans carte bancaire, en toute confiance.",
  benefit_quality_t: "Qualite certifiee", benefit_quality_d: "Formules selectionnees pour des resultats reels.",
  newsletter_t: "Rejoins la Meute PumpGains", newsletter_d: "Offres Flash, promos exclusives et conseils entrainement.",
  newsletter_btn: "S'inscrire", newsletter_ok: "Merci ! Tu es inscrit a la newsletter.",
  filter_all: "Tous", filter_category: "Categorie", filter_brand: "Marque", filter_goal: "Objectif",
  filter_price_max: "Prix max", filter_instock: "En stock seulement", filter_rating: "Note min",
  filter_reset: "Reinitialiser", sort_label: "Trier", sort_default: "Pertinence",
  sort_price_asc: "Prix croissant", sort_price_desc: "Prix decroissant",
  sort_rating: "Mieux notes", sort_value: "Meilleur Pump Score", sort_newest: "Nouveautes",
  shop_empty: "Aucun produit ne correspond a tes filtres.", shop_results: "produits trouves",
  add_to_cart: "Ajouter au panier", out_of_stock: "Rupture de stock", low_stock: "Stock faible", in_stock: "En stock",
  qty: "Quantite", option_label: "Option", related_products: "Produits similaires",
  reviews_title: "Avis clients", review_add: "Laisser un avis", review_placeholder: "Partage ton experience...",
  review_submit: "Publier l'avis", review_login_hint: "Connecte-toi pour laisser un avis.",
  cost_per_serving: "Cout par dose", cost_per_25g: "Prix pour 25 g proteines", pump_score: "Pump Score",
  goal_mass: "Prise de masse", goal_cut: "Seche", goal_strength: "Force", goal_endurance: "Endurance", goal_health: "Sante",
  cart_title: "Mon Panier", cart_empty: "Ton panier est vide. Il est temps de soulever !",
  cart_clear: "Vider", cart_checkout: "Commander", cart_continue: "Voir la boutique",
  subtotal: "Sous-total", discount_coupon: "Remise coupon", discount_rank: "Remise Gorilla Rank",
  delivery_fee: "Livraison", free: "Gratuite", grand_total: "Total",
  coupon_placeholder: "Code promo (ex: PUMP10)", coupon_apply: "Appliquer",
  coupon_invalid: "Code promo invalide ou expire.", coupon_applied: "Code promo applique !",
  checkout_title: "Finaliser la commande", checkout_cod: "Paiement en especes a la livraison (Cash on Delivery)",
  checkout_confirm: "Confirmer & ouvrir WhatsApp", checkout_success: "Commande enregistree !",
  checkout_wa_btn: "Continuer sur WhatsApp", checkout_pdf_btn: "Telecharger la facture PDF",
  field_name: "Nom complet", field_email: "Email", field_phone: "Telephone marocain",
  field_city: "Ville", field_address: "Adresse complete", field_note: "Note (optionnel)",
  field_password: "Mot de passe", field_password_confirm: "Confirmer le mot de passe",
  field_terms: "J'accepte les conditions generales de vente",
  auth_login_title: "Connexion", auth_register_title: "Creer un compte",
  auth_no_account: "Pas encore de compte ?", auth_have_account: "Deja inscrit ?",
  auth_remember: "Rester connecte 7 jours", auth_demo_title: "Comptes demo",
  auth_locked: "Compte verrouille 5 minutes suite a trop d'echecs.",
  auth_invalid_creds: "Email ou mot de passe incorrect.",
  auth_blocked: "Ce compte a ete bloque par l'administrateur.",
  auth_register_ok: "Compte cree ! Bienvenue chez PumpGains.",
  err_name: "Nom complet requis (min 3 caracteres).",
  err_email: "Adresse email invalide.",
  err_phone: "Telephone marocain invalide (ex: 0612345678).",
  err_city: "Choisis une ville valide.",
  err_pw_weak: "Mot de passe faible (8+ car., majuscule, minuscule, chiffre).",
  err_pw_match: "Les mots de passe ne correspondent pas.",
  err_terms: "Tu dois accepter les conditions.",
  err_email_used: "Cet email est deja utilise.",
  acc_profile: "Profil", acc_orders: "Commandes", acc_wishlist: "Favoris", acc_rank: "Gorilla Rank",
  acc_password: "Mot de passe", acc_save: "Enregistrer", acc_reorder: "Recommander", acc_invoice: "Facture PDF",
  compare_title: "Comparateur de produits", compare_empty: "Ajoute jusqu'a 3 produits a comparer depuis la boutique.",
  compare_clear: "Vider le comparateur",
  coach_title: "Gorilla Coach", coach_sub: "Calcule tes calories, tes macros et genere ton stack ideal selon ton budget.",
  coach_calc: "Generer mon programme", coach_add_stack: "Ajouter tout le stack au panier",
  coach_disabled: "Le Gorilla Coach est temporairement desactive par l'administrateur.",
  status_pending: "En attente", status_confirmed: "Confirmee", status_shipped: "Expediee",
  status_delivered: "Livree", status_cancelled: "Annulee",
  adm_dashboard: "Tableau de bord", adm_products: "Produits", adm_categories: "Categories",
  adm_orders: "Commandes", adm_users: "Utilisateurs", adm_coupons: "Coupons", adm_settings: "Parametres",
  adm_new: "Ajouter", adm_edit: "Modifier", adm_delete: "Supprimer", adm_details: "Details",
  adm_export_csv: "Export CSV", adm_export_pdf: "Export PDF", adm_back: "Retour",
  offline_msg: "Mode hors ligne : les donnees locales restent disponibles.",
  maintenance_t: "Maintenance en cours", maintenance_d: "Nous renforcons nos machines. Reviens tres vite !",
  footer_rights: "Tous droits reserves.", footer_links: "Navigation", footer_contact: "Contact Maroc",
  cat_1: "Proteines", cat_2: "Creatine & Performance", cat_3: "Acides amines & Recup",
  cat_4: "Vitamines & Sante", cat_5: "Bruleurs & Poids", cat_6: "Halteres & Poids libres",
  cat_7: "Bancs, Barres & Cardio", cat_8: "Accessoires Musculation", cat_9: "Vetements & Chaussures",
  cat_10: "Sacs, Shakers & Hydratation",
  pdf_invoice: "FACTURE", pdf_order: "Commande", pdf_date: "Date", pdf_customer: "Client",
  pdf_ref: "Ref", pdf_product: "Produit", pdf_option: "Option", pdf_unit: "P.U.", pdf_line: "Total",
  pdf_thanks: "Merci pour ta confiance !"
};

// Dictionnaire anglais
const en = {
  ...fr,
  nav_home: "Home", nav_shop: "Shop", nav_coach: "Gorilla Coach", nav_compare: "Compare",
  nav_account: "Account", nav_admin: "Admin", nav_cart: "Cart", nav_login: "Sign in",
  nav_register: "Register", nav_logout: "Log out",
  search_placeholder: "Search whey, creatine, dumbbells...",
  hero_badge: "#1 Nutrition & Gear in Morocco",
  hero_cta_shop: "Explore the shop", hero_cta_coach: "Launch Gorilla Coach",
  stat_products: "Products", stat_clients: "Active athletes", stat_delivery: "Morocco shipping", stat_satisfaction: "Positive reviews",
  sec_categories: "Shop by Category", sec_categories_sub: "10 worlds to build your mass, strength and endurance.",
  sec_flash: "Daily Flash Pump", sec_flash_sub: "3 deals at -20% refreshing every day at midnight.",
  sec_bestsellers: "Best Sellers", sec_arrivals: "New Arrivals", sec_brands: "Our exclusive brands",
  benefit_delivery_t: "24/48h Delivery", benefit_delivery_d: "All over Morocco, free above 500 DH.",
  benefit_wa_t: "WhatsApp Support", benefit_wa_d: "Fast confirmation with our dedicated team.",
  benefit_cod_t: "Cash on Delivery", benefit_cod_d: "Order safely without any credit card.",
  benefit_quality_t: "Certified Quality", benefit_quality_d: "Formulas picked for real gym results.",
  newsletter_t: "Join the PumpGains Pack", newsletter_d: "Flash deals, exclusive promos and training tips.",
  newsletter_btn: "Subscribe", newsletter_ok: "Thanks! You are subscribed.",
  filter_all: "All", filter_category: "Category", filter_brand: "Brand", filter_goal: "Goal",
  filter_price_max: "Max price", filter_instock: "In stock only", filter_rating: "Min rating",
  filter_reset: "Reset", sort_label: "Sort", sort_default: "Featured",
  sort_price_asc: "Price low to high", sort_price_desc: "Price high to low",
  sort_rating: "Top rated", sort_value: "Best Pump Score", sort_newest: "Newest",
  shop_empty: "No products match your filters.", shop_results: "products found",
  add_to_cart: "Add to cart", out_of_stock: "Out of stock", low_stock: "Low stock", in_stock: "In stock",
  qty: "Quantity", option_label: "Option", related_products: "Related products",
  reviews_title: "Customer reviews", review_add: "Write a review", review_placeholder: "Share your experience...",
  review_submit: "Post review", review_login_hint: "Sign in to post a review.",
  cost_per_serving: "Cost per serving", cost_per_25g: "Price per 25g protein", pump_score: "Pump Score",
  goal_mass: "Mass gain", goal_cut: "Cutting", goal_strength: "Strength", goal_endurance: "Endurance", goal_health: "Health",
  cart_title: "My Cart", cart_empty: "Your cart is empty. Time to lift!",
  cart_clear: "Clear", cart_checkout: "Checkout", cart_continue: "Browse shop",
  subtotal: "Subtotal", discount_coupon: "Coupon discount", discount_rank: "Gorilla Rank discount",
  delivery_fee: "Delivery", free: "Free", grand_total: "Total",
  coupon_placeholder: "Promo code (e.g. PUMP10)", coupon_apply: "Apply",
  coupon_invalid: "Invalid or expired promo code.", coupon_applied: "Promo code applied!",
  checkout_title: "Complete your order", checkout_cod: "Cash on Delivery",
  checkout_confirm: "Confirm & open WhatsApp", checkout_success: "Order placed!",
  checkout_wa_btn: "Continue on WhatsApp", checkout_pdf_btn: "Download PDF invoice",
  field_name: "Full name", field_email: "Email", field_phone: "Moroccan phone",
  field_city: "City", field_address: "Full address", field_note: "Note (optional)",
  field_password: "Password", field_password_confirm: "Confirm password",
  field_terms: "I accept the terms and conditions",
  auth_login_title: "Sign in", auth_register_title: "Create account",
  auth_no_account: "No account yet?", auth_have_account: "Already have an account?",
  auth_remember: "Keep me signed in (7 days)", auth_demo_title: "Demo accounts",
  auth_locked: "Account locked for 5 minutes after too many failed attempts.",
  auth_invalid_creds: "Incorrect email or password.",
  auth_blocked: "This account has been blocked by the administrator.",
  auth_register_ok: "Account created! Welcome to PumpGains.",
  err_name: "Full name required (min 3 characters).",
  err_email: "Invalid email address.",
  err_phone: "Invalid Moroccan phone (e.g. 0612345678).",
  err_city: "Please choose a valid city.",
  err_pw_weak: "Weak password (8+ chars, upper/lowercase, digit).",
  err_pw_match: "Passwords do not match.",
  err_terms: "You must accept the terms.",
  err_email_used: "This email is already in use.",
  acc_profile: "Profile", acc_orders: "Orders", acc_wishlist: "Wishlist", acc_rank: "Gorilla Rank",
  acc_password: "Password", acc_save: "Save", acc_reorder: "Reorder", acc_invoice: "PDF Invoice",
  compare_title: "Product Comparator", compare_empty: "Add up to 3 products from the shop to compare.",
  compare_clear: "Clear comparator",
  coach_title: "Gorilla Coach", coach_sub: "Compute calories, macros and build your ideal supplement stack on budget.",
  coach_calc: "Build my stack", coach_add_stack: "Add whole stack to cart",
  coach_disabled: "Gorilla Coach is temporarily disabled by the admin.",
  status_pending: "Pending", status_confirmed: "Confirmed", status_shipped: "Shipped",
  status_delivered: "Delivered", status_cancelled: "Cancelled",
  adm_dashboard: "Dashboard", adm_products: "Products", adm_categories: "Categories",
  adm_orders: "Orders", adm_users: "Users", adm_coupons: "Coupons", adm_settings: "Settings",
  adm_new: "Add", adm_edit: "Edit", adm_delete: "Delete", adm_details: "Details",
  adm_export_csv: "CSV Export", adm_export_pdf: "PDF Export", adm_back: "Back",
  offline_msg: "Offline mode: local data stays available.",
  maintenance_t: "Under maintenance", maintenance_d: "We are upgrading our racks. Be right back!",
  footer_rights: "All rights reserved.", footer_links: "Navigation", footer_contact: "Morocco Contact",
  cat_1: "Proteins", cat_2: "Creatine & Performance", cat_3: "Amino Acids & Recovery",
  cat_4: "Vitamins & Health", cat_5: "Fat Burners & Weight", cat_6: "Dumbbells & Free Weights",
  cat_7: "Benches, Bars & Cardio", cat_8: "Lifting Accessories", cat_9: "Apparel & Shoes",
  cat_10: "Bags, Shakers & Hydration",
  pdf_invoice: "INVOICE", pdf_order: "Order", pdf_date: "Date", pdf_customer: "Customer",
  pdf_ref: "Ref", pdf_product: "Product", pdf_option: "Option", pdf_unit: "Unit", pdf_line: "Total",
  pdf_thanks: "Thank you for your trust!"
};

// Dictionnaire arabe (RTL complet)
const ar = {
  ...fr,
  nav_home: "الرئيسية", nav_shop: "المتجر", nav_coach: "مدرب الغوريلا", nav_compare: "مقارنة",
  nav_account: "حسابي", nav_admin: "الإدارة", nav_cart: "السلة", nav_login: "دخول",
  nav_register: "تسجيل", nav_logout: "خروج",
  search_placeholder: "ابحث عن الواي، الكرياتين، الدمبل...",
  hero_badge: "رقم 1 في المكملات ومعدات الجيم بالمغرب",
  hero_cta_shop: "تصفح المتجر", hero_cta_coach: "شغل مدرب الغوريلا",
  stat_products: "منتج", stat_clients: "رياضي نشط", stat_delivery: "توصيل المغرب", stat_satisfaction: "تقييم إيجابي",
  sec_categories: "الأقسام", sec_categories_sub: "10 أقسام لبناء الكتلة والقوة والتحمل.",
  sec_flash: "عروض Flash Pump اليومية", sec_flash_sub: "3 عروض بخصم 20% تتجدد كل يوم عند منتصف الليل.",
  sec_bestsellers: "الأكثر مبيعاً", sec_arrivals: "وصل حديثاً", sec_brands: "علاماتنا الحصرية",
  benefit_delivery_t: "توصيل 24/48 ساعة", benefit_delivery_d: "في جميع مدن المغرب، مجاني ابتداءً من 500 درهم.",
  benefit_wa_t: "دعم واتساب", benefit_wa_d: "فريقنا يجيب بسرعة لتأكيد طلبك.",
  benefit_cod_t: "الدفع عند الاستلام", benefit_cod_d: "اطلب بأمان بدون بطاقة بنكية.",
  benefit_quality_t: "جودة مضمونة", benefit_quality_d: "تركيبات مختارة لنتائج حقيقية.",
  newsletter_t: "انضم إلى عائلة PumpGains", newsletter_d: "عروض حصرية ونصائح تدريبية مباشرة.",
  newsletter_btn: "اشتراك", newsletter_ok: "شكراً! تم تسجيلك بنجاح.",
  filter_all: "الكل", filter_category: "القسم", filter_brand: "العلامة", filter_goal: "الهدف",
  filter_price_max: "أقصى سعر", filter_instock: "المتوفر فقط", filter_rating: "أقل تقييم",
  filter_reset: "إعادة تعيين", sort_label: "ترتيب", sort_default: "الافتراضي",
  sort_price_asc: "الأقل سعراً", sort_price_desc: "الأعلى سعراً",
  sort_rating: "الأعلى تقييماً", sort_value: "أفضل Pump Score", sort_newest: "الأحدث",
  shop_empty: "لا توجد منتجات مطابقة لبحثك.", shop_results: "منتج",
  add_to_cart: "أضف إلى السلة", out_of_stock: "نفد المخزون", low_stock: "مخزون قليل", in_stock: "متوفر",
  qty: "الكمية", option_label: "الخيار", related_products: "منتجات مشابهة",
  reviews_title: "آراء الزبناء", review_add: "أضف تقييمك", review_placeholder: "شارك تجربتك...",
  review_submit: "نشر التقييم", review_login_hint: "سجل الدخول لإضافة تقييم.",
  cost_per_serving: "تكلفة الجرعة", cost_per_25g: "ثمن 25غ بروتين", pump_score: "Pump Score",
  goal_mass: "تضخيم", goal_cut: "تنشيف", goal_strength: "قوة", goal_endurance: "تحمل", goal_health: "صحة",
  cart_title: "سلة المشتريات", cart_empty: "سلتك فارغة. حان وقت التمرين!",
  cart_clear: "إفراغ", cart_checkout: "إتمام الطلب", cart_continue: "العودة للمتجر",
  subtotal: "المجموع الفرعي", discount_coupon: "خصم الكوبون", discount_rank: "خصم رتبة الغوريلا",
  delivery_fee: "التوصيل", free: "مجاني", grand_total: "المجموع",
  coupon_placeholder: "كود الخصم (مثال: PUMP10)", coupon_apply: "تطبيق",
  coupon_invalid: "كود الخصم غير صالح أو منتهي.", coupon_applied: "تم تطبيق كود الخصم!",
  checkout_title: "تأكيد الطلب", checkout_cod: "الدفع نقداً عند الاستلام",
  checkout_confirm: "تأكيد وفتح واتساب", checkout_success: "تم تسجيل طلبك بنجاح!",
  checkout_wa_btn: "المتابعة عبر واتساب", checkout_pdf_btn: "تحميل الفاتورة PDF",
  field_name: "الاسم الكامل", field_email: "البريد الإلكتروني", field_phone: "رقم الهاتف المغربي",
  field_city: "المدينة", field_address: "العنوان الكامل", field_note: "ملاحظة (اختياري)",
  field_password: "كلمة المرور", field_password_confirm: "تأكيد كلمة المرور",
  field_terms: "أوافق على شروط الاستخدام والبيع",
  auth_login_title: "تسجيل الدخول", auth_register_title: "إنشاء حساب",
  auth_no_account: "ليس لديك حساب؟", auth_have_account: "لديك حساب بالفعل؟",
  auth_remember: "تذكرني لمدة 7 أيام", auth_demo_title: "حسابات تجريبية",
  auth_locked: "تم قفل الحساب لمدة 5 دقائق بسبب محاولات فاشلة.",
  auth_invalid_creds: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
  auth_blocked: "هذا الحساب محظور من طرف الإدارة.",
  auth_register_ok: "تم إنشاء حسابك! مرحباً بك في PumpGains.",
  err_name: "الاسم الكامل مطلوب (3 أحرف على الأقل).",
  err_email: "البريد الإلكتروني غير صالح.",
  err_phone: "رقم الهاتف المغربي غير صالح (مثال: 0612345678).",
  err_city: "يرجى اختيار مدينة صالحة.",
  err_pw_weak: "كلمة المرور ضعيفة (8 أحرف، أحرف كبيرة وصغيرة ورقم).",
  err_pw_match: "كلمات المرور غير متطابقة.",
  err_terms: "يجب الموافقة على الشروط والأحكام.",
  err_email_used: "هذا البريد الإلكتروني مستخدم بالفعل.",
  acc_profile: "الملف الشخصي", acc_orders: "الطلبات", acc_wishlist: "المفضلة", acc_rank: "رتبة الغوريلا",
  acc_password: "كلمة المرور", acc_save: "حفظ", acc_reorder: "إعادة الطلب", acc_invoice: "فاتورة PDF",
  compare_title: "مقارنة المنتجات", compare_empty: "أضف حتى 3 منتجات للمقارنة من المتجر.",
  compare_clear: "مسح المقارنة",
  coach_title: "مدرب الغوريلا", coach_sub: "احسب سعراتك وماكروز واختر برنامج المكملات المناسب لميزانيتك.",
  coach_calc: "إنشاء برنامجي", coach_add_stack: "أضف المجموعة كاملة للسلة",
  coach_disabled: "مدرب الغوريلا معطل مؤقتاً من طرف الإدارة.",
  status_pending: "قيد الانتظار", status_confirmed: "مؤكدة", status_shipped: "مشحونة",
  status_delivered: "تم التسليم", status_cancelled: "ملغاة",
  adm_dashboard: "لوحة القيادة", adm_products: "المنتجات", adm_categories: "الأقسام",
  adm_orders: "الطلبات", adm_users: "المستخدمون", adm_coupons: "الكوبونات", adm_settings: "الإعدادات",
  adm_new: "إضافة", adm_edit: "تعديل", adm_delete: "حذف", adm_details: "تفاصيل",
  adm_export_csv: "تصدير CSV", adm_export_pdf: "تصدير PDF", adm_back: "رجوع",
  offline_msg: "وضع عدم الاتصال: البيانات المحلية متاحة.",
  maintenance_t: "الموقع قيد الصيانة", maintenance_d: "نعمل على تحسين التجربة. نعود قريباً!",
  footer_rights: "جميع الحقوق محفوظة.", footer_links: "روابط", footer_contact: "التواصل",
  cat_1: "البروتينات", cat_2: "الكرياتين والأداء", cat_3: "الأحماض الأمينية والاستشفاء",
  cat_4: "الفيتامينات والصحة", cat_5: "حوارق الدهون", cat_6: "الدمبل والأوزان الحرة",
  cat_7: "المقاعد والبارات والكارديو", cat_8: "إكسسوارات الحديد", cat_9: "الملابس والأحذية",
  cat_10: "الحقائب والشيكر والماء",
  pdf_invoice: "فاتورة", pdf_order: "طلب", pdf_date: "التاريخ", pdf_customer: "الزبون",
  pdf_ref: "المرجع", pdf_product: "المنتج", pdf_option: "الخيار", pdf_unit: "سعر الوحدة", pdf_line: "المجموع",
  pdf_thanks: "شكراً لثقتكم!"
};

const DICTS = { fr, en, ar };
let currentLang = localStorage.getItem(STORAGE_KEYS.lang) || DEFAULT_LANG;
if (!DICTS[currentLang]) currentLang = DEFAULT_LANG;

// Ici on retourne la langue active
export function getLang() {
  return currentLang;
}

// Ici on traduit une cle selon la langue active
export function t(key) {
  const dict = DICTS[currentLang] || DICTS.fr;
  return dict[key] || DICTS.fr[key] || key;
}

// Ici on applique la langue et la direction RTL/LTR sur toute la page
export function setLang(lang) {
  if (!DICTS[lang]) return;
  currentLang = lang;
  localStorage.setItem(STORAGE_KEYS.lang, lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  applyTranslations();
}

// Ici on met a jour tous les elements marques data-i18n
export function applyTranslations(root = document) {
  root.querySelectorAll("[data-i18n]").forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    el.setAttribute("placeholder", t(el.dataset.i18nPlaceholder));
  });
}

// Ici on retourne le nom traduit d'une categorie
export function catName(cat) {
  if (!cat) return "";
  if (typeof cat === "string") return t("cat_" + cat.replace("cat", "")) || cat;
  const num = String(cat.id || "").replace("cat", "");
  const key = "cat_" + num;
  if (DICTS.fr[key] && !cat.custom) return t(key);
  return cat.name || t(key);
}
