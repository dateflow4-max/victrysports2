import {
	collection,
	deleteDoc,
	doc,
	getDoc,
	getDocs,
	increment,
	limit,
	onSnapshot,
	orderBy,
	query,
	serverTimestamp,
	setDoc,
	Timestamp,
	updateDoc,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType, trackFirebaseEvent } from "../lib/firebase";
import type { GalleryPhoto } from "../custom/store-profile";
import type { StoreCategory } from "./categories";
import type { CustomOrderRecord, CustomOrderStatus } from "./custom-orders";
import type { CustomPieceInput } from "./dev-catalog";

export type FirestorePieceDoc = {
	id: string;
	slug: string;
	title: string;
	category: string;
	era?: string;
	condition?: string;
	size?: string;
	pitToPit?: string;
	length?: string;
	waist?: string;
	inseam?: string;
	priceUgx: number;
	sold: boolean;
	description?: string;
	photos: string[];
	showOnRack?: boolean;
	hidden?: boolean;
	sort?: number;
	createdAt?: unknown;
	updatedAt?: unknown;
};

function tsToIso(value: unknown): string {
	if (value instanceof Timestamp) return value.toDate().toISOString();
	if (typeof value === "string") return value;
	return new Date().toISOString();
}

export function docToCustomPiece(data: FirestorePieceDoc): CustomPieceInput {
	const photos = Array.isArray(data.photos) && data.photos.length > 0
		? data.photos
		: ["/catalog/racing-stripe-football-jersey-front.webp"];
	return {
		slug: data.slug,
		title: data.title,
		category: data.category || "jersey",
		showOnRack:
			typeof data.showOnRack === "boolean"
				? data.showOnRack
				: data.category !== "gear" && data.category !== "footwear",
		hidden: Boolean(data.hidden),
		era: data.era ?? "Y2K",
		condition: data.condition ?? "9/10",
		size: data.size ?? "L",
		pitToPit: data.pitToPit ?? "",
		length: data.length ?? "",
		waist: data.waist,
		inseam: data.inseam,
		price: typeof data.priceUgx === "number" ? data.priceUgx : 100000,
		sold: Boolean(data.sold),
		description: data.description ?? data.title,
		photoUrl: photos[0] ?? "",
		photos,
	};
}

async function withReadTimeout<T>(promise: Promise<T>, ms = 7000): Promise<T> {
	return Promise.race([
		promise,
		new Promise<never>((_, reject) =>
			setTimeout(() => reject(new Error("Firestore request timed out.")), ms),
		),
	]);
}

export async function fetchFirestorePieces(): Promise<CustomPieceInput[]> {
	if (typeof window === "undefined") return [];
	try {
		const q = query(collection(db, "pieces"), orderBy("sort", "asc"), limit(120));
		const snap = await withReadTimeout(getDocs(q));
		return snap.docs.map((d) => docToCustomPiece(d.data() as FirestorePieceDoc));
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, "pieces");
	}
}

export async function upsertFirestorePiece(
	piece: CustomPieceInput,
	sortIndex = 5,
): Promise<void> {
	const slug = piece.slug.trim();
	const path = `pieces/${slug}`;
	const ref = doc(db, "pieces", slug);
	const photos = (piece.photos && piece.photos.length > 0 ? piece.photos : [piece.photoUrl])
		.map((s) => s.trim())
		.filter(Boolean)
		.slice(0, 8);

	const payloadSize = JSON.stringify({ ...piece, photos }).length;
	if (payloadSize > 850_000) {
		throw new Error("Images are too large together for a single catalog item. Remove 1–2 photos or use smaller images.");
	}

	try {
		const existing = await getDoc(ref);
		const rawCat = (piece.category ?? "jersey")
			.trim()
			.toLowerCase()
			.replace(/[^a-z0-9_-]/g, "_")
			.slice(0, 40);
		const validCat = rawCat || "jersey";

		const body: Record<string, unknown> = {
			id: slug,
			slug,
			title: piece.title.trim().slice(0, 140),
			category: validCat,
			showOnRack:
				typeof piece.showOnRack === "boolean"
					? piece.showOnRack
					: validCat !== "gear" && validCat !== "footwear",
			hidden: Boolean(piece.hidden),
			era: (piece.era || "Y2K").slice(0, 40),
			condition: (piece.condition || "9/10").slice(0, 40),
			size: (piece.size || "L").slice(0, 40),
			priceUgx: Math.max(0, Math.round(Number(piece.price) || 0)),
			sold: Boolean(piece.sold),
			description: (piece.description || piece.title).slice(0, 2000),
			photos,
			sort: sortIndex,
			updatedAt: serverTimestamp(),
			createdAt: existing.exists()
				? (existing.data().createdAt ?? serverTimestamp())
				: serverTimestamp(),
		};

		if (piece.pitToPit) body.pitToPit = piece.pitToPit.slice(0, 20);
		if (piece.length) body.length = piece.length.slice(0, 20);
		if (piece.waist) body.waist = piece.waist.slice(0, 20);
		if (piece.inseam) body.inseam = piece.inseam.slice(0, 20);

		await setDoc(ref, body);
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, path);
	}
}

