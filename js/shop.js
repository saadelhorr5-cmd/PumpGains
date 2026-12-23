import { BRANDS, GOALS, MOROCCAN_CITIES, SLOGAN_AR, STORAGE_KEYS, TAGLINE, UI } from "./config.js";
import { getCurrentUser, generateSaltHex, hashPassword, isValidMoroccanPhone, getPasswordStrength } from "./auth.js";
import { catName, getLang, t } from "./i18n.js";
import { categoriesRepo, getEffectivePrice, getFlashPumpProducts, getGorillaRank, getSettings, ordersRepo, productsRepo, reviewsRepo, usersRepo } from "./storage.js";
import { getCompareIds } from "./coach.js";
import { animateCounter, bindImageFallbacks, calcPumpScore, calcSupplementMetrics, clampNumber, debounce, esc, formatDate, formatDH, observeReveals, showToast, starsText } from "./utils.js";

let shopState = { q: "", cat: "", brand: "", goal: "", maxPrice: 3000, inStock: false, minRating: 0, sort: "default", view: "grid", page: 1 };
let countdownTimer = null;

// Ici on lit/sauvegarde les favoris par utilisateur
export function getWishlistIds() {
  const user = getCurrentUser();
  if (!user) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.wishPrefix + user.id);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function toggleWishlist(productId) {
  const user = getCurrentUser();
  if (!user) {
    showToast("Connecte-toi pour gerer tes favoris.", "warn");
    window.location.hash = "#/login";
    return false;
  }
  let ids = getWishlistIds();
  if (ids.includes(productId)) {
    ids = ids.filter(id => id !== productId);
    showToast("Retire des favoris.", "info");
  } else {
    ids.push(productId);
    showToast("Ajoute aux favoris !", "success");
  }
  localStorage.setItem(STORAGE_KEYS.wishPrefix + user.id, JSON.stringify(ids));
  return true;
}

export function setShopCategory(catId) {
  shopState.cat = catId;
  shopState.page = 1;
}

// Ici on dessine une carte produit (mode grille ou liste)
function renderProductCard(p, flashIds = [], listMode = false) {
  const effPrice = getEffectivePrice(p);
  const isFlash = flashIds.includes(p.id);
  const refOld = isFlash ? p.price : p.oldPrice;
  const pct = refOld && refOld > effPrice ? Math.round(((refOld - effPrice) / refOld) * 100) : 0;
  const pump = calcPumpScore(p);
  const isWish = getWishlistIds().includes(p.id);
  const isCmp = getCompareIds().includes(p.id);
  const stockBadge = p.stock <= 0
    ? `<span class="${UI.badge} bg-red-500/20 text-red-400">${esc(t("out_of_stock"))}</span>`
    : p.stock <= 5
      ? `<span class="${UI.badge} bg-amber-500/20 text-amber-400">${esc(t("low_stock"))} (${p.stock})</span>`
      : "";

  return `<article class="${UI.card} pg-tilt pg-glow flex ${listMode ? "flex-row items-center gap-4 p-4" : "flex-col overflow-hidden"}">
    <div class="relative ${listMode ? "h-32 w-32 shrink-0 rounded-xl overflow-hidden" : "aspect-[4/3] w-full overflow-hidden"} bg-[var(--surface-2)]">
      <a href="#/product/${esc(p.id)}" class="block h-full w-full">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" data-fallback-name="${esc(p.name)}" data-fallback-cat="${esc(catName(p.category))}" loading="lazy" class="h-full w-full object-cover transition duration-500 hover:scale-105">
      </a>
      <div class="absolute start-2 top-2 flex flex-col gap-1">
        ${isFlash ? `<span class="${UI.badge} bg-[var(--accent)] text-[#0A0D08]">⚡ FLASH -20%</span>` : ""}
        ${pct > 0 && !isFlash ? `<span class="${UI.badge} bg-red-600 text-white">-${pct}%</span>` : ""}
      </div>
      <div class="absolute end-2 top-2 flex flex-col gap-1">
        <button type="button" data-action="wish-toggle" data-id="${esc(p.id)}" aria-label="Favori" class="flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-sm ${isWish ? "text-red-500" : "text-white"} backdrop-blur hover:scale-110 cursor-pointer">${isWish ? "♥" : "♡"}</button>
        <button type="button" data-action="compare-toggle" data-id="${esc(p.id)}" aria-label="Comparer" class="flex h-8 w-8 items-center justify-center rounded-full ${isCmp ? "bg-[var(--accent)] text-[#0A0D08]" : "bg-black/65 text-white"} text-xs font-bold backdrop-blur hover:scale-110 cursor-pointer">⚖</button>
      </div>
    </div>
    <div class="flex flex-1 flex-col ${listMode ? "" : "p-4"}">
      <div class="flex items-center justify-between gap-2 text-[11px] font-bold uppercase text-[var(--muted)]">
        <span>${esc(p.brand)}</span>
        <span class="text-amber-400">★ ${p.rating}</span>
      </div>
      <a href="#/product/${esc(p.id)}" class="mt-1 line-clamp-2 font-bold text-[var(--text)] hover:text-[var(--accent)]">${esc(p.name)}</a>
      ${listMode ? `<p class="mt-1 line-clamp-2 text-xs text-[var(--text-soft)]">${esc(p.description)}</p>` : ""}
      <div class="mt-2 flex flex-wrap items-center gap-1.5">
        ${pump ? `<span class="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent)]">Pump ${pump}/100</span>` : ""}
        ${stockBadge}
      </div>
      <div class="mt-auto flex items-end justify-between gap-2 pt-3">
        <div>
          <div class="text-lg font-extrabold text-[var(--accent)]">${esc(formatDH(effPrice))}</div>
          ${refOld && refOld > effPrice ? `<div class="text-xs text-[var(--muted)] line-through">${esc(formatDH(refOld))}</div>` : ""}
        </div>
        <button type="button" data-action="add-cart" data-id="${esc(p.id)}" ${p.stock <= 0 ? "disabled" : ""} class="${UI.btnPrimary} px-3 py-2 text-xs">
          <span>+</span><span class="hidden sm:inline">${esc(t("nav_cart"))}</span>
        </button>
      </div>
    </div>
  </article>`;
}

