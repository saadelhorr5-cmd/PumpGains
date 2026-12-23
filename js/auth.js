import { MOROCCAN_CITIES, SHOW_DEMO_ACCOUNTS, STORAGE_KEYS, UI } from "./config.js";
import { t } from "./i18n.js";
import { usersRepo, getSettings } from "./storage.js";
import { esc, showToast } from "./utils.js";

const PHONE_REGEX = /^(?:\+212|0)[5-7]\d{8}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_ATTEMPTS = 5;
const LOCK_MS = 5 * 60 * 1000;
const SHORT_SESSION_MS = 2 * 60 * 60 * 1000;
const LONG_SESSION_MS = 7 * 24 * 60 * 60 * 1000;

// Ici on convertit des octets en chaine hexadecimale
function bytesToHex(bytes) {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}

// Ici on convertit une chaine hexadecimale en tableau d'octets
function hexToBytes(hex) {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

// Ici on genere un sel aleatoire de 16 octets pour chaque utilisateur
export function generateSaltHex() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

// Ici on genere un jeton de session aleatoire
function generateTokenHex() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

// Ici on derive un mot de passe avec PBKDF2 SHA-256 (100000 iterations)
export async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(String(password)),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: hexToBytes(saltHex),
      iterations: 100000,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

// Ici on evalue la force d'un mot de passe (0 a 4)
export function getPasswordStrength(pw) {
  const s = String(pw || "");
  let score = 0;
  if (s.length >= 8) score++;
  if (/[A-Z]/.test(s) && /[a-z]/.test(s)) score++;
  if (/\d/.test(s)) score++;
  if (/[^A-Za-z0-9]/.test(s)) score++;
  return score;
}

// Ici on lit l'etat des tentatives echouees par email
function readAttempts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.attempts) || "{}");
  } catch {
    return {};
  }
}

function saveAttempts(obj) {
  localStorage.setItem(STORAGE_KEYS.attempts, JSON.stringify(obj));
}

// Ici on verifie si un email est verrouille suite a 5 echecs
export function getLockRemainingMs(email) {
  const key = String(email || "").trim().toLowerCase();
  const info = readAttempts()[key];
  if (!info || !info.lockedUntil) return 0;
  const rem = info.lockedUntil - Date.now();
  return rem > 0 ? rem : 0;
}

function recordFailure(email) {
  const key = String(email || "").trim().toLowerCase();
  const all = readAttempts();
  const current = all[key] || { count: 0, lockedUntil: 0 };
  if (current.lockedUntil && current.lockedUntil <= Date.now()) {
    current.count = 0;
    current.lockedUntil = 0;
  }
  current.count += 1;
  if (current.count >= MAX_ATTEMPTS) {
    current.lockedUntil = Date.now() + LOCK_MS;
  }
  all[key] = current;
  saveAttempts(all);
  return current;
}

function clearFailures(email) {
  const key = String(email || "").trim().toLowerCase();
  const all = readAttempts();
  if (all[key]) {
    delete all[key];
    saveAttempts(all);
  }
}

// Ici on cree une session locale avec jeton aleatoire et date d'expiration
function createSession(userId, remember = false) {
  const session = {
    token: generateTokenHex(),
    userId,
    expiresAt: Date.now() + (remember ? LONG_SESSION_MS : SHORT_SESSION_MS)
  };
  localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
  return session;
}

// Ici on verifie la session active, son expiration et que l'utilisateur existe encore
export function getCurrentUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !session.token || !session.userId || !session.expiresAt) {
      logout(false);
      return null;
    }
    if (Date.now() > Number(session.expiresAt)) {
      logout(false);
      return null;
    }
    const user = usersRepo.getById(session.userId);
    if (!user || user.blocked) {
      logout(false);
      return null;
    }
    return user;
  } catch {
    logout(false);
    return null;
  }
}

// Ici on verifie cote logique metier que l'utilisateur connecte est admin
export function requireAdmin() {
  const user = getCurrentUser();
  if (!user || user.role !== "admin") {
    throw new Error("Acces reserve a l'administrateur.");
  }
  return user;
}

// Ici on deconnecte l'utilisateur courant
export function logout(notify = true) {
  localStorage.removeItem(STORAGE_KEYS.session);
  if (notify) showToast("Deconnecte.", "info");
}

