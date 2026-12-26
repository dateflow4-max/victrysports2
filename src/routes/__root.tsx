import type { ErrorInfo, ReactNode } from "react";
import { Component, useEffect, useState } from "react";
import {
	createRootRoute,
	HeadContent,
	Outlet,
	Scripts,
	useRouterState,
} from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useCartStore } from "../lib/cart";
import { locatedOrUnknown } from "../lib/checkout/countries";
import { buyerCountry } from "../lib/checkout/order.server";
import { ORDER_COMPLETE_PATH } from "../lib/checkout/shared";
// dropship: the business's name in the header and footer.
import { loadStoreName } from "../custom/layout/store-name.functions";
import { loadOrigin } from "../custom/layout/link-preview.functions";
import { LINK_PREVIEW, resolveOrigin } from "../custom/link-preview";
import { setFirestoreCategoriesCache } from "../shop/categories";
import { evictLocalPieceCache, setFirestoreCatalogCache } from "../shop/dev-catalog";
import { fetchSupabaseStoreSettings } from "../shop/store-settings";
import {
	fetchSupabaseCategories,
	fetchSupabasePieces,
	subscribeSupabaseStorefrontSync,
	trackStoreMetric,
} from "../shop/supabase-store";
// shop: the store's look, header, footer and bag.
import { FONT_PRELOADS, SHOP_STYLES } from "../shop/styles";
import { Bag } from "../shop/ui/Bag";
import { AnnouncementBar, ShopFooter, ShopHeader, MobileBottomNav } from "../shop/ui/Chrome";
import { type BeforeInstallPromptEvent, EngagementPrompts } from "../shop/ui/EngagementPrompts";
import { PixelMascot } from "../shop/ui/PixelMascot";
// This file replaces the one the scaffold generated, which is where the global
// stylesheet was imported: without this line Tailwind and the reset never load.
import styles from "../styles.css?url";
// shop: the store's colors (src/blueprint/theme.css), on every page, checkout
// included, as written there.
import themeCss from "../blueprint/theme.css?raw";

class AppErrorBoundary extends Component<
	{ children: ReactNode },
	{ hasError: boolean; message: string }
> {
	constructor(props: { children: ReactNode }) {
		super(props);
		this.state = { hasError: false, message: "" };
	}

	static getDerivedStateFromError(error: Error) {
		return { hasError: true, message: error.message || "Unexpected error" };
	}

	componentDidCatch(error: Error, info: ErrorInfo) {
		console.error("AppErrorBoundary caught error:", error, info);
	}

	render() {
		if (this.state.hasError) {
			return (
				<div className="m-wrap" style={{ paddingBlock: 72, maxWidth: 640 }}>
					<h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>
						Something went wrong
					</h1>
					<p style={{ color: "var(--muted)", marginBottom: 16 }}>
						{this.state.message}
					</p>
					<button
						type="button"
						className="m-btn"
						onClick={() => window.location.reload()}
					>
						Reload page
					</button>
				</div>
			);
		}
		return this.props.children;
	}
}

function RootDocument({ children }: { children: ReactNode }) {
	const storeSchema = {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "WebSite",
				"@id": "https://victorysportshub.store/#website",
				"name": "Victory Sports Hub UG",
				"alternateName": ["Victory Sports Hub", "victorysportshub.store", "Victory Sports Uganda"],
				"url": "https://victorysportshub.store/",
				"publisher": {
					"@id": "https://victorysportshub.store/#store",
				},
				"potentialAction": {
					"@type": "SearchAction",
					"target": {
						"@type": "EntryPoint",
						"urlTemplate": "https://victorysportshub.store/collections/all?q={search_term_string}",
					},
					"query-input": "required name=search_term_string",
				},
			},
			{
				"@type": "SportingGoodsStore",
				"@id": "https://victorysportshub.store/#store",
				"name": "Victory Sports Hub UG",
				"alternateName": "Victory Sports Hub Kampala",
				"description":
					"Authentic club & national football jerseys, custom name & number heat-press printing, bulk squad kits, football boots, and match gear in Kampala, Uganda.",
				"image": {
					"@type": "ImageObject",
					"url": "https://victorysportshub.store/brand/og.jpg?v=3",
					"width": 1200,
					"height": 630,
				},
				"logo": {
					"@type": "ImageObject",
					"url": "https://victorysportshub.store/brand/icon-1024.png?v=3",
					"width": 1024,
					"height": 1024,
				},
				"telephone": "+256 744 899208",
				"email": "dateflow2.0@gmail.com",
				"url": "https://victorysportshub.store/",
				"priceRange": "UGX 60,000 - 350,000",
				"address": {
					"@type": "PostalAddress",
					"streetAddress": "Shop A2-144, Arua Park Plaza, Ben Kiwanuka Street",
					"addressLocality": "Kampala",
					"addressRegion": "Central Region",
					"addressCountry": "UG",
				},
				"geo": {
					"@type": "GeoCoordinates",
					"latitude": 0.31628,
					"longitude": 32.58219,
				},
				"hasMap": "https://maps.google.com/?q=Arua+Park+Plaza+Ben+Kiwanuka+Street+Kampala+Uganda",
				"openingHoursSpecification": [
					{
						"@type": "OpeningHoursSpecification",
						"dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
						"opens": "08:00",
						"closes": "20:00",
					},
				],
				"areaServed": ["Kampala", "Wakiso", "Entebbe", "Mukono", "Jinja", "Mbarara", "Uganda"],
				"knowsAbout": [
					"Football jerseys in Kampala",
					"Custom jersey printing Uganda",
					"Bulk team kits Uganda",
					"Football boots and cleats Kampala",
					"Retro football shirts Uganda",
				],
				"paymentAccepted": "Cash, Mobile Money (MTN, Airtel), Visa, Mastercard",
			},
		],
	};

	const scrollbarCss = `
:root, html, body, #app, *, *::before, *::after {
  scrollbar-width: none !important;
  -ms-overflow-style: none !important;
}
:root::-webkit-scrollbar, html::-webkit-scrollbar, body::-webkit-scrollbar, #app::-webkit-scrollbar, *::-webkit-scrollbar {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
  background: transparent !important;
}
`;

	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
				<style>{`${themeCss}\n${scrollbarCss}`}</style>
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{ __html: JSON.stringify(storeSchema) }}
				/>
			</head>
			{/* Scripts belongs inside body: as a sibling of body the browser moves
			    it on parse, and the relocated nodes no longer match hydration. */}
			<body suppressHydrationWarning>
				{children}
				<Scripts />
			</body>
		</html>
	);
}

