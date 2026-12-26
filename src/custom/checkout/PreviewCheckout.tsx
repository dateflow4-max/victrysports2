import { Link, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NAV_FONT } from "../../components/layout/Header";
import { type CartLine, useCartStore } from "../../lib/cart";
import { type Amount, money } from "../../lib/checkout/order";
import {
	createOrderId,
	type CustomOrderRecord,
	type DriverLocation,
	type FulfillmentMethod,
	googleMapsUrl,
	submitCustomOrder,
} from "../../shop/custom-orders";
import { devCatalogItems, UGX } from "../../shop/dev-catalog";
import { listAllShoes } from "../../shop/footwear-catalog";
import {
	hasAnyActivePromo,
	resolveActivePromo,
	useStoreSettings,
} from "../../shop/store-settings";
import { trackStoreMetric } from "../../shop/supabase-store";
import { storeName } from "../store";
import { VICTORY_PROFILE } from "../store-profile";

export const PREVIEW_PLAN_PREFIX = "demo-";

export function isPreviewPlan(planId: string): boolean {
	return planId.startsWith(PREVIEW_PLAN_PREFIX) || planId.startsWith("dev-");
}

function lineTotal(line: CartLine) {
	if (!line.shown) return null;
	if (line.shown.money.currency === "usd") {
		return { units: Math.round((line.shown.units / 100) * 3700) * line.quantity, money: UGX };
	}
	return { units: line.shown.units * line.quantity, money: line.shown.money };
}

function resolveCheckoutLines(
	planId: string | undefined,
	lines: CartLine[],
	searchItems?: string,
): CartLine[] {
	const isMultiBag = typeof searchItems === "string" && searchItems.includes(",");
	if (isMultiBag && lines.length > 0) return lines;

	const matchingLine = planId ? lines.find((line) => line.planId === planId) : undefined;
	if (matchingLine) {
		return lines.length === 1 ? lines : [matchingLine];
	}

	if (planId?.startsWith("dev-footwear-")) {
		const shoes = listAllShoes();
		const matched = shoes.find((m) => planId.includes(m.id)) ?? shoes[0];
		return [
			{
				planId,
				title: matched.name,
				quantity: 1,
				image: matched.image,
				shown: {
					units: matched.basePrice,
					money: UGX,
				},
				detail: "Match Fit Footwear · US 10",
				customSpec: {
					category: "footwear",
					modeLabel: "Victory Sports Footwear",
					shoeModel: matched.name,
					size: "US 10",
				},
			},
		];
	}

	const item = devCatalogItems().find((entry) =>
		entry.variants.some((variant) => variant.planId === planId),
	);
	const variant = item?.variants.find((entry) => entry.planId === planId);
	if (item && variant) {
		return [
			{
				planId: variant.planId,
				title: item.title,
				quantity: 1,
				image: item.image ?? undefined,
				shown: variant.price ?? undefined,
				slug: item.slug,
			},
		];
	}

	if (lines.length > 0) return lines;
	return [];
}

export function buildWhatsAppOrderMessage(
	order: CustomOrderRecord,
	moneyMeta: Amount["money"],
	subtotalUnits: number,
	discountUnits: number,
): string {
	const lines: string[] = [
		`*${VICTORY_PROFILE.businessName.toUpperCase()} — NEW ORDER*`,
		`Order ID: *${order.id}*`,
		"",
		"*Customer*",
		`Name: ${order.customer.name}`,
		`Phone: ${order.customer.phone}`,
		...(order.customer.email ? [`Email: ${order.customer.email}`] : []),
		"",
		"*Items*",
	];

	let hasUploadedArtwork = false;
	order.items.forEach((item, index) => {
		const itemTotal = lineTotal(item);
		const itemPrice = itemTotal ? money(itemTotal.units, moneyMeta) : "Price on request";
		lines.push(`${index + 1}. *${item.title}* x${item.quantity} — ${itemPrice}`);
		if (item.detail) lines.push(`   Spec: ${item.detail}`);
		const spec = item.customSpec;
		if (spec) {
			if (spec.playerName || spec.playerNumber) {
				lines.push(`   Back Print: ${spec.playerName ?? ""} #${spec.playerNumber ?? ""}`.trimEnd());
			}
			if (spec.crestStyle) lines.push(`   Front Badge / Crest: ${spec.crestStyle}`);
			if (spec.sponsorText) lines.push(`   Front Sponsor Text: ${spec.sponsorText}`);
			if (spec.sleeveStyle) lines.push(`   Sleeve: ${spec.sleeveStyle}`);
			if (spec.patchLabel) lines.push(`   Sleeve Patch: ${spec.patchLabel}`);
			if (spec.logoDataUrl) {
				hasUploadedArtwork = true;
				lines.push("   [Custom badge/crest logo uploaded — buyer will attach image in chat]");
			}
			if (spec.sponsorLogoDataUrl) {
				hasUploadedArtwork = true;
				lines.push("   [Custom sponsor logo uploaded — buyer will attach image in chat]");
			}
			if (spec.shoeModel) lines.push(`   Model: ${spec.shoeModel}${spec.shoeColorway ? ` (${spec.shoeColorway})` : ""}`);
			if (spec.artworkDataUrl) {
				hasUploadedArtwork = true;
				lines.push("   [Custom footwear artwork uploaded — buyer will attach image in chat]");
			}
			if (spec.size) lines.push(`   Size: ${spec.size}`);
			if (spec.notes) lines.push(`   Notes: ${spec.notes}`);
		}
	});
	if (hasUploadedArtwork) {
		lines.push("");
		lines.push("*Logo / Artwork Reminder:* Please drop your uploaded image(s) in this WhatsApp chat right after sending.");
	}

	lines.push("");
	lines.push(
		order.fulfillment === "delivery"
			? "*Fulfillment: Driver Delivery*"
			: `*Fulfillment: Store Pickup (${VICTORY_PROFILE.address})*`,
	);
	if (order.fulfillment === "delivery") {
		if (order.deliveryAddress?.street) lines.push(`Street / Area: ${order.deliveryAddress.street}`);
		if (order.deliveryAddress?.city) lines.push(`City: ${order.deliveryAddress.city}`);
		if (order.deliveryAddress?.landmark) lines.push(`Nearest Landmark: ${order.deliveryAddress.landmark}`);
		if (order.deliveryAddress?.notes) lines.push(`Notes: ${order.deliveryAddress.notes}`);
		if (order.driverLocation?.mapsUrl) {
			lines.push(`Pinned Location: ${order.driverLocation.mapsUrl}`);
		}
	} else if (order.deliveryAddress?.notes) {
		lines.push(`Notes: ${order.deliveryAddress.notes}`);
	}

	lines.push("");
	lines.push("*Order Total*");
	if (discountUnits > 0 && order.payment.promoCode) {
		lines.push(`Subtotal: ${money(subtotalUnits, moneyMeta)}`);
		lines.push(`Promo (${order.payment.promoCode}): -${money(discountUnits, moneyMeta)}`);
	}
	lines.push(`Total: *${money(order.payment.totalUnits, moneyMeta)}*`);

	return lines.join("\n");
}

