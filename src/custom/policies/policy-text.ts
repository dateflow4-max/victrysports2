import { storeName, storeText, supportEmail } from "../store";
import { STORE_CONFIG } from "../store.config";

// The store's own policies, as words: what /policies/<slug> shows while the
// business has published no document for it in Whop, and what `bun run
// import`'s Connect CJ publishes to the business's Whop account (as PDFs,
// dropship/policy-pdf.ts) when a policy is missing there. One text for both,
// so the page and the published document never say different things.
//
// A policy written in store.config.ts (`policyText`) wins. Otherwise the
// text below, built from the store's own settings: its guarantee, delivery
// estimate, support email and the countries it ships to. Read it before
// taking orders, and keep every line true for this store. Browser-safe.

/** The policies a Whop account holds as documents, in the order they're published. */
export const STORE_POLICIES = [
	"refund-policy",
	"privacy-policy",
	"terms-of-service",
	"shipping-policy",
] as const;

export type StorePolicySlug = (typeof STORE_POLICIES)[number];

export type PolicySection = { heading: string | null; paragraphs: string[] };

export type StorePolicy = {
	slug: StorePolicySlug;
	title: string;
	sections: PolicySection[];
};

export const STORE_POLICY_TITLES: Record<StorePolicySlug, string> = {
	"refund-policy": "Refund policy",
	"privacy-policy": "Privacy policy",
	"terms-of-service": "Terms of service",
	"shipping-policy": "Shipping policy",
};

type Context = {
	/** The business's name in Whop, else the store's name. */
	businessName: string | null;
	/**
	 * The live store's https://<route>.whop.site address, for a document
	 * read away from the store (a PDF): page names then carry it.
	 */
	origin?: string | null;
};

function page(context: Context, path: string, name: string): string {
	return context.origin ? `${name} (${context.origin}${path})` : name;
}

/** How to reach the store, as the end of a sentence. */
function writeTo(context: Context): string {
	const email = supportEmail();
	return email
		? `email ${email}`
		: `use the store's ${page(context, "/policies/contact-information", "Contact information page")}`;
}

function owned(slug: StorePolicySlug): PolicySection[] | null {
	const own = STORE_CONFIG.policyText[slug].trim();
	if (!own) return null;
	return [
		{
			heading: null,
			paragraphs: storeText(own)
				.split(/\n\s*\n/)
				.map((paragraph) => paragraph.trim())
				.filter(Boolean),
		},
	];
}

function refund(context: Context): PolicySection[] {
	return [
		{ heading: "Damaged or wrong items", paragraphs: [STORE_CONFIG.guarantee.body] },
		{
			heading: "How to ask",
			paragraphs: [
				`To ask for a replacement or a refund, ${writeTo(context)} or reply in your WhatsApp order thread with your order number and a photo of the item.`,
			],
		},
		{
			heading: "Refunds",
			paragraphs: [
				"Approved refunds are returned via Mobile Money or the payment method used when confirming your order.",
			],
		},
	];
}

function privacy(context: Context): PolicySection[] {
	const seller = context.businessName ?? storeName("This store");
	return [
		{
			heading: "What we collect",
			paragraphs: [
				"When you place an order through WhatsApp checkout, we collect your name, phone number, optional email, delivery address or GPS pin, and the items or custom jersey specs you ordered.",
			],
		},
		{
			heading: "How we use it",
			paragraphs: [
				"To prepare, press, and deliver your order or reserve it for in-store pickup in Kampala. Your order number and contact details let you follow order status on Track your order.",
				`${seller} doesn't sell your personal information.`,
			],
		},
		{
			heading: "On this device",
			paragraphs: [
				"The store keeps your bag and recent order numbers on your device, so they're still there when you come back.",
			],
		},
		{
			heading: "Your choices",
			paragraphs: [
				`To ask what we hold about you, or to have it deleted, ${writeTo(context)}.`,
			],
		},
	];
}

function terms(context: Context): PolicySection[] {
	const seller = context.businessName ?? storeName("This store");
	return [
		{
			heading: "Who you buy from",
			paragraphs: [`${seller} sells and dispatches the products in this store directly from our Kampala hub via WhatsApp checkout.`],
		},
		{
			heading: "Orders and prices",
			paragraphs: [
				"Prices are shown in US dollars. Once your WhatsApp order is confirmed with our dispatch desk, we reserve one-of-one items and begin any custom jersey printing. If we can't fill an order, any payment made is refunded in full.",
			],
		},
		{
			heading: "Delivery",
			paragraphs: [
				`${STORE_CONFIG.deliveryEstimate} The ${page(context, "/policies/shipping-policy", "shipping policy")} has the details.`,
			],
		},
		{
			heading: "Returns and refunds",
			paragraphs: [`The ${page(context, "/policies/refund-policy", "refund policy")} says what we replace or refund, and how to ask.`],
		},
		{
			heading: "Using the products",
			paragraphs: ["Use each product as its listing and care instructions describe."],
		},
		{
			heading: "Questions",
			paragraphs: [`About an order or these terms, ${writeTo(context)}.`],
		},
	];
}

function shipping(context: Context): PolicySection[] {
	return [
		{ heading: "Pickup and delivery", paragraphs: ["Pick up at Arua Park Plaza, Shop A2-144, Ben Kiwanuka Street, Kampala, or share your GPS pin at checkout for rider dispatch."] },
		{ heading: "Cost", paragraphs: ["Local rider coordination and pickup preparation are handled transparently when confirming your WhatsApp order."] },
		{
			heading: "Delivery time",
			paragraphs: [`${STORE_CONFIG.deliveryEstimate} Our Kampala shop team packs and dispatches every order directly.`],
		},
		{
			heading: "Tracking",
			paragraphs: [
				`Follow your order status anytime on ${page(context, "/track", "Track your order")} using your order number.`,
			],
		},
		{
			heading: "Problems with a delivery",
			paragraphs: [`If your parcel is late, lost or arrives damaged, ${writeTo(context)} with your order number.`],
		},
	];
}

/** One of the store's policies: store.config.ts's own text when it has one, else the store's default. */
export function storePolicy(slug: StorePolicySlug, context: Context): StorePolicy {
	const sections =
		owned(slug) ??
		(slug === "refund-policy"
			? refund(context)
			: slug === "privacy-policy"
				? privacy(context)
				: slug === "terms-of-service"
					? terms(context)
					: shipping(context));
	return { slug, title: STORE_POLICY_TITLES[slug], sections };
}

export function isStorePolicy(slug: string): slug is StorePolicySlug {
	return (STORE_POLICIES as readonly string[]).includes(slug);
}

/** "refund, privacy and terms": the policies, in words. */
export function policyNames(slugs: readonly StorePolicySlug[]): string {
	const names = slugs.map((slug) => STORE_POLICY_TITLES[slug].replace(/ (policy|of service)$/, "").toLowerCase());
	if (names.length <= 1) return names[0] ?? "";
	return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