// Read when the server renders the first page: Cloudflare places the buyer by
// IP, which doesn't change between pages, so navigating never reads it again.
const loadBuyerCountry = createServerFn({ method: "GET" }).handler(() => ({
	buyerCountry: buyerCountry() ?? null,
}));

function RootLayout() {
	const located = Route.useLoaderData();
	const cartOpen = useCartStore((state) => state.open);
	const openCart = useCartStore((state) => state.openCart);
	const closeCart = useCartStore((state) => state.closeCart);
	const cartCount = useCartStore((state) =>
		state.lines.reduce((total, line) => total + line.quantity, 0),
	);
	const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

	useEffect(() => {
		void useCartStore.persist.rehydrate();
	}, []);

	useEffect(() => {
		if (typeof window === "undefined") return;

		const syncTimer = window.setTimeout(() => {
			if (!window.location.pathname.startsWith("/admin")) {
				void trackStoreMetric("views");
			}
			void fetchSupabasePieces()
				.then((pieces) => {
					setFirestoreCatalogCache(pieces);
				})
				.catch((err) => {
					console.warn("Supabase initial catalog sync skipped:", err);
				});
			void fetchSupabaseCategories()
				.then((cats) => {
					setFirestoreCategoriesCache(cats);
				})
				.catch((err) => {
					console.warn("Supabase initial categories sync skipped:", err);
				});
			void fetchSupabaseStoreSettings().catch(() => {});
		}, 120);

		if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
			void navigator.serviceWorker.register("/sw.js").catch(() => {
				// non-fatal if blocked
			});
		}

		const onBeforeInstall = (e: Event) => {
			e.preventDefault();
			setInstallPrompt(e as BeforeInstallPromptEvent);
		};
		const onAppInstalled = () => {
			setInstallPrompt(null);
		};
		const unsubRealtime = subscribeSupabaseStorefrontSync({
			onPieces: (pieces) => setFirestoreCatalogCache(pieces),
			onPieceDeleted: (slug) => evictLocalPieceCache(slug),
			onCategories: (cats) => setFirestoreCategoriesCache(cats),
		});

		window.addEventListener("beforeinstallprompt", onBeforeInstall);
		window.addEventListener("appinstalled", onAppInstalled);
		return () => {
			window.clearTimeout(syncTimer);
			unsubRealtime();
			window.removeEventListener("beforeinstallprompt", onBeforeInstall);
			window.removeEventListener("appinstalled", onAppInstalled);
		};
	}, []);

	const handleInstall = async () => {
		if (!installPrompt) return;
		await installPrompt.prompt();
		await installPrompt.userChoice.catch(() => null);
		setInstallPrompt(null);
	};

	// Checkout, order confirmation, and /admin draw their own isolated workspace.
	const pathname = useRouterState({
		select: (state) => (state.resolvedLocation ?? state.location).pathname,
	});
	const focused =
		pathname.startsWith("/checkout") ||
		pathname.startsWith(ORDER_COMPLETE_PATH) ||
		pathname.startsWith("/admin");

	if (focused) {
		return (
			<AppErrorBoundary>
				<Outlet />
			</AppErrorBoundary>
		);
	}

	return (
		<div
			className="dc"
			style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}
		>
			<style>{SHOP_STYLES}</style>
			<AnnouncementBar />
			<ShopHeader
				onCartOpen={openCart}
				cartCount={cartCount}
				storeName={located.storeName || "Store"}
			/>
			<main style={{ flex: 1 }} suppressHydrationWarning>
				<AppErrorBoundary>
					<Outlet />
				</AppErrorBoundary>
			</main>
			{pathname === "/" ? (
				<ShopFooter
					storeName={located.storeName || "Store"}
					canInstall={Boolean(installPrompt)}
					onInstall={() => void handleInstall()}
				/>
			) : null}
			<MobileBottomNav cartCount={cartCount} onCartOpen={openCart} />
			<Bag open={cartOpen} onClose={closeCart} />
			<PixelMascot />
			<EngagementPrompts
				pathname={pathname}
				installPrompt={installPrompt}
				onInstall={handleInstall}
			/>
		</div>
	);
}

