import { useRouter } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { storeStyles } from "../home/styles";
import type { PolicyPage, PolicySlug } from "../home/types";
import {
	POLICY_LINKS,
	storeName,
	storeText,
	supportEmail,
} from "../store";
import { STORE_CONFIG } from "../store.config";
import { VICTORY_PROFILE } from "../store-profile";
import { isStorePolicy, storePolicy } from "./policy-text";

const TITLES: Record<PolicySlug, string> = {
	"refund-policy": "Refund policy",
	"privacy-policy": "Privacy policy",
	"terms-of-service": "Terms of service",
	"shipping-policy": "Shipping policy",
	"contact-information": "Contact information",
};

export function policyTitle(slug: PolicySlug): string {
	return TITLES[slug];
}

export function StorePage(props: { children: ReactNode }) {
	return (
		<div className="sp">
			<style>{storeStyles(STORE_CONFIG.accentColor)}</style>
			<article className="sp-wrap sp-narrow sp-doc">{props.children}</article>
		</div>
	);
}

// "Email" and the support email as a link, or "Contact us" linking the
// contact page while none is set.
export function SupportLink() {
	const email = supportEmail();
	return email ? (
		<>
			Email <a href={`mailto:${email}`}>{email}</a>
		</>
	) : (
		<a href="/policies/contact-information">Contact us</a>
	);
}

function ContactDetails(props: { businessName: string | null }) {
	const email = supportEmail();
	const name = props.businessName ?? storeName("Victory Sports");
	return (
		<dl>
			<dt>Business</dt>
			<dd>{name}</dd>
			{VICTORY_PROFILE.address ? (
				<>
					<dt>Address</dt>
					<dd>{VICTORY_PROFILE.address}</dd>
				</>
			) : null}
			{VICTORY_PROFILE.hours ? (
				<>
					<dt>Hours</dt>
					<dd>{VICTORY_PROFILE.hours}</dd>
				</>
			) : null}
			{VICTORY_PROFILE.phone ? (
				<>
					<dt>Phone &amp; WhatsApp</dt>
					<dd>
						<a href={`tel:${VICTORY_PROFILE.phone}`}>{VICTORY_PROFILE.phone}</a>
						{" · "}
						<a
							href={`https://wa.me/${VICTORY_PROFILE.whatsappNumber}`}
							target="_blank"
							rel="noreferrer"
						>
							Chat on WhatsApp ({VICTORY_PROFILE.whatsappDisplay})
						</a>
					</dd>
				</>
			) : null}
			{VICTORY_PROFILE.mapsUrl ? (
				<>
					<dt>Location</dt>
					<dd>
						<a href={VICTORY_PROFILE.mapsUrl} target="_blank" rel="noreferrer">
							Open on Google Maps
						</a>
					</dd>
				</>
			) : null}
			{email ? (
				<>
					<dt>Email</dt>
					<dd>
						<a href={`mailto:${email}`}>{email}</a>
					</dd>
				</>
			) : null}
			<dt>Orders &amp; Delivery</dt>
			<dd>
				Complete your order via WhatsApp checkout with Store Pickup or GPS-pinned Local Delivery. To follow an order, use{" "}
				<a href="/track">Track your order</a>.
			</dd>
		</dl>
	);
}

// The store's own pages a policy's words name, as links.
const LINKED: [phrase: string, href: string][] = [
	["Track your order", "/track"],
	["Contact information page", "/policies/contact-information"],
	["shipping policy", "/policies/shipping-policy"],
	["refund policy", "/policies/refund-policy"],
];

function linkedText(text: string): ReactNode[] {
	const email = supportEmail();
	const phrases = [...LINKED, ...(email ? ([[email, `mailto:${email}`]] as [string, string][]) : [])];
	const parts: ReactNode[] = [];
	let rest = text;
	for (let guard = 0; rest && guard < 20; guard += 1) {
		const next = phrases
			.map(([phrase, href]) => ({ phrase, href, at: rest.indexOf(phrase) }))
			.filter((entry) => entry.at >= 0)
			.sort((a, b) => a.at - b.at)[0];
		if (!next) break;
		parts.push(rest.slice(0, next.at));
		parts.push(
			<a key={`${guard}-${next.href}`} href={next.href}>
				{next.phrase}
			</a>,
		);
		rest = rest.slice(next.at + next.phrase.length);
	}
	parts.push(rest);
	return parts;
}

// The store's own words for a policy the business hasn't published in
// Whop (policy-text.ts): the same text `bun run import` publishes as the
// business's document when it's missing.
function StorePolicyText(props: { page: PolicyPage }) {
	const { page } = props;
	if (!isStorePolicy(page.slug)) return null;
	const policy = storePolicy(page.slug, { businessName: page.businessName });
	return (
		<>
			{policy.sections.map((section, index) => (
				<section key={section.heading ?? index}>
					{section.heading ? <h2>{section.heading}</h2> : null}
					{section.paragraphs.map((paragraph) => (
						<p key={paragraph}>{linkedText(paragraph)}</p>
					))}
				</section>
			))}
		</>
	);
}

