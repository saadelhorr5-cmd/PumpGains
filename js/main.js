import { DEFAULT_LANG, STORAGE_KEYS, UI } from "./config.js";
import { bindAuthForms, getCurrentUser, logout, renderLoginPage, renderRegisterPage } from "./auth.js";
import { applyTranslations, getLang, setLang, t } from "./i18n.js";
import { ensureSeeded, getSettings, ordersRepo, productsRepo } from "./storage.js";
import { addToCart, bindCartForms, clearCart, closeCartDrawer, downloadOrderPDF, openCartDrawer, removeCartItem, renderCartDrawer, renderCartPage, renderCheckoutPage, resetLastOrder, updateCartBadge, updateCartQty } from "./cart.js";
import { addCoachStackToCart, bindCoachForm, clearCompare, renderCoachPage, renderComparePage, renderCompareRadar, toggleCompare, updateCompareBadge } from "./coach.js";
import { bindAccountForms, bindHomeInteractions, bindReviewForm, bindShopInteractions, renderAccountPage, renderHomePage, renderProductPage, renderShopPage, setShopCategory, toggleWishlist } from "./shop.js";
import { bindAdminInteractions, handleAdminAction, renderAdminPage, resetAdminFilters } from "./admin.js";
import { bindImageFallbacks, esc, flyToCart, showToast } from "./utils.js";

// Ici on applique le theme sombre ou clair et on met a jour l'icone
function applyTheme(theme) {
  const val = theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", val);
  localStorage.setItem(STORAGE_KEYS.theme, val);
  const icon = document.getElementById("theme-icon");
  if (icon) icon.textContent = val === "dark" ? "☀️" : "🌙";
}

// Ici on met a jour l'en-tete, la barre d'annonce et le pied de page
function syncChrome() {
  const settings = getSettings();
  const user = getCurrentUser();

  const bar = document.getElementById("announcement-bar");
  if (bar) bar.textContent = settings.announcementText || "";

  const userLabel = document.getElementById("header-user-label");
  const userBtn = document.getElementById("header-user-btn");
  if (userLabel && userBtn) {
    if (user) {
      userLabel.textContent = user.name.split(" ")[0];
      userLabel.removeAttribute("data-i18n");
      userBtn.setAttribute("href", "#/account");
    } else {
      userLabel.setAttribute("data-i18n", "nav_login");
      userLabel.textContent = t("nav_login");
      userBtn.setAttribute("href", "#/login");
    }
  }

  const isAdmin = user && user.role === "admin";
  document.getElementById("nav-admin-link")?.classList.toggle("hidden", !isAdmin);
  document.getElementById("mobile-admin-link")?.classList.toggle("hidden", !isAdmin);
  document.getElementById("nav-coach-link")?.classList.toggle("hidden", !settings.coachEnabled);
  document.getElementById("mobile-coach-link")?.classList.toggle("hidden", !settings.coachEnabled);

  const waFloat = document.getElementById("wa-float");
  const waText = document.getElementById("footer-wa-text");
  const storeName = document.getElementById("footer-store-name");
  const cleanWa = String(settings.whatsappNumber || "212776470690").replace(/\D/g, "");
  if (waFloat) waFloat.setAttribute("href", `https://wa.me/${cleanWa}`);
  if (waText) waText.textContent = `WhatsApp: +${cleanWa}`;
  if (storeName) storeName.textContent = settings.storeName;

  updateCartBadge();
  updateCompareBadge();
}

// Ici on affiche la banniere hors ligne selon navigator.onLine
function syncOfflineBanner() {
  const banner = document.getElementById("offline-banner");
  if (banner) banner.classList.toggle("hidden", navigator.onLine);
}

