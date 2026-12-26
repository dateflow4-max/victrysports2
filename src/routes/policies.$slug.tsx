import { createFileRoute, useRouter } from "@tanstack/react-router";
import { isPolicySlug } from "../custom/home/types";
import { DEFAULT_SITE_URL } from "../custom/link-preview";
import { loadPolicyPage } from "../custom/policies/policy.functions";
import {
	PolicyView,
	policyTitle,
	StorePage,
} from "../custom/policies/PolicyView";
import { tabTitle } from "../custom/store";

// The store's policies: refund-policy, privacy-policy, terms-of-service,
// shipping-policy and contact-information. Each shows the document the
// business published in Whop first, then the store's own settings
// (src/custom/store.config.ts).
export const Route = createFileRoute("/policies/$slug")({
	loader: ({ params }) => loadPolicyPage({ data: params.slug }),
	head: ({ params }) => ({
		// dropship: the store's name in the tab, as in the header.
		meta: tabTitle(isPolicySlug(params.slug) ? policyTitle(params.slug) : "Policies"),
		links: [{ rel: "canonical", href: `${DEFAULT_SITE_URL}/policies/${params.slug}` }],
	}),
	component: PolicyRoute,
	errorComponent: PolicyLoadFailed,
});

function PolicyRoute() {
	return <PolicyView page={Route.useLoaderData()} />;
}

function PolicyLoadFailed() {
	const router = useRouter();
	return (
		<StorePage>
			<p role="alert" className="sp-alert">
				This page didn't load.{" "}
				<button
					type="button"
					className="sp-link-button"
					onClick={() => void router.invalidate()}
				>
					Try again
				</button>
			</p>
		</StorePage>
	);
}
