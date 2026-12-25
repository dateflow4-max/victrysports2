import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { SHOP } from "../../custom/shop.config";
import type { HomeData } from "../catalog.functions";
import { getMaxTeamDiscountPercent, useStoreSettings } from "../store-settings";
import { Stars } from "./Cards";
import { ProductPageView } from "./Pages";

// Smooth scroll reveal hook for calm fade-in + subtle upward glide as sections enter view
function useScrollReveal<T extends HTMLElement>() {
	const ref = useRef<T | null>(null);
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
			setVisible(true);
			return;
		}
		if (typeof IntersectionObserver === "undefined") {
			setVisible(true);
			return;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						setVisible(true);
						observer.disconnect();
						break;
					}
				}
			},
			{ threshold: 0.14, rootMargin: "0px 0px -30px 0px" },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	return { ref, visible };
}

// Scroll-linked aperture expand: opens smoothly from an inset window to full width as it scrolls into view
function useScrollAperture<T extends HTMLElement>() {
	const ref = useRef<T | null>(null);
	const [progress, setProgress] = useState(1);

	useEffect(() => {
		const el = ref.current;
		if (!el || typeof window === "undefined") return;
		if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
			setProgress(1);
			return;
		}

		let rafId = 0;
		const update = () => {
			rafId = 0;
			const rect = el.getBoundingClientRect();
			const vh = window.innerHeight || 800;
			// Start expanding when banner enters bottom of viewport; finish once centered
			const start = vh * 0.96;
			const end = vh * 0.28;
			const raw = (start - rect.top) / Math.max(1, start - end);
			const clamped = Math.max(0, Math.min(1, raw));
			// Smooth ease-out cubic
			const eased = 1 - Math.pow(1 - clamped, 3);
			setProgress(eased);
		};

		const onScroll = () => {
			if (!rafId) rafId = window.requestAnimationFrame(update);
		};

		update();
		window.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("resize", onScroll, { passive: true });
		return () => {
			if (rafId) window.cancelAnimationFrame(rafId);
			window.removeEventListener("scroll", onScroll);
			window.removeEventListener("resize", onScroll);
		};
	}, []);

	return { ref, progress };
}

const TEAM_BANNER_SLIDES: ReadonlyArray<{ src: string; alt: string; position: string }> = [
	{
		src: "/assets/aistudio/image_0ef6847b.png",
		alt: "Two football teammates celebrating in matching club jerseys",
		position: "center 22%",
	},
	{
		src: "/assets/aistudio/image_83b47153.png",
		alt: "Black and white portrait of world football legends standing together as a squad",
		position: "center 24%",
	},
	{
		src: "/assets/aistudio/image_a690d919.png",
		alt: "Football team huddle in matching white kits",
		position: "center 32%",
	},
	{
		src: "/assets/aistudio/image_75cceeed.png",
		alt: "Three-player squad pose concept art",
		position: "center 22%",
	},
];

