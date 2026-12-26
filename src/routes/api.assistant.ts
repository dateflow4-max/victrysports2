import { createFileRoute } from "@tanstack/react-router";
import { VICTORY_PROFILE } from "../custom/store-profile";
import { generateAiWithFallback, hasAnyAiProvider } from "../lib/ai-server";
import { fetchLiveSeoProducts } from "../lib/seo-feed.server";
import {
	findCatalogHitInMap,
	tryInstantLocalResponse,
	type AgentAction,
	type CartSummaryLine,
	type CatalogSnapshotItem,
	type MascotExpression,
} from "../shop/assistant-local";
import { devCatalogItems } from "../shop/dev-catalog";
import { BASE_SHOE_MODELS } from "../shop/footwear-catalog";
import {
	DEFAULT_STORE_SETTINGS,
	getActivePromoCodes,
	getTeamDiscountPercent,
	sanitizeStoreSettings,
	type StoreSettings,
} from "../shop/store-settings";

export type { AgentAction, CatalogSnapshotItem, MascotExpression };

type RawAgentAction = {
	type?: unknown;
	itemId?: unknown;
	quantity?: unknown;
	size?: unknown;
	shoeColorway?: unknown;
	playerName?: unknown;
	playerNumber?: unknown;
	sleeveStyle?: unknown;
	patchLabel?: unknown;
	crestStyle?: unknown;
	sponsorText?: unknown;
	teamName?: unknown;
	sizeBreakdown?: unknown;
	to?: unknown;
	label?: unknown;
	query?: unknown;
	code?: unknown;
};

type AssistantRequest = {
	message?: string;
	history?: Array<{ role: "user" | "assistant"; text: string }>;
	pathname?: string;
	cartCount?: number;
	cartTotalUgx?: number;
	cartLines?: CartSummaryLine[];
	catalogSnapshot?: CatalogSnapshotItem[];
	storeSettingsSnapshot?: Partial<StoreSettings>;
};

const VALID_EXPRESSIONS = new Set<MascotExpression>([
	"idle",
	"curious",
	"thinking",
	"talking",
	"happy",
	"excited",
]);

const VALID_ACTION_TYPES = new Set<string>([
	"customize_jersey",
	"add_to_bag",
	"order_now",
	"team_squad_add",
	"team_squad_order",
	"navigate",
	"open_bag",
	"clear_bag",
	"go_checkout",
	"open_size_guide",
	"remove_from_bag",
	"apply_promo",
	"save_wishlist",
]);

const ALLOWED_NAV_PREFIXES = [
	"/",
	"/collections/",
	"/piece/",
	"/products/",
	"/customize",
	"/footwear",
	"/gallery",
	"/wishlist",
	"/track",
	"/pages/about-us",
	"/pages/contact",
];

function jsonResponse(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store",
		},
	});
}

function cleanStr(v: unknown, maxLen: number): string | undefined {
	if (typeof v !== "string") return undefined;
	const s = v.trim();
	return s ? s.slice(0, maxLen) : undefined;
}

function sanitizeNavTarget(raw: unknown): string | null {
	if (typeof raw !== "string") return null;
	const target = raw.trim();
	if (!target.startsWith("/")) return null;
	if (target === "/") return "/";
	if (
		ALLOWED_NAV_PREFIXES.some(
			(prefix) => prefix !== "/" && (target === prefix || target.startsWith(prefix)),
		)
	) {
		return target.slice(0, 140);
	}
	return null;
}

