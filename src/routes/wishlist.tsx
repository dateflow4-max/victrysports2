import { createFileRoute, Link } from "@tanstack/react-router";
import { tabTitle } from "../custom/store";
import { useWishlistStore } from "../lib/wishlist";

const WISHLIST_STYLES = `
.wl-root {
	max-width: 1080px;
	margin: 0 auto;
	padding: 32px var(--pad) 72px;
}
.wl-head {
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: flex-end;
	gap: 16px;
	padding-bottom: 20px;
	border-bottom: 1px solid var(--line);
	margin-bottom: 32px;
}
.wl-title {
	font-size: clamp(26px, 3.2vw, 42px);
	font-weight: 700;
	letter-spacing: -0.02em;
	line-height: 1.05;
	margin: 0;
}
.wl-subtitle {
	font-size: 14px;
	color: var(--muted);
	margin: 6px 0 0;
}
.wl-actions-top {
	display: flex;
	gap: 12px;
	align-items: center;
}
.wl-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
	gap: 24px 20px;
	list-style: none;
	padding: 0;
	margin: 0;
}
.wl-card {
	display: flex;
	flex-direction: column;
	border: 1px solid var(--line);
	border-radius: 8px;
	background: var(--paper);
	overflow: hidden;
	transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}
.wl-card:hover {
	transform: translateY(-2px);
	box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
}
.wl-photo-wrap {
	position: relative;
	aspect-ratio: 1;
	background: var(--soft);
	display: flex;
	align-items: center;
	justify-content: center;
	overflow: hidden;
}
.wl-photo-wrap img {
	width: 100%;
	height: 100%;
	object-fit: contain;
	padding: 10%;
	transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.wl-card:hover .wl-photo-wrap img {
	transform: scale(1.04);
}
.wl-info {
	padding: 16px;
	display: flex;
	flex-direction: column;
	flex: 1;
	gap: 8px;
}
.wl-name {
	font-size: 15px;
	font-weight: 600;
	color: var(--ink);
	text-decoration: none;
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
}
.wl-name:hover {
	color: var(--accent);
}
.wl-meta-row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	font-size: 13px;
	color: var(--muted);
	margin-top: auto;
}
.wl-price {
	font-size: 16px;
	font-weight: 700;
	color: var(--ink);
	font-variant-numeric: tabular-nums;
}
.wl-size-badge {
	display: inline-block;
	padding: 2px 8px;
	border-radius: 999px;
	background: var(--soft);
	border: 1px solid var(--line);
	font-size: 12px;
	font-weight: 600;
}
.wl-card-btns {
	display: grid;
	grid-template-columns: 1fr auto;
	gap: 8px;
	margin-top: 12px;
	padding-top: 12px;
	border-top: 1px solid var(--line);
}
.dc .wl-btn-view {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	padding: 8px 14px;
	border-radius: 999px;
	background: var(--ink);
	color: var(--paper) !important;
	font-size: 13px;
	font-weight: 600;
	text-decoration: none;
	text-align: center;
	transition: opacity 0.2s;
}
.dc .wl-btn-view:hover {
	opacity: 0.9;
	color: var(--paper) !important;
}
.wl-btn-remove {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	padding: 8px 12px;
	border-radius: 999px;
	background: transparent;
	border: 1px solid var(--line);
	color: var(--muted);
	font-size: 12px;
	cursor: pointer;
	transition: all 0.2s;
}
.wl-btn-remove:hover {
	border-color: #ef4444;
	color: #ef4444;
	background: rgba(239, 68, 68, 0.05);
}
.wl-whatsapp-bar {
	margin-top: 40px;
	padding: 24px;
	border-radius: 12px;
	background: var(--soft);
	border: 1px solid var(--line);
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: center;
	gap: 16px;
}
.wl-whatsapp-copy h2 {
	font-size: 18px;
	font-weight: 700;
	margin: 0;
}
.wl-whatsapp-copy p {
	font-size: 13px;
	color: var(--muted);
	margin: 4px 0 0;
}
.dc .wl-whatsapp-btn {
	display: inline-flex;
	align-items: center;
	gap: 10px;
	padding: 12px 24px;
	border-radius: 999px;
	background: #25D366;
	color: #ffffff !important;
	font-size: 14px;
	font-weight: 700;
	text-decoration: none;
	box-shadow: 0 4px 14px rgba(37, 211, 102, 0.35);
	transition: transform 0.2s, box-shadow 0.2s;
}
.dc .wl-whatsapp-btn:hover {
	transform: translateY(-2px);
	color: #ffffff !important;
	box-shadow: 0 6px 20px rgba(37, 211, 102, 0.45);
}
.wl-empty {
	text-align: center;
	padding: 72px 16px;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 16px;
}
.wl-empty-icon {
	width: 64px;
	height: 64px;
	border-radius: 50%;
	background: var(--soft);
	display: grid;
	place-items: center;
	color: var(--muted);
}
.wl-empty h2 {
	font-size: 22px;
	font-weight: 700;
	margin: 0;
}
.wl-empty p {
	font-size: 14px;
	color: var(--muted);
	max-width: 420px;
	margin: 0;
}
.dc .wl-browse-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	padding: 12px 28px;
	border-radius: 999px;
	background: var(--ink);
	color: var(--paper) !important;
	font-size: 14px;
	font-weight: 600;
	text-decoration: none;
	margin-top: 8px;
}
.dc .wl-browse-btn:hover {
	opacity: 0.9;
	color: var(--paper) !important;
}
`;

