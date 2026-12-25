import { Link, useRouter } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";
import { storeSendsOrders } from "../order-sender";
import {
	SIGN_IN_TEXT,
	type SignInError,
	signInCallback,
	signInHref,
	signInSettingsFix,
} from "./shared";
import { ADMIN_STYLES } from "./styles";
import { STORE_CONFIG } from "../../custom/store.config";

// The owner hub's frame: title, the hub's pages, who is signed in, and a note
// while the pages are shown as a dev preview rather than to a signed-in owner.

// shop: the CJ pages only once the owner's agent turns the CJ option on.
const PAGES = [
	{ to: "/admin", label: "Hub" },
	...(STORE_CONFIG.cjOption
		? ([
				{ to: "/admin/connect", label: "Connect CJ" },
				{ to: "/admin/import", label: "Import from CJ" },
			] as const)
		: []),
] as const;

export function AdminPage(props: { children: ReactNode }) {
	return (
		<div className="ad">
			<style>{ADMIN_STYLES}</style>
			<div className="ad-wrap">{props.children}</div>
		</div>
	);
}

function SignOut() {
	const [busy, setBusy] = useState(false);
	return (
		<button
			type="button"
			className="ad-link-button"
			disabled={busy}
			onClick={async () => {
				setBusy(true);
				try {
					if (typeof window !== "undefined") {
						window.localStorage.removeItem("victory_admin_passcode");
					}
					await postAdmin("/api/auth/logout", {});
				} finally {
					window.location.assign("/admin");
				}
			}}
		>
			{busy ? "Locking..." : "Lock / Sign out"}
		</button>
	);
}

export function AdminFrame(props: {
	preview: boolean;
	name: string | null;
	children: ReactNode;
}) {
	return (
		<AdminPage>
			<header className="ad-top">
				<div className="ad-row ad-between" style={{ width: "100%" }}>
					<div className="ad-row" style={{ gap: 10 }}>
						<h1>Victory Sports Admin</h1>
						<span className="ad-badge" data-tone="good">Supabase Live</span>
					</div>
					<a href="/" className="ad-button ad-button-sm" data-kind="quiet">
						← View Storefront
					</a>
				</div>
				{PAGES.length > 1 ? (
					<nav aria-label="Admin">
						<ul className="ad-nav">
							{PAGES.map((page) => (
								<li key={page.to}>
									<Link
										to={page.to}
										activeOptions={{ exact: true }}
										activeProps={{ "aria-current": "page" }}
									>
										{page.label}
									</Link>
								</li>
							))}
						</ul>
					</nav>
				) : null}
			</header>
			{props.preview ? (
				<p className="ad-who">
					<span>Store Admin Panel · Live Database Connected</span>
					<SignOut />
				</p>
			) : (
				<p className="ad-who">
					<span>Signed in{props.name ? ` as ${props.name}` : " as Store Admin"}</span>
					<SignOut />
				</p>
			)}
			{props.children}
		</AdminPage>
	);
}

export function SignInCard(props: { returnTo: string; error: SignInError | null }) {
	// The callback address on this site, for the fix in Whop's settings.
	const [origin, setOrigin] = useState<string | null>(null);
	useEffect(() => setOrigin(window.location.origin), []);
	const settings = props.error === "sign_in_settings";
	// Another address than the store's whop.site one: its callback to add.
	const elsewhere = props.error === "setup";
	return (
		<AdminPage>
			<section className="ad-card">
				<h2>Store owner sign-in</h2>
				<p>Sign in with your store owner account.</p>
				<a className="ad-button" href={signInHref(props.returnTo)}>
					Sign in as Owner
				</a>
				{props.error ? (
					<p className="ad-status" role="alert" data-tone="bad">
						{SIGN_IN_TEXT[props.error]}
					</p>
				) : null}
				{settings || elsewhere ? (
					<p className="ad-hint" style={{ marginTop: 8 }}>
						{origin
							? settings
								? `${signInSettingsFix(signInCallback(origin))} `
								: `This address's callback: ${signInCallback(origin)} `
							: null}
						<a href={signInHref(props.returnTo, true)}>Try anyway</a>
					</p>
				) : null}
			</section>
		</AdminPage>
	);
}

/**
 * A Whop account that doesn't own the store, signed in (or just turned away
 * by the sign-in): it says so, shows nothing of the store, and offers to
 * sign out and sign in with another account. Whop signs in with the account
 * open on whop.com, so that one has to change there first.
 */
export function NotOwnerCard(props: { returnTo: string }) {
	const [busy, setBusy] = useState(false);
	return (
		<AdminPage>
			<section className="ad-card">
				<h2>Not the store owner's account</h2>
				<p>{SIGN_IN_TEXT.not_owner}</p>
				<button
					type="button"
					className="ad-button"
					disabled={busy}
					onClick={async () => {
						setBusy(true);
						try {
							await postAdmin("/api/auth/logout", {});
						} finally {
							window.location.assign(props.returnTo);
						}
					}}
				>
					{busy ? "Signing out..." : "Sign out and try another account"}
				</button>
				<p className="ad-hint" style={{ marginTop: 8 }}>
					Switch to the store owner account, then sign in here again.
				</p>
				<p className="ad-hint">
					<a href="/">Back to the store</a>
				</p>
			</section>
		</AdminPage>
	);
}

export function GateUnavailableCard() {
	const router = useRouter();
	return (
		<AdminPage>
			<section className="ad-card">
				<h2>Couldn't check your sign-in</h2>
				<p>Authentication didn't answer just now. Your sign-in is kept; try again in a minute.</p>
				<button
					type="button"
					className="ad-button"
					onClick={() => void router.invalidate()}
				>
					Try again
				</button>
			</section>
		</AdminPage>
	);
}

/** POSTs JSON to one of the store's own routes, from this page. */
export async function postAdmin(
	path: string,
	body: unknown,
): Promise<{ status: number; body: unknown }> {
	const response = await fetch(path, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
		credentials: "same-origin",
		cache: "no-store",
	});
	let parsed: unknown = null;
	try {
		parsed = await response.json();
	} catch {
		parsed = null;
	}
	return { status: response.status, body: parsed };
}

/** What a hub action's answer means for the owner. */
export function adminAnswer(status: number): { tone: "good" | "bad"; text: string } {
	if (status >= 200 && status < 300) return { tone: "good", text: "Done." };
	if (status === 404) {
		return { tone: "bad", text: "Sign in as the store's owner first." };
	}
	if (status === 403) {
		return { tone: "bad", text: "Open this page from the store's own address and try again." };
	}
	if (status === 503) {
		return { tone: "bad", text: "Service couldn't be reached to check your sign-in. Try again in a minute." };
	}
	if (status === 409) {
		return {
			tone: "bad",
			text: storeSendsOrders()
				? "The store leaves this order alone: it was paid before the switch. See Needs attention."
				: "The store leaves this order alone: external fulfillment handles this order. See Needs attention.",
		};
	}
	if (status === 501) {
		return { tone: "bad", text: "This step isn't built yet." };
	}
	return { tone: "bad", text: "That didn't work. Try again in a minute." };
}