// Ici on affiche la page d'accueil cinematique
export function renderHomePage() {
  const settings = getSettings();
  const categories = categoriesRepo.getAll();
  const allProducts = productsRepo.getAll();
  const flash = getFlashPumpProducts();
  const flashIds = flash.map(p => p.id);
  const bestSellers = [...allProducts].sort((a, b) => (b.rating * 100 + (b.reviewsCount || 0)) - (a.rating * 100 + (a.reviewsCount || 0))).slice(0, 4);
  const arrivals = [...allProducts].slice(-4).reverse();

  const catCards = categories.map(c => `
    <a href="#/shop" data-action="pick-cat" data-cat="${esc(c.id)}" class="${UI.card} pg-glow group flex flex-col items-center gap-2 p-4 text-center">
      <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-2xl transition group-hover:scale-110">${esc(c.icon || "💪")}</div>
      <span class="text-xs font-extrabold leading-tight sm:text-sm">${esc(catName(c))}</span>
    </a>`).join("");

  const ribbon = `${SLOGAN_AR}  ✦  ${TAGLINE}  ✦  LIVRAISON 24/48H MAROC  ✦  `;
  return `
  <section class="relative overflow-hidden bg-[#0A0D08] text-white">
    <div class="pointer-events-none absolute -top-32 end-0 h-96 w-96 rounded-full bg-[#A3E635]/20 blur-[120px]"></div>
    <div class="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 lg:grid-cols-2 lg:py-16">
      <div class="hero-stagger">
        <span class="inline-flex items-center gap-2 rounded-full border border-[#A3E635]/40 bg-[#A3E635]/10 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#A3E635]">⚡ ${esc(t("hero_badge"))}</span>
        <h1 class="mt-4 font-display text-4xl uppercase leading-[1.03] sm:text-6xl">${esc(settings.heroTitle)}</h1>
        <p class="mt-3 text-2xl font-extrabold text-[#A3E635] sm:text-3xl">${SLOGAN_AR}</p>
        <p class="mt-4 max-w-xl text-base text-neutral-300 sm:text-lg">${esc(settings.heroSubtitle)}</p>
        <div class="mt-7 flex flex-wrap gap-3">
          <a href="#/shop" class="${UI.btnPrimary} px-6 py-3 text-base">🔥 ${esc(t("hero_cta_shop"))}</a>
          <a href="#/coach" class="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-base font-bold text-white transition hover:border-[#A3E635] hover:text-[#A3E635]">🦍 ${esc(t("hero_cta_coach"))}</a>
        </div>
        <div class="mt-10 grid grid-cols-2 gap-4 border-t border-white/10 pt-6 sm:grid-cols-4">
          <div><div class="font-display text-2xl text-[#A3E635]" data-counter="${allProducts.length}">0</div><div class="text-xs text-neutral-400">${esc(t("stat_products"))}</div></div>
          <div><div class="font-display text-2xl text-[#A3E635]" data-counter="1850" data-suffix="+">0</div><div class="text-xs text-neutral-400">${esc(t("stat_clients"))}</div></div>
          <div><div class="font-display text-2xl text-[#A3E635]" data-counter="48" data-suffix="h">0</div><div class="text-xs text-neutral-400">${esc(t("stat_delivery"))}</div></div>
          <div><div class="font-display text-2xl text-[#A3E635]" data-counter="98" data-suffix="%">0</div><div class="text-xs text-neutral-400">${esc(t("stat_satisfaction"))}</div></div>
        </div>
      </div>
      <div class="relative flex justify-center">
        <div class="pg-hero-mascot-wrap relative max-w-md w-full">
          <img id="hero-mascot" src="assets/brand/pumpgains-mascot.png" alt="Mascotte PumpGains" class="pg-mascot-glow pg-mascot-blend w-full h-auto object-contain select-none" data-fallback-name="PUMPGAINS">
        </div>
      </div>
    </div>
  </section>

  <div class="pg-marquee-wrap overflow-hidden bg-[var(--accent)] py-3 text-[#0A0D08]">
    <div class="pg-marquee-track font-display text-sm uppercase tracking-wider sm:text-base">
      <span class="px-4">${ribbon}${ribbon}${ribbon}</span>
      <span class="px-4">${ribbon}${ribbon}${ribbon}</span>
    </div>
  </div>

  <section class="pg-reveal mx-auto max-w-7xl px-4 py-14">
    <div class="mb-7 flex flex-wrap items-end justify-between gap-2">
      <div><h2 class="font-display text-2xl uppercase sm:text-3xl">${esc(t("sec_categories"))}</h2><p class="mt-1 text-sm text-[var(--text-soft)]">${esc(t("sec_categories_sub"))}</p></div>
      <a href="#/shop" class="text-sm font-bold text-[var(--accent)] hover:underline">${esc(t("hero_cta_shop"))} →</a>
    </div>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-5">${catCards}</div>
  </section>

  <section class="pg-reveal pg-slant-both bg-[var(--bg-alt)] py-16">
    <div class="mx-auto max-w-7xl px-4">
      <div class="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span class="${UI.badge} bg-[var(--accent)] text-[#0A0D08]">⚡ -20%</span>
          <h2 class="mt-2 font-display text-2xl uppercase sm:text-3xl">${esc(t("sec_flash"))}</h2>
          <p class="text-sm text-[var(--text-soft)]">${esc(t("sec_flash_sub"))}</p>
        </div>
        <div class="rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface)] px-5 py-3 text-center">
          <div class="text-[10px] font-bold uppercase tracking-widest text-[var(--muted)]">Expire dans</div>
          <div id="flash-countdown" class="font-display text-2xl text-[var(--accent)]">00:00:00</div>
        </div>
      </div>
      <div class="grid gap-5 sm:grid-cols-3">${flash.map(p => renderProductCard(p, flashIds)).join("")}</div>
    </div>
  </section>

  <section class="pg-reveal mx-auto max-w-7xl px-4 py-14">
    <h2 class="mb-6 font-display text-2xl uppercase sm:text-3xl">${esc(t("sec_bestsellers"))}</h2>
    <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">${bestSellers.map(p => renderProductCard(p, flashIds)).join("")}</div>
  </section>

  <section class="pg-reveal mx-auto max-w-7xl px-4 pb-14">
    <h2 class="mb-6 font-display text-2xl uppercase sm:text-3xl">${esc(t("sec_arrivals"))}</h2>
    <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">${arrivals.map(p => renderProductCard(p, flashIds)).join("")}</div>
  </section>

  <section class="pg-reveal border-y border-[var(--border)] bg-[var(--bg-alt)] py-10">
    <div class="mx-auto max-w-7xl px-4">
      <p class="mb-6 text-center text-xs font-extrabold uppercase tracking-[0.25em] text-[var(--muted)]">${esc(t("sec_brands"))}</p>
      <div class="flex flex-wrap items-center justify-center gap-6 sm:gap-10">
        ${BRANDS.map(b => `<span class="font-display text-lg uppercase ${b === "PumpGains" ? "text-[var(--accent)]" : "text-[var(--text-soft)]"} opacity-85 transition hover:opacity-100">${esc(b)}</span>`).join("")}
      </div>
    </div>
  </section>

  <section class="pg-reveal mx-auto max-w-7xl px-4 py-14">
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      ${[
        ["🚚", t("benefit_delivery_t"), t("benefit_delivery_d")],
        ["💬", t("benefit_wa_t"), t("benefit_wa_d")],
        ["💵", t("benefit_cod_t"), t("benefit_cod_d")],
        ["🏆", t("benefit_quality_t"), t("benefit_quality_d")]
      ].map(([ic, title, desc]) => `<div class="${UI.card} p-5"><div class="text-3xl">${ic}</div><h3 class="mt-3 font-bold">${esc(title)}</h3><p class="mt-1 text-sm text-[var(--text-soft)]">${esc(desc)}</p></div>`).join("")}
    </div>
    <div class="mt-12 rounded-3xl border border-[var(--accent)]/40 bg-[var(--surface)] p-8 text-center">
      <h2 class="font-display text-2xl uppercase sm:text-3xl">${esc(t("newsletter_t"))}</h2>
      <p class="mx-auto mt-2 max-w-lg text-sm text-[var(--text-soft)]">${esc(t("newsletter_d"))}</p>
      <form id="newsletter-form" class="mx-auto mt-6 flex max-w-md flex-col gap-2 sm:flex-row">
        <input type="email" name="email" required class="${UI.input} flex-1" placeholder="ton@email.ma">
        <button type="submit" class="${UI.btnPrimary} shrink-0">${esc(t("newsletter_btn"))}</button>
      </form>
    </div>
  </section>`;
}

