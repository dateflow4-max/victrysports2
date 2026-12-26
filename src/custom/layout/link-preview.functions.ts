import { createServerFn } from "@tanstack/react-start";
import { getRequest, getRequestHeader } from "../../lib/request.server";
import { DEFAULT_SITE_URL, resolveOrigin } from "../link-preview";

// The public HTTPS origin the store is served at, used for canonical URLs and
// OpenGraph link previews (WhatsApp, iMessage, Facebook, X) even behind proxies.
export const loadOrigin = createServerFn({ method: "GET" }).handler(async (): Promise<string> => {
	const configured = process.env.SITE_URL?.trim();
	try {
		const req = getRequest();
		const fwdHost = (getRequestHeader("x-forwarded-host") || getRequestHeader("host") || "").trim();
		const fwdProto = (getRequestHeader("x-forwarded-proto") || "https").split(",")[0]?.trim() || "https";
		if (fwdHost && !/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(fwdHost)) {
			return resolveOrigin(`${fwdProto}://${fwdHost}`);
		}
		const reqOrigin = new URL(req.url).origin;
		const resolved = resolveOrigin(reqOrigin);
		if (resolved !== DEFAULT_SITE_URL) return resolved;
	} catch {
		// Fall back to SITE_URL or DEFAULT_SITE_URL outside request contexts
	}
	return resolveOrigin(configured || DEFAULT_SITE_URL);
});
