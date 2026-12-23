import { BRANDS, MOROCCAN_CITIES, ORDER_STATUSES, UI } from "./config.js";
import { generateSaltHex, getCurrentUser, hashPassword, requireAdmin } from "./auth.js";
import { catName, getLang, t } from "./i18n.js";
import { buildBackupPayload, categoriesRepo, couponsRepo, ensureSeeded, getSettings, ordersRepo, productsRepo, restoreBackupPayload, saveSettings, usersRepo } from "./storage.js";
import { downloadOrderPDF } from "./cart.js";
import { animateCounter, bindImageFallbacks, clampNumber, confirmDialog, debounce, esc, exportCSV, formatDate, formatDH, isValidImageUrl, resizeImageFile, showToast } from "./utils.js";

let adminState = { search: "", f1: "", f2: "", sortKey: "", sortDir: "asc", page: 1, perPage: 10, dashPeriod: "year", dashCat: "" };
let dashCharts = {};

// Configuration unique des 5 entites CRUD
function getEntityConfig(entity) {
  const cats = categoriesRepo.getAll();
  const catOpts = cats.map(c => ({ value: c.id, label: catName(c) }));
  const brandOpts = BRANDS.map(b => ({ value: b, label: b }));
  const statusOpts = ORDER_STATUSES.map(s => ({ value: s, label: t("status_" + s) }));
  const cityOpts = MOROCCAN_CITIES.map(c => ({ value: c, label: c }));

  const configs = {
    products: {
      title: t("adm_products"),
      repo: productsRepo,
      searchFields: ["name", "sku", "brand"],
      filters: [
        { key: "category", label: t("filter_category"), options: catOpts, match: (r, v) => r.category === v },
        { key: "stockState", label: "Stock", options: [{ value: "low", label: "Stock faible (<=5)" }, { value: "out", label: "Rupture (0)" }, { value: "ok", label: "Disponible (>5)" }], match: (r, v) => v === "low" ? (r.stock > 0 && r.stock <= 5) : v === "out" ? r.stock <= 0 : r.stock > 5 }
      ],
      columns: [
        { key: "sku", label: "SKU", render: r => `<span class="text-xs text-[var(--muted)]">${esc(r.sku)}</span>` },
        { key: "name", label: "Produit", render: r => `<div class="flex items-center gap-2.5"><img src="${esc(r.image)}" alt="" data-fallback-name="${esc(r.name)}" class="h-10 w-10 rounded-lg object-cover shrink-0"><div><div class="font-bold line-clamp-1">${esc(r.name)}</div><div class="text-xs text-[var(--muted)]">${esc(r.brand)}</div></div></div>` },
        { key: "category", label: "Categorie", render: r => esc(catName(r.category)) },
        { key: "price", label: "Prix", render: r => `<span class="font-bold text-[var(--accent)]">${esc(formatDH(r.price))}</span>` },
        { key: "stock", label: "Stock", render: r => r.stock <= 0 ? `<span class="${UI.badge} bg-red-500/20 text-red-400">0</span>` : r.stock <= 5 ? `<span class="${UI.badge} bg-amber-500/20 text-amber-400">${r.stock} !</span>` : `<span class="font-bold">${r.stock}</span>` }
      ],
      fields: [
        { name: "sku", label: "SKU", type: "text", required: true },
        { name: "name", label: "Nom", type: "text", required: true },
        { name: "category", label: "Categorie", type: "select", options: catOpts, required: true },
        { name: "brand", label: "Marque", type: "select", options: brandOpts, required: true },
        { name: "price", label: "Prix (DH)", type: "number", min: 1, max: 50000, required: true },
        { name: "oldPrice", label: "Ancien prix (optionnel)", type: "number", min: 0, max: 50000 },
        { name: "stock", label: "Stock", type: "number", min: 0, max: 9999, required: true },
        { name: "servings", label: "Doses (optionnel)", type: "number", min: 0, max: 500 },
        { name: "proteinPerServing", label: "Proteines / dose (g)", type: "number", min: 0, max: 100 },
        { name: "image", label: "URL ou fichier image", type: "image", required: true },
        { name: "optionsText", label: "Options (separees par virgule)", type: "text" },
        { name: "goalsText", label: "Objectifs (mass,cut,strength,endurance,health)", type: "text" },
        { name: "description", label: "Description", type: "textarea", required: true }
      ]
    },
    categories: {
      title: t("adm_categories"),
      repo: categoriesRepo,
      searchFields: ["name", "id", "description"],
      filters: [
        { key: "hasProd", label: "Produits", options: [{ value: "yes", label: "Avec produits" }, { value: "no", label: "Vide" }], match: (r, v) => { const n = productsRepo.getAll().filter(p => p.category === r.id).length; return v === "yes" ? n > 0 : n === 0; } },
        { key: "type", label: "Origine", options: [{ value: "seed", label: "Standard" }, { value: "custom", label: "Personnalisee" }], match: (r, v) => v === "custom" ? Boolean(r.custom) : !r.custom }
      ],
      columns: [
        { key: "icon", label: "Icone", render: r => `<span class="text-xl">${esc(r.icon || "💪")}</span>` },
        { key: "id", label: "ID", render: r => `<span class="text-xs font-mono">${esc(r.id)}</span>` },
        { key: "name", label: "Nom", render: r => `<span class="font-bold">${esc(r.name)}</span>` },
        { key: "count", label: "Produits", render: r => String(productsRepo.getAll().filter(p => p.category === r.id).length) }
      ],
      fields: [
        { name: "name", label: "Nom de categorie", type: "text", required: true },
        { name: "icon", label: "Emoji / Icone", type: "text", required: true },
        { name: "description", label: "Description", type: "textarea", required: true }
      ]
    },
    orders: {
      title: t("adm_orders"),
      repo: ordersRepo,
      searchFields: ["code", "customerName", "phone", "city"],
      filters: [
        { key: "status", label: "Statut", options: statusOpts, match: (r, v) => r.status === v },
        { key: "city", label: "Ville", options: cityOpts, match: (r, v) => r.city === v }
      ],
      columns: [
        { key: "code", label: "Code", render: r => `<span class="font-extrabold text-[var(--accent)]">${esc(r.code)}</span>` },
        { key: "customerName", label: "Client", render: r => `<div><div class="font-bold">${esc(r.customerName)}</div><div class="text-xs text-[var(--muted)]">${esc(r.city)} · ${esc(r.phone)}</div></div>` },
        { key: "total", label: "Total", render: r => `<span class="font-bold">${esc(formatDH(r.total))}</span>` },
        { key: "status", label: "Statut", render: r => `<span class="${UI.badge} bg-[var(--surface-3)] text-[var(--text)]">${esc(t("status_" + r.status))}</span>` },
        { key: "createdAt", label: "Date", render: r => `<span class="text-xs">${esc(formatDate(r.createdAt, getLang()))}</span>` }
      ],
      fields: [
        { name: "customerName", label: "Nom client", type: "text", required: true },
        { name: "phone", label: "Telephone", type: "text", required: true },
        { name: "city", label: "Ville", type: "select", options: cityOpts, required: true },
        { name: "address", label: "Adresse", type: "text", required: true },
        { name: "status", label: "Statut", type: "select", options: statusOpts, required: true },
        { name: "note", label: "Note", type: "textarea" }
      ]
    },
    users: {
      title: t("adm_users"),
      repo: usersRepo,
      searchFields: ["name", "email", "phone", "city"],
      filters: [
        { key: "role", label: "Role", options: [{ value: "client", label: "Client" }, { value: "admin", label: "Admin" }], match: (r, v) => r.role === v },
        { key: "blocked", label: "Etat", options: [{ value: "active", label: "Actif" }, { value: "blocked", label: "Bloque" }], match: (r, v) => v === "blocked" ? Boolean(r.blocked) : !r.blocked }
      ],
      columns: [
        { key: "name", label: "Nom", render: r => `<div><div class="font-bold">${esc(r.name)}</div><div class="text-xs text-[var(--muted)]">${esc(r.email)}</div></div>` },
        { key: "city", label: "Ville", render: r => esc(r.city) },
        { key: "role", label: "Role", render: r => `<span class="${UI.badge} ${r.role === "admin" ? "bg-[var(--accent)] text-[#0A0D08]" : "bg-[var(--surface-3)] text-[var(--text)]"}">${esc(r.role)}</span>` },
        { key: "blocked", label: "Acces", render: r => r.blocked ? `<span class="${UI.badge} bg-red-500/20 text-red-400">Bloque</span>` : `<span class="${UI.badge} bg-green-500/20 text-green-400">Actif</span>` }
      ],
      fields: [
        { name: "name", label: "Nom complet", type: "text", required: true },
        { name: "email", label: "Email", type: "email", required: true },
        { name: "phone", label: "Telephone", type: "text", required: true },
        { name: "city", label: "Ville", type: "select", options: cityOpts, required: true },
        { name: "role", label: "Role", type: "select", options: [{ value: "client", label: "client" }, { value: "admin", label: "admin" }], required: true },
        { name: "blocked", label: "Bloque", type: "checkbox" },
        { name: "tempPassword", label: "Mot de passe temporaire (laisser vide si inchange)", type: "password" }
      ]
    },
    coupons: {
      title: t("adm_coupons"),
      repo: couponsRepo,
      searchFields: ["code", "type"],
      filters: [
        { key: "type", label: "Type", options: [{ value: "percent", label: "Pourcentage (%)" }, { value: "fixed", label: "Fixe (DH)" }], match: (r, v) => r.type === v },
        { key: "active", label: "Etat", options: [{ value: "yes", label: "Actif" }, { value: "no", label: "Inactif" }], match: (r, v) => v === "yes" ? Boolean(r.active) : !r.active }
      ],
      columns: [
        { key: "code", label: "Code", render: r => `<span class="font-extrabold text-[var(--accent)]">${esc(r.code)}</span>` },
        { key: "value", label: "Valeur", render: r => r.type === "percent" ? `${esc(r.value)}%` : esc(formatDH(r.value)) },
        { key: "minOrder", label: "Min", render: r => esc(formatDH(r.minOrder || 0)) },
        { key: "expiry", label: "Expiration", render: r => esc(r.expiry || "-") },
        { key: "active", label: "Actif", render: r => r.active ? `<span class="${UI.badge} bg-green-500/20 text-green-400">Oui</span>` : `<span class="${UI.badge} bg-red-500/20 text-red-400">Non</span>` }
      ],
      fields: [
        { name: "code", label: "Code promo", type: "text", required: true },
        { name: "type", label: "Type", type: "select", options: [{ value: "percent", label: "Pourcentage (%)" }, { value: "fixed", label: "Montant fixe (DH)" }], required: true },
        { name: "value", label: "Valeur", type: "number", min: 1, max: 5000, required: true },
        { name: "minOrder", label: "Commande min (DH)", type: "number", min: 0, max: 50000 },
        { name: "expiry", label: "Date expiration", type: "date", required: true },
        { name: "usageLimit", label: "Limite utilisations", type: "number", min: 1, max: 99999 },
        { name: "active", label: "Coupon actif", type: "checkbox" }
      ]
    }
  };
  return configs[entity] || null;
}

