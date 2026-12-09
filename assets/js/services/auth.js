import { supabase } from "../config/supabase.js";

// LOGIN ANGGOTA
export async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) throw error;

  return data;
}

// LOGOUT ANGGOTA
export async function logout() {
  const { error } = await supabase.auth.signOut();

  if (error) throw error;
}

// PERIKSA SESI LOGIN
export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;

  return data.user;
}

// PANTAU PERUBAHAN LOGIN
export function watchAuth(callback) {
  return supabase.auth.onAuthStateChange(
    (event, session) => {
      callback(event, session);
    }
  );
}
