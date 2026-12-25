import { useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

export type PromoCodeRule = {
	id: string;
	code: string;
	percent: number;
	label: string;
	active: boolean;
};

export type TeamDiscountTier = {
	id: string;
	minKits: number;
	percent: number;
};

export type StoreSettings = {
	welcomeDiscountEnabled: boolean;
	welcomeCode: string;
	welcomePercent: number;
	promoCodes: PromoCodeRule[];
	teamDiscountsEnabled: boolean;
	teamTiers: TeamDiscountTier[];
	instagramUrl: string;
	tiktokUrl: string;
	updatedAt: string;
};

export const STORE_SETTINGS_STORAGE_KEY = "victory_store_settings_v1";
export const STORE_SETTINGS_EVENT = "victory:settings-update";

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
	welcomeDiscountEnabled: true,
	welcomeCode: "WELCOME10",
	welcomePercent: 10,
	promoCodes: [],
	teamDiscountsEnabled: true,
	teamTiers: [
		{ id: "tier-5", minKits: 5, percent: 5 },
		{ id: "tier-10", minKits: 10, percent: 10 },
		{ id: "tier-20", minKits: 20, percent: 15 },
	],
	instagramUrl: "",
	tiktokUrl: "",
	updatedAt: new Date(0).toISOString(),
};

type GlobalWithSettings = typeof globalThis & {
	__victoryStoreSettings?: StoreSettings;
};

export function normalizeSocialUrl(
	raw: string,
	platform: "instagram" | "tiktok",
): string {
	const value = (raw ?? "").trim();
	if (!value) return "";
	if (/^javascript:/i.test(value) || /^data:/i.test(value)) return "";

	if (/^https?:\/\//i.test(value)) {
		try {
			const u = new URL(value);
			if (u.protocol === "http:" || u.protocol === "https:") {
				return u.toString();
			}
			return "";
		} catch {
			return "";
		}
	}

	// Support entering just a handle like "@victorysportsug" or "victorysportsug"
	const handle = value
		.replace(/^@+/, "")
		.replace(/^\/+|\/+$/g, "")
		.replace(/\s+/g, "");
	if (!handle) return "";

	if (platform === "instagram") {
		if (/^(www\.)?instagram\.com\//i.test(handle)) {
			return `https://${handle}`;
		}
		return `https://www.instagram.com/${encodeURIComponent(handle)}/`;
	}
	if (/^(www\.)?tiktok\.com\//i.test(handle)) {
		return `https://${handle}`;
	}
	return `https://www.tiktok.com/@${encodeURIComponent(handle)}`;
}

function clampPercent(value: unknown, fallback = 0): number {
	const num = Number(value);
	if (!Number.isFinite(num)) return fallback;
	return Math.max(0, Math.min(90, Math.round(num)));
}

function sanitizeCode(value: unknown): string {
	return String(value ?? "")
		.trim()
		.toUpperCase()
		.replace(/[^A-Z0-9_-]/g, "")
		.slice(0, 24);
}