async function readLiveServerStoreSettings(
	clientSnapshot?: Partial<StoreSettings>,
): Promise<StoreSettings> {
	if (clientSnapshot && typeof clientSnapshot === "object" && Object.keys(clientSnapshot).length > 0) {
		return sanitizeStoreSettings(clientSnapshot);
	}
	const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
	const url = (
		process.env.SUPABASE_URL ||
		process.env.VITE_SUPABASE_URL ||
		metaEnv?.SUPABASE_URL ||
		metaEnv?.VITE_SUPABASE_URL ||
		""
	)
		.trim()
		.replace(/\/+$/, "");
	const key = (
		process.env.SUPABASE_ANON_KEY ||
		process.env.VITE_SUPABASE_ANON_KEY ||
		process.env.SUPABASE_PUBLISHABLE_KEY ||
		process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
		metaEnv?.SUPABASE_ANON_KEY ||
		metaEnv?.VITE_SUPABASE_ANON_KEY ||
		""
	).trim();

	if (url && key) {
		try {
			const headers: Record<string, string> = {
				apikey: key,
				Accept: "application/json",
			};
			if (key.startsWith("eyJ")) {
				headers.Authorization = `Bearer ${key}`;
			}
			const controller = new AbortController();
			const timer = setTimeout(() => controller.abort(), 1400);
			try {
				const res = await fetch(
					`${url}/rest/v1/store_settings?id=eq.global&select=data,updated_at&limit=1`,
					{ headers, signal: controller.signal },
				);
				if (res.ok) {
					const rows = (await res.json()) as Array<{ data?: Partial<StoreSettings> }>;
					if (Array.isArray(rows) && rows[0]?.data) {
						return sanitizeStoreSettings(rows[0].data);
					}
				}
			} finally {
				clearTimeout(timer);
			}
		} catch {
			// fall back cleanly
		}
	}

	return DEFAULT_STORE_SETTINGS;
}

async function buildCatalogMap(
	snapshot?: CatalogSnapshotItem[],
): Promise<Map<string, CatalogSnapshotItem>> {
	const map = new Map<string, CatalogSnapshotItem>();

	for (const item of devCatalogItems()) {
		const primary = item.variants[0];
		const units = primary?.price?.units ?? 0;
		const available = item.variants.some((v) => v.available);
		const size =
			item.meta.size ||
			(primary?.attributes && Object.values(primary.attributes)[0]) ||
			"Standard";
		const entry: CatalogSnapshotItem = {
			id: item.slug,
			slug: item.slug,
			kind: item.meta.category === "footwear" ? "shoe" : "piece",
			title: item.title,
			priceUgx: units,
			size,
			category: item.meta.category || "apparel",
			available,
			customizable:
				item.meta.customizable !== false &&
				item.meta.tag !== "gear" &&
				item.meta.category !== "footwear",
			image: item.image,
			subtitle: item.headline || item.description?.slice(0, 90) || "",
		};
		map.set(entry.id, entry);
	}

	// Only query Supabase on server if the browser did not pass a populated catalog snapshot
	if (!Array.isArray(snapshot) || snapshot.length < 4) {
		try {
			const seo = await fetchLiveSeoProducts();
			for (const p of seo.products) {
				map.set(p.slug, {
					id: p.slug,
					slug: p.slug,
					kind: p.category === "footwear" ? "shoe" : "piece",
					title: p.title,
					priceUgx: p.price,
					size: p.size,
					category: p.category,
					available: p.available,
					customizable: p.customizable,
					image: p.photo ?? null,
					subtitle: p.description?.slice(0, 90) || "",
				});
			}
		} catch {
			// non-fatal
		}
	}

	for (const shoe of BASE_SHOE_MODELS) {
		map.set(shoe.id, {
			id: shoe.id,
			slug: shoe.id,
			kind: "shoe",
			title: shoe.name,
			priceUgx: shoe.basePrice,
			size: "US 6 - US 13",
			category: `footwear (${shoe.category})`,
			available: true,
			customizable: false,
			image: shoe.image,
			subtitle: shoe.subtitle,
		});
	}

	if (Array.isArray(snapshot)) {
		for (const item of snapshot.slice(0, 150)) {
			if (!item || typeof item.id !== "string" || typeof item.title !== "string") continue;
			map.set(item.id, {
				id: item.id.slice(0, 80),
				slug: (item.slug || item.id).slice(0, 80),
				kind: item.kind === "shoe" ? "shoe" : "piece",
				title: item.title.slice(0, 120),
				priceUgx: Math.max(0, Math.round(Number(item.priceUgx) || 0)),
				size: (item.size || "Standard").slice(0, 40),
				category: (item.category || "apparel").slice(0, 40),
				available: item.available !== false,
				customizable: Boolean(item.customizable),
				image: typeof item.image === "string" ? item.image.slice(0, 300) : null,
				subtitle: typeof item.subtitle === "string" ? item.subtitle.slice(0, 140) : undefined,
			});
		}
	}

	return map;
}

