import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { DEFAULT_GALLERY_PHOTOS, type GalleryPhoto } from "../custom/store-profile";
import { DEFAULT_CATEGORIES, type StoreCategory } from "./categories";
import {
	type CustomOrderRecord,
	type CustomOrderStatus,
	readLocalOrders,
} from "./custom-orders";
import { type CustomPieceInput, type ShoeColorwayInput, starterPiecesAsInputs } from "./dev-catalog";
import {
	DEFAULT_STORE_SETTINGS,
	setStoreSettingsCache,
	type StoreSettings,
} from "./store-settings";

export type SupabasePieceRow = {
	slug: string;
	title: string;
	category: string;
	era?: string;
	condition?: string;
	size?: string;
	pit_to_pit?: string;
	length?: string;
	waist?: string;
	inseam?: string;
	price_ugx: number;
	sold: boolean;
	stock_count?: number;
	description?: string;
	photos: string[];
	show_on_rack?: boolean;
	customizable?: boolean;
	team_eligible?: boolean;
	colorways?: ShoeColorwayInput[];
	hidden?: boolean;
	sort?: number;
	created_at?: string;
	updated_at?: string;
};

export function rowToCustomPiece(data: SupabasePieceRow): CustomPieceInput {
	const photos = Array.isArray(data.photos) && data.photos.length > 0
		? data.photos
		: ["/catalog/racing-stripe-football-jersey-front.webp"];
	const cat = data.category || "jersey";
	return {
		slug: data.slug,
		title: data.title,
		category: cat,
		showOnRack:
			typeof data.show_on_rack === "boolean"
				? data.show_on_rack
				: cat !== "gear" && cat !== "footwear",
		customizable:
			typeof data.customizable === "boolean"
				? data.customizable
				: cat !== "gear" && cat !== "footwear",
		teamEligible:
			typeof data.team_eligible === "boolean"
				? data.team_eligible
				: cat === "jersey",
		...(Array.isArray(data.colorways) ? { colorways: data.colorways } : {}),
		hidden: Boolean(data.hidden),
		era: data.era ?? "Y2K",
		condition: data.condition ?? "9/10",
		size: data.size ?? "L",
		pitToPit: data.pit_to_pit ?? "",
		length: data.length ?? "",
		waist: data.waist,
		inseam: data.inseam,
		price: typeof data.price_ugx === "number" ? data.price_ugx : 100000,
		sold: Boolean(data.sold) || data.stock_count === 0,
		stockCount:
			typeof data.stock_count === "number" && Number.isFinite(data.stock_count)
				? Math.max(0, Math.floor(data.stock_count))
				: data.sold
					? 0
					: 10,
		description: data.description ?? data.title,
		photoUrl: photos[0] ?? "",
		photos,
	};
}

export async function fetchSupabasePieces(): Promise<CustomPieceInput[]> {
	if (typeof window === "undefined") return [];
	if (!isSupabaseConfigured) {
		return starterPiecesAsInputs();
	}
	try {
		const { data, error } = await supabase
			.from("pieces")
			.select("*")
			.eq("hidden", false)
			.order("sort", { ascending: true })
			.limit(120);

		if (error) throw error;
		return (data || []).map((row) => rowToCustomPiece(row as SupabasePieceRow));
	} catch (err) {
		console.warn("Supabase fetchPieces error:", err);
		return starterPiecesAsInputs();
	}
}

