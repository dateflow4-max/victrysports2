import { VICTORY_PROFILE } from "../custom/store-profile";
import { STORE_CONFIG } from "../custom/store.config";
import {
	getActivePromoCodes,
	getTeamDiscountPercent,
	type StoreSettings,
} from "./store-settings";

export type MascotExpression =
	| "idle"
	| "curious"
	| "thinking"
	| "talking"
	| "happy"
	| "excited";

export type CatalogSnapshotItem = {
	id: string;
	slug: string;
	kind: "piece" | "shoe";
	title: string;
	priceUgx: number;
	size: string;
	category: string;
	available: boolean;
	customizable?: boolean;
	image?: string | null;
	subtitle?: string;
};

export type AgentAction =
	| {
			type: "customize_jersey" | "add_to_bag" | "order_now";
			itemId: string;
			slug: string;
			title: string;
			kind: "piece" | "shoe";
			image?: string | null;
			unitPriceUgx: number;
			quantity: number;
			size: string;
			shoeColorway?: string;
			playerName?: string;
			playerNumber?: string;
			sleeveStyle?: string;
			patchLabel?: string;
			crestStyle?: string;
			sponsorText?: string;
	  }
	| {
			type: "team_squad_add" | "team_squad_order";
			itemId: string;
			slug: string;
			title: string;
			kind: "piece";
			image?: string | null;
			unitPriceUgx: number;
			quantity: number;
			teamName?: string;
			sizeBreakdown?: string;
			sleeveStyle?: string;
			crestStyle?: string;
			sponsorText?: string;
	  }
	| {
			type: "navigate";
			to: string;
			label?: string;
	  }
	| {
			type: "open_bag" | "clear_bag" | "go_checkout" | "open_size_guide";
	  }
	| {
			type: "remove_from_bag";
			query: string;
	  }
	| {
			type: "apply_promo";
			code: string;
	  }
	| {
			type: "save_wishlist";
			itemId: string;
			slug: string;
			title: string;
			unitPriceUgx: number;
			size: string;
			image?: string | null;
	  };

export type CartSummaryLine = {
	title: string;
	size: string;
	quantity: number;
	unitPriceUgx: number;
	detail?: string;
};

export type AssistantLocalContext = {
	cartCount?: number;
	cartTotalUgx?: number;
	cartLines?: CartSummaryLine[];
};

export function findCatalogHitInMap(
	rawId: string,
	catalogMap: Map<string, CatalogSnapshotItem>,
): CatalogSnapshotItem | undefined {
	const cleanId = rawId.trim().toLowerCase();
	if (!cleanId) return undefined;
	const exact = catalogMap.get(rawId.trim());
	if (exact) return exact;
	const items = Array.from(catalogMap.values());
	return (
		items.find((c) => c.slug.toLowerCase() === cleanId || c.title.toLowerCase() === cleanId) ||
		items.find(
			(c) =>
				c.title.toLowerCase().includes(cleanId) ||
				c.slug.toLowerCase().includes(cleanId),
		)
	);
}

function searchCatalogByQuery(
	query: string,
	catalogItems: CatalogSnapshotItem[],
): CatalogSnapshotItem[] {
	const tokens = query
		.toLowerCase()
		.replace(/[^a-z0-9\s]/g, " ")
		.split(/\s+/)
		.filter(
			(t) =>
				t.length >= 2 &&
				![
					"how",
					"much",
					"is",
					"the",
					"for",
					"price",
					"cost",
					"of",
					"do",
					"you",
					"have",
					"any",
					"in",
					"stock",
					"show",
					"me",
					"find",
					"a",
					"an",
					"and",
					"with",
					"ugx",
					"what",
					"are",
					"your",
				].includes(t),
		);
	if (tokens.length === 0) return [];
	return catalogItems
		.map((item) => {
			const hay = `${item.title} ${item.slug} ${item.category} ${item.subtitle || ""}`.toLowerCase();
			let score = 0;
			for (const tok of tokens) {
				if (hay.includes(tok)) score += 1;
			}
			return { item, score };
		})
		.filter((entry) => entry.score > 0)
		.sort((a, b) => b.score - a.score || (a.item.available ? -1 : 1))
		.map((entry) => entry.item);
}

