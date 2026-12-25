import { frameSequence } from "../custom/frames";
import { type Amount, money } from "../lib/checkout/order";
import type { PlanChoice } from "../lib/storefront-account";
import type { ProductView } from "../lib/variant-selection";
import type { CatalogItem } from "./catalog.server";
import { shopMeta } from "./meta";

// The store's catalog as the blueprint ships it, for `bun run dev` on a
// computer with no Whop login: the pages then show these products instead
// of reading the business's catalog. The live store never reads this file;
// it reads the products on the Whop business (catalog.server.ts).

export type DevProduct = {
	slug: string;
	title: string;
	headline: string;
	description: string;
	metadata: Record<string, string>;
	/** Photo addresses, in gallery order. */
	photos: string[];
	/** Option names and their values, in order (none: one price). */
	options: { name: string; values: string[] }[];
	/** Price for each combination of option values, by its values joined with "|". */
	price: (values: string[]) => number;
	note?: (values: string[]) => string | null;
	/** Option combinations shown as sold out. */
	soldOut?: (values: string[]) => boolean;
};

// One piece per product: one size, one price, stock 1. Photos: the piece
// facing out, then side-on (the rack turns it from one to the other).
export type ShoeColorwayInput = {
	id: string;
	label: string;
	swatch: string;
	image: string;
};

type Piece = {
	slug: string;
	title: string;
	era: string;
	condition: string;
	size: string;
	/** Tops: pit to pit and length. Pants: waist and inseam. Inches. */
	measures?: Record<"pit_to_pit" | "length", string> | Record<"waist" | "inseam", string>;
	price: number;
	sold?: boolean;
	stockCount?: number;
	description: string;
	photos?: string[];
	category?: string;
	tag?: string;
	showOnRack?: boolean;
	customizable?: boolean;
	teamEligible?: boolean;
	colorways?: ShoeColorwayInput[];
};

export const CONDITION_PRIORITY_OPTIONS = [
	{ value: "👑 Top Priority / Pin to Top (#1 on Rack)", label: "👑 Top Priority / Pin to Top (#1 on Rack)", hint: "Pinned #1 at the front of the home rail" },
	{ value: "⭐ High Priority / Featured (Top 3 on Rack)", label: "⭐ High Priority / Featured (Top 3 on Rack)", hint: "Featured in top 3 on rack & catalog" },
	{ value: "✨ Brand New / Fresh Drop", label: "✨ Brand New / Fresh Drop", hint: "Highlighted as fresh arrival" },
	{ value: "🏆 Mint Condition (10/10)", label: "🏆 Mint Condition (10/10)", hint: "Flawless unworn / archive grade" },
	{ value: "💎 Near Mint (9/10)", label: "💎 Near Mint (9/10)", hint: "Crisp vintage, minimal wear" },
	{ value: "🎖️ Excellent Vintage (8/10)", label: "🎖️ Excellent Vintage (8/10)", hint: "Great vintage drape & crest" },
	{ value: "⚡ Good Condition (7/10)", label: "⚡ Good Condition (7/10)", hint: "Clean match wear, light signs of use" },
	{ value: "⚽ Match Worn / Fair (6/10)", label: "⚽ Match Worn / Fair (6/10)", hint: "Authentic match wear character" },
	{ value: "🏷️ Standard Archive", label: "🏷️ Standard Archive", hint: "Standard catalog placement" },
] as const;