export async function upsertSupabasePiece(
	piece: CustomPieceInput,
	sortIndex = 5,
): Promise<void> {
	if (!isSupabaseConfigured) return;
	const slug = piece.slug.trim();
	const photos = (piece.photos && piece.photos.length > 0 ? piece.photos : [piece.photoUrl])
		.map((s) => s.trim())
		.filter(Boolean)
		.slice(0, 8);

	const rawCat = (piece.category ?? "jersey")
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9_-]/g, "_")
		.slice(0, 40);
	const validCat = rawCat || "jersey";

	const resolvedStock =
		typeof piece.stockCount === "number" && Number.isFinite(piece.stockCount)
			? Math.max(0, Math.floor(piece.stockCount))
			: piece.sold
				? 0
				: 10;

	const payload: Record<string, unknown> = {
		slug,
		title: piece.title.trim().slice(0, 140),
		category: validCat,
		show_on_rack:
			typeof piece.showOnRack === "boolean"
				? piece.showOnRack
				: validCat !== "gear" && validCat !== "footwear",
		hidden: Boolean(piece.hidden),
		era: (piece.era || "Y2K").slice(0, 40),
		condition: (piece.condition || "9/10").slice(0, 80),
		size: (piece.size || "L").slice(0, 40),
		price_ugx: Math.max(0, Math.round(Number(piece.price) || 0)),
		sold: Boolean(piece.sold) || resolvedStock === 0,
		stock_count: resolvedStock,
		description: (piece.description || piece.title).slice(0, 2000),
		photos,
		sort: sortIndex,
		updated_at: new Date().toISOString(),
	};

	if (piece.pitToPit) payload.pit_to_pit = piece.pitToPit.slice(0, 20);
	if (piece.length) payload.length = piece.length.slice(0, 20);
	if (piece.waist) payload.waist = piece.waist.slice(0, 20);
	if (piece.inseam) payload.inseam = piece.inseam.slice(0, 20);
	payload.customizable =
		typeof piece.customizable === "boolean"
			? piece.customizable
			: validCat !== "gear" && validCat !== "footwear";
	payload.team_eligible =
		typeof piece.teamEligible === "boolean"
			? piece.teamEligible
			: validCat === "jersey";
	if (Array.isArray(piece.colorways) && piece.colorways.length > 0) {
		payload.colorways = piece.colorways;
	}

	const { error } = await supabase.from("pieces").upsert(payload, { onConflict: "slug" });
	if (error) {
		const msg = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
		if (
			error.code === "PGRST204" ||
			error.code === "42703" ||
			msg.includes("customizable") ||
			msg.includes("team_eligible") ||
			msg.includes("colorways") ||
			msg.includes("stock_count") ||
			msg.includes("schema cache")
		) {
			const fallbackPayload = { ...payload };
			delete fallbackPayload.customizable;
			delete fallbackPayload.team_eligible;
			delete fallbackPayload.colorways;
			delete fallbackPayload.stock_count;
			const { error: fallbackError } = await supabase
				.from("pieces")
				.upsert(fallbackPayload, { onConflict: "slug" });
			if (fallbackError) throw fallbackError;
			return;
		}
		throw error;
	}
}

export async function toggleSupabasePieceSold(
	slug: string,
	sold: boolean,
): Promise<void> {
	if (!isSupabaseConfigured) return;
	const { error } = await supabase
		.from("pieces")
		.update({ sold, updated_at: new Date().toISOString() })
		.eq("slug", slug);
	if (error) throw error;
}

export async function updateSupabasePieceStock(
	slug: string,
	stockCount: number,
	sold?: boolean,
): Promise<void> {
	if (!isSupabaseConfigured) return;
	const safeStock = Math.max(0, Math.floor(stockCount));
	const nextSold = typeof sold === "boolean" ? sold : safeStock === 0;
	const { error } = await supabase
		.from("pieces")
		.update({
			stock_count: safeStock,
			sold: nextSold,
			updated_at: new Date().toISOString(),
		})
		.eq("slug", slug);
	if (error) {
		const msg = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
		if (error.code === "PGRST204" || error.code === "42703" || msg.includes("stock_count")) {
			// Fallback: persist sold flag even before stock_count column is added in Supabase SQL
			await toggleSupabasePieceSold(slug, nextSold);
			return;
		}
		throw error;
	}
}

export async function decrementSupabaseStockForOrder(order: CustomOrderRecord): Promise<void> {
	if (!isSupabaseConfigured || !Array.isArray(order.items)) return;
	for (const item of order.items) {
		const slug = (item.slug || "").trim() || item.planId.replace(/^dev-/, "").replace(/-\d+$/, "");
		if (!slug || slug.startsWith("footwear-")) continue;
		const qty = Math.max(1, Math.floor(item.quantity || 1));
		try {
			const { data, error } = await supabase
				.from("pieces")
				.select("slug, stock_count, sold")
				.eq("slug", slug)
				.single();
			if (error || !data) continue;
			const current =
				typeof data.stock_count === "number" && Number.isFinite(data.stock_count)
					? data.stock_count
					: data.sold
						? 0
						: 10;
			const nextStock = Math.max(0, current - qty);
			await updateSupabasePieceStock(slug, nextStock, nextStock === 0);
		} catch {
			// Skip silently if piece isn't in Supabase yet or column missing
		}
	}
}

export async function toggleSupabasePieceRack(
	slug: string,
	showOnRack: boolean,
): Promise<void> {
	if (!isSupabaseConfigured) return;
	const { error } = await supabase
		.from("pieces")
		.update({ show_on_rack: showOnRack, updated_at: new Date().toISOString() })
		.eq("slug", slug);
	if (error) throw error;
}

export async function toggleSupabasePieceTeamEligible(
	slug: string,
	teamEligible: boolean,
): Promise<void> {
	if (!isSupabaseConfigured) return;
	const { error } = await supabase
		.from("pieces")
		.update({ team_eligible: teamEligible, updated_at: new Date().toISOString() })
		.eq("slug", slug);
	if (error) {
		const msg = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
		if (
			error.code === "PGRST204" ||
			error.code === "42703" ||
			msg.includes("team_eligible") ||
			msg.includes("schema cache")
		) {
			// Column not added in Supabase SQL yet; local override still applies cleanly
			return;
		}
		throw error;
	}
}