function formatCartSummaryReply(body: AssistantLocalContext): string {
	const count = Number(body.cartCount) || 0;
	const lines = Array.isArray(body.cartLines) ? body.cartLines : [];
	if (count === 0 || lines.length === 0) {
		return "Your shopping bag is currently empty. Tell me any jersey, custom print, or boot size and I'll add it for you right away!";
	}
	const list = lines
		.slice(0, 5)
		.map(
			(l) =>
				`${l.quantity}x ${l.title} (${l.size}) – UGX ${Math.round(l.unitPriceUgx * l.quantity).toLocaleString("en-US")}`,
		)
		.join("; ");
	const total = Math.round(Number(body.cartTotalUgx) || 0).toLocaleString("en-US");
	return `Opened your bag (${count} item${count === 1 ? "" : "s"}, Total UGX ${total}): ${list}. Want me to take you to checkout?`;
}

function describeActiveDiscounts(settings: StoreSettings): string {
	const parts: string[] = [];
	const promos = getActivePromoCodes(settings);
	if (promos.length > 0) {
		parts.push(
			`Active promo codes: ${promos.map((p) => `${p.code} (${p.percent}% off)`).join(", ")}.`,
		);
	} else {
		parts.push("No individual promo codes are currently active.");
	}
	if (settings.teamDiscountsEnabled && settings.teamTiers.length > 0) {
		parts.push(
			`Team bulk squad tiers: ${settings.teamTiers.map((t) => `${t.minKits}+ kits = ${t.percent}% off`).join(", ")}.`,
		);
	}
	return parts.join(" ");
}

/**
 * Zero-credit local intelligence engine (runs in 0ms on both client browser and server).
 * Handles greetings, site facts, size guide, navigation, bag actions, promo codes,
 * inventory/price lookups, and simple stock flows instantaneously without calling external AI.
 * Returns null ONLY for open-ended / complex multi-item plain-English instructions.
 */