export const BASE_PIECES: Piece[] = [
	{ slug: "racing-stripe-football-jersey", title: "Portugal Ronaldo #7 Polo Jersey", era: "Y2K", condition: "9/10", size: "L", category: "jersey", customizable: true, measures: { pit_to_pit: "23", length: "28" }, price: 145000, description: "Cream textured knit center panel with Portugal crest and arched Ronaldo 7 print. Crimson and forest-green floral tapestry sleeves and sides, ribbed polo collar and cuffs." },
	{ slug: "crimson-classic-match-jersey", title: "Crimson Classic #7 Match Jersey", era: "Retro Pro", condition: "New", size: "L", category: "jersey", showOnRack: true, customizable: true, measures: { pit_to_pit: "22", length: "28" }, price: 135000, photos: ["/catalog/crimson-classic-match-jersey-front.webp", "/catalog/crimson-classic-match-jersey-side.webp"], description: "Crimson and black vertical-stripe retro football shirt with woven collar trim, crest shield, and breathable interlock mesh." },
	{ slug: "emerald-gold-club-jersey", title: "Emerald & Gold Match Jersey", era: "Match Spec", condition: "New", size: "M", category: "jersey", showOnRack: true, customizable: true, measures: { pit_to_pit: "21", length: "27" }, price: 140000, photos: ["/catalog/emerald-gold-club-jersey-front.webp", "/catalog/emerald-gold-club-jersey-side.webp"], description: "Deep emerald jacquard-stripe football shirt finished with gold collar tipping, woven lion crest, and featherlight match cut." },
	{ slug: "navy-piped-match-shorts", title: "Navy Piped Match Shorts", era: "Match Fit", condition: "New", size: "M", category: "shorts", showOnRack: true, customizable: false, measures: { waist: "32", inseam: "8" }, price: 68000, photos: ["/catalog/navy-piped-match-shorts-front.webp", "/catalog/navy-piped-match-shorts-side.webp"], description: "Lightweight navy football match shorts with crisp white side seam piping, internal drawcord, and sweat-wicking poly tricot." },
	{ slug: "stealth-lime-training-shorts", title: "Stealth Lime Training Shorts", era: "Aero Knit", condition: "New", size: "L", category: "shorts", showOnRack: true, customizable: false, measures: { waist: "34", inseam: "8" }, price: 75000, photos: ["/catalog/stealth-lime-training-shorts-front.webp", "/catalog/stealth-lime-training-shorts-side.webp"], description: "Technical matte black training shorts with lime side piping, laser-perforated lower hem vents, and zipped pocket storage." },
	{ slug: "pro-match-football", title: "Victory Pro Match Football", era: "FIFA Spec", condition: "New", size: "Size 5", category: "gear", tag: "gear", showOnRack: false, customizable: false, price: 120000, photos: ["/gear/match-ball-pro.jpg", "/gear/match-ball-closeup.jpg"], description: "Thermo-bonded 12-panel match football with micro-textured PU skin for true flight and zero water uptake. Built for match-day turf with air-lock bladder." },
	{ slug: "pro-carbon-shin-guards", title: "Aero Carbon Shin Guards", era: "Pro Armor", condition: "New", size: "Adult M", category: "gear", tag: "gear", showOnRack: false, customizable: false, price: 65000, photos: ["/gear/shin-guards-pro.jpg", "/gear/shin-guards-closeup.jpg"], description: "Ultra-light forged carbon-composite outer shell paired with perforated hex-cell EVA impact cushioning and dual breathable compression sleeves." },
	{ slug: "ravenhawks-satin-jacket", title: "Ravenhawks Satin Jacket", era: "’90s", condition: "8/10", size: "XL", category: "outerwear", measures: { pit_to_pit: "26", length: "27" }, price: 165000, description: "Quilted satin with chain-stitch script across the chest. Snap front, striped rib trim. Sheen worn soft at the elbows." },
	{ slug: "glass-coyote-tour-tee", title: "Glass Coyote Tour Tee", era: "’90s", condition: "8/10", size: "L", category: "shirt", measures: { pit_to_pit: "22", length: "28" }, price: 95000, sold: true, description: "Single-stitch cotton, faded to charcoal. Cracked front print, two pinholes by the hem. Boxy fit." },
	{ slug: "faded-duck-work-jacket", title: "Faded Duck Work Jacket", era: "’90s", condition: "7/10", size: "L", category: "outerwear", measures: { pit_to_pit: "25", length: "25" }, price: 195000, description: "Duck canvas sun faded to sand, blanket lining, corduroy collar. Paint marks and frayed cuffs, all original." },
	{ slug: "forest-track-jacket", title: "Forest Track Jacket", era: "’90s", condition: "9/10", size: "M", category: "outerwear", measures: { pit_to_pit: "23", length: "26" }, price: 115000, description: "Shiny nylon with cream yokes and sleeve stripes. Full zip, stand collar, elastic cuffs. Slight fade, no snags." },
	{ slug: "brown-leather-bomber", title: "Brown Leather Bomber", era: "’90s", condition: "7/10", size: "L", category: "outerwear", measures: { pit_to_pit: "24", length: "25" }, price: 280000, description: "Heavy leather worn soft, creased and lighter at the seams. Rib-knit collar, cuffs and hem, brass zip, two flap pockets. Lining intact." },
	{ slug: "striped-mohair-cardigan", title: "Striped Mohair Cardigan", era: "’90s", condition: "8/10", size: "M", category: "shirt", measures: { pit_to_pit: "24", length: "27" }, price: 135000, description: "Fuzzy mohair blend in faded mustard, olive, burgundy and charcoal stripes. Five mismatched buttons, slouchy fit, light pilling." },
	{ slug: "no-signal-faded-hoodie", title: "No Signal Faded Hoodie", era: "’00s", condition: "7/10", size: "XL", category: "outerwear", measures: { pit_to_pit: "26", length: "27" }, price: 110000, description: "Heavyweight fleece faded from black to brown. Cracked puff print, thrashed cuffs and hem, two small holes." },
	{ slug: "camo-double-knee-pants", title: "Camo Double-Knee Pants", era: "’00s", condition: "7/10", size: "W34", category: "pants", customizable: false, measures: { waist: "34", inseam: "30" }, price: 160000, description: "Faded woodland camo duck with double knees, a hammer loop and a utility pocket. Straight wide leg, frayed hems." },
	{ slug: "racing-stripe-leather", title: "Racing Stripe Leather", era: "Y2K", condition: "8/10", size: "M", category: "outerwear", measures: { pit_to_pit: "21", length: "24" }, price: 210000, description: "Black leather with cream and red racing stripes. Snap collar, zip pockets, light cracking at the elbows. Cropped fit." },
];

