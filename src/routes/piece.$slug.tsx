import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadOrigin } from "../custom/layout/link-preview.functions";
import { absoluteUrl, LINK_PREVIEW, resolveOrigin } from "../custom/link-preview";
import { tabTitle } from "../custom/store";
import { previewLine } from "../shop/piece-preview";
import { piecesNow } from "../shop/pieces-now";
import { PiecePage } from "../shop/ui/PiecePage";
import { useWarmCheckout } from "../shop/warm-checkout";

// A piece's own page (src/shop/ui/PiecePage.tsx), the address to send ads
// to: the grid of every piece and the pieces under the buy box link here.
// The rack opens a piece in place instead (/?piece=<slug>, and
// /products/<slug> opens the rack with that piece). A product the store
// doesn't show, like the $0 product Whop gives every website app, is not
// found.
export const Route = createFileRoute("/piece/$slug")({
	staleTime: 30_000,
	loader: async ({ params }) => {
		const [data, rawOrigin] = await Promise.all([
			piecesNow(),
			loadOrigin().catch(() => null),
		]);
		const origin = resolveOrigin(rawOrigin);
		const piece = data.pieces.find((entry) => entry.slug === params.slug || entry.id === params.slug);
		return {
			data,
			origin,
			slug: piece?.slug ?? params.slug,
			title: piece?.title ?? null,
			image: piece ? absoluteUrl(piece.front, origin) : `${origin}${LINK_PREVIEW.image}`,
			preview: piece ? previewLine(piece) : LINK_PREVIEW.description,
		};
	},
	head: ({ loaderData }) => {
		const origin = resolveOrigin(loaderData?.origin);
		const pageUrl = `${origin}/piece/${loaderData?.slug ?? ""}`;
		const title = loaderData?.title ? `${loaderData.title} | Victory Sports Hub UG` : LINK_PREVIEW.title;
		const description = loaderData?.preview ?? LINK_PREVIEW.description;
		const image = loaderData?.image ?? `${origin}${LINK_PREVIEW.image}`;
		return {
			meta: [
				...tabTitle(loaderData?.title),
				{ name: "description", content: description },
				{ property: "og:type", content: "product" },
				{ property: "og:url", content: pageUrl },
				{ property: "og:title", content: title },
				{ property: "og:description", content: description },
				{ property: "og:image", content: image },
				{ property: "og:image:secure_url", content: image },
				{ name: "twitter:url", content: pageUrl },
				{ name: "twitter:title", content: title },
				{ name: "twitter:description", content: description },
				{ name: "twitter:image", content: image },
			],
			links: [{ rel: "canonical", href: pageUrl }],
		};
	},
	component: PieceRoute,
	errorComponent: PieceLoadFailed,
});

function PieceRoute() {
	useWarmCheckout();
	const { data, slug, origin } = Route.useLoaderData();
	const piece = data.pieces.find((entry) => entry.slug === slug || entry.id === slug);
	const siteOrigin = resolveOrigin(origin);
	const productSchema = piece
		? {
				"@context": "https://schema.org",
				"@type": "Product",
				name: piece.title,
				image: piece.front ? [absoluteUrl(piece.front, siteOrigin)] : [],
				description: piece.details || piece.title,
				sku: piece.slug,
				offers: {
					"@type": "Offer",
					price: piece.price?.units ?? 0,
					priceCurrency: "UGX",
					availability: piece.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
					url: `${siteOrigin}/piece/${piece.slug}`,
					seller: {
						"@type": "Organization",
						name: "Victory Sports Hub UG",
					},
				},
			}
		: null;

	return (
		<>
			{productSchema ? (
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
				/>
			) : null}
			<PiecePage data={data} slug={slug} />
		</>
	);
}

// A piece the store couldn't read right now is offered again, never shown
// as gone.
function PieceLoadFailed() {
	const router = useRouter();
	return (
		<div className="m-wrap" style={{ paddingBlock: "96px" }}>
			<p role="alert">
				This piece didn't load.{" "}
				<button type="button" className="m-btn m-btn-line" onClick={() => void router.invalidate()}>
					Try again
				</button>
			</p>
		</div>
	);
}
