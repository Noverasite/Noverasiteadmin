// ============================================================================
// NOVERASITE - FINANCE, REPORTS & EXCEL/PDF EXPORT
// ============================================================================

import { supabase } from "./supabase-client.js";
import { getActiveProfile } from "./admin-auth.js";
import { getAdminStateSnapshot, refreshOperationsData } from "./admin-dashboard.js";

let currentReportRows = [];
let currentReportColumns = [];
let currentReportTitle = "Laporan NOVERASITE";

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

export function renderFinanceSection() {
  const { financialRecords } = getAdminStateSnapshot();
  const records = financialRecords || [];

  const totalIncome = records
    .filter((r) => r.entry_type === "income")
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const totalExpense = records
    .filter((r) => r.entry_type === "expense")
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const netProfit = totalIncome - totalExpense;

  const incEl = document.getElementById("finIncome");
  const expEl = document.getElementById("finExpense");
  const profEl = document.getElementById("finProfit");
  const cntEl = document.getElementById("finCount");

  if (incEl) incEl.textContent = formatRupiah(totalIncome);
  if (expEl) expEl.textContent = formatRupiah(totalExpense);
  if (profEl) profEl.textContent = formatRupiah(netProfit);
  if (cntEl) cntEl.textContent = String(records.length);

  const tbody = document.getElementById("financeTableBody");
  if (!tbody) return;

  if (!records.length) {
    tbody.innerHTML = `<tr><td colspan="5">Belum ada catatan keuangan.</td></tr>`;
    return;
  }

  tbody.innerHTML = records
    .map((r) => {
      const isIncome = r.entry_type === "income";
      const badgeClass = isIncome ? "badge-ok" : "badge-warn";
      const label = isIncome ? "Pemasukan" : "Pengeluaran";
      return `
        <tr>
          <td>${escapeHtml(formatDate(r.entry_date))}</td>
          <td><span class="badge-status ${badgeClass}">${escapeHtml(label)}</span></td>
          <td>${escapeHtml(r.category || "-")}</td>
          <td>${escapeHtml(r.title || "-")}</td>
          <td><strong>${escapeHtml(formatRupiah(r.amount))}</strong></td>
        </tr>
      `;
    })
    .join("");
}

function initFinanceForm() {
  const dateInput = document.getElementById("finDate");
  if (dateInput && !dateInput.value) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  const form = document.getElementById("financeForm");
  const btn = document.getElementById("saveFinBtn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback("finFeedback", "");

    const entryType = String(document.getElementById("finType")?.value || "income");
    const category = String(document.getElementById("finCategory")?.value || "").trim();
    const title = String(document.getElementById("finTitle")?.value || "").trim();
    const amount = Math.max(0, Number(document.getElementById("finAmount")?.value || 0));
    const entryDate = String(document.getElementById("finDate")?.value || new Date().toISOString().slice(0, 10));

    if (!category || !title) {
      setFeedback("finFeedback", "Kategori dan keterangan wajib diisi.", "error");
      return;
    }

    const profile = getActiveProfile();
    btn.disabled = true;

    const { error } = await supabase.from("financial_records").insert({
      entry_type: entryType,
      category,
      title,
      amount,
      reference_type: "manual",
      entry_date: entryDate,
      created_by: profile?.id || null
    });

    btn.disabled = false;

    if (error) {
      setFeedback("finFeedback", `Gagal menyimpan catatan keuangan: ${error.message}`, "error");
      return;
    }

    form.reset();
    document.getElementById("finDate").value = new Date().toISOString().slice(0, 10);
    setFeedback("finFeedback", "Catatan keuangan berhasil disimpan.", "success");
    await refreshOperationsData();
    renderFinanceSection();
  });
}

function inDateRange(dateVal, startDate, endDate) {
  if (!dateVal) return true;
  const iso = String(dateVal).slice(0, 10);
  if (startDate && iso < startDate) return false;
  if (endDate && iso > endDate) return false;
  return true;
}

