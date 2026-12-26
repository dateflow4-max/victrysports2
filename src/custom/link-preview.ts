// The link preview shown when sharing store links on WhatsApp, iMessage,
// Slack, X, and Facebook (src/routes/__root.tsx and route heads).

export const DEFAULT_SITE_URL = "https://victorysportshub.store";

export const LINK_PREVIEW = {
	siteName: "Victory Sports Hub UG",
	title: "Victory Sports Hub UG – Jerseys, Boots & Team Kits",
	image: "/brand/og.jpg?v=3",
	imageAlt:
		"Victory Sports Hub UG — Authentic football jerseys, custom team kits, boots and match gear in Kampala",
	description:
		"Shop authentic football jerseys, boots, custom name & number printing, and team kits in Kampala. Fast Uganda delivery via MTN MoMo, Airtel & card.",
};

export function resolveOrigin(raw?: string | null): string {
	const candidate = (raw ?? "").trim().replace(/\/+$/, "");
	if (!candidate) return DEFAULT_SITE_URL;
	const normalized = candidate.startsWith("http://")
		? `https://${candidate.slice("http://".length)}`
		: candidate.startsWith("https://")
			? candidate
			: `https://${candidate}`;
	try {
		const parsed = new URL(normalized);
		const host = parsed.hostname.toLowerCase();
		if (
			host === "localhost" ||
			host === "127.0.0.1" ||
			host === "0.0.0.0" ||
			host.endsWith(".netlify.app") ||
			host.endsWith(".netlify.live") ||
			host === "www.victorysportshub.store" ||
			host === "victorysportshub.store"
		) {
			return DEFAULT_SITE_URL;
		}
		return `${parsed.protocol}//${parsed.host}`;
	} catch {
		return DEFAULT_SITE_URL;
	}
}

export function absoluteUrl(pathOrUrl: string | null | undefined, origin?: string | null): string {
	const base = resolveOrigin(origin);
	const raw = (pathOrUrl ?? "").trim();
	if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) {
		return `${base}${LINK_PREVIEW.image}`;
	}
	if (raw.startsWith("https://")) return raw;
	if (raw.startsWith("http://")) return `https://${raw.slice("http://".length)}`;
	if (raw.startsWith("/")) return `${base}${raw}`;
	return `${base}/${raw}`;
}
