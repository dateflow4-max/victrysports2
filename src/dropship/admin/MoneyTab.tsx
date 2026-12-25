import { useCallback, useEffect, useState } from "react";
import { STORE_CONFIG } from "../../custom/store.config";
import { type CustomOrderRecord, fetchAllCustomOrders } from "../../shop/custom-orders";
import { listAllCatalogPieces } from "../../shop/dev-catalog";
import { type DailyAnalyticsRow, fetchSupabaseAnalytics } from "../../shop/supabase-store";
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
	const availableCount = catalog.filter((p) => !p.sold).length;
	const soldCount = catalog.filter((p) => p.sold).length;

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
						<span className="ad-stat-label">Catalog Stock</span>
						<span className="ad-stat-value">
							{availableCount} live · {soldCount} sold
						</span>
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