export function sanitizeStoreSettings(raw: Partial<StoreSettings> | null | undefined): StoreSettings {
	const src = raw && typeof raw === "object" ? raw : {};
	const promoCodes: PromoCodeRule[] = Array.isArray(src.promoCodes)
		? src.promoCodes
				.map((item, idx) => {
					const code = sanitizeCode(item?.code);
					const percent = clampPercent(item?.percent, 0);
					if (!code || percent <= 0) return null;
					return {
						id: String(item?.id || `promo-${code}-${idx}`),
						code,
						percent,
						label: String(item?.label || `${percent}% Off`).trim().slice(0, 60),
						active: item?.active !== false,
					};
				})
				.filter((entry): entry is PromoCodeRule => entry !== null)
		: [];

	const teamTiers: TeamDiscountTier[] = Array.isArray(src.teamTiers)
		? src.teamTiers
				.map((tier, idx) => {
					const minKits = Math.max(2, Math.min(200, Math.round(Number(tier?.minKits) || 5)));
					const percent = clampPercent(tier?.percent, 0);
					if (percent <= 0) return null;
					return {
						id: String(tier?.id || `tier-${minKits}-${idx}`),
						minKits,
						percent,
					};
				})
				.filter((entry): entry is TeamDiscountTier => entry !== null)
				.sort((a, b) => a.minKits - b.minKits)
		: [...DEFAULT_STORE_SETTINGS.teamTiers];

	const welcomePercent = clampPercent(
		src.welcomePercent,
		DEFAULT_STORE_SETTINGS.welcomePercent,
	);
	const welcomeCode =
		sanitizeCode(src.welcomeCode) || DEFAULT_STORE_SETTINGS.welcomeCode;

	return {
		welcomeDiscountEnabled:
			typeof src.welcomeDiscountEnabled === "boolean"
				? src.welcomeDiscountEnabled && welcomePercent > 0
				: DEFAULT_STORE_SETTINGS.welcomeDiscountEnabled,
		welcomeCode,
		welcomePercent,
		promoCodes,
		teamDiscountsEnabled:
			typeof src.teamDiscountsEnabled === "boolean"
				? src.teamDiscountsEnabled && teamTiers.length > 0
				: DEFAULT_STORE_SETTINGS.teamDiscountsEnabled,
		teamTiers,
		instagramUrl: normalizeSocialUrl(String(src.instagramUrl ?? ""), "instagram"),
		tiktokUrl: normalizeSocialUrl(String(src.tiktokUrl ?? ""), "tiktok"),
		updatedAt:
			typeof src.updatedAt === "string" && src.updatedAt
				? src.updatedAt
				: new Date().toISOString(),
	};
}

export function loadStoreSettings(): StoreSettings {
	const g = globalThis as GlobalWithSettings;
	if (g.__victoryStoreSettings) return g.__victoryStoreSettings;

	if (typeof window !== "undefined") {
		try {
			const raw = window.localStorage.getItem(STORE_SETTINGS_STORAGE_KEY);
			if (raw) {
				const parsed = sanitizeStoreSettings(JSON.parse(raw) as Partial<StoreSettings>);
				g.__victoryStoreSettings = parsed;
				return parsed;
			}
		} catch {
			// fallback to defaults
		}
	}
	return DEFAULT_STORE_SETTINGS;
}

export function setStoreSettingsCache(next: StoreSettings, emit = true): StoreSettings {
	const clean = sanitizeStoreSettings(next);
	const g = globalThis as GlobalWithSettings;
	g.__victoryStoreSettings = clean;
	if (typeof window !== "undefined") {
		try {
			window.localStorage.setItem(STORE_SETTINGS_STORAGE_KEY, JSON.stringify(clean));
		} catch {
			// ignore storage quota errors
		}
		if (emit) {
			window.dispatchEvent(new Event(STORE_SETTINGS_EVENT));
		}
	}
	return clean;
}

export async function fetchSupabaseStoreSettings(): Promise<{
	settings: StoreSettings;
	source: "supabase" | "local";
	error?: string;
}> {
	const local = loadStoreSettings();
	if (typeof window === "undefined" || !isSupabaseConfigured) {
		return { settings: local, source: "local" };
	}
	try {
		const { data, error } = await supabase
			.from("store_settings")
			.select("data, updated_at")
			.eq("id", "global")
			.maybeSingle();

		if (error) {
			const msg = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
			if (error.code === "42P01" || error.code === "PGRST205" || msg.includes("does not exist") || msg.includes("schema cache")) {
				return {
					settings: local,
					source: "local",
					error: "Run the store_settings SQL snippet in Supabase to sync discounts and social links across all devices.",
				};
			}
			return { settings: local, source: "local", error: error.message };
		}

		if (!data || !data.data || typeof data.data !== "object") {
			return { settings: local, source: "supabase" };
		}

		const hydrated = setStoreSettingsCache({
			...(data.data as Partial<StoreSettings>),
			updatedAt: typeof data.updated_at === "string" ? data.updated_at : new Date().toISOString(),
		} as StoreSettings);
		return { settings: hydrated, source: "supabase" };
	} catch (err) {
		return {
			settings: local,
			source: "local",
			error: err instanceof Error ? err.message : "Could not load settings from Supabase.",
		};
	}
}