export function bindHomeInteractions() {
  document.querySelectorAll("[data-counter]").forEach(el => {
    animateCounter(el, Number(el.dataset.counter), el.dataset.suffix || "");
  });
  if (typeof window.gsap !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.gsap.from(".hero-stagger > *", { y: 20, opacity: 0, duration: 0.65, stagger: 0.08, ease: "power2.out", clearProps: "all" });
    const mascot = document.getElementById("hero-mascot");
    if (mascot) {
      window.gsap.to(mascot, { y: -10, duration: 2.6, repeat: -1, yoyo: true, ease: "sine.inOut" });
    }
  }
  clearInterval(countdownTimer);
  const tick = () => {
    const el = document.getElementById("flash-countdown");
    if (!el) { clearInterval(countdownTimer); return; }
    const now = new Date();
    const mid = new Date(now);
    mid.setHours(24, 0, 0, 0);
    const diff = Math.max(0, Math.floor((mid - now) / 1000));
    const h = String(Math.floor(diff / 3600)).padStart(2, "0");
    const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
    const s = String(diff % 60).padStart(2, "0");
    el.textContent = `${h}:${m}:${s}`;
  };
  tick();
  countdownTimer = setInterval(tick, 1000);

  const nlForm = document.getElementById("newsletter-form");
  if (nlForm) {
    nlForm.addEventListener("submit", e => {
      e.preventDefault();
      const email = String(new FormData(nlForm).get("email") || "").trim();
      if (!email) return;
      const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.newsletter) || "[]");
      if (!list.includes(email)) list.push(email);
      localStorage.setItem(STORAGE_KEYS.newsletter, JSON.stringify(list));
      nlForm.reset();
      showToast(t("newsletter_ok"), "success");
    });
  }
  observeReveals();
}

