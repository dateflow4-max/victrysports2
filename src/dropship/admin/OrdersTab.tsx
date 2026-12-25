import { useCallback, useEffect, useState } from "react";
import {
	changeCustomOrderStatus,
	type CustomOrderRecord,
	type CustomOrderStatus,
	fetchAllCustomOrders,
} from "../../shop/custom-orders";

type AttentionGroup =
	| "tracking_not_on_whop"
	| "waiting_for_browser"
	| "unpaid_at_cj"
	| "refunded_unpaid_at_cj"
	| "before_switch"
	| "outside_store";

type AttentionRow = {
	paymentId: string;
	buyer?: string;
	place?: string;
	items: number;
	total?: string;
	paidAt: string;
	shipBy: string;
	late: boolean;
	group: AttentionGroup;
};

type AttentionReport = {
	days: number;
	shipWithinDays: number;
	complete: boolean;
	readBackTo: string;
	sender: "store" | "whop-fulfillment";
	payMode: "pay_in_cj" | "auto_pay";
	cj: string;
	speed: {
		medianHours: number | null;
		p90Hours: number | null;
		tracked: number;
		waiting: number;
	};
	rows: AttentionRow[];
};

const ORDER_STATUS_LABELS: Record<CustomOrderStatus, string> = {
	pending: "Pending confirmation",
	preparing: "Preparing / Printing",
	ready_for_pickup: "Ready for store pickup",
	out_for_delivery: "Out for delivery",
	completed: "Completed",
};

function statusTone(status: CustomOrderStatus): "good" | "caution" | undefined {
	if (status === "completed") return "good";
	if (status === "pending" || status === "preparing") return "caution";
	return undefined;
}

function formatMoney(units: number): string {
	return `UGX ${Math.round(units).toLocaleString("en-US")}`;
}

function buildProductionSpec(order: CustomOrderRecord): string {
	const lines = [
		`ORDER ${order.id} — ${formatMoney(order.payment.totalUnits)} (${ORDER_STATUS_LABELS[order.status]})`,
		`Customer: ${order.customer.name} · ${order.customer.phone}${order.customer.email ? ` · ${order.customer.email}` : ""}`,
		`Order Channel: ${order.payment.label}${order.payment.promoCode ? ` · Promo ${order.payment.promoCode}` : ""}`,
		`Fulfillment: ${order.fulfillment === "pickup" ? "Store Pickup (Arua Park Plaza)" : "Driver GPS Delivery"}`,
	];
	if (order.deliveryAddress) {
		lines.push(
			`Address: ${order.deliveryAddress.street}${order.deliveryAddress.city ? `, ${order.deliveryAddress.city}` : ""}${order.deliveryAddress.landmark ? ` (${order.deliveryAddress.landmark})` : ""}`,
		);
	}
	if (order.driverLocation) {
		lines.push(`Driver Google Maps Pin: ${order.driverLocation.mapsUrl}`);
	}
	lines.push("Items:");
	for (const item of order.items) {
		const spec = item.customSpec;
		lines.push(`- ${item.title} x${item.quantity}${item.size ? ` (Size ${item.size})` : ""}`);
		if (spec) {
			if (spec.modeLabel) lines.push(`  Mode: ${spec.modeLabel}`);
			if (spec.teamName) lines.push(`  Team: ${spec.teamName}`);
			if (spec.playerName || spec.playerNumber) {
				lines.push(`  Back print: ${spec.playerName ?? ""} #${spec.playerNumber ?? ""}`);
			}
			if (spec.crestStyle) lines.push(`  Front crest: ${spec.crestStyle}`);
			if (spec.sponsorText) lines.push(`  Front sponsor: ${spec.sponsorText}`);
			if (spec.sleeveStyle) lines.push(`  Sleeve: ${spec.sleeveStyle}`);
			if (spec.patchLabel) lines.push(`  Sleeve patch: ${spec.patchLabel}`);
			if (spec.logoDataUrl) lines.push(`  [Custom Badge/Crest Uploaded]`);
			if (spec.sponsorLogoDataUrl) lines.push(`  [Custom Sponsor Logo Uploaded]`);
			if (spec.primaryColor) {
				lines.push(
					`  Colors: Primary ${spec.primaryColor}${spec.secondaryColor ? `, Secondary ${spec.secondaryColor}` : ""}${spec.collarColor ? `, Collar ${spec.collarColor}` : ""}`,
				);
			}
			if (spec.roster && spec.roster.length > 0) {
				lines.push(
					`  Squad Roster (${spec.roster.length}): ${spec.roster.map((p) => `#${p.number} ${p.name} (${p.size})`).join("; ")}`,
				);
			}
			if (spec.shoeModel) {
				lines.push(
					`  Footwear: ${spec.shoeModel} (${spec.shoeColorway ?? ""})${spec.charms?.length ? ` · Charms: ${spec.charms.join(", ")}` : ""}${spec.engraving ? ` · Plate: ${spec.engraving}` : ""}`,
				);
			}
			if (spec.notes) lines.push(`  Notes: ${spec.notes}`);
		}
	}
	return lines.join("\n");
}

