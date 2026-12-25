import { useCallback, useEffect, useState } from "react";
import { STORE_CONFIG } from "../../custom/store.config";
import { type CustomOrderRecord, fetchAllCustomOrders } from "../../shop/custom-orders";
import { listAllCatalogPieces } from "../../shop/dev-catalog";
import {
	type DailyAnalyticsRow,
	fetchSupabaseAnalytics,
	readVisitorLog,
	type VisitorLogEntry,
} from "../../shop/supabase-store";
import { storeSendsOrders } from "../order-sender";
import { hubCall } from "./hub-client";
import { MYCJ, PAY_IN_MYCJ } from "./hub-shared";

// Analytics & Revenue tab: Live Supabase traffic, funnel, orders & revenue.

type CjWallet =
	| { state: "ok"; amount: number | null; frozen: number | null }
	| { state: "not_connected" | "expired" | "refused" | "unreachable" };

const CJ_WALLET_TEXT: Record<Exclude<CjWallet["state"], "ok">, string> = {
	not_connected: "CJ isn't connected yet.",
	expired: "The CJ connection expired. Reconnect CJ.",
	refused: "CJ refused the saved connection. Reconnect CJ.",
	unreachable: "CJ didn't answer the store just now.",
};

function usd(value: number | null): string {
	return value === null
		? "-"
		: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function ugx(value: number): string {
	return `UGX ${Math.round(value).toLocaleString("en-US")}`;
}

function last7DateKeys(): string[] {
	const out: string[] = [];
	for (let i = 6; i >= 0; i -= 1) {
		const d = new Date(Date.now() - i * 86_400_000);
		out.push(d.toISOString().slice(0, 10));
	}
	return out;
}

function StoreAnalyticsDashboard(props: { liveOrders?: CustomOrderRecord[] }) {
	const [fetchedOrders, setFetchedOrders] = useState<CustomOrderRecord[]>([]);
	const [daily, setDaily] = useState<DailyAnalyticsRow[]>([]);
	const [visitors, setVisitors] = useState<VisitorLogEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const loadAnalytics = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const [ordersList, stats] = await Promise.all([
				props.liveOrders && props.liveOrders.length > 0
					? Promise.resolve(props.liveOrders)
					: fetchAllCustomOrders(),
				fetchSupabaseAnalytics(14),
			]);
			setFetchedOrders(ordersList);
			setDaily(stats);
			setVisitors(readVisitorLog());
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not load Supabase analytics.");
		} finally {
			setLoading(false);
		}
	}, [props.liveOrders]);

	useEffect(() => {
		void loadAnalytics();
	}, [loadAnalytics]);

	const orders = props.liveOrders && props.liveOrders.length > 0 ? props.liveOrders : fetchedOrders;
	const catalog = listAllCatalogPieces();
	const stockQtyOf = (p: (typeof catalog)[number]) =>
		p.sold === true ? 0 : typeof p.stockCount === "number" ? Math.max(0, p.stockCount) : 10;
	const totalUnits = catalog.reduce((s, p) => s + stockQtyOf(p), 0);
	const inStockCount = catalog.filter((p) => stockQtyOf(p) > 0).length;
	const lowStockCount = catalog.filter((p) => {
		const q = stockQtyOf(p);
		return q > 0 && q <= 3;
	}).length;
	const soldCount = catalog.filter((p) => stockQtyOf(p) === 0).length;

	const deviceCounts = { Mobile: 0, Tablet: 0, Desktop: 0 };
	const locationMap = new Map<string, number>();
	for (const v of visitors) {
		deviceCounts[v.device] = (deviceCounts[v.device] || 0) + 1;
		locationMap.set(v.location, (locationMap.get(v.location) ?? 0) + 1);
	}
	for (const o of orders) {
		const cityLabel = o.deliveryAddress?.city?.trim();
		const label = o.driverLocation?.mapsUrl
			? `${cityLabel || "Kampala"} (GPS Order)`
			: cityLabel;
		if (label) locationMap.set(label, (locationMap.get(label) ?? 0) + 1);
	}
	const topLocations = Array.from(locationMap.entries())
		.sort((a, b) => b[1] - a[1])
		.slice(0, 6);
	const deviceTotal = Math.max(1, visitors.length);

	const totalRevenue = orders.reduce((sum, o) => sum + (o.payment.totalUnits || 0), 0);
	const completedRevenue = orders
		.filter((o) => o.status === "completed")
		.reduce((sum, o) => sum + (o.payment.totalUnits || 0), 0);
	const pendingCount = orders.filter((o) => o.status === "pending").length;
	const deliveryCount = orders.filter((o) => o.fulfillment === "delivery").length;
	const pickupCount = orders.filter((o) => o.fulfillment === "pickup").length;

	const totalViews = daily.reduce((s, d) => s + d.views, 0);
	const totalBagAdds = daily.reduce((s, d) => s + d.bagAdds, 0);
	const totalCheckouts = daily.reduce((s, d) => s + d.checkouts, 0);
	const convRate = totalViews > 0 ? ((orders.length / totalViews) * 100).toFixed(1) : "0.0";

	const topItemsMap = new Map<string, { title: string; qty: number; revenue: number }>();
	for (const order of orders) {
		for (const item of order.items) {
			const key = item.title;
			const prev = topItemsMap.get(key) ?? { title: item.title, qty: 0, revenue: 0 };
			prev.qty += item.quantity;
			prev.revenue += (item.shown?.units ?? 0) * item.quantity;
			topItemsMap.set(key, prev);
		}
	}
	const topItems = Array.from(topItemsMap.values())
		.sort((a, b) => b.qty - a.qty)
		.slice(0, 5);

	const dailyMap = new Map(daily.map((d) => [d.date, d]));
	const chartDays = last7DateKeys().map((date) => ({
		date,
		label: date.slice(5),
		views: dailyMap.get(date)?.views ?? 0,
		orders: dailyMap.get(date)?.orders ?? 0,
	}));
	const maxViews = Math.max(1, ...chartDays.map((d) => d.views));

	return (
		<>
			<section className="ad-card">
				<div className="ad-row ad-between" style={{ marginBottom: 10 }}>
					<div className="ad-row" style={{ gap: 8 }}>
						<h2>Store Analytics</h2>
						<span className="ad-badge" data-tone="good">Supabase Live</span>
					</div>
					<button
						type="button"
						className="ad-button ad-button-sm"
						data-kind="quiet"
						disabled={loading}
						onClick={() => void loadAnalytics()}
					>
						{loading ? "Loading..." : "Refresh"}
					</button>
				</div>

				{error ? (
					<p className="ad-status" data-tone="bad" role="alert">
						{error}
					</p>
				) : null}

				<div className="ad-stats">
					<div className="ad-stat">
						<span className="ad-stat-label">Total Revenue</span>
						<span className="ad-stat-value">{ugx(totalRevenue)}</span>
					</div>
					<div className="ad-stat">
						<span className="ad-stat-label">Completed Sales</span>
						<span className="ad-stat-value" data-tone="good">
							{ugx(completedRevenue)}
						</span>
					</div>
					<div className="ad-stat">
						<span className="ad-stat-label">Orders ({pendingCount} pending)</span>
						<span className="ad-stat-value">{orders.length}</span>
					</div>
					<div className="ad-stat">
						<span className="ad-stat-label">Stock Health</span>
						<span className="ad-stat-value">
							{totalUnits} units · {inStockCount} live
						</span>
					</div>
				</div>

				<div className="ad-stats" style={{ marginTop: 10 }}>
					<div className="ad-stat">
						<span className="ad-stat-label">Low Stock (≤ 3)</span>
						<span className="ad-stat-value" style={{ color: lowStockCount > 0 ? "#d97706" : undefined }}>
							{lowStockCount}
						</span>
					</div>
					<div className="ad-stat">
						<span className="ad-stat-label">Sold Out</span>
						<span className="ad-stat-value" style={{ color: soldCount > 0 ? "#dc2626" : undefined }}>
							{soldCount}
						</span>
					</div>
					<div className="ad-stat">
						<span className="ad-stat-label">Devices Tracked</span>
						<span className="ad-stat-value">{visitors.length}</span>
					</div>
					<div className="ad-stat">
						<span className="ad-stat-label">Locations</span>
						<span className="ad-stat-value">{topLocations.length}</span>
					</div>
				</div>

				<div className="ad-stats" style={{ marginTop: 10 }}>
					<div className="ad-stat">
						<span className="ad-stat-label">Visitors (14d)</span>
						<span className="ad-stat-value">{totalViews}</span>
					</div>
					<div className="ad-stat">
						<span className="ad-stat-label">Bag Adds</span>
						<span className="ad-stat-value">{totalBagAdds}</span>
					</div>
					<div className="ad-stat">
						<span className="ad-stat-label">Checkouts Started</span>
						<span className="ad-stat-value">{totalCheckouts}</span>
					</div>
					<div className="ad-stat">
						<span className="ad-stat-label">Order Conversion</span>
						<span className="ad-stat-value">{convRate}%</span>
					</div>
				</div>
			</section>

			<section className="ad-card">
				<div className="ad-row ad-between" style={{ marginBottom: 10 }}>
					<h2>Last 7 Days Traffic</h2>
					<span className="ad-small">
						Delivery: {deliveryCount} · Pickup: {pickupCount}
					</span>
				</div>
				<div className="ad-bars" role="img" aria-label="Last 7 days store visitors">
					{chartDays.map((day) => {
						const pct = Math.max(6, Math.round((day.views / maxViews) * 100));
						return (
							<div key={day.date} className="ad-bar-col" title={`${day.date}: ${day.views} visitors, ${day.orders} orders`}>
								<span className="ad-bar-num">{day.views}</span>
								<div className="ad-bar-fill" style={{ height: `${pct}%` }} />
								<span className="ad-bar-label">{day.label}</span>
							</div>
						);
					})}
				</div>
			</section>

			<section className="ad-card">
				<div className="ad-row ad-between" style={{ marginBottom: 12 }}>
					<h2>Visitor Devices &amp; Locations</h2>
					<span className="ad-small">Timezone + opt-in order locations</span>
				</div>
				<div style={{ display: "grid", gap: 10 }}>
					{(["Mobile", "Desktop", "Tablet"] as const).map((dev) => {
						const count = deviceCounts[dev];
						const pct = visitors.length > 0 ? Math.round((count / deviceTotal) * 100) : 0;
						return (
							<div key={dev} style={{ display: "grid", gap: 4 }}>
								<div className="ad-row ad-between" style={{ fontSize: 13 }}>
									<strong>{dev}</strong>
									<span className="ad-small">
										{count} {count === 1 ? "visit" : "visits"} ({pct}%)
									</span>
								</div>
								<div
									style={{
										height: 8,
										borderRadius: 999,
										background: "var(--ad-soft)",
										overflow: "hidden",
									}}
								>
									<div
										style={{
											height: "100%",
											width: `${pct}%`,
											borderRadius: 999,
											background: "var(--ad-accent, #2236ff)",
											transition: "width 0.3s ease",
										}}
									/>
								</div>
							</div>
						);
					})}
				</div>

				<div style={{ marginTop: 18 }}>
					<h3 style={{ margin: "0 0 8px", fontSize: 14 }}>Locations</h3>
					{topLocations.length === 0 ? (
						<div className="ad-empty">No visitor locations recorded yet.</div>
					) : (
						<ul className="ad-orders">
							{topLocations.map(([loc, count]) => (
								<li key={loc} className="ad-order" style={{ alignItems: "center" }}>
									<span style={{ fontWeight: 600 }}>{loc}</span>
									<span className="ad-small">
										{count} {count === 1 ? "signal" : "signals"}
									</span>
								</li>
							))}
						</ul>
					)}
				</div>

				{visitors.length > 0 ? (
					<div style={{ marginTop: 18 }}>
						<h3 style={{ margin: "0 0 8px", fontSize: 14 }}>Recent Visitors</h3>
						<ul className="ad-orders">
							{visitors.slice(0, 10).map((v, idx) => (
								<li key={`${v.ts}-${idx}`} className="ad-order" style={{ alignItems: "center" }}>
									<span style={{ fontSize: 13 }}>
										<strong>{v.device}</strong> · {v.os} / {v.browser} · {v.path}
									</span>
									<span className="ad-small">
										{v.location} · {new Date(v.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
									</span>
								</li>
							))}
						</ul>
					</div>
				) : null}
			</section>

			<section className="ad-card">
				<div className="ad-row ad-between" style={{ marginBottom: 10 }}>
					<h2>Top Ordered Pieces</h2>
					<span className="ad-badge" data-tone="good">
						Supabase Metrics Active
					</span>
				</div>
				{topItems.length === 0 ? (
					<div className="ad-empty">No orders recorded yet.</div>
				) : (
					<ul className="ad-orders">
						{topItems.map((item) => (
							<li key={item.title} className="ad-order" style={{ alignItems: "center" }}>
								<span style={{ fontWeight: 600 }}>{item.title}</span>
								<span className="ad-small">
									{item.qty} {item.qty === 1 ? "unit" : "units"} · {ugx(item.revenue)}
								</span>
							</li>
						))}
					</ul>
				)}
			</section>
		</>
	);
}

export function MoneyTab(props: { liveOrders?: CustomOrderRecord[] }) {
	const [wallet, setWallet] = useState<CjWallet | null>(null);
	const [payMode, setPayMode] = useState<"pay_in_cj" | "auto_pay" | null>(null);
	useEffect(() => {
		if (!STORE_CONFIG.cjOption) return;
		void (async () => {
			const answer = await hubCall<{ cj: CjWallet; payMode?: "pay_in_cj" | "auto_pay" }>(
				"/api/admin/hub",
				{ action: "money" },
			);
			if (answer.ok && answer.value.cj) {
				setWallet(answer.value.cj);
				setPayMode(answer.value.payMode ?? null);
			} else setWallet({ state: "unreachable" });
		})();
	}, []);
	return (
		<>
			<StoreAnalyticsDashboard liveOrders={props.liveOrders} />
			{STORE_CONFIG.cjOption ? (
				<section className="ad-card">
					<h2>CJ wallet</h2>
					{wallet === null ? <p className="ad-hint">Checking...</p> : null}
					{wallet?.state === "ok" ? (
						<div className="ad-stats">
							<div className="ad-stat">
								<span className="ad-stat-label">Balance</span>
								<span className="ad-stat-value">{usd(wallet.amount)}</span>
							</div>
							<div className="ad-stat">
								<span className="ad-stat-label">On hold at CJ</span>
								<span className="ad-stat-value">{usd(wallet.frozen)}</span>
							</div>
						</div>
					) : null}
					{wallet && wallet.state !== "ok" ? (
						<p className="ad-status" data-tone="bad">
							{CJ_WALLET_TEXT[wallet.state]}
						</p>
					) : null}
					<p className="ad-hint" style={{ marginTop: 12 }}>
						{!storeSendsOrders()
							? "External fulfillment handles CJ dispatch."
							: payMode === "auto_pay"
								? "Auto-pay is on: CJ pays each order from this wallet as it arrives. Keep it funded, or orders wait under Needs attention."
								: `Pay in CJ is on: orders wait unpaid in CJ until you pay them. ${PAY_IN_MYCJ} The wallet is only used by Auto-pay.`}{" "}
						<a href={MYCJ.orders} target="_blank" rel="noreferrer">
							Open MyCJ orders
						</a>
					</p>
				</section>
			) : null}
		</>
	);
}