const HOME_SECTION_STYLES = `
/* Breathing space separating Footwear showcase and Team banner */
.tm-section-wrap {
	padding: clamp(32px, 5vw, 56px) var(--pad) clamp(24px, 4vw, 44px);
	background: var(--paper, #ffffff);
	border-top: 1px solid var(--line, #e5e7eb);
}
.tm-banner {
	position: relative;
	max-width: 1240px;
	margin: 0 auto;
	min-height: clamp(390px, 52vh, 520px);
	border-radius: 22px;
	overflow: hidden;
	background: #0d1015;
	color: #ffffff;
	display: flex;
	align-items: flex-end;
	box-shadow: 0 22px 54px rgba(10, 12, 16, 0.14);
	transform-origin: center center;
	will-change: transform, clip-path;
}
.tm-banner-slides {
	position: absolute;
	inset: 0;
	pointer-events: none;
}
.tm-banner-slide {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	object-fit: cover;
	opacity: 0;
	transform: scale(1.04);
	transition: opacity 1.2s cubic-bezier(0.22, 1, 0.36, 1), transform 7.4s cubic-bezier(0.22, 1, 0.36, 1);
}
.tm-banner-slide.is-active {
	opacity: 1;
	transform: scale(1);
}
.tm-banner-scrim {
	position: absolute;
	inset: 0;
	pointer-events: none;
	background:
		linear-gradient(90deg, rgba(10, 12, 16, 0.92) 0%, rgba(10, 12, 16, 0.72) 44%, rgba(10, 12, 16, 0.24) 100%),
		linear-gradient(180deg, rgba(10, 12, 16, 0.12) 0%, rgba(10, 12, 16, 0.56) 100%);
}
.tm-banner-inner {
	position: relative;
	z-index: 2;
	width: 100%;
	padding: clamp(32px, 5vw, 56px);
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	justify-content: space-between;
	gap: 24px 36px;
}
.tm-banner-copy {
	max-width: 540px;
	display: flex;
	flex-direction: column;
	gap: 14px;
}
.tm-banner-title {
	margin: 0;
	font-weight: 800;
	font-stretch: 125%;
	text-transform: uppercase;
	letter-spacing: -0.02em;
	font-size: clamp(28px, 3.8vw, 46px);
	line-height: 0.98;
	color: #ffffff;
	text-wrap: balance;
}
.tm-banner-lead {
	margin: 0;
	font-size: clamp(14px, 1.35vw, 15.5px);
	line-height: 1.45;
	color: rgba(255, 255, 255, 0.86);
}
.tm-banner-stats {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, auto));
	align-items: start;
	justify-content: start;
	gap: 12px 26px;
	padding-top: 6px;
}
.tm-banner-stat {
	display: flex;
	flex-direction: column;
	gap: 3px;
	font-variant-numeric: tabular-nums;
	position: relative;
}
.tm-banner-stat + .tm-banner-stat {
	padding-left: 24px;
	border-left: 1px solid rgba(255, 255, 255, 0.24);
}
.tm-banner-stat-label {
	font-size: 10.5px;
	font-weight: 700;
	letter-spacing: 0.08em;
	text-transform: uppercase;
	color: rgba(255, 255, 255, 0.68);
	white-space: nowrap;
}
.tm-banner-stat-value {
	font-size: clamp(19px, 2.2vw, 25px);
	font-weight: 800;
	line-height: 1.1;
	color: #ffffff;
	white-space: nowrap;
}
.tm-banner-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 12px;
	align-items: center;
}
/* High specificity to override .dc a { color: inherit } so text is ALWAYS visible on mobile without hover */
.dc a.tm-btn-primary,
a.tm-btn-primary,
.dc a.tm-btn-secondary,
a.tm-btn-secondary {
	min-height: 48px;
	padding: 0 24px;
	border-radius: 999px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	font-size: 14px;
	font-weight: 700;
	text-decoration: none;
	white-space: nowrap;
	transition: transform 0.18s ease, background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}
.dc a.tm-btn-primary,
a.tm-btn-primary {
	background: var(--accent, #2236ff) !important;
	border: 1.5px solid var(--accent, #2236ff) !important;
	color: #ffffff !important;
}
.dc a.tm-btn-primary:hover,
a.tm-btn-primary:hover {
	transform: translateY(-1px);
	background: #1a2dd9 !important;
	border-color: #1a2dd9 !important;
	color: #ffffff !important;
}
.dc a.tm-btn-secondary,
a.tm-btn-secondary {
	background: #ffffff !important;
	border: 1.5px solid #ffffff !important;
	color: #111111 !important;
}
.dc a.tm-btn-secondary:hover,
a.tm-btn-secondary:hover {
	transform: translateY(-1px);
	background: #f1f5f9 !important;
	border-color: #f1f5f9 !important;
	color: #111111 !important;
}
.tm-banner-dots {
	position: absolute;
	right: 24px;
	bottom: 18px;
	z-index: 3;
	display: flex;
	align-items: center;
	gap: 8px;
}
.tm-banner-dot {
	width: 22px;
	height: 3px;
	padding: 0;
	border: 0;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.36);
	cursor: pointer;
	transition: width 0.28s ease, background-color 0.28s ease;
}
.tm-banner-dot.is-active {
	width: 38px;
	background: #ffffff;
}
.tm-banner-dot:focus-visible {
	outline: 2px solid #ffffff;
	outline-offset: 3px;
}

/* Scroll reveal animation */
.hs-reveal {
	opacity: 0;
	transform: translateY(20px);
	transition: opacity 0.72s cubic-bezier(0.22, 1, 0.36, 1), transform 0.72s cubic-bezier(0.22, 1, 0.36, 1);
}
.hs-reveal.is-visible {
	opacity: 1;
	transform: translateY(0);
}
.hs-reveal-delay {
	transition-delay: 0.12s;
}

/* Minimal neutral Signup section (no blue block, short subtitle) */
.vs-signup {
	background: var(--paper, #ffffff);
	color: var(--ink, #111111);
	border-top: 1px solid var(--line, #e5e7eb);
	padding: clamp(56px, 8vw, 88px) var(--pad);
	text-align: center;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 20px;
}
.vs-signup-title {
	margin: 0;
	font-weight: 800;
	font-stretch: 120%;
	text-transform: uppercase;
	letter-spacing: -0.025em;
	font-size: clamp(26px, 3.6vw, 44px);
	line-height: 1.02;
	color: var(--ink, #111111);
	text-wrap: balance;
}
.vs-signup-sub {
	margin: 0;
	font-size: clamp(14.5px, 1.5vw, 16px);
	color: var(--muted, #52525b);
	line-height: 1.45;
}
.vs-signup-actions {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 12px;
	margin-top: 4px;
}
.dc button.vs-signup-primary,
button.vs-signup-primary {
	min-height: 48px;
	padding: 0 28px;
	border-radius: 999px;
	border: 1.5px solid #111111;
	background: #111111;
	color: #ffffff !important;
	font-size: 14.5px;
	font-weight: 700;
	cursor: pointer;
	transition: transform 0.18s ease, background-color 0.2s ease, border-color 0.2s ease;
}
.dc button.vs-signup-primary:hover,
button.vs-signup-primary:hover {
	transform: translateY(-1px);
	background: var(--accent, #2236ff);
	border-color: var(--accent, #2236ff);
}
.dc a.vs-signup-secondary,
a.vs-signup-secondary {
	min-height: 48px;
	padding: 0 26px;
	border-radius: 999px;
	border: 1.5px solid var(--ink, #111111);
	background: transparent;
	color: var(--ink, #111111) !important;
	font-size: 14.5px;
	font-weight: 700;
	text-decoration: none;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	transition: transform 0.18s ease, background-color 0.2s ease, color 0.2s ease;
}
.dc a.vs-signup-secondary:hover,
a.vs-signup-secondary:hover {
	transform: translateY(-1px);
	background: var(--ink, #111111);
	color: #ffffff !important;
}

@media (max-width: 720px) {
	.tm-section-wrap {
		padding: 28px var(--pad) 24px;
	}
	.tm-banner {
		min-height: 450px;
		border-radius: 18px;
	}
	.tm-banner-scrim {
		background: linear-gradient(
			180deg,
			rgba(10, 12, 16, 0.2) 0%,
			rgba(10, 12, 16, 0.62) 44%,
			rgba(10, 12, 16, 0.94) 100%
		);
	}
	.tm-banner-inner {
		padding: 132px 22px 48px;
		gap: 20px;
	}
	.tm-banner-stats {
		width: 100%;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 10px 12px;
	}
	.tm-banner-stat + .tm-banner-stat {
		padding-left: 12px;
	}
	.tm-banner-stat-label {
		font-size: 9.5px;
		white-space: normal;
	}
	.tm-banner-stat-value {
		font-size: 18px;
	}
	.tm-banner-actions {
		width: 100%;
		flex-direction: column;
		align-items: stretch;
	}
	.dc a.tm-btn-primary,
	a.tm-btn-primary,
	.dc a.tm-btn-secondary,
	a.tm-btn-secondary {
		width: 100%;
	}
	.tm-banner-dots {
		right: auto;
		left: 22px;
		bottom: 18px;
	}
	.vs-signup-actions {
		width: 100%;
		flex-direction: column;
		align-items: stretch;
		max-width: 340px;
	}
}
@media (prefers-reduced-motion: reduce) {
	.tm-banner,
	.tm-banner-slide,
	.hs-reveal {
		transform: none !important;
		clip-path: none !important;
		transition: opacity 0.25s ease !important;
	}
}
`;

