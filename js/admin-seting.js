// ============================================================================
// NOVERASITE - USER MANAGEMENT & COMPANY SETTINGS
// ============================================================================

import { supabase, uploadMediaFile } from "./supabase-client.js";
import { getActiveProfile } from "./admin-auth.js";

let usersCache = [];

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

function setFeedback(id, msg, type = "") {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.className = `form-feedback ${type}`.trim();
}

async function loadUsersList() {
  const tbody = document.getElementById("usersTableBody");
  if (!tbody || !supabase) return;

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    tbody.innerHTML = `<tr><td colspan="6">Gagal memuat pengguna: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  usersCache = data || [];
  if (!usersCache.length) {
    tbody.innerHTML = `<tr><td colspan="6">Belum ada anggota terdaftar.</td></tr>`;
    return;
  }

  tbody.innerHTML = usersCache
    .map((u) => {
      const badge = u.is_active
        ? `<span class="badge-status badge-ok">Aktif</span>`
        : `<span class="badge-status badge-off">Nonaktif</span>`;

      return `
        <tr>
          <td><strong>${escapeHtml(u.full_name)}</strong></td>
          <td>${escapeHtml(u.email)}</td>
          <td>${escapeHtml(u.role_title || "-")}</td>
          <td>${escapeHtml(u.access_level || "staff")}</td>
          <td>${badge}</td>
          <td>
            <div class="action-row">
              <button type="button" class="btn btn-secondary btn-xs edit-user-btn" data-id="${escapeHtml(u.id)}">Edit</button>
              <button type="button" class="btn btn-outline-purple btn-xs toggle-user-btn" data-id="${escapeHtml(u.id)}" data-active="${String(!u.is_active)}">
                ${u.is_active ? "Nonaktifkan" : "Aktifkan"}
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll(".edit-user-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const u = usersCache.find((x) => x.id === btn.dataset.id);
      if (!u) return;
      document.getElementById("userUid").value = u.id;
      document.getElementById("userFullName").value = u.full_name || "";
      document.getElementById("userEmail").value = u.email || "";
      document.getElementById("userRoleTitle").value = u.role_title || "";
      document.getElementById("userAccessLevel").value = u.access_level || "staff";
      document.getElementById("userIsActive").value = String(Boolean(u.is_active));
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  tbody.querySelectorAll(".toggle-user-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const nextActive = btn.dataset.active === "true";
      const { error: updErr } = await supabase
        .from("profiles")
        .update({ is_active: nextActive, updated_at: new Date().toISOString() })
        .eq("id", btn.dataset.id);

      if (updErr) {
        alert(`Gagal mengubah status akun: ${updErr.message}`);
        return;
      }
      await loadUsersList();
    });
  });
}

function initUserForm() {
  const form = document.getElementById("userProfileForm");
  const btn = document.getElementById("saveUserBtn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback("userFeedback", "");

    const currentProfile = getActiveProfile();
    if (currentProfile && currentProfile.access_level !== "admin") {
      setFeedback("userFeedback", "Hanya akun dengan hak akses Admin yang dapat menambah atau mengubah anggota.", "error");
      return;
    }

    const id = String(document.getElementById("userUid")?.value || "").trim();
    const fullName = String(document.getElementById("userFullName")?.value || "").trim();
    const email = String(document.getElementById("userEmail")?.value || "").trim();
    const roleTitle = String(document.getElementById("userRoleTitle")?.value || "").trim();
    const accessLevel = String(document.getElementById("userAccessLevel")?.value || "staff");
    const isActive = document.getElementById("userIsActive")?.value === "true";

    if (!id || !fullName || !email) {
      setFeedback("userFeedback", "User UID, nama, dan email wajib diisi.", "error");
      return;
    }

    btn.disabled = true;
    const { error } = await supabase
      .from("profiles")
      .upsert(
        {
          id,
          full_name: fullName,
          email,
          role_title: roleTitle || "Anggota Tim",
          access_level: accessLevel,
          is_active: isActive,
          updated_at: new Date().toISOString()
        },
        { onConflict: "id" }
      );
    btn.disabled = false;

    if (error) {
      setFeedback("userFeedback", `Gagal menyimpan anggota: ${error.message}`, "error");
      return;
    }

    form.reset();
    setFeedback("userFeedback", "Profil anggota berhasil disimpan.", "success");
    await loadUsersList();
  });
}