export const Route = createRootRoute({
	head: ({ loaderData }) => {
		const origin = resolveOrigin(loaderData?.origin);
		const ogImage = `${origin}${LINK_PREVIEW.image}`;
		const siteName = loaderData?.storeName?.trim() || LINK_PREVIEW.siteName;
		return {
			meta: [
				{ charSet: "utf-8" },
				{ content: "width=device-width, initial-scale=1, viewport-fit=cover", name: "viewport" },
				{ name: "theme-color", content: "#2236FF" },
				{ name: "mobile-web-app-capable", content: "yes" },
				{ name: "apple-mobile-web-app-capable", content: "yes" },
				{ name: "apple-mobile-web-app-status-bar-style", content: "default" },
				{ name: "application-name", content: siteName },
				{ name: "apple-mobile-web-app-title", content: siteName },
				{
					name: "robots",
					content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
				},
				{ title: LINK_PREVIEW.title },
				{ name: "description", content: LINK_PREVIEW.description },
				{
					name: "google-site-verification",
					content: "Ckqy-s8zcgDJlJS3o3G3EMCyGOeqgbxSIzWywW_gK_Y",
				},
				{ property: "og:type", content: "website" },
				{ property: "og:locale", content: "en_UG" },
				{ property: "og:site_name", content: siteName },
				{ property: "og:url", content: `${origin}/` },
				{ property: "og:title", content: LINK_PREVIEW.title },
				{ property: "og:description", content: LINK_PREVIEW.description },
				{ property: "og:image", content: ogImage },
				{ property: "og:image:secure_url", content: ogImage },
				{ property: "og:image:type", content: "image/jpeg" },
				{ property: "og:image:width", content: "1200" },
				{ property: "og:image:height", content: "630" },
				{ property: "og:image:alt", content: LINK_PREVIEW.imageAlt },
				{ name: "twitter:card", content: "summary_large_image" },
				{ name: "twitter:url", content: `${origin}/` },
				{ name: "twitter:title", content: LINK_PREVIEW.title },
				{ name: "twitter:description", content: LINK_PREVIEW.description },
				{ name: "twitter:image", content: ogImage },
				{ name: "twitter:image:alt", content: LINK_PREVIEW.imageAlt },
			],
			links: [
				{ rel: "stylesheet", href: styles },
				{ rel: "manifest", href: "/manifest.json" },
				{ rel: "alternate", type: "text/plain", href: "/llms.txt" },
				{ rel: "sitemap", type: "application/xml", href: "/sitemap.xml" },
				// shop: the storefront's fonts, served from the store (src/shop/styles.ts).
				...FONT_PRELOADS.map((href) => ({ rel: "preload", href, as: "font", type: "font/woff2", crossOrigin: "anonymous" as const })),
				// Google Search + browser favicons (square multiples of 48px + favicon.ico fallback).
				{ rel: "icon", href: "/favicon.ico?v=3", sizes: "any" },
				{ rel: "shortcut icon", href: "/favicon.ico?v=3" },
				{ rel: "icon", href: "/brand/favicon-192.png?v=3", sizes: "192x192", type: "image/png" },
				{ rel: "icon", href: "/brand/favicon-96.png?v=3", sizes: "96x96", type: "image/png" },
				{ rel: "icon", href: "/brand/favicon-48.png?v=3", sizes: "48x48", type: "image/png" },
				{ rel: "icon", href: "/brand/favicon.svg?v=3", type: "image/svg+xml" },
				{ rel: "apple-touch-icon", href: "/brand/apple-touch-icon.png?v=3", sizes: "180x180" },
			],
		};
	},
	// dropship: the business's name, read once with the buyer's country.
	loader: async () => {
		const [located, storeName, origin] = await Promise.all([
			locatedOrUnknown(loadBuyerCountry()),
			loadStoreName().catch(() => null),
			loadOrigin().catch(() => null),
		]);
		return { ...located, storeName, origin };
	},
	staleTime: Number.POSITIVE_INFINITY,
	component: RootLayout,
	shellComponent: RootDocument,
});
