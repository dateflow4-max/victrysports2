import { useCallback, useEffect, useRef, useState } from "react";
import { STORE_CONFIG } from "../../custom/store.config";
import { type CustomOrderRecord, subscribeAllCustomOrders } from "../../shop/custom-orders";
import { AddPieceTab } from "./AddPieceTab";
import { CategoriesTab } from "./CategoriesTab";
import { CustomersTab } from "./CustomersTab";
import { MoneyTab } from "./MoneyTab";
import { OrdersTab, useAttention } from "./OrdersTab";
import { SettingsTab } from "./SettingsTab";
import { SetupTab } from "./SetupTab";

const ALL_TABS = [
	{ id: "orders", label: "Orders" },
	{ id: "add", label: "Add & Stock" },
	{ id: "settings", label: "Discounts & Links" },
	{ id: "customers", label: "Customers" },
	{ id: "categories", label: "Categories" },
	{ id: "money", label: "Analytics" },
	{ id: "setup", label: "Supplier" },
] as const;
const TABS = ALL_TABS.filter((entry) => entry.id !== "setup" || STORE_CONFIG.cjOption);

type TabId = (typeof ALL_TABS)[number]["id"];

function isTab(value: string): value is TabId {
	return TABS.some((entry) => entry.id === value);
}

function playNotificationTone() {
	if (typeof window === "undefined") return;
	try {
		const AudioCtx =
			window.AudioContext ||
			(window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!AudioCtx) return;
		const ctx = new AudioCtx();
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		osc.type = "sine";
		osc.frequency.setValueAtTime(880, ctx.currentTime);
		gain.gain.setValueAtTime(0.08, ctx.currentTime);
		gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
		osc.connect(gain);
		gain.connect(ctx.destination);
		osc.start();
		osc.stop(ctx.currentTime + 0.34);
	} catch {
		// audio optional
	}
}

