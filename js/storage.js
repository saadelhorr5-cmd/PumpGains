import { DEFAULT_SETTINGS, GORILLA_RANKS, STORAGE_KEYS } from "./config.js";
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_REVIEWS } from "../data/products.js";
import { todayKey, uid } from "./utils.js";

// Classe generique pour gerer un depot de donnees dans localStorage
export class BaseRepository {
  constructor(storageKey, idPrefix = "item") {
    this.key = storageKey;
    this.idPrefix = idPrefix;
  }

  getAll() {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return [];
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  saveAll(items) {
    localStorage.setItem(this.key, JSON.stringify(items));
    return items;
  }

  getById(id) {
    return this.getAll().find(item => String(item.id) === String(id)) || null;
  }

  create(item) {
    const list = this.getAll();
    const record = { ...item, id: item.id || uid(this.idPrefix) };
    list.push(record);
    this.saveAll(list);
    return record;
  }

  update(id, patch) {
    const list = this.getAll();
    const idx = list.findIndex(item => String(item.id) === String(id));
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...patch, id: list[idx].id };
    this.saveAll(list);
    return list[idx];
  }

  remove(id) {
    const list = this.getAll();
    const filtered = list.filter(item => String(item.id) !== String(id));
    if (filtered.length === list.length) return false;
    this.saveAll(filtered);
    return true;
  }

  reset(defaultItems = []) {
    this.saveAll(defaultItems);
    return defaultItems;
  }
}

export const productsRepo = new BaseRepository(STORAGE_KEYS.products, "prod");
export const categoriesRepo = new BaseRepository(STORAGE_KEYS.categories, "cat");
export const ordersRepo = new BaseRepository(STORAGE_KEYS.orders, "ord");
export const usersRepo = new BaseRepository(STORAGE_KEYS.users, "usr");
export const couponsRepo = new BaseRepository(STORAGE_KEYS.coupons, "cpn");
export const reviewsRepo = new BaseRepository(STORAGE_KEYS.reviews, "rev");

// Ici on lit les parametres globaux de la boutique
export function getSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    const saved = raw ? JSON.parse(raw) : {};
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

// Ici on sauvegarde les parametres globaux
export function saveSettings(patch) {
  const next = { ...getSettings(), ...patch };
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(next));
  return next;
}

// Generateur pseudo-aleatoire deterministe pour les commandes demo
function makeRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Hachage PBKDF2 local pour eviter les imports circulaires avec auth.js
async function hashForSeed(password, saltHex) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), { name: "PBKDF2" }, false, ["deriveBits"]);
  const saltBytes = new Uint8Array(saltHex.length / 2);
  for (let i = 0; i < saltBytes.length; i++) saltBytes[i] = parseInt(saltHex.slice(i * 2, i * 2 + 2), 16);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: saltBytes, iterations: 100000, hash: "SHA-256" }, key, 256);
  return Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function makeSeedCoupons() {
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  const lastMonth = new Date();
  lastMonth.setMonth(lastMonth.getMonth() - 1);
  return [
    { id: "cpn_1", code: "PUMP10", type: "percent", value: 10, minOrder: 0, expiry: nextYear.toISOString().slice(0, 10), usageLimit: 100, usedCount: 14, active: true },
    { id: "cpn_2", code: "GORILLA50", type: "fixed", value: 50, minOrder: 300, expiry: nextYear.toISOString().slice(0, 10), usageLimit: 50, usedCount: 8, active: true },
    { id: "cpn_3", code: "WELCOME15", type: "percent", value: 15, minOrder: 200, expiry: nextYear.toISOString().slice(0, 10), usageLimit: 40, usedCount: 5, active: true },
    { id: "cpn_4", code: "SUMMER20", type: "percent", value: 20, minOrder: 400, expiry: lastMonth.toISOString().slice(0, 10), usageLimit: 25, usedCount: 25, active: false }
  ];
}

