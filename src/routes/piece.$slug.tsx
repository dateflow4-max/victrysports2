import { createFileRoute, useRouter } from "@tanstack/react-router";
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
		const data = await piecesNow();
		const piece = data.pieces.find((entry) => entry.slug === params.slug || entry.id === params.slug);
		return {
			data,
			slug: piece?.slug ?? params.slug,
			title: piece?.title ?? null,
			image: piece?.front ?? null,
			preview: piece ? previewLine(piece) : null,
		};
	},
	head: ({ loaderData }) => ({
		meta: [
			...tabTitle(loaderData?.title),
			...(loaderData?.title ? [{ property: "og:title", content: loaderData.title }] : []),
			...(loaderData?.preview
				? [
						{ name: "description", content: loaderData.preview },
						{ property: "og:description", content: loaderData.preview },
					]
				: []),
			...(loaderData?.image ? [{ property: "og:image", content: loaderData.image }] : []),
		],
	}),
	component: PieceRoute,
	errorComponent: PieceLoadFailed,
});

function PieceRoute() {
	useWarmCheckout();
	const { data, slug } = Route.useLoaderData();
	const piece = data.pieces.find((entry) => entry.slug === slug || entry.id === slug);
	const productSchema = piece
		? {
				"@context": "https://schema.org",
				"@type": "Product",
				name: piece.title,
				image: piece.front ? [piece.front] : [],
				description: piece.details || piece.title,
				sku: piece.slug,
				offers: {
					"@type": "Offer",
					price: piece.price?.units ?? 0,
					priceCurrency: "UGX",
					availability: piece.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
					url: `https://victorysports.netlify.app/piece/${piece.slug}`,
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