export async function deleteSupabasePiece(slug: string): Promise<void> {
	if (!isSupabaseConfigured) return;
	const { error } = await supabase.from("pieces").delete().eq("slug", slug);
	if (error) throw error;
}

export async function hideSupabasePiece(
	slug: string,
	fallbackPiece?: CustomPieceInput,
): Promise<void> {
	if (!isSupabaseConfigured) return;
	const { error } = await supabase
		.from("pieces")
		.update({ hidden: true, updated_at: new Date().toISOString() })
		.eq("slug", slug);
	if (error && fallbackPiece) {
		await upsertSupabasePiece({ ...fallbackPiece, hidden: true }, 999);
	}
}

export async function fetchSupabaseCategories(): Promise<StoreCategory[]> {
	if (typeof window === "undefined") return [];
	if (!isSupabaseConfigured) {
		return DEFAULT_CATEGORIES;
	}
	try {
		const { data, error } = await supabase
			.from("categories")
			.select("*")
			.order("sort", { ascending: true })
			.limit(100);
		if (error) throw error;
		return (data || []).map((row) => ({
			id: String(row.id),
			label: String(row.label),
			isDefault: Boolean(row.is_default),
		}));
	} catch (err) {
		console.warn("Supabase fetchCategories error:", err);
		return DEFAULT_CATEGORIES;
	}
}

export async function upsertSupabaseCategory(
	category: StoreCategory,
	sortIndex = 50,
): Promise<void> {
	if (!isSupabaseConfigured) return;
	const cleanId = category.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 50);
	if (!cleanId) return;
	const { error } = await supabase.from("categories").upsert(
		{
			id: cleanId,
			label: category.label.trim().slice(0, 60),
			is_default: Boolean(category.isDefault),
			sort: sortIndex,
		},
		{ onConflict: "id" },
	);
	if (error) throw error;
}

export async function deleteSupabaseCategory(id: string): Promise<void> {
	if (!isSupabaseConfigured) return;
	const { error } = await supabase.from("categories").delete().eq("id", id);
	if (error) throw error;
}

export async function fetchSupabaseGallery(): Promise<GalleryPhoto[]> {
	if (typeof window === "undefined") return [];
	if (!isSupabaseConfigured) {
		return DEFAULT_GALLERY_PHOTOS;
	}
	try {
		const { data, error } = await supabase
			.from("gallery")
			.select("*")
			.order("created_at", { ascending: false })
			.limit(60);
		if (error) throw error;
		return (data || []).map((row) => ({
			id: String(row.id),
			title: String(row.title),
			caption: String(row.caption),
			src: String(row.src),
			area: String(row.area || "Showroom Upload"),
		}));
	} catch (err) {
		console.warn("Supabase fetchGallery error:", err);
		return DEFAULT_GALLERY_PHOTOS;
	}
}

export async function addSupabaseGalleryPhoto(photo: GalleryPhoto): Promise<void> {
	if (!isSupabaseConfigured) return;
	const { error } = await supabase.from("gallery").upsert(
		{
			id: photo.id,
			title: photo.title.slice(0, 120),
			caption: photo.caption.slice(0, 240),
			area: photo.area || "Showroom Upload",
			src: photo.src,
		},
		{ onConflict: "id" },
	);
	if (error) throw error;
}

export async function deleteSupabaseGalleryPhoto(id: string): Promise<void> {
	if (!isSupabaseConfigured) return;
	const { error } = await supabase.from("gallery").delete().eq("id", id);
	if (error) throw error;
}

