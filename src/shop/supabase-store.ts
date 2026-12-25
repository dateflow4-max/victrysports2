import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { DEFAULT_GALLERY_PHOTOS, type GalleryPhoto } from "../custom/store-profile";
import { DEFAULT_CATEGORIES, type StoreCategory } from "./categories";
import {
	type CustomOrderRecord,
	type CustomOrderStatus,
	readLocalOrders,
} from "./custom-orders";
import { type CustomPieceInput, type ShoeColorwayInput, starterPiecesAsInputs } from "./dev-catalog";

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
	description?: string;
	photos: string[];
	show_on_rack?: boolean;
	customizable?: boolean;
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
		sold: Boolean(data.sold),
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
		condition: (piece.condition || "9/10").slice(0, 40),
		size: (piece.size || "L").slice(0, 40),
		price_ugx: Math.max(0, Math.round(Number(piece.price) || 0)),
		sold: Boolean(piece.sold),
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
			msg.includes("colorways") ||
			msg.includes("schema cache")
		) {
			const fallbackPayload = { ...payload };
			delete fallbackPayload.customizable;
			delete fallbackPayload.colorways;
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
