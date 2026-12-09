import { supabase } from "../config/supabase.js";

export async function testConnection() {
  const { data, error } = await supabase
    .from("company_settings")
    .select("*")
    .limit(1);

  if (error) {
    console.error("Koneksi database:", error.message);
    return false;
  }

  console.log("Koneksi Supabase berhasil!");
  return true;
}
