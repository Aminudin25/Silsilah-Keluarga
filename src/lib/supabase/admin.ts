import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Klien dengan service_role: melewati RLS dan bisa mengelola akun.
 * HANYA dipakai di server, dan HANYA setelah memastikan pemanggil super admin.
 * Kuncinya dari env SUPABASE_SERVICE_ROLE_KEY (tanpa awalan NEXT_PUBLIC_
 * supaya tidak pernah ikut ke browser). Null bila belum diisi.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const ADMIN_KEY_MISSING =
  "SUPABASE_SERVICE_ROLE_KEY belum diisi di server, jadi akun belum bisa dikelola dari aplikasi.";