async function makeSeedUsers() {
  const defs = [
    { id: "usr_admin", name: "Admin PumpGains", email: "admin@pumpgains.ma", phone: "0600000001", city: "Casablanca", address: "Boulevard Anfa, Casablanca", role: "admin", pw: "Admin@123", salt: "a1b2c3d4e5f60718293a4b5c6d7e8f90" },
    { id: "usr_client", name: "Youssef Benali", email: "client@pumpgains.ma", phone: "0612345678", city: "Casablanca", address: "Maarif, Rue Jean Jaures", role: "client", pw: "Client@123", salt: "b2c3d4e5f60718293a4b5c6d7e8f90a1" },
    { id: "usr_3", name: "Salma El Idrissi", email: "salma@mail.ma", phone: "0622334455", city: "Rabat", address: "Agdal, Avenue Fal Ould Oumeir", role: "client", pw: "Demo@1234", salt: "c3d4e5f60718293a4b5c6d7e8f90a1b2" },
    { id: "usr_4", name: "Hamza Tahiri", email: "hamza@mail.ma", phone: "0633445566", city: "Marrakech", address: "Gueliz, Avenue Mohammed V", role: "client", pw: "Demo@1234", salt: "d4e5f60718293a4b5c6d7e8f90a1b2c3" },
    { id: "usr_5", name: "Amina Berrada", email: "amina@mail.ma", phone: "0644556677", city: "Tanger", address: "Malabata, Residence Horizon", role: "client", pw: "Demo@1234", salt: "e5f60718293a4b5c6d7e8f90a1b2c3d4" },
    { id: "usr_6", name: "Karim Mansouri", email: "karim@mail.ma", phone: "0655667788", city: "Fes", address: "Ville Nouvelle, Rue Atlas", role: "client", pw: "Demo@1234", salt: "f60718293a4b5c6d7e8f90a1b2c3d4e5" },
    { id: "usr_7", name: "Othmane Chraibi", email: "othmane@mail.ma", phone: "0666778899", city: "Agadir", address: "Talborjt, Avenue Hassan II", role: "client", pw: "Demo@1234", salt: "0718293a4b5c6d7e8f90a1b2c3d4e5f6" },
    { id: "usr_8", name: "Nadia Kabbaj", email: "nadia@mail.ma", phone: "0677889900", city: "Oujda", address: "Centre-ville, Rue Zerktouni", role: "client", pw: "Demo@1234", salt: "18293a4b5c6d7e8f90a1b2c3d4e5f607" },
    { id: "usr_9", name: "Mehdi Alaoui", email: "mehdi@mail.ma", phone: "0688990011", city: "Kenitra", address: "Centre, Avenue Mohammed Diouri", role: "client", pw: "Demo@1234", salt: "293a4b5c6d7e8f90a1b2c3d4e5f60718" }
  ];
  const users = [];
  for (let i = 0; i < defs.length; i++) {
    const d = defs[i];
    const passwordHash = await hashForSeed(d.pw, d.salt);
    const created = new Date(Date.now() - (180 - i * 16) * 86400000).toISOString();
    users.push({ id: d.id, name: d.name, email: d.email, phone: d.phone, city: d.city, address: d.address, role: d.role, blocked: false, salt: d.salt, passwordHash, createdAt: created });
  }
  return users;
}

function makeSeedOrders(users, products) {
  const rng = makeRng(20261220);
  const clients = users.filter(u => u.role === "client");
  const statuses = ["delivered", "delivered", "delivered", "shipped", "confirmed", "pending", "cancelled"];
  const orders = [];
  const now = Date.now();
  const year = new Date().getFullYear();

  for (let i = 0; i < 45; i++) {
    const client = clients[Math.floor(rng() * clients.length)];
    const daysAgo = Math.floor(rng() * 175);
    const createdAt = new Date(now - daysAgo * 86400000).toISOString();
    const status = daysAgo < 5 ? (rng() < 0.65 ? "pending" : "confirmed") : statuses[Math.floor(rng() * statuses.length)];
    const itemCount = 1 + Math.floor(rng() * 3);
    const items = [];
    let subtotal = 0;
    for (let j = 0; j < itemCount; j++) {
      const p = products[Math.floor(rng() * products.length)];
      const qty = 1 + Math.floor(rng() * 2);
      const lineTotal = p.price * qty;
      subtotal += lineTotal;
      items.push({
        productId: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        option: (p.options && p.options[0]) || "",
        qty,
        unitPrice: p.price,
        lineTotal
      });
    }
    const deliveryFee = subtotal >= 500 ? 0 : 30;
    const total = subtotal + deliveryFee;
    orders.push({
      id: "ord_" + (i + 1),
      code: `PG-${year}-${String(i + 1).padStart(4, "0")}`,
      userId: client.id,
      customerName: client.name,
      customerEmail: client.email,
      phone: client.phone,
      city: client.city,
      address: client.address,
      note: i % 5 === 0 ? "Appeler avant livraison" : "",
      items,
      subtotal,
      couponCode: "",
      couponDiscount: 0,
      rankDiscount: 0,
      deliveryFee,
      total,
      status,
      createdAt
    });
  }
  return orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

// Ici on initialise les donnees de demonstration une seule fois
export async function ensureSeeded(force = false) {
  if (!force && localStorage.getItem(STORAGE_KEYS.seeded)) {
    return;
  }
  categoriesRepo.reset(SEED_CATEGORIES);
  productsRepo.reset(SEED_PRODUCTS);
  couponsRepo.reset(makeSeedCoupons());
  reviewsRepo.reset(SEED_REVIEWS);
  const users = await makeSeedUsers();
  usersRepo.reset(users);
  ordersRepo.reset(makeSeedOrders(users, SEED_PRODUCTS));
  if (force || !localStorage.getItem(STORAGE_KEYS.settings)) {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(DEFAULT_SETTINGS));
  }
  localStorage.setItem(STORAGE_KEYS.seeded, "1");
}