// Routeur principal base sur le hash URL
function renderRoute() {
  const app = document.getElementById("app");
  if (!app) return;

  const settings = getSettings();
  const user = getCurrentUser();
  const hash = (window.location.hash || "#/").replace(/^#/, "");
  const parts = hash.split("/").filter(Boolean);
  const route = parts[0] || "";

  const knownRoutes = new Set(["", "shop", "product", "cart", "checkout", "account", "coach", "compare", "login", "register", "admin"]);
  if (!knownRoutes.has(route)) {
    window.location.hash = "#/";
    return;
  }

  if (route !== "checkout") resetLastOrder();
  if ((route === "login" || route === "register") && user) {
    window.location.hash = user.role === "admin" ? "#/admin/dashboard" : "#/account";
    return;
  }
  if (route === "account" && !user) {
    window.location.hash = "#/login";
    return;
  }

  syncChrome();

  // Mode maintenance : seuls les admins et la page connexion passent
  if (settings.maintenanceMode && (!user || user.role !== "admin") && route !== "login") {
    app.innerHTML = `<section class="mx-auto max-w-xl px-4 py-20 text-center">
      <div class="${UI.card} p-10">
        <div class="mb-4 text-6xl">🦍</div>
        <h1 class="font-display text-3xl uppercase text-[var(--accent)]">${esc(t("maintenance_t"))}</h1>
        <p class="mt-3 text-[var(--text-soft)]">${esc(t("maintenance_d"))}</p>
        <a href="#/login" class="${UI.btnSecondary} mt-6 text-xs">${esc(t("nav_login"))}</a>
      </div>
    </section>`;
    return;
  }

  let html = "";
  if (route === "") html = renderHomePage();
  else if (route === "shop") html = renderShopPage();
  else if (route === "product") html = renderProductPage(parts[1]);
  else if (route === "cart") html = renderCartPage();
  else if (route === "checkout") html = renderCheckoutPage();
  else if (route === "account") html = renderAccountPage();
  else if (route === "coach") html = renderCoachPage();
  else if (route === "compare") html = renderComparePage();
  else if (route === "login") html = renderLoginPage();
  else if (route === "register") html = renderRegisterPage();
  else if (route === "admin") html = renderAdminPage(parts);
  else html = renderHomePage();

  app.innerHTML = html;
  bindImageFallbacks(app);
  applyTranslations(app);

  if (route === "") bindHomeInteractions();
  else if (route === "shop") bindShopInteractions();
  else if (route === "product") bindReviewForm(renderRoute);
  else if (route === "cart" || route === "checkout") bindCartForms(renderRoute);
  else if (route === "account") bindAccountForms(renderRoute);
  else if (route === "coach") bindCoachForm();
  else if (route === "compare") renderCompareRadar();
  else if (route === "login" || route === "register") {
    bindAuthForms(loggedUser => {
      syncChrome();
      window.location.hash = loggedUser.role === "admin" ? "#/admin/dashboard" : "#/account";
    });
  } else if (route === "admin") {
    bindAdminInteractions(renderRoute);
  }
}

// Ecouteur global unique par delegation d'evenements (data-action)
function setupGlobalEvents() {
  document.addEventListener("click", async e => {
    const sugBox = document.getElementById("search-suggestions");
    const searchEl = document.getElementById("shop-search");
    if (sugBox && searchEl && !searchEl.contains(e.target) && !sugBox.contains(e.target)) {
      sugBox.classList.add("hidden");
    }
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === "toggle-theme") {
      const cur = document.documentElement.getAttribute("data-theme") || "dark";
      applyTheme(cur === "dark" ? "light" : "dark");
    } else if (action === "open-cart") {
      openCartDrawer();
    } else if (action === "close-cart") {
      closeCartDrawer();
    } else if (action === "toggle-mobile-menu") {
      document.getElementById("mobile-menu")?.classList.toggle("hidden");
    } else if (action === "close-mobile-menu") {
      document.getElementById("mobile-menu")?.classList.add("hidden");
    } else if (action === "pick-cat") {
      setShopCategory(btn.dataset.cat || "");
    } else if (action === "fill-demo") {
      const emailEl = document.getElementById("login-email");
      const passEl = document.getElementById("login-password");
      if (emailEl && passEl) {
        emailEl.value = btn.dataset.email || "";
        passEl.value = btn.dataset.pass || "";
      }
    } else if (action === "add-cart") {
      const ok = addToCart(btn.dataset.id, 1);
      if (ok) {
        btn.classList.remove("pg-pump-active");
        void btn.offsetWidth;
        btn.classList.add("pg-pump-active");
        const img = btn.closest("article")?.querySelector("img");
        if (img) flyToCart(img);
      }
    } else if (action === "add-cart-detail") {
      const qty = Number(document.getElementById("detail-qty")?.value || 1);
      const opt = document.getElementById("detail-option")?.value || "";
      if (addToCart(btn.dataset.id, qty, opt)) {
        const img = document.getElementById("detail-img");
        if (img) flyToCart(img);
      }
    } else if (action === "cart-dec" || action === "cart-inc" || action === "cart-rem") {
      const id = btn.dataset.id;
      const opt = btn.dataset.opt || "";
      if (action === "cart-dec") updateCartQty(id, opt, -1);
      else if (action === "cart-inc") updateCartQty(id, opt, 1);
      else removeCartItem(id, opt);
      renderCartDrawer();
      if (window.location.hash.startsWith("#/cart")) renderRoute();
    } else if (action === "cart-clear") {
      if (await clearCart(true)) { renderCartDrawer(); renderRoute(); }
    } else if (action === "clear-last-order") {
      resetLastOrder();
    } else if (action === "download-pdf") {
      await downloadOrderPDF(btn.dataset.orderId);
    } else if (action === "wish-toggle") {
      toggleWishlist(btn.dataset.id);
      renderRoute();
    } else if (action === "compare-toggle") {
      toggleCompare(btn.dataset.id);
      renderRoute();
    } else if (action === "compare-clear") {
      clearCompare();
      renderRoute();
    } else if (action === "coach-add-stack") {
      addCoachStackToCart();
    } else if (action === "reorder") {
      const order = ordersRepo.getById(btn.dataset.orderId);
      if (order) {
        let count = 0;
        order.items.forEach(it => {
          const p = productsRepo.getById(it.productId);
          if (p && p.stock > 0 && addToCart(p.id, it.qty, it.option)) count++;
        });
        if (count > 0) openCartDrawer();
      }
    } else if (action === "logout") {
      logout(true);
      syncChrome();
      window.location.hash = "#/";
    } else if (action.startsWith("adm-")) {
      try {
        await handleAdminAction(action, btn, renderRoute);
      } catch (err) {
        showToast(err.message, "error");
      }
    }
  });

  const langSel = document.getElementById("lang-select");
  if (langSel) {
    langSel.value = getLang();
    langSel.addEventListener("change", () => {
      setLang(langSel.value);
      renderCartDrawer();
      renderRoute();
    });
  }

  window.addEventListener("hashchange", () => {
    resetAdminFilters();
    window.scrollTo({ top: 0 });
    renderRoute();
  });
  window.addEventListener("online", syncOfflineBanner);
  window.addEventListener("offline", syncOfflineBanner);
}

// Demarrage de l'application
async function boot() {
  try {
    applyTheme(localStorage.getItem(STORAGE_KEYS.theme) || "dark");
    setLang(localStorage.getItem(STORAGE_KEYS.lang) || DEFAULT_LANG);
    await ensureSeeded(false);
    setupGlobalEvents();
    syncOfflineBanner();
    const yearEl = document.getElementById("footer-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
    renderRoute();
  } catch (err) {
    console.error("Erreur demarrage PumpGains:", err);
  }
}

boot();