export function AdminHub() {
	const [tab, setTab] = useState<TabId>("orders");
	const [authReady, setAuthReady] = useState(false);
	const [authError, setAuthError] = useState<string | null>(null);
	const [shaking, setShaking] = useState(false);
	const shakeTimerRef = useRef<number | null>(null);

	// Direct passcode access — hydrated inside useEffect to prevent SSR mismatch (#418)
	const [passcode, setPasscode] = useState("");
	const [passUnlocked, setPassUnlocked] = useState(false);

	// Real-time orders & notification state
	const [liveOrders, setLiveOrders] = useState<CustomOrderRecord[]>([]);
	const [ordersSyncError, setOrdersSyncError] = useState<string | null>(null);
	const [alertsEnabled, setAlertsEnabled] = useState(false);
	const [newOrderToast, setNewOrderToast] = useState<CustomOrderRecord | null>(null);
	const knownIdsRef = useRef<Set<string> | null>(null);

	const attention = useAttention(STORE_CONFIG.cjOption);
	const whopWaiting = STORE_CONFIG.cjOption ? (attention.report?.rows.length ?? 0) : 0;
	const late = STORE_CONFIG.cjOption
		? (attention.report?.rows.filter((row) => row.late).length ?? 0)
		: 0;
	const pendingOrders = liveOrders.filter((o) => o.status === "pending");
	const totalWaiting = pendingOrders.length + whopWaiting;

	useEffect(() => {
		const wanted = window.location.hash.replace(/^#/, "");
		if (isTab(wanted)) setTab(wanted);
		setPassUnlocked(window.localStorage.getItem("victory_admin_passcode") === "ryan");
		if (typeof Notification !== "undefined" && Notification.permission === "granted") {
			setAlertsEnabled(window.localStorage.getItem("victory_admin_alerts") !== "0");
		}
		setAuthReady(true);
	}, []);

	useEffect(() => {
		if (!passUnlocked) return;
		const unsub = subscribeAllCustomOrders(
			(nextOrders) => {
				setOrdersSyncError(null);
				setLiveOrders(nextOrders);
				const prevSet = knownIdsRef.current;
				const nextSet = new Set(nextOrders.map((o) => o.id));
				if (prevSet !== null) {
					const fresh = nextOrders.find((o) => !prevSet.has(o.id) && o.status === "pending");
					if (fresh) {
						setNewOrderToast(fresh);
						if (alertsEnabled) {
							playNotificationTone();
							if (typeof Notification !== "undefined" && Notification.permission === "granted") {
								try {
									new Notification(`New Order ${fresh.id}`, {
										body: `${fresh.customer.name} · UGX ${Math.round(fresh.payment.totalUnits).toLocaleString("en-US")}`,
										icon: "/brand/logo.png",
									});
								} catch {
									// browser blocked background notification
								}
							}
						}
					}
				}
				knownIdsRef.current = nextSet;
			},
			(err) => {
				setOrdersSyncError(err);
			},
		);
		return () => unsub();
	}, [passUnlocked, alertsEnabled]);

	const toggleAlerts = useCallback(async () => {
		if (alertsEnabled) {
			setAlertsEnabled(false);
			try {
				window.localStorage.setItem("victory_admin_alerts", "0");
			} catch {}
			return;
		}
		if (typeof Notification !== "undefined" && Notification.permission !== "granted") {
			const perm = await Notification.requestPermission().catch(() => "denied" as NotificationPermission);
			if (perm !== "granted") {
				setAlertsEnabled(true);
				playNotificationTone();
				return;
			}
		}
		setAlertsEnabled(true);
		try {
			window.localStorage.setItem("victory_admin_alerts", "1");
		} catch {}
		playNotificationTone();
	}, [alertsEnabled]);

	const handlePasscodeSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		const clean = passcode.trim().toLowerCase();
		if (clean === "ryan") {
			if (typeof window !== "undefined") {
				window.localStorage.setItem("victory_admin_passcode", "ryan");
			}
			setPassUnlocked(true);
			setAuthError(null);
			setShaking(false);
		} else {
			setAuthError("Incorrect password. Please try again.");
			setShaking(false);
			if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
			window.requestAnimationFrame(() => {
				setShaking(true);
				shakeTimerRef.current = window.setTimeout(() => setShaking(false), 480);
			});
		}
	};

	const handleLock = () => {
		if (typeof window !== "undefined") {
			window.localStorage.removeItem("victory_admin_passcode");
		}
		knownIdsRef.current = null;
		setPassUnlocked(false);
		setPasscode("");
	};

	const choose = (id: TabId) => {
		setTab(id);
		if (id === "orders") setNewOrderToast(null);
		try {
			window.history.replaceState(window.history.state, "", `#${id}`);
		} catch {
			// The tab still changes.
		}
	};

	if (!authReady) {
		return (
			<div className="ad-card">
				<h2>Loading admin...</h2>
			</div>
		);
	}

	if (!passUnlocked) {
		return (
			<div
				className={`ad-card${shaking ? " ad-shake" : ""}`}
				style={{ maxWidth: 420, margin: "32px auto", padding: "26px 22px" }}
			>
				<h2 style={{ fontSize: 22, marginBottom: 6 }}>Store Admin</h2>
				<p className="ad-hint" style={{ marginBottom: 18 }}>
					Enter password to manage orders, stock &amp; analytics.
				</p>

				{authError ? (
					<p className="ad-status" data-tone="bad" role="alert" style={{ marginBottom: 14 }}>
						{authError}
					</p>
				) : null}

				<form onSubmit={handlePasscodeSubmit} style={{ display: "grid", gap: 12 }}>
					<div className="ad-field" style={{ margin: 0 }}>
						<label htmlFor="admin-passcode">Password</label>
						<input
							id="admin-passcode"
							type="password"
							className="ad-input"
							required
							autoFocus
							placeholder="Enter password..."
							value={passcode}
							onChange={(e) => setPasscode(e.target.value)}
						/>
					</div>
					<button type="submit" className="ad-button">
						Unlock →
					</button>
				</form>
			</div>
		);
	}

	return (
		<>
			<div
				className="ad-row ad-between"
				style={{
					marginBottom: 14,
					padding: "10px 14px",
					borderRadius: 12,
					border: "1px solid var(--ad-line)",
					background: "#ffffff",
					fontSize: 13,
				}}
			>
				<div className="ad-row" style={{ gap: 8 }}>
					<span className="ad-badge" data-tone="good">● Database Connected</span>
					<span>
						<strong>{pendingOrders.length}</strong> pending
					</span>
				</div>
				<div className="ad-row" style={{ gap: 8 }}>
					<button
						type="button"
						className="ad-button ad-button-sm"
						data-kind={alertsEnabled ? undefined : "quiet"}
						onClick={() => void toggleAlerts()}
					>
						{alertsEnabled ? "🔔 Alerts On" : "🔕 Enable Alerts"}
					</button>
					<button
						type="button"
						className="ad-button ad-button-sm"
						data-kind="quiet"
						onClick={handleLock}
					>
						Lock
					</button>
				</div>
			</div>

			{newOrderToast ? (
				<div className="ad-alert-strip" role="status">
					<span>
						🔔 New Order <strong>{newOrderToast.id}</strong> — {newOrderToast.customer.name} (UGX{" "}
						{Math.round(newOrderToast.payment.totalUnits).toLocaleString("en-US")})
					</span>
					<div className="ad-row" style={{ gap: 6 }}>
						<button
							type="button"
							className="ad-button ad-button-sm"
							onClick={() => choose("orders")}
						>
							Open Orders
						</button>
						<button
							type="button"
							className="ad-button ad-button-sm"
							data-kind="quiet"
							onClick={() => setNewOrderToast(null)}
						>
							Dismiss
						</button>
					</div>
				</div>
			) : pendingOrders.length > 0 && tab !== "orders" ? (
				<div className="ad-alert-strip">
					<span>🔔 {pendingOrders.length} pending {pendingOrders.length === 1 ? "order needs" : "orders need"} action</span>
					<button type="button" className="ad-button ad-button-sm" onClick={() => choose("orders")}>
						View Orders →
					</button>
				</div>
			) : null}

			<div className="ad-tabs" role="tablist" aria-label="Hub">
				{TABS.map((entry) => (
					<button
						key={entry.id}
						type="button"
						role="tab"
						id={`ad-tab-${entry.id}`}
						aria-selected={entry.id === tab}
						aria-controls={`ad-panel-${entry.id}`}
						className="ad-tab"
						onClick={() => choose(entry.id)}
					>
						{entry.label}
						{entry.id === "orders" && totalWaiting > 0 ? (
							<span className="ad-count" data-tone={late > 0 || pendingOrders.length > 0 ? "bad" : undefined}>
								{totalWaiting}
								<span className="ad-visually-hidden"> waiting</span>
							</span>
						) : null}
					</button>
				))}
			</div>
			<div role="tabpanel" id={`ad-panel-${tab}`} aria-labelledby={`ad-tab-${tab}`} className="ad-panel">
				{tab === "setup" ? <SetupTab openOrders={() => choose("orders")} /> : null}
				{tab === "orders" ? (
					<OrdersTab
						attention={attention}
						reload={attention.load}
						liveOrders={liveOrders}
						ordersError={ordersSyncError}
					/>
				) : null}
				{tab === "money" ? <MoneyTab liveOrders={liveOrders} /> : null}
				{tab === "add" ? <AddPieceTab /> : null}
				{tab === "settings" ? <SettingsTab /> : null}
				{tab === "customers" ? <CustomersTab /> : null}
				{tab === "categories" ? <CategoriesTab /> : null}
			</div>
		</>
	);
}
