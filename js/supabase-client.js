// ============================================================================
// NOVERASITE - SUPABASE CLIENT & STORAGE HELPER
// ============================================================================

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_CONFIG } from "./config.js";

const hasValidConfig =
  SUPABASE_CONFIG &&
  typeof SUPABASE_CONFIG.url === "string" &&
  SUPABASE_CONFIG.url.startsWith("https://") &&
  !SUPABASE_CONFIG.url.includes("GANTI-DENGAN") &&
  typeof SUPABASE_CONFIG.anonKey === "string" &&
  SUPABASE_CONFIG.anonKey.length > 20 &&
  !SUPABASE_CONFIG.anonKey.includes("GANTI-DENGAN");

export const supabase = hasValidConfig
  ? createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

export const isSupabaseConfigured = hasValidConfig;

/**
 * Mengunggah file gambar ke Supabase Storage bucket `noverasite-media`
 * dan mengembalikan URL publiknya.
 */
export async function uploadMediaFile(file, folder = "general") {
  if (!supabase) {
    throw new Error("Konfigurasi Supabase belum diatur pada js/config.js.");
  }
  if (!file) {
    throw new Error("Tidak ada file gambar yang dipilih.");
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"];
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Format gambar harus JPG, PNG, WEBP, GIF, atau SVG.");
  }

  const maxSizeBytes = 3 * 1024 * 1024; // 3 MB
  if (file.size > maxSizeBytes) {
    throw new Error("Ukuran gambar maksimal 3 MB.");
  }

  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const filePath = `${folder}/${Date.now()}-${cleanName}`;
  const bucketName = SUPABASE_CONFIG.storageBucket || "noverasite-media";

  const { error: uploadError } = await supabase.storage
    .from(bucketName)
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false
    });

  if (uploadError) {
    throw new Error(`Gagal mengunggah gambar: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(bucketName).getPublicUrl(filePath);
  return data.publicUrl;
}
