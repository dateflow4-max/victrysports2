import { createFileRoute } from "@tanstack/react-router";
import { buildLlmsTxt } from "../lib/seo-feed.server";

export const Route = createFileRoute("/llms.txt")({
	server: {
		handlers: {
			GET: async () => {
				const body = await buildLlmsTxt();
				return new Response(body, {
					status: 200,
					headers: {
						"Content-Type": "text/plain; charset=utf-8",
						"Cache-Control": "public, max-age=120, s-maxage=300, stale-while-revalidate=600",
					},
				});
			},
		},
	},
});