function PolicyBody(props: { page: PolicyPage }) {
	const { page } = props;
	const router = useRouter();
	const title = policyTitle(page.slug);
	if (page.slug === "contact-information") {
		return <ContactDetails businessName={page.businessName} />;
	}
	if (page.published) {
		const { url, filename, text } = page.published;
		const link = (
			<a href={url} target="_blank" rel="noopener noreferrer">
				{text ? "Download this policy" : `Open the ${title.toLowerCase()}`}
			</a>
		);
		return text ? (
			<>
				<div className="sp-doc-text">{text}</div>
				<p className="sp-note">{link}</p>
			</>
		) : (
			<p>
				{link}
				{filename ? <span className="sp-note"> ({filename})</span> : null}
			</p>
		);
	}
	if (page.unread) {
		return (
			<p role="alert" className="sp-alert">
				This policy didn't load.{" "}
				<button
					type="button"
					className="sp-link-button"
					onClick={() => void router.invalidate()}
				>
					Try again
				</button>
			</p>
		);
	}
	const own = STORE_CONFIG.policyText[page.slug].trim();
	if (own) return <div className="sp-doc-text">{storeText(own)}</div>;
	return <StorePolicyText page={page} />;
}

export function PolicyView(props: { page: PolicyPage }) {
	const { page } = props;
	return (
		<StorePage>
			<h1>{policyTitle(page.slug)}</h1>
			<PolicyBody page={page} />
			<nav className="sp-section" aria-label="Store policies">
				<ul className="sp-links">
					{POLICY_LINKS.filter(
						(link) => link.href !== `/policies/${page.slug}`,
					).map((link) => (
						<li key={link.href}>
							<a href={link.href}>{link.label}</a>
						</li>
					))}
				</ul>
			</nav>
		</StorePage>
	);
}

// The about page: who ships what, and how. No story the store can't stand
// behind.
export function AboutView() {
	const name = storeName("Victory Sports");
	return (
		<StorePage>
			<h1>About {name}</h1>
			<p>{VICTORY_PROFILE.aboutLead}</p>
			<p>{VICTORY_PROFILE.aboutDetails}</p>
			{VICTORY_PROFILE.address || VICTORY_PROFILE.hours || VICTORY_PROFILE.phone || VICTORY_PROFILE.mapsUrl ? (
				<>
					<h2>Visit our store</h2>
					<dl>
						{VICTORY_PROFILE.address ? (
							<>
								<dt>Address</dt>
								<dd>{VICTORY_PROFILE.address}</dd>
							</>
						) : null}
						{VICTORY_PROFILE.hours ? (
							<>
								<dt>Opening hours</dt>
								<dd>{VICTORY_PROFILE.hours}</dd>
							</>
						) : null}
						{VICTORY_PROFILE.phone ? (
							<>
								<dt>Phone &amp; WhatsApp</dt>
								<dd>
									<a href={`tel:${VICTORY_PROFILE.phone}`}>{VICTORY_PROFILE.phone}</a>
									{" · "}
									<a
										href={`https://wa.me/${VICTORY_PROFILE.whatsappNumber}`}
										target="_blank"
										rel="noreferrer"
									>
										Message on WhatsApp
									</a>
								</dd>
							</>
						) : null}
						{VICTORY_PROFILE.mapsUrl ? (
							<>
								<dt>Google Maps</dt>
								<dd>
									<a href={VICTORY_PROFILE.mapsUrl} target="_blank" rel="noreferrer">
										Open store location in Google Maps
									</a>
								</dd>
							</>
						) : null}
					</dl>
				</>
			) : null}
			<h2>What we offer</h2>
			<ul>
				<li>
					<strong>Archival &amp; Matchday Jerseys:</strong> One-of-one pieces on the rack and team jerseys in{" "}
					<a href="/collections/all">All pieces</a>, with custom name and number notes added at checkout.
				</li>
				<li>
					<strong>Balls &amp; Match Gear:</strong> Pro match footballs and forged carbon shin guards ready for Kampala delivery or pickup.
				</li>
				<li>
					<strong>Footwear Studio:</strong> Browse and swipe cleats and trainers in{" "}
					<a href="/footwear">Footwear</a>.
				</li>
				<li>
					<strong>Inside the Store:</strong> Take a look around our racks and footwear bar in the{" "}
					<a href="/gallery">Store Gallery</a>.
				</li>
			</ul>
			<h2>WhatsApp checkout, pickup &amp; delivery</h2>
			<ol>
				<li>
					Complete your order directly on WhatsApp with Ugandan Shillings (UGX) pricing and instant order tracking.
				</li>
				<li>
					{VICTORY_PROFILE.pickupNote}
				</li>
				<li>
					{VICTORY_PROFILE.deliveryNote}
				</li>
			</ol>
			<h2>Questions</h2>
			<p>
				<SupportLink /> with your order number, or check our{" "}
				<a href="/policies/shipping-policy">shipping</a> and{" "}
				<a href="/policies/refund-policy">refund</a> policies.
			</p>
		</StorePage>
	);
}
