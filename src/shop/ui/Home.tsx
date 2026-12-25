import { Link } from "@tanstack/react-router";
import { SHOP } from "../../custom/shop.config";
import type { HomeData } from "../catalog.functions";
import { Stars } from "./Cards";
import { ProductPageView } from "./Pages";

// The home page is the store's product: its photos, options, packs and buy
// buttons (Pages.tsx `ProductPageView`), then reviews and the Browse Store section.
// The product is the first one in the catalog's order; its words come from
// Whop and src/custom/catalog.config.ts, the rest from
// src/custom/shop.config.ts.

export function RatingLine() {
	const reviews = SHOP.reviews;
	if (!reviews.rating) return null;
	return (
		<span className="m-rating">
			<Stars size={14} />
			<span>
				{reviews.rating} out of 5{reviews.count ? ` from ${reviews.count} reviews` : ""}
			</span>
		</span>
	);
}

export function Reviews() {
	const reviews = SHOP.reviews;
	if (reviews.items.length === 0) return null;
	return (
		<section className="m-sec" id="reviews" style={{ paddingTop: 80, paddingBottom: 80, gap: 32 }}>
			<div className="m-sec-head" style={{ alignItems: "flex-end" }}>
				<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
					<h2 className="m-h2">{reviews.title}</h2>
					<RatingLine />
				</div>
			</div>
			<div className="m-reviews">
				{reviews.items.map((review) => (
					<article key={review.who} className="m-review">
						<p>{review.quote}</p>
						<footer>
							<span>{review.who}</span>
							<span>{review.fit}</span>
						</footer>
					</article>
				))}
			</div>
		</section>
	);
}

export function Signup() {
	return (
		<section className="m-signup" style={{ textAlign: "center", justifyContent: "center", flexDirection: "column", gap: 20, paddingBlock: 80 }}>
			<div className="m-signup-copy" style={{ textAlign: "center", maxWidth: 600 }}>
				<h2 className="m-h2" style={{ textTransform: "uppercase", fontSize: "clamp(28px, 3.5vw, 48px)" }}>Explore Every Piece</h2>
				<span className="m-signup-note" style={{ fontSize: 16, display: "block", marginTop: 8 }}>
					Discover our full collection of vintage match jerseys, outerwear, footwear, and pro match gear.
				</span>
			</div>
			<Link className="m-btn m-btn-light" to="/collections/$label" params={{ label: "all" }} style={{ minWidth: 200, fontSize: 15, fontWeight: 700 }}>
				Browse Store →
			</Link>
		</section>
	);
}

export function HomeView(props: { data: HomeData }) {
	const { product, unread } = props.data;
	return (
		<>
			{product ? (
				<ProductPageView data={product} color={null} home />
			) : (
				<p role={unread ? "alert" : undefined} className="m-empty">
					{unread ? "The shop didn't load. Refresh the page to try again." : "New pieces are on their way. Check back soon."}
				</p>
			)}
			<Reviews />
			<Signup />
		</>
	);
}
