import { createFileRoute } from "@tanstack/react-router";
import { DEFAULT_SITE_URL } from "../custom/link-preview";
import { tabTitle } from "../custom/store";
import { FootwearStudio } from "../shop/ui/FootwearStudio";

const FOOTWEAR_TITLE = "Footwear Studio – Football Cleats & Trainers | Victory Sports Hub UG";
const FOOTWEAR_DESC =
	"Explore firm-ground match cleats, turf trainers, and court sneakers in US sizes 6–13 with free fitting at Arua Park Plaza, Kampala.";

export const Route = createFileRoute("/footwear")({
	validateSearch: (search: Record<string, unknown>): { shoe?: string } =>
		typeof search.shoe === "string" && search.shoe ? { shoe: search.shoe.slice(0, 60) } : {},
	head: () => ({
		meta: [
			...tabTitle("Footwear Studio"),
			{ name: "description", content: FOOTWEAR_DESC },
			{ property: "og:url", content: `${DEFAULT_SITE_URL}/footwear` },
			{ property: "og:title", content: FOOTWEAR_TITLE },
			{ property: "og:description", content: FOOTWEAR_DESC },
			{ name: "twitter:title", content: FOOTWEAR_TITLE },
			{ name: "twitter:description", content: FOOTWEAR_DESC },
		],
		links: [{ rel: "canonical", href: `${DEFAULT_SITE_URL}/footwear` }],
	}),
	component: FootwearRoute,
});

function FootwearRoute() {
	const { shoe } = Route.useSearch();
	return <FootwearStudio initialShoeId={shoe} />;
}
