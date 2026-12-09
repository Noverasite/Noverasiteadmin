import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://xtllnsicohmfkohysqnp.supabase.co ";
const SUPABASE_KEY = "sb_publishable_RvjCK9gBP4V5ji5IAduKag_pk7dELIW ";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