// Ici on dessine la coque admin avec barre laterale
function renderAdminShell(activeTab, bodyHtml) {
  requireAdmin();
  const links = [
    ["dashboard", "📊", t("adm_dashboard")],
    ["products", "📦", t("adm_products")],
    ["categories", "🏷️", t("adm_categories")],
    ["orders", "🧾", t("adm_orders")],
    ["users", "👥", t("adm_users")],
    ["coupons", "🎟️", t("adm_coupons")],
    ["settings", "⚙️", t("adm_settings")]
  ];
  return `<section class="mx-auto max-w-7xl px-4 py-8">
    <div class="grid gap-6 lg:grid-cols-12">
      <aside class="${UI.card} h-fit p-3 lg:col-span-3">
        <div class="mb-3 px-3 pt-2 text-xs font-extrabold uppercase tracking-wider text-[var(--accent)]">Admin Panel</div>
        <nav class="flex flex-wrap gap-1 lg:flex-col">
          ${links.map(([slug, ic, lbl]) => `<a href="#/admin/${slug}" class="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold transition ${activeTab === slug ? "bg-[var(--accent)] text-[#0A0D08]" : "text-[var(--text-soft)] hover:bg-[var(--surface-2)]"}"><span>${ic}</span><span>${esc(lbl)}</span></a>`).join("")}
        </nav>
      </aside>
      <div class="min-w-0 lg:col-span-9">${bodyHtml}</div>
    </div>
  </section>`;
}

// Ici on calcule les statistiques du tableau de bord selon la periode et la categorie
function computeDashboardData() {
  requireAdmin();
  const periodDays = { day: 1, week: 7, month: 30, year: 365, all: 9999 }[adminState.dashPeriod] || 365;
  const cutoff = Date.now() - periodDays * 86400000;
  const catFilter = adminState.dashCat;
  const products = productsRepo.getAll();
  const users = usersRepo.getAll();
  const categories = categoriesRepo.getAll();

  const orders = ordersRepo.getAll().filter(o => {
    if (new Date(o.createdAt).getTime() < cutoff) return false;
    if (catFilter && !o.items.some(i => i.category === catFilter)) return false;
    return true;
  });

  const validOrders = orders.filter(o => o.status !== "cancelled");
  const revenue = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const avgBasket = validOrders.length ? Math.round(revenue / validOrders.length) : 0;
  const pendingCount = orders.filter(o => o.status === "pending").length;
  const lowStockCount = products.filter(p => (!catFilter || p.category === catFilter) && p.stock <= 5).length;
  const customerCount = users.filter(u => u.role === "client").length;

  // 1) Revenu par mois (Line)
  const months = [];
  const monthTotals = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7);
    months.push(key);
    monthTotals[key] = 0;
  }
  validOrders.forEach(o => {
    const m = String(o.createdAt).slice(0, 7);
    if (monthTotals[m] !== undefined) monthTotals[m] += Number(o.total || 0);
  });

  // 2) Commandes par statut (Doughnut)
  const statusCounts = ORDER_STATUSES.map(st => orders.filter(o => o.status === st).length);

  // 3) Ventes par categorie (Bar) & 4) Top 5 produits (Horizontal Bar)
  const catSales = {};
  const prodQty = {};
  categories.forEach(c => { catSales[c.id] = 0; });
  validOrders.forEach(o => {
    o.items.forEach(it => {
      if (catFilter && it.category !== catFilter) return;
      catSales[it.category] = (catSales[it.category] || 0) + Number(it.lineTotal || 0);
      prodQty[it.name] = (prodQty[it.name] || 0) + Number(it.qty || 0);
    });
  });
  const top5 = Object.entries(prodQty).sort((a, b) => b[1] - a[1]).slice(0, 5);

  // 5) Clients par ville (Pie)
  const cityCounts = {};
  users.filter(u => u.role === "client").forEach(u => { cityCounts[u.city] = (cityCounts[u.city] || 0) + 1; });

  // 6) Stock par categorie (PolarArea)
  const stockByCat = categories.map(c => products.filter(p => p.category === c.id).reduce((s, p) => s + Number(p.stock || 0), 0));

  return {
    kpis: { revenue, orders: orders.length, avgBasket, customerCount, pendingCount, lowStockCount },
    months, monthValues: months.map(m => monthTotals[m]),
    statusLabels: ORDER_STATUSES.map(s => t("status_" + s)), statusCounts,
    catLabels: categories.map(c => catName(c)), catSalesValues: categories.map(c => catSales[c.id] || 0),
    topLabels: top5.map(x => x[0].slice(0, 22)), topValues: top5.map(x => x[1]),
    cityLabels: Object.keys(cityCounts), cityValues: Object.values(cityCounts),
    stockByCat
  };
}

function renderDashboardView() {
  const data = computeDashboardData();
  const catOpts = categoriesRepo.getAll().map(c => `<option value="${esc(c.id)}" ${adminState.dashCat === c.id ? "selected" : ""}>${esc(catName(c))}</option>`).join("");
  const kpiCards = [
    ["Chiffre d'affaires", data.kpis.revenue, " DH", "💰"],
    ["Commandes", data.kpis.orders, "", "🧾"],
    ["Panier moyen", data.kpis.avgBasket, " DH", "🛒"],
    ["Clients", data.kpis.customerCount, "", "👥"],
    ["En attente", data.kpis.pendingCount, "", "⏳"],
    ["Stock faible", data.kpis.lowStockCount, "", "⚠️"]
  ];
  return `
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 class="font-display text-2xl uppercase sm:text-3xl">${esc(t("adm_dashboard"))}</h1>
      <div class="flex flex-wrap gap-2">
        <select id="dash-period" class="${UI.input} w-auto py-1.5 text-sm">
          <option value="day" ${adminState.dashPeriod === "day" ? "selected" : ""}>Aujourd'hui</option>
          <option value="week" ${adminState.dashPeriod === "week" ? "selected" : ""}>7 jours</option>
          <option value="month" ${adminState.dashPeriod === "month" ? "selected" : ""}>30 jours</option>
          <option value="year" ${adminState.dashPeriod === "year" ? "selected" : ""}>6-12 mois</option>
        </select>
        <select id="dash-cat" class="${UI.input} w-auto py-1.5 text-sm"><option value="">Toutes categories</option>${catOpts}</select>
      </div>
    </div>
    <div class="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
      ${kpiCards.map(([lbl, val, suf, ic]) => `<div class="${UI.card} p-4"><div class="flex items-center justify-between text-xs font-bold text-[var(--muted)]"><span>${esc(lbl)}</span><span>${ic}</span></div><div class="mt-2 font-display text-2xl text-[var(--accent)]" data-kpi="${val}" data-suffix="${esc(suf)}">0</div></div>`).join("")}
    </div>
    <div class="grid gap-6 md:grid-cols-2">
      <div class="${UI.card} p-4"><h3 class="mb-3 text-sm font-bold uppercase">Revenus par mois</h3><div class="h-56"><canvas id="ch-line"></canvas></div></div>
      <div class="${UI.card} p-4"><h3 class="mb-3 text-sm font-bold uppercase">Commandes par statut</h3><div class="h-56"><canvas id="ch-doughnut"></canvas></div></div>
      <div class="${UI.card} p-4"><h3 class="mb-3 text-sm font-bold uppercase">Ventes par categorie (DH)</h3><div class="h-56"><canvas id="ch-bar"></canvas></div></div>
      <div class="${UI.card} p-4"><h3 class="mb-3 text-sm font-bold uppercase">Top 5 produits (unites)</h3><div class="h-56"><canvas id="ch-hbar"></canvas></div></div>
      <div class="${UI.card} p-4"><h3 class="mb-3 text-sm font-bold uppercase">Clients par ville</h3><div class="h-56"><canvas id="ch-pie"></canvas></div></div>
      <div class="${UI.card} p-4"><h3 class="mb-3 text-sm font-bold uppercase">Stock par categorie</h3><div class="h-56"><canvas id="ch-polar"></canvas></div></div>
    </div>`;
}

function initOrUpdateCharts() {
  if (typeof window.Chart === "undefined") return;
  const d = computeDashboardData();
  const palette = ["#a3e635", "#38bdf8", "#f59e0b", "#22c55e", "#f43f5e", "#a855f7", "#14b8a6", "#eab308", "#ec4899", "#64748b"];
  const commonOpts = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: "#8a9681", boxWidth: 10 } } } };

  const specs = {
    "ch-line": { type: "line", data: { labels: d.months, datasets: [{ label: "CA (DH)", data: d.monthValues, borderColor: "#a3e635", backgroundColor: "rgba(163,230,53,0.18)", fill: true, tension: 0.35 }] }, options: commonOpts },
    "ch-doughnut": { type: "doughnut", data: { labels: d.statusLabels, datasets: [{ data: d.statusCounts, backgroundColor: palette, borderWidth: 0 }] }, options: commonOpts },
    "ch-bar": { type: "bar", data: { labels: d.catLabels.map(x => x.slice(0, 12)), datasets: [{ label: "DH", data: d.catSalesValues, backgroundColor: "#a3e635" }] }, options: { ...commonOpts, plugins: { legend: { display: false } } } },
    "ch-hbar": { type: "bar", data: { labels: d.topLabels, datasets: [{ label: "Ventes", data: d.topValues, backgroundColor: "#38bdf8" }] }, options: { ...commonOpts, indexAxis: "y", plugins: { legend: { display: false } } } },
    "ch-pie": { type: "pie", data: { labels: d.cityLabels, datasets: [{ data: d.cityValues, backgroundColor: palette, borderWidth: 0 }] }, options: commonOpts },
    "ch-polar": { type: "polarArea", data: { labels: d.catLabels.map(x => x.slice(0, 12)), datasets: [{ data: d.stockByCat, backgroundColor: palette.map(c => c + "aa") }] }, options: commonOpts }
  };

  Object.entries(specs).forEach(([id, cfg]) => {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    if (dashCharts[id] && dashCharts[id].canvas === canvas) {
      dashCharts[id].data = cfg.data;
      dashCharts[id].update();
    } else {
      if (dashCharts[id]) dashCharts[id].destroy();
      dashCharts[id] = new window.Chart(canvas, cfg);
    }
  });
}

// Rendu generique des listes CRUD
function renderCrudList(entity) {
  requireAdmin();
  const cfg = getEntityConfig(entity);
  const all = cfg.repo.getAll();
  const q = adminState.search.trim().toLowerCase();
  let rows = all.filter(r => {
    if (adminState.f1 && cfg.filters[0] && !cfg.filters[0].match(r, adminState.f1)) return false;
    if (adminState.f2 && cfg.filters[1] && !cfg.filters[1].match(r, adminState.f2)) return false;
    if (q) {
      const hay = cfg.searchFields.map(k => String(r[k] || "")).join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (adminState.sortKey) {
    const k = adminState.sortKey;
    rows.sort((a, b) => {
      const av = a[k] ?? "";
      const bv = b[k] ?? "";
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
      return adminState.sortDir === "asc" ? cmp : -cmp;
    });
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / adminState.perPage));
  adminState.page = clampNumber(adminState.page, 1, totalPages, 1);
  const slice = rows.slice((adminState.page - 1) * adminState.perPage, adminState.page * adminState.perPage);
  const lowAlerts = entity === "products" ? all.filter(p => p.stock <= 5).length : 0;

  return `
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="font-display text-2xl uppercase">${esc(cfg.title)} (${rows.length})</h1>
        ${lowAlerts ? `<p class="text-xs font-bold text-amber-400">⚠️ ${lowAlerts} produits en stock faible ou rupture.</p>` : ""}
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" data-action="adm-csv" data-entity="${esc(entity)}" class="${UI.btnSecondary} text-xs">📥 ${esc(t("adm_export_csv"))}</button>
        ${entity !== "orders" ? `<a href="#/admin/${esc(entity)}/new" class="${UI.btnPrimary} text-xs">+ ${esc(t("adm_new"))}</a>` : ""}
      </div>
    </div>

    <div class="${UI.card} mb-4 grid gap-3 p-4 sm:grid-cols-4">
      <input id="adm-search" type="search" value="${esc(adminState.search)}" placeholder="Rechercher..." class="${UI.input} py-2 text-sm">
      <select id="adm-f1" class="${UI.input} py-2 text-sm"><option value="">${esc(cfg.filters[0].label)}: Tous</option>${cfg.filters[0].options.map(o => `<option value="${esc(o.value)}" ${adminState.f1 === o.value ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select>
      <select id="adm-f2" class="${UI.input} py-2 text-sm"><option value="">${esc(cfg.filters[1].label)}: Tous</option>${cfg.filters[1].options.map(o => `<option value="${esc(o.value)}" ${adminState.f2 === o.value ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select>
      <select id="adm-perpage" class="${UI.input} py-2 text-sm">${[10, 25, 50].map(n => `<option value="${n}" ${adminState.perPage === n ? "selected" : ""}>${n} / page</option>`).join("")}</select>
    </div>

    <div class="${UI.card} overflow-x-auto">
      <table class="w-full text-start text-sm">
        <thead class="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs uppercase text-[var(--muted)]">
          <tr>
            ${cfg.columns.map(c => `<th class="p-3 text-start"><button type="button" data-action="adm-sort" data-key="${esc(c.key)}" class="font-extrabold hover:text-[var(--accent)] cursor-pointer">${esc(c.label)} ${adminState.sortKey === c.key ? (adminState.sortDir === "asc" ? "▲" : "▼") : ""}</button></th>`).join("")}
            <th class="p-3 text-end">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${slice.length ? slice.map(r => `<tr class="border-t border-[var(--border)] hover:bg-[var(--surface-2)]/50">
            ${cfg.columns.map(c => `<td class="p-3">${c.render(r)}</td>`).join("")}
            <td class="p-3 text-end whitespace-nowrap">
              <a href="#/admin/${esc(entity)}/view/${esc(r.id)}" class="me-2 text-xs font-bold text-sky-400 hover:underline">${esc(t("adm_details"))}</a>
              <a href="#/admin/${esc(entity)}/edit/${esc(r.id)}" class="me-2 text-xs font-bold text-[var(--accent)] hover:underline">${esc(t("adm_edit"))}</a>
              <button type="button" data-action="adm-del" data-entity="${esc(entity)}" data-id="${esc(r.id)}" class="text-xs font-bold text-red-400 hover:underline cursor-pointer">${esc(t("adm_delete"))}</button>
            </td>
          </tr>`).join("") : `<tr><td colspan="${cfg.columns.length + 1}" class="p-8 text-center text-[var(--muted)]">Aucun resultat.</td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
      <span>Page ${adminState.page} / ${totalPages}</span>
      <div class="flex gap-1.5">
        ${Array.from({ length: totalPages }, (_, i) => i + 1).slice(Math.max(0, adminState.page - 3), adminState.page + 2).map(n => `<button type="button" data-action="adm-page" data-page="${n}" class="h-8 min-w-[32px] rounded-lg px-2 font-bold cursor-pointer ${n === adminState.page ? "bg-[var(--accent)] text-[#0A0D08]" : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]"}">${n}</button>`).join("")}
      </div>
    </div>`;
}

// Rendu generique du formulaire creer/modifier
function renderCrudForm(entity, editId = null) {
  requireAdmin();
  const cfg = getEntityConfig(entity);
  const item = editId ? cfg.repo.getById(editId) : {};
  if (editId && !item) return `<div class="${UI.card} p-8 text-center">Element introuvable.</div>`;

  const fieldsHtml = cfg.fields.map(f => {
    let val = item[f.name] ?? "";
    if (f.name === "optionsText") val = (item.options || []).join(", ");
    if (f.name === "goalsText") val = (item.goals || []).join(", ");
    if (f.type === "checkbox") {
      return `<label class="flex items-center gap-2 text-sm font-bold cursor-pointer"><input type="checkbox" name="${esc(f.name)}" ${val ? "checked" : ""} class="h-4 w-4 accent-[var(--accent)]"><span>${esc(f.label)}</span></label>`;
    }
    if (f.type === "select") {
      return `<div><label class="${UI.label}">${esc(f.label)}</label><select name="${esc(f.name)}" class="${UI.input}">${f.options.map(o => `<option value="${esc(o.value)}" ${String(val) === String(o.value) ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></div>`;
    }
    if (f.type === "textarea") {
      return `<div><label class="${UI.label}">${esc(f.label)}</label><textarea name="${esc(f.name)}" rows="3" ${f.required ? "required" : ""} class="${UI.input}">${esc(val)}</textarea></div>`;
    }
    if (f.type === "image") {
      return `<div>
        <label class="${UI.label}">${esc(f.label)}</label>
        <input id="adm-img-url" name="${esc(f.name)}" type="text" value="${esc(val)}" required class="${UI.input}">
        <input id="adm-img-file" type="file" accept="image/*" class="mt-2 block text-xs text-[var(--muted)]">
      </div>`;
    }
    return `<div><label class="${UI.label}">${esc(f.label)}</label><input name="${esc(f.name)}" type="${esc(f.type)}" value="${esc(val)}" ${f.min !== undefined ? `min="${f.min}"` : ""} ${f.max !== undefined ? `max="${f.max}"` : ""} ${f.required ? "required" : ""} class="${UI.input}"></div>`;
  }).join("");

  return `<div class="${UI.card} p-6">
    <div class="mb-5 flex items-center justify-between">
      <h1 class="font-display text-2xl uppercase">${editId ? esc(t("adm_edit")) : esc(t("adm_new"))} · ${esc(cfg.title)}</h1>
      <a href="#/admin/${esc(entity)}" class="${UI.btnSecondary} text-xs">← ${esc(t("adm_back"))}</a>
    </div>
    <form id="adm-crud-form" data-entity="${esc(entity)}" data-id="${esc(editId || "")}" class="space-y-4">
      ${fieldsHtml}
      <p id="adm-form-err" class="hidden rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-400"></p>
      <button type="submit" class="${UI.btnPrimary}">${esc(t("acc_save"))}</button>
    </form>
  </div>`;
}

// Rendu generique de la vue details avec export PDF et actions specifiques
function renderCrudDetails(entity, id) {
  requireAdmin();
  const cfg = getEntityConfig(entity);
  const item = cfg.repo.getById(id);
  if (!item) return `<div class="${UI.card} p-8 text-center">Element introuvable.</div>`;

  const entries = Object.entries(item).filter(([k]) => !["passwordHash", "salt", "items"].includes(k));
  let extras = "";
  if (entity === "orders") {
    const waPhone = String(item.phone || "").replace(/^0/, "212").replace(/\D/g, "");
    const waMsg = encodeURIComponent(`Bonjour ${item.customerName}, votre commande PumpGains ${item.code} (${formatDH(item.total)}) est actuellement : ${t("status_" + item.status)}.`);
    extras = `<div class="mt-5 border-t border-[var(--border)] pt-4 space-y-3">
      <h3 class="font-bold">Articles (${item.items.length})</h3>
      <ul class="space-y-1 text-sm">${item.items.map(i => `<li>• ${esc(i.name)} (${esc(i.option || "-")}) × ${i.qty} = <strong>${esc(formatDH(i.lineTotal))}</strong></li>`).join("")}</ul>
      <div class="flex flex-wrap items-center gap-2 pt-3">
        <select id="adm-order-status" data-id="${esc(item.id)}" class="${UI.input} w-auto py-1.5 text-sm">${ORDER_STATUSES.map(s => `<option value="${s}" ${item.status === s ? "selected" : ""}>${esc(t("status_" + s))}</option>`).join("")}</select>
        <button type="button" data-action="adm-order-status-btn" data-id="${esc(item.id)}" class="${UI.btnPrimary} text-xs">Appliquer statut</button>
        <a href="https://wa.me/${esc(waPhone)}?text=${waMsg}" target="_blank" rel="noopener noreferrer" class="${UI.btnSecondary} text-xs">💬 WhatsApp client</a>
        <button type="button" data-action="download-pdf" data-order-id="${esc(item.id)}" class="${UI.btnSecondary} text-xs">📄 Facture PDF</button>
      </div>
    </div>`;
  } else {
    extras = `<div class="mt-5 flex gap-2"><button type="button" data-action="adm-detail-pdf" data-title="${esc(cfg.title + " - " + (item.name || item.code || item.id))}" class="${UI.btnSecondary} text-xs">📄 ${esc(t("adm_export_pdf"))}</button></div>`;
  }

  return `<div id="adm-detail-card" class="${UI.card} p-6">
    <div class="mb-5 flex items-center justify-between gap-2">
      <h1 class="font-display text-2xl uppercase">${esc(cfg.title)} · ${esc(item.name || item.code || item.id)}</h1>
      <a href="#/admin/${esc(entity)}" class="${UI.btnSecondary} text-xs">← ${esc(t("adm_back"))}</a>
    </div>
    <dl class="grid gap-3 sm:grid-cols-2">
      ${entries.map(([k, v]) => `<div class="rounded-xl bg-[var(--surface-2)] p-3"><dt class="text-[11px] font-bold uppercase text-[var(--muted)]">${esc(k)}</dt><dd class="mt-1 break-words text-sm font-semibold">${esc(Array.isArray(v) ? v.join(", ") : String(v))}</dd></div>`).join("")}
    </dl>
    ${extras}
  </div>`;
}

// Page Parametres globaux
function renderSettingsView() {
  requireAdmin();
  const s = getSettings();
  return `<div class="${UI.card} p-6">
    <h1 class="mb-5 font-display text-2xl uppercase">${esc(t("adm_settings"))}</h1>
    <form id="adm-settings-form" class="space-y-4">
      <div class="grid gap-4 sm:grid-cols-2">
        <div><label class="${UI.label}">Nom boutique</label><input name="storeName" value="${esc(s.storeName)}" class="${UI.input}"></div>
        <div><label class="${UI.label}">Numero WhatsApp</label><input name="whatsappNumber" value="${esc(s.whatsappNumber)}" class="${UI.input}"></div>
        <div><label class="${UI.label}">Frais livraison (DH)</label><input type="number" name="deliveryFee" min="0" value="${s.deliveryFee}" class="${UI.input}"></div>
        <div><label class="${UI.label}">Seuil livraison gratuite (DH)</label><input type="number" name="freeDeliveryThreshold" min="0" value="${s.freeDeliveryThreshold}" class="${UI.input}"></div>
      </div>
      <div><label class="${UI.label}">Barre d'annonce</label><input name="announcementText" value="${esc(s.announcementText)}" class="${UI.input}"></div>
      <div><label class="${UI.label}">Titre Hero</label><input name="heroTitle" value="${esc(s.heroTitle)}" class="${UI.input}"></div>
      <div><label class="${UI.label}">Sous-titre Hero</label><input name="heroSubtitle" value="${esc(s.heroSubtitle)}" class="${UI.input}"></div>
      <div><label class="${UI.label}">Override Flash Pump (IDs separes par virgule, vide = auto)</label><input name="flashProductIds" value="${esc((s.flashProductIds || []).join(","))}" placeholder="prod_1,prod_12,prod_25" class="${UI.input}"></div>
      <div class="flex flex-wrap gap-6 pt-2">
        <label class="flex items-center gap-2 text-sm font-bold cursor-pointer"><input type="checkbox" name="coachEnabled" ${s.coachEnabled ? "checked" : ""} class="accent-[var(--accent)]"><span>Activer Gorilla Coach</span></label>
        <label class="flex items-center gap-2 text-sm font-bold cursor-pointer"><input type="checkbox" name="maintenanceMode" ${s.maintenanceMode ? "checked" : ""} class="accent-[var(--accent)]"><span>Mode maintenance</span></label>
      </div>
      <button type="submit" class="${UI.btnPrimary}">${esc(t("acc_save"))}</button>
    </form>
    <div class="mt-8 flex flex-wrap gap-3 border-t border-[var(--border)] pt-6">
      <button type="button" data-action="adm-backup-export" class="${UI.btnSecondary} text-sm">💾 Exporter sauvegarde JSON</button>
      <label class="${UI.btnSecondary} text-sm cursor-pointer">📂 Importer sauvegarde JSON<input id="adm-backup-import" type="file" accept="application/json" class="hidden"></label>
      <button type="button" data-action="adm-reset-demo" class="${UI.btnDanger} text-sm">♻️ Reinitialiser donnees demo</button>
    </div>
  </div>`;
}

// Point d'entree des vues admin avec verification de role
export function renderAdminPage(parts) {
  try {
    requireAdmin();
  } catch {
    return `<section class="mx-auto max-w-lg px-4 py-16 text-center"><div class="${UI.card} p-8"><h1 class="font-display text-2xl text-red-400">Acces refuse</h1><p class="mt-2 text-sm text-[var(--text-soft)]">Cette section est reservee a l'administrateur.</p><a href="#/" class="${UI.btnPrimary} mt-5">${esc(t("nav_home"))}</a></div></section>`;
  }
  const tab = parts[1] || "dashboard";
  const sub = parts[2] || "";
  const id = parts[3] || "";

  if (tab === "dashboard") return renderAdminShell("dashboard", renderDashboardView());
  if (tab === "settings") return renderAdminShell("settings", renderSettingsView());
  if (!getEntityConfig(tab)) return renderAdminShell("dashboard", renderDashboardView());
  if (sub === "new") return renderAdminShell(tab, renderCrudForm(tab, null));
  if (sub === "edit") return renderAdminShell(tab, renderCrudForm(tab, id));
  if (sub === "view") return renderAdminShell(tab, renderCrudDetails(tab, id));
  return renderAdminShell(tab, renderCrudList(tab));
}

// Mise a jour statut commande (restaure le stock si annulee)
export function updateOrderStatus(orderId, newStatus, silent = false) {
  requireAdmin();
  const order = ordersRepo.getById(orderId);
  if (!order) return;
  const oldStatus = order.status;
  if (oldStatus !== "cancelled" && newStatus === "cancelled") {
    order.items.forEach(it => {
      const p = productsRepo.getById(it.productId);
      if (p) productsRepo.update(p.id, { stock: Number(p.stock) + Number(it.qty) });
    });
  } else if (oldStatus === "cancelled" && newStatus !== "cancelled") {
    order.items.forEach(it => {
      const p = productsRepo.getById(it.productId);
      if (p) productsRepo.update(p.id, { stock: Math.max(0, Number(p.stock) - Number(it.qty)) });
    });
  }
  ordersRepo.update(orderId, { status: newStatus });
  if (!silent) showToast("Statut mis a jour.", "success");
}

export async function deleteAdminRecord(entity, id, rerender) {
  requireAdmin();
  const current = getCurrentUser();
  if (entity === "users" && current && String(current.id) === String(id)) {
    showToast("Impossible de supprimer ton propre compte admin.", "error");
    return;
  }
  const ok = await confirmDialog("Supprimer ?", "Cette action est irreversible.");
  if (!ok) return;
  const cfg = getEntityConfig(entity);
  if (cfg) {
    cfg.repo.remove(id);
    showToast("Element supprime.", "info");
    rerender();
  }
}

export function exportEntityCSV(entity) {
  requireAdmin();
  const cfg = getEntityConfig(entity);
  if (!cfg) return;
  const cols = cfg.columns.map(c => ({ key: c.key, label: c.label }));
  exportCSV(`pumpgains-${entity}.csv`, cols, cfg.repo.getAll());
}

export function bindAdminInteractions(rerender) {
  try { requireAdmin(); } catch { return; }

  document.querySelectorAll("[data-kpi]").forEach(el => {
    animateCounter(el, Number(el.dataset.kpi), el.dataset.suffix || "", 700);
  });
  initOrUpdateCharts();

  const dp = document.getElementById("dash-period");
  const dc = document.getElementById("dash-cat");
  if (dp) dp.addEventListener("change", e => { adminState.dashPeriod = e.target.value; rerender(); });
  if (dc) dc.addEventListener("change", e => { adminState.dashCat = e.target.value; rerender(); });

  const search = document.getElementById("adm-search");
  if (search) search.addEventListener("input", debounce(() => { adminState.search = search.value; adminState.page = 1; rerender(); }, 250));
  const f1 = document.getElementById("adm-f1");
  if (f1) f1.addEventListener("change", e => { adminState.f1 = e.target.value; adminState.page = 1; rerender(); });
  const f2 = document.getElementById("adm-f2");
  if (f2) f2.addEventListener("change", e => { adminState.f2 = e.target.value; adminState.page = 1; rerender(); });
  const pp = document.getElementById("adm-perpage");
  if (pp) pp.addEventListener("change", e => { adminState.perPage = Number(e.target.value); adminState.page = 1; rerender(); });

  const fileIn = document.getElementById("adm-img-file");
  if (fileIn) {
    fileIn.addEventListener("change", async () => {
      try {
        const dataUrl = await resizeImageFile(fileIn.files[0]);
        document.getElementById("adm-img-url").value = dataUrl;
        showToast("Image compressee (<300 Ko).", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  const crudForm = document.getElementById("adm-crud-form");
  if (crudForm) {
    crudForm.addEventListener("submit", async e => {
      e.preventDefault();
      requireAdmin();
      const entity = crudForm.dataset.entity;
      const editId = crudForm.dataset.id;
      const fd = new FormData(crudForm);
      const errBox = document.getElementById("adm-form-err");
      const current = getCurrentUser();

      let payload = {};
      if (entity === "products") {
        const img = String(fd.get("image") || "").trim();
        if (!isValidImageUrl(img)) { errBox.textContent = "Image invalide."; errBox.classList.remove("hidden"); return; }
        payload = {
          sku: String(fd.get("sku")).trim(),
          name: String(fd.get("name")).trim(),
          category: String(fd.get("category")),
          brand: String(fd.get("brand")),
          price: clampNumber(fd.get("price"), 1, 50000, 100),
          oldPrice: Number(fd.get("oldPrice")) > 0 ? clampNumber(fd.get("oldPrice"), 1, 50000, 0) : null,
          stock: clampNumber(fd.get("stock"), 0, 9999, 0),
          servings: Number(fd.get("servings")) > 0 ? Number(fd.get("servings")) : undefined,
          proteinPerServing: Number(fd.get("proteinPerServing")) > 0 ? Number(fd.get("proteinPerServing")) : undefined,
          image: img,
          options: String(fd.get("optionsText") || "").split(",").map(s => s.trim()).filter(Boolean),
          goals: String(fd.get("goalsText") || "").split(",").map(s => s.trim()).filter(Boolean),
          description: String(fd.get("description")).trim()
        };
      } else if (entity === "categories") {
        payload = { name: String(fd.get("name")).trim(), icon: String(fd.get("icon")).trim(), description: String(fd.get("description")).trim(), custom: true };
      } else if (entity === "orders") {
        if (editId) updateOrderStatus(editId, String(fd.get("status")), true);
        payload = { customerName: String(fd.get("customerName")).trim(), phone: String(fd.get("phone")).trim(), city: String(fd.get("city")), address: String(fd.get("address")).trim(), status: String(fd.get("status")), note: String(fd.get("note") || "").trim() };
      } else if (entity === "users") {
        const role = String(fd.get("role"));
        const blocked = fd.get("blocked") === "on";
        if (editId && current && editId === current.id && (role !== "admin" || blocked)) {
          errBox.textContent = "Tu ne peux pas retrograder ou bloquer ton propre compte admin.";
          errBox.classList.remove("hidden");
          return;
        }
        payload = { name: String(fd.get("name")).trim(), email: String(fd.get("email")).trim().toLowerCase(), phone: String(fd.get("phone")).trim(), city: String(fd.get("city")), role, blocked };
        const tmpPw = String(fd.get("tempPassword") || "");
        if (tmpPw.length >= 6) {
          const salt = generateSaltHex();
          payload.salt = salt;
          payload.passwordHash = await hashPassword(tmpPw, salt);
        } else if (!editId) {
          errBox.textContent = "Mot de passe requis (6+ car.) pour un nouvel utilisateur.";
          errBox.classList.remove("hidden");
          return;
        }
      } else if (entity === "coupons") {
        payload = {
          code: String(fd.get("code")).trim().toUpperCase(),
          type: String(fd.get("type")),
          value: clampNumber(fd.get("value"), 1, 5000, 10),
          minOrder: clampNumber(fd.get("minOrder"), 0, 50000, 0),
          expiry: String(fd.get("expiry")),
          usageLimit: clampNumber(fd.get("usageLimit"), 1, 99999, 100),
          active: fd.get("active") === "on"
        };
      }

      const cfg = getEntityConfig(entity);
      if (editId) {
        cfg.repo.update(editId, payload);
      } else {
        let newRecord = { ...payload, createdAt: new Date().toISOString() };
        if (entity === "products") {
          newRecord = { rating: 4.8, reviewsCount: 1, goals: ["mass", "strength"], options: [], ...newRecord };
        } else if (entity === "coupons") {
          newRecord.usedCount = 0;
        } else if (entity === "users") {
          newRecord.address = "";
        }
        cfg.repo.create(newRecord);
      }
      showToast("Enregistre !", "success");
      window.location.hash = "#/admin/" + entity;
    });
  }

  const settingsForm = document.getElementById("adm-settings-form");
  if (settingsForm) {
    settingsForm.addEventListener("submit", e => {
      e.preventDefault();
      requireAdmin();
      const fd = new FormData(settingsForm);
      const rawIds = String(fd.get("flashProductIds") || "").split(",").map(s => s.trim()).filter(Boolean).slice(0, 3);
      saveSettings({
        storeName: String(fd.get("storeName") || "PumpGains").trim(),
        whatsappNumber: String(fd.get("whatsappNumber") || "212776470690").replace(/\D/g, ""),
        deliveryFee: clampNumber(fd.get("deliveryFee"), 0, 500, 30),
        freeDeliveryThreshold: clampNumber(fd.get("freeDeliveryThreshold"), 0, 10000, 500),
        announcementText: String(fd.get("announcementText") || "").trim(),
        heroTitle: String(fd.get("heroTitle") || "").trim(),
        heroSubtitle: String(fd.get("heroSubtitle") || "").trim(),
        flashProductIds: rawIds,
        coachEnabled: fd.get("coachEnabled") === "on",
        maintenanceMode: fd.get("maintenanceMode") === "on"
      });
      showToast("Parametres enregistres !", "success");
      rerender();
    });
  }

  const imp = document.getElementById("adm-backup-import");
  if (imp) {
    imp.addEventListener("change", async () => {
      requireAdmin();
      try {
        const text = await imp.files[0].text();
        restoreBackupPayload(JSON.parse(text));
        showToast("Sauvegarde restauree !", "success");
        rerender();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  bindImageFallbacks(document.getElementById("app"));
}

// Actions globales deleguees pour l'admin
export async function handleAdminAction(action, btn, rerender) {
  requireAdmin();
  if (action === "adm-sort") {
    const k = btn.dataset.key;
    adminState.sortDir = adminState.sortKey === k && adminState.sortDir === "asc" ? "desc" : "asc";
    adminState.sortKey = k;
    rerender();
  } else if (action === "adm-page") {
    adminState.page = Number(btn.dataset.page);
    rerender();
  } else if (action === "adm-del") {
    await deleteAdminRecord(btn.dataset.entity, btn.dataset.id, rerender);
  } else if (action === "adm-csv") {
    exportEntityCSV(btn.dataset.entity);
  } else if (action === "adm-order-status-btn") {
    const sel = document.getElementById("adm-order-status");
    if (sel) { updateOrderStatus(btn.dataset.id, sel.value); rerender(); }
  } else if (action === "adm-backup-export") {
    const blob = new Blob([JSON.stringify(buildBackupPayload(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pumpgains-backup.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } else if (action === "adm-reset-demo") {
    const ok = await confirmDialog("Reinitialiser ?", "Toutes les modifications locales seront remplacees par la demo.");
    if (ok) { await ensureSeeded(true); showToast("Demo reinitialisee.", "info"); rerender(); }
  } else if (action === "adm-detail-pdf" && typeof window.html2pdf !== "undefined") {
    const card = document.getElementById("adm-detail-card");
    const stage = document.getElementById("pdf-stage");
    if (card && stage) {
      const fontReg = new URL("assets/fonts/Tajawal-Regular.ttf", window.location.href).href;
      const fontBold = new URL("assets/fonts/Tajawal-Bold.ttf", window.location.href).href;
      const isRtl = getLang() === "ar";
      const rows = Array.from(card.querySelectorAll("dl > div")).map(d => {
        const k = d.querySelector("dt")?.textContent || "";
        const v = d.querySelector("dd")?.textContent || "";
        return `<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:bold;color:#555;width:35%;">${esc(k)}</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;color:#111;">${esc(v)}</td></tr>`;
      }).join("");
      stage.innerHTML = `<div dir="${isRtl ? "rtl" : "ltr"}" style="padding:32px;background:#fff;color:#11160e;font-family:Tajawal,Arial,sans-serif;">
        <h1 style="font-size:22px;font-weight:700;border-bottom:3px solid #a3e635;padding-bottom:10px;margin-bottom:18px;">${esc(btn.dataset.title || "Details PumpGains")}</h1>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">${rows}</table>
      </div>`;
      await window.html2pdf().set({
        margin: 8,
        filename: "detail-pumpgains.pdf",
        html2canvas: {
          scale: 2,
          backgroundColor: "#ffffff",
          onclone: doc => {
            doc.querySelectorAll("style, link[rel=stylesheet]").forEach(s => s.remove());
            const st = doc.createElement("style");
            st.textContent = `@font-face{font-family:"Tajawal";src:url("${fontReg}") format("truetype");font-weight:400;}@font-face{font-family:"Tajawal";src:url("${fontBold}") format("truetype");font-weight:700;}`;
            doc.head.appendChild(st);
          }
        }
      }).from(stage.firstElementChild).save();
      stage.innerHTML = "";
    }
  } else if (action === "download-pdf") {
    await downloadOrderPDF(btn.dataset.orderId);
  }
}

export function resetAdminFilters() {
  adminState.search = "";
  adminState.f1 = "";
  adminState.f2 = "";
  adminState.page = 1;
}