export function tryInstantLocalResponse(
	message: string,
	catalogMap: Map<string, CatalogSnapshotItem>,
	settings: StoreSettings,
	body: AssistantLocalContext,
	allowHeuristicFallback: boolean,
): {
	reply: string;
	expression: MascotExpression;
	recommendations: CatalogSnapshotItem[];
	quickReplies: string[];
	agentActions: AgentAction[];
} | null {
	const raw = message.trim();
	const lower = raw.toLowerCase();
	const normalized = lower.replace(/[!?.]+$/g, "").trim();
	const items = Array.from(catalogMap.values());
	const inStockItems = items.filter((i) => i.available);
	const customizableJerseys = inStockItems.filter((i) => i.kind === "piece" && i.customizable);

	const wordCount = normalized.split(/\s+/).filter(Boolean).length;
	const looksCompound =
		wordCount > 11 ||
		/\b(then|also|plus|outfit|recommend.*under|budget|match.*with|print.*\d+.*kits?|for my team)\b/.test(
			lower,
		);

	// 0. Greetings & Small Talk (0ms instant!)
	if (
		/^(hi+|hey+|hello+|yo+|hola|sasa|habari|mambo|good\s+(morning|afternoon|evening)|how\s+are\s+you|how\s+r\s+u|sup|what'?s\s+up|anyone\s+there|are\s+you\s+there|vix)$/i.test(
			normalized,
		)
	) {
		return {
			reply:
				"Hey! I'm Vix at Victory Sports Hub UG. Tell me what you're looking for — jerseys, custom name & number printing, boots, team kits, size guide, or store hours — and I'll handle it right away!",
			expression: "happy",
			recommendations: [],
			quickReplies: ["✦ Customize Kit", "✦ Order Turf Boots", "Size Guide", "Active Discounts"],
			agentActions: [],
		};
	}

	if (/^(thanks?|thank\s+you|thx|cheers|appreciate\s+it|ok(ay)?|cool|great|awesome|nice)$/i.test(normalized)) {
		return {
			reply: "You're welcome! Let me know if you want to browse kits, check sizes, view your bag, or go straight to checkout.",
			expression: "happy",
			recommendations: [],
			quickReplies: ["✦ Match Jerseys", "Size Guide", "View Bag"],
			agentActions: [],
		};
	}

	// 1. Direct Bag & Checkout Commands
	if (
		/^(view bag|open bag|show bag|my bag|my cart|check bag|what'?s in my bag|see bag|bag)$/i.test(
			normalized,
		) ||
		/\b(open|view|show|check)\b.*\b(bag|cart)\b/.test(lower)
	) {
		return {
			reply: formatCartSummaryReply(body),
			expression: "happy",
			recommendations: [],
			quickReplies:
				(body.cartCount || 0) > 0
					? ["Proceed to Checkout →", "Clear Bag", "Customize Another Kit"]
					: ["✦ Customize Kit", "✦ Order Turf Boots", "All Products"],
			agentActions: [{ type: "open_bag" }],
		};
	}

	if (
		/^(clear bag|empty bag|clear my bag|empty my bag|clear cart)$/i.test(normalized) ||
		(/\b(clear|empty)\b.*\b(bag|cart)\b/.test(lower) && !looksCompound)
	) {
		return {
			reply: "Done! I've cleared your shopping bag so you can start fresh.",
			expression: "happy",
			recommendations: [],
			quickReplies: ["✦ Customize Kit", "✦ Order Turf Boots", "All Products"],
			agentActions: [{ type: "clear_bag" }],
		};
	}

	if (
		/^(proceed to checkout|go to checkout|checkout|checkout now|order now|pay now|complete order)$/i.test(
			normalized.replace(/\s*→$/, ""),
		)
	) {
		if ((body.cartCount || 0) > 0) {
			return {
				reply: "Taking you straight to checkout now with your bag ready!",
				expression: "excited",
				recommendations: [],
				quickReplies: [],
				agentActions: [{ type: "go_checkout" }],
			};
		}
		if (inStockItems[0]) {
			return {
				reply: `Your bag is empty, so let's start your order with ${inStockItems[0].title} or add an item first!`,
				expression: "curious",
				recommendations: inStockItems.slice(0, 2),
				quickReplies: ["✦ Customize Kit", "✦ Order Turf Boots"],
				agentActions: [],
			};
		}
	}

	// 2. Size Guide & Fit Questions (0ms instant + opens popup!)
	if (
		(/\b(size\s*guide|sizing|size\s*chart|chest|waist|measurements?|eu\s*size|uk\s*size|us\s*size|what\s+size|how\s+do\s+sizes\s+fit)\b/.test(
			lower,
		) &&
			!looksCompound) ||
		normalized === "size guide"
	) {
		return {
			reply:
				"Opened our Size Guide! Apparel runs S–XXL (Chest 91–116 cm — size up if you're between two sizes), and Football Boots range US 6–13 (EU 38.5–47.5) with free fitting at Shop A2-144, Arua Park Plaza.",
			expression: "talking",
			recommendations: [],
			quickReplies: ["✦ Match Jerseys", "✦ Order Turf Boots", "Open Footwear Studio"],
			agentActions: [{ type: "open_size_guide" }],
		};
	}

	// 3. Direct Navigation Commands
	if (!looksCompound) {
		const navRules: Array<{ test: RegExp; to: string; label: string; msg: string }> = [
			{
				test: /^(team jerseys|team mode|team kits|go to team jerseys|open team jerseys|bulk kits|team jerseys \(5–50\))$/i,
				to: "/customize?mode=team",
				label: "Team Jerseys Studio",
				msg: "Opening the Team Jerseys Bulk Studio (5–50 kits with automatic squad discounts)!",
			},
			{
				test: /^(open studio|open custom studio|custom studio|jersey studio|go to customize|open customizer)$/i,
				to: "/customize",
				label: "Custom Jersey Studio",
				msg: "Opening the Custom Jersey Studio where you can preview names, numbers, crests & patches live!",
			},
			{
				test: /^(view colors|open footwear|open footwear studio|go to footwear|footwear studio|show boots studio|go to shoes)$/i,
				to: "/footwear",
				label: "Footwear Studio",
				msg: "Opening the Footwear Studio with cleats, turf trainers & runners in US 6–13!",
			},
			{
				test: /^(gallery|open gallery|show gallery|showroom|store photos)$/i,
				to: "/gallery",
				label: "Showroom Gallery",
				msg: "Taking you to our Arua Park Plaza showroom gallery!",
			},
			{
				test: /^(wishlist|open wishlist|my wishlist|saved items|favorites)$/i,
				to: "/wishlist",
				label: "Wishlist",
				msg: "Opening your saved wishlist!",
			},
			{
				test: /^(track|track order|track my order|order status)$/i,
				to: "/track",
				label: "Track Order",
				msg: "Opening the Order Tracker — enter your email and order number there to check live dispatch status.",
			},
			{
				test: /^(about|about us|open about)$/i,
				to: "/pages/about-us",
				label: "About Us",
				msg: "Taking you to our About page!",
			},
			{
				test: /^(contact|contact us|open contact|directions)$/i,
				to: "/pages/contact",
				label: "Contact & Directions",
				msg: "Opening our Contact & Kampala Shop Directions page!",
			},
			{
				test: /^(all products|browse all|shop all|open catalog|go to products|products)$/i,
				to: "/collections/all",
				label: "All Products",
				msg: "Opening our full product catalog!",
			},
			{
				test: /^(go home|home page|main rack|show rack)$/i,
				to: "/",
				label: "Store Rack",
				msg: "Taking you back to the main store rack!",
			},
		];
		for (const rule of navRules) {
			if (rule.test.test(normalized)) {
				return {
					reply: rule.msg,
					expression: "excited",
					recommendations: [],
					quickReplies: [],
					agentActions: [{ type: "navigate", to: rule.to, label: rule.label }],
				};
			}
		}
	}

	// 4. Site Info, Store Facts, Hours, Address, WhatsApp, Payments, Delivery, Returns, Socials, Discounts
	if (
		/\b(discount|discounts|promo|coupon|voucher|welcome10|offer|sale|deal|bulk|active discounts)\b/.test(
			lower,
		) &&
		!looksCompound
	) {
		const activePromos = getActivePromoCodes(settings);
		const matchedCode = activePromos.find((p) => lower.includes(p.code.toLowerCase()));
		if (matchedCode || (lower.includes("apply") && activePromos[0])) {
			const target = matchedCode ?? activePromos[0]!;
			return {
				reply: `Applied code ${target.code} (${target.percent}% off) to your session! ${describeActiveDiscounts(settings)}`,
				expression: "excited",
				recommendations: [],
				quickReplies: ["Proceed to Checkout →", "View Bag"],
				agentActions: [{ type: "apply_promo", code: target.code }],
			};
		}
		return {
			reply: describeActiveDiscounts(settings),
			expression: "talking",
			recommendations: [],
			quickReplies: activePromos[0]
				? [`Apply ${activePromos[0].code}`, "Team Jerseys (5–50)", "All Products"]
				: ["Team Jerseys (5–50)", "All Products"],
			agentActions: [],
		};
	}

	if (/\b(instagram|tiktok|social|ig|handle|follow)\b/.test(lower) && !looksCompound) {
		const ig = settings.instagramUrl || "Not linked yet";
		const tt = settings.tiktokUrl || "Not linked yet";
		return {
			reply: `Find us on social media — Instagram: ${ig} · TikTok: ${tt}. You can also WhatsApp our Kampala shop anytime on ${VICTORY_PROFILE.whatsappDisplay}.`,
			expression: "talking",
			recommendations: [],
			quickReplies: ["✦ Store Hours & Info", "All Products"],
			agentActions: [],
		};
	}

	if (
		/\b(location|hour|hours|open|close|address|arua park|where are you|where is the shop|kampala|map|phone|whatsapp|email|contact|delivery|deliver|shipping|pickup|pick up|pay|payment|momo|airtel|cash|visa|refund|return|guarantee|policy|print price|customization fee|printing fee|how much.*print)\b/.test(
			lower,
		) &&
		!looksCompound
	) {
		if (/\b(print|customization|name|number)\b/.test(lower)) {
			return {
				reply:
					"In-house jersey printing is done same-day at Shop A2-144: Player Name & Number is FREE, Front Crest & Sponsor Text is FREE, Long Sleeve is +UGX 15,000, and Competition Sleeve Patches are +UGX 15,000!",
				expression: "talking",
				recommendations: customizableJerseys.slice(0, 2),
				quickReplies: ["✦ Customize Kit", "Team Jerseys (5–50)", "Size Guide"],
				agentActions: [],
			};
		}
		return {
			reply: `${VICTORY_PROFILE.businessName} is at ${VICTORY_PROFILE.address}. Open ${VICTORY_PROFILE.hours}. WhatsApp/Call: ${VICTORY_PROFILE.whatsappDisplay}. We take MTN MoMo, Airtel Money, Cash on Pickup & Card, with free shop pickup or same-day GPS rider delivery across Kampala! ${STORE_CONFIG.guarantee.title}`,
			expression: "talking",
			recommendations: [],
			quickReplies: ["✦ Customize Kit", "✦ Order Turf Boots", "View Bag", "Size Guide"],
			agentActions: [],
		};
	}

	// 5. Quick Inventory / Price Lookups against live database snapshot
	if (
		/^(✦ match jerseys|match jerseys|what jerseys do you have|list jerseys|show jerseys|jerseys)$/i.test(
			normalized,
		) ||
		(/\b(what|which|show|list|available)\b.*\b(jerseys|shirts|kits)\b/.test(lower) && !looksCompound)
	) {
		const jerseys = inStockItems.filter((i) => i.category === "jersey" || i.customizable);
		return {
			reply: `We have ${jerseys.length} customizable match & retro jerseys ready in stock (e.g. ${jerseys
				.slice(0, 3)
				.map((j) => `${j.title} at UGX ${j.priceUgx.toLocaleString("en-US")}`)
				.join(", ")}). Pick one below or tell me the player name & number to print!`,
			expression: "excited",
			recommendations: jerseys.slice(0, 3),
			quickReplies: ["✦ Customize Kit", "Team Jerseys (5–50)", "All Products"],
			agentActions: [],
		};
	}

	if (
		/^(✦ order turf boots|order turf boots|what boots|what shoes|show shoes|show boots|list boots|footwear price|boots|cleats|shoes|footwear)$/i.test(
			normalized,
		) ||
		(/\b(what|which|show|list|how much|price)\b.*\b(boots|shoes|cleats|footwear|sneakers)\b/.test(
			lower,
		) &&
			!looksCompound)
	) {
		const shoes = inStockItems.filter((i) => i.kind === "shoe");
		return {
			reply: `Our Footwear Studio stocks cleats, turf trainers & runners in US 6–13 with free fitting at Arua Park Plaza: ${shoes
				.slice(0, 3)
				.map((s) => `${s.title} (UGX ${s.priceUgx.toLocaleString("en-US")})`)
				.join(", ")}.`,
			expression: "excited",
			recommendations: shoes.slice(0, 3),
			quickReplies: ["Add US 10 to Bag", "Add US 9 to Bag", "Open Footwear Studio", "Size Guide"],
			agentActions: [],
		};
	}

	// Targeted price/availability/search query against live DB snapshot (0ms, no AI needed!)
	if (
		(/\b(how much|price|cost|do you have|got any|is there|available|stock|find|search|show me)\b/.test(
			lower,
		) ||
			wordCount <= 3) &&
		!looksCompound &&
		!/\b(add|buy|order|customize|print|put)\b/.test(lower)
	) {
		const matches = searchCatalogByQuery(raw, items);
		if (matches.length > 0) {
			const top = matches.slice(0, 3);
			const summary = top
				.map(
					(m) =>
						`${m.title} — UGX ${m.priceUgx.toLocaleString("en-US")} (${m.available ? `In stock, ${m.size}` : "Sold out"})`,
				)
				.join("; ");
			return {
				reply: `Found ${matches.length} matching item${matches.length === 1 ? "" : "s"} in our store: ${summary}.`,
				expression: "excited",
				recommendations: top,
				quickReplies: ["✦ Customize Kit", "Size Guide", "View Bag"],
				agentActions: [],
			};
		}
	}

	if (/^(✦ store hours & info|what can you do|help)$/i.test(normalized)) {
		if (lower.includes("store hours")) {
			return {
				reply: `We're at ${VICTORY_PROFILE.address}. Open ${VICTORY_PROFILE.hours}. WhatsApp: ${VICTORY_PROFILE.whatsappDisplay}. Free pickup or same-day Kampala rider delivery!`,
				expression: "talking",
				recommendations: [],
				quickReplies: ["✦ Customize Kit", "✦ Order Turf Boots", "Active Discounts"],
				agentActions: [],
			};
		}
		return {
			reply:
				"I can answer questions about prices, stock, hours, size guides, and delivery in 1 second, or carry out complex orders like customizing jerseys, building 5–50 kit team orders, managing your bag, and sending you to checkout!",
			expression: "happy",
			recommendations: [],
			quickReplies: ["✦ Customize Kit", "✦ Order Turf Boots", "Size Guide", "View Bag"],
			agentActions: [],
		};
	}

	// 6. Simple direct Footwear Add chip
	const quickShoeSize = raw.match(/^add\s+(us\s*\d{1,2}(?:\.\d)?)\s+to bag$/i);
	if (quickShoeSize) {
		const size = quickShoeSize[1]!.toUpperCase().replace(/\s+/, " ");
		const shoe = inStockItems.find((i) => i.kind === "shoe");
		if (shoe) {
			return {
				reply: `Added ${shoe.title} (${size}) to your bag! Ready to view bag or head to checkout.`,
				expression: "excited",
				recommendations: [],
				quickReplies: ["View Bag", "Proceed to Checkout →"],
				agentActions: [
					{
						type: "add_to_bag",
						itemId: shoe.id,
						slug: shoe.slug,
						title: shoe.title,
						kind: "shoe",
						image: shoe.image,
						unitPriceUgx: shoe.priceUgx,
						quantity: 1,
						size,
						shoeColorway: "Signature Finish",
					},
				],
			};
		}
	}

	// 7. Simple wishlist save command ("save <item> to wishlist")
	const wishMatch = lower.match(/\b(?:save|add|bookmark)\s+(.+?)\s+(?:to|in)\s+(?:my\s+)?wishlist\b/);
	if (wishMatch?.[1]) {
		const target = findCatalogHitInMap(wishMatch[1], catalogMap);
		if (target) {
			return {
				reply: `Saved ${target.title} to your wishlist!`,
				expression: "happy",
				recommendations: [],
				quickReplies: ["Open Wishlist", "Add to Bag"],
				agentActions: [
					{
						type: "save_wishlist",
						itemId: target.id,
						slug: target.slug,
						title: target.title,
						unitPriceUgx: target.priceUgx,
						size: target.size,
						image: target.image,
					},
				],
			};
		}
	}

	// 8. Quick starter Customization Flow chip
	if (/^(✦ customize kit|customize kit|customize a jersey|customize jersey)$/i.test(normalized)) {
		return {
			reply:
				"Let's build your custom kit! Which jersey would you like to customize today, or tell me the jersey + name + number + size all at once?",
			expression: "curious",
			recommendations: [],
			quickReplies: customizableJerseys.slice(0, 3).map((j) => j.title),
			agentActions: [],
		};
	}

	if (!allowHeuristicFallback) {
		return null;
	}

	// Fallback heuristic ONLY when no external AI key is available or providers time out
	if (
		lower.includes("custom") ||
		lower.includes("print") ||
		lower.includes("shirt") ||
		lower.includes("jersey") ||
		lower.includes("ronaldo") ||
		lower.includes("name") ||
		lower.includes("number")
	) {
		const matchedJersey =
			customizableJerseys.find(
				(j) =>
					(lower.includes("portugal") || lower.includes("ronaldo")) &&
					(j.slug.includes("portugal") || j.slug.includes("racing-stripe")),
			) ||
			customizableJerseys.find((j) => lower.includes("crimson") && j.slug.includes("crimson")) ||
			customizableJerseys.find((j) => lower.includes("emerald") && j.slug.includes("emerald")) ||
			searchCatalogByQuery(raw, customizableJerseys)[0] ||
			customizableJerseys[0];

		if (matchedJersey) {
			const hasNameNum = /\b\d{1,2}\b/.test(lower) || lower.includes("ronaldo") || lower.includes("name");
			const hasSize = /\b(s|m|l|xl|xxl)\b/i.test(lower);
			const isLongSleeve = lower.includes("long sleeve") || lower.includes("long");
			const pName = lower.includes("ronaldo") ? "RONALDO" : "VICTORY";
			const pNum = (lower.match(/\b\d{1,2}\b/) || ["7"])[0]!;
			const sz = (lower.match(/\b(xxl|xl|s|m|l)\b/i) || ["L"])[0]!.toUpperCase();

			if (hasNameNum && hasSize) {
				const qtyMatch = lower.match(/\b(5|[6-9]|[1-4]\d|50)\s*(?:kits?|jerseys?)\b/);
				if (qtyMatch) {
					const qty = Number(qtyMatch[1]);
					const discPct = getTeamDiscountPercent(settings, qty);
					const base = matchedJersey.priceUgx + (isLongSleeve ? 15000 : 0);
					return {
						reply: `Prepared your ${qty}-kit squad order of ${matchedJersey.title} (${discPct}% bulk discount) and added it to your bag!`,
						expression: "excited",
						recommendations: [],
						quickReplies: ["View Bag", "Proceed to Checkout →"],
						agentActions: [
							{
								type: "team_squad_add",
								itemId: matchedJersey.id,
								slug: matchedJersey.slug,
								title: matchedJersey.title,
								kind: "piece",
								image: matchedJersey.image,
								unitPriceUgx: Math.round(base * (1 - discPct / 100)),
								quantity: qty,
								teamName: "Squad Order",
								sizeBreakdown: `${qty}x Size ${sz}`,
								sleeveStyle: isLongSleeve ? "Long Sleeve" : "Short Sleeve",
								crestStyle: "Official Crest",
							},
						],
					};
				}

				return {
					reply: `Done! I've customized your ${matchedJersey.title} with ${pName} #${pNum}, Size ${sz} (${isLongSleeve ? "Long Sleeve" : "Short Sleeve"}), and added it straight to your bag!`,
					expression: "excited",
					recommendations: [],
					quickReplies: ["View Bag", "Proceed to Checkout →", "Customize Another Kit"],
					agentActions: [
						{
							type: "add_to_bag",
							itemId: matchedJersey.id,
							slug: matchedJersey.slug,
							title: matchedJersey.title,
							kind: matchedJersey.kind,
							image: matchedJersey.image,
							unitPriceUgx: matchedJersey.priceUgx + (isLongSleeve ? 15000 : 0),
							quantity: 1,
							size: sz,
							playerName: pName,
							playerNumber: pNum,
							sleeveStyle: isLongSleeve ? "Long Sleeve" : "Short Sleeve",
							crestStyle: "Official Crest",
							sponsorText: "VICTORY HUB",
						},
					],
				};
			}
			if (hasNameNum) {
				return {
					reply: `Great choice: ${matchedJersey.title} with ${pName} #${pNum}! What size (S, M, L, XL, XXL) and sleeve style (Short or Long Sleeve +15k) would you like?`,
					expression: "thinking",
					recommendations: [],
					quickReplies: [
						"Size L · Short Sleeve",
						"Size XL · Short Sleeve",
						"Size L · Long Sleeve (+15k UGX)",
					],
					agentActions: [],
				};
			}
			return {
				reply: `Selected ${matchedJersey.title}! Tell me the player name, number, and size you want printed (e.g. "RONALDO #7 Size L"), and I'll add it right into your bag.`,
				expression: "curious",
				recommendations: [],
				quickReplies: ["RONALDO #7 Size L", "VICTORY #10 Size M", "Open Custom Studio"],
				agentActions: [],
			};
		}
	}

	if (lower.includes("recommend") || lower.includes("suggest") || lower.includes("show me")) {
		return {
			reply:
				"Here are our top match pieces in stock right now — tell me which one you'd like me to customize, bag, or checkout:",
			expression: "excited",
			recommendations: inStockItems.slice(0, 3),
			quickReplies: ["✦ Customize Kit", "✦ Order Turf Boots", "All Products"],
			agentActions: [],
		};
	}

	return {
		reply: `I'm Vix at ${VICTORY_PROFILE.businessName}. Tell me what you want to buy, customize, open, or check (like "add Crimson jersey XL printed OKELLO 9 to bag", "open team jerseys", "size guide", or "apply WELCOME10") and I'll handle it!`,
		expression: "happy",
		recommendations: [],
		quickReplies: ["✦ Customize Kit", "✦ Order Turf Boots", "Size Guide", "View Bag"],
		agentActions: [],
	};
}
