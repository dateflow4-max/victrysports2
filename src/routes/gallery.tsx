import { createFileRoute } from "@tanstack/react-router";
import { DEFAULT_SITE_URL } from "../custom/link-preview";
import { tabTitle } from "../custom/store";
import { StoreGallery } from "../shop/ui/StoreGallery";

const GALLERY_TITLE = "Kampala Showroom Gallery – Arua Park Plaza | Victory Sports Hub UG";
const GALLERY_DESC =
	"Step inside Victory Sports Hub UG at Shop A2-144, Arua Park Plaza, Kampala: jersey racks, heat-press custom studio & footwear wall.";

export const Route = createFileRoute("/gallery")({
	head: () => ({
		meta: [
			...tabTitle("Store Gallery"),
			{ name: "description", content: GALLERY_DESC },
			{ property: "og:url", content: `${DEFAULT_SITE_URL}/gallery` },
			{ property: "og:title", content: GALLERY_TITLE },
			{ property: "og:description", content: GALLERY_DESC },
			{ name: "twitter:title", content: GALLERY_TITLE },
			{ name: "twitter:description", content: GALLERY_DESC },
		],
		links: [{ rel: "canonical", href: `${DEFAULT_SITE_URL}/gallery` }],
	}),
	component: StoreGallery,
});