// Ici on fusionne le panier invite avec le panier du compte au login
function mergeGuestCart(userId) {
  try {
    const guest = JSON.parse(localStorage.getItem(STORAGE_KEYS.cartGuest) || "[]");
    if (!guest.length) return;
    const userKey = STORAGE_KEYS.cartPrefix + userId;
    const existing = JSON.parse(localStorage.getItem(userKey) || "[]");
    guest.forEach(item => {
      const idx = existing.findIndex(x => x.productId === item.productId && x.option === item.option);
      if (idx >= 0) existing[idx].qty += item.qty;
      else existing.push(item);
    });
    localStorage.setItem(userKey, JSON.stringify(existing));
    localStorage.removeItem(STORAGE_KEYS.cartGuest);
  } catch {
    // ignore storage errors
  }
}

// Ici on connecte un utilisateur avec protection brute-force (5 echecs = 5 min)
export async function login(email, password, remember = false) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const rem = getLockRemainingMs(cleanEmail);
  if (rem > 0) {
    const mins = Math.ceil(rem / 60000);
    return { ok: false, error: t("auth_locked") + ` (${mins} min)` };
  }
  const user = usersRepo.getAll().find(u => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    const state = recordFailure(cleanEmail);
    const msg = state.lockedUntil > Date.now() ? t("auth_locked") : t("auth_invalid_creds");
    return { ok: false, error: msg };
  }
  const hash = await hashPassword(password, user.salt);
  if (hash !== user.passwordHash) {
    const state = recordFailure(cleanEmail);
    const left = Math.max(0, MAX_ATTEMPTS - state.count);
    const msg = state.lockedUntil > Date.now()
      ? t("auth_locked")
      : `${t("auth_invalid_creds")} (${left} essais restants)`;
    return { ok: false, error: msg };
  }
  if (user.blocked) {
    return { ok: false, error: t("auth_blocked") };
  }
  clearFailures(cleanEmail);
  createSession(user.id, remember);
  mergeGuestCart(user.id);
  return { ok: true, user };
}

// Ici on valide les champs d'inscription et on cree le compte client
export async function registerUser(form) {
  if (form.website && String(form.website).trim() !== "") {
    return { ok: false, error: "Requete refusee." };
  }
  const name = String(form.name || "").trim();
  const email = String(form.email || "").trim().toLowerCase();
  const phone = String(form.phone || "").trim();
  const city = String(form.city || "").trim();
  const password = String(form.password || "");
  const confirm = String(form.confirm || "");

  if (name.length < 3) return { ok: false, error: t("err_name") };
  if (!EMAIL_REGEX.test(email)) return { ok: false, error: t("err_email") };
  if (!PHONE_REGEX.test(phone)) return { ok: false, error: t("err_phone") };
  if (!MOROCCAN_CITIES.includes(city)) return { ok: false, error: t("err_city") };
  if (password.length < 8 || getPasswordStrength(password) < 2) {
    return { ok: false, error: t("err_pw_weak") };
  }
  if (password !== confirm) return { ok: false, error: t("err_pw_match") };
  if (!form.terms) return { ok: false, error: t("err_terms") };
  if (usersRepo.getAll().some(u => u.email.toLowerCase() === email)) {
    return { ok: false, error: t("err_email_used") };
  }

  const salt = generateSaltHex();
  const passwordHash = await hashPassword(password, salt);
  const newUser = usersRepo.create({
    name,
    email,
    phone,
    city,
    address: "",
    role: "client",
    blocked: false,
    salt,
    passwordHash,
    createdAt: new Date().toISOString()
  });
  createSession(newUser.id, false);
  mergeGuestCart(newUser.id);
  return { ok: true, user: newUser };
}

// Ici on valide le format d'un telephone marocain
export function isValidMoroccanPhone(phone) {
  return PHONE_REGEX.test(String(phone || "").trim());
}

