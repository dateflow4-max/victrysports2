import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { SHOP } from "../../custom/shop.config";
import { STORE_CONFIG } from "../../custom/store.config";
import { useWishlistStore } from "../../lib/wishlist";
import { listAllCatalogPieces } from "../dev-catalog";
import { smartFilterAndSort } from "../smart-search";
import { listAllShoes } from "../footwear-catalog";
import { useStoreSettings } from "../store-settings";
import { logVisitorEvent } from "../supabase-store";
import { SignupModal } from "./SignupModal";
import { SizeGuideModal } from "./SizeGuideModal";

// The storefront's announcement bar, header and footer. Nothing here links
// to /admin: the owner reaches it by its address.

const SCROLL_FADE_SELECTOR = [
	"[data-fade]",
	".m-sec-head",
	".m-review",
	".m-signup-copy",
	".gl-head",
	".gl-main-box",
	".gl-card",
	".g-head",
	".g-card",
	".p-name",
	".p-promises",
	".p-strip",
	".m-foot-links",
].join(", ");

function useScrollFade() {
	const pathname = useRouterState({ select: (s) => s.location.pathname });

	useEffect(() => {
		if (typeof window === "undefined") return;
		logVisitorEvent(pathname || "/");
		if (typeof IntersectionObserver === "undefined") return;
		const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		if (reduceMotion) return;

		const observed = new WeakSet<Element>();
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						entry.target.classList.add("vs-visible");
					} else {
						entry.target.classList.remove("vs-visible");
					}
				}
			},
			{ threshold: 0.06, rootMargin: "-16px 0px -24px 0px" },
		);

		const wireAll = () => {
			const vh = window.innerHeight || 800;
			const nodes = document.querySelectorAll(SCROLL_FADE_SELECTOR);
			nodes.forEach((el) => {
				if (
					el.closest(".cj-viewport, .fw-viewport, .r-rack, .r-pdp, .m-bag, .m-head") ||
					observed.has(el)
				) {
					return;
				}
				observed.add(el);
				el.classList.add("vs-scroll-fade");
				const rect = el.getBoundingClientRect();
				if (rect.top < vh * 0.96 && rect.bottom > 16) {
					el.classList.add("vs-visible");
				}
				observer.observe(el);
			});
		};

		let rafId = 0;
		const scheduleWire = () => {
			if (rafId) return;
			rafId = window.requestAnimationFrame(() => {
				rafId = 0;
				wireAll();
			});
		};

		const timer = window.setTimeout(wireAll, 180);

		const mainEl = document.querySelector(".dc main") ?? document.body;
		const mut = new MutationObserver(scheduleWire);
		mut.observe(mainEl, { childList: true, subtree: false });

		return () => {
			window.clearTimeout(timer);
			if (rafId) window.cancelAnimationFrame(rafId);
			mut.disconnect();
			observer.disconnect();
		};
	}, [pathname]);
}

export function AnnouncementBar() {
	const settings = useStoreSettings();
	const claims = STORE_CONFIG.announcement
		.map((claim) => {
			const lower = claim.toLowerCase();
			const isPromo =
				lower.includes("10%") ||
				lower.includes("welcome10") ||
				lower.includes("off your first") ||
				lower.includes("promo code");
			if (!isPromo) return { text: claim, isPromo: false };
			if (!settings.welcomeDiscountEnabled || settings.welcomePercent <= 0) {
				return null;
			}
			return {
				text: `${settings.welcomePercent}% off your first order — code ${settings.welcomeCode}`,
				isPromo: true,
			};
		})
		.filter((item): item is { text: string; isPromo: boolean } => item !== null);
	if (claims.length === 0) return null;
	return (
		<div className="m-bar">
			{claims.map((item) => (
				<span
					key={item.text}
					onClick={
						item.isPromo
							? () => window.dispatchEvent(new Event("victory:open-signup"))
							: undefined
					}
					style={item.isPromo ? { cursor: "pointer", textDecoration: "underline" } : undefined}
					title={item.isPromo ? `Click to claim ${settings.welcomePercent}% off` : undefined}
				>
					{item.text}
				</span>
			))}
		</div>
	);
}

