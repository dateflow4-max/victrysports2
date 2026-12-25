import { createFileRoute } from "@tanstack/react-router";
import { buildProductsSchemaJson } from "../lib/seo-feed.server";

export const Route = createFileRoute("/products-schema.json")({
	server: {
		handlers: {
			GET: async () => {
				const data = await buildProductsSchemaJson();
				return new Response(JSON.stringify(data, null, 2), {
					status: 200,
					headers: {
						"Content-Type": "application/ld+json; charset=utf-8",
						"Cache-Control": "public, max-age=120, s-maxage=300, stale-while-revalidate=600",
					},
				});
			},
		},
	},
});