export async function createSupabaseOrder(order: CustomOrderRecord): Promise<void> {
	if (!isSupabaseConfigured) return;
	const cleanItems = order.items.slice(0, 50).map((item) => ({
		planId: item.planId,
		title: item.title,
		quantity: item.quantity,
		size: item.size ?? "",
		detail: item.detail ?? "",
		priceUgx: item.shown ? Math.round(item.shown.units) : 0,
		image: item.image && item.image.length < 400 ? item.image : "",
		...(item.customSpec ? { customSpec: item.customSpec } : {}),
	}));

	const payload: Record<string, unknown> = {
		id: order.id,
		status: "pending",
		customer_name: order.customer.name.trim().slice(0, 120) || "Customer",
		customer_phone: order.customer.phone.trim().slice(0, 40) || "000",
		customer_email: order.customer.email ? order.customer.email.slice(0, 160) : null,
		fulfillment: order.fulfillment,
		total_ugx: Math.max(0, Math.round(order.payment.totalUnits)),
		currency: "ugx",
		items: cleanItems,
		delivery_street: order.deliveryAddress?.street ? order.deliveryAddress.street.slice(0, 240) : null,
		delivery_city: order.deliveryAddress?.city ? order.deliveryAddress.city.slice(0, 120) : null,
		delivery_landmark: order.deliveryAddress?.landmark ? order.deliveryAddress.landmark.slice(0, 160) : null,
		delivery_notes: order.deliveryAddress?.notes ? order.deliveryAddress.notes.slice(0, 500) : null,
		maps_url: order.driverLocation?.mapsUrl ? order.driverLocation.mapsUrl.slice(0, 400) : null,
		lat: typeof order.driverLocation?.lat === "number" ? order.driverLocation.lat : null,
		lng: typeof order.driverLocation?.lng === "number" ? order.driverLocation.lng : null,
		promo_code: order.payment.promoCode ? order.payment.promoCode.slice(0, 40) : null,
		created_at: new Date().toISOString(),
		updated_at: new Date().toISOString(),
	};

	const { error } = await supabase.from("orders").upsert(payload, { onConflict: "id" });
	if (error) throw error;
}

function rawToOrderRecord(id: string, raw: Record<string, unknown>): CustomOrderRecord {
	const items = Array.isArray(raw.items)
		? (raw.items as Array<Record<string, unknown>>).map((it) => ({
				planId: String(it.planId ?? ""),
				title: String(it.title ?? "Item"),
				quantity: Number(it.quantity ?? 1),
				size: typeof it.size === "string" && it.size ? it.size : undefined,
				detail: typeof it.detail === "string" && it.detail ? it.detail : undefined,
				image: typeof it.image === "string" && it.image ? it.image : undefined,
				customSpec:
					it.customSpec && typeof it.customSpec === "object"
						? (it.customSpec as CustomOrderRecord["items"][number]["customSpec"])
						: undefined,
				shown: {
					units: Number(it.priceUgx ?? 0),
					money: { currency: "ugx", decimals: 0, displayDecimals: 0 },
				},
			}))
		: [];
	return {
		id: String(raw.id ?? id),
		createdAt: String(raw.created_at ?? new Date().toISOString()),
		status: (raw.status as CustomOrderStatus) ?? "pending",
		customer: {
			name: String(raw.customer_name ?? ""),
			email: String(raw.customer_email ?? ""),
			phone: String(raw.customer_phone ?? ""),
		},
		fulfillment: raw.fulfillment === "pickup" ? "pickup" : "delivery",
		...(raw.delivery_street
			? {
					deliveryAddress: {
						street: String(raw.delivery_street),
						city: String(raw.delivery_city ?? ""),
						landmark: typeof raw.delivery_landmark === "string" ? raw.delivery_landmark : undefined,
						notes: typeof raw.delivery_notes === "string" ? raw.delivery_notes : undefined,
					},
				}
			: {}),
		...(raw.maps_url
			? {
					driverLocation: {
						lat: Number(raw.lat ?? 0),
						lng: Number(raw.lng ?? 0),
						mapsUrl: String(raw.maps_url),
						capturedAt: String(raw.created_at ?? new Date().toISOString()),
					},
				}
			: {}),
		payment: {
			method: "cash",
			label: "WhatsApp Order",
			totalUnits: Number(raw.total_ugx ?? 0),
			currency: "ugx",
			promoCode: typeof raw.promo_code === "string" ? raw.promo_code : undefined,
		},
		items,
	};
}

export async function fetchSupabaseOrderById(id: string): Promise<CustomOrderRecord | null> {
	if (typeof window === "undefined") return null;
	const cleanId = id.trim().toUpperCase();
	if (!cleanId) return null;
	if (!isSupabaseConfigured) {
		return readLocalOrders().find((o) => o.id.toUpperCase() === cleanId) ?? null;
	}
	const { data, error } = await supabase.from("orders").select("*").eq("id", cleanId).single();
	if (error || !data) return null;
	return rawToOrderRecord(data.id, data);
}

export async function fetchSupabaseOrders(): Promise<CustomOrderRecord[]> {
	if (typeof window === "undefined") return [];
	if (!isSupabaseConfigured) {
		return readLocalOrders();
	}
	try {
		const { data, error } = await supabase
			.from("orders")
			.select("*")
			.order("created_at", { ascending: false })
			.limit(100);
		if (error) throw error;
		return (data || []).map((row) => rawToOrderRecord(row.id, row));
	} catch (err) {
		console.warn("Supabase fetchOrders error:", err);
		return readLocalOrders();
	}
}

