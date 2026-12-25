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
import { LINK_PREVIEW } from "../custom/link-preview";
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
		"@type": "SportingGoodsStore",
		"name": "Victory Sports Hub UG",
		"image": "https://victorysports.netlify.app/brand/logo.png",
		"telephone": "+256 744 899208",
		"email": "dateflow2.0@gmail.com",
		"url": "https://victorysports.netlify.app",
		"priceRange": "UGX 60000 - 350000",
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
		"openingHoursSpecification": [
			{
				"@type": "OpeningHoursSpecification",
				"dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
				"opens": "08:00",
				"closes": "20:00",
			},
		],
		"areaServed": ["Kampala", "Wakiso", "Entebbe", "Mukono", "Uganda"],
		"paymentAccepted": "Cash, Mobile Money (MTN, Airtel), Visa, Mastercard",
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
	head: ({ loaderData }) => ({
		meta: [
			{ charSet: "utf-8" },
			{ content: "width=device-width, initial-scale=1, viewport-fit=cover", name: "viewport" },
			{ name: "theme-color", content: "#2236FF" },
			{ name: "mobile-web-app-capable", content: "yes" },
			{ name: "apple-mobile-web-app-capable", content: "yes" },
			{ name: "apple-mobile-web-app-status-bar-style", content: "default" },
			{ name: "apple-mobile-web-app-title", content: loaderData?.storeName ?? "Victory Sports" },
			// dropship: the business's name, not "Store".
			{ title: loaderData?.storeName ?? "Store" },
			{ name: "description", content: LINK_PREVIEW.description },
			{
				name: "google-site-verification",
				content: "Ckqy-s8zcgDJlJS3o3G3EMCyGOeqgbxSIzWywW_gK_Y",
			},
			// dropship: the link preview (src/custom/link-preview.ts).
			{ property: "og:type", content: "website" },
			{ property: "og:site_name", content: loaderData?.storeName ?? "Store" },
			{ property: "og:title", content: loaderData?.storeName ?? "Store" },
			{ property: "og:description", content: LINK_PREVIEW.description },
			{ property: "og:image", content: `${loaderData?.origin ?? ""}${LINK_PREVIEW.image}` },
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:title", content: loaderData?.storeName ?? "Victory Sports Hub UG" },
			{ name: "twitter:description", content: LINK_PREVIEW.description },
			{ name: "twitter:image", content: `${loaderData?.origin ?? ""}${LINK_PREVIEW.image}` },
		],
		links: [
			{ rel: "stylesheet", href: styles },
			{ rel: "manifest", href: "/manifest.json" },
			{ rel: "canonical", href: loaderData?.origin || "https://victorysports.netlify.app" },
			{ rel: "alternate", type: "text/plain", href: "/llms.txt" },
			{ rel: "sitemap", type: "application/xml", href: "/sitemap.xml" },
			// shop: the storefront's fonts, served from the store (src/shop/styles.ts).
			...FONT_PRELOADS.map((href) => ({ rel: "preload", href, as: "font", type: "font/woff2", crossOrigin: "anonymous" as const })),
			// shop: the logo's mark as the tab and home-screen icon (public/brand/).
			{ rel: "icon", href: "/brand/favicon.svg?v=2", type: "image/svg+xml" },
			{ rel: "icon", href: "/brand/favicon-32.png?v=2", sizes: "32x32", type: "image/png" },
			{ rel: "apple-touch-icon", href: "/brand/apple-touch-icon.png?v=2" },
		],
	}),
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
