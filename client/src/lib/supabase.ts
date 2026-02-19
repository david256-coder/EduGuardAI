import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let supabaseInstance: SupabaseClient | null = null;
let initPromise: Promise<SupabaseClient> | null = null;

async function initSupabase(): Promise<SupabaseClient> {
  const res = await fetch("/api/auth/config");
  const config = await res.json();
  supabaseInstance = createClient(config.url, config.anonKey);
  return supabaseInstance;
}

export function getSupabasePromise(): Promise<SupabaseClient> {
  if (supabaseInstance) return Promise.resolve(supabaseInstance);
  if (!initPromise) {
    initPromise = initSupabase();
  }
  return initPromise;
}

export function getSupabase(): SupabaseClient | null {
  return supabaseInstance;
}