export function subscribeSupabaseOrders(
	onOrders: (orders: CustomOrderRecord[]) => void,
	onError?: (message: string) => void,
): () => void {
	if (typeof window === "undefined") return () => {};
	// Initial fetch
	void fetchSupabaseOrders().then(onOrders);
	if (!isSupabaseConfigured) {
		return () => {};
	}

	const channel = supabase
		.channel("public:orders")
		.on(
			"postgres_changes",
			{ event: "*", schema: "public", table: "orders" },
			() => {
				void fetchSupabaseOrders().then(onOrders);
			},
		)
		.subscribe((_status, err) => {
			if (err) {
				onError?.(err.message || "Live order subscription error.");
			}
		});

	return () => {
		void supabase.removeChannel(channel);
	};
}

export async function updateSupabaseOrderStatus(
	id: string,
	status: CustomOrderStatus,
): Promise<void> {
	if (!isSupabaseConfigured) return;
	const { error } = await supabase
		.from("orders")
		.update({ status, updated_at: new Date().toISOString() })
		.eq("id", id);
	if (error) throw error;
}

export type DailyAnalyticsRow = {
	date: string;
	views: number;
	bagAdds: number;
	checkouts: number;
	orders: number;
};

function todayDateKey(): string {
	return new Date().toISOString().slice(0, 10);
}

export async function trackStoreMetric(
	metric: "views" | "bagAdds" | "checkouts" | "orders",
): Promise<void> {
	if (typeof window === "undefined") return;
	const date = todayDateKey();

	if (metric === "views") {
		try {
			const guardKey = `victory_view_counted_${date}`;
			if (window.sessionStorage.getItem(guardKey) === "1") return;
			window.sessionStorage.setItem(guardKey, "1");
		} catch {}
	}

	if (!isSupabaseConfigured) return;

	try {
		const { data: existing } = await supabase
			.from("analytics")
			.select("*")
			.eq("date", date)
			.single();

		const current = existing || {
			date,
			views: 0,
			bag_adds: 0,
			checkouts: 0,
			orders: 0,
		};

		const updatedPayload = {
			date,
			views: metric === "views" ? current.views + 1 : current.views,
			bag_adds: metric === "bagAdds" ? current.bag_adds + 1 : current.bag_adds,
			checkouts: metric === "checkouts" ? current.checkouts + 1 : current.checkouts,
			orders: metric === "orders" ? current.orders + 1 : current.orders,
			updated_at: new Date().toISOString(),
		};

		await supabase.from("analytics").upsert(updatedPayload, { onConflict: "date" });
	} catch (err) {
		console.warn("Analytics tracking error:", err);
	}
}

export async function fetchSupabaseAnalytics(days = 14): Promise<DailyAnalyticsRow[]> {
	if (typeof window === "undefined") return [];
	if (!isSupabaseConfigured) return [];
	try {
		const { data, error } = await supabase
			.from("analytics")
			.select("*")
			.order("date", { ascending: false })
			.limit(days);
		if (error) throw error;
		return (data || []).map((row) => ({
			date: String(row.date),
			views: Number(row.views ?? 0),
			bagAdds: Number(row.bag_adds ?? 0),
			checkouts: Number(row.checkouts ?? 0),
			orders: Number(row.orders ?? 0),
		}));
	} catch (err) {
		console.warn("Supabase fetchAnalytics error:", err);
		return [];
	}
}

export type VisitorLogEntry = {
	ts: number;
	device: "Mobile" | "Tablet" | "Desktop";
	browser: string;
	os: string;
	location: string;
	path: string;
};

const VISITOR_LOG_KEY = "victory_visitor_log";
const USER_LOCATION_CACHE_KEY = "victory_user_location";
const MAX_VISITOR_LOG = 200;

function detectDeviceInfo(): { device: VisitorLogEntry["device"]; browser: string; os: string } {
	if (typeof navigator === "undefined") {
		return { device: "Desktop", browser: "Unknown", os: "Unknown" };
	}
	const ua = navigator.userAgent || "";
	const isTablet = /ipad|tablet|(android(?!.*mobile))/i.test(ua);
	const isMobile = /mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua);
	const device: VisitorLogEntry["device"] = isTablet ? "Tablet" : isMobile ? "Mobile" : "Desktop";

	let os = "Other";
	if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
	else if (/android/i.test(ua)) os = "Android";
	else if (/windows/i.test(ua)) os = "Windows";
	else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
	else if (/linux/i.test(ua)) os = "Linux";

	let browser = "Browser";
	if (/edg/i.test(ua)) browser = "Edge";
	else if (/opr|opera/i.test(ua)) browser = "Opera";
	else if (/samsungbrowser/i.test(ua)) browser = "Samsung Internet";
	else if (/chrome|crios/i.test(ua)) browser = "Chrome";
	else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
	else if (/safari/i.test(ua)) browser = "Safari";

	return { device, browser, os };
}

