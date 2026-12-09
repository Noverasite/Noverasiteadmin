// ============================================================================
// NOVERASITE - PUBLIC WEBSITE APPLICATION LOGIC
// ============================================================================

import { supabase, isSupabaseConfigured } from "./supabase-client.js";

const FALLBACK_SETTINGS = {
  company_name: "NOVERASITE",
  tagline: "Kelola Administrasi, Stok & Operasional Usaha Lebih Rapi dan Profesional",
  about_summary:
    "NOVERASITE hadir membantu UMKM, toko, warung, dan bisnis kecil menata administrasi harian, pencatatan transaksi, stok barang, laporan keuangan, serta kehadiran digital dalam satu sistem yang mudah digunakan.",
  vision:
    "Menjadi mitra transformasi digital dan administrasi terpercaya bagi pelaku usaha kecil dan menengah.",
  mission:
    "Menyediakan layanan administrasi, manajemen stok, laporan keuangan, dan website yang sederhana, akurat, serta terjangkau.",
  goals:
    "Menghemat waktu operasional, mengurangi kesalahan pencatatan manual, serta memudahkan pemantauan bisnis dari HP maupun komputer.",
  values_text:
    "Profesionalisme, keakuratan data, tampilan bersih dan mudah dipahami, keamanan informasi, serta dukungan yang responsif.",
  whatsapp_number: "6281234567890",
  email: "halo@noverasite.id",
  address: "Indonesia",
  social_instagram: "https://instagram.com",
  social_linkedin: "https://linkedin.com",
  social_tiktok: "https://tiktok.com",
  logo_url: "assets/img/logo-placeholder.svg",
  stat_clients: "120+",
  stat_projects: "250+",
  stat_satisfaction: "99%",
  stat_experience: "5+ Thn",
  show_catalog: true,
  show_portfolio: true,
  show_testimonials: true
};

const FALLBACK_PRODUCTS = [
  {
    id: "demo-1",
    name: "Paket Pembukuan & Kasir UMKM",
    category: "Layanan Administrasi",
    description: "Setup pencatatan penjualan, pengeluaran, dan rekap bulanan untuk toko atau warung.",
    price: 350000,
    track_stock: false,
    stock_quantity: 0,
    min_stock_alert: 0,
    image_url: "",
    is_active: true
  },
  {
    id: "demo-2",
    name: "Website Profil & Katalog UMKM",
    category: "Pembuatan Website",
    description: "Website responsif dengan katalog produk, tombol WhatsApp langsung, dan identitas brand.",
    price: 1250000,
    track_stock: false,
    stock_quantity: 0,
    min_stock_alert: 0,
    image_url: "",
    is_active: true
  },
  {
    id: "demo-3",
    name: "Sistem Inventori & Stok Harian",
    category: "Sistem Digital",
    description: "Pencatatan keluar masuk stok lengkap dengan peringatan stok menipis.",
    price: 500000,
    track_stock: true,
    stock_quantity: 25,
    min_stock_alert: 5,
    image_url: "",
    is_active: true
  }
];

const FALLBACK_PORTFOLIOS = [
  {
    id: "p-1",
    title: "Digitalisasi Pembukuan & Stok Toko Ritel",
    client_label: "Toko Sinar Berkah",
    category: "Administrasi & Stok",
    summary: "Merapikan pencatatan transaksi harian dan stok barang agar pemilik usaha mudah memantau omzet."
  },
  {
    id: "p-2",
    title: "Website Katalog & Order WhatsApp",
    client_label: "Dapur Rumahan Mbak Rina",
    category: "Website UMKM",
    summary: "Menyediakan katalog produk visual dengan pemesanan langsung ke WhatsApp."
  }
];

const FALLBACK_TESTIMONIALS = [
  {
    id: "t-1",
    customer_name: "Budi Santoso",
    business_label: "Pemilik Toko Sembako",
    rating: 5,
    comment: "Pencatatan stok dan penjualan jadi jauh lebih rapi dan mudah dipantau dari HP."
  },
  {
    id: "t-2",
    customer_name: "Rina Wijaya",
    business_label: "Owner Kuliner Rumahan",
    rating: 5,
    comment: "Tampilannya bersih, profesional, dan membantu menata order pelanggan dengan tertib."
  }
];

