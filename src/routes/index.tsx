import { createFileRoute, getRouteApi, useNavigate, useRouter } from "@tanstack/react-router";
import { DEFAULT_SITE_URL, LINK_PREVIEW } from "../custom/link-preview";
import { loadRack } from "../shop/rack.functions";
import { RackView } from "../shop/ui/Rack";
import { useWarmCheckout } from "../shop/warm-checkout";

// The store's home page: the rack (src/shop/ui/Rack.tsx). Its pieces come
// from the store's Whop catalog on every visit (src/shop/rack.functions.ts);
// the words from src/custom/shop.config.ts. `?piece=<slug>` opens a piece,
// so the back button closes it again.
const root = getRouteApi("__root__");

export const Route = createFileRoute("/")({
	validateSearch: (search: Record<string, unknown>): { piece?: string } =>
		typeof search.piece === "string" && search.piece ? { piece: search.piece.slice(0, 120) } : {},
	loaderDeps: () => ({}),
	staleTime: 30_000,
	loader: () => loadRack(),
	head: () => ({
		meta: [
			{ title: LINK_PREVIEW.title },
			{ name: "description", content: LINK_PREVIEW.description },
			{ property: "og:url", content: `${DEFAULT_SITE_URL}/` },
			{ property: "og:title", content: LINK_PREVIEW.title },
			{ property: "og:description", content: LINK_PREVIEW.description },
			{ name: "twitter:title", content: LINK_PREVIEW.title },
			{ name: "twitter:description", content: LINK_PREVIEW.description },
		],
		links: [{ rel: "canonical", href: `${DEFAULT_SITE_URL}/` }],
	}),
	component: HomeRoute,
	errorComponent: HomeLoadFailed,
});

const HOME_FAQ_SCHEMA = {
	"@context": "https://schema.org",
	"@type": "FAQPage",
	"mainEntity": [
		{
			"@type": "Question",
			"name": "Where can I buy authentic football jerseys in Kampala, Uganda?",
			"acceptedAnswer": {
				"@type": "Answer",
				"text": "Visit Victory Sports Hub UG at Shop A2-144, Arua Park Plaza, Ben Kiwanuka Street in Kampala CBD, or order online at https://victorysportshub.store/ with same-day Kampala boda delivery and upcountry dispatch across Uganda.",
			},
		},
		{
			"@type": "Question",
			"name": "Do you offer custom jersey name and number printing in Kampala?",
			"acceptedAnswer": {
				"@type": "Answer",
				"text": "Yes. Victory Sports Hub UG does in-house heat-press printing for player names (+UGX 10,000), back numbers (+UGX 10,000), league/UCL sleeve patches (+UGX 5,000), and club crests.",
			},
		},
		{
			"@type": "Question",
			"name": "Can schools, corporate teams, and academies order bulk team kits?",
			"acceptedAnswer": {
				"@type": "Answer",
				"text": "Yes. Bulk team squad kits from 5 to 50 jerseys are available in our Custom Jersey Studio with mixed sizes (S to XXL) and tiered discounts of 5% off (5-9 kits), 10% off (10-19 kits), and 15% off (20+ kits).",
			},
		},
		{
			"@type": "Question",
			"name": "How do delivery and payments work at Victory Sports Hub UG?",
			"acceptedAnswer": {
				"@type": "Answer",
				"text": "Pay conveniently with MTN Mobile Money, Airtel Money, Visa, Mastercard, or cash on pickup at Arua Park Plaza. Kampala riders deliver the same day within hours, and upcountry parcels arrive within 1-2 business days.",
			},
		},
	],
};

function HomeRoute() {
	useWarmCheckout();
	const data = Route.useLoaderData();
	const { piece } = Route.useSearch();
	const storeName = root.useLoaderData()?.storeName || "Store";
	const navigate = useNavigate();
	return (
		<>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(HOME_FAQ_SCHEMA) }}
			/>
			<RackView
				data={data}
				storeName={storeName}
				openSlug={piece ?? null}
				onOpenSlug={(slug, swapped) => {
					if ((slug ?? null) === (piece ?? null)) return;
					void navigate({ to: "/", search: slug ? { piece: slug } : {}, replace: swapped, resetScroll: false });
				}}
			/>
		</>
	);
}

// A catalog Whop didn't answer in time is offered again, never shown as a
// store with no pieces.
function HomeLoadFailed() {
	const router = useRouter();
	return (
		<div className="m-wrap" style={{ paddingBlock: "96px" }}>
			<p role="alert">
				This store didn't load.{" "}
				<button type="button" className="m-btn m-btn-line" onClick={() => void router.invalidate()}>
					Try again
				</button>
			</p>
		</div>
	);
}