function VictoryCustomOrdersPanel(props: {
	liveOrders?: CustomOrderRecord[];
	ordersError?: string | null;
}) {
	const [orders, setOrders] = useState<CustomOrderRecord[]>(props.liveOrders ?? []);
	const [loading, setLoading] = useState(!props.liveOrders);
	const [syncError, setSyncError] = useState<string | null>(props.ordersError ?? null);
	const [filter, setFilter] = useState<"all" | CustomOrderStatus>("all");
	const [search, setSearch] = useState("");
	const [copiedId, setCopiedId] = useState<string | null>(null);

	useEffect(() => {
		if (props.liveOrders !== undefined) {
			setOrders(props.liveOrders);
			setLoading(false);
		}
	}, [props.liveOrders]);

	useEffect(() => {
		if (props.ordersError !== undefined) {
			setSyncError(props.ordersError);
		}
	}, [props.ordersError]);

	const reload = useCallback(async () => {
		setLoading(true);
		setSyncError(null);
		try {
			const list = await fetchAllCustomOrders();
			setOrders(list);
		} catch (err) {
			setSyncError(err instanceof Error ? err.message : "Could not load orders.");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		if (props.liveOrders === undefined) {
			void reload();
		}
	}, [props.liveOrders, reload]);

	const handleStatusChange = async (id: string, status: CustomOrderStatus) => {
		setOrders((prev) => prev.map((entry) => (entry.id === id ? { ...entry, status } : entry)));
		await changeCustomOrderStatus(id, status);
	};

	const handleCopyText = (key: string, text: string) => {
		void navigator.clipboard?.writeText(text).then(() => {
			setCopiedId(key);
			setTimeout(() => setCopiedId((cur) => (cur === key ? null : cur)), 1800);
		});
	};

	const counts = {
		all: orders.length,
		pending: orders.filter((o) => o.status === "pending").length,
		preparing: orders.filter((o) => o.status === "preparing").length,
		ready_for_pickup: orders.filter((o) => o.status === "ready_for_pickup").length,
		out_for_delivery: orders.filter((o) => o.status === "out_for_delivery").length,
		completed: orders.filter((o) => o.status === "completed").length,
	};

	const needle = search.trim().toLowerCase();
	const filteredOrders = orders.filter((order) => {
		if (filter !== "all" && order.status !== filter) return false;
		if (!needle) return true;
		const hay = [
			order.id,
			order.customer.name,
			order.customer.phone,
			order.customer.email,
			order.payment.label,
			order.deliveryAddress?.street ?? "",
			...order.items.map((i) => i.title),
		]
			.join(" ")
			.toLowerCase();
		return hay.includes(needle);
	});

	return (
		<section className="ad-card">
			<div className="ad-row ad-between" style={{ marginBottom: 8 }}>
				<div className="ad-row" style={{ gap: 8 }}>
					<h2>Orders ({counts.all})</h2>
					{counts.pending > 0 ? (
						<span className="ad-badge" data-tone="caution">
							{counts.pending} pending
						</span>
					) : null}
				</div>
				<div className="ad-row" style={{ gap: 8 }}>
					<button
						type="button"
						className="ad-button ad-button-sm"
						data-kind="quiet"
						disabled={loading}
						onClick={() => void reload()}
					>
						{loading ? "Refreshing..." : "Refresh"}
					</button>
				</div>
			</div>

			{syncError ? (
				<p className="ad-status" data-tone="bad" role="alert" style={{ marginBottom: 10 }}>
					{syncError}
				</p>
			) : null}

			<div className="ad-row" style={{ gap: 6, marginTop: 10, marginBottom: 10 }}>
				{(
					[
						["all", `All (${counts.all})`],
						["pending", `Pending (${counts.pending})`],
						["preparing", `Preparing (${counts.preparing})`],
						["ready_for_pickup", `Pickup (${counts.ready_for_pickup})`],
						["out_for_delivery", `Out for Delivery (${counts.out_for_delivery})`],
						["completed", `Completed (${counts.completed})`],
					] as const
				).map(([key, label]) => (
					<button
						key={key}
						type="button"
						className="ad-button ad-button-sm"
						data-kind={filter === key ? undefined : "quiet"}
						aria-pressed={filter === key}
						style={{ minHeight: 34, fontSize: 13 }}
						onClick={() => setFilter(key)}
					>
						{label}
					</button>
				))}
			</div>

			<div style={{ marginBottom: 12 }}>
				<input
					type="search"
					className="ad-input"
					style={{ minHeight: 40, fontSize: 14 }}
					placeholder="Search name, phone, order ID, or item..."
					value={search}
					onChange={(e) => setSearch(e.target.value)}
					aria-label="Search customer orders"
				/>
			</div>

			{filteredOrders.length === 0 ? (
				<div className="ad-empty">
					{loading
						? "Loading orders..."
						: orders.length === 0
							? "No orders yet. Checkout orders appear here live."
							: "No orders match your filter."}
				</div>
			) : (
				<ul className="ad-orders">
					{filteredOrders.map((order) => (
						<li key={order.id} className="ad-order" style={{ flexDirection: "column", gap: 10 }}>
							<div className="ad-row ad-between" style={{ width: "100%", alignItems: "flex-start" }}>
								<div>
									<p className="ad-order-title">
										<strong>{order.customer.name}</strong> · {formatMoney(order.payment.totalUnits)} ·{" "}
										<span className="ad-mono">{order.id}</span>
									</p>
									<p className="ad-small">
										{new Date(order.createdAt).toLocaleString()} ·{" "}
										<a href={`tel:${order.customer.phone}`}>{order.customer.phone}</a>
										{order.customer.email ? ` · ${order.customer.email}` : ""}
									</p>
								</div>
								<div className="ad-row" style={{ gap: 8 }}>
									<span className="ad-badge" data-tone={statusTone(order.status)}>
										{ORDER_STATUS_LABELS[order.status]}
									</span>
									<select
										aria-label={`Order ${order.id} status`}
										className="ad-select"
										style={{ width: "auto", minHeight: 34, fontSize: 13 }}
										value={order.status}
										onChange={(event) =>
											void handleStatusChange(order.id, event.target.value as CustomOrderStatus)
										}
									>
										{Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
											<option key={value} value={value}>
												{label}
											</option>
										))}
									</select>
								</div>
							</div>

							<div className="ad-row" style={{ gap: 6, width: "100%" }}>
								{order.status === "pending" ? (
									<button
										type="button"
										className="ad-button ad-button-sm"
										data-kind="quiet"
										onClick={() => void handleStatusChange(order.id, "preparing")}
									>
										Start Preparing
									</button>
								) : null}
								{order.fulfillment === "pickup" && order.status !== "ready_for_pickup" && order.status !== "completed" ? (
									<button
										type="button"
										className="ad-button ad-button-sm"
										data-kind="quiet"
										onClick={() => void handleStatusChange(order.id, "ready_for_pickup")}
									>
										Ready for Pickup
									</button>
								) : null}
								{order.fulfillment === "delivery" && order.status !== "out_for_delivery" && order.status !== "completed" ? (
									<button
										type="button"
										className="ad-button ad-button-sm"
										data-kind="quiet"
										onClick={() => void handleStatusChange(order.id, "out_for_delivery")}
									>
										Dispatch Driver
									</button>
								) : null}
								{order.status !== "completed" ? (
									<button
										type="button"
										className="ad-button ad-button-sm"
										onClick={() => void handleStatusChange(order.id, "completed")}
									>
										Mark Completed
									</button>
								) : null}
								<button
									type="button"
									className="ad-button ad-button-sm"
									data-kind="quiet"
									onClick={() => handleCopyText(`spec-${order.id}`, buildProductionSpec(order))}
								>
									{copiedId === `spec-${order.id}` ? "Copied Spec!" : "Copy Production Spec"}
								</button>
							</div>

							<div
								style={{
									display: "grid",
									gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
									gap: 10,
									width: "100%",
									padding: 12,
									borderRadius: 10,
									background: "var(--ad-soft)",
									fontSize: 13,
								}}
							>
								<div>
									<strong>Payment:</strong> {order.payment.label}
									{order.payment.mobileNumber ? ` (${order.payment.mobileNumber})` : ""}
									{order.payment.promoCode ? ` · Promo ${order.payment.promoCode}` : ""}
									{order.payment.reference ? (
										<div className="ad-small ad-mono">Ref: {order.payment.reference}</div>
									) : null}
								</div>

								<div>
									<strong>Fulfillment:</strong>{" "}
									{order.fulfillment === "pickup" ? "Store Pickup" : "Driver Delivery"}
									{order.deliveryAddress ? (
										<div style={{ marginTop: 3 }}>
											{order.deliveryAddress.street}
											{order.deliveryAddress.city ? `, ${order.deliveryAddress.city}` : ""}
											{order.deliveryAddress.landmark
												? ` (Landmark: ${order.deliveryAddress.landmark})`
												: ""}
											{order.deliveryAddress.notes ? (
												<div className="ad-small">Driver note: {order.deliveryAddress.notes}</div>
											) : null}
										</div>
									) : null}
									{order.driverLocation ? (
										<div style={{ marginTop: 6 }}>
											<div className="ad-row" style={{ gap: 6 }}>
												<a
													href={order.driverLocation.mapsUrl}
													target="_blank"
													rel="noreferrer"
													className="ad-button ad-button-sm"
													style={{ minHeight: 32, fontSize: 12 }}
												>
													Open Google Maps ↗
												</a>
												<button
													type="button"
													className="ad-button ad-button-sm"
													data-kind="quiet"
													style={{ minHeight: 32, fontSize: 12 }}
													onClick={() =>
														handleCopyText(
															`map-${order.id}`,
															order.driverLocation?.mapsUrl ?? "",
														)
													}
												>
													{copiedId === `map-${order.id}` ? "Copied Pin!" : "Copy Maps Link"}
												</button>
											</div>
											<div className="ad-small ad-mono" style={{ marginTop: 4 }}>
												{order.driverLocation.lat.toFixed(6)}, {order.driverLocation.lng.toFixed(6)}
												{order.driverLocation.accuracy
													? ` (±${Math.round(order.driverLocation.accuracy)}m)`
													: ""}
											</div>
										</div>
									) : null}
								</div>
							</div>

							<div style={{ display: "grid", gap: 8, width: "100%" }}>
								{order.items.map((item) => {
									const spec = item.customSpec;
									return (
										<div
											key={item.planId}
											style={{
												display: "flex",
												gap: 12,
												alignItems: "flex-start",
												padding: "8px 10px",
												border: "1px solid var(--ad-line)",
												borderRadius: 8,
												fontSize: 13,
											}}
										>
											{item.image ? (
												<img
													src={item.image}
													alt=""
													className="ad-thumb"
													style={{ width: 48, height: 48, objectFit: "contain" }}
												/>
											) : null}
											<div style={{ flex: 1, minWidth: 0 }}>
												<div style={{ fontWeight: 600 }}>
													{item.title} × {item.quantity}
													{item.size ? ` · Size ${item.size}` : ""}
												</div>
												{item.detail ? <div className="ad-small">{item.detail}</div> : null}
												{spec ? (
													<div style={{ marginTop: 6, display: "grid", gap: 4, fontSize: 12 }}>
														<div>
															<strong>Mode:</strong> {spec.modeLabel}
															{spec.teamName ? ` · Club/Team: ${spec.teamName}` : ""}
															{spec.sleeveStyle ? ` · Sleeve: ${spec.sleeveStyle}` : ""}
															{spec.patchLabel ? ` · Patch: ${spec.patchLabel}` : ""}
															{spec.pattern ? ` · Pattern: ${spec.pattern}` : ""}
															{spec.crestStyle ? ` · Crest: ${spec.crestStyle}` : ""}
														</div>
														{spec.playerName || spec.playerNumber || spec.sponsorText ? (
															<div>
																{spec.playerName ? `Player Name: ${spec.playerName} · ` : ""}
																{spec.playerNumber ? `Number #: ${spec.playerNumber} · ` : ""}
																{spec.sponsorText ? `Sponsor: ${spec.sponsorText}` : ""}
															</div>
														) : null}
														{spec.roster && spec.roster.length > 0 ? (
															<div style={{ marginTop: 4 }}>
																<strong>Squad Roster ({spec.roster.length} players):</strong>
																<ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
																	{spec.roster.map((player, idx) => (
																		<li key={`${player.name}-${player.number}-${idx}`}>
																			#{player.number} {player.name} — Size {player.size}
																			{player.sleeve ? ` (${player.sleeve} sleeve)` : ""}
																		</li>
																	))}
																</ul>
															</div>
														) : null}
														{spec.shoeModel ? (
															<div>
																<strong>Footwear:</strong> {spec.shoeModel} ({spec.shoeColorway})
																{spec.charms && spec.charms.length > 0
																	? ` · Jewelry: ${spec.charms.join(", ")}`
																	: ""}
																{spec.engraving ? ` · Lace plate: "${spec.engraving}"` : ""}
															</div>
														) : null}
														{spec.notes ? (
															<div className="ad-small">Custom note: {spec.notes}</div>
														) : null}
														{(spec.logoDataUrl || spec.sponsorLogoDataUrl || spec.artworkDataUrl) && (
															<div className="ad-row" style={{ gap: 10, marginTop: 4, flexWrap: "wrap" }}>
																{spec.logoDataUrl ? (
																	<div>
																		<div className="ad-small">Uploaded Crest/Badge:</div>
																		<img
																			src={spec.logoDataUrl}
																			alt="Uploaded badge"
																			style={{
																				width: 56,
																				height: 56,
																				objectFit: "contain",
																				border: "1px solid var(--ad-line)",
																				borderRadius: 6,
																				background: "#fff",
																			}}
																		/>
																	</div>
																) : null}
																{spec.sponsorLogoDataUrl ? (
																	<div>
																		<div className="ad-small">Uploaded Sponsor Logo:</div>
																		<img
																			src={spec.sponsorLogoDataUrl}
																			alt="Uploaded sponsor logo"
																			style={{
																				width: 56,
																				height: 56,
																				objectFit: "contain",
																				border: "1px solid var(--ad-line)",
																				borderRadius: 6,
																				background: "#fff",
																			}}
																		/>
																	</div>
																) : null}
																{spec.artworkDataUrl ? (
																	<div>
																		<div className="ad-small">Uploaded Shoe Artwork:</div>
																		<img
																			src={spec.artworkDataUrl}
																			alt="Shoe artwork"
																			style={{
																				width: 56,
																				height: 56,
																				objectFit: "contain",
																				border: "1px solid var(--ad-line)",
																				borderRadius: 6,
																				background: "#fff",
																			}}
																		/>
																	</div>
																) : null}
															</div>
														)}
													</div>
												) : null}
											</div>
										</div>
									);
								})}
							</div>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

export type AttentionState = {
	report: AttentionReport | null;
	loading: boolean;
	error: string | null;
};

export function useAttention(_enabled = false): AttentionState & { load: () => Promise<void> } {
	const load = useCallback(async () => {}, []);
	return { report: null, loading: false, error: null, load };
}

export function OrdersTab(props: {
	attention: AttentionState;
	reload: () => Promise<void>;
	liveOrders?: CustomOrderRecord[];
	ordersError?: string | null;
}) {
	return (
		<VictoryCustomOrdersPanel
			liveOrders={props.liveOrders}
			ordersError={props.ordersError}
		/>
	);
}
