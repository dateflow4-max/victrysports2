// whop-storefront-overlay: 2 (keep this line: whop-app-new reads it)
import { createFileRoute } from "@tanstack/react-router";
import { SHOP } from "../custom/shop.config";
import { tabTitle } from "../custom/store";
import { loadShop } from "../shop/catalog.functions";
import { AllPieces } from "../shop/ui/AllPieces";

// shop: every piece as a grid (src/shop/ui/AllPieces.tsx), whatever the
// label in the address: the header's Products link opens /collections/all.
// Each card opens the piece's own page.
type CollectionSearch = {
	cat?: "all" | "apparel" | "retro" | "footwear" | "gear";
	q?: string;
};

export const Route = createFileRoute("/collections/$label")({
	validateSearch: (search: Record<string, unknown>): CollectionSearch => {
		const cat =
			search.cat === "apparel" ||
			search.cat === "retro" ||
			search.cat === "footwear" ||
			search.cat === "gear" ||
			search.cat === "all"
				? search.cat
				: undefined;
		const q = typeof search.q === "string" && search.q.trim() ? search.q.slice(0, 120) : undefined;
		return { ...(cat ? { cat } : {}), ...(q ? { q } : {}) };
	},
	loader: () => loadShop(),
	head: () => ({ meta: tabTitle(SHOP.products.title) }),
	component: CollectionPage,
});

function CollectionPage() {
	const search = Route.useSearch();
	return (
		<AllPieces
			catalog={Route.useLoaderData()}
			initialTab={search.cat ?? "all"}
			initialQuery={search.q ?? ""}
		/>
	);
}