export type CustomPieceInput = {
	slug: string;
	title: string;
	era: string;
	condition: string;
	size: string;
	pitToPit: string;
	length: string;
	waist?: string;
	inseam?: string;
	category?: string;
	showOnRack?: boolean;
	customizable?: boolean;
	teamEligible?: boolean;
	colorways?: ShoeColorwayInput[];
	price: number;
	sold?: boolean;
	stockCount?: number;
	hidden?: boolean;
	description: string;
	photoUrl: string;
	photos?: string[];
};

export type PieceOverride = {
	sold?: boolean;
	stockCount?: number;
	price?: number;
	showOnRack?: boolean;
	customizable?: boolean;
	teamEligible?: boolean;
	colorways?: ShoeColorwayInput[];
	hidden?: boolean;
	title?: string;
	category?: string;
	size?: string;
	era?: string;
	condition?: string;
	description?: string;
	photos?: string[];
};

const CUSTOM_PIECES_STORAGE_KEY = "whop_custom_pieces";
const PIECE_OVERRIDES_STORAGE_KEY = "victory_piece_overrides";

type GlobalWithCustomPieces = typeof globalThis & {
	__victoryCustomPieces?: CustomPieceInput[];
	__victoryFirestorePieces?: CustomPieceInput[];
	__victoryFirestoreLoaded?: boolean;
	__victoryPieceOverrides?: Record<string, PieceOverride>;
};

export function hasFirestoreCatalogLoaded(): boolean {
	return Boolean((globalThis as GlobalWithCustomPieces).__victoryFirestoreLoaded);
}

export function setFirestoreCatalogCache(pieces: CustomPieceInput[]): void {
	const g = globalThis as GlobalWithCustomPieces;
	const hadItems = Array.isArray(g.__victoryFirestorePieces) && g.__victoryFirestorePieces.length > 0;
	g.__victoryFirestorePieces = pieces;
	g.__victoryFirestoreLoaded = true;
	if (typeof window !== "undefined" && (pieces.length > 0 || hadItems)) {
		window.dispatchEvent(new Event("victory:admin-update"));
	}
}

