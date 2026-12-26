import { GoogleGenAI } from "@google/genai";

export type AiTextRequest = {
	systemInstruction: string;
	prompt: string;
	image?: {
		mimeType: string;
		base64Data: string;
	} | null;
	jsonSchema?: Record<string, unknown>;
	thinkingLevel?: "minimal" | "low" | "medium";
};

export type AiTextResult = {
	text: string;
	provider: "gemini" | "openrouter";
};

function readServerEnv(name: string): string {
	const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
	return (process.env[name] || metaEnv?.[name] || "").trim();
}

export function extractTextFromInteraction(interaction: unknown): string {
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

function isBlockedPrivateHost(hostname: string): boolean {
	const h = hostname.trim().toLowerCase();
	if (!h || h === "localhost" || h === "::1" || h.endsWith(".local")) return true;
	if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
		return true;
	}
	const match172 = h.match(/^172\.(\d+)\./);
	if (match172) {
		const second = Number(match172[1]);
		if (second >= 16 && second <= 31) return true;
	}
	return false;
}

export async function parseImageToInlinePart(
	imageInput: string | undefined,
): Promise<{ mimeType: string; base64Data: string } | null> {
	if (!imageInput || typeof imageInput !== "string") return null;
	const trimmed = imageInput.trim();
	if (!trimmed) return null;

	// Inline data URL from browser upload
	const dataMatch = trimmed.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
	if (dataMatch) {
		const rawMime = dataMatch[1]!.toLowerCase();
		const mimeType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
		const base64Data = dataMatch[2]!;
		// Guard against oversized payloads (> 6 MB base64)
		if (base64Data.length > 8_000_000) return null;
		return { mimeType, base64Data };
	}

	// Safe remote HTTPS image URL (SSRF-guarded)
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== "https:" || isBlockedPrivateHost(parsed.hostname)) return null;
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 5000);
		try {
			const res = await fetch(parsed.toString(), { signal: controller.signal });
			if (!res.ok) return null;
			const contentType = (res.headers.get("content-type") || "").split(";")[0]?.trim().toLowerCase() || "";
			if (!contentType.startsWith("image/")) return null;
			const buf = await res.arrayBuffer();
			if (buf.byteLength === 0 || buf.byteLength > 4_500_000) return null;
			return {
				mimeType: contentType === "image/jpg" ? "image/jpeg" : contentType,
				base64Data: Buffer.from(buf).toString("base64"),
			};
		} finally {
			clearTimeout(timeout);
		}
	} catch {
		return null;
	}
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		return await Promise.race([
			promise,
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
			}),
		]);
	} finally {
		if (timer) clearTimeout(timer);
	}
}

async function callGemini(req: AiTextRequest, apiKey: string): Promise<string> {
	const ai = new GoogleGenAI({
		apiKey,
		httpOptions: { headers: { "User-Agent": "aistudio-build" } },
	});

	const input = req.image
		? [
				{
					type: "image" as const,
					mime_type: req.image.mimeType,
					data: req.image.base64Data,
				},
				{
					type: "text" as const,
					text: req.prompt,
				},
			]
		: req.prompt;

	const interaction = await withTimeout(
		ai.interactions.create({
			model: "gemini-helium",
			input,
			system_instruction: req.systemInstruction,
			store: false,
			generation_config: {
				thinking_level: req.thinkingLevel ?? "minimal",
			},
			...(req.jsonSchema
				? {
						response_format: {
							type: "text" as const,
							mime_type: "application/json" as const,
							schema: req.jsonSchema,
						},
					}
				: {}),
		}),
		5800,
		"Gemini",
	);

	const text = extractTextFromInteraction(interaction);
	if (!text) {
		throw new Error("Gemini returned an empty response.");
	}
	return text;
}

const DEFAULT_FREE_OPENROUTER_MODEL = "openrouter/free";

function pickFreeOpenRouterModel(): string {
	const configured = readServerEnv("OPENROUTER_MODEL");
	if (configured && (configured === "openrouter/free" || configured.endsWith(":free"))) {
		return configured;
	}
	if (configured) {
		console.warn(
			`[ai-server] Ignoring non-free OPENROUTER_MODEL="${configured}". Falling back to "${DEFAULT_FREE_OPENROUTER_MODEL}".`,
		);
	}
	return DEFAULT_FREE_OPENROUTER_MODEL;
}

async function callOpenRouter(req: AiTextRequest, apiKey: string): Promise<string> {
	const model = pickFreeOpenRouterModel();
	const siteUrl = readServerEnv("SITE_URL") || "https://victorysportshub.store";

	const userContent = req.image
		? [
				{ type: "text", text: req.prompt },
				{
					type: "image_url",
					image_url: {
						url: `data:${req.image.mimeType};base64,${req.image.base64Data}`,
					},
				},
			]
		: req.prompt;

	const sendRequest = async (withJsonFormat: boolean) => {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 4500);
		try {
			return await fetch("https://openrouter.ai/api/v1/chat/completions", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${apiKey}`,
					"Content-Type": "application/json",
					"HTTP-Referer": siteUrl,
					"X-Title": "Victory Sports Hub UG",
				},
				signal: controller.signal,
				body: JSON.stringify({
					model,
					messages: [
						{ role: "system", content: req.systemInstruction },
						{ role: "user", content: userContent },
					],
					...(withJsonFormat && req.jsonSchema ? { response_format: { type: "json_object" } } : {}),
				}),
			});
		} finally {
			clearTimeout(timer);
		}
	};

	let response = await sendRequest(Boolean(req.jsonSchema));
	// Some free OpenRouter models reject strict json_object formatting with HTTP 400; retry cleanly without it.
	if (!response.ok && response.status === 400 && req.jsonSchema) {
		response = await sendRequest(false);
	}

	if (!response.ok) {
		const errBody = await response.text().catch(() => "");
		throw new Error(`OpenRouter HTTP ${response.status}: ${errBody.slice(0, 200)}`);
	}

	const data = (await response.json()) as {
		choices?: Array<{
			message?: { content?: string | Array<{ type?: string; text?: string }> };
		}>;
	};
	const content = data.choices?.[0]?.message?.content;
	if (typeof content === "string" && content.trim()) {
		return content.trim();
	}
	if (Array.isArray(content)) {
		const joined = content
			.filter((part) => part?.type === "text" && typeof part.text === "string")
			.map((part) => part.text ?? "")
			.join("")
			.trim();
		if (joined) return joined;
	}
	throw new Error("OpenRouter returned an empty response.");
}

export async function generateAiWithFallback(req: AiTextRequest): Promise<AiTextResult | null> {
	const geminiKey = readServerEnv("GEMINI_API_KEY");
	const openRouterKey = readServerEnv("OPENROUTER_API_KEY");

	if (geminiKey) {
		try {
			const text = await callGemini(req, geminiKey);
			return { text, provider: "gemini" };
		} catch (err) {
			console.warn("[ai-server] Gemini failed, checking OpenRouter fallback:", err);
		}
	}

	if (openRouterKey) {
		try {
			const text = await callOpenRouter(req, openRouterKey);
			return { text, provider: "openrouter" };
		} catch (err) {
			console.warn("[ai-server] OpenRouter fallback failed:", err);
		}
	}

	return null;
}

export function hasAnyAiProvider(): boolean {
	return Boolean(readServerEnv("GEMINI_API_KEY") || readServerEnv("OPENROUTER_API_KEY"));
}