/** The store's logo: its mark (store.config.ts `logo`) beside its name. */
export function Lockup(props: { name: string }) {
	const { lowercase } = STORE_CONFIG.logo;
	const name = lowercase ? props.name.toLowerCase() : props.name;
	return (
		<span className="m-lockup" style={{ display: "inline-flex", alignItems: "center", gap: 9 }}>
			<img
				src="/brand/logo.png"
				alt="Victory Sports Hub UG Logo"
				className="m-mark"
				style={{
					borderRadius: "50%",
					objectFit: "cover",
					border: "2px solid rgba(16, 185, 129, 0.55)",
					boxShadow: "0 2px 10px rgba(34, 54, 255, 0.2), 0 0 0 2px rgba(255, 255, 255, 0.85)",
					flexShrink: 0,
				}}
			/>
			<span className="m-brand-text" style={{ color: "#121212", fontWeight: 700, fontSize: 16 }}>
				{name}
			</span>
		</span>
	);
}

function MenuIcon(props: { open: boolean }) {
	return (
		<svg className={props.open ? "m-burger is-open" : "m-burger"} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
			<path className="b1" d="M3 7h18" />
			<path className="b2" d="M3 12h18" />
			<path className="b3" d="M3 17h18" />
		</svg>
	);
}

function NavLinks(props: { onPick?: () => void; onOpenSizeGuide?: () => void }) {
	return (
		<>
			{SHOP.nav.map((link) =>
				"params" in link ? (
					<Link key={link.label} to={link.to} params={link.params} onClick={props.onPick}>
						<span>{link.label}</span>
					</Link>
				) : "search" in link && link.search ? (
					<Link key={link.label} to={link.to} search={link.search} onClick={props.onPick}>
						<span>{link.label}</span>
					</Link>
				) : (
					<Link key={link.label} to={link.to} onClick={props.onPick}>
						<span>{link.label}</span>
					</Link>
				),
			)}
			<Link to="/track" onClick={props.onPick}>
				<span>Track Order</span>
			</Link>
			<button
				type="button"
				className="m-nav-btn"
				onClick={() => {
					props.onPick?.();
					props.onOpenSizeGuide?.();
				}}
			>
				<span>Size Guide</span>
			</button>
		</>
	);
}

