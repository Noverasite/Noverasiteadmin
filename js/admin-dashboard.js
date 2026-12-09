// ============================================================================
// NOVERASITE - DASHBOARD KPI, CHART, CLIENTS, PRODUCTS, TRANSACTIONS & STOCK
// ============================================================================

import { supabase, uploadMediaFile } from "./supabase-client.js";
import { getActiveProfile } from "./admin-auth.js";

let clientsCache = [];
let productsCache = [];
let transactionsCache = [];
let stockMovementsCache = [];
let financialCache = [];
let salesChartInstance = null;

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);
}

function formatDate(dateStr) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

function setFeedback(id, msg, type = "") {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.className = `form-feedback ${type}`.trim();
}

export function getAdminStateSnapshot() {
  return {
    clients: clientsCache,
    products: productsCache,
    transactions: transactionsCache,
    stockMovements: stockMovementsCache,
    financialRecords: financialCache
  };
}

export async function refreshOperationsData() {
  if (!supabase) return;

  const [clientsRes, productsRes, trxRes, stockRes, finRes] = await Promise.allSettled([
    supabase.from("clients").select("*").order("created_at", { ascending: false }),
    supabase.from("products").select("*").order("created_at", { ascending: false }),
    supabase.from("transactions").select("*").order("transaction_date", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("stock_movements").select("*").order("created_at", { ascending: false }).limit(50),
    supabase.from("financial_records").select("*").order("entry_date", { ascending: false }).order("created_at", { ascending: false })
  ]);

  if (clientsRes.status === "fulfilled" && !clientsRes.value.error) {
    clientsCache = clientsRes.value.data || [];
  }
  if (productsRes.status === "fulfilled" && !productsRes.value.error) {
    productsCache = productsRes.value.data || [];
  }
  if (trxRes.status === "fulfilled" && !trxRes.value.error) {
    transactionsCache = trxRes.value.data || [];
  }
  if (stockRes.status === "fulfilled" && !stockRes.value.error) {
    stockMovementsCache = stockRes.value.data || [];
  }
  if (finRes.status === "fulfilled" && !finRes.value.error) {
    financialCache = finRes.value.data || [];
  }

  renderKpiAndChart();
  renderClientsTable();
  renderProductsTable();
  populateTransactionSelects();
  renderTransactionsTable();
  renderStockSection();
}

function renderKpiAndChart() {
  const kpiClients = document.getElementById("kpiClients");
  const kpiProducts = document.getElementById("kpiProducts");
  const kpiTransactions = document.getElementById("kpiTransactions");
  const kpiRevenue = document.getElementById("kpiRevenue");

  if (kpiClients) kpiClients.textContent = String(clientsCache.length);
  if (kpiProducts) kpiProducts.textContent = String(productsCache.length);
  if (kpiTransactions) kpiTransactions.textContent = String(transactionsCache.length);

  const totalIncome = financialCache
    .filter((f) => f.entry_type === "income")
    .reduce((acc, f) => acc + (Number(f.amount) || 0), 0);
  const totalExpense = financialCache
    .filter((f) => f.entry_type === "expense")
    .reduce((acc, f) => acc + (Number(f.amount) || 0), 0);
  const netRevenue =
    financialCache.length > 0
      ? totalIncome - totalExpense
      : transactionsCache.reduce((acc, t) => acc + (Number(t.total_amount) || 0), 0);

  if (kpiRevenue) kpiRevenue.textContent = formatRupiah(netRevenue);

  // Aktivitas terbaru
  const activityBody = document.getElementById("recentActivityBody");
  if (activityBody) {
    if (!transactionsCache.length) {
      activityBody.innerHTML = `<tr><td colspan="3">Belum ada aktivitas transaksi.</td></tr>`;
    } else {
      activityBody.innerHTML = transactionsCache
        .slice(0, 6)
        .map(
          (t) => `
          <tr>
            <td>${escapeHtml(formatDate(t.transaction_date))}</td>
            <td>${escapeHtml(t.customer_name)} &mdash; ${escapeHtml(t.item_name)}</td>
            <td><strong>${escapeHtml(formatRupiah(t.total_amount))}</strong></td>
          </tr>
        `
        )
        .join("");
    }
  }

  // Grafik Penjualan per Tanggal (7 periode terakhir)
  const canvas = document.getElementById("salesChart");
  if (canvas && typeof window.Chart !== "undefined") {
    const grouped = new Map();
    [...transactionsCache]
      .sort((a, b) => String(a.transaction_date).localeCompare(String(b.transaction_date)))
      .forEach((t) => {
        const key = formatDate(t.transaction_date);
        grouped.set(key, (grouped.get(key) || 0) + (Number(t.total_amount) || 0));
      });

    const entries = [...grouped.entries()].slice(-7);
    const labels = entries.length ? entries.map((e) => e[0]) : ["Belum Ada Data"];
    const values = entries.length ? entries.map((e) => e[1]) : [0];

    if (salesChartInstance) {
      salesChartInstance.destroy();
    }

    salesChartInstance = new window.Chart(canvas.getContext("2d"), {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Penjualan (Rp)",
            data: values,
            backgroundColor: "#6d28d9",
            borderRadius: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: {
            beginAtZero: true
          }
        }
      }
    });
  }
}

