// ============================================================================
// NOVERASITE - ADMIN AUTHENTICATION, MENU NAVIGATION & SHELL CONTROLLER
// ============================================================================

import { supabase, isSupabaseConfigured } from "./supabase-client.js";
import { initDashboardAndOperations } from "./admin-dashboard.js";
import { initFinanceAndReports } from "./admin-finance-reports.js";
import { initUsersAndSettings } from "./admin-settings.js";

const MENU_TITLES = {
  dashboard: "Dashboard Utama",
  clients: "Manajemen Klien",
  products: "Katalog Produk & Jasa",
  transactions: "Manajemen Transaksi",
  stock: "Manajemen Stok",
  finance: "Keuangan",
  reports: "Laporan",
  users: "Manajemen Pengguna",
  settings: "Pengaturan"
};

let activeProfile = null;
let modulesInitialized = false;

export function getActiveProfile() {
  return activeProfile;
}

function setLoginFeedback(msg, type = "") {
  const el = document.getElementById("loginFeedback");
  if (!el) return;
  el.textContent = msg;
  el.className = `form-feedback ${type}`.trim();
}

function initSidebarAndMenus() {
  const sidebar = document.getElementById("adminSidebar");
  const backdrop = document.getElementById("sidebarBackdrop");
  const openBtn = document.getElementById("menuToggleBtn");
  const closeBtn = document.getElementById("sidebarClose");
  const menuButtons = document.querySelectorAll("#adminMenuNav .menu-btn");
  const sections = document.querySelectorAll(".admin-content .menu-section");
  const titleEl = document.getElementById("activeMenuTitle");

  const closeSidebar = () => {
    sidebar?.classList.remove("open");
    backdrop?.classList.remove("show");
  };

  openBtn?.addEventListener("click", () => {
    sidebar?.classList.add("open");
    backdrop?.classList.add("show");
  });

  closeBtn?.addEventListener("click", closeSidebar);
  backdrop?.addEventListener("click", closeSidebar);

  menuButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetMenu = btn.dataset.menu;
      if (!targetMenu) return;

      menuButtons.forEach((b) => b.classList.toggle("active", b === btn));
      sections.forEach((sec) => {
        sec.classList.toggle("active", sec.id === `menu-${targetMenu}`);
      });

      if (titleEl && MENU_TITLES[targetMenu]) {
        titleEl.textContent = MENU_TITLES[targetMenu];
      }

      document.dispatchEvent(new CustomEvent("noverasite:menu-changed", { detail: { menu: targetMenu } }));
      closeSidebar();
    });
  });

  const logoutBtn = document.getElementById("logoutBtn");
  logoutBtn?.addEventListener("click", async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    showLoginScreen("Anda telah keluar dari dashboard.");
  });
}

function showLoginScreen(message = "") {
  activeProfile = null;
  const authScreen = document.getElementById("authScreen");
  const adminShell = document.getElementById("adminShell");
  if (authScreen) authScreen.style.display = "flex";
  if (adminShell) adminShell.style.display = "none";
  if (message) setLoginFeedback(message, "error");
}

async function verifyAndShowDashboard(user) {
  if (!supabase || !user) {
    showLoginScreen();
    return;
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    await supabase.auth.signOut();
    showLoginScreen(`Gagal memverifikasi profil internal: ${error.message}`);
    return;
  }

  if (!profile) {
    await supabase.auth.signOut();
    showLoginScreen("Akun ini belum terdaftar pada profil anggota internal NOVERASITE.");
    return;
  }

  if (profile.is_active === false) {
    await supabase.auth.signOut();
    showLoginScreen("Akun internal Anda sedang dinonaktifkan. Hubungi Administrator.");
    return;
  }

  activeProfile = profile;

  const authScreen = document.getElementById("authScreen");
  const adminShell = document.getElementById("adminShell");
  if (authScreen) authScreen.style.display = "none";
  if (adminShell) adminShell.style.display = "flex";

  const nameEl = document.getElementById("adminUserName");
  const roleEl = document.getElementById("adminUserRole");
  if (nameEl) nameEl.textContent = profile.full_name || user.email;
  if (roleEl) roleEl.textContent = `${profile.role_title || "Anggota"} (${profile.access_level})`;

  if (!modulesInitialized) {
    modulesInitialized = true;
    initSidebarAndMenus();
    await initDashboardAndOperations();
    await initFinanceAndReports();
    await initUsersAndSettings();
  } else {
    document.dispatchEvent(new CustomEvent("noverasite:refresh-all"));
  }
}

function initLoginForm() {
  const form = document.getElementById("loginForm");
  const btn = document.getElementById("loginBtn");
  if (!form || !btn) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setLoginFeedback("");

    if (!isSupabaseConfigured || !supabase) {
      setLoginFeedback("Konfigurasi Supabase belum diisi pada file js/config.js.", "error");
      return;
    }

    const email = String(document.getElementById("loginEmail")?.value || "").trim();
    const password = String(document.getElementById("loginPassword")?.value || "");

    if (!email || !password) {
      setLoginFeedback("Email dan kata sandi wajib diisi.", "error");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Memeriksa akun...";

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    btn.disabled = false;
    btn.textContent = "Masuk ke Dashboard";

    if (error) {
      setLoginFeedback(`Login gagal: ${error.message}`, "error");
      return;
    }

    if (data?.user) {
      await verifyAndShowDashboard(data.user);
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  initLoginForm();

  if (!isSupabaseConfigured || !supabase) {
    setLoginFeedback("Isi SUPABASE_URL dan SUPABASE_ANON_KEY di js/config.js untuk mengaktifkan login.", "error");
    return;
  }

  const { data } = await supabase.auth.getSession();
  if (data?.session?.user) {
    await verifyAndShowDashboard(data.session.user);
  } else {
    showLoginScreen();
  }

  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === "SIGNED_OUT" || !session?.user) {
      showLoginScreen();
    }
  });
});
