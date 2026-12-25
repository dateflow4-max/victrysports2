import { listAllCatalogPieces } from "./dev-catalog";

export type ShoeCategory = "all" | "runner" | "court" | "cleat";

export type ShoeFinish = {
	id: string;
	label: string;
	swatch: string;
	filter: string;
	image?: string;
};

export type ShoeModel = {
	id: string;
	code: string;
	name: string;
	category: Exclude<ShoeCategory, "all">;
	subtitle: string;
	basePrice: number;
	image: string;
	shelfGlow: string;
	finishes: ShoeFinish[];
};

export const CATEGORY_NAME: Record<Exclude<ShoeCategory, "all">, string> = {
	runner: "Runner",
	court: "Court",
	cleat: "Match Cleat",
};

export const BASE_SHOE_MODELS: ShoeModel[] = [
	{
		id: "hangar-01",
		code: "HANGAR 01",
		name: "Cobalt Air Runner",
		category: "runner",
		subtitle: "Sculpted performance mesh with translucent full-length air unit",
		basePrice: 195000,
		image: "/footwear/cobalt-runner.webp",
		shelfGlow: "rgba(0, 255, 102, 0.45)",
		finishes: [
			{ id: "cobalt", label: "Signature Cobalt", swatch: "#2236FF", filter: "none" },
			{ id: "crimson", label: "Matchday Crimson", swatch: "#B91C1C", filter: "hue-rotate(138deg) saturate(1.15)" },
			{ id: "emerald", label: "Pitch Emerald", swatch: "#10B981", filter: "hue-rotate(-78deg) saturate(0.95)" },
			{ id: "obsidian", label: "Stealth Graphite", swatch: "#262626", filter: "saturate(0.12) brightness(0.92)" },
		],
	},
	{
		id: "plinth-02",
		code: "PLINTH 02",
		name: "Court Leather Terracotta",
		category: "court",
		subtitle: "Full-grain Italian calfskin with terracotta suede heel",
		basePrice: 185000,
		image: "/footwear/court-terracotta.webp",
		shelfGlow: "rgba(245, 158, 11, 0.45)",
		finishes: [
			{ id: "terracotta", label: "Terracotta Suede", swatch: "#C2512D", filter: "none" },
			{ id: "forest", label: "Forest Heel", swatch: "#10B981", filter: "hue-rotate(105deg) saturate(0.95)" },
			{ id: "cobalt-heel", label: "Victory Cobalt", swatch: "#2236FF", filter: "hue-rotate(-145deg) saturate(1.15)" },
			{ id: "triple-chalk", label: "Archive Chalk", swatch: "#D6D3CD", filter: "saturate(0.15) brightness(1.03)" },
		],
	},
	{
		id: "aero-03",
		code: "AERO 03",
		name: "Emerald Knit Match Cleat",
		category: "cleat",
		subtitle: "Engineered sock-knit upper with molded firm-ground stud plate",
		basePrice: 220000,
		image: "/footwear/emerald-cleat.webp",
		shelfGlow: "rgba(16, 185, 129, 0.55)",
		finishes: [
			{ id: "emerald", label: "Forest Emerald", swatch: "#10B981", filter: "none" },
			{ id: "royal", label: "Royal Pitch Blue", swatch: "#1D4ED8", filter: "hue-rotate(68deg) saturate(1.25)" },
			{ id: "ruby", label: "Crimson Boot", swatch: "#991B1B", filter: "hue-rotate(195deg) saturate(1.2)" },
			{ id: "stealth", label: "Midnight Knit", swatch: "#18181B", filter: "saturate(0.15) brightness(0.84)" },
		],
	},
	{
		id: "tier-04",
		code: "TIER 04",
		name: "Onyx Suede Turf Trainer",
		category: "cleat",
		subtitle: "Obsidian suede & breathable mesh with lugged turf traction",
		basePrice: 180000,
		image: "/footwear/onyx-trainer.webp",
		shelfGlow: "rgba(34, 54, 255, 0.42)",
		finishes: [
			{ id: "onyx", label: "Obsidian Metallic", swatch: "#1F2937", filter: "none" },
			{ id: "platinum", label: "Washed Concrete", swatch: "#9CA3AF", filter: "brightness(1.24) contrast(0.95)" },
			{ id: "navy-tint", label: "Deep Navy Wash", swatch: "#1E3A8A", filter: "sepia(0.35) hue-rotate(185deg) saturate(1.6)" },
		],
	},
	{
		id: "hangar-05",
		code: "HANGAR 05",
		name: "Crimson Velocity Runner",
		category: "runner",
		subtitle: "Deep crimson knit shell with visible heel cushion chamber",
		basePrice: 210000,
		image: "/footwear/crimson-runner.webp",
		shelfGlow: "rgba(220, 38, 38, 0.52)",
		finishes: [
			{ id: "crimson-base", label: "Scarlet Red", swatch: "#DC2626", filter: "none" },
			{ id: "gold-amber", label: "Solar Amber", swatch: "#F59E0B", filter: "hue-rotate(36deg) saturate(1.1)" },
			{ id: "violet", label: "Ultraviolet", swatch: "#7C3AED", filter: "hue-rotate(-72deg) saturate(1.05)" },
		],
	},
	{
		id: "plinth-06",
		code: "PLINTH 06",
		name: "Court Leather Forest",
		category: "court",
		subtitle: "Clean white grain upper paired with pitch-green heel tab",
		basePrice: 185000,
		image: "/footwear/forest-court.webp",
		shelfGlow: "rgba(16, 185, 129, 0.48)",
		finishes: [
			{ id: "forest-base", label: "Pitch Green", swatch: "#10B981", filter: "none" },
			{ id: "burgundy", label: "Wine Suede", swatch: "#9F1239", filter: "hue-rotate(-135deg) saturate(1.1)" },
			{ id: "slate", label: "Muted Slate", swatch: "#64748B", filter: "saturate(0.25) brightness(1.02)" },
		],
	},
];

