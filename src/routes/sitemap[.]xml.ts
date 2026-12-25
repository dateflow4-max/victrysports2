import { createFileRoute } from "@tanstack/react-router";
import { buildSitemapXml } from "../lib/seo-feed.server";

export const Route = createFileRoute("/sitemap.xml")({
	server: {
		handlers: {
			GET: async () => {
				const body = await buildSitemapXml();
				return new Response(body, {
					status: 200,
					headers: {
						"Content-Type": "application/xml; charset=utf-8",
						"Cache-Control": "public, max-age=120, s-maxage=300, stale-while-revalidate=600",
					},
				});
			},
		},
	},
});