export function evictLocalPieceCache(slug: string): void {
	const clean = slug.trim();
	if (!clean) return;
	const g = globalThis as GlobalWithCustomPieces;
	if (Array.isArray(g.__victoryFirestorePieces)) {
		g.__victoryFirestorePieces = g.__victoryFirestorePieces.filter((entry) => entry.slug !== clean);
	}
	if (Array.isArray(g.__victoryCustomPieces)) {
		g.__victoryCustomPieces = g.__victoryCustomPieces.filter((entry) => entry.slug !== clean);
	}
	if (g.__victoryPieceOverrides && clean in g.__victoryPieceOverrides) {
		delete g.__victoryPieceOverrides[clean];
	}
	if (typeof window !== "undefined") {
		try {
			const existingRaw = window.localStorage.getItem(CUSTOM_PIECES_STORAGE_KEY);
			if (existingRaw) {
				const existing = JSON.parse(existingRaw) as CustomPieceInput[];
				if (Array.isArray(existing)) {
					window.localStorage.setItem(
						CUSTOM_PIECES_STORAGE_KEY,
						JSON.stringify(existing.filter((entry) => entry.slug !== clean)),
					);
				}
			}
			const ovRaw = window.localStorage.getItem(PIECE_OVERRIDES_STORAGE_KEY);
			if (ovRaw) {
				const ov = JSON.parse(ovRaw) as Record<string, PieceOverride>;
				if (ov && typeof ov === "object" && clean in ov) {
					delete ov[clean];
					window.localStorage.setItem(PIECE_OVERRIDES_STORAGE_KEY, JSON.stringify(ov));
				}
			}
		} catch {
			// ignore storage errors
		}
		window.dispatchEvent(new Event("victory:admin-update"));
	}
}

export function starterPiecesAsInputs(): CustomPieceInput[] {
	return BASE_PIECES.map((piece) => {
		const photos =
			piece.photos && piece.photos.length > 0
				? piece.photos
				: [`/catalog/${piece.slug}-front.webp`, `/catalog/${piece.slug}-side.webp`];
		return {
			slug: piece.slug,
			title: piece.title,
			era: piece.era,
			condition: piece.condition,
			size: piece.size,
			pitToPit: piece.measures && "pit_to_pit" in piece.measures ? piece.measures.pit_to_pit : "",
			length: piece.measures && "length" in piece.measures ? piece.measures.length : "",
			waist: piece.measures && "waist" in piece.measures ? piece.measures.waist : undefined,
			inseam: piece.measures && "inseam" in piece.measures ? piece.measures.inseam : undefined,
			category: piece.category ?? "jersey",
			showOnRack: piece.showOnRack ?? (piece.tag !== "gear" && piece.category !== "footwear"),
			customizable: piece.customizable ?? (piece.tag !== "gear" && piece.category !== "footwear"),
			teamEligible: piece.teamEligible ?? ((piece.category ?? "jersey") === "jersey"),
			colorways: piece.colorways,
			price: piece.price,
			sold: piece.sold === true,
			stockCount: piece.sold === true ? 0 : (typeof piece.stockCount === "number" ? piece.stockCount : 10),
			description: piece.description,
			photoUrl: photos[0] ?? "",
			photos,
		};
	});
}

function customInputToPiece(input: CustomPieceInput): Piece {
	const list = (input.photos ?? [input.photoUrl]).map((url) => url.trim()).filter(Boolean);
	const front = list[0] || input.photoUrl.trim() || "/catalog/racing-stripe-football-jersey-front.webp";
	const side = list[1] || front;
	const rest = list.slice(2);
	const photos = [front, side, ...rest];
	const isPants = input.category === "pants" || (Boolean(input.waist) && Boolean(input.inseam));
	const normalizedPrice = input.price > 0 && input.price < 1000 ? input.price * 1000 : input.price;
	const category = input.category ?? "jersey";
	return {
		slug: input.slug,
		title: input.title,
		era: input.era,
		condition: input.condition,
		size: input.size,
		category,
		tag: category === "gear" ? "gear" : undefined,
		showOnRack: input.showOnRack ?? (category !== "gear" && category !== "footwear"),
		customizable: input.customizable ?? (category !== "gear" && category !== "footwear"),
		teamEligible: input.teamEligible ?? (category === "jersey"),
		colorways: Array.isArray(input.colorways) ? input.colorways : undefined,
		measures: isPants
			? { waist: input.waist || "32", inseam: input.inseam || "30" }
			: { pit_to_pit: input.pitToPit || "23", length: input.length || "27" },
		price: normalizedPrice,
		sold: input.sold === true || input.stockCount === 0,
		stockCount:
			typeof input.stockCount === "number" && Number.isFinite(input.stockCount)
				? Math.max(0, Math.floor(input.stockCount))
				: input.sold === true
					? 0
					: 10,
		description: input.description,
		photos,
	};
}

