import { MOROCCAN_CITIES, SLOGAN_AR, STORAGE_KEYS, UI } from "./config.js";
import { getCurrentUser, isValidMoroccanPhone } from "./auth.js";
import { getLang, t } from "./i18n.js";
import { couponsRepo, generateOrderCode, getEffectivePrice, getGorillaRank, getSettings, ordersRepo, productsRepo } from "./storage.js";
import { bindImageFallbacks, clampNumber, confirmDialog, esc, formatDate, formatDH, showToast } from "./utils.js";

let appliedCouponCode = "";
let lastOrder = null;

function cartKey() {
  const user = getCurrentUser();
  return user ? STORAGE_KEYS.cartPrefix + user.id : STORAGE_KEYS.cartGuest;
}

// Ici on lit les articles du panier courant
export function getCartItems() {
  try {
    const raw = localStorage.getItem(cartKey());
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveCartItems(items) {
  localStorage.setItem(cartKey(), JSON.stringify(items));
  updateCartBadge();
}

// Ici on met a jour le badge compteur dans l'en-tete
export function updateCartBadge() {
  const badge = document.getElementById("cart-badge");
  if (!badge) return;
  const count = getCartItems().reduce((sum, x) => sum + Number(x.qty || 0), 0);
  badge.textContent = String(count);
}

// Ici on ajoute un produit au panier en respectant le stock disponible
export function addToCart(productId, qty = 1, option = "") {
  const product = productsRepo.getById(productId);
  if (!product || product.stock <= 0) {
    showToast(t("out_of_stock"), "warn");
    return false;
  }
  const chosenOpt = option || (product.options && product.options[0]) || "";
  const items = getCartItems();
  const idx = items.findIndex(x => x.productId === productId && x.option === chosenOpt);
  const currentQty = idx >= 0 ? items[idx].qty : 0;
  const nextQty = clampNumber(currentQty + Number(qty || 1), 1, product.stock, product.stock);
  if (idx >= 0) items[idx].qty = nextQty;
  else items.push({ productId, option: chosenOpt, qty: nextQty });
  saveCartItems(items);
  showToast(`${product.name} +${qty}`, "success");
  return true;
}

// Ici on modifie la quantite d'une ligne du panier
export function updateCartQty(productId, option, delta) {
  const product = productsRepo.getById(productId);
  if (!product) return;
  const items = getCartItems();
  const idx = items.findIndex(x => x.productId === productId && x.option === option);
  if (idx === -1) return;
  const next = items[idx].qty + delta;
  if (next <= 0) {
    items.splice(idx, 1);
  } else {
    items[idx].qty = clampNumber(next, 1, product.stock, product.stock);
  }
  saveCartItems(items);
}

// Ici on supprime une ligne du panier
export function removeCartItem(productId, option) {
  const items = getCartItems().filter(x => !(x.productId === productId && x.option === option));
  saveCartItems(items);
}

// Ici on vide le panier completement
export async function clearCart(ask = true) {
  if (ask) {
    const ok = await confirmDialog(t("cart_clear"), "Supprimer tous les articles du panier ?");
    if (!ok) return false;
  }
  appliedCouponCode = "";
  saveCartItems([]);
  return true;
}

// Ici on valide un code promo actif, non expire et sous la limite d'usage
export function validateCoupon(code, subtotal) {
  const clean = String(code || "").trim().toUpperCase();
  if (!clean) return null;
  const coupon = couponsRepo.getAll().find(c => String(c.code).toUpperCase() === clean);
  if (!coupon || !coupon.active) return null;
  if (coupon.expiry && coupon.expiry < new Date().toISOString().slice(0, 10)) return null;
  if (coupon.usageLimit && Number(coupon.usedCount || 0) >= Number(coupon.usageLimit)) return null;
  if (subtotal < Number(coupon.minOrder || 0)) return null;
  return coupon;
}

export function applyCouponCode(code) {
  const summary = computeCartSummary();
  const coupon = validateCoupon(code, summary.subtotal);
  if (!coupon) {
    appliedCouponCode = "";
    showToast(t("coupon_invalid"), "error");
    return false;
  }
  appliedCouponCode = coupon.code.toUpperCase();
  showToast(t("coupon_applied") + " (" + appliedCouponCode + ")", "success");
  return true;
}

// Ici on recalcule TOUS les prix depuis le catalogue (jamais depuis le panier stocke)
export function computeCartSummary() {
  const settings = getSettings();
  const user = getCurrentUser();
  const lines = [];
  let subtotal = 0;

  getCartItems().forEach(item => {
    const product = productsRepo.getById(item.productId);
    if (!product || product.stock <= 0) return;
    const qty = clampNumber(item.qty, 1, product.stock, 1);
    const unitPrice = getEffectivePrice(product);
    const lineTotal = unitPrice * qty;
    subtotal += lineTotal;
    lines.push({ product, option: item.option || "", qty, unitPrice, lineTotal });
  });

  const coupon = validateCoupon(appliedCouponCode, subtotal);
  let couponDiscount = 0;
  if (coupon) {
    couponDiscount = coupon.type === "percent"
      ? Math.round(subtotal * (Number(coupon.value) / 100))
      : Math.min(subtotal, Math.round(Number(coupon.value)));
  }

  const rank = getGorillaRank(user ? user.id : null);
  const rankPct = rank.current.discount || 0;
  const afterCoupon = Math.max(0, subtotal - couponDiscount);
  const rankDiscount = Math.round(afterCoupon * (rankPct / 100));
  const deliveryFee = subtotal === 0 || afterCoupon >= Number(settings.freeDeliveryThreshold)
    ? 0
    : Number(settings.deliveryFee);
  const total = Math.max(0, afterCoupon - rankDiscount + deliveryFee);

  return {
    lines,
    subtotal,
    couponCode: coupon ? coupon.code : "",
    couponDiscount,
    rankName: rank.current.nameFr,
    rankPct,
    rankDiscount,
    deliveryFee,
    freeThreshold: Number(settings.freeDeliveryThreshold),
    total
  };
}

// Ici on ouvre ou ferme le tiroir panier
export function openCartDrawer() {
  renderCartDrawer();
  const wrap = document.getElementById("cart-drawer");
  wrap.classList.remove("pointer-events-none");
  wrap.setAttribute("aria-hidden", "false");
  document.getElementById("cart-drawer-backdrop").classList.add("is-open");
  document.getElementById("cart-drawer-panel").classList.add("is-open");
}

export function closeCartDrawer() {
  const wrap = document.getElementById("cart-drawer");
  wrap.classList.add("pointer-events-none");
  wrap.setAttribute("aria-hidden", "true");
  document.getElementById("cart-drawer-backdrop").classList.remove("is-open");
  document.getElementById("cart-drawer-panel").classList.remove("is-open");
}

function renderLinesHtml(summary) {
  if (!summary.lines.length) {
    return `<div class="py-12 text-center">
      <div class="mb-3 text-5xl">🦍</div>
      <p class="font-bold text-[var(--text-soft)]">${esc(t("cart_empty"))}</p>
      <a href="#/shop" data-action="close-cart" class="${UI.btnPrimary} mt-5">${esc(t("cart_continue"))}</a>
    </div>`;
  }
  return summary.lines.map(l => `
    <div class="flex gap-3 border-b border-[var(--border)] py-3.5">
      <img src="${esc(l.product.image)}" alt="${esc(l.product.name)}" data-fallback-name="${esc(l.product.name)}" class="h-16 w-16 shrink-0 rounded-xl bg-[var(--surface-2)] object-cover">
      <div class="min-w-0 flex-1">
        <a href="#/product/${esc(l.product.id)}" data-action="close-cart" class="line-clamp-1 font-bold text-sm hover:text-[var(--accent)]">${esc(l.product.name)}</a>
        ${l.option ? `<p class="text-xs text-[var(--muted)]">${esc(l.option)}</p>` : ""}
        <p class="mt-0.5 text-sm font-extrabold text-[var(--accent)]">${esc(formatDH(l.unitPrice))} × ${l.qty} = ${esc(formatDH(l.lineTotal))}</p>
        <div class="mt-2 flex items-center gap-2">
          <button type="button" data-action="cart-dec" data-id="${esc(l.product.id)}" data-opt="${esc(l.option)}" class="h-7 w-7 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] font-bold hover:border-[var(--accent)] cursor-pointer">-</button>
          <span class="min-w-[20px] text-center text-sm font-bold">${l.qty}</span>
          <button type="button" data-action="cart-inc" data-id="${esc(l.product.id)}" data-opt="${esc(l.option)}" class="h-7 w-7 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] font-bold hover:border-[var(--accent)] cursor-pointer">+</button>
          <button type="button" data-action="cart-rem" data-id="${esc(l.product.id)}" data-opt="${esc(l.option)}" class="ms-auto text-xs font-bold text-red-400 hover:underline cursor-pointer">✕</button>
        </div>
      </div>
    </div>
  `).join("");
}

function renderTotalsHtml(summary) {
  return `<div class="space-y-2 text-sm">
    <div class="flex justify-between text-[var(--text-soft)]"><span>${esc(t("subtotal"))}</span><span class="font-bold text-[var(--text)]">${esc(formatDH(summary.subtotal))}</span></div>
    ${summary.couponDiscount > 0 ? `<div class="flex justify-between text-[var(--accent)]"><span>${esc(t("discount_coupon"))} (${esc(summary.couponCode)})</span><span class="font-bold">-${esc(formatDH(summary.couponDiscount))}</span></div>` : ""}
    ${summary.rankDiscount > 0 ? `<div class="flex justify-between text-[var(--accent)]"><span>${esc(t("discount_rank"))} (${summary.rankPct}%)</span><span class="font-bold">-${esc(formatDH(summary.rankDiscount))}</span></div>` : ""}
    <div class="flex justify-between text-[var(--text-soft)]"><span>${esc(t("delivery_fee"))}</span><span class="font-bold ${summary.deliveryFee === 0 ? "text-[var(--accent)]" : ""}">${summary.deliveryFee === 0 ? esc(t("free")) : esc(formatDH(summary.deliveryFee))}</span></div>
    <div class="flex justify-between border-t border-[var(--border)] pt-2.5 text-lg font-extrabold"><span>${esc(t("grand_total"))}</span><span class="text-[var(--accent)]">${esc(formatDH(summary.total))}</span></div>
  </div>`;
}

// Ici on dessine le contenu du tiroir panier
export function renderCartDrawer() {
  const body = document.getElementById("cart-drawer-body");
  const foot = document.getElementById("cart-drawer-footer");
  if (!body || !foot) return;
  const summary = computeCartSummary();
  body.innerHTML = renderLinesHtml(summary);
  bindImageFallbacks(body);
  if (!summary.lines.length) {
    foot.innerHTML = "";
    return;
  }
  foot.innerHTML = `
    ${renderTotalsHtml(summary)}
    <div class="mt-4 flex gap-2">
      <a href="#/cart" data-action="close-cart" class="${UI.btnSecondary} flex-1 text-sm">${esc(t("nav_cart"))}</a>
      <a href="#/checkout" data-action="close-cart" class="${UI.btnPrimary} flex-1 text-sm">${esc(t("cart_checkout"))}</a>
    </div>`;
}

// Ici on affiche la page complete du panier avec gestion du code promo
export function renderCartPage() {
  const summary = computeCartSummary();
  return `<section class="mx-auto max-w-6xl px-4 py-10">
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 class="font-display text-3xl uppercase">${esc(t("cart_title"))}</h1>
      ${summary.lines.length ? `<button type="button" data-action="cart-clear" class="${UI.btnDanger} text-sm">${esc(t("cart_clear"))}</button>` : ""}
    </div>
    ${!summary.lines.length ? renderLinesHtml(summary) : `
      <div class="grid gap-8 lg:grid-cols-3">
        <div class="${UI.card} p-5 lg:col-span-2">${renderLinesHtml(summary)}</div>
        <div class="${UI.card} h-fit p-6">
          <h2 class="mb-4 font-display text-lg uppercase">Resume</h2>
          <form id="coupon-form" class="mb-5 flex gap-2">
            <input name="coupon" value="${esc(appliedCouponCode)}" class="${UI.input} text-sm uppercase" placeholder="${esc(t("coupon_placeholder"))}">
            <button type="submit" class="${UI.btnSecondary} shrink-0 text-sm">${esc(t("coupon_apply"))}</button>
          </form>
          ${renderTotalsHtml(summary)}
          <a href="#/checkout" class="${UI.btnPrimary} mt-6 w-full">${esc(t("cart_checkout"))}</a>
          <p class="mt-3 text-center text-xs text-[var(--muted)]">Livraison gratuite des ${esc(formatDH(summary.freeThreshold))}.</p>
        </div>
      </div>`}
  </section>`;
}

// Ici on construit le message WhatsApp (toujours en francais comme demande)
export function buildWhatsAppUrl(order) {
  const settings = getSettings();
  const phone = String(settings.whatsappNumber || "212776470690").replace(/\D/g, "");
  const lines = [
    `*NOUVELLE COMMANDE ${settings.storeName.toUpperCase()}*`,
    `Commande : ${order.code}`,
    `Date : ${formatDate(order.createdAt, "fr")}`,
    `Client : ${order.customerName}`,
    `Telephone : ${order.phone}`,
    `Ville : ${order.city}`,
    `Adresse : ${order.address}`,
    "",
    "*Articles :*"
  ];
  order.items.forEach(it => {
    const opt = it.option ? ` (${it.option})` : "";
    lines.push(`- ${it.name}${opt} | ${it.qty} x ${it.unitPrice} DH = ${it.lineTotal} DH`);
  });
  lines.push("");
  lines.push(`Sous-total : ${order.subtotal} DH`);
  if (order.couponDiscount > 0) lines.push(`Remise coupon (${order.couponCode}) : -${order.couponDiscount} DH`);
  if (order.rankDiscount > 0) lines.push(`Remise Gorilla Rank : -${order.rankDiscount} DH`);
  lines.push(`Livraison : ${order.deliveryFee === 0 ? "Gratuite" : order.deliveryFee + " DH"}`);
  lines.push(`*TOTAL : ${order.total} DH*`);
  if (order.note) lines.push(`Note : ${order.note}`);
  lines.push("");
  lines.push("Je souhaite confirmer ma commande");
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

// Ici on affiche la page de validation de commande (connexion requise)
export function renderCheckoutPage() {
  const user = getCurrentUser();
  if (!user) {
    return `<section class="mx-auto max-w-lg px-4 py-16 text-center">
      <div class="${UI.card} p-8">
        <div class="mb-3 text-5xl">🔒</div>
        <h1 class="font-display text-2xl uppercase">Connexion requise</h1>
        <p class="mt-2 text-sm text-[var(--text-soft)]">Connecte-toi ou cree un compte pour finaliser ta commande et cumuler du Gorilla Rank.</p>
        <div class="mt-6 flex justify-center gap-3">
          <a href="#/login" class="${UI.btnPrimary}">${esc(t("nav_login"))}</a>
          <a href="#/register" class="${UI.btnSecondary}">${esc(t("nav_register"))}</a>
        </div>
      </div>
    </section>`;
  }

  if (lastOrder) {
    const waUrl = buildWhatsAppUrl(lastOrder);
    return `<section class="mx-auto max-w-2xl px-4 py-12 text-center">
      <div class="${UI.card} p-8">
        <div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent-soft)] text-3xl text-[var(--accent)]">✓</div>
        <h1 class="font-display text-3xl uppercase">${esc(t("checkout_success"))}</h1>
        <p class="mt-2 text-lg font-extrabold text-[var(--accent)]">${esc(lastOrder.code)} · ${esc(formatDH(lastOrder.total))}</p>
        <p class="mt-2 text-sm text-[var(--text-soft)]">Enregistree avec paiement a la livraison. Confirme-la sur WhatsApp pour expedier plus vite.</p>
        <div class="mt-6 flex flex-wrap justify-center gap-3">
          <a href="${esc(waUrl)}" target="_blank" rel="noopener noreferrer" class="${UI.btnPrimary}">💬 ${esc(t("checkout_wa_btn"))}</a>
          <button type="button" data-action="download-pdf" data-order-id="${esc(lastOrder.id)}" class="${UI.btnSecondary}">📄 ${esc(t("checkout_pdf_btn"))}</button>
          <a href="#/account" data-action="clear-last-order" class="${UI.btnSecondary}">${esc(t("acc_orders"))}</a>
        </div>
      </div>
    </section>`;
  }

  const summary = computeCartSummary();
  if (!summary.lines.length) {
    return `<section class="mx-auto max-w-lg px-4 py-16 text-center">${renderLinesHtml(summary)}</section>`;
  }
  const cityOpts = MOROCCAN_CITIES.map(c => `<option value="${esc(c)}" ${user.city === c ? "selected" : ""}>${esc(c)}</option>`).join("");
  return `<section class="mx-auto max-w-6xl px-4 py-10">
    <h1 class="mb-6 font-display text-3xl uppercase">${esc(t("checkout_title"))}</h1>
    <div class="grid gap-8 lg:grid-cols-3">
      <form id="checkout-form" class="${UI.card} space-y-4 p-6 lg:col-span-2" novalidate>
        <div class="grid gap-4 sm:grid-cols-2">
          <div><label class="${UI.label}">${esc(t("field_name"))}</label><input name="name" required value="${esc(user.name)}" class="${UI.input}"></div>
          <div><label class="${UI.label}">${esc(t("field_phone"))}</label><input name="phone" required value="${esc(user.phone)}" class="${UI.input}"></div>
        </div>
        <div><label class="${UI.label}">${esc(t("field_city"))}</label><select name="city" class="${UI.input}">${cityOpts}</select></div>
        <div><label class="${UI.label}">${esc(t("field_address"))}</label><input name="address" required value="${esc(user.address || "")}" class="${UI.input}" placeholder="Quartier, rue, immeuble, appartement"></div>
        <div><label class="${UI.label}">${esc(t("field_note"))}</label><textarea name="note" rows="3" class="${UI.input}" placeholder="Creneau de livraison souhaite..."></textarea></div>
        <div class="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-3.5 text-sm font-bold text-[var(--text)]">💵 ${esc(t("checkout_cod"))}</div>
        <p id="checkout-error" class="hidden rounded-lg bg-red-500/15 px-3 py-2 text-sm font-semibold text-red-400" role="alert"></p>
        <button type="submit" class="${UI.btnPrimary} w-full py-3.5 text-base">💬 ${esc(t("checkout_confirm"))}</button>
      </form>
      <div class="${UI.card} h-fit p-6">
        <h2 class="mb-4 font-display text-lg uppercase">Commande</h2>
        <div class="mb-4 space-y-2 border-b border-[var(--border)] pb-4 text-sm">
          ${summary.lines.map(l => `<div class="flex justify-between gap-2"><span class="line-clamp-1">${esc(l.product.name)} ×${l.qty}</span><span class="shrink-0 font-bold">${esc(formatDH(l.lineTotal))}</span></div>`).join("")}
        </div>
        ${renderTotalsHtml(summary)}
      </div>
    </div>
  </section>`;
}

export function resetLastOrder() {
  lastOrder = null;
}

// Ici on branche la soumission du coupon et de la commande
export function bindCartForms(rerender) {
  const couponForm = document.getElementById("coupon-form");
  if (couponForm) {
    couponForm.addEventListener("submit", e => {
      e.preventDefault();
      applyCouponCode(new FormData(couponForm).get("coupon"));
      rerender();
    });
  }

  const checkoutForm = document.getElementById("checkout-form");
  if (checkoutForm) {
    checkoutForm.addEventListener("submit", e => {
      e.preventDefault();
      const user = getCurrentUser();
      if (!user) return;
      const errBox = document.getElementById("checkout-error");
      const fd = new FormData(checkoutForm);
      const name = String(fd.get("name") || "").trim();
      const phone = String(fd.get("phone") || "").trim();
      const city = String(fd.get("city") || "").trim();
      const address = String(fd.get("address") || "").trim();
      const note = String(fd.get("note") || "").trim();

      if (name.length < 3 || !isValidMoroccanPhone(phone) || address.length < 5) {
        errBox.textContent = "Verifie ton nom, ton telephone marocain et ton adresse complete.";
        errBox.classList.remove("hidden");
        return;
      }

      const summary = computeCartSummary();
      if (!summary.lines.length) {
        errBox.textContent = t("cart_empty");
        errBox.classList.remove("hidden");
        return;
      }

      // Re-verification stricte du stock avant creation
      for (const l of summary.lines) {
        const fresh = productsRepo.getById(l.product.id);
        if (!fresh || fresh.stock < l.qty) {
          errBox.textContent = `Stock insuffisant pour ${l.product.name}.`;
          errBox.classList.remove("hidden");
          return;
        }
      }

      // Decrementation des stocks et compteur coupon
      summary.lines.forEach(l => {
        const fresh = productsRepo.getById(l.product.id);
        productsRepo.update(fresh.id, { stock: Math.max(0, fresh.stock - l.qty) });
      });
      if (summary.couponCode) {
        const cpn = couponsRepo.getAll().find(c => c.code.toUpperCase() === summary.couponCode.toUpperCase());
        if (cpn) couponsRepo.update(cpn.id, { usedCount: Number(cpn.usedCount || 0) + 1 });
      }

      const order = ordersRepo.create({
        code: generateOrderCode(),
        userId: user.id,
        customerName: name,
        customerEmail: user.email,
        phone,
        city,
        address,
        note,
        items: summary.lines.map(l => ({
          productId: l.product.id,
          sku: l.product.sku,
          name: l.product.name,
          category: l.product.category,
          option: l.option,
          qty: l.qty,
          unitPrice: l.unitPrice,
          lineTotal: l.lineTotal
        })),
        subtotal: summary.subtotal,
        couponCode: summary.couponCode,
        couponDiscount: summary.couponDiscount,
        rankDiscount: summary.rankDiscount,
        deliveryFee: summary.deliveryFee,
        total: summary.total,
        status: "pending",
        createdAt: new Date().toISOString()
      });

      appliedCouponCode = "";
      saveCartItems([]);
      lastOrder = order;
      const waUrl = buildWhatsAppUrl(order);
      window.open(waUrl, "_blank", "noopener,noreferrer");
      showToast(t("checkout_success"), "success");
      rerender();
    });
  }
}

// Ici on genere une facture PDF propre avec couleurs hexcompatibles html2canvas
export async function downloadOrderPDF(orderId) {
  const order = ordersRepo.getById(orderId);
  if (!order) {
    showToast("Commande introuvable.", "error");
    return;
  }
  const settings = getSettings();
  const lang = getLang();
  const isRtl = lang === "ar";
  const alignStart = isRtl ? "right" : "left";
  const alignEnd = isRtl ? "left" : "right";
  const logoUrl = new URL("assets/brand/pumpgains-logo-horizontal.png", window.location.href).href;
  const fontReg = new URL("assets/fonts/Tajawal-Regular.ttf", window.location.href).href;
  const fontMed = new URL("assets/fonts/Tajawal-Medium.ttf", window.location.href).href;
  const fontBold = new URL("assets/fonts/Tajawal-Bold.ttf", window.location.href).href;
  const fontExtra = new URL("assets/fonts/Tajawal-ExtraBold.ttf", window.location.href).href;
  const stage = document.getElementById("pdf-stage");
  if (!stage) return;

  const rows = order.items.map(it => `
    <tr>
      <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-size:12px;color:#555;text-align:${alignStart};">${esc(it.sku || it.productId)}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;font-weight:700;color:#111;text-align:${alignStart};">${esc(it.name)}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-size:12px;color:#444;text-align:${alignStart};">${esc(it.option || "-")}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;text-align:center;">${esc(it.qty)}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;text-align:${alignEnd};">${esc(formatDH(it.unitPrice))}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;font-weight:700;text-align:${alignEnd};">${esc(formatDH(it.lineTotal))}</td>
    </tr>`).join("");

  stage.innerHTML = `<div dir="${isRtl ? "rtl" : "ltr"}" style="padding:36px;background:#ffffff;color:#11160e;font-family:Tajawal,Arial,sans-serif;">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:4px solid #a3e635;padding-bottom:18px;margin-bottom:24px;">
      <div style="background:#0a0d08;padding:10px 16px;border-radius:10px;">
        <img src="${esc(logoUrl)}" alt="PumpGains" style="height:38px;display:block;">
      </div>
      <div style="text-align:${alignEnd};">
        <div style="font-size:26px;font-weight:800;color:#0a0d08;">${esc(t("pdf_invoice"))}</div>
        <div style="font-size:14px;font-weight:700;color:#65a30d;">${esc(order.code)}</div>
        <div style="font-size:12px;color:#555;">${esc(t("pdf_date"))}: ${esc(formatDate(order.createdAt, lang))}</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;gap:20px;margin-bottom:24px;background:#f4f6f0;padding:16px;border-radius:10px;">
      <div style="text-align:${alignStart};">
        <div style="font-size:11px;font-weight:700;color:#65a30d;text-transform:uppercase;">${esc(settings.storeName)}</div>
        <div style="font-size:13px;margin-top:4px;">Casablanca, Maroc</div>
        <div style="font-size:13px;">WhatsApp: +${esc(settings.whatsappNumber)}</div>
        <div style="font-size:13px;">contact@pumpgains.ma</div>
      </div>
      <div style="text-align:${alignEnd};">
        <div style="font-size:11px;font-weight:700;color:#65a30d;text-transform:uppercase;">${esc(t("pdf_customer"))}</div>
        <div style="font-size:14px;font-weight:700;margin-top:4px;">${esc(order.customerName)}</div>
        <div style="font-size:13px;">${esc(order.phone)} · ${esc(order.city)}</div>
        <div style="font-size:12px;color:#444;">${esc(order.address)}</div>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
      <thead>
        <tr style="background:#0a0d08;color:#a3e635;">
          <th style="padding:10px 8px;text-align:${alignStart};font-size:12px;">${esc(t("pdf_ref"))}</th>
          <th style="padding:10px 8px;text-align:${alignStart};font-size:12px;">${esc(t("pdf_product"))}</th>
          <th style="padding:10px 8px;text-align:${alignStart};font-size:12px;">${esc(t("pdf_option"))}</th>
          <th style="padding:10px 8px;text-align:center;font-size:12px;">${esc(t("qty"))}</th>
          <th style="padding:10px 8px;text-align:${alignEnd};font-size:12px;">${esc(t("pdf_unit"))}</th>
          <th style="padding:10px 8px;text-align:${alignEnd};font-size:12px;">${esc(t("pdf_line"))}</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="margin-left:${isRtl ? "0" : "auto"};margin-right:${isRtl ? "auto" : "0"};width:300px;background:#f4f6f0;padding:14px 18px;border-radius:10px;">
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;"><span>${esc(t("subtotal"))}</span><strong>${esc(formatDH(order.subtotal))}</strong></div>
      ${order.couponDiscount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:13px;color:#65a30d;margin-bottom:6px;"><span>${esc(t("discount_coupon"))}${order.couponCode ? " (" + esc(order.couponCode) + ")" : ""}</span><strong>-${esc(formatDH(order.couponDiscount))}</strong></div>` : ""}
      ${order.rankDiscount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:13px;color:#65a30d;margin-bottom:6px;"><span>${esc(t("discount_rank"))}</span><strong>-${esc(formatDH(order.rankDiscount))}</strong></div>` : ""}
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px;"><span>${esc(t("delivery_fee"))}</span><strong>${order.deliveryFee === 0 ? esc(t("free")) : esc(formatDH(order.deliveryFee))}</strong></div>
      <div style="display:flex;justify-content:space-between;border-top:2px solid #0a0d08;padding-top:8px;font-size:18px;font-weight:800;"><span>${esc(t("grand_total"))}</span><span style="color:#0a0d08;">${esc(formatDH(order.total))}</span></div>
    </div>
    <div style="margin-top:34px;border-top:1px solid #d1d5db;padding-top:14px;text-align:center;">
      <div dir="rtl" lang="ar" style="direction:rtl;unicode-bidi:isolate;font-size:16px;font-weight:800;color:#0a0d08;">${SLOGAN_AR}</div>
      <div style="font-size:12px;color:#555;margin-top:4px;">${esc(t("pdf_thanks"))} · WhatsApp: +${esc(settings.whatsappNumber)}</div>
    </div>
  </div>`;

  if (typeof window.html2pdf === "undefined") {
    showToast("Module PDF indisponible.", "error");
    stage.innerHTML = "";
    return;
  }
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await window.html2pdf().set({
      margin: 6,
      filename: `${order.code}.pdf`,
      image: { type: "jpeg", quality: 0.96 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        onclone: clonedDoc => {
          clonedDoc.querySelectorAll("style, link[rel=stylesheet]").forEach(s => s.remove());
          const f = clonedDoc.createElement("style");
          f.textContent =
            `@font-face{font-family:"Tajawal";src:url("${fontReg}") format("truetype");font-weight:400;font-style:normal;}` +
            `@font-face{font-family:"Tajawal";src:url("${fontMed}") format("truetype");font-weight:500;font-style:normal;}` +
            `@font-face{font-family:"Tajawal";src:url("${fontBold}") format("truetype");font-weight:700;font-style:normal;}` +
            `@font-face{font-family:"Tajawal";src:url("${fontExtra}") format("truetype");font-weight:800;font-style:normal;}`;
          clonedDoc.head.appendChild(f);
        }
      },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
    }).from(stage.firstElementChild).save();
    showToast("Facture PDF telechargee.", "success");
  } catch (err) {
    console.error(err);
    showToast("Erreur PDF: " + err.message, "error");
  } finally {
    stage.innerHTML = "";
  }
}
