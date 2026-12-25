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
	hasItem: (idOrSlug: string) => boolean;
	clear: () => void;
}

const WISHLIST_KEY = "victory_sports_wishlist";

export const useWishlistStore = create<WishlistState>()(
	persist(
		(set, get) => ({
			items: [],
			toggleItem: (item) => {
				const current = get().items;
				const exists = current.some((i) => i.id === item.id || i.slug === item.slug);
				if (exists) {
					set({
						items: current.filter((i) => i.id !== item.id && i.slug !== item.slug),
					});
				} else {
					set({ items: [item, ...current] });
				}
			},
			addItem: (item) => {
				const current = get().items;
				if (!current.some((i) => i.id === item.id || i.slug === item.slug)) {
					set({ items: [item, ...current] });
				}
			},
			removeItem: (idOrSlug) => {
				set((state) => ({
					items: state.items.filter((i) => i.id !== idOrSlug && i.slug !== idOrSlug),
				}));
			},
			hasItem: (idOrSlug) => {
				return get().items.some((i) => i.id === idOrSlug || i.slug === idOrSlug);
			},
			clear: () => set({ items: [] }),
		}),
		{
			name: WISHLIST_KEY,
			storage: createJSONStorage(() => localStorage),
			skipHydration: false,
		},
	),
);