function detectVisitorLocation(): string {
	if (typeof window !== "undefined") {
		try {
			const cached = window.localStorage.getItem(USER_LOCATION_CACHE_KEY);
			if (cached && cached.trim()) return cached.trim().slice(0, 80);
		} catch {}
	}
	try {
		const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
		if (tz && tz.includes("/")) {
			const city = tz.split("/").slice(-1)[0]?.replace(/_/g, " ") || tz;
			return `${city} (${tz})`;
		}
		if (tz) return tz;
	} catch {}
	return "Unknown region";
}

export function cacheExplicitVisitorLocation(label: string): void {
	if (typeof window === "undefined" || !label.trim()) return;
	try {
		window.localStorage.setItem(USER_LOCATION_CACHE_KEY, label.trim().slice(0, 80));
	} catch {}
}

export function readVisitorLog(): VisitorLogEntry[] {
	if (typeof window === "undefined") return [];
	try {
		const raw = window.localStorage.getItem(VISITOR_LOG_KEY);
		const parsed = raw ? JSON.parse(raw) : [];
		return Array.isArray(parsed) ? (parsed as VisitorLogEntry[]) : [];
	} catch {
		return [];
	}
}

export function logVisitorEvent(path = "/"): void {
	if (typeof window === "undefined") return;
	if (path.startsWith("/admin")) return;

	// Count store view once per session in Supabase analytics
	void trackStoreMetric("views");

	try {
		const sessionKey = `victory_visit_logged_${path}`;
		if (window.sessionStorage.getItem(sessionKey) === "1") return;
		window.sessionStorage.setItem(sessionKey, "1");

		const { device, browser, os } = detectDeviceInfo();
		const location = detectVisitorLocation();
		const entry: VisitorLogEntry = {
			ts: Date.now(),
			device,
			browser,
			os,
			location,
			path: path.slice(0, 80) || "/",
		};
		const existing = readVisitorLog();
		const next = [entry, ...existing].slice(0, MAX_VISITOR_LOG);
		window.localStorage.setItem(VISITOR_LOG_KEY, JSON.stringify(next));
	} catch {
		// ignore storage errors
	}
}

export type CustomerProfileRecord = {
	id: string;
	name: string;
	email: string;
	phone: string;
	promoCode: string;
	wishlist: Array<{
		id: string;
		slug: string;
		title: string;
		price: number;
		priceFormatted: string;
		size: string;
		image: string;
		category?: string;
	}>;
	authUserId?: string | null;
	createdAt: string;
	updatedAt: string;
};

const LOCAL_CUSTOMERS_KEY = "victory_local_customers";

function readLocalCustomers(): CustomerProfileRecord[] {
	if (typeof window === "undefined") return [];
	try {
		const raw = window.localStorage.getItem(LOCAL_CUSTOMERS_KEY);
		const parsed = raw ? JSON.parse(raw) : [];
		return Array.isArray(parsed) ? (parsed as CustomerProfileRecord[]) : [];
	} catch {
		return [];
	}
}

function saveLocalCustomer(profile: CustomerProfileRecord): void {
	if (typeof window === "undefined") return;
	try {
		const existing = readLocalCustomers().filter(
			(c) => c.email.toLowerCase() !== profile.email.toLowerCase(),
		);
		window.localStorage.setItem(LOCAL_CUSTOMERS_KEY, JSON.stringify([profile, ...existing].slice(0, 200)));
	} catch {}
}