export async function toggleFirestorePieceSold(
	slug: string,
	sold: boolean,
): Promise<void> {
	const path = `pieces/${slug}`;
	try {
		await updateDoc(doc(db, "pieces", slug), {
			sold,
			updatedAt: serverTimestamp(),
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.UPDATE, path);
	}
}

export async function toggleFirestorePieceRack(
	slug: string,
	showOnRack: boolean,
): Promise<void> {
	const path = `pieces/${slug}`;
	try {
		await updateDoc(doc(db, "pieces", slug), {
			showOnRack,
			updatedAt: serverTimestamp(),
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.UPDATE, path);
	}
}

export async function deleteFirestorePiece(slug: string): Promise<void> {
	const path = `pieces/${slug}`;
	try {
		await deleteDoc(doc(db, "pieces", slug));
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, path);
	}
}

export async function hideFirestorePiece(
	slug: string,
	fallbackPiece?: CustomPieceInput,
): Promise<void> {
	const path = `pieces/${slug}`;
	const ref = doc(db, "pieces", slug);
	try {
		const snap = await getDoc(ref);
		if (snap.exists()) {
			await updateDoc(ref, {
				hidden: true,
				updatedAt: serverTimestamp(),
			});
		} else if (fallbackPiece) {
			await upsertFirestorePiece({ ...fallbackPiece, hidden: true }, 999);
		}
	} catch (error) {
		handleFirestoreError(error, OperationType.UPDATE, path);
	}
}

export async function fetchFirestoreCategories(): Promise<StoreCategory[]> {
	if (typeof window === "undefined") return [];
	try {
		const q = query(collection(db, "categories"), orderBy("sort", "asc"), limit(100));
		const snap = await withReadTimeout(getDocs(q));
		return snap.docs.map((d) => {
			const data = d.data() as { id?: string; label?: string; isDefault?: boolean };
			return {
				id: String(data.id ?? d.id),
				label: String(data.label ?? d.id),
				isDefault: Boolean(data.isDefault),
			};
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, "categories");
	}
}

export async function upsertFirestoreCategory(
	category: StoreCategory,
	sortIndex = 50,
): Promise<void> {
	const cleanId = category.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 50);
	if (!cleanId) return;
	const path = `categories/${cleanId}`;
	try {
		await setDoc(doc(db, "categories", cleanId), {
			id: cleanId,
			label: category.label.trim().slice(0, 60),
			isDefault: Boolean(category.isDefault),
			sort: sortIndex,
			createdAt: serverTimestamp(),
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, path);
	}
}

export async function deleteFirestoreCategory(id: string): Promise<void> {
	const path = `categories/${id}`;
	try {
		await deleteDoc(doc(db, "categories", id));
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, path);
	}
}

export async function fetchFirestoreGallery(): Promise<GalleryPhoto[]> {
	if (typeof window === "undefined") return [];
	try {
		const q = query(collection(db, "gallery"), orderBy("createdAt", "desc"), limit(60));
		const snap = await withReadTimeout(getDocs(q));
		return snap.docs.map((d) => {
			const data = d.data() as {
				id: string;
				title: string;
				caption: string;
				src: string;
				area?: string;
			};
			return {
				id: data.id,
				title: data.title,
				caption: data.caption,
				src: data.src,
				area: data.area || "Showroom Upload",
			};
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, "gallery");
	}
}

export async function addFirestoreGalleryPhoto(photo: GalleryPhoto): Promise<void> {
	const path = `gallery/${photo.id}`;
	try {
		await setDoc(doc(db, "gallery", photo.id), {
			id: photo.id,
			title: photo.title.slice(0, 120),
			caption: photo.caption.slice(0, 240),
			area: photo.area || "Showroom Upload",
			src: photo.src.slice(0, 350000),
			createdAt: serverTimestamp(),
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.CREATE, path);
	}
}

export async function deleteFirestoreGalleryPhoto(id: string): Promise<void> {
	const path = `gallery/${id}`;
	try {
		await deleteDoc(doc(db, "gallery", id));
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, path);
	}
}

function sanitizeCustomSpec(
	spec: CustomOrderRecord["items"][number]["customSpec"],
): CustomOrderRecord["items"][number]["customSpec"] | undefined {
	if (!spec || typeof spec !== "object") return undefined;
	const clean = { ...spec };
	if (clean.logoDataUrl && clean.logoDataUrl.length > 150_000) {
		delete clean.logoDataUrl;
	}
	if (clean.artworkDataUrl && clean.artworkDataUrl.length > 150_000) {
		delete clean.artworkDataUrl;
	}
	return clean;
}

export async function createFirestoreOrder(order: CustomOrderRecord): Promise<void> {
	const path = `orders/${order.id}`;
	try {
		const cleanItems = order.items.slice(0, 50).map((item) => {
			const cleanSpec = sanitizeCustomSpec(item.customSpec);
			return {
				planId: item.planId,
				title: item.title,
				quantity: item.quantity,
				size: item.size ?? "",
				detail: item.detail ?? "",
				priceUgx: item.shown ? Math.round(item.shown.units) : 0,
				image: item.image && item.image.length < 400 ? item.image : "",
				...(cleanSpec ? { customSpec: cleanSpec } : {}),
			};
		});

		const payload: Record<string, unknown> = {
			id: order.id,
			status: "pending",
			customerName: order.customer.name.trim().slice(0, 120) || "Customer",
			customerPhone: order.customer.phone.trim().slice(0, 40) || "000",
			fulfillment: order.fulfillment,
			totalUgx: Math.max(0, Math.round(order.payment.totalUnits)),
			currency: "ugx",
			items: cleanItems,
			createdAt: serverTimestamp(),
			updatedAt: serverTimestamp(),
		};

		if (order.customer.email) payload.customerEmail = order.customer.email.slice(0, 160);
		if (order.deliveryAddress?.street) payload.deliveryStreet = order.deliveryAddress.street.slice(0, 240);
		if (order.deliveryAddress?.city) payload.deliveryCity = order.deliveryAddress.city.slice(0, 120);
		if (order.deliveryAddress?.landmark) payload.deliveryLandmark = order.deliveryAddress.landmark.slice(0, 160);
		if (order.deliveryAddress?.notes) payload.deliveryNotes = order.deliveryAddress.notes.slice(0, 500);
		if (order.driverLocation?.mapsUrl) payload.mapsUrl = order.driverLocation.mapsUrl.slice(0, 400);
		if (typeof order.driverLocation?.lat === "number") payload.lat = order.driverLocation.lat;
		if (typeof order.driverLocation?.lng === "number") payload.lng = order.driverLocation.lng;
		if (order.payment.promoCode) payload.promoCode = order.payment.promoCode.slice(0, 40);

		await setDoc(doc(db, "orders", order.id), payload);
	} catch (error) {
		handleFirestoreError(error, OperationType.CREATE, path);
	}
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
		createdAt: tsToIso(raw.createdAt),
		status: (raw.status as CustomOrderStatus) ?? "pending",
		customer: {
			name: String(raw.customerName ?? ""),
			email: String(raw.customerEmail ?? ""),
			phone: String(raw.customerPhone ?? ""),
		},
		fulfillment: raw.fulfillment === "pickup" ? "pickup" : "delivery",
		...(raw.deliveryStreet
			? {
					deliveryAddress: {
						street: String(raw.deliveryStreet),
						city: String(raw.deliveryCity ?? ""),
						landmark: typeof raw.deliveryLandmark === "string" ? raw.deliveryLandmark : undefined,
						notes: typeof raw.deliveryNotes === "string" ? raw.deliveryNotes : undefined,
					},
				}
			: {}),
		...(raw.mapsUrl
			? {
					driverLocation: {
						lat: Number(raw.lat ?? 0),
						lng: Number(raw.lng ?? 0),
						mapsUrl: String(raw.mapsUrl),
						capturedAt: tsToIso(raw.createdAt),
					},
				}
			: {}),
		payment: {
			method: "cash",
			label: "WhatsApp Order",
			totalUnits: Number(raw.totalUgx ?? 0),
			currency: "ugx",
			promoCode: typeof raw.promoCode === "string" ? raw.promoCode : undefined,
		},
		items,
	};
}

export async function fetchFirestoreOrderById(id: string): Promise<CustomOrderRecord | null> {
	if (typeof window === "undefined") return null;
	const cleanId = id.trim().toUpperCase();
	if (!cleanId) return null;
	const path = `orders/${cleanId}`;
	try {
		const snap = await getDoc(doc(db, "orders", cleanId));
		if (!snap.exists()) return null;
		return rawToOrderRecord(snap.id, snap.data() as Record<string, unknown>);
	} catch (error) {
		handleFirestoreError(error, OperationType.GET, path);
	}
}

export async function fetchFirestoreOrders(): Promise<CustomOrderRecord[]> {
	if (typeof window === "undefined") return [];
	try {
		const q = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(100));
		const snap = await getDocs(q);
		return snap.docs.map((d) => rawToOrderRecord(d.id, d.data() as Record<string, unknown>));
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, "orders");
	}
}

