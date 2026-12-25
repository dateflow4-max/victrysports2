import { useCallback, useEffect, useMemo, useState } from "react";
import {
	type CustomerProfileRecord,
	fetchSupabaseCustomers,
	subscribeSupabaseCustomers,
} from "../../shop/supabase-store";

export function CustomersTab() {
	const [customers, setCustomers] = useState<CustomerProfileRecord[]>([]);
	const [source, setSource] = useState<"supabase" | "local">("local");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [query, setQuery] = useState("");

	const load = useCallback(async () => {
		setLoading(true);
		setError(null);
		const res = await fetchSupabaseCustomers();
		setCustomers(res.customers);
		setSource(res.source);
		if (res.error) setError(res.error);
		setLoading(false);
	}, []);

	useEffect(() => {
		const unsub = subscribeSupabaseCustomers((res) => {
			setCustomers(res.customers);
			setSource(res.source);
			setError(res.error ?? null);
			setLoading(false);
		});
		return () => unsub();
	}, []);

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return customers;
		return customers.filter(
			(c) =>
				c.name.toLowerCase().includes(q) ||
				c.email.toLowerCase().includes(q) ||
				c.phone.toLowerCase().includes(q),
		);
	}, [customers, query]);

	return (
		<div className="ad-card" style={{ display: "grid", gap: 16 }}>
			<div className="ad-row ad-between" style={{ gap: 12, flexWrap: "wrap" }}>
				<div>
					<h2 style={{ margin: 0, fontSize: 20 }}>Signed-Up Customers</h2>
					<p className="ad-hint" style={{ marginTop: 4 }}>
						{customers.length} {customers.length === 1 ? "customer" : "customers"} registered with saved wishlists.
					</p>
				</div>
				<div className="ad-row" style={{ gap: 8 }}>
					<span className="ad-badge" data-tone={source === "supabase" ? "good" : "warn"}>
						{source === "supabase" ? "● Supabase Synced" : "Local Preview"}
					</span>
					<button
						type="button"
						className="ad-button ad-button-sm"
						data-kind="quiet"
						onClick={() => void load()}
						disabled={loading}
					>
						{loading ? "Refreshing..." : "Refresh"}
					</button>
				</div>
			</div>

			{error ? (
				<div className="ad-status" data-tone="warn" role="status">
					{error}
				</div>
			) : null}

			<div className="ad-field" style={{ margin: 0 }}>
				<input
					type="search"
					className="ad-input"
					placeholder="Search by name, email, or phone..."
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					aria-label="Search customers"
				/>
			</div>

			{loading && customers.length === 0 ? (
				<p className="ad-hint" style={{ margin: 0 }}>Loading customers...</p>
			) : filtered.length === 0 ? (
				<p className="ad-hint" style={{ margin: 0 }}>
					{query.trim()
						? "No customers match that search."
						: "No customers have signed up yet. New sign-ups appear here automatically."}
				</p>
			) : (
				<div style={{ display: "grid", gap: 10 }}>
					{filtered.map((cust) => {
						const joined = (() => {
							try {
								return new Date(cust.createdAt).toLocaleDateString("en-UG", {
									year: "numeric",
									month: "short",
									day: "numeric",
								});
							} catch {
								return "—";
							}
						})();
						return (
							<div
								key={cust.email}
								style={{
									border: "1px solid var(--ad-line)",
									borderRadius: 12,
									padding: "12px 14px",
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									gap: 12,
									flexWrap: "wrap",
									background: "#fff",
								}}
							>
								<div style={{ minWidth: 0, display: "grid", gap: 2 }}>
									<strong style={{ fontSize: 15 }}>{cust.name || "Unnamed"}</strong>
									<div style={{ fontSize: 13, color: "var(--ad-muted)", wordBreak: "break-all" }}>
										{cust.email}
										{cust.phone ? ` · ${cust.phone}` : ""}
									</div>
								</div>
								<div className="ad-row" style={{ gap: 8, flexWrap: "wrap" }}>
									<span className="ad-badge" data-tone={cust.promoCode ? "good" : undefined}>
										{cust.promoCode || "—"}
									</span>
									<span className="ad-badge">
										♥ {Array.isArray(cust.wishlist) ? cust.wishlist.length : 0} saved
									</span>
									<span style={{ fontSize: 12, color: "var(--ad-muted)" }}>
										{joined}
									</span>
								</div>
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
