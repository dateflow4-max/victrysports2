import { createClient } from "@supabase/supabase-js";

// Check if Supabase credentials are configured with real values (not placeholders)
const rawUrl = import.meta.env.VITE_SUPABASE_URL || "";
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = Boolean(
	rawUrl &&
	rawKey &&
	!rawUrl.includes("your-project.supabase.co") &&
	!rawKey.includes("your-anon-key")
);

const supabaseUrl = isSupabaseConfigured ? rawUrl : "https://placeholder-victory.supabase.co";
const supabaseAnonKey = isSupabaseConfigured ? rawKey : "placeholder-anon-key";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
	auth: {
		persistSession: true,
		autoRefreshToken: true,
	},
});