export function subscribeFirestoreOrders(
	onOrders: (orders: CustomOrderRecord[]) => void,
	onError?: (message: string) => void,
): () => void {
	if (typeof window === "undefined") return () => {};
	const q = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(100));
	return onSnapshot(
		q,
		(snap) => {
			onOrders(snap.docs.map((d) => rawToOrderRecord(d.id, d.data() as Record<string, unknown>)));
		},
		(error) => {
			onError?.(error instanceof Error ? error.message : "Live order connection failed.");
		},
	);
}

export async function updateFirestoreOrderStatus(
	id: string,
	status: CustomOrderStatus,
): Promise<void> {
	const path = `orders/${id}`;
	try {
		await updateDoc(doc(db, "orders", id), {
			status,
			updatedAt: serverTimestamp(),
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.UPDATE, path);
	}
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
		} catch {
			// proceed
		}
		trackFirebaseEvent("page_view");
	} else if (metric === "bagAdds") {
		trackFirebaseEvent("add_to_cart");
	} else if (metric === "checkouts") {
		trackFirebaseEvent("begin_checkout");
	} else if (metric === "orders") {
		trackFirebaseEvent("purchase");
	}

	try {
		await setDoc(
			doc(db, "analytics", date),
			{
				date,
				[metric]: increment(1),
				updatedAt: serverTimestamp(),
			},
			{ merge: true },
		);
	} catch {
		// Analytics must never interrupt shopping or checkout
	}
}

export async function fetchFirestoreAnalytics(days = 14): Promise<DailyAnalyticsRow[]> {
	if (typeof window === "undefined") return [];
	try {
		const q = query(collection(db, "analytics"), orderBy("date", "desc"), limit(days));
		const snap = await withReadTimeout(getDocs(q));
		return snap.docs.map((d) => {
			const data = d.data() as Record<string, unknown>;
			return {
				date: String(data.date ?? d.id),
				views: Number(data.views ?? 0),
				bagAdds: Number(data.bagAdds ?? 0),
				checkouts: Number(data.checkouts ?? 0),
				orders: Number(data.orders ?? 0),
			};
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, "analytics");
	}
}
