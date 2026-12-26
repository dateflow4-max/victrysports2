import { createFileRoute } from "@tanstack/react-router";
import { DEFAULT_SITE_URL } from "../custom/link-preview";
import { loadPolicyPage } from "../custom/policies/policy.functions";
import { PolicyView } from "../custom/policies/PolicyView";
import { tabTitle } from "../custom/store";

const CONTACT_TITLE = "Contact & Shop Directions – Arua Park Plaza | Victory Sports Hub UG";
const CONTACT_DESC =
	"Visit Shop A2-144, Arua Park Plaza, Ben Kiwanuka St, Kampala or message +256 744 899208 on WhatsApp for jerseys, printing, and boots.";

// The header's Contact link: the store's contact information, as on
// /policies/contact-information.
export const Route = createFileRoute("/pages/contact")({
	loader: () => loadPolicyPage({ data: "contact-information" }),
	head: () => ({
		meta: [
			...tabTitle("Contact"),
			{ name: "description", content: CONTACT_DESC },
			{ property: "og:url", content: `${DEFAULT_SITE_URL}/pages/contact` },
			{ property: "og:title", content: CONTACT_TITLE },
			{ property: "og:description", content: CONTACT_DESC },
			{ name: "twitter:title", content: CONTACT_TITLE },
			{ name: "twitter:description", content: CONTACT_DESC },
		],
		links: [{ rel: "canonical", href: `${DEFAULT_SITE_URL}/pages/contact` }],
	}),
	component: ContactPage,
});

function ContactPage() {
	return <PolicyView page={Route.useLoaderData()} />;
}