export function TeamJerseysBanner() {
	const [activeIndex, setActiveIndex] = useState(0);
	const [paused, setPaused] = useState(false);
	const settings = useStoreSettings();
	const maxTeamDiscount = getMaxTeamDiscountPercent(settings);
	const { ref, visible } = useScrollReveal<HTMLDivElement>();
	const { ref: apertureRef, progress } = useScrollAperture<HTMLDivElement>();

	useEffect(() => {
		if (paused) return;
		const timer = window.setInterval(() => {
			setActiveIndex((prev) => (prev + 1) % TEAM_BANNER_SLIDES.length);
		}, 7000);
		return () => window.clearInterval(timer);
	}, [paused]);

	const insetY = (1 - progress) * 9;
	const insetX = (1 - progress) * 7;
	const radius = 22 + (1 - progress) * 8;
	const scale = 0.86 + progress * 0.14;

	return (
		<div ref={apertureRef} className="tm-section-wrap">
			<style>{HOME_SECTION_STYLES}</style>
			<section
				className="tm-banner"
				aria-label="Team and Squad Jerseys"
				onMouseEnter={() => setPaused(true)}
				onMouseLeave={() => setPaused(false)}
				style={{
					transform: `scale(${scale.toFixed(4)})`,
					clipPath: `inset(${insetY.toFixed(2)}% ${insetX.toFixed(2)}% round ${radius.toFixed(1)}px)`,
				}}
			>
				<div className="tm-banner-slides" aria-hidden="true">
					{TEAM_BANNER_SLIDES.map((slide, index) => (
						<img
							key={slide.src}
							src={slide.src}
							alt={slide.alt}
							loading={index === 0 ? "eager" : "lazy"}
							decoding="async"
							className={`tm-banner-slide${index === activeIndex ? " is-active" : ""}`}
							style={{ objectPosition: slide.position }}
						/>
					))}
				</div>
				<div className="tm-banner-scrim" aria-hidden="true" />

				<div ref={ref} className="tm-banner-inner">
					<div className={`tm-banner-copy hs-reveal${visible ? " is-visible" : ""}`}>
						<h2 className="tm-banner-title">Team &amp; Squad Jerseys</h2>
						<p className="tm-banner-lead">Pick a jersey, add your squad details.</p>
						<div className="tm-banner-stats">
							<div className="tm-banner-stat">
								<span className="tm-banner-stat-label">Min Kits</span>
								<span className="tm-banner-stat-value">5</span>
							</div>
							<div className="tm-banner-stat">
								<span className="tm-banner-stat-label">Max Kits</span>
								<span className="tm-banner-stat-value">50</span>
							</div>
							{maxTeamDiscount > 0 ? (
								<div className="tm-banner-stat">
									<span className="tm-banner-stat-label">Discount</span>
									<span className="tm-banner-stat-value">Up to {maxTeamDiscount}%</span>
								</div>
							) : null}
						</div>
					</div>

					<div className={`tm-banner-actions hs-reveal hs-reveal-delay${visible ? " is-visible" : ""}`}>
						<Link to="/customize" search={{ mode: "team" }} className="tm-btn-primary">
							Order Team Jerseys →
						</Link>
						<Link to="/customize" search={{ mode: "single" }} className="tm-btn-secondary">
							Single Custom Kit
						</Link>
					</div>
				</div>

				<div className="tm-banner-dots" role="tablist" aria-label="Team banner photos">
					{TEAM_BANNER_SLIDES.map((slide, index) => (
						<button
							key={slide.src}
							type="button"
							role="tab"
							aria-selected={index === activeIndex}
							aria-label={`Show team photo ${index + 1}`}
							className={`tm-banner-dot${index === activeIndex ? " is-active" : ""}`}
							onClick={() => setActiveIndex(index)}
						/>
					))}
				</div>
			</section>
		</div>
	);
}