function parseAssistantJson(raw: string): {
	reply: string;
	expression: MascotExpression;
	recommendedIds: string[];
	quickReplies: string[];
	rawActions: RawAgentAction[];
} | null {
	if (!raw) return null;
	const candidates: string[] = [raw];
	const fenced = raw.match(/```json\s*([\s\S]*?)\s*```/i);
	if (fenced?.[1]) candidates.push(fenced[1]);
	const braced = raw.match(/(\{[\s\S]*\})/);
	if (braced?.[1]) candidates.push(braced[1]);

	for (const candidate of candidates) {
		try {
			const parsed = JSON.parse(candidate) as {
				reply?: unknown;
				expression?: unknown;
				recommendedIds?: unknown;
				quickReplies?: unknown;
				agentActions?: unknown;
			};
			if (typeof parsed.reply === "string" && parsed.reply.trim()) {
				const rawExpr =
					typeof parsed.expression === "string" ? parsed.expression.trim().toLowerCase() : "happy";
				const expression: MascotExpression = VALID_EXPRESSIONS.has(rawExpr as MascotExpression)
					? (rawExpr as MascotExpression)
					: "happy";
				const recommendedIds = Array.isArray(parsed.recommendedIds)
					? parsed.recommendedIds
							.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
							.slice(0, 4)
					: [];
				const quickReplies = Array.isArray(parsed.quickReplies)
					? parsed.quickReplies
							.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
							.slice(0, 4)
					: [];
				const rawActions = Array.isArray(parsed.agentActions)
					? (parsed.agentActions.slice(0, 8) as RawAgentAction[])
					: [];
				return {
					reply: parsed.reply.trim(),
					expression,
					recommendedIds,
					quickReplies,
					rawActions,
				};
			}
		} catch {
			// try next candidate
		}
	}
	return null;
}

