import { createFileRoute } from "@tanstack/react-router";
import {
	generateAiWithFallback,
	hasAnyAiProvider,
	parseImageToInlinePart,
} from "../lib/ai-server";

type SuggestRequest = {
	title?: string;
	category?: string;
	era?: string;
	size?: string;
	price?: number | string;
	description?: string;
	imageUrl?: string;
};

type SuggestResponse = {
	title: string;
	description: string;
	era: string;
	seoKeywords: string[];
	provider: "gemini" | "openrouter";
};

function jsonResponse(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store",
		},
	});
}

function parseSuggestionJson(raw: string): Omit<SuggestResponse, "provider"> | null {
	const candidates = [raw];
	const fenced = raw.match(/```json\s*([\s\S]*?)\s*```/i);
	if (fenced?.[1]) candidates.push(fenced[1]);
	const braced = raw.match(/(\{[\s\S]*\})/);
	if (braced?.[1]) candidates.push(braced[1]);

	for (const candidate of candidates) {
		try {
			const parsed = JSON.parse(candidate) as {
				title?: unknown;
				description?: unknown;
				era?: unknown;
				seoKeywords?: unknown;
			};
			if (typeof parsed.title === "string" && parsed.title.trim()) {
				return {
					title: parsed.title.trim().slice(0, 90),
					description:
						typeof parsed.description === "string" ? parsed.description.trim().slice(0, 420) : "",
					era: typeof parsed.era === "string" ? parsed.era.trim().slice(0, 40) : "Match Issue",
					seoKeywords: Array.isArray(parsed.seoKeywords)
						? parsed.seoKeywords
								.filter((k): k is string => typeof k === "string" && k.trim().length > 0)
								.slice(0, 6)
						: [],
				};
			}
		} catch {
			// continue
		}
	}
	return null;
}

export const Route = createFileRoute("/api/admin/suggest-product")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				let body: SuggestRequest;
				try {
					body = (await request.json()) as SuggestRequest;
				} catch {
					return jsonResponse({ error: "Invalid JSON payload." }, 400);
				}

				if (!hasAnyAiProvider()) {
					return jsonResponse(
						{ error: "Configure GEMINI_API_KEY or OPENROUTER_API_KEY in server secrets to use AI product naming." },
						503,
					);
				}

				const imagePart = await parseImageToInlinePart(body.imageUrl);
				const notes = [
					`Category: ${(body.category || "jersey").slice(0, 40)}`,
					body.title ? `Current draft title: ${body.title.slice(0, 100)}` : "",
					body.era ? `Current era/spec: ${body.era.slice(0, 40)}` : "",
					body.size ? `Size: ${body.size.slice(0, 20)}` : "",
					body.price ? `Price (UGX): ${String(body.price).slice(0, 20)}` : "",
					body.description ? `Owner notes: ${body.description.slice(0, 300)}` : "",
				]
					.filter(Boolean)
					.join("\n");

				const systemInstruction = [
					"You are a senior sports retail merchandiser and local SEO specialist for Victory Sports Hub UG (Shop A2-144, Arua Park Plaza, Ben Kiwanuka Street, Kampala, Uganda).",
					"Your job: analyze the product photo (if attached) and owner details to generate the BEST selling product title, a crisp honest 2-sentence buyer-facing description optimized for Kampala/Uganda shoppers AND Google/AI search engines (like ChatGPT, Grok, Perplexity), a concise Era/Spec label, and 4-6 search keywords.",
					"Rules:",
					"- Keep the title punchy, searchable, and specific (e.g. 'Portugal 2026 Home Match Jersey' or 'Crimson Striped Retro Football Shirt', 3 to 6 words).",
					"- Never invent fake claims, ratings, or guarantees.",
					"- Naturally mention material/fit/visual details you can actually see in the photo plus Kampala availability/custom printing only if it's apparel.",
					"- Respond ONLY with valid JSON matching the schema.",
				].join("\n");

				const prompt = imagePart
					? `Analyze this product image carefully and suggest the best product title, description, era/spec label, and SEO keywords.\n\n${notes}`
					: `Suggest the best product title, description, era/spec label, and SEO keywords based on these details.\n\n${notes}`;

				try {
					const aiResult = await generateAiWithFallback({
						systemInstruction,
						prompt,
						image: imagePart,
						thinkingLevel: "low",
						jsonSchema: {
							type: "object",
							properties: {
								title: {
									type: "string",
									description: "Punchy, searchable 3-6 word product title.",
								},
								description: {
									type: "string",
									description: "Honest 2-sentence product description written for shoppers and search engines.",
								},
								era: {
									type: "string",
									description: "Short era or spec label like Match Issue, Retro Pro, FIFA Spec, or Y2K.",
								},
								seoKeywords: {
									type: "array",
									items: { type: "string" },
									description: "4-6 relevant search terms (include Kampala / Uganda naturally on 1-2 terms).",
								},
							},
							required: ["title", "description", "era", "seoKeywords"],
						},
					});

					if (!aiResult) {
						return jsonResponse(
							{ error: "AI providers are temporarily unavailable. You can skip and enter your own title." },
							502,
						);
					}

					const parsed = parseSuggestionJson(aiResult.text);
					if (!parsed) {
						return jsonResponse(
							{ error: "Could not parse AI suggestion. You can skip and enter your own title." },
							502,
						);
					}

					return jsonResponse({ ...parsed, provider: aiResult.provider } satisfies SuggestResponse);
				} catch (err) {
					return jsonResponse(
						{ error: err instanceof Error ? err.message : "Failed to generate product suggestion." },
						502,
					);
				}
			},
		},
	},
});