let currentSettings = { ...FALLBACK_SETTINGS };
let allProducts = [...FALLBACK_PRODUCTS];
let selectedCategory = "Semua";

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(num);
}

function cleanWaNumber(num) {
  const digits = String(num || "6281234567890").replace(/\D/g, "");
  return digits.startsWith("0") ? `62${digits.slice(1)}` : digits || "6281234567890";
}

function buildWaUrl(message) {
  const phone = cleanWaNumber(currentSettings.whatsapp_number);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

function initNavigation() {
  const toggle = document.getElementById("navToggle");
  const nav = document.getElementById("mainNav");
  if (!toggle || !nav) return;

  toggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });

  const yearEl = document.getElementById("yearNow");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
}

function applyCompanySettings(settings) {
  currentSettings = { ...FALLBACK_SETTINGS, ...settings };

  const companyName = currentSettings.company_name || "NOVERASITE";
  document.title = `${companyName} — ${currentSettings.tagline || "Solusi Administrasi & Layanan Digital UMKM"}`;

  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el && value) el.textContent = value;
  };

  setText("brandName", companyName);
  setText("footerCompanyName", companyName);
  setText("heroTitle", currentSettings.tagline);
  setText("aboutSummary", currentSettings.about_summary);
  setText("visionText", currentSettings.vision);
  setText("missionText", currentSettings.mission);
  setText("goalsText", currentSettings.goals);
  setText("valuesText", currentSettings.values_text);

  setText("statClients", currentSettings.stat_clients);
  setText("statProjects", currentSettings.stat_projects);
  setText("statSatisfaction", currentSettings.stat_satisfaction);
  setText("statExperience", currentSettings.stat_experience);

  const logoEl = document.getElementById("brandLogo");
  if (logoEl && currentSettings.logo_url) {
    logoEl.src = currentSettings.logo_url;
    logoEl.style.display = "inline-block";
  }

  const waUrl = buildWaUrl(`Halo ${companyName}, saya ingin konsultasi mengenai layanan dan produk Anda.`);
  const contactWaLink = document.getElementById("contactWaLink");
  const heroWaQuick = document.getElementById("heroWaQuick");
  if (contactWaLink) {
    contactWaLink.href = waUrl;
    contactWaLink.textContent = `+${cleanWaNumber(currentSettings.whatsapp_number)}`;
  }
  if (heroWaQuick) {
    heroWaQuick.href = waUrl;
  }

  const emailLink = document.getElementById("contactEmailLink");
  if (emailLink && currentSettings.email) {
    emailLink.href = `mailto:${currentSettings.email}`;
    emailLink.textContent = currentSettings.email;
  }

  setText("contactAddress", currentSettings.address);

  const setSocial = (id, url) => {
    const el = document.getElementById(id);
    if (el && url) el.href = url;
  };
  setSocial("socialIg", currentSettings.social_instagram);
  setSocial("socialLi", currentSettings.social_linkedin);
  setSocial("socialTt", currentSettings.social_tiktok);

  const catalogSec = document.getElementById("katalog");
  const portfolioSec = document.getElementById("portofolio");
  const testiSec = document.getElementById("testimoni");
  if (catalogSec) catalogSec.style.display = currentSettings.show_catalog === false ? "none" : "";
  if (portfolioSec) portfolioSec.style.display = currentSettings.show_portfolio === false ? "none" : "";
  if (testiSec) testiSec.style.display = currentSettings.show_testimonials === false ? "none" : "";
}

function getAvailabilityLabel(product) {
  if (product.track_stock === false) {
    return { text: "Tersedia (Jasa / Non-Stok)", available: true };
  }
  const qty = Number(product.stock_quantity) || 0;
  if (qty <= 0) {
    return { text: "Stok Habis", available: false };
  }
  const minAlert = Number(product.min_stock_alert) || 5;
  if (qty <= minAlert) {
    return { text: `Stok Menipis (${qty})`, available: true };
  }
  return { text: `Tersedia (${qty})`, available: true };
}

function renderCategoryFilter() {
  const bar = document.getElementById("categoryFilterBar");
  if (!bar) return;

  const categories = ["Semua", ...new Set(allProducts.map((p) => p.category).filter(Boolean))];
  if (!categories.includes(selectedCategory)) {
    selectedCategory = "Semua";
  }

  bar.innerHTML = categories
    .map(
      (cat) => `
      <button
        type="button"
        class="filter-btn ${cat === selectedCategory ? "active" : ""}"
        data-category="${escapeHtml(cat)}"
      >
        ${escapeHtml(cat)}
      </button>
    `
    )
    .join("");

  bar.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedCategory = btn.dataset.category || "Semua";
      renderCategoryFilter();
      renderCatalog();
    });
  });
}