export function buildWhatsAppUrl(message: string): string {
	return `https://wa.me/${VICTORY_PROFILE.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

function launchExternalHref(href: string): void {
	if (typeof document === "undefined") return;
	const link = document.createElement("a");
	link.href = href;
	link.target = "_blank";
	link.rel = "noopener noreferrer";
	link.style.display = "none";
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
}

type CheckoutStep = 1 | 2 | 3;

const STEP_LABELS: Record<CheckoutStep, { title: string; subtitle: string }> = {
	1: { title: "Your Contact", subtitle: "Who should we reach about this order?" },
	2: { title: "Pickup or Delivery", subtitle: "Choose how you want to receive your items." },
	3: { title: "Confirm & Order", subtitle: "Check your details once, then send on WhatsApp." },
};

const CSS = `
.pc { min-height: 100vh; background: #f5f3ef; color: #111; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; display: flex; flex-direction: column; }
.pc-top { display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; background: #fff; border-bottom: 1px solid #e6e2dc; font-family: ${NAV_FONT}; font-size: 20px; font-weight: 700; }
.pc-top a { color: inherit; text-decoration: none; }
.pc-back-link { font-size: 13px; font-weight: 600; text-decoration: underline !important; }

.pc-stage { flex: 1; display: flex; align-items: center; justify-content: center; padding: 28px 16px 48px; }
.pc-summary-card { width: 100%; max-width: 580px; background: #fff; border: 1px solid #e6e2dc; border-radius: 18px; padding: 26px 24px; box-shadow: 0 12px 36px rgba(17, 17, 17, 0.06); }
.pc-sum-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 18px; }
.pc-sum-head h1 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -.01em; }
.pc-sum-count { font-size: 13px; color: #666; font-weight: 600; }

.pc-line { display: grid; grid-template-columns: 58px 1fr auto; gap: 12px; align-items: start; margin-bottom: 16px; font-size: 14px; }
.pc-photo { position: relative; width: 58px; height: 58px; border-radius: 10px; border: 1px solid #e2e2e2; background: #fff center / contain no-repeat; flex-shrink: 0; }
.pc-qty { position: absolute; top: -8px; right: -8px; min-width: 21px; height: 21px; padding: 0 6px; border-radius: 11px; background: #111; color: #fff; font-size: 11px; font-weight: 700; line-height: 21px; text-align: center; }
.pc-detail { display: block; font-size: 12px; color: #555; margin-top: 3px; line-height: 1.4; }
.pc-price { font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }

.pc-promo-bar { display: flex; gap: 8px; margin: 14px 0 4px; }
.pc-promo-bar .pc-field { margin: 0; height: 42px; font-size: 13px; }
.pc-promo-apply { flex-shrink: 0; height: 42px; padding: 0 16px; border: 1px solid #111; border-radius: 8px; background: #111; color: #fff; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.pc-promo-chip { display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; margin: 12px 0 4px; border-radius: 8px; background: #eef9f2; border: 1px solid #b6e3c6; color: #145938; font-size: 13px; font-weight: 600; }
.pc-promo-remove { background: transparent; border: 0; color: #145938; font: inherit; font-size: 12px; font-weight: 700; text-decoration: underline; cursor: pointer; padding: 0; }

.pc-totals { margin-top: 16px; padding-top: 14px; border-top: 1px solid #e6e2dc; font-size: 14px; }
.pc-totals p { display: flex; justify-content: space-between; margin: 0 0 8px; font-variant-numeric: tabular-nums; color: #333; }
.pc-total { font-size: 19px; font-weight: 800; color: #111 !important; margin-top: 10px !important; padding-top: 10px; border-top: 1px solid #f0ede8; }

.pc-next-btn { width: 100%; height: 52px; margin-top: 18px; border: 0; border-radius: 999px; background: #2236ff; color: #fff; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; transition: background .15s ease, transform .12s ease; }
.pc-next-btn:hover { background: #1829d6; }
.pc-next-btn:active { transform: scale(0.99); }
.pc-next-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.pc-note { margin: 10px 0 0; color: #666; font-size: 12px; text-align: center; line-height: 1.45; }
.pc-empty { font-size: 14px; text-align: center; padding: 20px 0; }

/* Loading transition overlay */
.pc-overlay { position: fixed; inset: 0; z-index: 950; background: rgba(17, 17, 17, 0.55); backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px); display: flex; align-items: center; justify-content: center; padding: 16px; animation: pcFade .18s ease; }
.pc-loader-box { background: #fff; color: #111; border-radius: 18px; padding: 28px 32px; display: grid; place-items: center; gap: 14px; min-width: 220px; box-shadow: 0 24px 60px rgba(0,0,0,0.22); }
.pc-spinner { width: 38px; height: 38px; border-radius: 50%; border: 3.5px solid #e6e8ff; border-top-color: #2236ff; animation: pcSpin .72s linear infinite; }
.pc-loader-text { font-size: 14px; font-weight: 700; color: #111; }

/* Step-by-step popup modal */
.pc-modal { width: 100%; max-width: 470px; max-height: 92dvh; display: flex; flex-direction: column; background: #fff; color: #111; border-radius: 18px; overflow: hidden; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28); animation: pcPop .22s cubic-bezier(.16,1,.3,1); }
.pc-modal.pc-shake { animation: pcShake .42s ease; }
.pc-modal-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding: 18px 20px 14px; border-bottom: 1px solid #ece9e3; }
.pc-modal-head h2 { margin: 0; font-size: 18px; font-weight: 800; color: #111; }
.pc-modal-sub { margin: 3px 0 0; font-size: 12.5px; color: #666; }
.pc-modal-close { width: 34px; height: 34px; border-radius: 999px; border: 1px solid #e0dcd5; background: #fff; color: #111; font-size: 18px; line-height: 1; cursor: pointer; display: grid; place-items: center; flex-shrink: 0; }
.pc-modal-close:hover { background: #f5f3ef; }

.pc-progress { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; padding: 12px 20px 0; }
.pc-prog-seg { height: 4px; border-radius: 999px; background: #e6e2dc; transition: background .25s ease; }
.pc-prog-seg.is-done { background: #2236ff; }

.pc-modal-body { padding: 16px 20px; overflow-y: auto; display: grid; gap: 10px; }
.pc-label { display: block; font-size: 12px; font-weight: 700; color: #333; margin-bottom: 4px; }
.pc-field { width: 100%; height: 44px; margin: 0; padding: 0 13px; border: 1px solid #d5d0c8; border-radius: 9px; background: #fff; color: #111; font: inherit; font-size: 14px; box-sizing: border-box; }
.pc-field:focus { outline: 2px solid #2236ff; outline-offset: 1px; border-color: #2236ff; }
.pc-field.is-err { border-color: #b3261e; background: #fff7f6; }
.pc-textarea { width: 100%; min-height: 62px; margin: 0; padding: 10px 13px; border: 1px solid #d5d0c8; border-radius: 9px; background: #fff; color: #111; font: inherit; font-size: 14px; box-sizing: border-box; resize: vertical; }
.pc-textarea:focus { outline: 2px solid #2236ff; outline-offset: 1px; border-color: #2236ff; }
.pc-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

.pc-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.pc-choice { display: flex; flex-direction: column; gap: 2px; padding: 12px; border: 1.5px solid #d5d0c8; border-radius: 10px; background: #fff; text-align: left; cursor: pointer; font: inherit; color: #111; }
.pc-choice[aria-pressed="true"] { border-color: #2236ff; background: #f2f4ff; }
.pc-choice strong { font-size: 13.5px; color: #111; }
.pc-choice span { font-size: 11.5px; color: #666; }

.pc-gps-box { padding: 11px 12px; border: 1px solid #dedad2; border-radius: 10px; background: #faf9f6; display: grid; gap: 8px; }
.pc-gps-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 38px; padding: 0 14px; border: 1px solid #111; border-radius: 8px; background: #111; color: #fff; font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; text-decoration: none; white-space: nowrap; }
.pc-gps-btn:disabled { opacity: 0.6; cursor: wait; }
.pc-gps-link { font-size: 12px; color: #2236ff; font-weight: 600; text-decoration: underline; word-break: break-all; }

.pc-review-box { border: 1px solid #e6e2dc; border-radius: 12px; background: #faf9f6; padding: 12px 14px; display: grid; gap: 8px; font-size: 13px; }
.pc-review-row { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
.pc-review-row span { color: #666; }
.pc-review-row strong { color: #111; text-align: right; }

.pc-err { margin: 0; font-size: 12.5px; color: #b3261e; font-weight: 600; }

.pc-modal-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 14px 20px 18px; border-top: 1px solid #ece9e3; background: #fff; }
.pc-btn-sec { height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid #d5d0c8; background: #fff; color: #111; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
.pc-btn-sec:hover { background: #f5f3ef; }
.pc-btn-pri { height: 44px; padding: 0 22px; border-radius: 999px; border: 0; background: #2236ff; color: #fff; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.pc-btn-pri:hover { background: #1829d6; }
.pc-btn-pri:disabled { opacity: 0.6; cursor: not-allowed; }
.pc-btn-wa { height: 46px; padding: 0 20px; border-radius: 999px; border: 0; background: #128c4e; color: #fff; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.pc-btn-wa:hover { background: #0f7440; }
.pc-btn-wa:disabled { opacity: 0.6; cursor: not-allowed; }

.pc-wa-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; padding: 0 22px; border: 0; border-radius: 999px; background: #128c4e; color: #fff !important; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; text-decoration: none; }
.pc-wa-btn:hover { background: #0f7440; }
.pc-wa-preview { margin: 0; padding: 14px; border-radius: 8px; background: #faf9f6; border: 1px solid #e6e2dc; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; max-height: 220px; overflow-y: auto; }
.pc-done { max-width: 640px; margin: 36px auto; padding: 28px; border: 1px solid #e6e2dc; border-radius: 16px; background: #fff; display: grid; gap: 16px; }
.pc-done h1 { margin: 0; font-size: 24px; font-weight: 800; }
.pc-done-box { padding: 16px; border-radius: 10px; background: #f5f3ef; display: grid; gap: 6px; font-size: 14px; }

@keyframes pcSpin { to { transform: rotate(360deg); } }
@keyframes pcFade { from { opacity: 0; } to { opacity: 1; } }
@keyframes pcPop { from { opacity: 0; transform: translateY(14px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes pcShake {
	0%, 100% { transform: translateX(0); }
	20% { transform: translateX(-8px); }
	40% { transform: translateX(8px); }
	60% { transform: translateX(-5px); }
	80% { transform: translateX(5px); }
}

@media (max-width: 560px) {
	.pc-top { padding: 14px 16px; font-size: 18px; }
	.pc-stage { padding: 18px 12px 36px; align-items: flex-start; }
	.pc-summary-card { padding: 20px 16px; border-radius: 14px; }
	.pc-row, .pc-seg { grid-template-columns: 1fr; }
	.pc-field, .pc-textarea { font-size: 16px; }
	.pc-modal { border-radius: 16px; }
	.pc-done { margin: 20px 12px; padding: 20px; }
}
`;

export function PreviewCheckout() {
	const { planId } = useParams({ strict: false }) as { planId?: string };
	const search = useSearch({ strict: false }) as { items?: string; quantity?: number };
	const lines = useCartStore((state) => state.lines);
	const clearCart = useCartStore((state) => state.clear);
	const settings = useStoreSettings();

	const shown = resolveCheckoutLines(planId, lines, search.items);

	// Step-by-step popup modal state
	const [mounted, setMounted] = useState(false);
	const [openingLoader, setOpeningLoader] = useState(false);
	const [modalOpen, setModalOpen] = useState(false);
	const [step, setStep] = useState<CheckoutStep>(1);
	const [shaking, setShaking] = useState(false);
	const [invalid, setInvalid] = useState<Record<string, boolean>>({});
	const shakeTimerRef = useRef<number | null>(null);

	// Step 1: Contact
	const [name, setName] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");

	// Step 2: Pickup or Delivery + optional rider note
	const [fulfillment, setFulfillment] = useState<FulfillmentMethod>("delivery");
	const [street, setStreet] = useState("");
	const [city, setCity] = useState("Kampala");
	const [landmark, setLandmark] = useState("");
	const [notes, setNotes] = useState("");
	const [driverLocation, setDriverLocation] = useState<DriverLocation | null>(null);
	const [gpsLoading, setGpsLoading] = useState(false);
	const [gpsError, setGpsError] = useState<string | null>(null);
	const [manualCoords, setManualCoords] = useState("");

	// Promo code (only shown when admin has active discounts)
	const [promoDraft, setPromoDraft] = useState("");
	const [appliedPromoCode, setAppliedPromoCode] = useState("");
	const [promoError, setPromoError] = useState<string | null>(null);

	const [formError, setFormError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [confirmedState, setConfirmedState] = useState<{
		order: CustomOrderRecord;
		waMessage: string;
		waUrl: string;
	} | null>(null);
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		setMounted(true);
		if (!useCartStore.persist.hasHydrated()) {
			void useCartStore.persist.rehydrate();
		}
		void trackStoreMetric("checkouts");
	}, []);

	// Sync promo code applied via Vix AI or signup modal
	useEffect(() => {
		if (typeof window === "undefined") return;
		const syncPromo = () => {
			try {
				const savedCode = window.localStorage.getItem("victory_welcome_promo")?.trim().toUpperCase();
				if (savedCode && resolveActivePromo(settings, savedCode)) {
					setAppliedPromoCode((cur) => cur || savedCode);
				}
			} catch {
				// ignore storage errors
			}
		};
		syncPromo();
		window.addEventListener("victory:promo-applied", syncPromo);
		return () => window.removeEventListener("victory:promo-applied", syncPromo);
	}, [settings]);

	// Lock scroll + Escape closes modal
	useEffect(() => {
		if ((!modalOpen && !openingLoader) || typeof document === "undefined") return;
		const prev = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !submitting) {
				setModalOpen(false);
				setOpeningLoader(false);
			}
		};
		window.addEventListener("keydown", onKey);
		return () => {
			document.body.style.overflow = prev;
			window.removeEventListener("keydown", onKey);
		};
	}, [modalOpen, openingLoader, submitting]);

	const storeLabel = storeName("Victory Sports");
	const totals = (shown ?? []).map(lineTotal);
	const subtotalUnits = totals.reduce((sum, total) => sum + (total?.units ?? 0), 0);

	const promosEnabled = hasAnyActivePromo(settings);
	const matchedPromo = appliedPromoCode ? resolveActivePromo(settings, appliedPromoCode) : null;
	const discountUnits = matchedPromo ? Math.round((subtotalUnits * matchedPromo.percent) / 100) : 0;
	const finalUnits = Math.max(0, subtotalUnits - discountUnits);
	const moneyMeta = UGX;
	const count = (shown ?? []).reduce((sum, line) => sum + line.quantity, 0);

	const triggerShake = (message: string, badFields: Record<string, boolean> = {}) => {
		setFormError(message);
		setInvalid(badFields);
		setShaking(false);
		if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
		window.requestAnimationFrame(() => {
			setShaking(true);
			shakeTimerRef.current = window.setTimeout(() => setShaking(false), 440);
		});
	};

	const handleStartCheckoutModal = () => {
		if (!shown || shown.length === 0) return;
		setFormError(null);
		setInvalid({});
		setOpeningLoader(true);
		window.setTimeout(() => {
			setOpeningLoader(false);
			setStep(1);
			setModalOpen(true);
		}, 550);
	};

	const handleApplyPromo = (e: React.FormEvent) => {
		e.preventDefault();
		setPromoError(null);
		const raw = promoDraft.trim().toUpperCase();
		if (!raw) return;
		const rule = resolveActivePromo(settings, raw);
		if (!rule) {
			setPromoError("That promo code is invalid or inactive.");
			return;
		}
		setAppliedPromoCode(rule.code);
		setPromoDraft("");
	};

	const handleNextStep = () => {
		setFormError(null);
		setInvalid({});
		if (step === 1) {
			if (!name.trim()) {
				triggerShake("Please enter your full name.", { name: true });
				return;
			}
			if (phone.trim().length < 5) {
				triggerShake("Please enter a valid WhatsApp / phone number.", { phone: true });
				return;
			}
			setStep(2);
			return;
		}
		if (step === 2) {
			if (fulfillment === "delivery" && !street.trim() && !driverLocation) {
				triggerShake("Enter your street/area or pin your GPS location for the rider.", {
					street: true,
				});
				return;
			}
			setStep(3);
		}
	};

	const captureGps = () => {
		setGpsError(null);
		if (typeof navigator === "undefined" || !navigator.geolocation) {
			setGpsError("GPS is not supported in this browser. Paste a Google Maps link below.");
			return;
		}
		setGpsLoading(true);
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				const lat = pos.coords.latitude;
				const lng = pos.coords.longitude;
				setDriverLocation({
					lat,
					lng,
					accuracy: Math.round(pos.coords.accuracy),
					mapsUrl: googleMapsUrl(lat, lng),
					capturedAt: new Date().toISOString(),
				});
				setGpsLoading(false);
			},
			() => {
				setGpsLoading(false);
				setGpsError("Could not read GPS. Paste a Google Maps link or coordinates below.");
			},
			{ enableHighAccuracy: true, timeout: 10000 },
		);
	};

	const applyManualLocation = () => {
		const raw = manualCoords.trim();
		if (!raw) return;
		if (raw.startsWith("http://") || raw.startsWith("https://")) {
			setDriverLocation({
				lat: 0,
				lng: 0,
				mapsUrl: raw,
				capturedAt: new Date().toISOString(),
			});
			setGpsError(null);
			return;
		}
		const match = raw.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
		if (match) {
			const lat = Number(match[1]);
			const lng = Number(match[2]);
			setDriverLocation({
				lat,
				lng,
				mapsUrl: googleMapsUrl(lat, lng),
				capturedAt: new Date().toISOString(),
			});
			setGpsError(null);
			return;
		}
		setGpsError("Enter coordinates like 0.3136, 32.5811 or a Google Maps URL.");
	};

	const handlePlaceOrder = async () => {
		if (!shown || shown.length === 0) {
			triggerShake("Your bag is empty.");
			return;
		}
		setFormError(null);
		setSubmitting(true);

		const normalizedItems = shown.map((line) => {
			const total = lineTotal(line);
			return {
				...line,
				shown: total ? { units: Math.round(total.units / Math.max(1, line.quantity)), money: UGX } : undefined,
			};
		});

		const combinedNote = notes.trim();

		const order: CustomOrderRecord = {
			id: createOrderId(),
			createdAt: new Date().toISOString(),
			status: "pending",
			customer: {
				name: name.trim(),
				email: email.trim(),
				phone: phone.trim(),
			},
			fulfillment,
			...(fulfillment === "delivery" || combinedNote
				? {
						deliveryAddress: {
							street: fulfillment === "delivery" ? street.trim() || "Pinned GPS location" : VICTORY_PROFILE.address,
							city: city.trim(),
							landmark: landmark.trim() || undefined,
							notes: combinedNote || undefined,
						},
						...(fulfillment === "delivery" && driverLocation ? { driverLocation } : {}),
					}
				: {}),
			payment: {
				method: "cash",
				label: "WhatsApp Order",
				totalUnits: finalUnits,
				currency: "ugx",
				promoCode: matchedPromo ? matchedPromo.code : undefined,
			},
			items: normalizedItems,
		};

		const waMessage = buildWhatsAppOrderMessage(
			order,
			moneyMeta,
			subtotalUnits,
			discountUnits,
		);
		const waUrl = buildWhatsAppUrl(waMessage);

		const saved = await submitCustomOrder(order);
		clearCart();
		if (typeof window !== "undefined") {
			try {
				window.localStorage.setItem(
					"victory_pending_review",
					JSON.stringify({ orderId: saved.id, orderedAt: Date.now() }),
				);
			} catch {
				// ignore storage quota
			}
		}
		setSubmitting(false);
		setModalOpen(false);
		setConfirmedState({ order: saved, waMessage, waUrl });

		try {
			launchExternalHref(waUrl);
		} catch {
			// Fallback link remains prominent on confirmation screen
		}
	};

	if (confirmedState) {
		const { order: confirmedOrder, waMessage, waUrl } = confirmedState;
		return (
			<div className="pc">
				<style>{CSS}</style>
				<div className="pc-top">
					<Link to="/">{storeLabel}</Link>
					<Link to="/" className="pc-back-link">
						Back to store
					</Link>
				</div>
				<div className="pc-done">
					<h1>Order Ready — {confirmedOrder.id}</h1>
					<p style={{ margin: 0, color: "#444", lineHeight: 1.5 }}>
						Thank you, {confirmedOrder.customer.name}. Your order summary and{" "}
						{confirmedOrder.fulfillment === "delivery"
							? "delivery details"
							: "store pickup details"}{" "}
						are ready to send to Victory Sports Hub ({VICTORY_PROFILE.whatsappDisplay}).
					</p>

					<div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
						<a
							href={waUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="pc-wa-btn"
							onClick={() => {
								try {
									window.localStorage.setItem(
										"victory_pending_review",
										JSON.stringify({
											orderId: confirmedOrder.id,
											orderedAt: Date.now(),
											sentOnWhatsAppAt: Date.now(),
										}),
									);
								} catch {
									// ignore
								}
							}}
						>
							Open WhatsApp &amp; Send Order →
						</a>
						<button
							type="button"
							className="pc-gps-btn"
							style={{ background: "#fff", color: "#111", height: 48 }}
							onClick={() => {
								void navigator.clipboard?.writeText(waMessage).then(() => {
									setCopied(true);
									window.setTimeout(() => setCopied(false), 2200);
								});
							}}
						>
							{copied ? "Copied message ✓" : "Copy Order Message"}
						</button>
					</div>

					<div className="pc-done-box">
						<strong>
							Fulfillment:{" "}
							{confirmedOrder.fulfillment === "delivery"
								? "Driver Delivery"
								: `Store Pickup (${VICTORY_PROFILE.address})`}
						</strong>
						<span>Contact: {confirmedOrder.customer.phone}</span>
						<span>Total: {money(confirmedOrder.payment.totalUnits, moneyMeta)}</span>
						{confirmedOrder.driverLocation ? (
							<a
								href={confirmedOrder.driverLocation.mapsUrl}
								target="_blank"
								rel="noreferrer"
								className="pc-gps-link"
							>
								Driver Google Maps Link: {confirmedOrder.driverLocation.mapsUrl} ↗
							</a>
						) : null}
					</div>

					<pre className="pc-wa-preview">{waMessage}</pre>

					<div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
						<Link to="/" className="pc-gps-btn">
							Continue shopping
						</Link>
						<Link
							to="/track"
							className="pc-gps-btn"
							style={{ background: "#fff", color: "#111" }}
						>
							Track your order
						</Link>
					</div>
				</div>
			</div>
		);
	}

	const stepMeta = STEP_LABELS[step];

	return (
		<div className="pc">
			<style>{CSS}</style>
			<div className="pc-top">
				<Link to="/">{storeLabel}</Link>
				<Link to="/" className="pc-back-link">
					Back to store
				</Link>
			</div>

			<main className="pc-stage" aria-label="Order summary">
				<div className="pc-summary-card">
					{shown.length === 0 ? (
						<p className="pc-empty">
							Your bag is empty. <Link to="/">Back to the store</Link>
						</p>
					) : (
						<>
							<div className="pc-sum-head">
								<h1>Order Summary</h1>
								<span className="pc-sum-count">
									{count} item{count === 1 ? "" : "s"}
								</span>
							</div>

							{shown.map((line, index) => {
								const total = totals[index];
								return (
									<div key={line.planId} className="pc-line">
										<span
											className="pc-photo"
											style={line.image ? { backgroundImage: `url(${JSON.stringify(line.image)})` } : undefined}
										>
											<span className="pc-qty">{line.quantity}</span>
										</span>
										<div style={{ minWidth: 0 }}>
											<strong style={{ display: "block" }}>{line.title}</strong>
											{line.detail ? <span className="pc-detail">{line.detail}</span> : null}
										</div>
										<span className="pc-price">
											{total ? money(total.units, total.money) : ""}
										</span>
									</div>
								);
							})}

							{promosEnabled ? (
								matchedPromo ? (
									<div className="pc-promo-chip">
										<span>
											✓ Promo <strong>{matchedPromo.code}</strong> ({matchedPromo.percent}% off)
										</span>
										<button
											type="button"
											className="pc-promo-remove"
											onClick={() => setAppliedPromoCode("")}
										>
											Remove
										</button>
									</div>
								) : (
									<form className="pc-promo-bar" onSubmit={handleApplyPromo}>
										<input
											className="pc-field"
											placeholder="Have a promo code?"
											value={promoDraft}
											onChange={(e) => {
												setPromoDraft(e.target.value.toUpperCase());
												setPromoError(null);
											}}
										/>
										<button type="submit" className="pc-promo-apply">
											Apply
										</button>
									</form>
								)
							) : null}
							{promoError ? <p className="pc-err" style={{ marginTop: 6 }}>{promoError}</p> : null}

							<div className="pc-totals">
								<p>
									<span>
										Subtotal · {count} item{count === 1 ? "" : "s"}
									</span>
									<span>{money(subtotalUnits, moneyMeta)}</span>
								</p>
								{matchedPromo && discountUnits > 0 ? (
									<p style={{ color: "#145938" }}>
										<span>Promo ({matchedPromo.code} · {matchedPromo.percent}%)</span>
										<span>-{money(discountUnits, moneyMeta)}</span>
									</p>
								) : null}
								<p>
									<span>{fulfillment === "delivery" ? "Driver Delivery" : "Store Pickup"}</span>
									<span>Arranged on WhatsApp</span>
								</p>
								<p className="pc-total">
									<span>Total</span>
									<span>{money(finalUnits, moneyMeta)}</span>
								</p>
							</div>

							<button
								type="button"
								className="pc-next-btn"
								onClick={handleStartCheckoutModal}
								disabled={openingLoader}
							>
								{openingLoader ? "Loading…" : "Next →"}
							</button>
							<p className="pc-note">
								You will confirm your contact and pickup or delivery in a quick popup.
							</p>
						</>
					)}
				</div>
			</main>

			{mounted && openingLoader
				? createPortal(
						<div className="pc-overlay" role="status" aria-live="polite">
							<div className="pc-loader-box">
								<div className="pc-spinner" aria-hidden="true" />
								<span className="pc-loader-text">Loading checkout…</span>
							</div>
						</div>,
						document.body,
					)
				: null}

			{mounted && modalOpen
				? createPortal(
						<div
							className="pc-overlay"
							role="presentation"
							onMouseDown={(e) => {
								if (e.target === e.currentTarget && !submitting) {
									setModalOpen(false);
								}
							}}
						>
							<div
								className={`pc-modal${shaking ? " pc-shake" : ""}`}
								role="dialog"
								aria-modal="true"
								aria-label={stepMeta.title}
							>
								<div className="pc-modal-head">
									<div>
										<h2>{stepMeta.title}</h2>
										<p className="pc-modal-sub">
											Step {step} of 3 · {stepMeta.subtitle}
										</p>
									</div>
									<button
										type="button"
										className="pc-modal-close"
										aria-label="Close checkout popup"
										onClick={() => !submitting && setModalOpen(false)}
									>
										×
									</button>
								</div>

								<div className="pc-progress" aria-hidden="true">
									{[1, 2, 3].map((idx) => (
										<span
											key={idx}
											className={`pc-prog-seg${idx <= step ? " is-done" : ""}`}
										/>
									))}
								</div>

								<div className="pc-modal-body">
									{step === 1 ? (
										<>
											<div>
												<label className="pc-label" htmlFor="ck-name">Full Name *</label>
												<input
													id="ck-name"
													className={`pc-field${invalid.name ? " is-err" : ""}`}
													placeholder="Enter your full name"
													value={name}
													onChange={(e) => {
														setName(e.target.value);
														setInvalid((prev) => ({ ...prev, name: false }));
														setFormError(null);
													}}
													autoFocus
												/>
											</div>
											<div>
												<label className="pc-label" htmlFor="ck-phone">WhatsApp / Phone Number *</label>
												<input
													id="ck-phone"
													type="tel"
													className={`pc-field${invalid.phone ? " is-err" : ""}`}
													placeholder="+256 7XX XXX XXX"
													value={phone}
													onChange={(e) => {
														setPhone(e.target.value);
														setInvalid((prev) => ({ ...prev, phone: false }));
														setFormError(null);
													}}
												/>
											</div>
											<div>
												<label className="pc-label" htmlFor="ck-email">Email (optional)</label>
												<input
													id="ck-email"
													type="email"
													className="pc-field"
													placeholder="you@example.com"
													value={email}
													onChange={(e) => setEmail(e.target.value)}
												/>
											</div>
										</>
									) : null}

									{step === 2 ? (
										<>
											<div className="pc-seg" role="group" aria-label="Fulfillment option">
												<button
													type="button"
													className="pc-choice"
													aria-pressed={fulfillment === "delivery"}
													onClick={() => {
														setFulfillment("delivery");
														setFormError(null);
													}}
												>
													<strong>Driver Delivery</strong>
													<span>Rider delivers to you</span>
												</button>
												<button
													type="button"
													className="pc-choice"
													aria-pressed={fulfillment === "pickup"}
													onClick={() => {
														setFulfillment("pickup");
														setFormError(null);
													}}
												>
													<strong>Shop Pickup</strong>
													<span>Arua Park Plaza A2-144</span>
												</button>
											</div>

											{fulfillment === "delivery" ? (
												<>
													<div>
														<label className="pc-label" htmlFor="ck-street">Street / Area / Building *</label>
														<input
															id="ck-street"
															className={`pc-field${invalid.street ? " is-err" : ""}`}
															placeholder="e.g. Ntinda, Plot 12"
															value={street}
															onChange={(e) => {
																setStreet(e.target.value);
																setInvalid((prev) => ({ ...prev, street: false }));
																setFormError(null);
															}}
														/>
													</div>
													<div className="pc-row">
														<div>
															<label className="pc-label" htmlFor="ck-city">City / Area</label>
															<input
																id="ck-city"
																className="pc-field"
																value={city}
																onChange={(e) => setCity(e.target.value)}
															/>
														</div>
														<div>
															<label className="pc-label" htmlFor="ck-landmark">Nearest Landmark</label>
															<input
																id="ck-landmark"
																className="pc-field"
																placeholder="e.g. Total Station"
																value={landmark}
																onChange={(e) => setLandmark(e.target.value)}
															/>
														</div>
													</div>
													<div className="pc-gps-box">
														<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
															<strong style={{ fontSize: 12.5 }}>Pin GPS (optional)</strong>
															<button
																type="button"
																className="pc-gps-btn"
																disabled={gpsLoading}
																onClick={captureGps}
															>
																{gpsLoading
																	? "Locating…"
																	: driverLocation
																		? "Refresh Pin"
																		: "Share My GPS"}
															</button>
														</div>
														{driverLocation ? (
															<a
																href={driverLocation.mapsUrl}
																target="_blank"
																rel="noreferrer"
																className="pc-gps-link"
															>
																{driverLocation.mapsUrl} ↗
															</a>
														) : (
															<div style={{ display: "flex", gap: 6 }}>
																<input
																	className="pc-field"
																	style={{ height: 36, fontSize: 12.5 }}
																	placeholder="Or paste Maps link / lat,lng"
																	value={manualCoords}
																	onChange={(e) => setManualCoords(e.target.value)}
																/>
																<button
																	type="button"
																	className="pc-gps-btn"
																	style={{ height: 36, background: "#fff", color: "#111" }}
																	onClick={applyManualLocation}
																>
																	Pin
																</button>
															</div>
														)}
														{gpsError ? <p className="pc-err">{gpsError}</p> : null}
													</div>
													<div>
														<label className="pc-label" htmlFor="ck-notes">Delivery Note for Rider (optional)</label>
														<input
															id="ck-notes"
															className="pc-field"
															placeholder="Gate code or timing…"
															value={notes}
															onChange={(e) => setNotes(e.target.value)}
														/>
													</div>
												</>
											) : (
												<div className="pc-gps-box">
													<strong style={{ fontSize: 13.5 }}>In-Store Pickup Counter</strong>
													<span style={{ fontSize: 13, color: "#555", lineHeight: 1.45 }}>
														{VICTORY_PROFILE.address} · {VICTORY_PROFILE.hours}. We message your WhatsApp when your order is ready.
													</span>
												</div>
											)}
										</>
									) : null}

									{step === 3 ? (
										<div className="pc-review-box">
											<div className="pc-review-row">
												<span>Items</span>
												<strong>{count} item{count === 1 ? "" : "s"}</strong>
											</div>
											{shown.some((line) => Boolean(line.customSpec)) ? (
												<div className="pc-review-row">
													<span>Included Specs</span>
													<strong>
														{shown
															.filter((line) => Boolean(line.customSpec))
															.map((line) => line.detail || line.title)
															.join("; ")}
													</strong>
												</div>
											) : null}
											<div className="pc-review-row">
												<span>Contact</span>
												<strong>{name} · {phone}</strong>
											</div>
											<div className="pc-review-row">
												<span>Fulfillment</span>
												<strong>
													{fulfillment === "delivery"
														? `Delivery (${street.trim() || "GPS Pinned"})`
														: "Store Pickup"}
												</strong>
											</div>
											{notes.trim() ? (
												<div className="pc-review-row">
													<span>Delivery Note</span>
													<strong>{notes.trim()}</strong>
												</div>
											) : null}
											{matchedPromo && discountUnits > 0 ? (
												<div className="pc-review-row" style={{ color: "#145938" }}>
													<span>Promo ({matchedPromo.code})</span>
													<strong style={{ color: "#145938" }}>
														-{money(discountUnits, moneyMeta)}
													</strong>
												</div>
											) : null}
											<div
												className="pc-review-row"
												style={{ borderTop: "1px solid #e2ddd4", paddingTop: 8, marginTop: 2, fontSize: 16 }}
											>
												<span>Total</span>
												<strong>{money(finalUnits, moneyMeta)}</strong>
											</div>
										</div>
									) : null}

									{formError ? <p className="pc-err" role="alert">{formError}</p> : null}
								</div>

								<div className="pc-modal-foot">
									<button
										type="button"
										className="pc-btn-sec"
										disabled={submitting}
										onClick={() => {
											setFormError(null);
											setInvalid({});
											if (step === 1) setModalOpen(false);
											else setStep((step - 1) as CheckoutStep);
										}}
									>
										{step === 1 ? "Cancel" : "← Back"}
									</button>

									<div style={{ display: "flex", gap: 8 }}>
										{step < 3 ? (
											<button
												type="button"
												className="pc-btn-pri"
												onClick={handleNextStep}
											>
												Next →
											</button>
										) : (
											<button
												type="button"
												className="pc-btn-wa"
												disabled={submitting}
												onClick={() => void handlePlaceOrder()}
											>
												{submitting ? "Placing Order…" : "Order on WhatsApp →"}
											</button>
										)}
									</div>
								</div>
							</div>
						</div>,
						document.body,
					)
				: null}
		</div>
	);
}