export function readPieceOverrides(): Record<string, PieceOverride> {
	const merged: Record<string, PieceOverride> = {};
	const g = globalThis as GlobalWithCustomPieces;
	if (g.__victoryPieceOverrides) {
		Object.assign(merged, g.__victoryPieceOverrides);
	}
	if (typeof window !== "undefined") {
		try {
			const raw = window.localStorage.getItem(PIECE_OVERRIDES_STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (parsed && typeof parsed === "object") {
					Object.assign(merged, parsed as Record<string, PieceOverride>);
				}
			}
		} catch {
			// ignore storage error
		}
	}
	return merged;
}

export async function updatePieceOverride(slug: string, patch: PieceOverride): Promise<void> {
	const g = globalThis as GlobalWithCustomPieces;
	if (!g.__victoryPieceOverrides) g.__victoryPieceOverrides = {};
	g.__victoryPieceOverrides[slug] = { ...g.__victoryPieceOverrides[slug], ...patch };
	if (Array.isArray(g.__victoryFirestorePieces)) {
		g.__victoryFirestorePieces = g.__victoryFirestorePieces.map((entry) =>
			entry.slug === slug
				? {
						...entry,
						...(typeof patch.sold === "boolean" ? { sold: patch.sold } : {}),
						...(typeof patch.stockCount === "number" ? { stockCount: Math.max(0, Math.floor(patch.stockCount)) } : {}),
						...(typeof patch.price === "number" ? { price: patch.price } : {}),
						...(typeof patch.showOnRack === "boolean" ? { showOnRack: patch.showOnRack } : {}),
						...(typeof patch.customizable === "boolean" ? { customizable: patch.customizable } : {}),
						...(typeof patch.teamEligible === "boolean" ? { teamEligible: patch.teamEligible } : {}),
						...(Array.isArray(patch.colorways) ? { colorways: patch.colorways } : {}),
						...(typeof patch.hidden === "boolean" ? { hidden: patch.hidden } : {}),
						...(patch.title ? { title: patch.title } : {}),
						...(patch.category ? { category: patch.category } : {}),
						...(patch.size ? { size: patch.size } : {}),
						...(patch.era ? { era: patch.era } : {}),
						...(patch.condition ? { condition: patch.condition } : {}),
						...(patch.description ? { description: patch.description } : {}),
						...(patch.photos && patch.photos.length > 0 ? { photos: patch.photos, photoUrl: patch.photos[0] } : {}),
					}
				: entry,
		);
	}

	if (typeof window !== "undefined") {
		try {
			const current = readPieceOverrides();
			current[slug] = { ...current[slug], ...patch };
			window.localStorage.setItem(PIECE_OVERRIDES_STORAGE_KEY, JSON.stringify(current));
			window.dispatchEvent(new Event("victory:admin-update"));
		} catch {
			// ignore quota errors
		}
		try {
			await fetch("/api/custom-pieces", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "override", slug, patch }),
			});
		} catch {
			// offline ok
		}
	}
}

export async function removeCustomPiece(slug: string): Promise<void> {
	const g = globalThis as GlobalWithCustomPieces;
	if (Array.isArray(g.__victoryCustomPieces)) {
		g.__victoryCustomPieces = g.__victoryCustomPieces.filter((entry) => entry.slug !== slug);
	}
	if (Array.isArray(g.__victoryFirestorePieces)) {
		g.__victoryFirestorePieces = g.__victoryFirestorePieces.filter((entry) => entry.slug !== slug);
	}
	if (typeof window !== "undefined") {
		try {
			const existingRaw = window.localStorage.getItem(CUSTOM_PIECES_STORAGE_KEY);
			const existing = existingRaw ? (JSON.parse(existingRaw) as CustomPieceInput[]) : [];
			window.localStorage.setItem(
				CUSTOM_PIECES_STORAGE_KEY,
				JSON.stringify(existing.filter((entry) => entry.slug !== slug)),
			);
			window.dispatchEvent(new Event("victory:admin-update"));
		} catch {
			// ignore
		}
		try {
			await fetch("/api/custom-pieces", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "delete", slug }),
			});
		} catch {
			// ignore
		}
	}
}