function renderCatalog() {
  const grid = document.getElementById("catalogGrid");
  if (!grid) return;

  const filtered =
    selectedCategory === "Semua"
      ? allProducts
      : allProducts.filter((item) => item.category === selectedCategory);

  if (!filtered.length) {
    grid.innerHTML = `<p class="empty-state">Belum ada produk atau jasa pada kategori ini.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map((item) => {
      const status = getAvailabilityLabel(item);
      const waMessage = `Halo ${currentSettings.company_name}, saya tertarik dengan *${item.name}* (${formatRupiah(item.price)}). Mohon informasinya.`;
      const waHref = buildWaUrl(waMessage);

      return `
        <article class="catalog-card">
          <div class="catalog-thumb">
            ${
              item.image_url
                ? `<img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" loading="lazy" />`
                : `<span>${escapeHtml(item.category || "NOVERASITE")}</span>`
            }
          </div>
          <div class="catalog-body">
            <div class="catalog-meta">
              <span class="cat-pill">${escapeHtml(item.category || "Umum")}</span>
              <span class="${status.available ? "status-available" : "status-empty"}">${escapeHtml(status.text)}</span>
            </div>
            <h3>${escapeHtml(item.name)}</h3>
            <p>${escapeHtml(item.description || "Layanan & produk berkualitas dari NOVERASITE.")}</p>
            <div class="catalog-price">${formatRupiah(item.price)}</div>
          </div>
          <div class="catalog-footer">
            <a
              href="${waHref}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn ${status.available ? "btn-primary" : "btn-secondary"}"
            >
              ${status.available ? "Pesan / Konsultasi WA" : "Tanya Ketersediaan WA"}
            </a>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderPortfolios(items) {
  const grid = document.getElementById("portfolioGrid");
  if (!grid) return;

  if (!items || !items.length) {
    grid.innerHTML = `<p class="empty-state">Portofolio proyek akan segera ditampilkan.</p>`;
    return;
  }

  grid.innerHTML = items
    .map(
      (p) => `
      <article class="portfolio-card">
        <span class="portfolio-badge">${escapeHtml(p.category || "Proyek")}</span>
        <h3>${escapeHtml(p.title)}</h3>
        <p>${escapeHtml(p.summary || "")}</p>
        ${p.client_label ? `<small><strong>Klien / Usaha:</strong> ${escapeHtml(p.client_label)}</small>` : ""}
      </article>
    `
    )
    .join("");
}

function renderTestimonials(items) {
  const grid = document.getElementById("testimonialsGrid");
  if (!grid) return;

  if (!items || !items.length) {
    grid.innerHTML = `<p class="empty-state">Belum ada testimoni yang ditampilkan.</p>`;
    return;
  }

  grid.innerHTML = items
    .map((t) => {
      const stars = "★".repeat(Math.max(1, Math.min(5, Number(t.rating) || 5)));
      return `
        <article class="testimonial-card">
          <div class="rating-stars" aria-label="Rating ${t.rating} dari 5">${stars}</div>
          <p>"${escapeHtml(t.comment)}"</p>
          <div class="testimonial-author">
            ${escapeHtml(t.customer_name)}
            ${t.business_label ? `<span>${escapeHtml(t.business_label)}</span>` : ""}
          </div>
        </article>
      `;
    })
    .join("");
}

async function loadPublicDataFromSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    renderCategoryFilter();
    renderCatalog();
    renderPortfolios(FALLBACK_PORTFOLIOS);
    renderTestimonials(FALLBACK_TESTIMONIALS);
    return;
  }

  const [settingsRes, productsRes, portfoliosRes, testimonialsRes] = await Promise.allSettled([
    supabase.from("company_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("products").select("*").eq("is_active", true).order("created_at", { ascending: false }),
    supabase.from("portfolios").select("*").eq("is_published", true).order("created_at", { ascending: false }),
    supabase.from("testimonials").select("*").eq("is_approved", true).order("created_at", { ascending: false })
  ]);

  if (settingsRes.status === "fulfilled" && !settingsRes.value.error && settingsRes.value.data) {
    applyCompanySettings(settingsRes.value.data);
  }

  if (productsRes.status === "fulfilled" && !productsRes.value.error && Array.isArray(productsRes.value.data)) {
    allProducts = productsRes.value.data;
  }
  renderCategoryFilter();
  renderCatalog();

  if (portfoliosRes.status === "fulfilled" && !portfoliosRes.value.error && Array.isArray(portfoliosRes.value.data)) {
    renderPortfolios(portfoliosRes.value.data);
  } else {
    renderPortfolios(FALLBACK_PORTFOLIOS);
  }

  if (testimonialsRes.status === "fulfilled" && !testimonialsRes.value.error && Array.isArray(testimonialsRes.value.data)) {
    renderTestimonials(testimonialsRes.value.data);
  } else {
    renderTestimonials(FALLBACK_TESTIMONIALS);
  }
}

function initForms() {
  const testiForm = document.getElementById("testimonialForm");
  const testiFeedback = document.getElementById("testiFeedback");
  const testiBtn = document.getElementById("testiSubmitBtn");

  if (testiForm && testiFeedback && testiBtn) {
    testiForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      testiFeedback.textContent = "";
      testiFeedback.className = "form-feedback";

      const formData = new FormData(testiForm);
      const payload = {
        customer_name: String(formData.get("customer_name") || "").trim(),
        business_label: String(formData.get("business_label") || "").trim(),
        rating: Number(formData.get("rating") || 5),
        comment: String(formData.get("comment") || "").trim(),
        is_approved: true
      };

      if (!payload.customer_name || !payload.comment) {
        testiFeedback.textContent = "Nama dan komentar wajib diisi.";
        testiFeedback.classList.add("error");
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        testiFeedback.textContent = "Ulasan siap dikirim setelah koneksi database Supabase diaktifkan.";
        testiFeedback.classList.add("error");
        return;
      }

      testiBtn.disabled = true;
      const { error } = await supabase.from("testimonials").insert(payload);
      testiBtn.disabled = false;

      if (error) {
        testiFeedback.textContent = `Gagal mengirim testimoni: ${error.message}`;
        testiFeedback.classList.add("error");
        return;
      }

      testiForm.reset();
      testiFeedback.textContent = "Terima kasih! Testimoni Anda berhasil dikirim.";
      testiFeedback.classList.add("success");
      loadPublicDataFromSupabase();
    });
  }

  const contactForm = document.getElementById("contactForm");
  const contactFeedback = document.getElementById("contactFeedback");
  const contactBtn = document.getElementById("contactSubmitBtn");

  if (contactForm && contactFeedback && contactBtn) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      contactFeedback.textContent = "";
      contactFeedback.className = "form-feedback";

      const formData = new FormData(contactForm);
      const payload = {
        sender_name: String(formData.get("sender_name") || "").trim(),
        sender_contact: String(formData.get("sender_contact") || "").trim(),
        subject: String(formData.get("subject") || "Konsultasi Layanan").trim() || "Konsultasi Layanan",
        message: String(formData.get("message") || "").trim()
      };

      if (!payload.sender_name || !payload.sender_contact || !payload.message) {
        contactFeedback.textContent = "Nama, kontak, dan pesan wajib diisi.";
        contactFeedback.classList.add("error");
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        contactFeedback.textContent = "Pesan belum tersimpan ke database karena konfigurasi Supabase belum diisi.";
        contactFeedback.classList.add("error");
        return;
      }

      contactBtn.disabled = true;
      const { error } = await supabase.from("contact_messages").insert(payload);
      contactBtn.disabled = false;

      if (error) {
        contactFeedback.textContent = `Gagal mengirim pesan: ${error.message}`;
        contactFeedback.classList.add("error");
        return;
      }

      contactForm.reset();
      contactFeedback.textContent = "Pesan Anda sudah terkirim! Tim NOVERASITE akan segera menghubungi Anda.";
      contactFeedback.classList.add("success");
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initNavigation();
  applyCompanySettings(FALLBACK_SETTINGS);
  renderCategoryFilter();
  renderCatalog();
  renderPortfolios(FALLBACK_PORTFOLIOS);
  renderTestimonials(FALLBACK_TESTIMONIALS);
  initForms();
  loadPublicDataFromSupabase();
});
