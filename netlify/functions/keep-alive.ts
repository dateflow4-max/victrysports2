import { createClient } from "@supabase/supabase-js";

export async function handler(_event: any) {
	const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
	const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

	if (!supabaseUrl || !supabaseKey) {
		return {
			statusCode: 400,
			body: JSON.stringify({ error: "Supabase credentials missing in environment variables." }),
		};
	}

	const supabase = createClient(supabaseUrl, supabaseKey);

	try {
		// Lightweight daily keep-alive query to prevent Supabase from pausing due to inactivity
		const { data, error } = await supabase.from("analytics").select("date").limit(1);

		if (error) {
			return {
				statusCode: 500,
				body: JSON.stringify({ error: error.message }),
			};
		}

		return {
			statusCode: 200,
			body: JSON.stringify({
				success: true,
				message: "Supabase keep-alive ping successful.",
				timestamp: new Date().toISOString(),
				data,
			}),
		};
	} catch (err) {
		return {
			statusCode: 500,
			body: JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
		};
	}
}