export function ShopHeader(props: {
	storeName: string;
	cartCount: number;
	onCartOpen: () => void;
}) {
	const [menu, setMenu] = useState(false);
	const [signupOpen, setSignupOpen] = useState(false);
	const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
	const mobileWrapRef = useRef<HTMLDivElement>(null);
	const wishlistCount = useWishlistStore((state) => state.items.length);
	useScrollFade();

	useEffect(() => {
		const handleOpen = () => setSignupOpen(true);
		const handleSizeGuide = () => setSizeGuideOpen(true);
		window.addEventListener("victory:open-signup", handleOpen);
		window.addEventListener("victory:open-size-guide", handleSizeGuide);
		return () => {
			window.removeEventListener("victory:open-signup", handleOpen);
			window.removeEventListener("victory:open-size-guide", handleSizeGuide);
		};
	}, []);

	useEffect(() => {
		if (!menu && mobileWrapRef.current && document.activeElement instanceof HTMLElement) {
			if (mobileWrapRef.current.contains(document.activeElement)) {
				document.activeElement.blur();
			}
		}
	}, [menu]);

	return (
		<>
			<header className="m-head">
				<div className="m-head-row">
					<button type="button" className="m-icon m-menu-btn" aria-expanded={menu} aria-label={menu ? "Close menu" : "Open menu"} onClick={() => setMenu(!menu)}>
						<MenuIcon open={menu} />
					</button>
					<nav className="m-nav" aria-label="Shop">
						<NavLinks onOpenSizeGuide={() => setSizeGuideOpen(true)} />
					</nav>
					<Link to="/" className="m-brand" aria-label={`${props.storeName} home`} onClick={() => setMenu(false)}>
						<Lockup name={props.storeName} />
					</Link>
					<div className="m-actions">
						<Link
							to="/wishlist"
							className="m-hbtn-wish"
							aria-label={`Wishlist, ${wishlistCount} items`}
							title="Wishlist"
						>
							<svg width="16" height="16" viewBox="0 0 24 24" fill={wishlistCount > 0 ? "#ef4444" : "none"} stroke={wishlistCount > 0 ? "#ef4444" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
								<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
							</svg>
							{wishlistCount > 0 ? <span className="m-hbtn-count">{wishlistCount}</span> : null}
						</Link>
						<button
							type="button"
							className="m-hbtn-bag"
							data-bag-target="desktop"
							onClick={props.onCartOpen}
							aria-label={`Open bag, ${props.cartCount} items`}
							title="Shopping Bag"
						>
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
								<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
								<line x1="3" y1="6" x2="21" y2="6" />
								<path d="M16 10a4 4 0 0 1-8 0" />
							</svg>
							<span className="m-hbtn-count">{props.cartCount}</span>
						</button>
					</div>
				</div>
				<div
					ref={mobileWrapRef}
					className={menu ? "m-mobile-wrap is-open" : "m-mobile-wrap"}
					inert={!menu ? true : undefined}
				>
					<div className="m-mobile-inner">
						<nav className="m-mobile-nav" aria-label="Shop">
							<NavLinks
								onPick={() => setMenu(false)}
								onOpenSizeGuide={() => setSizeGuideOpen(true)}
							/>
						</nav>
					</div>
				</div>
			</header>
			<SignupModal open={signupOpen} onClose={() => setSignupOpen(false)} />
			<SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />
		</>
	);
}

const SOCIAL_NAMES = { instagram: "Instagram", tiktok: "TikTok", pinterest: "Pinterest" } as const;

export function ShopFooter(props: {
	storeName: string;
	canInstall?: boolean;
	onInstall?: () => void;
}) {
	const settings = useStoreSettings();
	const socials = [
		["instagram", settings.instagramUrl],
		["tiktok", settings.tiktokUrl],
	].filter(([, href]) => href.trim().length > 0);
	// shop: one row of links, the © line and the socials; nothing decorative.
	return (
		<footer className="m-foot">
			<nav className="m-foot-links" aria-label="Help">
				<Link to="/collections/$label" params={{ label: "all" }}>Products</Link>
				<Link to="/customize" search={{ mode: "team" }}>Team Jerseys</Link>
				<Link to="/footwear">Footwear</Link>
				<Link to="/gallery">Gallery</Link>
				<Link to="/track">Track your order</Link>
				<button
					type="button"
					onClick={() => window.dispatchEvent(new Event("victory:open-size-guide"))}
					style={{
						background: "none",
						border: "none",
						padding: 0,
						font: "inherit",
						letterSpacing: "inherit",
						textTransform: "inherit",
					}}
				>
					Size Guide
				</button>
				<a href="/policies/shipping-policy">Shipping</a>
				<a href="/policies/refund-policy">Returns</a>
				<Link to="/pages/about-us">About</Link>
				<Link to="/pages/contact">Contact</Link>
				<a href="/policies/privacy-policy">Privacy</a>
				<a href="/policies/terms-of-service">Terms</a>
				{props.canInstall && props.onInstall ? (
					<button
						type="button"
						onClick={props.onInstall}
						style={{
							background: "none",
							border: "none",
							padding: 0,
							font: "inherit",
							letterSpacing: "inherit",
							textTransform: "inherit",
							color: "var(--accent)",
							fontWeight: 700,
						}}
					>
						Install App
					</button>
				) : null}
			</nav>
			<div className="m-foot-base">
				<span>
					© {new Date().getFullYear()} {props.storeName}
				</span>
				<nav aria-label="Follow">
					{socials.map(([name, href]) => (
						<a key={name} href={href} target="_blank" rel="noreferrer">
							{SOCIAL_NAMES[name as keyof typeof SOCIAL_NAMES] ?? name}
						</a>
					))}
				</nav>
			</div>
		</footer>
	);
}

export function MobileBottomNav(props: { cartCount: number; onCartOpen: () => void }) {
	const navigate = useNavigate();
	const [sheet, setSheet] = useState<"none" | "categories" | "search">("none");
	const [searchText, setSearchText] = useState("");

	const quickResults = useMemo(() => {
		const q = searchText.trim();
		if (sheet !== "search" || q.length < 2) return [];
		const pieceMatches = smartFilterAndSort(listAllCatalogPieces(), q, (p) => [
			p.title,
			p.era,
			p.category,
			p.description,
		])
			.slice(0, 3)
			.map((p) => ({
				key: `p-${p.slug}`,
				label: p.title,
				sub: `UGX ${p.price.toLocaleString("en-US")}`,
				to: "/piece/$slug" as const,
				params: { slug: p.slug },
			}));
		const shoeMatches = smartFilterAndSort(listAllShoes(), q, (s) => [
			s.name,
			s.category,
			s.subtitle,
			"footwear boots cleats sneakers shoes",
		])
			.slice(0, 2)
			.map((s) => ({
				key: `s-${s.id}`,
				label: s.name,
				sub: `UGX ${s.basePrice.toLocaleString("en-US")} · Footwear`,
				to: "/footwear" as const,
				search: { shoe: s.id },
			}));
		return [...pieceMatches, ...shoeMatches];
	}, [sheet, searchText]);

	const toggleSheet = (next: "categories" | "search") => {
		setSheet((cur) => (cur === next ? "none" : next));
	};

	return (
		<>
			{sheet !== "none" ? (
				<div className="m-mobile-sheet-backdrop" onClick={() => setSheet("none")}>
					<div
						className="m-mobile-sheet"
						role="dialog"
						aria-label={sheet === "categories" ? "Browse categories" : "Search products"}
						onClick={(e) => e.stopPropagation()}
					>
						{sheet === "categories" ? (
							<div className="m-mobile-cats">
								<div className="m-mobile-sheet-head">
									<span>Categories</span>
									<button type="button" onClick={() => setSheet("none")} aria-label="Close categories">
										Close
									</button>
								</div>
								<Link
									to="/collections/$label"
									params={{ label: "all" }}
									search={{ cat: "all" }}
									onClick={() => setSheet("none")}
								>
									All Pieces
								</Link>
								<Link
									to="/collections/$label"
									params={{ label: "all" }}
									search={{ cat: "apparel" }}
									onClick={() => setSheet("none")}
								>
									Jerseys &amp; Clubs
								</Link>
								<Link
									to="/customize"
									search={{ mode: "team" }}
									onClick={() => setSheet("none")}
									style={{ color: "var(--accent)", fontWeight: 800 }}
								>
									Team Jerseys (5–50 Kits · Bulk Discount)
								</Link>
								<Link
									to="/collections/$label"
									params={{ label: "all" }}
									search={{ cat: "retro" }}
									onClick={() => setSheet("none")}
								>
									Retro &amp; Vintage Kits
								</Link>
								<Link to="/footwear" onClick={() => setSheet("none")}>
									Boots &amp; Footwear
								</Link>
								<Link
									to="/collections/$label"
									params={{ label: "all" }}
									search={{ cat: "gear" }}
									onClick={() => setSheet("none")}
								>
									Balls &amp; Match Gear
								</Link>
								<Link to="/gallery" onClick={() => setSheet("none")}>
									Store Gallery
								</Link>
								<Link to="/wishlist" onClick={() => setSheet("none")}>
									Saved Wishlist
								</Link>
								<div style={{ display: "flex", flexWrap: "wrap", gap: 14, paddingTop: 10, fontSize: 13, color: "var(--muted)" }}>
									<button
										type="button"
										style={{ border: 0, background: "none", padding: 0, fontWeight: 700, color: "var(--accent)", font: "inherit" }}
										onClick={() => {
											setSheet("none");
											window.dispatchEvent(new Event("victory:open-size-guide"));
										}}
									>
										Size Guide
									</button>
									<Link to="/track" style={{ border: 0, padding: 0, fontWeight: 500 }} onClick={() => setSheet("none")}>
										Track Order
									</Link>
									<Link to="/pages/about-us" style={{ border: 0, padding: 0, fontWeight: 500 }} onClick={() => setSheet("none")}>
										About
									</Link>
									<Link to="/pages/contact" style={{ border: 0, padding: 0, fontWeight: 500 }} onClick={() => setSheet("none")}>
										Contact
									</Link>
								</div>
							</div>
						) : (
							<form
								className="m-mobile-search-form"
								onSubmit={(e) => {
									e.preventDefault();
									const q = searchText.trim();
									setSheet("none");
									void navigate({
										to: "/collections/$label",
										params: { label: "all" },
										search: q ? { q } : {},
									});
								}}
							>
								<div className="m-mobile-sheet-head">
									<span>Search Store</span>
									<button type="button" onClick={() => setSheet("none")} aria-label="Close search">
										Close
									</button>
								</div>
								<div className="m-mobile-search-row">
									<input
										type="search"
										autoFocus
										placeholder="Try Man U, CR7, boots, balls..."
										value={searchText}
										onChange={(e) => setSearchText(e.target.value)}
										aria-label="Search store"
									/>
									<button type="submit">Go</button>
								</div>
								{quickResults.length > 0 ? (
									<div style={{ display: "grid", gap: 6, marginTop: 10 }}>
										{quickResults.map((res) =>
											"params" in res ? (
												<Link
													key={res.key}
													to={res.to}
													params={res.params}
													onClick={() => setSheet("none")}
													style={{
														display: "flex",
														justifyContent: "space-between",
														alignItems: "center",
														padding: "8px 10px",
														borderRadius: 8,
														background: "var(--soft)",
														fontSize: 13,
													}}
												>
													<strong>{res.label}</strong>
													<span style={{ color: "var(--muted)", fontSize: 12 }}>{res.sub}</span>
												</Link>
											) : (
												<Link
													key={res.key}
													to={res.to}
													search={res.search}
													onClick={() => setSheet("none")}
													style={{
														display: "flex",
														justifyContent: "space-between",
														alignItems: "center",
														padding: "8px 10px",
														borderRadius: 8,
														background: "var(--soft)",
														fontSize: 13,
													}}
												>
													<strong>{res.label}</strong>
													<span style={{ color: "var(--muted)", fontSize: 12 }}>{res.sub}</span>
												</Link>
											),
										)}
									</div>
								) : null}
							</form>
						)}
					</div>
				</div>
			) : null}

			<nav className="m-bottom-nav" aria-label="Mobile Navigation">
				<Link to="/" className="m-bnav-item" aria-label="Home rack" onClick={() => setSheet("none")}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
				</Link>
				<button
					type="button"
					className="m-bnav-item"
					aria-label="Categories"
					aria-expanded={sheet === "categories"}
					onClick={() => toggleSheet("categories")}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>
				</button>
				<button
					type="button"
					className="m-bnav-item"
					aria-label="Search"
					aria-expanded={sheet === "search"}
					onClick={() => toggleSheet("search")}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></svg>
				</button>
				<Link to="/footwear" className="m-bnav-item" aria-label="Footwear" onClick={() => setSheet("none")}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16l4-4 4 4 4-4 4 4" /><path d="M2 19h20" /></svg>
				</Link>
				<button
					type="button"
					className="m-bnav-item"
					aria-label={`Bag, ${props.cartCount} items`}
					data-bag-target="mobile"
					onClick={() => {
						setSheet("none");
						props.onCartOpen();
					}}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
					{props.cartCount > 0 ? <span className="m-bnav-badge">{props.cartCount}</span> : null}
				</button>
			</nav>
		</>
	);
}