/* --- 2. MANAJEMEN KLIEN --- */
function resetClientForm() {
  document.getElementById("clientForm")?.reset();
  const idEl = document.getElementById("clientId");
  const titleEl = document.getElementById("clientFormTitle");
  if (idEl) idEl.value = "";
  if (titleEl) titleEl.textContent = "Tambah Klien Baru";
}

function renderClientsTable() {
  const tbody = document.getElementById("clientsTableBody");
  if (!tbody) return;

  if (!clientsCache.length) {
    tbody.innerHTML = `<tr><td colspan="5">Belum ada data klien.</td></tr>`;
    return;
  }

  tbody.innerHTML = clientsCache
    .map((c) => {
      const trxCount = transactionsCache.filter(
        (t) => t.client_id === c.id || (c.name && t.customer_name?.toLowerCase() === c.name.toLowerCase())
      ).length;

      return `
        <tr>
          <td><strong>${escapeHtml(c.name)}</strong></td>
          <td>${escapeHtml(c.business_name || "-")}</td>
          <td>${escapeHtml(c.phone || c.email || "-")}</td>
          <td>
            <button type="button" class="btn btn-outline-purple btn-xs view-client-trx" data-id="${escapeHtml(c.id)}" data-name="${escapeHtml(c.name)}">
              Riwayat (${trxCount})
            </button>
          </td>
          <td>
            <div class="action-row">
              <button type="button" class="btn btn-secondary btn-xs edit-client-btn" data-id="${escapeHtml(c.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-xs del-client-btn" data-id="${escapeHtml(c.id)}">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll(".edit-client-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = clientsCache.find((x) => x.id === btn.dataset.id);
      if (!item) return;
      document.getElementById("clientId").value = item.id;
      document.getElementById("clientName").value = item.name || "";
      document.getElementById("clientBusiness").value = item.business_name || "";
      document.getElementById("clientPhone").value = item.phone || "";
      document.getElementById("clientEmail").value = item.email || "";
      document.getElementById("clientAddress").value = item.address || "";
      document.getElementById("clientNotes").value = item.notes || "";
      document.getElementById("clientFormTitle").textContent = "Edit Data Klien";
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  tbody.querySelectorAll(".del-client-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Hapus data klien ini?")) return;
      const { error } = await supabase.from("clients").delete().eq("id", btn.dataset.id);
      if (error) {
        alert(`Gagal menghapus klien: ${error.message}`);
        return;
      }
      await refreshOperationsData();
    });
  });

  tbody.querySelectorAll(".view-client-trx").forEach((btn) => {
    btn.addEventListener("click", () => {
      const clientId = btn.dataset.id;
      const clientName = (btn.dataset.name || "").toLowerCase();
      const panel = document.getElementById("clientHistoryPanel");
      const title = document.getElementById("clientHistoryTitle");
      const histBody = document.getElementById("clientHistoryBody");
      if (!panel || !title || !histBody) return;

      const list = transactionsCache.filter(
        (t) => t.client_id === clientId || (clientName && t.customer_name?.toLowerCase() === clientName)
      );
      title.textContent = `Riwayat Transaksi — ${btn.dataset.name}`;
      histBody.innerHTML = list.length
        ? list
            .map(
              (t) => `
              <tr>
                <td>${escapeHtml(formatDate(t.transaction_date))}</td>
                <td>${escapeHtml(t.invoice_code)}</td>
                <td>${escapeHtml(t.item_name)} (${escapeHtml(String(t.quantity))})</td>
                <td>${escapeHtml(formatRupiah(t.total_amount))}</td>
                <td>${escapeHtml(t.payment_status)}</td>
              </tr>
            `
            )
            .join("")
        : `<tr><td colspan="5">Belum ada transaksi untuk klien ini.</td></tr>`;
      panel.style.display = "block";
    });
  });
}

function initClientHandlers() {
  document.getElementById("resetClientBtn")?.addEventListener("click", resetClientForm);
  document.getElementById("closeClientHistoryBtn")?.addEventListener("click", () => {
    const panel = document.getElementById("clientHistoryPanel");
    if (panel) panel.style.display = "none";
  });

  const form = document.getElementById("clientForm");
  const btn = document.getElementById("saveClientBtn");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback("clientFeedback", "");

    const id = String(document.getElementById("clientId")?.value || "").trim();
    const payload = {
      name: String(document.getElementById("clientName")?.value || "").trim(),
      business_name: String(document.getElementById("clientBusiness")?.value || "").trim(),
      phone: String(document.getElementById("clientPhone")?.value || "").trim(),
      email: String(document.getElementById("clientEmail")?.value || "").trim(),
      address: String(document.getElementById("clientAddress")?.value || "").trim(),
      notes: String(document.getElementById("clientNotes")?.value || "").trim(),
      updated_at: new Date().toISOString()
    };

    if (!payload.name) {
      setFeedback("clientFeedback", "Nama klien wajib diisi.", "error");
      return;
    }

    btn.disabled = true;
    const res = id
      ? await supabase.from("clients").update(payload).eq("id", id)
      : await supabase.from("clients").insert(payload);
    btn.disabled = false;

    if (res.error) {
      setFeedback("clientFeedback", `Gagal menyimpan klien: ${res.error.message}`, "error");
      return;
    }

    resetClientForm();
    setFeedback("clientFeedback", "Data klien berhasil disimpan.", "success");
    await refreshOperationsData();
  });
}

/* --- 3. KATALOG PRODUK & JASA --- */
function resetProductForm() {
  document.getElementById("productForm")?.reset();
  document.getElementById("productId").value = "";
  document.getElementById("productImageUrl").value = "";
  const preview = document.getElementById("productImagePreview");
  if (preview) {
    preview.src = "";
    preview.style.display = "none";
  }
  const stockGroup = document.getElementById("stockFieldsGroup");
  if (stockGroup) stockGroup.style.display = "none";
  document.getElementById("productFormTitle").textContent = "Tambah Produk / Jasa";
}

function renderProductsTable() {
  const tbody = document.getElementById("productsTableBody");
  if (!tbody) return;

  if (!productsCache.length) {
    tbody.innerHTML = `<tr><td colspan="7">Belum ada produk atau jasa.</td></tr>`;
    return;
  }

  tbody.innerHTML = productsCache
    .map((p) => {
      const stockText = p.track_stock ? `${p.stock_quantity} unit` : "Non-Stok / Jasa";
      const statusBadge = p.is_active
        ? `<span class="badge-status badge-ok">Aktif</span>`
        : `<span class="badge-status badge-off">Nonaktif</span>`;

      return `
        <tr>
          <td>
            ${
              p.image_url
                ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" style="width:44px;height:44px;object-fit:cover;border-radius:6px;" />`
                : `<span class="badge-status badge-off">Tanpa Foto</span>`
            }
          </td>
          <td><strong>${escapeHtml(p.name)}</strong></td>
          <td>${escapeHtml(p.category || "-")}</td>
          <td>${escapeHtml(formatRupiah(p.price))}</td>
          <td>${escapeHtml(stockText)}</td>
          <td>${statusBadge}</td>
          <td>
            <div class="action-row">
              <button type="button" class="btn btn-secondary btn-xs edit-product-btn" data-id="${escapeHtml(p.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-xs del-product-btn" data-id="${escapeHtml(p.id)}">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll(".edit-product-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = productsCache.find((x) => x.id === btn.dataset.id);
      if (!p) return;
      document.getElementById("productId").value = p.id;
      document.getElementById("productName").value = p.name || "";
      document.getElementById("productCategory").value = p.category || "";
      document.getElementById("productPrice").value = Number(p.price) || 0;
      document.getElementById("productStatus").value = String(Boolean(p.is_active));
      document.getElementById("productTrackStock").checked = Boolean(p.track_stock);
      document.getElementById("productStockQty").value = Number(p.stock_quantity) || 0;
      document.getElementById("productMinAlert").value = Number(p.min_stock_alert) || 5;
      document.getElementById("productImageUrl").value = p.image_url || "";
      document.getElementById("productDesc").value = p.description || "";

      const stockGroup = document.getElementById("stockFieldsGroup");
      if (stockGroup) stockGroup.style.display = p.track_stock ? "block" : "none";

      const preview = document.getElementById("productImagePreview");
      if (preview) {
        if (p.image_url) {
          preview.src = p.image_url;
          preview.style.display = "block";
        } else {
          preview.style.display = "none";
        }
      }

      document.getElementById("productFormTitle").textContent = "Edit Produk / Jasa";
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  tbody.querySelectorAll(".del-product-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Hapus produk/jasa ini dari katalog?")) return;
      const { error } = await supabase.from("products").delete().eq("id", btn.dataset.id);
      if (error) {
        alert(`Gagal menghapus: ${error.message}`);
        return;
      }
      await refreshOperationsData();
    });
  });
}

