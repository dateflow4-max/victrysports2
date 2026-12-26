import { useEffect, useState } from "react";
import { VICTORY_PROFILE } from "../../custom/store-profile";

export interface BeforeInstallPromptEvent extends Event {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const REVIEW_DONE_KEY = "victory_google_review_done";
const REVIEW_SNOOZE_KEY = "victory_google_review_snooze_until";
const REVIEW_SHOWN_SESSION_KEY = "victory_google_review_shown_session";
const PENDING_REVIEW_KEY = "victory_pending_review";
const INSTALL_DISMISS_KEY = "victory_install_dismissed_session";

const INSTALL_DELAY_MS = 20_000; // 20 seconds after visiting storefront
const REVIEW_RETURN_DELAY_MS = 1_500; // short settle time when buyer returns to storefront
const MIN_WA_RETURN_ELAPSED_MS = 6_000; // wait until they've returned from WhatsApp or navigated back later
const REVIEW_SNOOZE_MS = 7 * 24 * 60 * 60 * 1_000; // 7 days

const PROMPT_STYLES = `
.vp-modal-backdrop {
	position: fixed;
	inset: 0;
	z-index: 95;
	background: rgba(18, 18, 18, 0.6);
	backdrop-filter: blur(6px);
	display: grid;
	place-items: center;
	padding: 20px;
	animation: vpFadeIn .25s ease;
}
.vp-modal {
	width: min(400px, 100%);
	background: var(--paper, #ffffff);
	color: var(--ink, #111111);
	border: 1px solid var(--line, #e2e8f0);
	border-radius: 20px;
	padding: 28px 24px;
	box-shadow: 0 28px 70px rgba(0, 0, 0, 0.28);
	display: grid;
	gap: 16px;
	text-align: center;
	position: relative;
	animation: vpScaleUp .3s cubic-bezier(.16, 1, .3, 1);
}
.vp-modal-icon {
	width: 56px;
	height: 56px;
	margin: 0 auto;
	border-radius: 16px;
	background: #f8fafc;
	border: 1px solid #e2e8f0;
	display: grid;
	place-items: center;
	box-shadow: 0 4px 12px rgba(0,0,0,0.06);
}
.vp-modal h2 {
	margin: 0;
	font-size: 22px;
	font-weight: 800;
	letter-spacing: -0.02em;
}
.vp-modal p {
	margin: 0;
	font-size: 14px;
	line-height: 1.5;
	color: var(--body, #475569);
}
.vp-stars {
	display: flex;
	justify-content: center;
	gap: 8px;
	margin: 4px 0;
}
.vp-star-btn {
	background: none;
	border: 0;
	padding: 4px;
	cursor: pointer;
	font-size: 32px;
	line-height: 1;
	transition: transform .15s ease, color .15s ease;
}
.vp-star-btn:hover {
	transform: scale(1.15);
}
.vp-modal-actions {
	display: grid;
	gap: 10px;
	margin-top: 6px;
}
.vp-modal-primary {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	min-height: 48px;
	border-radius: 999px;
	background: var(--accent, #2236ff);
	color: #ffffff;
	font-size: 15px;
	font-weight: 700;
	text-decoration: none;
	border: 0;
	cursor: pointer;
	box-shadow: 0 4px 16px rgba(34, 54, 255, 0.3);
	transition: transform .18s ease, background .18s ease, box-shadow .18s ease;
}
.vp-modal-primary:hover {
	transform: translateY(-2px);
	background: #1a2dd9;
	box-shadow: 0 6px 22px rgba(34, 54, 255, 0.4);
}
.vp-modal-secondary {
	background: transparent;
	border: 0;
	color: var(--body, #64748b);
	font-size: 13px;
	font-weight: 600;
	padding: 6px 12px;
	cursor: pointer;
	border-radius: 999px;
	transition: color .15s ease, background .15s ease;
}
.vp-modal-secondary:hover {
	color: var(--ink, #111111);
	background: #f1f5f9;
}
.vp-modal-close-x {
	position: absolute;
	top: 14px;
	right: 14px;
	width: 32px;
	height: 32px;
	border-radius: 50%;
	border: 0;
	background: #f1f5f9;
	color: #64748b;
	font-size: 16px;
	font-weight: 700;
	cursor: pointer;
	display: grid;
	place-items: center;
	transition: background .15s ease, color .15s ease;
}
.vp-modal-close-x:hover {
	background: #e2e8f0;
	color: #0f172a;
}
@keyframes vpFadeIn {
	from { opacity: 0; }
	to { opacity: 1; }
}
@keyframes vpScaleUp {
	from { opacity: 0; transform: scale(0.92) translateY(10px); }
	to { opacity: 1; transform: scale(1) translateY(0); }
}
`;

export function EngagementPrompts(props: {
	pathname: string;
	installPrompt: BeforeInstallPromptEvent | null;
	onInstall: () => Promise<void>;
}) {
	const [showInstallModal, setShowInstallModal] = useState(false);
	const [showReviewModal, setShowReviewModal] = useState(false);
	const [reviewTrigger, setReviewTrigger] = useState<"order" | "cart">("order");
	const [hoveredStar, setHoveredStar] = useState(5);

	const blockedInstallRoute =
		props.pathname.startsWith("/admin") ||
		props.pathname.startsWith("/checkout") ||
		props.pathname.startsWith("/order-complete");
	const blockedReviewRoute =
		props.pathname.startsWith("/admin") ||
		props.pathname.startsWith("/checkout") ||
		props.pathname.startsWith("/order-complete");

	useEffect(() => {
		if (typeof window === "undefined" || blockedInstallRoute) return;

		// Skip Apple devices entirely per user instruction
		const ua = window.navigator.userAgent;
		const isApple = /iPad|iPhone|iPod|Macintosh/.test(ua) && !/CriOS|FxiOS/.test(ua);
		if (isApple) return;

		const isStandalone =
			window.matchMedia("(display-mode: standalone)").matches ||
			(window.navigator as Navigator & { standalone?: boolean }).standalone === true;
		if (isStandalone) return;

		const dismissed = window.sessionStorage.getItem(INSTALL_DISMISS_KEY) === "1";
		if (dismissed) return;

		const timer = window.setTimeout(() => {
			setShowInstallModal(true);
		}, INSTALL_DELAY_MS);

		return () => window.clearTimeout(timer);
	}, [blockedInstallRoute]);

	// Never interrupt active shopping or checkout.
	// Only prompt for a Google review when the buyer returns to the storefront AFTER finishing their WhatsApp order.
	useEffect(() => {
		if (typeof window === "undefined" || blockedReviewRoute) return;

		if (new URLSearchParams(window.location.search).get("preview-review") === "1") {
			setReviewTrigger("order");
			setShowReviewModal(true);
			return;
		}

		let pendingTimer: number | undefined;

		const checkReturnedAfterOrder = (returnedFromApp: boolean) => {
			try {
				if (window.localStorage.getItem(REVIEW_DONE_KEY) === "1") return;
				const snoozedUntil = Number(window.localStorage.getItem(REVIEW_SNOOZE_KEY) || "0");
				if (snoozedUntil > Date.now()) return;
				if (window.sessionStorage.getItem(REVIEW_SHOWN_SESSION_KEY) === "1") return;

				const rawPending = window.localStorage.getItem(PENDING_REVIEW_KEY);
				if (!rawPending) return;
				const parsed = JSON.parse(rawPending) as {
					orderedAt?: number;
					sentOnWhatsAppAt?: number;
				};
				const markerTime = parsed.sentOnWhatsAppAt ?? parsed.orderedAt ?? 0;
				const elapsed = Date.now() - markerTime;

				// Only trigger once they have returned from WhatsApp or revisited the site cleanly
				if (!returnedFromApp && elapsed < MIN_WA_RETURN_ELAPSED_MS) {
					return;
				}

				if (pendingTimer) window.clearTimeout(pendingTimer);
				pendingTimer = window.setTimeout(() => {
					try {
						if (window.localStorage.getItem(REVIEW_DONE_KEY) === "1") return;
						window.sessionStorage.setItem(REVIEW_SHOWN_SESSION_KEY, "1");
						window.localStorage.removeItem(PENDING_REVIEW_KEY);
					} catch {
						// ignore
					}
					setReviewTrigger("order");
					setShowReviewModal(true);
				}, REVIEW_RETURN_DELAY_MS);
			} catch {
				// ignore malformed localStorage entries
			}
		};

		// Check when landing/returning to a storefront page
		checkReturnedAfterOrder(false);

		const onReturnFocus = () => {
			if (document.visibilityState === "visible") {
				checkReturnedAfterOrder(true);
			}
		};

		document.addEventListener("visibilitychange", onReturnFocus);
		window.addEventListener("focus", onReturnFocus);

		return () => {
			document.removeEventListener("visibilitychange", onReturnFocus);
			window.removeEventListener("focus", onReturnFocus);
			if (pendingTimer) window.clearTimeout(pendingTimer);
		};
	}, [blockedReviewRoute, props.pathname]);

	const dismissInstall = () => {
		setShowInstallModal(false);
		try {
			window.sessionStorage.setItem(INSTALL_DISMISS_KEY, "1");
		} catch {
			// ignore
		}
	};

	const acceptInstall = async () => {
		setShowInstallModal(false);
		try {
			window.sessionStorage.setItem(INSTALL_DISMISS_KEY, "1");
		} catch {
			// ignore
		}
		await props.onInstall();
	};

	const snoozeReview = () => {
		setShowReviewModal(false);
		try {
			window.localStorage.removeItem(PENDING_REVIEW_KEY);
			window.localStorage.setItem(REVIEW_SNOOZE_KEY, String(Date.now() + REVIEW_SNOOZE_MS));
		} catch {
			// ignore
		}
	};

	const markReviewed = () => {
		setShowReviewModal(false);
		try {
			window.localStorage.removeItem(PENDING_REVIEW_KEY);
			window.localStorage.setItem(REVIEW_DONE_KEY, "1");
		} catch {
			// ignore
		}
	};

	if (blockedInstallRoute && blockedReviewRoute) return null;

	return (
		<>
			<style>{PROMPT_STYLES}</style>

			{showInstallModal ? (
				<div
					className="vp-modal-backdrop"
					role="dialog"
					aria-modal="true"
					aria-label="Install app"
					onClick={dismissInstall}
				>
					<div className="vp-modal" onClick={(e) => e.stopPropagation()}>
						<button
							type="button"
							className="vp-modal-close-x"
							onClick={dismissInstall}
							aria-label="Close"
						>
							✕
						</button>
						<div className="vp-modal-icon">
							<img src="/brand/logo.png" alt="" style={{ width: 36, height: 36, objectFit: "contain" }} />
						</div>
						<h2>Install {VICTORY_PROFILE.businessName}</h2>
						<p>Get instant access to match jerseys, custom team kits, and live order tracking.</p>
						<div className="vp-modal-actions">
							<button
								type="button"
								className="vp-modal-primary"
								onClick={() => void acceptInstall()}
							>
								Install App Now
							</button>
						</div>
					</div>
				</div>
			) : null}

			{showReviewModal ? (
				<div
					className="vp-modal-backdrop"
					role="dialog"
					aria-modal="true"
					aria-label="Rate us on Google"
					onClick={snoozeReview}
				>
					<div className="vp-modal" onClick={(e) => e.stopPropagation()}>
						<button
							type="button"
							className="vp-modal-close-x"
							onClick={snoozeReview}
							aria-label="Close"
						>
							✕
						</button>
						<div className="vp-modal-icon">
							<svg width="30" height="30" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
								<path d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z" fill="#4285F4"/>
								<path d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.95H1.18v3.15C3.17 21.31 7.27 24 12 24z" fill="#34A853"/>
								<path d="M5.28 14.25c-.24-.72-.38-1.49-.38-2.25s.14-1.53.38-2.25V6.6H1.18C.43 8.13 0 9.87 0 12s.43 3.87 1.18 5.4l4.1-3.15z" fill="#FBBC05"/>
								<path d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.27 0 3.17 2.69 1.18 6.6l4.1 3.15c.95-2.84 3.6-4.95 6.72-4.95z" fill="#EA4335"/>
							</svg>
						</div>
						<h2>{reviewTrigger === "order" ? "Thanks for your order!" : "Loving your pick?"}</h2>
						<p>
							{reviewTrigger === "order"
								? "Take 10 seconds to rate Victory Sports Hub UG on Google."
								: "Share a quick Google review to help other Kampala ballers find us."}
						</p>
						<div className="vp-stars" aria-label="5 star rating">
							{[1, 2, 3, 4, 5].map((star) => (
								<button
									key={star}
									type="button"
									className="vp-star-btn"
									aria-label={`${star} star rating`}
									onMouseEnter={() => setHoveredStar(star)}
									onClick={() => setHoveredStar(star)}
									style={{
										color: star <= hoveredStar ? "#F59E0B" : "#CBD5E1",
									}}
								>
									★
								</button>
							))}
						</div>
						<div className="vp-modal-actions">
							<a
								href={VICTORY_PROFILE.googleReviewUrl}
								target="_blank"
								rel="noreferrer"
								className="vp-modal-primary"
								onClick={markReviewed}
							>
								Rate Us on Google ↗
							</a>
							<button type="button" className="vp-modal-secondary" onClick={snoozeReview}>
								Maybe later
							</button>
						</div>
					</div>
				</div>
			) : null}
		</>
	);
}
