import { createFileRoute } from "@tanstack/react-router";
import { DEFAULT_SITE_URL } from "../custom/link-preview";
import { tabTitle } from "../custom/store";
import { JerseyCustomizer } from "../shop/ui/JerseyCustomizer";

const CUSTOMIZE_TITLE = "Custom Jersey Printing & Team Kits (5–50) | Victory Sports Hub UG";
const CUSTOMIZE_DESC =
	"Design custom football jerseys with player names, numbers, crests, patches, and bulk team squad discounts in Kampala, Uganda.";

export const Route = createFileRoute("/customize")({
	validateSearch: (search: Record<string, unknown>): { piece?: string; mode?: "team" | "single" } => ({
		...(typeof search.piece === "string" ? { piece: search.piece } : {}),
		...(search.mode === "team" || search.mode === "single" ? { mode: search.mode } : {}),
	}),
	head: () => ({
		meta: [
			...tabTitle("Custom Jersey Studio"),
			{ name: "description", content: CUSTOMIZE_DESC },
			{ property: "og:url", content: `${DEFAULT_SITE_URL}/customize` },
			{ property: "og:title", content: CUSTOMIZE_TITLE },
			{ property: "og:description", content: CUSTOMIZE_DESC },
			{ name: "twitter:title", content: CUSTOMIZE_TITLE },
			{ name: "twitter:description", content: CUSTOMIZE_DESC },
		],
		links: [{ rel: "canonical", href: `${DEFAULT_SITE_URL}/customize` }],
	}),
	component: JerseyCustomizer,
});