function buildReportData() {
  const type = String(document.getElementById("reportType")?.value || "sales");
  const startDate = String(document.getElementById("reportStartDate")?.value || "").trim();
  const endDate = String(document.getElementById("reportEndDate")?.value || "").trim();
  const { transactions, products, financialRecords } = getAdminStateSnapshot();

  if (type === "stock") {
    currentReportTitle = "Laporan Stok Barang NOVERASITE";
    currentReportColumns = ["Produk", "Kategori", "Stok Tersedia", "Batas Menipis", "Status"];
    currentReportRows = (products || [])
      .filter((p) => p.track_stock === true)
      .map((p) => {
        const qty = Number(p.stock_quantity) || 0;
        const alertQty = Number(p.min_stock_alert) || 5;
        const status = qty <= 0 ? "Habis" : qty <= alertQty ? "Stok Menipis" : "Aman";
        return {
          Produk: p.name,
          Kategori: p.category || "-",
          "Stok Tersedia": qty,
          "Batas Menipis": alertQty,
          Status: status
        };
      });
    return;
  }

  if (type === "finance") {
    currentReportTitle = "Laporan Keuangan NOVERASITE";
    currentReportColumns = ["Tanggal", "Jenis", "Kategori", "Keterangan", "Nominal (Rp)"];
    currentReportRows = (financialRecords || [])
      .filter((f) => inDateRange(f.entry_date, startDate, endDate))
      .map((f) => ({
        Tanggal: formatDate(f.entry_date),
        Jenis: f.entry_type === "income" ? "Pemasukan" : "Pengeluaran",
        Kategori: f.category || "-",
        Keterangan: f.title || "-",
        "Nominal (Rp)": Number(f.amount) || 0
      }));
    return;
  }

  currentReportTitle = "Laporan Penjualan & Transaksi NOVERASITE";
  currentReportColumns = ["Tanggal", "Invoice", "Pelanggan", "Item", "Qty", "Total (Rp)", "Metode", "Status"];
  currentReportRows = (transactions || [])
    .filter((t) => inDateRange(t.transaction_date, startDate, endDate))
    .map((t) => ({
      Tanggal: formatDate(t.transaction_date),
      Invoice: t.invoice_code,
      Pelanggan: t.customer_name,
      Item: t.item_name,
      Qty: Number(t.quantity) || 0,
      "Total (Rp)": Number(t.total_amount) || 0,
      Metode: t.payment_method,
      Status: t.payment_status
    }));
}

function renderReportPreview() {
  buildReportData();

  const titleEl = document.getElementById("reportPreviewTitle");
  const thead = document.getElementById("reportTableHead");
  const tbody = document.getElementById("reportTableBody");

  if (titleEl) titleEl.textContent = currentReportTitle;
  if (!thead || !tbody) return;

  thead.innerHTML = `<tr>${currentReportColumns.map((col) => `<th>${escapeHtml(col)}</th>`).join("")}</tr>`;

  if (!currentReportRows.length) {
    tbody.innerHTML = `<tr><td colspan="${currentReportColumns.length}">Tidak ada data laporan pada rentang filter ini.</td></tr>`;
    return;
  }

  tbody.innerHTML = currentReportRows
    .map(
      (row) =>
        `<tr>${currentReportColumns
          .map((col) => {
            const val = row[col];
            const formatted = String(col).includes("(Rp)") ? formatRupiah(val) : String(val ?? "");
            return `<td>${escapeHtml(formatted)}</td>`;
          })
          .join("")}</tr>`
    )
    .join("");
}

function exportToExcel() {
  buildReportData();
  if (typeof window.XLSX === "undefined") {
    alert("Library Excel belum termuat. Periksa koneksi internet Anda.");
    return;
  }
  const worksheet = window.XLSX.utils.json_to_sheet(
    currentReportRows.length ? currentReportRows : [{ Info: "Tidak ada data" }]
  );
  const workbook = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(workbook, worksheet, "Laporan");
  const safeName = currentReportTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  window.XLSX.writeFile(workbook, `${safeName}.xlsx`);
}

function exportToPdf() {
  buildReportData();
  const jsPdfCtor = window.jspdf?.jsPDF;
  if (!jsPdfCtor) {
    alert("Library PDF belum termuat. Periksa koneksi internet Anda.");
    return;
  }

  const doc = new jsPdfCtor({ orientation: "landscape" });
  doc.setFontSize(14);
  doc.text(currentReportTitle, 14, 16);
  doc.setFontSize(9);
  doc.text(`Dicetak: ${new Date().toLocaleString("id-ID")}`, 14, 22);

  const bodyRows = currentReportRows.map((row) =>
    currentReportColumns.map((col) =>
      String(col).includes("(Rp)") ? formatRupiah(row[col]) : String(row[col] ?? "")
    )
  );

  if (typeof doc.autoTable === "function") {
    doc.autoTable({
      head: [currentReportColumns],
      body: bodyRows.length ? bodyRows : [["Tidak ada data"]],
      startY: 27,
      styles: { fontSize: 8 }
    });
  } else {
    doc.text(JSON.stringify(bodyRows.slice(0, 10)), 14, 30);
  }

  const safeName = currentReportTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  doc.save(`${safeName}.pdf`);
}

export async function initFinanceAndReports() {
  initFinanceForm();
  renderFinanceSection();

  document.getElementById("generateReportBtn")?.addEventListener("click", renderReportPreview);
  document.getElementById("exportExcelBtn")?.addEventListener("click", exportToExcel);
  document.getElementById("exportPdfBtn")?.addEventListener("click", exportToPdf);

  document.addEventListener("noverasite:refresh-all", () => {
    renderFinanceSection();
  });

  document.addEventListener("noverasite:menu-changed", (e) => {
    if (e.detail?.menu === "finance") renderFinanceSection();
    if (e.detail?.menu === "reports") renderReportPreview();
  });
}