function initProductHandlers() {
  const trackStockCheckbox = document.getElementById("productTrackStock");
  const stockGroup = document.getElementById("stockFieldsGroup");
  trackStockCheckbox?.addEventListener("change", () => {
    if (stockGroup) {
      stockGroup.style.display = trackStockCheckbox.checked ? "block" : "none";
    }
  });

  document.getElementById("resetProductBtn")?.addEventListener("click", resetProductForm);

  const fileInput = document.getElementById("productImageFile");
  const preview = document.getElementById("productImagePreview");
  fileInput?.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (file && preview) {
      preview.src = URL.createObjectURL(file);
      preview.style.display = "block";
    }
  });

  const form = document.getElementById("productForm");
  const btn = document.getElementById("saveProductBtn");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback("productFeedback", "");

    const id = String(document.getElementById("productId")?.value || "").trim();
    const name = String(document.getElementById("productName")?.value || "").trim();
    const category = String(document.getElementById("productCategory")?.value || "").trim();
    const price = Number(document.getElementById("productPrice")?.value || 0);
    const isActive = document.getElementById("productStatus")?.value === "true";
    const trackStock = Boolean(document.getElementById("productTrackStock")?.checked);
    const stockQty = trackStock ? Math.max(0, Number(document.getElementById("productStockQty")?.value || 0)) : 0;
    const minAlert = trackStock ? Math.max(0, Number(document.getElementById("productMinAlert")?.value || 5)) : 0;
    const description = String(document.getElementById("productDesc")?.value || "").trim();
    let imageUrl = String(document.getElementById("productImageUrl")?.value || "").trim();

    if (!name || !category) {
      setFeedback("productFeedback", "Nama dan kategori produk/jasa wajib diisi.", "error");
      return;
    }

    btn.disabled = true;
    try {
      const selectedFile = fileInput?.files?.[0];
      if (selectedFile) {
        imageUrl = await uploadMediaFile(selectedFile, "products");
      }

      const payload = {
        name,
        category,
        price,
        is_active: isActive,
        track_stock: trackStock,
        stock_quantity: stockQty,
        min_stock_alert: minAlert,
        description,
        image_url: imageUrl,
        updated_at: new Date().toISOString()
      };

      const res = id
        ? await supabase.from("products").update(payload).eq("id", id)
        : await supabase.from("products").insert(payload);

      if (res.error) {
        throw new Error(res.error.message);
      }

      resetProductForm();
      setFeedback("productFeedback", "Produk/jasa berhasil disimpan dan disinkronkan ke katalog.", "success");
      await refreshOperationsData();
    } catch (err) {
      setFeedback("productFeedback", err.message || "Gagal menyimpan produk/jasa.", "error");
    } finally {
      btn.disabled = false;
    }
  });
}