function resolveAgentActions(
	rawActions: RawAgentAction[],
	catalogMap: Map<string, CatalogSnapshotItem>,
	settings: StoreSettings,
): AgentAction[] {
	const resolved: AgentAction[] = [];
	for (const raw of rawActions) {
		if (!raw || typeof raw.type !== "string") continue;
		const type = raw.type.trim();
		if (!VALID_ACTION_TYPES.has(type)) continue;

		if (
			type === "open_bag" ||
			type === "clear_bag" ||
			type === "go_checkout" ||
			type === "open_size_guide"
		) {
			resolved.push({ type });
			continue;
		}

		if (type === "navigate") {
			const to = sanitizeNavTarget(raw.to);
			if (to) {
				resolved.push({
					type: "navigate",
					to,
					label: cleanStr(raw.label, 48),
				});
			}
			continue;
		}

		if (type === "remove_from_bag") {
			const query = cleanStr(raw.query ?? raw.itemId, 80);
			if (query) {
				resolved.push({ type: "remove_from_bag", query });
			}
			continue;
		}

		if (type === "apply_promo") {
			const code = cleanStr(raw.code, 24)?.toUpperCase();
			if (code) {
				resolved.push({ type: "apply_promo", code });
			}
			continue;
		}

		if (typeof raw.itemId !== "string") continue;
		const hit = findCatalogHitInMap(raw.itemId, catalogMap);
		if (!hit || !hit.available) continue;

		if (type === "save_wishlist") {
			resolved.push({
				type: "save_wishlist",
				itemId: hit.id,
				slug: hit.slug,
				title: hit.title,
				unitPriceUgx: hit.priceUgx,
				size: cleanStr(raw.size, 20) || hit.size || "L",
				image: hit.image,
			});
			continue;
		}

		if (type === "team_squad_add" || type === "team_squad_order") {
			const qty = Math.max(5, Math.min(50, Math.round(Number(raw.quantity) || 5)));
			const rawSleeve = cleanStr(raw.sleeveStyle, 30);
			const sleeveStyle = rawSleeve && /long/i.test(rawSleeve) ? "Long Sleeve" : "Short Sleeve";
			const baseWithSleeve = hit.priceUgx + (sleeveStyle === "Long Sleeve" ? 15000 : 0);
			const discountPct = getTeamDiscountPercent(settings, qty);
			const discountedUnit = Math.round(baseWithSleeve * (1 - discountPct / 100));
			resolved.push({
				type,
				itemId: hit.id,
				slug: hit.slug,
				title: hit.title,
				kind: "piece",
				image: hit.image,
				unitPriceUgx: discountedUnit,
				quantity: qty,
				teamName: cleanStr(raw.teamName, 40) || "Squad Order",
				sizeBreakdown: cleanStr(raw.sizeBreakdown, 120) || `${qty}x Assorted`,
				sleeveStyle,
				crestStyle: cleanStr(raw.crestStyle, 40) || "Official Crest",
				sponsorText: cleanStr(raw.sponsorText, 28),
			});
			continue;
		}

		const quantity = Math.max(1, Math.min(20, Math.round(Number(raw.quantity) || 1)));
		const isShoe = hit.kind === "shoe";
		const sizeRaw = cleanStr(raw.size, 20);
		const size = isShoe ? sizeRaw || "US 10" : (sizeRaw || hit.size || "L").toUpperCase();
		const shoeColorway = isShoe ? cleanStr(raw.shoeColorway, 40) : undefined;

		let unitPriceUgx = hit.priceUgx;
		let playerName: string | undefined;
		let playerNumber: string | undefined;
		let sleeveStyle: string | undefined;
		let patchLabel: string | undefined;
		let crestStyle: string | undefined;
		let sponsorText: string | undefined;

		if (hit.customizable) {
			playerName = cleanStr(raw.playerName, 16)?.toUpperCase();
			playerNumber = cleanStr(raw.playerNumber, 4)?.replace(/[^0-9]/g, "") || undefined;
			const rawSleeve = cleanStr(raw.sleeveStyle, 30);
			if (rawSleeve) {
				sleeveStyle = /long/i.test(rawSleeve) ? "Long Sleeve" : "Short Sleeve";
				if (sleeveStyle === "Long Sleeve") unitPriceUgx += 15000;
			}
			const rawPatch = cleanStr(raw.patchLabel, 60);
			if (rawPatch && !/none|no\s*patch/i.test(rawPatch)) {
				patchLabel = rawPatch;
				unitPriceUgx += 15000;
			}
			crestStyle = cleanStr(raw.crestStyle, 40);
			sponsorText = cleanStr(raw.sponsorText, 28);
		}

		resolved.push({
			type: type as "customize_jersey" | "add_to_bag" | "order_now",
			itemId: hit.id,
			slug: hit.slug,
			title: hit.title,
			kind: hit.kind,
			image: hit.image,
			unitPriceUgx,
			quantity,
			size,
			...(shoeColorway ? { shoeColorway } : {}),
			...(playerName ? { playerName } : {}),
			...(playerNumber ? { playerNumber } : {}),
			...(sleeveStyle ? { sleeveStyle } : {}),
			...(patchLabel ? { patchLabel } : {}),
			...(crestStyle ? { crestStyle } : {}),
			...(sponsorText ? { sponsorText } : {}),
		});
	}
	return resolved;
}

/* tryInstantLocalResponse & helpers imported from ../shop/assistant-local */

