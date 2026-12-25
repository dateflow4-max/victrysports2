// whop-storefront-overlay: 2 (keep this line: whop-app-new reads it)
import { createFileRoute } from "@tanstack/react-router";
import { PreviewCheckout } from "../custom/checkout/PreviewCheckout";
import { tabTitle } from "../custom/store";

// dropship: direct store checkout with Mobile Money, Card, Cash on Delivery,
// GPS driver pinning, and Kampala in-store pickup (Whop payments disabled).
export const Route = createFileRoute("/checkout/$planId")({
	component: CheckoutRoute,
	validateSearch: (search: Record<string, unknown>) => search,
	head: () => ({
		meta: tabTitle("Checkout"),
	}),
});

function CheckoutRoute() {
	return <PreviewCheckout />;
}