// Ici on calcule le Gorilla Rank d'un utilisateur selon ses commandes livrees
export function getGorillaRank(userId) {
  if (!userId) {
    return { current: GORILLA_RANKS[0], next: GORILLA_RANKS[1], totalSpent: 0, progressPct: 0 };
  }
  const totalSpent = ordersRepo.getAll()
    .filter(o => o.userId === userId && o.status === "delivered")
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  let currentIdx = 0;
  for (let i = 0; i < GORILLA_RANKS.length; i++) {
    if (totalSpent >= GORILLA_RANKS[i].min) currentIdx = i;
  }
  const current = GORILLA_RANKS[currentIdx];
  const next = GORILLA_RANKS[currentIdx + 1] || null;
  let progressPct = 100;
  if (next) {
    const span = next.min - current.min;
    progressPct = Math.min(100, Math.round(((totalSpent - current.min) / span) * 100));
  }
  return { current, next, totalSpent, progressPct };
}

// Ici on choisit les 3 offres Flash Pump du jour (-20%)
export function getFlashPumpProducts() {
  const settings = getSettings();
  const all = productsRepo.getAll().filter(p => p.stock > 0);
  if (settings.flashProductIds && settings.flashProductIds.length > 0) {
    const picked = settings.flashProductIds.map(id => productsRepo.getById(id)).filter(Boolean).slice(0, 3);
    if (picked.length > 0) return picked;
  }
  if (all.length <= 3) return all;
  const rng = makeRng(todayKey());
  const pool = [...all];
  const chosen = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length);
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

// Ici on applique la remise -20% sur les produits Flash Pump du jour
export function getEffectivePrice(product) {
  if (!product) return 0;
  const flashIds = getFlashPumpProducts().map(p => p.id);
  if (flashIds.includes(product.id)) {
    return Math.round(Number(product.price) * 0.8);
  }
  return Number(product.price);
}

// Ici on retourne le prochain numero de commande (ex: PG-2026-0046)
export function generateOrderCode() {
  const year = new Date().getFullYear();
  const count = ordersRepo.getAll().length + 1;
  return `PG-${year}-${String(count).padStart(4, "0")}`;
}

// Ici on exporte toute la base locale en objet JSON de sauvegarde
export function buildBackupPayload() {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: categoriesRepo.getAll(),
    products: productsRepo.getAll(),
    orders: ordersRepo.getAll(),
    users: usersRepo.getAll(),
    coupons: couponsRepo.getAll(),
    reviews: reviewsRepo.getAll(),
    settings: getSettings()
  };
}

// Ici on importe une sauvegarde JSON validee
export function restoreBackupPayload(data) {
  if (!data || !Array.isArray(data.products) || !Array.isArray(data.categories)) {
    throw new Error("Fichier de sauvegarde invalide.");
  }
  categoriesRepo.saveAll(data.categories);
  productsRepo.saveAll(data.products);
  if (Array.isArray(data.orders)) ordersRepo.saveAll(data.orders);
  if (Array.isArray(data.users)) usersRepo.saveAll(data.users);
  if (Array.isArray(data.coupons)) couponsRepo.saveAll(data.coupons);
  if (Array.isArray(data.reviews)) reviewsRepo.saveAll(data.reviews);
  if (data.settings && typeof data.settings === "object") saveSettings(data.settings);
}