export function readStoredCustomPieces(): CustomPieceInput[] {
	const map = new Map<string, CustomPieceInput>();
	const g = globalThis as GlobalWithCustomPieces;
	if (Array.isArray(g.__victoryFirestorePieces)) {
		for (const item of g.__victoryFirestorePieces) {
			if (item?.slug) map.set(item.slug, item);
		}
	}
	if (Array.isArray(g.__victoryCustomPieces)) {
		for (const item of g.__victoryCustomPieces) {
			if (item?.slug && !map.has(item.slug)) map.set(item.slug, item);
		}
	}
	if (typeof window !== "undefined") {
		try {
			const raw = window.localStorage.getItem(CUSTOM_PIECES_STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) {
					for (const item of parsed as CustomPieceInput[]) {
						if (item?.slug && !map.has(item.slug)) map.set(item.slug, item);
					}
				}
			}
		} catch {
			// ignore storage error
		}
	}
	return Array.from(map.values());
}

export async function addDevPiece(input: CustomPieceInput): Promise<void> {
	const g = globalThis as GlobalWithCustomPieces;
	if (!Array.isArray(g.__victoryCustomPieces)) {
		g.__victoryCustomPieces = [];
	}
	const filtered = g.__victoryCustomPieces.filter((entry) => entry.slug !== input.slug);
	filtered.unshift(input);
	g.__victoryCustomPieces = filtered;

	if (Array.isArray(g.__victoryFirestorePieces)) {
		g.__victoryFirestorePieces = [
			input,
			...g.__victoryFirestorePieces.filter((entry) => entry.slug !== input.slug),
		];
	}

	if (typeof window !== "undefined") {
		try {
			const existingRaw = window.localStorage.getItem(CUSTOM_PIECES_STORAGE_KEY);
			const existing = existingRaw ? (JSON.parse(existingRaw) as CustomPieceInput[]) : [];
			const next = [input, ...existing.filter((entry) => entry.slug !== input.slug)];
			window.localStorage.setItem(CUSTOM_PIECES_STORAGE_KEY, JSON.stringify(next));
			window.dispatchEvent(new Event("victory:admin-update"));
		} catch {
			// ignore quota errors
		}
		try {
			await fetch("/api/custom-pieces", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "upsert", piece: input }),
			});
		} catch {
			// ignore network errors in offline mode
		}
	}
}

