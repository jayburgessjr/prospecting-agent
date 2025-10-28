import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

/** Client for server-side mutations (RLS bypass via service key where needed). */
export const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false },
});

/** Client for server-side reads that should respect RLS. */
export const client = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false },
});