function WishlistPageView() {
	const items = useWishlistStore((state) => state.items);
	const removeItem = useWishlistStore((state) => state.removeItem);
	const clear = useWishlistStore((state) => state.clear);

	const whatsappText = (() => {
		if (items.length === 0) return "";
		const lines = items.map(
			(item, idx) =>
				`${idx + 1}. ${item.title}${item.size ? ` (Size: ${item.size})` : ""} - ${item.priceFormatted || `UGX ${item.price.toLocaleString("en-US")}`}`,
		);
		const totalUnits = items.reduce((acc, i) => acc + (typeof i.price === "number" ? i.price : 0), 0);
		const formattedTotal = totalUnits > 0 ? `\n*Estimated Total:* UGX ${totalUnits.toLocaleString("en-US")}` : "";
		const body = `Hello Victory Sports Hub! 👋\nI'm sharing my saved Wishlist from your store:\n\n${lines.join("\n")}${formattedTotal}\n\nPlease let me know if these are currently available for delivery or store pickup at Arua Park Plaza!`;
		return encodeURIComponent(body);
	})();

	const whatsappUrl = `https://wa.me/256744899208?text=${whatsappText}`;

	return (
		<>
			<style>{WISHLIST_STYLES}</style>
			<div className="wl-root">
				<div className="wl-head">
					<div>
						<h1 className="wl-title">My Wishlist</h1>
						<p className="wl-subtitle">
							{items.length === 0
								? "Your saved items will appear here."
								: `${items.length} item${items.length === 1 ? "" : "s"} saved to your browser.`}
						</p>
					</div>
					{items.length > 0 ? (
						<div className="wl-actions-top">
							<button
								type="button"
								onClick={clear}
								className="wl-btn-remove"
								style={{ padding: "8px 16px" }}
							>
								Clear All
							</button>
						</div>
					) : null}
				</div>

				{items.length === 0 ? (
					<div className="wl-empty">
						<div className="wl-empty-icon" aria-hidden="true">
							<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
								<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
							</svg>
						</div>
						<h2>Your Wishlist is empty</h2>
						<p>
							Browse our authentic club jerseys, cleats, retro collections, and match gear. Click the heart
							icon on any item to save it for later.
						</p>
						<Link to="/collections/$label" params={{ label: "all" }} className="wl-browse-btn">
							Explore Products
						</Link>
					</div>
				) : (
					<>
						<ul className="wl-grid">
							{items.map((item) => (
								<li key={item.id || item.slug} className="wl-card">
									<div className="wl-photo-wrap">
										{item.image ? (
											<img src={item.image} alt={item.title} loading="lazy" />
										) : (
											<div style={{ color: "var(--muted)", fontSize: 12 }}>No image</div>
										)}
									</div>
									<div className="wl-info">
										<Link
											to="/piece/$slug"
											params={{ slug: item.slug }}
											className="wl-name"
										>
											{item.title}
										</Link>
										<div className="wl-meta-row">
											<span className="wl-price">
												{item.priceFormatted || `UGX ${item.price.toLocaleString("en-US")}`}
											</span>
											{item.size ? (
												<span className="wl-size-badge">Size {item.size}</span>
											) : null}
										</div>
										<div className="wl-card-btns">
											<Link
												to="/piece/$slug"
												params={{ slug: item.slug }}
												className="wl-btn-view"
											>
												View Piece
											</Link>
											<button
												type="button"
												className="wl-btn-remove"
												onClick={() => removeItem(item.id || item.slug)}
												aria-label={`Remove ${item.title} from wishlist`}
											>
												Remove
											</button>
										</div>
									</div>
								</li>
							))}
						</ul>

						<div className="wl-whatsapp-bar">
							<div className="wl-whatsapp-copy">
								<h2>Ready to order or verify size?</h2>
								<p>
									Share this list directly with our team on WhatsApp for fast reservation and delivery
									arrangements.
								</p>
							</div>
							<a
								href={whatsappUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="wl-whatsapp-btn"
							>
								<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
									<path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.23 8.23 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.42 0-2.82-.37-4.06-1.07l-.29-.17-3.02.79.81-2.94-.19-.3a8.17 8.17 0 0 1-1.25-4.35c0-4.54 3.7-8.24 8.24-8.24m4.52 11.53c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.25-.75-.67-1.26-1.5-1.4-1.75-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.44.13-.14.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.35-.77-1.85-.2-.49-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.44.53.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.11-.22-.18-.47-.3Z" />
								</svg>
								Share on WhatsApp
							</a>
						</div>
					</>
				)}
			</div>
		</>
	);
}

export const Route = createFileRoute("/wishlist")({
	head: () => ({
		meta: tabTitle("My Wishlist"),
	}),
	component: WishlistPageView,
});
