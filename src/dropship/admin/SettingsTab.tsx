import { useEffect, useState } from "react";
import {
	fetchSupabaseStoreSettings,
	loadStoreSettings,
	normalizeSocialUrl,
	type PromoCodeRule,
	saveSupabaseStoreSettings,
	type StoreSettings,
	type TeamDiscountTier,
} from "../../shop/store-settings";

export function SettingsTab() {
	const [settings, setSettings] = useState<StoreSettings>(() => loadStoreSettings());
	const [source, setSource] = useState<"supabase" | "local">("local");
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [status, setStatus] = useState<{ tone: "good" | "warn" | "bad"; text: string } | null>(null);

	// New promo code form
	const [newPromoCode, setNewPromoCode] = useState("");
	const [newPromoPercent, setNewPromoPercent] = useState("10");
	const [newPromoLabel, setNewPromoLabel] = useState("");

	// New team discount tier form
	const [newTierMin, setNewTierMin] = useState("15");
	const [newTierPercent, setNewTierPercent] = useState("12");

	useEffect(() => {
		let live = true;
		void fetchSupabaseStoreSettings().then((res) => {
			if (!live) return;
			setSettings(res.settings);
			setSource(res.source);
			if (res.error) {
				setStatus({ tone: "warn", text: res.error });
			}
			setLoading(false);
		});
		const onSync = () => setSettings(loadStoreSettings());
		window.addEventListener("victory:settings-update", onSync);
		return () => {
			live = false;
			window.removeEventListener("victory:settings-update", onSync);
		};
	}, []);

	const persist = async (next: StoreSettings, successLabel: string) => {
		setSaving(true);
		setStatus(null);
		setSettings(next);
		const res = await saveSupabaseStoreSettings(next);
		setSettings(res.settings);
		setSource(res.savedRemote ? "supabase" : "local");
		setStatus(
			res.savedRemote
				? { tone: "good", text: successLabel }
				: { tone: "warn", text: res.warning || "Saved locally only." },
		);
		setSaving(false);
	};

	const handleAddPromo = (e: React.FormEvent) => {
		e.preventDefault();
		const code = newPromoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
		const percent = Math.max(0, Math.min(90, Math.round(Number(newPromoPercent) || 0)));
		if (!code || percent <= 0) {
			setStatus({ tone: "bad", text: "Enter a valid promo code and percentage (1–90%)." });
			return;
		}
		const rule: PromoCodeRule = {
			id: `promo-${Date.now().toString(36)}`,
			code,
			percent,
			label: newPromoLabel.trim() || `${percent}% Off`,
			active: true,
		};
		const filtered = settings.promoCodes.filter((p) => p.code !== code);
		const next: StoreSettings = { ...settings, promoCodes: [...filtered, rule] };
		setNewPromoCode("");
		setNewPromoLabel("");
		void persist(next, `Promo code ${code} (${percent}% off) saved live.`);
	};

	const handleRemovePromo = (id: string) => {
		const next: StoreSettings = {
			...settings,
			promoCodes: settings.promoCodes.filter((p) => p.id !== id),
		};
		void persist(next, "Promo code removed.");
	};

	const handleTogglePromo = (id: string) => {
		const next: StoreSettings = {
			...settings,
			promoCodes: settings.promoCodes.map((p) =>
				p.id === id ? { ...p, active: !p.active } : p,
			),
		};
		void persist(next, "Promo code updated.");
	};

	const handleAddTier = (e: React.FormEvent) => {
		e.preventDefault();
		const minKits = Math.max(2, Math.min(200, Math.round(Number(newTierMin) || 0)));
		const percent = Math.max(1, Math.min(90, Math.round(Number(newTierPercent) || 0)));
		const tier: TeamDiscountTier = {
			id: `tier-${minKits}-${Date.now().toString(36)}`,
			minKits,
			percent,
		};
		const nextTiers = [...settings.teamTiers.filter((t) => t.minKits !== minKits), tier].sort(
			(a, b) => a.minKits - b.minKits,
		);
		const next: StoreSettings = {
			...settings,
			teamDiscountsEnabled: true,
			teamTiers: nextTiers,
		};
		void persist(next, `Team discount tier (${minKits}+ kits → ${percent}% off) saved.`);
	};

	const handleRemoveTier = (id: string) => {
		const nextTiers = settings.teamTiers.filter((t) => t.id !== id);
		const next: StoreSettings = {
			...settings,
			teamTiers: nextTiers,
			teamDiscountsEnabled: nextTiers.length > 0 ? settings.teamDiscountsEnabled : false,
		};
		void persist(next, "Team discount tier removed.");
	};

	const handleSaveAll = () => {
		const cleaned: StoreSettings = {
			...settings,
			instagramUrl: normalizeSocialUrl(settings.instagramUrl, "instagram"),
			tiktokUrl: normalizeSocialUrl(settings.tiktokUrl, "tiktok"),
		};
		void persist(cleaned, "All discounts and social links saved live to your storefront.");
	};

	const handleTurnOffAllDiscounts = () => {
		const next: StoreSettings = {
			...settings,
			welcomeDiscountEnabled: false,
			teamDiscountsEnabled: false,
			promoCodes: settings.promoCodes.map((p) => ({ ...p, active: false })),
		};
		void persist(next, "All discounts turned off across the storefront and checkout.");
	};

	return (
		<div style={{ display: "grid", gap: 16 }}>
			<div className="ad-card" style={{ display: "grid", gap: 12 }}>
				<div className="ad-row ad-between" style={{ gap: 10, flexWrap: "wrap" }}>
					<div>
						<h2 style={{ margin: 0, fontSize: 20 }}>Discounts &amp; Social Links</h2>
						<p className="ad-hint" style={{ marginTop: 4 }}>
							Control every discount shown on the store and update your Instagram &amp; TikTok links in real time.
						</p>
					</div>
					<div className="ad-row" style={{ gap: 8, flexWrap: "wrap" }}>
						<span className="ad-badge" data-tone={source === "supabase" ? "good" : "warn"}>
							{source === "supabase" ? "● Supabase Synced" : "Local Mode"}
						</span>
						<button
							type="button"
							className="ad-button ad-button-sm"
							data-kind="quiet"
							disabled={saving}
							onClick={handleTurnOffAllDiscounts}
						>
							Disable All Discounts
						</button>
						<button
							type="button"
							className="ad-button ad-button-sm"
							disabled={saving || loading}
							onClick={handleSaveAll}
						>
							{saving ? "Saving..." : "Save Changes"}
						</button>
					</div>
				</div>
				{status ? (
					<div className="ad-status" data-tone={status.tone} role="status">
						{status.text}
					</div>
				) : null}
			</div>

			{/* 1. Social Links (Instagram & TikTok) */}
			<div className="ad-card" style={{ display: "grid", gap: 14 }}>
				<div>
					<h3 style={{ margin: 0, fontSize: 16 }}>Instagram &amp; TikTok Links</h3>
					<p className="ad-hint" style={{ marginTop: 4 }}>
						Paste your full profile URL or just your handle (for example <code>@victorysportsug</code>). Leave blank to hide that link in the footer.
					</p>
				</div>
				<div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
					<div className="ad-field" style={{ margin: 0 }}>
						<label htmlFor="st-instagram">Instagram URL or @handle</label>
						<input
							id="st-instagram"
							type="text"
							className="ad-input"
							placeholder="https://www.instagram.com/yourhandle/"
							value={settings.instagramUrl}
							onChange={(e) => setSettings((prev) => ({ ...prev, instagramUrl: e.target.value }))}
						/>
						{settings.instagramUrl.trim() ? (
							<a
								href={normalizeSocialUrl(settings.instagramUrl, "instagram")}
								target="_blank"
								rel="noopener noreferrer"
								style={{ fontSize: 12, color: "#2236ff", fontWeight: 600, marginTop: 4, display: "inline-block" }}
							>
								Test Instagram link ↗
							</a>
						) : null}
					</div>
					<div className="ad-field" style={{ margin: 0 }}>
						<label htmlFor="st-tiktok">TikTok URL or @handle</label>
						<input
							id="st-tiktok"
							type="text"
							className="ad-input"
							placeholder="https://www.tiktok.com/@yourhandle"
							value={settings.tiktokUrl}
							onChange={(e) => setSettings((prev) => ({ ...prev, tiktokUrl: e.target.value }))}
						/>
						{settings.tiktokUrl.trim() ? (
							<a
								href={normalizeSocialUrl(settings.tiktokUrl, "tiktok")}
								target="_blank"
								rel="noopener noreferrer"
								style={{ fontSize: 12, color: "#2236ff", fontWeight: 600, marginTop: 4, display: "inline-block" }}
							>
								Test TikTok link ↗
							</a>
						) : null}
					</div>
				</div>
				<div>
					<button
						type="button"
						className="ad-button ad-button-sm"
						disabled={saving}
						onClick={handleSaveAll}
					>
						{saving ? "Updating..." : "Update Social Links"}
					</button>
				</div>
			</div>

			{/* 2. Welcome / First-Order Discount */}
			<div className="ad-card" style={{ display: "grid", gap: 12 }}>
				<div className="ad-row ad-between" style={{ gap: 10, flexWrap: "wrap" }}>
					<div>
						<h3 style={{ margin: 0, fontSize: 16 }}>Welcome / First-Order Discount</h3>
						<p className="ad-hint" style={{ marginTop: 4 }}>
							Shown in the announcement bar, home signup banner, account popup, and checkout. Turn off to remove it everywhere.
						</p>
					</div>
					<label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
						<input
							type="checkbox"
							checked={settings.welcomeDiscountEnabled}
							onChange={(e) =>
								setSettings((prev) => ({ ...prev, welcomeDiscountEnabled: e.target.checked }))
							}
						/>
						{settings.welcomeDiscountEnabled ? "Enabled" : "Off (Hidden)"}
					</label>
				</div>

				<div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, opacity: settings.welcomeDiscountEnabled ? 1 : 0.55 }}>
					<div className="ad-field" style={{ margin: 0 }}>
						<label htmlFor="st-welcome-code">Promo Code</label>
						<input
							id="st-welcome-code"
							className="ad-input"
							placeholder="WELCOME10"
							value={settings.welcomeCode}
							onChange={(e) =>
								setSettings((prev) => ({
									...prev,
									welcomeCode: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
								}))
							}
						/>
					</div>
					<div className="ad-field" style={{ margin: 0 }}>
						<label htmlFor="st-welcome-pct">Discount (%)</label>
						<input
							id="st-welcome-pct"
							type="number"
							min={0}
							max={90}
							className="ad-input"
							value={settings.welcomePercent}
							onChange={(e) =>
								setSettings((prev) => ({
									...prev,
									welcomePercent: Math.max(0, Math.min(90, Math.round(Number(e.target.value) || 0))),
								}))
							}
						/>
					</div>
				</div>
			</div>

			{/* 3. Custom Promo Codes */}
			<div className="ad-card" style={{ display: "grid", gap: 12 }}>
				<div>
					<h3 style={{ margin: 0, fontSize: 16 }}>Extra Promo Codes</h3>
					<p className="ad-hint" style={{ marginTop: 4 }}>
						Create seasonal or campaign codes buyers can apply at checkout, or delete them anytime.
					</p>
				</div>

				{settings.promoCodes.length === 0 ? (
					<p className="ad-hint" style={{ margin: 0 }}>No extra promo codes added yet.</p>
				) : (
					<div style={{ display: "grid", gap: 8 }}>
						{settings.promoCodes.map((rule) => (
							<div
								key={rule.id}
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									gap: 10,
									flexWrap: "wrap",
									padding: "10px 12px",
									border: "1px solid var(--ad-line)",
									borderRadius: 10,
									background: "#fff",
								}}
							>
								<div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
									<strong style={{ fontSize: 14, letterSpacing: "0.04em" }}>{rule.code}</strong>
									<span className="ad-badge" data-tone={rule.active ? "good" : undefined}>
										{rule.percent}% off
									</span>
									<span style={{ fontSize: 13, color: "var(--ad-muted)" }}>{rule.label}</span>
								</div>
								<div className="ad-row" style={{ gap: 6 }}>
									<button
										type="button"
										className="ad-button ad-button-sm"
										data-kind="quiet"
										onClick={() => handleTogglePromo(rule.id)}
									>
										{rule.active ? "Pause" : "Activate"}
									</button>
									<button
										type="button"
										className="ad-button ad-button-sm"
										data-kind="quiet"
										onClick={() => handleRemovePromo(rule.id)}
										style={{ color: "#b3261e" }}
									>
										Remove
									</button>
								</div>
							</div>
						))}
					</div>
				)}

				<form
					onSubmit={handleAddPromo}
					style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, alignItems: "end" }}
				>
					<div className="ad-field" style={{ margin: 0 }}>
						<label htmlFor="st-new-code">Code</label>
						<input
							id="st-new-code"
							className="ad-input"
							placeholder="MATCHDAY15"
							value={newPromoCode}
							onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
						/>
					</div>
					<div className="ad-field" style={{ margin: 0 }}>
						<label htmlFor="st-new-pct">% Off</label>
						<input
							id="st-new-pct"
							type="number"
							min={1}
							max={90}
							className="ad-input"
							value={newPromoPercent}
							onChange={(e) => setNewPromoPercent(e.target.value)}
						/>
					</div>
					<div className="ad-field" style={{ margin: 0 }}>
						<label htmlFor="st-new-label">Label (optional)</label>
						<input
							id="st-new-label"
							className="ad-input"
							placeholder="Weekend Drop"
							value={newPromoLabel}
							onChange={(e) => setNewPromoLabel(e.target.value)}
						/>
					</div>
					<button type="submit" className="ad-button ad-button-sm" disabled={saving}>
						+ Add Code
					</button>
				</form>
			</div>

			{/* 4. Team / Squad Bulk Discounts */}
			<div className="ad-card" style={{ display: "grid", gap: 12 }}>
				<div className="ad-row ad-between" style={{ gap: 10, flexWrap: "wrap" }}>
					<div>
						<h3 style={{ margin: 0, fontSize: 16 }}>Team &amp; Squad Bulk Discounts</h3>
						<p className="ad-hint" style={{ marginTop: 4 }}>
							Controls the discount stat on the Team banner and automatic bulk savings inside the Team Jersey customizer. Turn off to remove team discounts.
						</p>
					</div>
					<label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
						<input
							type="checkbox"
							checked={settings.teamDiscountsEnabled}
							onChange={(e) =>
								setSettings((prev) => ({ ...prev, teamDiscountsEnabled: e.target.checked }))
							}
						/>
						{settings.teamDiscountsEnabled ? "Enabled" : "Off (Hidden)"}
					</label>
				</div>

				{settings.teamTiers.length === 0 ? (
					<p className="ad-hint" style={{ margin: 0 }}>No team discount tiers set. Buyers pay full unit price.</p>
				) : (
					<div style={{ display: "grid", gap: 8, opacity: settings.teamDiscountsEnabled ? 1 : 0.55 }}>
						{settings.teamTiers.map((tier) => (
							<div
								key={tier.id}
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									padding: "10px 12px",
									border: "1px solid var(--ad-line)",
									borderRadius: 10,
									background: "#fff",
								}}
							>
								<span style={{ fontSize: 14 }}>
									<strong>{tier.minKits}+ kits</strong> →{" "}
									<span className="ad-badge" data-tone="good">
										{tier.percent}% off each kit
									</span>
								</span>
								<button
									type="button"
									className="ad-button ad-button-sm"
									data-kind="quiet"
									onClick={() => handleRemoveTier(tier.id)}
									style={{ color: "#b3261e" }}
								>
									Remove
								</button>
							</div>
						))}
					</div>
				)}

				<form
					onSubmit={handleAddTier}
					style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, alignItems: "end" }}
				>
					<div className="ad-field" style={{ margin: 0 }}>
						<label htmlFor="st-tier-min">Min Kits</label>
						<input
							id="st-tier-min"
							type="number"
							min={2}
							max={200}
							className="ad-input"
							value={newTierMin}
							onChange={(e) => setNewTierMin(e.target.value)}
						/>
					</div>
					<div className="ad-field" style={{ margin: 0 }}>
						<label htmlFor="st-tier-pct">Discount (%)</label>
						<input
							id="st-tier-pct"
							type="number"
							min={1}
							max={90}
							className="ad-input"
							value={newTierPercent}
							onChange={(e) => setNewTierPercent(e.target.value)}
						/>
					</div>
					<button type="submit" className="ad-button ad-button-sm" disabled={saving}>
						+ Add Tier
					</button>
				</form>
			</div>
		</div>
	);
}