export async function upsertSupabaseCustomer(input: {
	name: string;
	email: string;
	phone: string;
	promoCode?: string;
	authUserId?: string | null;
	wishlist?: CustomerProfileRecord["wishlist"];
}): Promise<{ ok: true; customer: CustomerProfileRecord; savedRemote: boolean } | { ok: false; error: string }> {
	const cleanEmail = input.email.trim().toLowerCase();
	const cleanName = input.name.trim();
	const cleanPhone = input.phone.trim();
	const now = new Date().toISOString();

	const record: CustomerProfileRecord = {
		id: input.authUserId || `cust_${cleanEmail.replace(/[^a-z0-9]/g, "_").slice(0, 48)}`,
		name: cleanName,
		email: cleanEmail,
		phone: cleanPhone,
		promoCode: input.promoCode ?? "",
		wishlist: Array.isArray(input.wishlist) ? input.wishlist : [],
		authUserId: input.authUserId ?? null,
		createdAt: now,
		updatedAt: now,
	};

	saveLocalCustomer(record);

	if (!isSupabaseConfigured) {
		return { ok: true, customer: record, savedRemote: false };
	}

	try {
		const payload: Record<string, unknown> = {
			email: cleanEmail,
			name: cleanName.slice(0, 120),
			phone: cleanPhone.slice(0, 40),
			promo_code: record.promoCode.slice(0, 40),
			wishlist: record.wishlist,
			updated_at: now,
		};
		if (input.authUserId) payload.auth_user_id = input.authUserId;

		const { data, error } = await supabase
			.from("customers")
			.upsert(payload, { onConflict: "email" })
			.select("*")
			.single();

		if (error) {
			const msg = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
			if (
				error.code === "42P01" ||
				error.code === "PGRST205" ||
				msg.includes("does not exist") ||
				msg.includes("schema cache")
			) {
				// Table not created in Supabase SQL yet — local profile still saved
				return { ok: true, customer: record, savedRemote: false };
			}
			return { ok: false, error: error.message || "Could not save your profile right now." };
		}

		const saved: CustomerProfileRecord = {
			id: String(data?.id ?? record.id),
			name: String(data?.name ?? record.name),
			email: String(data?.email ?? record.email),
			phone: String(data?.phone ?? record.phone),
			promoCode: String(data?.promo_code ?? record.promoCode),
			wishlist: Array.isArray(data?.wishlist) ? data.wishlist : record.wishlist,
			authUserId: typeof data?.auth_user_id === "string" ? data.auth_user_id : record.authUserId,
			createdAt: String(data?.created_at ?? now),
			updatedAt: String(data?.updated_at ?? now),
		};
		saveLocalCustomer(saved);
		return { ok: true, customer: saved, savedRemote: true };
	} catch (err) {
		return {
			ok: false,
			error: err instanceof Error ? err.message : "Network error while saving your profile.",
		};
	}
}

export async function fetchSupabaseCustomerByEmail(
	email: string,
): Promise<CustomerProfileRecord | null> {
	const cleanEmail = email.trim().toLowerCase();
	if (!cleanEmail) return null;
	if (isSupabaseConfigured) {
		try {
			const { data, error } = await supabase
				.from("customers")
				.select("*")
				.eq("email", cleanEmail)
				.maybeSingle();
			if (!error && data) {
				return {
					id: String(data.id ?? cleanEmail),
					name: String(data.name ?? ""),
					email: String(data.email ?? cleanEmail),
					phone: String(data.phone ?? ""),
					promoCode: String(data.promo_code ?? "WELCOME10"),
					wishlist: Array.isArray(data.wishlist) ? data.wishlist : [],
					authUserId: typeof data.auth_user_id === "string" ? data.auth_user_id : null,
					createdAt: String(data.created_at ?? new Date().toISOString()),
					updatedAt: String(data.updated_at ?? new Date().toISOString()),
				};
			}
		} catch {}
	}
	return readLocalCustomers().find((c) => c.email.toLowerCase() === cleanEmail) ?? null;
}

export async function fetchSupabaseCustomers(): Promise<{
	customers: CustomerProfileRecord[];
	source: "supabase" | "local";
	error?: string;
}> {
	const local = readLocalCustomers();
	if (!isSupabaseConfigured) {
		return { customers: local, source: "local" };
	}
	try {
		const { data, error } = await supabase
			.from("customers")
			.select("*")
			.order("created_at", { ascending: false })
			.limit(200);
		if (error) {
			const msg = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
			if (error.code === "42P01" || error.code === "PGRST205" || msg.includes("does not exist")) {
				return {
					customers: local,
					source: "local",
					error: "Run the SQL setup script in Supabase to sync signed-up customers across devices.",
				};
			}
			return { customers: local, source: "local", error: error.message };
		}
		const mapped: CustomerProfileRecord[] = (data || []).map((row) => ({
			id: String(row.id ?? row.email),
			name: String(row.name ?? ""),
			email: String(row.email ?? ""),
			phone: String(row.phone ?? ""),
			promoCode: String(row.promo_code ?? "WELCOME10"),
			wishlist: Array.isArray(row.wishlist) ? row.wishlist : [],
			authUserId: typeof row.auth_user_id === "string" ? row.auth_user_id : null,
			createdAt: String(row.created_at ?? new Date().toISOString()),
			updatedAt: String(row.updated_at ?? new Date().toISOString()),
		}));
		// Merge any unsynced local customers without duplicating by email
		const seen = new Set(mapped.map((c) => c.email.toLowerCase()));
		for (const lc of local) {
			if (!seen.has(lc.email.toLowerCase())) mapped.push(lc);
		}
		return { customers: mapped, source: "supabase" };
	} catch (err) {
		return {
			customers: local,
			source: "local",
			error: err instanceof Error ? err.message : "Could not fetch customers.",
		};
	}
}

