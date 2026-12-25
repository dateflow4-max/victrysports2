import { createClient } from "@supabase/supabase-js";

// Netlify Functions v2 scheduled configuration: runs automatically once every day at 08:00 UTC
// (also mirrored in netlify.toml under [functions."keep-alive"]).
export const config = {
	schedule: "0 8 * * *",
};

export default async function keepAlive() {
	const supabaseUrl = (
		process.env.SUPABASE_URL ||
		process.env.VITE_SUPABASE_URL ||
		""
	).trim();
	const supabaseKey = (
		process.env.SUPABASE_ANON_KEY ||
		process.env.VITE_SUPABASE_ANON_KEY ||
		process.env.SUPABASE_PUBLISHABLE_KEY ||
		process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
		""
	).trim();

	if (!supabaseUrl || !supabaseKey) {
		console.error("[keep-alive] Missing Supabase URL or publishable/anon key env vars.");
		return new Response(
			JSON.stringify({
				ok: false,
				error: "Missing SUPABASE_URL / VITE_SUPABASE_URL or SUPABASE_ANON_KEY / VITE_SUPABASE_ANON_KEY.",
			}),
			{
				status: 500,
				headers: { "Content-Type": "application/json" },
			},
		);
	}

	const supabase = createClient(supabaseUrl, supabaseKey, {
		auth: { persistSession: false, autoRefreshToken: false },
	});

	const checks: Array<{ table: string; ok: boolean; status?: number; error?: string }> = [];

	// Query real storefront tables so Postgres registers genuine daily activity.
	// Using multiple lightweight LIMIT 1 reads guarantees success even if one table is empty or RLS-restricted.
	const tables = ["pieces", "categories", "gallery", "orders", "customers", "analytics"];
	let anySuccess = false;

	for (const table of tables) {
		try {
			const column = table === "analytics" ? "date" : table === "pieces" ? "slug" : "id";
			const { error, status } = await supabase.from(table).select(column).limit(1);
			if (!error) {
				anySuccess = true;
				checks.push({ table, ok: true, status });
				break;
			}
			checks.push({ table, ok: false, status, error: error.message });
		} catch (err) {
			checks.push({
				table,
				ok: false,
				error: err instanceof Error ? err.message : "Unknown error",
			});
		}
	}

	// Fallback direct REST health ping if all table queries failed (e.g., fresh DB before SQL schema import).
	if (!anySuccess) {
		try {
			const headers: Record<string, string> = { apikey: supabaseKey };
			if (supabaseKey.startsWith("eyJ")) {
				headers.Authorization = `Bearer ${supabaseKey}`;
			}
			const restRes = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/`, {
				method: "GET",
				headers,
			});
			checks.push({ table: "rest-root", ok: restRes.ok, status: restRes.status });
			if (restRes.ok) anySuccess = true;
		} catch (err) {
			checks.push({
				table: "rest-root",
				ok: false,
				error: err instanceof Error ? err.message : "Unknown error",
			});
		}
	}

	const payload = {
		ok: anySuccess,
		message: anySuccess
			? "Supabase daily keep-alive ping succeeded."
			: "Supabase keep-alive ping failed across all targets.",
		timestamp: new Date().toISOString(),
		checks,
	};

	if (!anySuccess) {
		console.error("[keep-alive] Failed:", JSON.stringify(payload));
	} else {
		console.log("[keep-alive] Success:", JSON.stringify(payload));
	}

	return new Response(JSON.stringify(payload), {
		status: anySuccess ? 200 : 500,
		headers: { "Content-Type": "application/json" },
	});
}
