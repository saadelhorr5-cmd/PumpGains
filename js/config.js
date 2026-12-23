// Configuration principale de PumpGains (source unique des constantes)

export const APP_NAME = "PumpGains";
export const SLOGAN_AR = "كول باش تولي غوووووول";
export const TAGLINE = "SUPPLEMENTS · GEAR · SPORT";
export const WHATSAPP_NUMBER = "212776470690";
export const CURRENCY = "DH";
export const DEFAULT_LANG = "fr";
export const SHOW_DEMO_ACCOUNTS = true;

export const DEFAULT_SETTINGS = {
  storeName: APP_NAME,
  whatsappNumber: WHATSAPP_NUMBER,
  deliveryFee: 30,
  freeDeliveryThreshold: 500,
  announcementText: "Livraison 24/48h partout au Maroc · Gratuite des 500 DH !",
  heroTitle: "FORGE TA PUISSANCE",
  heroSubtitle: "Complements de musculation, materiel de force et vetements concus pour les athletes au Maroc.",
  flashProductIds: [],
  coachEnabled: true,
  maintenanceMode: false
};

export const BRANDS = [
  "PumpGains",
  "IronCore",
  "TitanFuel",
  "AlphaForge",
  "BeastMode",
  "VitaPeak",
  "GripPro"
];

export const MOROCCAN_CITIES = [
  "Casablanca",
  "Rabat",
  "Marrakech",
  "Tanger",
  "Fes",
  "Agadir",
  "Meknes",
  "Oujda",
  "Kenitra",
  "Tetouan",
  "Safi",
  "El Jadida",
  "Beni Mellal",
  "Nador",
  "Mohammedia",
  "Temara",
  "Settat",
  "Khouribga"
];

export const GOALS = [
  { id: "mass", labelKey: "goal_mass" },
  { id: "cut", labelKey: "goal_cut" },
  { id: "strength", labelKey: "goal_strength" },
  { id: "endurance", labelKey: "goal_endurance" },
  { id: "health", labelKey: "goal_health" }
];

// Paliers de fidelite Gorilla Rank (total des commandes livrees)
export const GORILLA_RANKS = [
  { id: "bebe_singe", nameFr: "Bebe Singe", nameEn: "Baby Ape", nameAr: "قرد صغير", min: 0, discount: 0, icon: "🐒" },
  { id: "chimpanze", nameFr: "Chimpanze", nameEn: "Chimpanzee", nameAr: "شمبانزي", min: 1000, discount: 3, icon: "🦍" },
  { id: "orang_outan", nameFr: "Orang-outan", nameEn: "Orangutan", nameAr: "إنسان الغاب", min: 3000, discount: 5, icon: "💪" },
  { id: "gorille", nameFr: "Gorille", nameEn: "Gorilla", nameAr: "غوريلا", min: 6000, discount: 8, icon: "🔥" },
  { id: "dos_argente", nameFr: "Dos Argente", nameEn: "Silverback", nameAr: "الظهر الفضي", min: 12000, discount: 12, icon: "👑" }
];

export const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"];

export const STORAGE_KEYS = {
  products: "pg_products",
  categories: "pg_categories",
  orders: "pg_orders",
  users: "pg_users",
  coupons: "pg_coupons",
  reviews: "pg_reviews",
  settings: "pg_settings",
  session: "pg_session",
  attempts: "pg_login_attempts",
  cartGuest: "pg_cart_guest",
  cartPrefix: "pg_cart_",
  wishPrefix: "pg_wish_",
  compare: "pg_compare",
  lang: "pg_lang",
  theme: "pg_theme",
  newsletter: "pg_newsletter",
  seeded: "pg_seeded_v1"
};

// Groupes de classes Tailwind reutilisables dans toute l'application
export const UI = {
  btnPrimary: "inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 font-bold text-[#0A0D08] transition hover:brightness-110 active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
  btnSecondary: "inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 font-semibold text-[var(--text)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer disabled:opacity-50",
  btnDanger: "inline-flex items-center justify-center gap-2 rounded-xl bg-red-600/15 border border-red-500/40 px-4 py-2 font-semibold text-red-400 transition hover:bg-red-600 hover:text-white cursor-pointer",
  card: "rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition",
  input: "w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-[var(--text)] placeholder:text-[var(--muted)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]",
  label: "mb-1.5 block text-sm font-semibold text-[var(--text-soft)]",
  badge: "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold"
};