// Ici on filtre et trie les produits de la boutique
function getFilteredProducts() {
  const q = shopState.q.trim().toLowerCase();
  let list = productsRepo.getAll().filter(p => {
    if (shopState.cat && p.category !== shopState.cat) return false;
    if (shopState.brand && p.brand !== shopState.brand) return false;
    if (shopState.goal && !(p.goals || []).includes(shopState.goal)) return false;
    if (getEffectivePrice(p) > shopState.maxPrice) return false;
    if (shopState.inStock && p.stock <= 0) return false;
    if ((p.rating || 0) < shopState.minRating) return false;
    if (q) {
      const hay = `${p.name} ${p.brand} ${p.description} ${(p.tags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (shopState.sort === "price_asc") list.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
  else if (shopState.sort === "price_desc") list.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
  else if (shopState.sort === "rating") list.sort((a, b) => b.rating - a.rating);
  else if (shopState.sort === "value") list.sort((a, b) => (calcPumpScore(b) || 0) - (calcPumpScore(a) || 0));
  else if (shopState.sort === "newest") list.reverse();
  return list;
}

// Ici on affiche la page Boutique avec filtres, suggestions, tri, pagination et vue grille/liste
export function renderShopPage() {
  const cats = categoriesRepo.getAll();
  const catOpts = cats.map(c => `<option value="${esc(c.id)}" ${shopState.cat === c.id ? "selected" : ""}>${esc(catName(c))}</option>`).join("");
  const brandOpts = BRANDS.map(b => `<option value="${esc(b)}" ${shopState.brand === b ? "selected" : ""}>${esc(b)}</option>`).join("");
  const goalOpts = GOALS.map(g => `<option value="${esc(g.id)}" ${shopState.goal === g.id ? "selected" : ""}>${esc(t(g.labelKey))}</option>`).join("");

  return `<section class="mx-auto max-w-7xl px-4 py-8">
    <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 class="font-display text-3xl uppercase">${esc(t("nav_shop"))}</h1>
      <div class="relative w-full sm:w-80">
        <input id="shop-search" type="search" value="${esc(shopState.q)}" class="${UI.input}" placeholder="${esc(t("search_placeholder"))}" autocomplete="off">
        <div id="search-suggestions" class="hidden absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"></div>
      </div>
    </div>

    <div class="${UI.card} mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-7 items-end">
      <div><label class="${UI.label}">${esc(t("filter_category"))}</label><select id="flt-cat" class="${UI.input} py-2 text-sm"><option value="">${esc(t("filter_all"))}</option>${catOpts}</select></div>
      <div><label class="${UI.label}">${esc(t("filter_brand"))}</label><select id="flt-brand" class="${UI.input} py-2 text-sm"><option value="">${esc(t("filter_all"))}</option>${brandOpts}</select></div>
      <div><label class="${UI.label}">${esc(t("filter_goal"))}</label><select id="flt-goal" class="${UI.input} py-2 text-sm"><option value="">${esc(t("filter_all"))}</option>${goalOpts}</select></div>
      <div><label class="${UI.label}">${esc(t("filter_rating"))}</label><select id="flt-rating" class="${UI.input} py-2 text-sm">
        <option value="0" ${shopState.minRating === 0 ? "selected" : ""}>${esc(t("filter_all"))}</option>
        <option value="4" ${shopState.minRating === 4 ? "selected" : ""}>4 ★+</option>
        <option value="4.5" ${shopState.minRating === 4.5 ? "selected" : ""}>4.5 ★+</option>
        <option value="4.8" ${shopState.minRating === 4.8 ? "selected" : ""}>4.8 ★+</option>
      </select></div>
      <div><label class="${UI.label}">${esc(t("filter_price_max"))}: <span id="flt-price-val">${shopState.maxPrice}</span> DH</label><input id="flt-price" type="range" min="50" max="3000" step="50" value="${shopState.maxPrice}" class="w-full accent-[var(--accent)]"></div>
      <div><label class="${UI.label}">${esc(t("sort_label"))}</label><select id="flt-sort" class="${UI.input} py-2 text-sm">
        <option value="default" ${shopState.sort === "default" ? "selected" : ""}>${esc(t("sort_default"))}</option>
        <option value="price_asc" ${shopState.sort === "price_asc" ? "selected" : ""}>${esc(t("sort_price_asc"))}</option>
        <option value="price_desc" ${shopState.sort === "price_desc" ? "selected" : ""}>${esc(t("sort_price_desc"))}</option>
        <option value="rating" ${shopState.sort === "rating" ? "selected" : ""}>${esc(t("sort_rating"))}</option>
        <option value="value" ${shopState.sort === "value" ? "selected" : ""}>${esc(t("sort_value"))}</option>
        <option value="newest" ${shopState.sort === "newest" ? "selected" : ""}>${esc(t("sort_newest"))}</option>
      </select></div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <label class="flex items-center gap-1.5 text-xs font-bold cursor-pointer"><input id="flt-stock" type="checkbox" ${shopState.inStock ? "checked" : ""} class="accent-[var(--accent)]">${esc(t("in_stock"))}</label>
        <button type="button" id="flt-reset" class="text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer">${esc(t("filter_reset"))}</button>
      </div>
    </div>

    <div class="mb-4 flex items-center justify-between gap-2">
      <p id="shop-count" class="text-sm font-bold text-[var(--text-soft)]"></p>
      <div class="flex gap-1.5">
        <button type="button" data-view="grid" class="shop-view-btn rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer">⊞ Grille</button>
        <button type="button" data-view="list" class="shop-view-btn rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer">☰ Liste</button>
      </div>
    </div>

    <div id="shop-grid"></div>
    <div id="shop-pagination" class="mt-8 flex flex-wrap justify-center gap-2"></div>
  </section>`;
}

export function bindShopInteractions() {
  const grid = document.getElementById("shop-grid");
  if (!grid) return;

  const paint = (skeleton = false) => {
    const countEl = document.getElementById("shop-count");
    const pagEl = document.getElementById("shop-pagination");
    if (skeleton) {
      grid.className = "grid gap-5 sm:grid-cols-2 lg:grid-cols-4";
      grid.innerHTML = Array(4).fill(`<div class="${UI.card} overflow-hidden"><div class="pg-skeleton aspect-[4/3] w-full"></div><div class="space-y-2 p-4"><div class="pg-skeleton h-4 w-1/2 rounded"></div><div class="pg-skeleton h-5 w-4/5 rounded"></div><div class="pg-skeleton h-8 w-full rounded"></div></div></div>`).join("");
      return;
    }
    const items = getFilteredProducts();
    const perPage = 12;
    const totalPages = Math.max(1, Math.ceil(items.length / perPage));
    shopState.page = clampNumber(shopState.page, 1, totalPages, 1);
    const slice = items.slice((shopState.page - 1) * perPage, shopState.page * perPage);
    const flashIds = getFlashPumpProducts().map(p => p.id);

    countEl.textContent = `${items.length} ${t("shop_results")}`;
    document.querySelectorAll(".shop-view-btn").forEach(btn => {
      const active = btn.dataset.view === shopState.view;
      btn.className = "shop-view-btn rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer " +
        (active ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-soft)]");
    });

    if (!slice.length) {
      grid.className = "";
      grid.innerHTML = `<div class="${UI.card} py-16 text-center"><div class="text-5xl mb-3">🔍</div><p class="font-bold text-[var(--text-soft)]">${esc(t("shop_empty"))}</p></div>`;
      pagEl.innerHTML = "";
      return;
    }
    grid.className = shopState.view === "list" ? "flex flex-col gap-4" : "grid gap-5 sm:grid-cols-2 lg:grid-cols-4";
    grid.innerHTML = slice.map(p => renderProductCard(p, flashIds, shopState.view === "list")).join("");
    bindImageFallbacks(grid);

    let pagHtml = "";
    if (totalPages > 1) {
      for (let i = 1; i <= totalPages; i++) {
        const cls = i === shopState.page ? "bg-[var(--accent)] text-[#0A0D08]" : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]";
        pagHtml += `<button type="button" data-page="${i}" class="shop-page-btn h-9 min-w-[36px] rounded-lg px-3 text-sm font-bold cursor-pointer ${cls}">${i}</button>`;
      }
    }
    pagEl.innerHTML = pagHtml;
    pagEl.querySelectorAll(".shop-page-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        shopState.page = Number(btn.dataset.page);
        paint(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  };

  paint(true);
  setTimeout(() => paint(false), 180);

  const searchInput = document.getElementById("shop-search");
  const sugBox = document.getElementById("search-suggestions");
  searchInput.addEventListener("input", debounce(() => {
    shopState.q = searchInput.value;
    shopState.page = 1;
    paint(false);
    const q = shopState.q.trim().toLowerCase();
    if (q.length < 2) { sugBox.classList.add("hidden"); return; }
    const hits = productsRepo.getAll().filter(p => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q)).slice(0, 6);
    if (!hits.length) { sugBox.classList.add("hidden"); return; }
    sugBox.innerHTML = hits.map(h => `<a href="#/product/${esc(h.id)}" class="flex items-center justify-between border-b border-[var(--border)] px-3 py-2 text-sm hover:bg-[var(--surface-2)]"><span class="line-clamp-1 font-semibold">${esc(h.name)}</span><span class="ms-2 shrink-0 text-xs font-bold text-[var(--accent)]">${esc(formatDH(getEffectivePrice(h)))}</span></a>`).join("");
    sugBox.classList.remove("hidden");
  }, 300));

  document.getElementById("flt-cat").addEventListener("change", e => { shopState.cat = e.target.value; shopState.page = 1; paint(false); });
  document.getElementById("flt-brand").addEventListener("change", e => { shopState.brand = e.target.value; shopState.page = 1; paint(false); });
  document.getElementById("flt-goal").addEventListener("change", e => { shopState.goal = e.target.value; shopState.page = 1; paint(false); });
  document.getElementById("flt-rating").addEventListener("change", e => { shopState.minRating = Number(e.target.value); shopState.page = 1; paint(false); });
  document.getElementById("flt-price").addEventListener("input", e => {
    shopState.maxPrice = Number(e.target.value);
    document.getElementById("flt-price-val").textContent = String(shopState.maxPrice);
    shopState.page = 1;
    paint(false);
  });
  document.getElementById("flt-sort").addEventListener("change", e => { shopState.sort = e.target.value; paint(false); });
  document.getElementById("flt-stock").addEventListener("change", e => { shopState.inStock = e.target.checked; shopState.page = 1; paint(false); });
  document.getElementById("flt-reset").addEventListener("click", () => {
    shopState = { q: "", cat: "", brand: "", goal: "", maxPrice: 3000, inStock: false, minRating: 0, sort: "default", view: shopState.view, page: 1 };
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  document.querySelectorAll(".shop-view-btn").forEach(btn => {
    btn.addEventListener("click", () => { shopState.view = btn.dataset.view; paint(false); });
  });
}

// Ici on affiche la fiche detaillee d'un produit avec Pump Score et avis
export function renderProductPage(id) {
  const p = productsRepo.getById(id);
  if (!p) {
    return `<section class="mx-auto max-w-xl px-4 py-16 text-center"><div class="${UI.card} p-8"><h1 class="font-display text-2xl">Produit introuvable</h1><a href="#/shop" class="${UI.btnPrimary} mt-5">${esc(t("nav_shop"))}</a></div></section>`;
  }
  const flashIds = getFlashPumpProducts().map(x => x.id);
  const effPrice = getEffectivePrice(p);
  const isFlash = flashIds.includes(p.id);
  const refOld = isFlash ? p.price : p.oldPrice;
  const pct = refOld && refOld > effPrice ? Math.round(((refOld - effPrice) / refOld) * 100) : 0;
  const metrics = calcSupplementMetrics({ ...p, price: effPrice });
  const pump = calcPumpScore({ ...p, price: effPrice });
  const related = productsRepo.getAll().filter(x => x.category === p.category && x.id !== p.id).slice(0, 4);
  const reviews = reviewsRepo.getAll().filter(r => r.productId === p.id);
  const user = getCurrentUser();
  const isWish = getWishlistIds().includes(p.id);

  return `<section class="mx-auto max-w-7xl px-4 py-10">
    <a href="#/shop" class="mb-6 inline-flex items-center gap-1 text-sm font-bold text-[var(--accent)] hover:underline">← ${esc(t("nav_shop"))}</a>
    <div class="grid gap-8 lg:grid-cols-2">
      <div class="${UI.card} relative overflow-hidden bg-[var(--surface-2)]">
        <img id="detail-img" src="${esc(p.image)}" alt="${esc(p.name)}" data-fallback-name="${esc(p.name)}" data-fallback-cat="${esc(catName(p.category))}" class="aspect-square w-full object-cover">
        ${pct > 0 ? `<span class="${UI.badge} absolute start-4 top-4 bg-[var(--accent)] text-[#0A0D08] text-sm">-${pct}% ${isFlash ? "FLASH" : ""}</span>` : ""}
      </div>
      <div class="flex flex-col">
        <div class="flex flex-wrap items-center gap-2 text-xs font-bold uppercase text-[var(--muted)]">
          <span class="text-[var(--accent)]">${esc(p.brand)}</span><span>·</span><span>${esc(catName(p.category))}</span><span>·</span><span>${esc(p.sku)}</span>
        </div>
        <h1 class="mt-2 font-display text-3xl uppercase sm:text-4xl">${esc(p.name)}</h1>
        <div class="mt-2 flex items-center gap-3 text-sm">
          <span class="text-amber-400 font-bold">${starsText(p.rating)} ${p.rating}</span>
          <span class="text-[var(--muted)]">(${reviews.length || p.reviewsCount || 0} avis)</span>
          ${p.stock <= 0 ? `<span class="${UI.badge} bg-red-500/20 text-red-400">${esc(t("out_of_stock"))}</span>` : p.stock <= 5 ? `<span class="${UI.badge} bg-amber-500/20 text-amber-400">${esc(t("low_stock"))}: ${p.stock}</span>` : `<span class="${UI.badge} bg-green-500/20 text-green-400">${esc(t("in_stock"))} (${p.stock})</span>`}
        </div>
        <div class="mt-5 flex items-baseline gap-3">
          <span class="font-display text-4xl text-[var(--accent)]">${esc(formatDH(effPrice))}</span>
          ${refOld && refOld > effPrice ? `<span class="text-lg text-[var(--muted)] line-through">${esc(formatDH(refOld))}</span>` : ""}
        </div>
        <p class="mt-4 leading-relaxed text-[var(--text-soft)]">${esc(p.description)}</p>
        ${metrics ? `<div class="mt-5 grid gap-3 sm:grid-cols-3">
          <div class="rounded-xl bg-[var(--surface-2)] p-3"><div class="text-[11px] text-[var(--muted)]">${esc(t("cost_per_serving"))}</div><div class="text-lg font-extrabold">${metrics.costPerServing.toFixed(1)} DH</div></div>
          ${metrics.costPer25g ? `<div class="rounded-xl bg-[var(--surface-2)] p-3"><div class="text-[11px] text-[var(--muted)]">${esc(t("cost_per_25g"))}</div><div class="text-lg font-extrabold text-[var(--accent)]">${metrics.costPer25g.toFixed(1)} DH</div></div>` : ""}
          ${pump ? `<div class="rounded-xl bg-[var(--surface-2)] p-3"><div class="text-[11px] text-[var(--muted)]">${esc(t("pump_score"))}</div><div class="text-lg font-extrabold text-[var(--accent)]">${pump}/100</div><div class="mt-1 h-1.5 w-full rounded-full bg-[var(--surface-3)]"><div class="h-full rounded-full bg-[var(--accent)]" style="width:${pump}%"></div></div></div>` : ""}
        </div>` : ""}
        ${p.options && p.options.length ? `<div class="mt-5"><label class="${UI.label}">${esc(t("option_label"))}</label><select id="detail-option" class="${UI.input} max-w-xs">${p.options.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join("")}</select></div>` : ""}
        <div class="mt-6 flex flex-wrap items-center gap-3">
          <input id="detail-qty" type="number" min="1" max="${Math.max(1, p.stock)}" value="1" class="${UI.input} w-24 text-center font-bold">
          <button type="button" data-action="add-cart-detail" data-id="${esc(p.id)}" ${p.stock <= 0 ? "disabled" : ""} class="${UI.btnPrimary} flex-1 py-3">🛒 ${esc(t("add_to_cart"))}</button>
          <button type="button" data-action="wish-toggle" data-id="${esc(p.id)}" class="${UI.btnSecondary} px-4 py-3 ${isWish ? "text-red-500" : ""}">${isWish ? "♥" : "♡"}</button>
          <button type="button" data-action="compare-toggle" data-id="${esc(p.id)}" class="${UI.btnSecondary} px-4 py-3">⚖</button>
        </div>
      </div>
    </div>

    <div class="${UI.card} mt-12 p-6">
      <h2 class="mb-4 font-display text-2xl uppercase">${esc(t("reviews_title"))}</h2>
      <div class="space-y-3">
        ${reviews.length ? reviews.map(r => `<div class="rounded-xl bg-[var(--surface-2)] p-4"><div class="flex justify-between gap-2 text-sm"><span class="font-bold">${esc(r.userName)}</span><span class="text-amber-400">${starsText(r.rating)}</span></div><p class="mt-1 text-sm text-[var(--text-soft)]">${esc(r.comment)}</p></div>`).join("") : `<p class="text-sm text-[var(--muted)]">Aucun avis pour le moment.</p>`}
      </div>
      ${user ? `<form id="review-form" data-pid="${esc(p.id)}" class="mt-6 space-y-3 border-t border-[var(--border)] pt-5">
        <div class="flex flex-wrap items-center gap-3">
          <label class="text-sm font-bold">${esc(t("review_add"))}</label>
          <select name="rating" class="${UI.input} w-28 py-1.5 text-sm"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select>
        </div>
        <textarea name="comment" required rows="2" class="${UI.input}" placeholder="${esc(t("review_placeholder"))}"></textarea>
        <button type="submit" class="${UI.btnPrimary} text-sm">${esc(t("review_submit"))}</button>
      </form>` : `<p class="mt-4 text-sm text-[var(--muted)]"><a href="#/login" class="font-bold text-[var(--accent)] hover:underline">${esc(t("review_login_hint"))}</a></p>`}
    </div>

    ${related.length ? `<div class="mt-12"><h2 class="mb-5 font-display text-2xl uppercase">${esc(t("related_products"))}</h2><div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">${related.map(r => renderProductCard(r, flashIds)).join("")}</div></div>` : ""}
  </section>`;
}

export function bindReviewForm(rerender) {
  const form = document.getElementById("review-form");
  if (!form) return;
  form.addEventListener("submit", e => {
    e.preventDefault();
    const user = getCurrentUser();
    if (!user) return;
    const fd = new FormData(form);
    const comment = String(fd.get("comment") || "").trim();
    if (comment.length < 3) return;
    reviewsRepo.create({
      productId: form.dataset.pid,
      userId: user.id,
      userName: user.name,
      rating: clampNumber(fd.get("rating"), 1, 5, 5),
      comment,
      createdAt: new Date().toISOString()
    });
    showToast("Avis publie !", "success");
    rerender();
  });
}

// Ici on affiche la page Mon Compte (Gorilla Rank, Profil, Commandes, Favoris)
export function renderAccountPage() {
  const user = getCurrentUser();
  if (!user) {
    window.location.hash = "#/login";
    return "";
  }
  const lang = getLang();
  const rank = getGorillaRank(user.id);
  const rName = lang === "ar" ? rank.current.nameAr : lang === "en" ? rank.current.nameEn : rank.current.nameFr;
  const orders = ordersRepo.getAll().filter(o => o.userId === user.id);
  const wishes = getWishlistIds().map(id => productsRepo.getById(id)).filter(Boolean);
  const cityOpts = MOROCCAN_CITIES.map(c => `<option value="${esc(c)}" ${user.city === c ? "selected" : ""}>${esc(c)}</option>`).join("");

  return `<section class="mx-auto max-w-6xl px-4 py-10">
    <div class="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="font-display text-3xl uppercase">${esc(user.name)}</h1>
        <p class="text-sm text-[var(--muted)]">${esc(user.email)} · ${esc(user.role.toUpperCase())}</p>
      </div>
      <div class="flex gap-2">
        ${user.role === "admin" ? `<a href="#/admin/dashboard" class="${UI.btnPrimary} text-sm">${esc(t("nav_admin"))}</a>` : ""}
        <button type="button" data-action="logout" class="${UI.btnDanger} text-sm">${esc(t("nav_logout"))}</button>
      </div>
    </div>

    <div class="${UI.card} mb-8 border-[var(--accent)]/40 bg-[var(--surface)] p-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <span class="text-4xl">${rank.current.icon}</span>
          <div>
            <p class="text-xs font-extrabold uppercase tracking-wider text-[var(--accent)]">${esc(t("acc_rank"))}</p>
            <h2 class="font-display text-2xl">${esc(rName)} (${rank.current.discount}% remise auto)</h2>
          </div>
        </div>
        <div class="text-end">
          <p class="text-xs text-[var(--muted)]">Total livre</p>
          <p class="text-xl font-extrabold text-[var(--accent)]">${esc(formatDH(rank.totalSpent))}</p>
        </div>
      </div>
      <div class="mt-4 h-3 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
        <div class="h-full rounded-full bg-[var(--accent)] transition-all duration-700" style="width:${rank.progressPct}%"></div>
      </div>
      <p class="mt-2 text-xs text-[var(--text-soft)]">${rank.next ? `Encore ${esc(formatDH(rank.next.min - rank.totalSpent))} → ${esc(lang === "ar" ? rank.next.nameAr : lang === "en" ? rank.next.nameEn : rank.next.nameFr)} (${rank.next.discount}%)` : "Rang maximal atteint ! Bravo Dos Argente."}</p>
    </div>

    <div class="grid gap-8 lg:grid-cols-3">
      <div class="space-y-6">
        <form id="profile-form" class="${UI.card} space-y-3 p-5">
          <h3 class="font-display text-lg uppercase">${esc(t("acc_profile"))}</h3>
          <div><label class="${UI.label}">${esc(t("field_name"))}</label><input name="name" value="${esc(user.name)}" required class="${UI.input} text-sm"></div>
          <div><label class="${UI.label}">${esc(t("field_phone"))}</label><input name="phone" value="${esc(user.phone)}" required class="${UI.input} text-sm"></div>
          <div><label class="${UI.label}">${esc(t("field_city"))}</label><select name="city" class="${UI.input} text-sm">${cityOpts}</select></div>
          <div><label class="${UI.label}">${esc(t("field_address"))}</label><input name="address" value="${esc(user.address || "")}" class="${UI.input} text-sm"></div>
          <button type="submit" class="${UI.btnPrimary} w-full text-sm">${esc(t("acc_save"))}</button>
        </form>
        <form id="pw-form" class="${UI.card} space-y-3 p-5">
          <h3 class="font-display text-lg uppercase">${esc(t("acc_password"))}</h3>
          <input type="password" name="current" required placeholder="Mot de passe actuel" class="${UI.input} text-sm">
          <input type="password" name="next" required placeholder="Nouveau mot de passe (8+ car.)" class="${UI.input} text-sm">
          <button type="submit" class="${UI.btnSecondary} w-full text-sm">${esc(t("acc_save"))}</button>
        </form>
      </div>

      <div class="space-y-8 lg:col-span-2">
        <div class="${UI.card} p-5">
          <h3 class="mb-4 font-display text-lg uppercase">${esc(t("acc_orders"))} (${orders.length})</h3>
          ${!orders.length ? `<p class="text-sm text-[var(--muted)]">Aucune commande pour le moment.</p>` : `<div class="space-y-3">
            ${orders.map(o => `<div class="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div><span class="font-extrabold text-[var(--accent)]">${esc(o.code)}</span> <span class="text-xs text-[var(--muted)]">${esc(formatDate(o.createdAt, lang))}</span></div>
                <span class="${UI.badge} bg-[var(--surface-3)] text-[var(--text)]">${esc(t("status_" + o.status))}</span>
              </div>
              <p class="mt-1 text-sm text-[var(--text-soft)]">${o.items.length} article(s) · <strong>${esc(formatDH(o.total))}</strong></p>
              <div class="mt-3 flex flex-wrap gap-2">
                <button type="button" data-action="reorder" data-order-id="${esc(o.id)}" class="${UI.btnSecondary} py-1.5 text-xs">${esc(t("acc_reorder"))}</button>
                <button type="button" data-action="download-pdf" data-order-id="${esc(o.id)}" class="${UI.btnSecondary} py-1.5 text-xs">📄 ${esc(t("acc_invoice"))}</button>
              </div>
            </div>`).join("")}
          </div>`}
        </div>
        <div class="${UI.card} p-5">
          <h3 class="mb-4 font-display text-lg uppercase">${esc(t("acc_wishlist"))} (${wishes.length})</h3>
          ${!wishes.length ? `<p class="text-sm text-[var(--muted)]">Aucun produit en favori.</p>` : `<div class="grid gap-4 sm:grid-cols-2">${wishes.map(w => renderProductCard(w, [])).join("")}</div>`}
        </div>
      </div>
    </div>
  </section>`;
}

export function bindAccountForms(rerender) {
  const pf = document.getElementById("profile-form");
  if (pf) {
    pf.addEventListener("submit", e => {
      e.preventDefault();
      const user = getCurrentUser();
      if (!user) return;
      const fd = new FormData(pf);
      const phone = String(fd.get("phone") || "").trim();
      if (!isValidMoroccanPhone(phone)) {
        showToast("Telephone marocain invalide.", "error");
        return;
      }
      usersRepo.update(user.id, { name: String(fd.get("name")).trim(), phone, city: String(fd.get("city")), address: String(fd.get("address")).trim() });
      showToast("Profil mis a jour !", "success");
      rerender();
    });
  }
  const pwf = document.getElementById("pw-form");
  if (pwf) {
    pwf.addEventListener("submit", async e => {
      e.preventDefault();
      const user = getCurrentUser();
      if (!user) return;
      const fd = new FormData(pwf);
      const cur = await hashPassword(fd.get("current"), user.salt);
      if (cur !== user.passwordHash) {
        showToast("Mot de passe actuel incorrect.", "error");
        return;
      }
      const next = String(fd.get("next") || "");
      if (next.length < 8 || getPasswordStrength(next) < 2) {
        showToast("Nouveau mot de passe trop faible.", "error");
        return;
      }
      const salt = generateSaltHex();
      const passwordHash = await hashPassword(next, salt);
      usersRepo.update(user.id, { salt, passwordHash });
      pwf.reset();
      showToast("Mot de passe modifie !", "success");
    });
  }
}