// Ici on affiche la vue Connexion
export function renderLoginPage() {
  const settings = getSettings();
  const demoBox = SHOW_DEMO_ACCOUNTS
    ? `<div class="mt-6 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-4 text-xs">
        <p class="mb-2 font-extrabold uppercase tracking-wider text-[var(--accent)]">${esc(t("auth_demo_title"))}</p>
        <div class="space-y-1.5 text-[var(--text)]">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span><strong>Admin:</strong> admin@pumpgains.ma / Admin@123</span>
            <button type="button" data-action="fill-demo" data-email="admin@pumpgains.ma" data-pass="Admin@123" class="rounded bg-[var(--accent)] px-2 py-0.5 font-bold text-[#0A0D08] cursor-pointer">Remplir</button>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span><strong>Client:</strong> client@pumpgains.ma / Client@123</span>
            <button type="button" data-action="fill-demo" data-email="client@pumpgains.ma" data-pass="Client@123" class="rounded bg-[var(--surface-3)] px-2 py-0.5 font-bold text-[var(--text)] cursor-pointer">Remplir</button>
          </div>
        </div>
      </div>`
    : "";

  return `<section class="mx-auto max-w-md px-4 py-12">
    <div class="${UI.card} p-6 sm:p-8 shadow-2xl">
      <div class="mb-6 text-center">
        <div class="mx-auto mb-4 inline-block rounded-2xl bg-[#0A0D08] p-3 ring-1 ring-white/10">
          <img src="assets/brand/pumpgains-logo-vertical.png" alt="${esc(settings.storeName)}" class="h-20 w-20 object-contain" data-fallback-name="PUMPGAINS">
        </div>
        <h1 class="font-display text-2xl uppercase">${esc(t("auth_login_title"))}</h1>
      </div>
      <form id="login-form" class="space-y-4" novalidate>
        <div>
          <label for="login-email" class="${UI.label}">${esc(t("field_email"))}</label>
          <input id="login-email" name="email" type="email" autocomplete="email" required class="${UI.input}" placeholder="athlete@pumpgains.ma">
        </div>
        <div>
          <label for="login-password" class="${UI.label}">${esc(t("field_password"))}</label>
          <input id="login-password" name="password" type="password" autocomplete="current-password" required class="${UI.input}" placeholder="••••••••">
        </div>
        <label class="flex items-center gap-2 text-sm text-[var(--text-soft)] cursor-pointer">
          <input type="checkbox" name="remember" class="h-4 w-4 accent-[var(--accent)]">
          <span>${esc(t("auth_remember"))}</span>
        </label>
        <p id="login-error" class="hidden rounded-lg bg-red-500/15 px-3 py-2 text-sm font-semibold text-red-400" role="alert"></p>
        <button type="submit" class="${UI.btnPrimary} w-full">${esc(t("nav_login"))}</button>
      </form>
      ${demoBox}
      <p class="mt-6 text-center text-sm text-[var(--text-soft)]">
        ${esc(t("auth_no_account"))}
        <a href="#/register" class="font-bold text-[var(--accent)] hover:underline">${esc(t("nav_register"))}</a>
      </p>
    </div>
  </section>`;
}

// Ici on affiche la vue Inscription avec jauge de mot de passe et honeypot
export function renderRegisterPage() {
  const citiesOpts = MOROCCAN_CITIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  return `<section class="mx-auto max-w-lg px-4 py-12">
    <div class="${UI.card} p-6 sm:p-8 shadow-2xl">
      <div class="mb-6 text-center">
        <div class="mx-auto mb-3 inline-block rounded-2xl bg-[#0A0D08] p-2.5 ring-1 ring-white/10">
          <img src="assets/brand/pumpgains-logo-vertical.png" alt="PumpGains" class="h-16 w-16 object-contain" data-fallback-name="PUMPGAINS">
        </div>
        <h1 class="font-display text-2xl uppercase">${esc(t("auth_register_title"))}</h1>
      </div>
      <form id="register-form" class="space-y-4" novalidate>
        <div class="hidden" aria-hidden="true">
          <label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
        </div>
        <div>
          <label for="reg-name" class="${UI.label}">${esc(t("field_name"))}</label>
          <input id="reg-name" name="name" type="text" required class="${UI.input}" placeholder="Youssef Benali">
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label for="reg-email" class="${UI.label}">${esc(t("field_email"))}</label>
            <input id="reg-email" name="email" type="email" required class="${UI.input}" placeholder="youssef@email.ma">
          </div>
          <div>
            <label for="reg-phone" class="${UI.label}">${esc(t("field_phone"))}</label>
            <input id="reg-phone" name="phone" type="tel" required class="${UI.input}" placeholder="0612345678">
          </div>
        </div>
        <div>
          <label for="reg-city" class="${UI.label}">${esc(t("field_city"))}</label>
          <select id="reg-city" name="city" required class="${UI.input}">${citiesOpts}</select>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label for="reg-password" class="${UI.label}">${esc(t("field_password"))}</label>
            <input id="reg-password" name="password" type="password" required class="${UI.input}" placeholder="Min 8 caracteres">
            <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
              <div id="pw-strength-bar" class="h-full w-0 rounded-full transition-all duration-300"></div>
            </div>
            <p id="pw-strength-label" class="mt-1 text-xs text-[var(--muted)]"></p>
          </div>
          <div>
            <label for="reg-confirm" class="${UI.label}">${esc(t("field_password_confirm"))}</label>
            <input id="reg-confirm" name="confirm" type="password" required class="${UI.input}" placeholder="••••••••">
          </div>
        </div>
        <label class="flex items-start gap-2 text-sm text-[var(--text-soft)] cursor-pointer">
          <input type="checkbox" name="terms" required class="mt-1 h-4 w-4 accent-[var(--accent)]">
          <span>${esc(t("field_terms"))}</span>
        </label>
        <p id="register-error" class="hidden rounded-lg bg-red-500/15 px-3 py-2 text-sm font-semibold text-red-400" role="alert"></p>
        <button type="submit" class="${UI.btnPrimary} w-full">${esc(t("nav_register"))}</button>
      </form>
      <p class="mt-6 text-center text-sm text-[var(--text-soft)]">
        ${esc(t("auth_have_account"))}
        <a href="#/login" class="font-bold text-[var(--accent)] hover:underline">${esc(t("nav_login"))}</a>
      </p>
    </div>
  </section>`;
}

