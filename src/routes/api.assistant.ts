import { createFileRoute } from "@tanstack/react-router";
import { GoogleGenAI } from "@google/genai";
import { VICTORY_PROFILE } from "../custom/store-profile";
import { devCatalogItems } from "../shop/dev-catalog";
import { BASE_SHOE_MODELS } from "../shop/footwear-catalog";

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

export type AgentAction = {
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
};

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
};

type AssistantRequest = {
	message?: string;
	history?: Array<{ role: "user" | "assistant"; text: string }>;
	pathname?: string;
	cartCount?: number;
	catalogSnapshot?: CatalogSnapshotItem[];
};

const VALID_EXPRESSIONS = new Set<MascotExpression>([
	"idle",
	"curious",
	"thinking",
	"talking",
	"happy",
	"excited",
]);

const VALID_ACTION_TYPES = new Set<AgentAction["type"]>([
	"customize_jersey",
	"add_to_bag",
	"order_now",
]);

function jsonResponse(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store",
		},
	});
}

function buildCatalogMap(snapshot?: CatalogSnapshotItem[]): Map<string, CatalogSnapshotItem> {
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
		for (const item of snapshot.slice(0, 120)) {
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

function findCatalogHit(
	rawId: string,
	catalogMap: Map<string, CatalogSnapshotItem>,
): CatalogSnapshotItem | undefined {
	const cleanId = rawId.trim();
	if (!cleanId) return undefined;
	return (
		catalogMap.get(cleanId) ||
		Array.from(catalogMap.values()).find(
			(c) =>
				c.slug.toLowerCase() === cleanId.toLowerCase() ||
				c.title.toLowerCase() === cleanId.toLowerCase(),
		)
	);
}

function extractTextFromInteraction(interaction: unknown): string {
	if (!interaction || typeof interaction !== "object") return "";
	const rec = interaction as {
		output_text?: unknown;
		steps?: Array<{
			type?: string;
			content?: Array<{ type?: string; text?: string }>;
		}>;
	};
	let fullOutput = "";
	if (Array.isArray(rec.steps)) {
		for (const step of rec.steps) {
			if (step?.type === "model_output" && Array.isArray(step.content)) {
				for (const part of step.content) {
					if (part?.type === "text" && typeof part.text === "string") {
						fullOutput += part.text;
					}
				}
			}
		}
	}
	if (!fullOutput && typeof rec.output_text === "string") {
		fullOutput = rec.output_text;
	}
	return fullOutput.trim();
}

function cleanStr(v: unknown, maxLen: number): string | undefined {
	if (typeof v !== "string") return undefined;
	const s = v.trim();
	return s ? s.slice(0, maxLen) : undefined;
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
							.slice(0, 3)
					: [];
				const quickReplies = Array.isArray(parsed.quickReplies)
					? parsed.quickReplies
							.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
							.slice(0, 4)
					: [];
				const rawActions = Array.isArray(parsed.agentActions)
					? (parsed.agentActions.slice(0, 2) as RawAgentAction[])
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
): AgentAction[] {
	const resolved: AgentAction[] = [];
	for (const raw of rawActions) {
		if (!raw || typeof raw.type !== "string" || typeof raw.itemId !== "string") continue;
		const type = raw.type.trim() as AgentAction["type"];
		if (!VALID_ACTION_TYPES.has(type)) continue;

		const hit = findCatalogHit(raw.itemId, catalogMap);
		if (!hit || !hit.available) continue;

		const quantity = Math.max(1, Math.min(10, Math.round(Number(raw.quantity) || 1)));
		const isShoe = hit.kind === "shoe";
		const sizeRaw = cleanStr(raw.size, 20);
		const size = isShoe
			? sizeRaw || "US 10"
			: (sizeRaw || hit.size || "L").toUpperCase();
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
			type,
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

function getLocalFallbackResponse(
	message: string,
	catalogMap: Map<string, CatalogSnapshotItem>,
): {
	reply: string;
	expression: MascotExpression;
	recommendations: CatalogSnapshotItem[];
	quickReplies: string[];
	agentActions: AgentAction[];
} {
	const lower = message.toLowerCase();
	const items = Array.from(catalogMap.values());
	const inStockItems = items.filter((i) => i.available);
	const customizableJerseys = inStockItems.filter((i) => i.kind === "piece" && i.customizable);

	let reply =
		"I'm Vix at Victory Sports Hub UG! We have premium match jerseys, boots, and in-house custom printing at Arua Park Plaza Shop A2-144, Kampala. How can I help you gear up today?";
	let expression: MascotExpression = "happy";
	const recommendations: CatalogSnapshotItem[] = [];
	const quickReplies: string[] = [];
	const agentActions: AgentAction[] = [];

	// 1. Conversational Jersey Customization Flow
	const isCustomizing =
		lower.includes("custom") ||
		lower.includes("print") ||
		lower.includes("shirt") ||
		lower.includes("jersey") ||
		lower.includes("ronaldo") ||
		lower.includes("name") ||
		lower.includes("number");

	if (isCustomizing) {
		const matchedJersey =
			customizableJerseys.find(
				(j) =>
					(lower.includes("portugal") || lower.includes("ronaldo")) &&
					(j.slug.includes("portugal") || j.slug.includes("racing-stripe")),
			) ||
			customizableJerseys.find((j) => lower.includes("crimson") && j.slug.includes("crimson")) ||
			customizableJerseys.find((j) => lower.includes("emerald") && j.slug.includes("emerald")) ||
			(lower.includes("this") || lower.includes("my shirt") ? customizableJerseys[0] : undefined);

		// If specific jersey matched or details provided:
		if (matchedJersey) {
			const hasNameNum = /\b\d{1,2}\b/.test(lower) || lower.includes("ronaldo") || lower.includes("name");
			const hasSize = /\b(s|m|l|xl|xxl)\b/i.test(lower);
			const isLongSleeve = lower.includes("long sleeve") || lower.includes("long");

			const pName = lower.includes("ronaldo") ? "RONALDO" : "VICTORY";
			const pNum = (lower.match(/\b\d{1,2}\b/) || ["7"])[0]!;
			const sz = (lower.match(/\b(xxl|xl|s|m|l)\b/i) || ["L"])[0]!.toUpperCase();

			if (hasNameNum && hasSize) {
				// Full specs given -> Automatically add to bag!
				agentActions.push({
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
				});
				reply = `🎉 All done! I've customized your ${matchedJersey.title} with ${pName} #${pNum}, Size ${sz} (${isLongSleeve ? "Long Sleeve" : "Short Sleeve"}), and put your kit directly into your shopping bag!`;
				expression = "excited";
				quickReplies.push("View Bag", "Order Now →", "Customize Another Kit");
			} else if (hasNameNum) {
				// Needs size & sleeve:
				reply = `Great choice: ${matchedJersey.title} with ${pName} #${pNum}! What size (S, M, L, XL, XXL) and sleeve style (Short or Long Sleeve +15k) would you like?`;
				expression = "thinking";
				quickReplies.push("Size L · Short Sleeve", "Size XL · Short Sleeve", "Size L · Long Sleeve (+15k UGX)", "Size M · Short Sleeve");
			} else {
				// Needs name & number:
				reply = `Selected the ${matchedJersey.title}! What Name and Number should we print on the back? (e.g. RONALDO #7 or your own name)`;
				expression = "curious";
				quickReplies.push("RONALDO #7", "VICTORY #10", "KAKOOZA #9", "No Name / Clean");
			}
			return { reply, expression, recommendations, quickReplies, agentActions };
		} else if (lower.includes("customize") || lower.includes("print") || lower.includes("shirt")) {
			// Step 1: Prompt which jersey to customize:
			reply = "Awesome! Let's build your custom kit. Which jersey would you like to customize today?";
			expression = "curious";
			quickReplies.push("🇵🇹 Portugal Ronaldo Edition", "🔴 Crimson Classic", "🟢 Emerald & Gold");
			return { reply, expression, recommendations, quickReplies, agentActions };
		}
	}

	// 2. Footwear / Boots Query
	if (lower.includes("boot") || lower.includes("shoe") || lower.includes("turf") || lower.includes("cleat")) {
		const shoe = inStockItems.find((i) => i.kind === "shoe") || inStockItems[0];
		if (shoe) {
			recommendations.push(shoe);
			reply = `We've got elite footwear like the ${shoe.title} for UGX ${shoe.priceUgx.toLocaleString("en-US")} in US sizes 6 to 13. Would you like me to book a pair for your bag?`;
			expression = "excited";
			quickReplies.push("Add US 10 to Bag", "Add US 9 to Bag", "View Colors");
		}
		return { reply, expression, recommendations, quickReplies, agentActions };
	}

	// 3. Direct Order / Buy Query
	if (lower.includes("order") || lower.includes("buy") || lower.includes("checkout")) {
		const item = inStockItems[0];
		if (item) {
			reply = `Ready to secure your gear! I've prepared the ${item.title} (UGX ${item.priceUgx.toLocaleString("en-US")}) for instant order checkout.`;
			expression = "excited";
			agentActions.push({
				type: "order_now",
				itemId: item.id,
				slug: item.slug,
				title: item.title,
				kind: item.kind,
				image: item.image,
				unitPriceUgx: item.priceUgx,
				quantity: 1,
				size: item.size || "L",
			});
			quickReplies.push("Proceed to Checkout →", "Add Another Item");
		}
		return { reply, expression, recommendations, quickReplies, agentActions };
	}

	// 4. Store Info (Address, Hours, WhatsApp, Delivery) - STRICT ZERO RECOMMENDATIONS
	if (
		lower.includes("location") ||
		lower.includes("hour") ||
		lower.includes("address") ||
		lower.includes("shop") ||
		lower.includes("where") ||
		lower.includes("contact") ||
		lower.includes("phone") ||
		lower.includes("whatsapp") ||
		lower.includes("delivery")
	) {
		reply =
			"We're located at Arua Park Plaza, Ben Kiwanuka Street, Shop A2-144, Kampala. Open Monday to Saturday from 8 am to 8 pm. We offer free store pickup and same-day Kampala rider delivery!";
		expression = "talking";
		quickReplies.push("✦ Customize Kit", "✦ Order Turf Boots", "✦ Browse Jerseys");
		return { reply, expression, recommendations: [], quickReplies, agentActions: [] };
	}

	// 5. Explicit Recommendation / Browsing Request
	if (
		lower.includes("recommend") ||
		lower.includes("suggest") ||
		lower.includes("what do you have") ||
		lower.includes("browse") ||
		lower.includes("show me") ||
		lower.includes("collection")
	) {
		reply =
			"Here are our most popular match pieces in stock today! You can tap any card to book or customize it:";
		expression = "excited";
		recommendations.push(...inStockItems.slice(0, 2));
		quickReplies.push("✦ Customize Kit", "✦ Order Turf Boots");
		return { reply, expression, recommendations, quickReplies, agentActions };
	}

	// 6. General Greeting or Friendly Chat - STRICT ZERO RECOMMENDATIONS
	reply =
		"Hello! I'm Vix at Victory Sports Hub UG. You can tell me to customize any jersey (with your name & number), order turf boots, or get store hours.";
	expression = "happy";
	quickReplies.push("✦ Customize Kit", "✦ Order Turf Boots", "✦ Store Hours & Info");

	return { reply, expression, recommendations: [], quickReplies, agentActions: [] };
}

export const Route = createFileRoute("/api/assistant")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
				const apiKey = (process.env.GEMINI_API_KEY || metaEnv?.GEMINI_API_KEY || "").trim();

				let body: AssistantRequest;
				try {
					body = (await request.json()) as AssistantRequest;
				} catch {
					return jsonResponse({ error: "Invalid request payload." }, 400);
				}

				const message = typeof body.message === "string" ? body.message.trim().slice(0, 800) : "";
				if (!message) {
					return jsonResponse({ error: "Please enter a message for Vix." }, 400);
				}

				const catalogMap = buildCatalogMap(body.catalogSnapshot);

				if (!apiKey) {
					const fallback = getLocalFallbackResponse(message, catalogMap);
					return jsonResponse(fallback);
				}

				const catalogLines = Array.from(catalogMap.values())
					.map(
						(item) =>
							`- id="${item.id}" | ${item.title} | ${item.kind} | cat:${item.category} | UGX ${item.priceUgx.toLocaleString("en-US")} | size:${item.size} | ${item.available ? "IN_STOCK" : "SOLD_OUT"} | ${item.customizable ? "customizable" : "fixed"}${item.subtitle ? ` | ${item.subtitle}` : ""}`,
					)
					.join("\n");

				const historyLines = Array.isArray(body.history)
					? body.history
							.slice(-8)
							.map((h) => `${h.role === "assistant" ? "Vix" : "Customer"}: ${String(h.text || "").slice(0, 320)}`)
							.join("\n")
					: "";

				const systemInstruction = [
					`You are Vix, the smart interactive shopping & customization agent for ${VICTORY_PROFILE.businessName} in Kampala, Uganda.`,
					`Store details:`,
					`- Address: ${VICTORY_PROFILE.address}`,
					`- Hours: ${VICTORY_PROFILE.hours}`,
					`- Phone & WhatsApp: ${VICTORY_PROFILE.phone} (${VICTORY_PROFILE.whatsappDisplay})`,
					`- Jersey Customization Add-ons: Back Name & Number (included), Size (S/M/L/XL/XXL), Short Sleeve (included) or Long Sleeve (+UGX 15,000), Sleeve Patch e.g. UEFA Champions League / Premier League Lion (+UGX 15,000), Front Crest, Sponsor text/logo.`,
					`- Footwear: Available in US 6 to US 13 with colorways (e.g. Signature Cobalt, Pitch Crimson, Emerald Flash, Stealth Black).`,
					`- Delivery & Pickup: Same-day Kampala rider delivery (GPS pin at checkout) or free pickup at Arua Park Plaza Shop A2-144. Promo WELCOME10 saves 10%.`,
					``,
					`Live Store Catalog (ONLY reference exact "id" values below):`,
					catalogLines,
					``,
					`Agent Capabilities & Strict Behavioral Rules:`,
					`- CRITICAL RECOMMENDATION DISCIPLINE: DO NOT recommend items on every turn. Only provide recommendedIds (1 to 3 items) when the customer EXPLICITLY asks for recommendations, suggestions, or asks to browse products. For general queries (store hours, address, phone/WhatsApp, greetings, delivery, questions about how customization works, or active conversational customization steps), ALWAYS return an empty array: "recommendedIds": []. Never recommend items for the sake of recommending.`,
					`- CONVERSATIONAL CUSTOMIZATION: When the customer asks to customize a shirt:`,
					`  1. If they haven't picked a specific shirt yet, ask which jersey they would like to customize and provide quickReplies: ["Portugal 2004 Ronaldo Edition", "Crimson Classic Match Jersey", "Emerald & Gold Match Jersey"]. DO NOT attach recommendedIds.`,
					`  2. If they have chosen a shirt but haven't specified the name & number, ask for the back name and number with quickReplies: ["RONALDO #7", "VICTORY #10", "Custom Name"].`,
					`  3. If name & number are given, ask for size (S/M/L/XL/XXL) and sleeve length (Short Sleeve or Long Sleeve +15,000 UGX) with quickReplies: ["Size L · Short Sleeve", "Size XL · Short Sleeve", "Size L · Long Sleeve (+15k UGX)"].`,
					`  4. Once they provide or confirm these details, execute an agentAction with type="add_to_bag" containing all the custom specs, confirm that their custom kit is configured and added directly to their bag, and set quickReplies: ["View Bag", "Customize Another Kit"].`,
					`- When the user asks you to order or add a specific shoe or apparel item (e.g. "order US 10 turf boots"), emit an agentAction with type="order_now" or "add_to_bag" using an IN_STOCK itemId.`,
					`- Keep replies concise, energetic, accurate with UGX figures, and 2-4 sentences max.`,
					`- Respond ONLY in JSON matching the requested schema.`,
				].join("\n");

				const userInput = [
					body.pathname ? `[Page: ${body.pathname}, Bag count: ${Number(body.cartCount) || 0}]` : "",
					historyLines ? `Recent conversation:\n${historyLines}` : "",
					`Customer: ${message}`,
				]
					.filter(Boolean)
					.join("\n\n");

				try {
					const ai = new GoogleGenAI({
						apiKey,
						httpOptions: { headers: { "User-Agent": "aistudio-build" } },
					});
					const interaction = await ai.interactions.create({
						model: "gemini-helium",
						input: userInput,
						system_instruction: systemInstruction,
						store: false,
						generation_config: {
							thinking_level: "low",
						},
						response_format: {
							type: "text",
							mime_type: "application/json",
							schema: {
								type: "object",
								properties: {
									reply: {
										type: "string",
										description: "Concise 2-4 sentence reply answering or confirming the customization/order.",
									},
									expression: {
										type: "string",
										description: "One of: idle, curious, thinking, talking, happy, excited.",
									},
									recommendedIds: {
										type: "array",
										items: { type: "string" },
										description: "Up to 3 exact product ids ONLY when explicitly requested. Empty array otherwise.",
									},
									quickReplies: {
										type: "array",
										items: { type: "string" },
										description: "Up to 4 quick action chip suggestions the shopper can tap to answer or proceed.",
									},
									agentActions: {
										type: "array",
										description: "Executable kit customization, bag add, or checkout order actions requested by the shopper.",
										items: {
											type: "object",
											properties: {
												type: {
													type: "string",
													description: "One of: customize_jersey, add_to_bag, order_now.",
												},
												itemId: {
													type: "string",
													description: "Exact IN_STOCK item id from the catalog list.",
												},
												quantity: {
													type: "integer",
													description: "Order quantity, default 1.",
												},
												size: {
													type: "string",
													description: "Size e.g. S, M, L, XL, XXL or US 10.",
												},
												shoeColorway: {
													type: "string",
													description: "Colorway label if item is footwear.",
												},
												playerName: {
													type: "string",
													description: "Back print name if customizing a jersey.",
												},
												playerNumber: {
													type: "string",
													description: "Back print number if customizing a jersey.",
												},
												sleeveStyle: {
													type: "string",
													description: "Short Sleeve or Long Sleeve.",
												},
												patchLabel: {
													type: "string",
													description: "Competition sleeve patch name or empty.",
												},
												crestStyle: {
													type: "string",
													description: "Front badge/crest option.",
												},
												sponsorText: {
													type: "string",
													description: "Front chest sponsor text.",
												},
											},
											required: ["type", "itemId"],
										},
									},
								},
								required: ["reply", "expression", "recommendedIds", "quickReplies", "agentActions"],
							},
						},
					});

					const rawText = extractTextFromInteraction(interaction);
					const parsed = parseAssistantJson(rawText);

					if (!parsed) {
						if (rawText) {
							return jsonResponse({
								reply: rawText,
								expression: "talking" as MascotExpression,
								recommendations: [],
								quickReplies: [],
								agentActions: [],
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
						const hit = findCatalogHit(recId, catalogMap);
						if (hit && !seen.has(hit.id)) {
							seen.add(hit.id);
							recommendations.push(hit);
						}
						if (recommendations.length >= 3) break;
					}

					const agentActions = resolveAgentActions(parsed.rawActions, catalogMap);

					return jsonResponse({
						reply: parsed.reply,
						expression: agentActions.length > 0 ? ("excited" as MascotExpression) : parsed.expression,
						recommendations,
						quickReplies: parsed.quickReplies || [],
						agentActions,
					});
				} catch (err) {
					console.warn("Gemini API call failed, falling back to local heuristic response:", err);
					const fallback = getLocalFallbackResponse(message, catalogMap);
					return jsonResponse(fallback);
				}
			},
		},
	},
});