/* --- 4. MANAJEMEN TRANSAKSI --- */
function populateTransactionSelects() {
  const prodSelect = document.getElementById("trxProduct");
  const clientSelect = document.getElementById("trxClient");
  const stockProdSelect = document.getElementById("stockProduct");

  if (prodSelect) {
    const currentVal = prodSelect.value;
    prodSelect.innerHTML =
      `<option value="">-- Pilih Produk / Jasa --</option>` +
      productsCache
        .map(
          (p) =>
            `<option value="${escapeHtml(p.id)}" data-price="${Number(p.price) || 0}" data-name="${escapeHtml(p.name)}">${escapeHtml(p.name)} (${escapeHtml(formatRupiah(p.price))})</option>`
        )
        .join("");
    if (currentVal) prodSelect.value = currentVal;
  }

  if (clientSelect) {
    const currentVal = clientSelect.value;
    clientSelect.innerHTML =
      `<option value="">-- Pelanggan Umum / Manual --</option>` +
      clientsCache
        .map((c) => `<option value="${escapeHtml(c.id)}" data-name="${escapeHtml(c.name)}">${escapeHtml(c.name)}${c.business_name ? ` (${escapeHtml(c.business_name)})` : ""}</option>`)
        .join("");
    if (currentVal) clientSelect.value = currentVal;
  }

  if (stockProdSelect) {
    const tracked = productsCache.filter((p) => p.track_stock === true);
    stockProdSelect.innerHTML = tracked.length
      ? tracked.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (Stok: ${Number(p.stock_quantity) || 0})</option>`).join("")
      : `<option value="">-- Tidak ada produk berbasis stok --</option>`;
  }
}

function recalculateTransactionTotal() {
  const qty = Math.max(1, Number(document.getElementById("trxQty")?.value || 1));
  const unitPrice = Math.max(0, Number(document.getElementById("trxUnitPrice")?.value || 0));
  const totalEl = document.getElementById("trxTotal");
  if (totalEl) totalEl.value = String(qty * unitPrice);
}

function renderTransactionsTable() {
  const tbody = document.getElementById("transactionsTableBody");
  if (!tbody) return;

  if (!transactionsCache.length) {
    tbody.innerHTML = `<tr><td colspan="8">Belum ada transaksi tercatat.</td></tr>`;
    return;
  }

  tbody.innerHTML = transactionsCache
    .map((t) => {
      const badgeClass =
        t.payment_status === "Lunas" ? "badge-ok" : t.payment_status === "DP" ? "badge-warn" : "badge-off";
      return `
        <tr>
          <td>${escapeHtml(formatDate(t.transaction_date))}</td>
          <td><strong>${escapeHtml(t.invoice_code)}</strong></td>
          <td>${escapeHtml(t.customer_name)}</td>
          <td>${escapeHtml(t.item_name)}</td>
          <td>${escapeHtml(String(t.quantity))}</td>
          <td><strong>${escapeHtml(formatRupiah(t.total_amount))}</strong></td>
          <td>${escapeHtml(t.payment_method)}</td>
          <td><span class="badge-status ${badgeClass}">${escapeHtml(t.payment_status)}</span></td>
        </tr>
      `;
    })
    .join("");
}

function initTransactionHandlers() {
  const dateInput = document.getElementById("trxDate");
  if (dateInput && !dateInput.value) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  const prodSelect = document.getElementById("trxProduct");
  prodSelect?.addEventListener("change", () => {
    const opt = prodSelect.selectedOptions?.[0];
    if (opt && opt.dataset.price !== undefined) {
      document.getElementById("trxUnitPrice").value = opt.dataset.price;
      recalculateTransactionTotal();
    }
  });

  const clientSelect = document.getElementById("trxClient");
  const custNameInput = document.getElementById("trxCustomerName");
  clientSelect?.addEventListener("change", () => {
    const opt = clientSelect.selectedOptions?.[0];
    if (opt && opt.dataset.name && custNameInput && !custNameInput.value.trim()) {
      custNameInput.value = opt.dataset.name;
    }
  });

  document.getElementById("trxQty")?.addEventListener("input", recalculateTransactionTotal);
  document.getElementById("trxUnitPrice")?.addEventListener("input", recalculateTransactionTotal);

  const form = document.getElementById("transactionForm");
  const btn = document.getElementById("saveTrxBtn");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback("trxFeedback", "");

    const prodId = String(document.getElementById("trxProduct")?.value || "").trim();
    const selectedProduct = productsCache.find((p) => p.id === prodId);
    const clientId = String(document.getElementById("trxClient")?.value || "").trim() || null;
    const customerName = String(document.getElementById("trxCustomerName")?.value || "").trim() || "Pelanggan Umum";
    const quantity = Math.max(1, Number(document.getElementById("trxQty")?.value || 1));
    const unitPrice = Math.max(0, Number(document.getElementById("trxUnitPrice")?.value || 0));
    const totalAmount = quantity * unitPrice;
    const paymentMethod = String(document.getElementById("trxMethod")?.value || "Transfer Bank");
    const paymentStatus = String(document.getElementById("trxStatus")?.value || "Lunas");
    const trxDate = String(document.getElementById("trxDate")?.value || new Date().toISOString().slice(0, 10));
    const notes = String(document.getElementById("trxNotes")?.value || "").trim();

    if (!selectedProduct) {
      setFeedback("trxFeedback", "Silakan pilih produk atau jasa terlebih dahulu.", "error");
      return;
    }

    const invoiceCode = `INV-${Date.now().toString().slice(-6)}`;
    const profile = getActiveProfile();

    btn.disabled = true;
    const { error } = await supabase.from("transactions").insert({
      invoice_code: invoiceCode,
      client_id: clientId,
      customer_name: customerName,
      product_id: selectedProduct.id,
      item_name: selectedProduct.name,
      quantity,
      unit_price: unitPrice,
      total_amount: totalAmount,
      payment_method: paymentMethod,
      payment_status: paymentStatus,
      notes,
      transaction_date: trxDate,
      created_by: profile?.id || null
    });
    btn.disabled = false;

    if (error) {
      setFeedback("trxFeedback", `Gagal menyimpan transaksi: ${error.message}`, "error");
      return;
    }

    form.reset();
    document.getElementById("trxDate").value = new Date().toISOString().slice(0, 10);
    document.getElementById("trxQty").value = "1";
    document.getElementById("trxTotal").value = "0";
    setFeedback("trxFeedback", `Transaksi ${invoiceCode} berhasil dicatat.`, "success");
    await refreshOperationsData();
  });
}

/* --- 5. MANAJEMEN STOK --- */
function renderStockSection() {
  const overviewBody = document.getElementById("stockOverviewBody");
  const historyBody = document.getElementById("stockHistoryBody");
  const trackedProducts = productsCache.filter((p) => p.track_stock === true);

  if (overviewBody) {
    if (!trackedProducts.length) {
      overviewBody.innerHTML = `<tr><td colspan="4">Belum ada produk yang menggunakan sistem stok.</td></tr>`;
    } else {
      overviewBody.innerHTML = trackedProducts
        .map((p) => {
          const qty = Number(p.stock_quantity) || 0;
          const minAlert = Number(p.min_stock_alert) || 5;
          let badge = `<span class="badge-status badge-ok">Aman</span>`;
          if (qty <= 0) {
            badge = `<span class="badge-status badge-off">Habis</span>`;
          } else if (qty <= minAlert) {
            badge = `<span class="badge-status badge-warn">Stok Menipis</span>`;
          }

          return `
            <tr>
              <td><strong>${escapeHtml(p.name)}</strong></td>
              <td>${escapeHtml(String(qty))}</td>
              <td>${escapeHtml(String(minAlert))}</td>
              <td>${badge}</td>
            </tr>
          `;
        })
        .join("");
    }
  }

  if (historyBody) {
    if (!stockMovementsCache.length) {
      historyBody.innerHTML = `<tr><td colspan="5">Belum ada riwayat perubahan stok.</td></tr>`;
    } else {
      const prodMap = new Map(productsCache.map((p) => [p.id, p.name]));
      historyBody.innerHTML = stockMovementsCache
        .map((m) => {
          const label = m.movement_type === "in" ? "Stok Masuk (+)" : m.movement_type === "out" ? "Stok Keluar (-)" : "Penyesuaian";
          return `
            <tr>
              <td>${escapeHtml(formatDate(m.created_at))}</td>
              <td>${escapeHtml(prodMap.get(m.product_id) || m.product_id)}</td>
              <td>${escapeHtml(label)}</td>
              <td><strong>${escapeHtml(String(m.quantity))}</strong></td>
              <td>${escapeHtml(m.reason || m.reference_code || "-")}</td>
            </tr>
          `;
        })
        .join("");
    }
  }
}

function initStockHandlers() {
  const form = document.getElementById("stockForm");
  const btn = document.getElementById("saveStockBtn");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback("stockFeedback", "");

    const prodId = String(document.getElementById("stockProduct")?.value || "").trim();
    const moveType = String(document.getElementById("stockType")?.value || "in");
    const qty = Math.max(1, Number(document.getElementById("stockQty")?.value || 1));
    const reason = String(document.getElementById("stockReason")?.value || "").trim();

    const product = productsCache.find((p) => p.id === prodId);
    if (!product) {
      setFeedback("stockFeedback", "Pilih produk berbasis stok terlebih dahulu.", "error");
      return;
    }

    const currentQty = Number(product.stock_quantity) || 0;
    const nextQty = moveType === "in" ? currentQty + qty : currentQty - qty;
    if (nextQty < 0) {
      setFeedback("stockFeedback", `Stok tidak mencukupi. Sisa stok saat ini: ${currentQty}.`, "error");
      return;
    }

    btn.disabled = true;
    const profile = getActiveProfile();
    const { error: updErr } = await supabase
      .from("products")
      .update({ stock_quantity: nextQty, updated_at: new Date().toISOString() })
      .eq("id", product.id);

    if (updErr) {
      btn.disabled = false;
      setFeedback("stockFeedback", `Gagal memperbarui stok: ${updErr.message}`, "error");
      return;
    }

    await supabase.from("stock_movements").insert({
      product_id: product.id,
      movement_type: moveType,
      quantity: qty,
      reason: reason || (moveType === "in" ? "Penambahan stok manual" : "Pengeluaran stok manual"),
      created_by: profile?.id || null
    });

    btn.disabled = false;
    form.reset();
    setFeedback("stockFeedback", "Stok berhasil diperbarui dan tercatat di riwayat.", "success");
    await refreshOperationsData();
  });
}

export async function initDashboardAndOperations() {
  initClientHandlers();
  initProductHandlers();
  initTransactionHandlers();
  initStockHandlers();

  document.addEventListener("noverasite:refresh-all", () => {
    refreshOperationsData();
  });

  await refreshOperationsData();
}