export function listAllCatalogPieces(): Array<Piece & { isCustom: boolean }> {
	const overrides = readPieceOverrides();
	const stored = readStoredCustomPieces();
	const hiddenSlugs = new Set<string>();
	for (const item of stored) {
		if (item.hidden) hiddenSlugs.add(item.slug);
	}
	for (const [slug, ov] of Object.entries(overrides)) {
		if (ov?.hidden) hiddenSlugs.add(slug);
	}

	const customPieces = stored
		.filter((item) => !hiddenSlugs.has(item.slug))
		.map((item) => ({
			...customInputToPiece(item),
			isCustom: true,
		}));
	const merged: Array<Piece & { isCustom: boolean }> = [...customPieces];
	for (const base of BASE_PIECES) {
		if (!hiddenSlugs.has(base.slug) && !merged.some((entry) => entry.slug === base.slug)) {
			merged.push({ ...base, isCustom: false });
		}
	}
	const resolved = merged
		.filter((entry) => !hiddenSlugs.has(entry.slug))
		.map((entry) => {
			const ov = overrides[entry.slug];
			const baseShowOnRack =
				entry.showOnRack ?? (entry.tag !== "gear" && entry.category !== "footwear");
			const baseCustomizable =
				entry.customizable ?? (entry.tag !== "gear" && entry.category !== "footwear");
			const baseTeamEligible =
				entry.teamEligible ?? (entry.category === "jersey");
			if (!ov) return { ...entry, showOnRack: baseShowOnRack, customizable: baseCustomizable, teamEligible: baseTeamEligible };
			return {
				...entry,
				showOnRack: typeof ov.showOnRack === "boolean" ? ov.showOnRack : baseShowOnRack,
				customizable: typeof ov.customizable === "boolean" ? ov.customizable : baseCustomizable,
				teamEligible: typeof ov.teamEligible === "boolean" ? ov.teamEligible : baseTeamEligible,
				...(Array.isArray(ov.colorways) ? { colorways: ov.colorways } : {}),
				...(typeof ov.sold === "boolean" ? { sold: ov.sold } : {}),
				...(typeof ov.stockCount === "number" && Number.isFinite(ov.stockCount)
					? { stockCount: Math.max(0, Math.floor(ov.stockCount)) }
					: {}),
				...(typeof ov.price === "number" && Number.isFinite(ov.price) ? { price: ov.price } : {}),
				...(ov.title ? { title: ov.title } : {}),
				...(ov.category ? { category: ov.category } : {}),
				...(ov.size ? { size: ov.size } : {}),
				...(ov.era ? { era: ov.era } : {}),
				...(ov.condition ? { condition: ov.condition } : {}),
				...(ov.description ? { description: ov.description } : {}),
				...(ov.photos && ov.photos.length > 0 ? { photos: ov.photos } : {}),
			};
		});

	// Priority sorting: Top Priority pieces appear #1 on the rack and in collections
	return resolved.sort((a, b) => {
		// Sold pieces always move to the back
		if (Boolean(a.sold) !== Boolean(b.sold)) return a.sold ? 1 : -1;

		const getPriorityRank = (cond?: string): number => {
			if (!cond) return 45;
			const c = cond.toLowerCase();
			if (c.includes("top priority") || c.includes("pin to top") || c.includes("prioritize") || c.includes("👑")) return 1;
			if (c.includes("high priority") || c.includes("featured") || c.includes("⭐")) return 5;
			if (c.includes("brand new") || c.includes("fresh") || c.includes("✨")) return 10;
			if (c.includes("mint") || c.includes("10/10") || c.includes("🏆")) return 15;
			if (c.includes("near mint") || c.includes("9/10") || c.includes("💎")) return 20;
			if (c.includes("excellent") || c.includes("8/10") || c.includes("🎖️")) return 25;
			if (c.includes("good") || c.includes("7/10") || c.includes("⚡")) return 30;
			if (c.includes("match worn") || c.includes("fair") || c.includes("6/10") || c.includes("⚽")) return 35;
			if (c.includes("standard") || c.includes("archive") || c.includes("🏷️")) return 40;
			return 45;
		};

		const rankA = getPriorityRank(a.condition);
		const rankB = getPriorityRank(b.condition);
		if (rankA !== rankB) return rankA - rankB;
		return 0;
	});
}

function buildDevProducts(): DevProduct[] {
	const mergedPieces = listAllCatalogPieces();
	return mergedPieces.map((piece, index) => {
		const isCustom = piece.isCustom;
		const hasFrames =
			!isCustom &&
			piece.slug !== "racing-stripe-football-jersey" &&
			frameSequence(piece.slug).length > 2;
		const photos =
			piece.photos && piece.photos.length > 0 && piece.photos[0]?.trim()
				? piece.photos
				: isCustom
					? ["/catalog/racing-stripe-football-jersey-front.webp", "/catalog/racing-stripe-football-jersey-side.webp"]
					: [`/catalog/${piece.slug}-front.webp`, `/catalog/${piece.slug}-side.webp`];
		const allowRack = piece.showOnRack !== false && piece.tag !== "gear" && piece.category !== "footwear";
		const allowCustomizable =
			piece.customizable !== false && piece.tag !== "gear" && piece.category !== "footwear";
		return {
			slug: piece.slug,
			title: piece.title,
			headline: `${piece.era}, ${piece.size}, ${piece.condition}`,
			description: piece.description,
			metadata: {
				era: piece.era,
				condition: piece.condition,
				size: piece.size,
				...(piece.measures ?? {}),
				sort: String((index + 1) * 10),
				kind: piece.measures && "waist" in piece.measures ? "bottom" : "top",
				rack: allowRack ? "1" : "0",
				customizable: allowCustomizable ? "1" : "0",
				team_eligible: (piece.teamEligible ?? (piece.category === "jersey")) ? "1" : "0",
				stock_count: String(
					piece.sold === true
						? 0
						: typeof piece.stockCount === "number"
							? Math.max(0, Math.floor(piece.stockCount))
							: 10,
				),
				...(piece.tag ? { tag: piece.tag } : {}),
				...(piece.category ? { category: piece.category } : {}),
				...(hasFrames ? { frames: "1" } : {}),
				starter: isCustom ? "0" : "1",
			},
			photos,
			options: [{ name: "size", values: [piece.size] }],
			price: () => piece.price,
			soldOut: () => piece.sold === true || piece.stockCount === 0,
		};
	});
}