export const Route = createFileRoute("/api/assistant")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				let body: AssistantRequest;
				try {
					body = (await request.json()) as AssistantRequest;
				} catch {
					return jsonResponse({ error: "Invalid request payload." }, 400);
				}

				const message = typeof body.message === "string" ? body.message.trim().slice(0, 1000) : "";
				if (!message) {
					return jsonResponse({ error: "Please enter a message for Vix." }, 400);
				}

				const [catalogMap, settings] = await Promise.all([
					buildCatalogMap(body.catalogSnapshot),
					readLiveServerStoreSettings(body.storeSettingsSnapshot),
				]);

				// Zero-Credit Fast Path: handle site facts, FAQ, navigation, bag actions, promo codes,
				// and standard stock queries locally without touching Gemini/OpenRouter credits!
				const instant = tryInstantLocalResponse(
					message,
					catalogMap,
					settings,
					body,
					!hasAnyAiProvider(),
				);
				if (instant) {
					return jsonResponse({ ...instant, provider: "local-zero-credit" });
				}

				const catalogLines = Array.from(catalogMap.values())
					.map(
						(item) =>
							`- id="${item.id}" | ${item.title} | ${item.kind} | cat:${item.category} | UGX ${item.priceUgx.toLocaleString("en-US")} | size:${item.size} | ${item.available ? "IN_STOCK" : "SOLD_OUT"} | ${item.customizable ? "customizable" : "fixed"}${item.subtitle ? ` | ${item.subtitle}` : ""}`,
					)
					.join("\n");

				const cartLinesText =
					Array.isArray(body.cartLines) && body.cartLines.length > 0
						? body.cartLines
								.map(
									(l) =>
										`  * ${l.quantity}x ${l.title} (${l.size}) @ UGX ${l.unitPriceUgx}${l.detail ? ` [${l.detail}]` : ""}`,
								)
								.join("\n")
						: "  (Bag is empty)";

				const historyLines = Array.isArray(body.history)
					? body.history
							.slice(-8)
							.map((h) => `${h.role === "assistant" ? "Vix" : "Customer"}: ${String(h.text || "").slice(0, 320)}`)
							.join("\n")
					: "";

				const activePromos = getActivePromoCodes(settings);
				const promoSummary =
					activePromos.length > 0
						? activePromos.map((p) => `${p.code} (${p.percent}% off)`).join(", ")
						: "None currently active";
				const teamSummary =
					settings.teamDiscountsEnabled && settings.teamTiers.length > 0
						? settings.teamTiers.map((t) => `${t.minKits}+ kits=${t.percent}% off`).join(", ")
						: "Disabled";

				const systemInstruction = [
					`You are Vix, the autonomous full-action shopping & concierge agent for ${VICTORY_PROFILE.businessName} in Kampala, Uganda.`,
					`Unlike passive chatbots that only make suggestions, you EXECUTE real actions inside the storefront via "agentActions" whenever the user asks you to do something in plain English.`,
					``,
					`Store Facts (use these directly, do not invent):`,
					`- Address: ${VICTORY_PROFILE.address} | Hours: ${VICTORY_PROFILE.hours} | WhatsApp/Phone: ${VICTORY_PROFILE.whatsappDisplay}`,
					`- Payments: MTN Mobile Money, Airtel Money, Cash on Pickup, Visa/Mastercard. Delivery: Free pickup or same-day Kampala rider delivery.`,
					`- Active Promo Codes: ${promoSummary}`,
					`- Team Bulk Squad Discounts: ${teamSummary}`,
					`- Customization Pricing: Back Name & Number (free), Long Sleeve (+UGX 15,000), Competition Sleeve Patch (+UGX 15,000), Front Crest & Sponsor Text (free).`,
					`- Valid Routes for "navigate": "/", "/collections/all", "/collections/jersey", "/collections/footwear", "/collections/gear", "/customize", "/customize?mode=team", "/footwear", "/gallery", "/wishlist", "/track", "/pages/about-us", "/pages/contact", "/piece/<slug>".`,
					``,
					`Current Customer Bag (${Number(body.cartCount) || 0} items, Total UGX ${Math.round(Number(body.cartTotalUgx) || 0).toLocaleString("en-US")}):`,
					cartLinesText,
					``,
					`Live Store Catalog (ONLY reference exact "id" values below):`,
					catalogLines,
					``,
					`Available agentActions types (you may emit up to 8 in one turn!):`,
					`1. "add_to_bag": add single item (or custom jersey with playerName, playerNumber, size, sleeveStyle, patchLabel, crestStyle, sponsorText; or shoe with size US 6-13 & shoeColorway).`,
					`2. "order_now": add item & immediately go to checkout.`,
					`3. "team_squad_add" / "team_squad_order": bulk team kit order (quantity 5..50, teamName, sizeBreakdown, sleeveStyle, crestStyle, sponsorText) with automatic tier discount.`,
					`4. "navigate": navigate the browser to any valid store page ("to", "label").`,
					`5. "open_bag" | "clear_bag" | "go_checkout" | "open_size_guide": open bag drawer, empty bag, go to checkout, or open the Size Guide modal.`,
					`6. "remove_from_bag": remove a matching item from the bag using "query".`,
					`7. "apply_promo": apply an active promo "code" for checkout.`,
					`8. "save_wishlist": save an item to the customer's wishlist.`,
					``,
					`Rules:`,
					`- Execute everything the user asks for in one turn! E.g. if they say "Customize two XL crimson jerseys printed OKELLO 9, add US 10 cobalt runners, apply WELCOME10, and go to checkout", emit ALL those agentActions in order (add_to_bag x2, apply_promo, go_checkout).`,
					`- Only populate "recommendedIds" (1-3 IDs) if the user asks to browse or asks for product ideas; otherwise leave "recommendedIds": [].`,
					`- Keep "reply" concise (2-3 sentences), honest, and confirm exactly what actions you executed.`,
					`- Respond ONLY in valid JSON matching the schema.`,
				].join("\n");

				const userInput = [
					body.pathname ? `[Current page: ${body.pathname}]` : "",
					historyLines ? `Recent conversation:\n${historyLines}` : "",
					`Customer: ${message}`,
				]
					.filter(Boolean)
					.join("\n\n");

				try {
					const aiResult = await generateAiWithFallback({
						systemInstruction,
						prompt: userInput,
						thinkingLevel: "minimal",
						jsonSchema: {
							type: "object",
							properties: {
								reply: {
									type: "string",
									description: "Concise 2-3 sentence reply confirming the executed actions or answering accurately.",
								},
								expression: {
									type: "string",
									description: "One of: idle, curious, thinking, talking, happy, excited.",
								},
								recommendedIds: {
									type: "array",
									items: { type: "string" },
									description: "Up to 3 exact catalog ids ONLY when browsing/asking for ideas; empty array otherwise.",
								},
								quickReplies: {
									type: "array",
									items: { type: "string" },
									description: "Up to 4 short next-step buttons for the shopper.",
								},
								agentActions: {
									type: "array",
									description: "Actions for Vix to execute automatically in the store UI.",
									items: {
										type: "object",
										properties: {
											type: {
												type: "string",
												description:
													"One of: add_to_bag, order_now, customize_jersey, team_squad_add, team_squad_order, navigate, open_bag, clear_bag, go_checkout, open_size_guide, remove_from_bag, apply_promo, save_wishlist.",
											},
											itemId: { type: "string" },
											quantity: { type: "integer" },
											size: { type: "string" },
											shoeColorway: { type: "string" },
											playerName: { type: "string" },
											playerNumber: { type: "string" },
											sleeveStyle: { type: "string" },
											patchLabel: { type: "string" },
											crestStyle: { type: "string" },
											sponsorText: { type: "string" },
											teamName: { type: "string" },
											sizeBreakdown: { type: "string" },
											to: { type: "string" },
											label: { type: "string" },
											query: { type: "string" },
											code: { type: "string" },
										},
										required: ["type"],
									},
								},
							},
							required: ["reply", "expression", "recommendedIds", "quickReplies", "agentActions"],
						},
					});

					if (!aiResult) {
						const fallback = tryInstantLocalResponse(message, catalogMap, settings, body, true)!;
						return jsonResponse({ ...fallback, provider: "local" });
					}

					const rawText = aiResult.text;
					const parsed = parseAssistantJson(rawText);

					if (!parsed) {
						if (rawText) {
							return jsonResponse({
								reply: rawText,
								expression: "talking" as MascotExpression,
								recommendations: [],
								quickReplies: [],
								agentActions: [],
								provider: aiResult.provider,
							});
						}
						return jsonResponse(
							{ error: "Assistant returned an empty response. Please try again." },
							502,
						);
					}

					const seen = new Set<string>();
					const recommendations: CatalogSnapshotItem[] = [];
					for (const recId of parsed.recommendedIds) {
						const hit = findCatalogHitInMap(recId, catalogMap);
						if (hit && !seen.has(hit.id)) {
							seen.add(hit.id);
							recommendations.push(hit);
						}
						if (recommendations.length >= 3) break;
					}

					const agentActions = resolveAgentActions(parsed.rawActions, catalogMap, settings);

					return jsonResponse({
						reply: parsed.reply,
						expression: agentActions.length > 0 ? ("excited" as MascotExpression) : parsed.expression,
						recommendations,
						quickReplies: parsed.quickReplies || [],
						agentActions,
						provider: aiResult.provider,
					});
				} catch (err) {
					console.warn("AI providers failed, falling back to local heuristic response:", err);
					const fallback = tryInstantLocalResponse(message, catalogMap, settings, body, true)!;
					return jsonResponse({ ...fallback, provider: "local" });
				}
			},
		},
	},
});
