import { createFileRoute } from "@tanstack/react-router";
import { DEFAULT_SITE_URL } from "../custom/link-preview";
import { AboutView } from "../custom/policies/PolicyView";
import { tabTitle } from "../custom/store";

const ABOUT_TITLE = "About Victory Sports Hub UG – Arua Park Plaza, Kampala";
const ABOUT_DESC =
	"Learn about Victory Sports Hub UG at Shop A2-144, Arua Park Plaza, Kampala — authentic jerseys, in-house heat-press printing, and match boots.";

export const Route = createFileRoute("/pages/about-us")({
	head: () => ({
		meta: [
			...tabTitle("About us"),
			{ name: "description", content: ABOUT_DESC },
			{ property: "og:url", content: `${DEFAULT_SITE_URL}/pages/about-us` },
			{ property: "og:title", content: ABOUT_TITLE },
			{ property: "og:description", content: ABOUT_DESC },
			{ name: "twitter:title", content: ABOUT_TITLE },
			{ name: "twitter:description", content: ABOUT_DESC },
		],
		links: [{ rel: "canonical", href: `${DEFAULT_SITE_URL}/pages/about-us` }],
	}),
	component: AboutView,
});
