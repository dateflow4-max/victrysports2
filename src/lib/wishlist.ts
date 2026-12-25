import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface WishlistItem {
	id: string;
	slug: string;
	title: string;
	price: number;
	priceFormatted: string;
	size: string;
	image: string;
	category?: string;
}

interface WishlistState {
	items: WishlistItem[];
	toggleItem: (item: WishlistItem) => void;
	addItem: (item: WishlistItem) => void;
	removeItem: (idOrSlug: string) => void;
	replaceItems: (items: WishlistItem[]) => void;
	hasItem: (idOrSlug: string) => boolean;
	clear: () => void;
}

const WISHLIST_KEY = "victory_sports_wishlist";

function syncProfileWishlist(items: WishlistItem[]) {
	if (typeof window === "undefined") return;
	try {
		const raw = window.localStorage.getItem("victory_customer_profile");
		if (!raw) return;
		const parsed = JSON.parse(raw) as { email?: string };
		if (!parsed?.email) return;
		void import("../shop/supabase-store").then((m) =>
			m.syncSupabaseCustomerWishlist(parsed.email!, items),
		);
	} catch {
		// ignore storage errors
	}
}

export const useWishlistStore = create<WishlistState>()(
	persist(
		(set, get) => ({
			items: [],
			toggleItem: (item) => {
				const current = get().items;
				const exists = current.some((i) => i.id === item.id || i.slug === item.slug);
				const next = exists
					? current.filter((i) => i.id !== item.id && i.slug !== item.slug)
					: [item, ...current];
				set({ items: next });
				syncProfileWishlist(next);
			},
			addItem: (item) => {
				const current = get().items;
				if (!current.some((i) => i.id === item.id || i.slug === item.slug)) {
					const next = [item, ...current];
					set({ items: next });
					syncProfileWishlist(next);
				}
			},
			removeItem: (idOrSlug) => {
				const next = get().items.filter((i) => i.id !== idOrSlug && i.slug !== idOrSlug);
				set({ items: next });
				syncProfileWishlist(next);
			},
			replaceItems: (items) => {
				set({ items });
			},
			hasItem: (idOrSlug) => {
				return get().items.some((i) => i.id === idOrSlug || i.slug === idOrSlug);
			},
			clear: () => {
				set({ items: [] });
				syncProfileWishlist([]);
			},
		}),
		{
			name: WISHLIST_KEY,
			storage: createJSONStorage(() => localStorage),
			skipHydration: false,
		},
	),
);