function inferShoeCategory(title: string, era: string): Exclude<ShoeCategory, "all"> {
	const text = `${title} ${era}`.toLowerCase();
	if (text.includes("cleat") || text.includes("boot") || text.includes("turf") || text.includes("stud")) {
		return "cleat";
	}
	if (text.includes("court") || text.includes("leather") || text.includes("trainer")) {
		return "court";
	}
	return "runner";
}

export function listAllShoes(): ShoeModel[] {
	const customFootwear = listAllCatalogPieces().filter(
		(piece) => piece.category === "footwear" && !piece.sold,
	);
	const merged: ShoeModel[] = [...BASE_SHOE_MODELS];
	customFootwear.forEach((piece, idx) => {
		if (merged.some((s) => s.id === piece.slug)) return;
		const mainImage = piece.photos?.[0] || "/footwear/cobalt-runner.webp";
		const mappedFinishes: ShoeFinish[] =
			Array.isArray(piece.colorways) && piece.colorways.length > 0
				? piece.colorways.map((cw, cIdx) => ({
						id: cw.id || `cw-${cIdx + 1}`,
						label: cw.label || `Colorway ${cIdx + 1}`,
						swatch: cw.swatch || "#111827",
						filter: "none",
						image: cw.image?.trim() || mainImage,
					}))
				: [
						{
							id: "standard",
							label: piece.era || "Original Finish",
							swatch: "#111111",
							filter: "none",
							image: mainImage,
						},
					];
		merged.unshift({
			id: piece.slug,
			code: `STUDIO ${String(BASE_SHOE_MODELS.length + idx + 1).padStart(2, "0")}`,
			name: piece.title,
			category: inferShoeCategory(piece.title, piece.era || ""),
			subtitle: piece.description || `${piece.era || "New"} · ${piece.condition || "Fresh"}`,
			basePrice: piece.price,
			image: mappedFinishes[0]?.image || mainImage,
			shelfGlow: "rgba(34, 54, 255, 0.35)",
			finishes: mappedFinishes,
		});
	});
	return merged;
}
