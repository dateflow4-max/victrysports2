// The storefront's words. Edit freely.
//
// This file is public: it ships in the site's source archive and its text is
// in every page. The pieces (names, prices, sizes, era, condition,
// measurements, photos and whether they sold) come from the store's Whop
// catalog at runtime, never from here.
//
// Before the store takes real orders, everything here must be the owner's
// own and true: AGENTS.md, "Before you open the store", lists each item,
// including the reviews, the review count and the "Verified buyer" tags.

export type Review = { quote: string; who: string; fit: string };
// The header and footer's links, to the store's own pages.
export type NavLink =
	| { label: string; to: "/" | "/footwear" | "/gallery" | "/pages/about-us" | "/pages/contact" }
	| { label: string; to: "/customize"; search?: { mode?: "team" | "single" } }
	| { label: string; to: "/collections/$label"; params: { label: string } };

export const SHOP = {
	// The Add button's words in the product view.
	addLabel: "Add to bag",
	// The button that goes straight to checkout with the one piece.
	buyLabel: "Buy it now",

	// The rack (the home page). Its pieces are the store's Whop products
	// (src/shop/rack.ts); these are only its words.
	rack: {
		// The one line under the rack: when new pieces go up. Keep it true.
		drop: "New rack every Friday · Kampala Shop A2-144",
	},

	// The header's links (the logo goes home). Keep single-line links.
	nav: [
		{ label: "Products", to: "/collections/$label", params: { label: "all" } },
		{ label: "Team Jerseys", to: "/customize", search: { mode: "team" } },
		{ label: "Footwear", to: "/footwear" },
		{ label: "Gallery", to: "/gallery" },
		{ label: "About", to: "/pages/about-us" },
		{ label: "Contact", to: "/pages/contact" },
	] as NavLink[],

	// Every piece as a grid (/collections/all): its one headline.
	products: {
		title: "All pieces",
	},

	// A piece's own page (/piece/<slug>), where ads and link previews land.
	piece: {
		oneOfOne: "1 of 1",
		// The first promise under the buttons, followed by "Ships in 1 to N
		// business days" from store.config.ts `shipWithinDays`; the second is
		// its `guarantee`. Prices include US shipping, so keep this true.
		shipping: "Store pickup & GPS-tracked delivery available.",
		// Inside Details, after the description and how it was measured.
		// Keep it true of how the owner grades.
		grade: "Condition is out of 10: 10 is unworn, 8 is light wear, 6 is well worn. Every flaw is named in the description.",
		// Up to four pieces still for sale, at the end of the buy column.
		more: "Still on the rack",
		all: "See all pieces",
	},

	// The owner's real reviews only, as { quote, who, fit } items. An empty
	// list hides the reviews section on the rack and on a piece's page.
	reviews: {
		title: "Reviews",
		rating: "",
		count: "",
		items: [] as Review[],
	},

	// The email signup. Signing up saves the email as a "lead" event on the
	// owner's Whop business and shows `code` on the page. The store makes the
	// code on Whop itself (10% off, new customers only, once each:
	// src/shop/codes.server.ts). Leave `code` empty to offer the list without
	// one.
	signup: {
		title: "10% off your first order",
		code: "WELCOME10",
		success: "Your code:",
		note: "Applied at checkout. First order only.",
	},

	// Set to true once the words, reviews, photos and social links in this
	// file are the owner's own. Only `bun run status` reads it.
	ownWords: true,

	footer: {
		// Your own profiles. An empty one is left out.
		socials: {
			instagram: "https://www.instagram.com/",
			tiktok: "https://www.tiktok.com/",
			pinterest: "",
		},
	},
};
