// whop-storefront-overlay: 2 (keep this line: whop-app-new reads it)
import { createFileRoute, getRouteApi, notFound, useRouter } from "@tanstack/react-router";
import { loadOrigin } from "../custom/layout/link-preview.functions";
import { absoluteUrl, LINK_PREVIEW, resolveOrigin } from "../custom/link-preview";
import { tabTitle } from "../custom/store";
import { previewLine } from "../shop/piece-preview";
import { loadRack } from "../shop/rack.functions";
import { RackView } from "../shop/ui/Rack";
import { useWarmCheckout } from "../shop/warm-checkout";

// shop: a piece's own address (links, ads, the link preview) opens the rack
// with that piece in the product view. A product the rack doesn't show,
// like the $0 product Whop gives every website app, is not found.
const root = getRouteApi("__root__");

export const Route = createFileRoute("/products/$slug")({
	loader: async ({ params }) => {
		const [data, rawOrigin] = await Promise.all([
			loadRack(),
			loadOrigin().catch(() => null),
		]);
		const origin = resolveOrigin(rawOrigin);
		const piece = data.pieces.find((entry) => entry.slug === params.slug || entry.id === params.slug);
		if (!piece && !data.unread) throw notFound();
		return {
			data,
			origin,
			slug: piece?.slug ?? params.slug,
			title: piece?.title ?? null,
			image: piece ? absoluteUrl(piece.front, origin) : `${origin}${LINK_PREVIEW.image}`,
			preview: piece
				? previewLine({ ...piece, photos: piece.front ? [piece.front] : [], tagSize: null })
				: LINK_PREVIEW.description,
		};
	},
	head: ({ loaderData }) => {
		const origin = resolveOrigin(loaderData?.origin);
		const pageUrl = `${origin}/products/${loaderData?.slug ?? ""}`;
		const title = loaderData?.title ? `${loaderData.title} | Victory Sports Hub UG` : LINK_PREVIEW.title;
		const description = loaderData?.preview ?? LINK_PREVIEW.description;
		const image = loaderData?.image ?? `${origin}${LINK_PREVIEW.image}`;
		return {
			meta: [
				...tabTitle(loaderData?.title),
				{ name: "description", content: description },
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
			links: [
				{
					rel: "canonical",
					href: loaderData?.slug
						? `${origin}/piece/${loaderData.slug}`
						: `${origin}/collections/all`,
				},
			],
		};
	},
	component: ProductPage,
	errorComponent: ProductLoadFailed,
});

function ProductPage() {
	useWarmCheckout();
	const { data, slug } = Route.useLoaderData();
	const storeName = root.useLoaderData()?.storeName || "Store";
	return <RackView data={data} storeName={storeName} openSlug={slug} />;
}

// A piece the store couldn't read right now is offered again, never shown
// as gone.
function ProductLoadFailed() {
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
