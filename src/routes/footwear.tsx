import { createFileRoute } from "@tanstack/react-router";
import { tabTitle } from "../custom/store";
import { FootwearStudio } from "../shop/ui/FootwearStudio";

export const Route = createFileRoute("/footwear")({
	validateSearch: (search: Record<string, unknown>): { shoe?: string } =>
		typeof search.shoe === "string" && search.shoe ? { shoe: search.shoe.slice(0, 60) } : {},
	head: () => ({
		meta: tabTitle("Footwear & Jewelry"),
	}),
	component: FootwearRoute,
});

function FootwearRoute() {
	const { shoe } = Route.useSearch();
	return <FootwearStudio initialShoeId={shoe} />;
}