export async function syncSupabaseCustomerWishlist(
	email: string,
	wishlist: CustomerProfileRecord["wishlist"],
): Promise<void> {
	const cleanEmail = email.trim().toLowerCase();
	if (!cleanEmail) return;
	const existing = readLocalCustomers().find((c) => c.email.toLowerCase() === cleanEmail);
	if (existing) {
		saveLocalCustomer({ ...existing, wishlist, updatedAt: new Date().toISOString() });
	}
	if (!isSupabaseConfigured) return;
	try {
		await supabase
			.from("customers")
			.update({ wishlist, updated_at: new Date().toISOString() })
			.eq("email", cleanEmail);
	} catch {
		// ignore if table not ready yet
	}
}

export function subscribeSupabaseCustomers(
	onCustomers: (result: {
		customers: CustomerProfileRecord[];
		source: "supabase" | "local";
		error?: string;
	}) => void,
): () => void {
	if (typeof window === "undefined") return () => {};
	void fetchSupabaseCustomers().then(onCustomers);
	if (!isSupabaseConfigured) return () => {};

	const channel = supabase
		.channel("public:customers-realtime")
		.on(
			"postgres_changes",
			{ event: "*", schema: "public", table: "customers" },
			() => {
				void fetchSupabaseCustomers().then(onCustomers);
			},
		)
		.subscribe();

	return () => {
		void supabase.removeChannel(channel);
	};
}

export function subscribeSupabaseStorefrontSync(handlers: {
	onPieces?: (pieces: CustomPieceInput[]) => void;
	onPieceDeleted?: (slug: string) => void;
	onCategories?: (categories: StoreCategory[]) => void;
	onGalleryChange?: () => void;
}): () => void {
	if (typeof window === "undefined" || !isSupabaseConfigured) return () => {};

	const channel = supabase
		.channel("public:storefront-realtime")
		.on(
			"postgres_changes",
			{ event: "*", schema: "public", table: "pieces" },
			(payload) => {
				if (payload.eventType === "DELETE") {
					const deletedSlug = String((payload.old as { slug?: unknown } | null)?.slug ?? "").trim();
					if (deletedSlug) {
						handlers.onPieceDeleted?.(deletedSlug);
					}
				}
				void supabase
					.from("pieces")
					.select("*")
					.eq("hidden", false)
					.order("sort", { ascending: true })
					.limit(120)
					.then(({ data, error }) => {
						if (error) return;
						const nextPieces = (data || []).map((row) => rowToCustomPiece(row as SupabasePieceRow));
						handlers.onPieces?.(nextPieces);
						window.dispatchEvent(new Event("victory:admin-update"));
					});
			},
		)
		.on(
			"postgres_changes",
			{ event: "*", schema: "public", table: "categories" },
			() => {
				void supabase
					.from("categories")
					.select("*")
					.order("sort", { ascending: true })
					.limit(100)
					.then(({ data, error }) => {
						if (error) return;
						const nextCats = (data || []).map((row) => ({
							id: String(row.id),
							label: String(row.label),
							isDefault: Boolean(row.is_default),
						}));
						handlers.onCategories?.(nextCats);
						window.dispatchEvent(new Event("victory:categories-update"));
					});
			},
		)
		.on(
			"postgres_changes",
			{ event: "*", schema: "public", table: "gallery" },
			(payload) => {
				if (payload.eventType === "DELETE") {
					const deletedId = String((payload.old as { id?: unknown } | null)?.id ?? "").trim();
					if (deletedId) {
						try {
							const raw = window.localStorage.getItem("victory_store_gallery");
							if (raw) {
								const parsed = JSON.parse(raw) as Array<{ id?: string }>;
								if (Array.isArray(parsed)) {
									window.localStorage.setItem(
										"victory_store_gallery",
										JSON.stringify(parsed.filter((item) => item?.id !== deletedId)),
									);
								}
							}
						} catch {}
					}
				}
				handlers.onGalleryChange?.();
				window.dispatchEvent(new Event("victory:admin-update"));
			},
		)
		.on(
			"postgres_changes",
			{ event: "*", schema: "public", table: "store_settings" },
			(payload) => {
				if (payload.eventType === "DELETE") {
					setStoreSettingsCache(DEFAULT_STORE_SETTINGS);
					return;
				}
				const newRow = payload.new as { data?: Partial<StoreSettings>; updated_at?: string } | null;
				if (newRow?.data && typeof newRow.data === "object") {
					setStoreSettingsCache({
						...(newRow.data as StoreSettings),
						updatedAt: typeof newRow.updated_at === "string" ? newRow.updated_at : new Date().toISOString(),
					});
				}
			},
		)
		.subscribe();

	return () => {
		void supabase.removeChannel(channel);
	};
}

