import { CURRENCY } from "./config.js";

// Ici on echappe le HTML pour bloquer toute injection XSS
export function esc(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Ici on limite une valeur numerique entre min et max
export function clampNumber(value, min, max, fallback = min) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  if (num < min) return min;
  if (num > max) return max;
  return num;
}

// Ici on formate un montant en dirhams marocains
export function formatDH(amount) {
  const num = Math.round(Number(amount) || 0);
  return num.toLocaleString("fr-FR") + " " + CURRENCY;
}

// Ici on formate une date ISO en date lisible
export function formatDate(iso, lang = "fr") {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const locale = lang === "ar" ? "ar-MA" : lang === "en" ? "en-GB" : "fr-FR";
  return d.toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" });
}

// Ici on retarde l'execution d'une fonction (recherche instantanee)
export function debounce(fn, wait = 300) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

// Ici on genere un identifiant unique simple
export function uid(prefix = "id") {
  return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
}

// Ici on affiche une notification toast ephemere
export function showToast(message, type = "success") {
  const root = document.getElementById("toast-root");
  if (!root) return;
  const el = document.createElement("div");
  let tone = "border-[var(--accent)] bg-[var(--surface)] text-[var(--text)]";
  let icon = "✓";
  if (type === "error") {
    tone = "border-red-500 bg-[var(--surface)] text-red-400";
    icon = "✕";
  } else if (type === "warn") {
    tone = "border-amber-500 bg-[var(--surface)] text-amber-400";
    icon = "!";
  } else if (type === "info") {
    tone = "border-sky-400 bg-[var(--surface)] text-[var(--text)]";
    icon = "i";
  }
  el.className = "pg-toast pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold shadow-2xl " + tone;
  el.setAttribute("role", "status");
  const badge = document.createElement("span");
  badge.className = "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--surface-3)] text-xs font-extrabold";
  badge.textContent = icon;
  const txt = document.createElement("span");
  txt.textContent = message;
  el.appendChild(badge);
  el.appendChild(txt);
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    el.style.transition = "all 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

// Ici on affiche une modale de confirmation SweetAlert2
export async function confirmDialog(title, text, confirmLabel = "Confirmer", cancelLabel = "Annuler") {
  if (typeof window.Swal === "undefined") {
    return window.confirm(title + "\n" + text);
  }
  const styles = getComputedStyle(document.documentElement);
  const res = await window.Swal.fire({
    title,
    text,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: confirmLabel,
    cancelButtonText: cancelLabel,
    background: styles.getPropertyValue("--surface").trim() || "#12170f",
    color: styles.getPropertyValue("--text").trim() || "#f5f8f2",
    confirmButtonColor: styles.getPropertyValue("--accent").trim() || "#a3e635",
    cancelButtonColor: "#374151",
    reverseButtons: true
  });
  return Boolean(res.isConfirmed);
}

// Ici on exporte un tableau d'objets en fichier CSV telechargeable
export function exportCSV(filename, columns, rows) {
  const header = columns.map(c => csvCell(c.label)).join(",");
  const lines = rows.map(row => {
    return columns.map(c => {
      const val = typeof c.value === "function" ? c.value(row) : row[c.key];
      return csvCell(val);
    }).join(",");
  });
  const bom = "\uFEFF";
  const blob = new Blob([bom + [header, ...lines].join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function csvCell(val) {
  const clean = val === null || val === undefined ? "" : String(val);
  return '"' + clean.replaceAll('"', '""') + '"';
}

// Ici on genere un SVG de secours en data URI si une image est introuvable
export function makeFallbackSvg(name = "PumpGains", category = "") {
  const safeName = String(name).slice(0, 26).replaceAll("&", "et").replaceAll("<", "").replaceAll(">", "");
  const safeCat = String(category).slice(0, 20).replaceAll("&", "").replaceAll("<", "").replaceAll(">", "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
    <rect width="600" height="450" fill="#12170f"/>
    <rect x="18" y="18" width="564" height="414" rx="22" fill="none" stroke="#a3e635" stroke-opacity="0.35" stroke-width="2"/>
    <circle cx="300" cy="180" r="56" fill="#a3e635" fill-opacity="0.14"/>
    <path d="M262 180h76M252 162v36M262 154v52M338 154v52M348 162v36" stroke="#a3e635" stroke-width="10" stroke-linecap="round"/>
    <text x="300" y="290" fill="#f5f8f2" font-family="Arial,sans-serif" font-size="24" font-weight="bold" text-anchor="middle">${safeName}</text>
    <text x="300" y="328" fill="#a3e635" font-family="Arial,sans-serif" font-size="14" font-weight="bold" text-anchor="middle">${safeCat || "PUMPGAINS"}</text>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

// Ici on redimensionne une image uploadee via canvas pour rester sous ~300 Ko
export function resizeImageFile(file, maxSize = 700, quality = 0.78) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Format d'image invalide"));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Erreur de lecture"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image illisible"));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w >= h) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          } else {
            w = Math.round((w * maxSize) / h);
            h = maxSize;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        let dataUrl = canvas.toDataURL("image/jpeg", quality);
        if (dataUrl.length > 410000) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.55);
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Ici on anime un compteur numerique jusqu'a sa valeur cible
export function animateCounter(el, target, suffix = "", duration = 900) {
  if (!el) return;
  const end = Number(target) || 0;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) {
    el.textContent = Math.round(end).toLocaleString("fr-FR") + suffix;
    return;
  }
  const startTime = performance.now();
  function tick(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(end * eased).toLocaleString("fr-FR") + suffix;
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// Ici on anime une miniature qui vole jusqu'au bouton panier
export function flyToCart(imgEl) {
  const target = document.getElementById("header-cart-btn");
  if (!imgEl || !target) return;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) return;
  const r1 = imgEl.getBoundingClientRect();
  const r2 = target.getBoundingClientRect();
  const clone = document.createElement("img");
  clone.src = imgEl.currentSrc || imgEl.src;
  clone.className = "pg-fly-img";
  clone.style.width = Math.min(r1.width, 90) + "px";
  clone.style.height = Math.min(r1.height, 90) + "px";
  clone.style.left = (r1.left + r1.width / 2 - 40) + "px";
  clone.style.top = (r1.top + r1.height / 2 - 40) + "px";
  document.body.appendChild(clone);
  requestAnimationFrame(() => {
    const dx = r2.left + r2.width / 2 - (r1.left + r1.width / 2);
    const dy = r2.top + r2.height / 2 - (r1.top + r1.height / 2);
    clone.style.transform = `translate(${dx}px, ${dy}px) scale(0.22)`;
    clone.style.opacity = "0.15";
  });
  setTimeout(() => clone.remove(), 700);
}

// Ici on calcule le Pump Score (0-100) pour un complement alimentaire
export function calcPumpScore(product) {
  if (!product || !product.servings || !product.price) return null;
  const ratingScore = ((Number(product.rating) || 4) / 5) * 35;
  const servingsPer100DH = (Number(product.servings) / Number(product.price)) * 100;
  const servingScore = Math.min(servingsPer100DH / 18, 1) * 25;
  let proteinScore = 18;
  if (product.proteinPerServing && product.proteinPerServing > 0) {
    const gramsPer10DH = ((product.proteinPerServing * product.servings) / product.price) * 10;
    proteinScore = Math.min(gramsPer10DH / 38, 1) * 40;
  } else {
    proteinScore = Math.min(servingsPer100DH / 14, 1) * 40;
  }
  return Math.round(Math.min(100, Math.max(10, ratingScore + servingScore + proteinScore)));
}

// Ici on calcule le cout par dose et par 25 g de proteines
export function calcSupplementMetrics(product) {
  if (!product || !product.servings) return null;
  const costPerServing = product.price / product.servings;
  let costPer25g = null;
  if (product.proteinPerServing && product.proteinPerServing > 0) {
    const totalProtein = product.proteinPerServing * product.servings;
    costPer25g = (product.price / totalProtein) * 25;
  }
  return { costPerServing, costPer25g };
}

// Ici on observe les sections .pg-reveal pour les animer a l'entree dans l'ecran
export function observeReveals() {
  const els = document.querySelectorAll(".pg-reveal:not(.is-visible)");
  if (!els.length) return;
  if (!("IntersectionObserver" in window)) {
    els.forEach(el => el.classList.add("is-visible"));
    return;
  }
  const io = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });
  els.forEach(el => io.observe(el));
}

// Ici on protege toutes les images avec une image de secours si la source echoue
export function bindImageFallbacks(root = document) {
  root.querySelectorAll("img[data-fallback-name]").forEach(img => {
    if (img.dataset.fbBound) return;
    img.dataset.fbBound = "1";
    img.addEventListener("error", () => {
      if (img.dataset.fbUsed) return;
      img.dataset.fbUsed = "1";
      img.src = makeFallbackSvg(img.dataset.fallbackName, img.dataset.fallbackCat || "");
    });
  });
}

// Ici on genere un tableau d'etoiles simple en texte HTML
export function starsText(rating) {
  const full = Math.round(clampNumber(rating, 0, 5, 4));
  let s = "";
  for (let i = 1; i <= 5; i++) {
    s += i <= full ? "★" : "☆";
  }
  return s;
}

// Ici on retourne le code jour deterministe (ex: 20261220) pour les deals du jour
export function todayKey() {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

// Ici on applique un delai court pour les skeletons de la boutique
export function isValidImageUrl(url) {
  if (!url) return false;
  const s = String(url).trim();
  return s.startsWith("assets/") || s.startsWith("data:image/") || s.startsWith("https://") || s.startsWith("http://");
}