async function loadCompanySettings() {
  if (!supabase) return;

  const { data, error } = await supabase
    .from("company_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) return;

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el && val !== undefined && val !== null) el.value = val;
  };

  setVal("setCompanyName", data.company_name);
  setVal("setTagline", data.tagline);
  setVal("setWa", data.whatsapp_number);
  setVal("setEmail", data.email);
  setVal("setAddress", data.address);
  setVal("setAbout", data.about_summary);
  setVal("setVision", data.vision);
  setVal("setMission", data.mission);
  setVal("setGoals", data.goals);
  setVal("setValues", data.values_text);
  setVal("setIg", data.social_instagram);
  setVal("setLi", data.social_linkedin);
  setVal("setTt", data.social_tiktok);
  setVal("settingLogoUrl", data.logo_url);

  const showCatalog = document.getElementById("setShowCatalog");
  const showPortfolio = document.getElementById("setShowPortfolio");
  const showTesti = document.getElementById("setShowTesti");
  if (showCatalog) showCatalog.checked = data.show_catalog !== false;
  if (showPortfolio) showPortfolio.checked = data.show_portfolio !== false;
  if (showTesti) showTesti.checked = data.show_testimonials !== false;

  const preview = document.getElementById("setLogoPreview");
  if (preview && data.logo_url) {
    preview.src = data.logo_url;
    preview.style.display = "block";
  }
}

function initSettingsForm() {
  const fileInput = document.getElementById("setLogoFile");
  const preview = document.getElementById("setLogoPreview");

  fileInput?.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (file && preview) {
      preview.src = URL.createObjectURL(file);
      preview.style.display = "block";
    }
  });

  const form = document.getElementById("settingsForm");
  const btn = document.getElementById("saveSettingsBtn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback("settingsFeedback", "");

    const companyName = String(document.getElementById("setCompanyName")?.value || "").trim() || "NOVERASITE";
    const tagline = String(document.getElementById("setTagline")?.value || "").trim();
    const wa = String(document.getElementById("setWa")?.value || "").trim();
    const email = String(document.getElementById("setEmail")?.value || "").trim();
    const address = String(document.getElementById("setAddress")?.value || "").trim();
    const aboutSummary = String(document.getElementById("setAbout")?.value || "").trim();
    const vision = String(document.getElementById("setVision")?.value || "").trim();
    const mission = String(document.getElementById("setMission")?.value || "").trim();
    const goals = String(document.getElementById("setGoals")?.value || "").trim();
    const valuesText = String(document.getElementById("setValues")?.value || "").trim();
    const ig = String(document.getElementById("setIg")?.value || "").trim();
    const li = String(document.getElementById("setLi")?.value || "").trim();
    const tt = String(document.getElementById("setTt")?.value || "").trim();
    let logoUrl = String(document.getElementById("settingLogoUrl")?.value || "").trim();

    const showCatalog = Boolean(document.getElementById("setShowCatalog")?.checked);
    const showPortfolio = Boolean(document.getElementById("setShowPortfolio")?.checked);
    const showTesti = Boolean(document.getElementById("setShowTesti")?.checked);

    btn.disabled = true;
    try {
      const selectedFile = fileInput?.files?.[0];
      if (selectedFile) {
        logoUrl = await uploadMediaFile(selectedFile, "branding");
      }

      const payload = {
        id: 1,
        company_name: companyName,
        tagline,
        whatsapp_number: wa,
        email,
        address,
        about_summary: aboutSummary,
        vision,
        mission,
        goals,
        values_text: valuesText,
        social_instagram: ig,
        social_linkedin: li,
        social_tiktok: tt,
        logo_url: logoUrl,
        show_catalog: showCatalog,
        show_portfolio: showPortfolio,
        show_testimonials: showTesti,
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase.from("company_settings").upsert(payload, { onConflict: "id" });
      if (error) {
        throw new Error(error.message);
      }

      document.getElementById("settingLogoUrl").value = logoUrl;
      if (preview && logoUrl) {
        preview.src = logoUrl;
        preview.style.display = "block";
      }
      setFeedback("settingsFeedback", "Pengaturan perusahaan berhasil disimpan dan disinkronkan ke website publik.", "success");
    } catch (err) {
      setFeedback("settingsFeedback", err.message || "Gagal menyimpan pengaturan.", "error");
    } finally {
      btn.disabled = false;
    }
  });
}

export async function initUsersAndSettings() {
  initUserForm();
  initSettingsForm();
  await loadUsersList();
  await loadCompanySettings();

  document.addEventListener("noverasite:refresh-all", () => {
    loadUsersList();
    loadCompanySettings();
  });
}
