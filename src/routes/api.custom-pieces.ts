import { createFileRoute } from "@tanstack/react-router";
import type { CustomPieceInput, PieceOverride } from "../shop/dev-catalog";

type GlobalWithPieces = typeof globalThis & {
	__victoryCustomPieces?: CustomPieceInput[];
	__victoryPieceOverrides?: Record<string, PieceOverride>;
};

function store(): CustomPieceInput[] {
	const g = globalThis as GlobalWithPieces;
	if (!Array.isArray(g.__victoryCustomPieces)) {
		g.__victoryCustomPieces = [];
	}
	return g.__victoryCustomPieces;
}

function overrideStore(): Record<string, PieceOverride> {
	const g = globalThis as GlobalWithPieces;
	if (!g.__victoryPieceOverrides) {
		g.__victoryPieceOverrides = {};
	}
	return g.__victoryPieceOverrides;
}

function jsonResponse(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store",
		},
	});
}

export const Route = createFileRoute("/api/custom-pieces")({
	server: {
		handlers: {
			GET: async () => {
				return jsonResponse({ pieces: store(), overrides: overrideStore() });
			},
			POST: async ({ request }) => {
				try {
					const body = (await request.json()) as {
						action?: "upsert" | "override" | "delete";
						piece?: CustomPieceInput;
						slug?: string;
						patch?: PieceOverride;
					};
					if (body?.action === "override" && typeof body.slug === "string" && body.patch) {
						const map = overrideStore();
						map[body.slug] = { ...map[body.slug], ...body.patch };
						return jsonResponse({ ok: true, slug: body.slug, override: map[body.slug] });
					}
					if (body?.action === "delete" && typeof body.slug === "string") {
						const g = globalThis as GlobalWithPieces;
						g.__victoryCustomPieces = store().filter((entry) => entry.slug !== body.slug);
						return jsonResponse({ ok: true, deleted: body.slug });
					}
					const piece = body?.piece;
					if (!piece || typeof piece.slug !== "string" || typeof piece.title !== "string") {
						return jsonResponse({ error: "Invalid piece payload" }, 400);
					}
					const list = store();
					const idx = list.findIndex((entry) => entry.slug === piece.slug);
					if (idx >= 0) list[idx] = piece;
					else list.unshift(piece);
					return jsonResponse({ ok: true, piece }, 201);
				} catch {
					return jsonResponse({ error: "Invalid JSON" }, 400);
				}
			},
		},
	},
});
