export type StoreCategory = {
	id: string;
	label: string;
	isDefault?: boolean;
};

export const DEFAULT_CATEGORIES: StoreCategory[] = [
	{ id: "all", label: "All", isDefault: true },
	{ id: "jersey", label: "Jerseys", isDefault: true },
	{ id: "team_kits", label: "Team Kits", isDefault: true },
	{ id: "retro", label: "Retro & Vintage", isDefault: true },
	{ id: "shirt", label: "Shirts & Tops", isDefault: true },
	{ id: "outerwear", label: "Jackets & Outerwear", isDefault: true },
	{ id: "pants", label: "Pants & Shorts", isDefault: true },
	{ id: "footwear", label: "Footwear", isDefault: true },
	{ id: "gear", label: "Balls & Gear", isDefault: true },
];

const CATEGORIES_KEY = "victory_store_categories";

type GlobalWithCategories = typeof globalThis & {
	__victoryFirestoreCategories?: StoreCategory[];
	__victoryFirestoreCatsLoaded?: boolean;
};

export function setFirestoreCategoriesCache(categories: StoreCategory[]): void {
	const g = globalThis as GlobalWithCategories;
	g.__victoryFirestoreCategories = categories;
	g.__victoryFirestoreCatsLoaded = true;
	if (typeof window !== "undefined") {
		try {
			const map = new Map<string, StoreCategory>();
			for (const def of DEFAULT_CATEGORIES) map.set(def.id, def);
			for (const cat of categories) {
				if (cat?.id && cat?.label) map.set(cat.id, cat);
			}
			window.localStorage.setItem(CATEGORIES_KEY, JSON.stringify(Array.from(map.values())));
		} catch {
			// ignore storage error
		}
		window.dispatchEvent(new Event("victory:categories-update"));
		window.dispatchEvent(new Event("victory:admin-update"));
	}
}

export function loadStoreCategories(): StoreCategory[] {
	const g = globalThis as GlobalWithCategories;
	const map = new Map<string, StoreCategory>();
	for (const def of DEFAULT_CATEGORIES) map.set(def.id, def);

	if (g.__victoryFirestoreCatsLoaded && Array.isArray(g.__victoryFirestoreCategories)) {
		for (const item of g.__victoryFirestoreCategories) {
			if (item && typeof item.id === "string" && typeof item.label === "string") {
				map.set(item.id, {
					id: item.id,
					label: item.label,
					isDefault: item.isDefault ?? false,
				});
			}
		}
		return Array.from(map.values());
	}

	if (typeof window === "undefined") return Array.from(map.values());
	try {
		const raw = window.localStorage.getItem(CATEGORIES_KEY);
		if (raw) {
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed) && parsed.length > 0) {
				for (const item of parsed) {
					if (item && typeof item.id === "string" && typeof item.label === "string") {
						map.set(item.id, {
							id: item.id,
							label: item.label,
							isDefault: item.isDefault ?? false,
						});
					}
				}
			}
		}
	} catch {
		// fallback
	}
	return Array.from(map.values());
}

export function saveStoreCategories(list: StoreCategory[]): void {
	const g = globalThis as GlobalWithCategories;
	if (g.__victoryFirestoreCatsLoaded) {
		g.__victoryFirestoreCategories = list.filter((c) => !c.isDefault);
	}
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(CATEGORIES_KEY, JSON.stringify(list));
		window.dispatchEvent(new Event("victory:categories-update"));
		window.dispatchEvent(new Event("victory:admin-update"));
	} catch {
		// ignore
	}
}

export function addStoreCategory(id: string, label: string): StoreCategory[] {
	const current = loadStoreCategories();
	const cleanId = id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 50);
	const cleanLabel = label.trim().slice(0, 60);
	if (!cleanId || !cleanLabel) return current;
	const filtered = current.filter((c) => c.id !== cleanId);
	const next = [...filtered, { id: cleanId, label: cleanLabel, isDefault: false }];
	saveStoreCategories(next);
	return next;
}

export function removeStoreCategory(id: string): StoreCategory[] {
	const current = loadStoreCategories();
	const next = current.filter((c) => c.id !== id);
	saveStoreCategories(next);
	return next;
}