export async function decrementPieceStockLocal(slug: string, qty: number): Promise<number | null> {
	const safeQty = Math.max(1, Math.floor(qty || 1));
	const all = listAllCatalogPieces();
	const target = all.find((p) => p.slug === slug);
	if (!target) return null;
	const currentStock =
		target.sold === true ? 0 : typeof target.stockCount === "number" ? target.stockCount : 10;
	const nextStock = Math.max(0, currentStock - safeQty);
	await updatePieceOverride(slug, { stockCount: nextStock, sold: nextStock === 0 });
	return nextStock;
}

export const DEV_PRODUCTS: DevProduct[] = buildDevProducts();

export const UGX = { currency: "ugx", decimals: 0, displayDecimals: 0 };

function amount(ugx: number): Amount {
	return { units: Math.round(ugx), money: UGX };
}

function combinations(options: DevProduct["options"]): string[][] {
	return options.reduce<string[][]>(
		(all, option) => all.flatMap((prefix) => option.values.map((value) => [...prefix, value])),
		[[]],
	);
}

function plansOf(product: DevProduct): PlanChoice[] {
	return combinations(product.options).map((values, index) => ({
		id: `dev-${product.slug}-${index}`,
		title: values.length > 0 ? values.join(", ") : null,
		price: amount(product.price(values)),
		shownPrice: amount(product.price(values)),
		attributes:
			product.options.length > 0
				? Object.fromEntries(product.options.map((option, at) => [option.name, values[at] ?? ""]))
				: null,
		available: !product.soldOut?.(values),
		checkout: null,
		note: product.note?.(values) ?? null,
	}));
}

export function devCatalogItems(): CatalogItem[] {
	return buildDevProducts()
		.map((product) => {
			const plans = plansOf(product);
			const opening = plans[0];
			return {
				id: `dev-${product.slug}`,
				title: product.title,
				slug: product.slug,
				image: product.photos[0] ?? null,
				photos: product.photos,
				headline: product.headline,
				description: product.description,
				priceLabel: opening?.shownPrice ? money(opening.shownPrice.units, UGX) : null,
				meta: shopMeta(product.metadata),
				quick: plans.length === 1 && opening ? { planId: opening.id, price: opening.shownPrice } : null,
				variants: plans.map((plan) => ({
					planId: plan.id,
					attributes: plan.attributes ?? {},
					available: plan.available,
					price: plan.shownPrice,
				})),
			};
		})
		.sort((a, b) => a.meta.sort - b.meta.sort);
}

export function devProductView(slug: string): ProductView | null {
	const product = buildDevProducts().find(
		(entry) => entry.slug === slug || `dev-${entry.slug}` === slug,
	);
	if (!product) return null;
	const plans = plansOf(product);
	return {
		id: `dev-${product.slug}`,
		title: product.title,
		headline: product.headline,
		description: product.description,
		image: product.photos[0] ?? null,
		gallery: product.photos,
		options: product.options.map((option) => ({
			name: option.name,
			label: option.name.charAt(0).toUpperCase() + option.name.slice(1),
			values: option.values,
		})),
		plans,
		defaultPlanId: plans[0]?.id ?? null,
	};
}

export function devProductMeta(slug: string) {
	const product = buildDevProducts().find(
		(entry) => entry.slug === slug || `dev-${entry.slug}` === slug,
	);
	return shopMeta(product?.metadata ?? null);
}