export function RatingLine() {
	const reviews = SHOP.reviews;
	if (!reviews.rating) return null;
	return (
		<span className="m-rating">
			<Stars size={14} />
			<span>
				{reviews.rating} out of 5{reviews.count ? ` from ${reviews.count} reviews` : ""}
			</span>
		</span>
	);
}

export function Reviews() {
	const reviews = SHOP.reviews;
	if (reviews.items.length === 0) return null;
	return (
		<section className="m-sec" id="reviews" style={{ paddingTop: 80, paddingBottom: 80, gap: 32 }}>
			<div className="m-sec-head" style={{ alignItems: "flex-end" }}>
				<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
					<h2 className="m-h2">{reviews.title}</h2>
					<RatingLine />
				</div>
			</div>
			<div className="m-reviews">
				{reviews.items.map((review) => (
					<article key={review.who} className="m-review">
						<p>{review.quote}</p>
						<footer>
							<span>{review.who}</span>
							<span>{review.fit}</span>
						</footer>
					</article>
				))}
			</div>
		</section>
	);
}

export function Signup(props?: { onOpenSignup?: () => void }) {
	const { ref, visible } = useScrollReveal<HTMLElement>();
	const settings = useStoreSettings();
	const handleOpen = () => {
		if (props?.onOpenSignup) props.onOpenSignup();
		else window.dispatchEvent(new Event("victory:open-signup"));
	};
	return (
		<section ref={ref} className="vs-signup">
			<style>{HOME_SECTION_STYLES}</style>
			<div
				className={`hs-reveal${visible ? " is-visible" : ""}`}
				style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}
			>
				<h2 className="vs-signup-title">
					{settings.welcomeDiscountEnabled && settings.welcomePercent > 0
						? `${settings.welcomePercent}% Off Your First Piece`
						: "Save Your Favorites"}
				</h2>
				<p className="vs-signup-sub">
					{settings.welcomeDiscountEnabled && settings.welcomePercent > 0
						? "Get your welcome code in seconds."
						: "Create your account for a synced wishlist and faster orders."}
				</p>
			</div>
			<div className={`vs-signup-actions hs-reveal hs-reveal-delay${visible ? " is-visible" : ""}`}>
				<button type="button" className="vs-signup-primary" onClick={handleOpen}>
					Sign Up →
				</button>
				<Link
					className="vs-signup-secondary"
					to="/collections/$label"
					params={{ label: "all" }}
				>
					Browse Store
				</Link>
			</div>
		</section>
	);
}

export function HomeView(props: { data: HomeData }) {
	const { product, unread } = props.data;
	return (
		<>
			{product ? (
				<ProductPageView data={product} color={null} home />
			) : (
				<p role={unread ? "alert" : undefined} className="m-empty">
					{unread ? "The shop didn't load. Refresh the page to try again." : "New pieces are on their way. Check back soon."}
				</p>
			)}
			<TeamJerseysBanner />
			<Reviews />
			<Signup />
		</>
	);
}