export async function saveSupabaseStoreSettings(
	next: StoreSettings,
): Promise<{
	ok: true;
	settings: StoreSettings;
	savedRemote: boolean;
	warning?: string;
}> {
	const now = new Date().toISOString();
	const clean = setStoreSettingsCache({ ...next, updatedAt: now });

	if (!isSupabaseConfigured) {
		return {
			ok: true,
			settings: clean,
			savedRemote: false,
			warning: "Saved on this browser (Supabase is not configured in this environment).",
		};
	}

	try {
		const { error } = await supabase.from("store_settings").upsert(
			{
				id: "global",
				data: clean,
				updated_at: now,
			},
			{ onConflict: "id" },
		);

		if (error) {
			const msg = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
			if (error.code === "42P01" || error.code === "PGRST205" || msg.includes("does not exist") || msg.includes("schema cache")) {
				return {
					ok: true,
					settings: clean,
					savedRemote: false,
					warning: "Saved locally. Run the store_settings SQL snippet in Supabase so changes sync live to all visitors.",
				};
			}
			return {
				ok: true,
				settings: clean,
				savedRemote: false,
				warning: `Saved locally, but Supabase returned: ${error.message}`,
			};
		}
		return { ok: true, settings: clean, savedRemote: true };
	} catch (err) {
		return {
			ok: true,
			settings: clean,
			savedRemote: false,
			warning: err instanceof Error ? err.message : "Saved locally only.",
		};
	}
}

export function getActivePromoCodes(settings: StoreSettings): PromoCodeRule[] {
	const list: PromoCodeRule[] = [];
	if (settings.welcomeDiscountEnabled && settings.welcomeCode && settings.welcomePercent > 0) {
		list.push({
			id: "welcome",
			code: settings.welcomeCode.toUpperCase(),
			percent: settings.welcomePercent,
			label: `${settings.welcomePercent}% Welcome Off`,
			active: true,
		});
	}
	for (const rule of settings.promoCodes) {
		if (rule.active && rule.code && rule.percent > 0) {
			if (!list.some((item) => item.code === rule.code.toUpperCase())) {
				list.push({ ...rule, code: rule.code.toUpperCase() });
			}
		}
	}
	return list;
}

export function hasAnyActivePromo(settings: StoreSettings): boolean {
	return getActivePromoCodes(settings).length > 0;
}

export function resolveActivePromo(
	settings: StoreSettings,
	rawCode: string,
): PromoCodeRule | null {
	const target = sanitizeCode(rawCode);
	if (!target) return null;
	return getActivePromoCodes(settings).find((rule) => rule.code === target) ?? null;
}

export function getTeamDiscountPercent(settings: StoreSettings, kitQty: number): number {
	if (!settings.teamDiscountsEnabled || settings.teamTiers.length === 0) return 0;
	const sorted = [...settings.teamTiers].sort((a, b) => b.minKits - a.minKits);
	const matched = sorted.find((tier) => kitQty >= tier.minKits && tier.percent > 0);
	return matched ? matched.percent : 0;
}

export function getMaxTeamDiscountPercent(settings: StoreSettings): number {
	if (!settings.teamDiscountsEnabled || settings.teamTiers.length === 0) return 0;
	return settings.teamTiers.reduce((max, tier) => Math.max(max, tier.percent), 0);
}

export function useStoreSettings(): StoreSettings {
	const [settings, setSettings] = useState<StoreSettings>(() => loadStoreSettings());

	useEffect(() => {
		setSettings(loadStoreSettings());
		const sync = () => setSettings(loadStoreSettings());
		window.addEventListener(STORE_SETTINGS_EVENT, sync);
		window.addEventListener("storage", sync);
		return () => {
			window.removeEventListener(STORE_SETTINGS_EVENT, sync);
			window.removeEventListener("storage", sync);
		};
	}, []);

	return settings;
}