// Ici on branche la validation temps reel sur les formulaires d'authentification
export function bindAuthForms(onSuccess) {
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async e => {
      e.preventDefault();
      const errBox = document.getElementById("login-error");
      const fd = new FormData(loginForm);
      const res = await login(fd.get("email"), fd.get("password"), fd.get("remember") === "on");
      if (!res.ok) {
        errBox.textContent = res.error;
        errBox.classList.remove("hidden");
        return;
      }
      errBox.classList.add("hidden");
      showToast("Bienvenue " + res.user.name + " !");
      onSuccess(res.user);
    });
  }

  const regForm = document.getElementById("register-form");
  if (regForm) {
    const pwInput = document.getElementById("reg-password");
    const confirmInput = document.getElementById("reg-confirm");
    const emailInput = document.getElementById("reg-email");
    const phoneInput = document.getElementById("reg-phone");
    const nameInput = document.getElementById("reg-name");
    const bar = document.getElementById("pw-strength-bar");
    const lbl = document.getElementById("pw-strength-label");
    const errBox = document.getElementById("register-error");

    const showLiveErr = msg => {
      if (!msg) { errBox.classList.add("hidden"); errBox.textContent = ""; }
      else { errBox.textContent = msg; errBox.classList.remove("hidden"); }
    };

    nameInput.addEventListener("input", () => {
      showLiveErr(nameInput.value.trim().length > 0 && nameInput.value.trim().length < 3 ? t("err_name") : "");
    });
    emailInput.addEventListener("input", () => {
      const v = emailInput.value.trim();
      showLiveErr(v && !EMAIL_REGEX.test(v) ? t("err_email") : "");
    });
    phoneInput.addEventListener("input", () => {
      const v = phoneInput.value.trim();
      showLiveErr(v && !PHONE_REGEX.test(v) ? t("err_phone") : "");
    });
    confirmInput.addEventListener("input", () => {
      showLiveErr(confirmInput.value && confirmInput.value !== pwInput.value ? t("err_pw_match") : "");
    });
    pwInput.addEventListener("input", () => {
      const score = getPasswordStrength(pwInput.value);
      const widths = ["0%", "25%", "50%", "75%", "100%"];
      const colors = ["transparent", "#ef4444", "#f59e0b", "#84cc16", "#22c55e"];
      const labels = ["", "Faible", "Moyen", "Bon", "Fort"];
      bar.style.width = widths[score];
      bar.style.backgroundColor = colors[score];
      lbl.textContent = labels[score];
      if (confirmInput.value && confirmInput.value !== pwInput.value) showLiveErr(t("err_pw_match"));
      else showLiveErr("");
    });
    regForm.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(regForm);
      const res = await registerUser({
        website: fd.get("website"),
        name: fd.get("name"),
        email: fd.get("email"),
        phone: fd.get("phone"),
        city: fd.get("city"),
        password: fd.get("password"),
        confirm: fd.get("confirm"),
        terms: fd.get("terms") === "on"
      });
      if (!res.ok) {
        showLiveErr(res.error);
        return;
      }
      showLiveErr("");
      showToast(t("auth_register_ok"));
      onSuccess(res.user);
    });
  }
}
