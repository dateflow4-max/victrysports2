import { Link, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
import { trackStoreMetric } from "../../shop/firestore-store";
import { devCatalogItems, UGX } from "../../shop/dev-catalog";
import { listAllShoes } from "../../shop/footwear-catalog";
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
	customNote?: string,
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
		lines.push("*Logo / Badge Attachment Reminder:* Please drop your uploaded image(s) in this WhatsApp chat right after sending.");
	}

	if (customNote?.trim()) {
		lines.push("");
		lines.push(`*Post-Purchase Customization / Sizing Note*`);
		lines.push(customNote.trim());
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
		if (order.deliveryAddress?.notes) lines.push(`Driver Note: ${order.deliveryAddress.notes}`);
		if (order.driverLocation?.mapsUrl) {
			lines.push(`Pinned Location: ${order.driverLocation.mapsUrl}`);
		}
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

const CSS = `
.pc { min-height: 100vh; background: #fff; color: #111; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
.pc-top { display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; border-bottom: 1px solid #e6e2dc; font-family: ${NAV_FONT}; font-size: 20px; font-weight: 700; }
.pc-top a { color: inherit; text-decoration: none; }
.pc-back-link { font-size: 13px; font-weight: 500; text-decoration: underline !important; }
.pc-grid { display: grid; grid-template-columns: 1fr; }
@media (min-width: 920px) { .pc-grid { grid-template-columns: 1.15fr 0.85fr; min-height: calc(100vh - 61px); } }
.pc-form { padding: 28px 20px 64px; }
.pc-form-in, .pc-sum-in { max-width: 520px; margin: 0 auto; }
@media (min-width: 920px) { .pc-form-in { margin: 0 40px 0 auto; } .pc-sum-in { margin: 0 auto 0 40px; } }
.pc h2 { margin: 0 0 10px; font-size: 17px; font-weight: 700; }
.pc h2 ~ h2, .pc-sec + .pc-sec { margin-top: 24px; }
.pc-field { width: 100%; height: 46px; margin: 0 0 10px; padding: 0 14px; border: 1px solid #d5d0c8; border-radius: 8px; background: #fff; color: #111; font: inherit; font-size: 14px; box-sizing: border-box; }
.pc-field:focus { outline: 2px solid #2236ff; outline-offset: 1px; }
.pc-textarea { width: 100%; min-height: 70px; margin: 0 0 10px; padding: 10px 14px; border: 1px solid #d5d0c8; border-radius: 8px; background: #fff; color: #111; font: inherit; font-size: 14px; box-sizing: border-box; resize: vertical; }
.pc-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pc-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
.pc-choice { display: flex; flex-direction: column; gap: 2px; padding: 12px 14px; border: 1px solid #d5d0c8; border-radius: 8px; background: #fff; text-align: left; cursor: pointer; font: inherit; }
.pc-choice[aria-pressed="true"] { border-color: #2236ff; background: #f4f6ff; box-shadow: 0 0 0 1px #2236ff; }
.pc-choice strong { font-size: 14px; }
.pc-choice span { font-size: 12px; color: #666; }

.pc-gps-box { padding: 14px; border: 1px solid #d5d0c8; border-radius: 8px; background: #faf9f6; margin-bottom: 12px; display: grid; gap: 8px; }
.pc-gps-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 42px; padding: 0 16px; border: 1px solid #111; border-radius: 8px; background: #111; color: #fff; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; text-decoration: none; }
.pc-gps-btn:disabled { opacity: 0.6; cursor: wait; }
.pc-gps-link { font-size: 13px; color: #2236ff; font-weight: 600; text-decoration: underline; word-break: break-all; }
.pc-err { margin: 6px 0 0; font-size: 13px; color: #b3261e; font-weight: 500; }

.pc-pay { width: 100%; height: 52px; margin-top: 16px; border: 0; border-radius: 999px; background: #128c4e; color: #fff; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
.pc-pay:hover { background: #0f7440; }
.pc-pay:disabled { opacity: 0.6; cursor: not-allowed; }
.pc-note { margin: 10px 0 0; color: #666; font-size: 12px; text-align: center; line-height: 1.45; }

.pc-wa-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; padding: 0 22px; border: 0; border-radius: 999px; background: #128c4e; color: #fff !important; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; text-decoration: none; }
.pc-wa-btn:hover { background: #0f7440; }
.pc-wa-preview { margin: 0; padding: 14px; border-radius: 8px; background: #faf9f6; border: 1px solid #e6e2dc; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; max-height: 220px; overflow-y: auto; }

.pc-sum { order: -1; padding: 28px 20px; background: #f5f3ef; border-bottom: 1px solid #e6e2dc; }
@media (min-width: 920px) { .pc-sum { order: 0; border-bottom: 0; border-left: 1px solid #e6e2dc; } }
.pc-line { display: grid; grid-template-columns: 56px 1fr auto; gap: 12px; align-items: start; margin-bottom: 14px; font-size: 14px; }
.pc-photo { position: relative; width: 56px; height: 56px; border-radius: 8px; border: 1px solid #e2e2e2; background: #fff center / contain no-repeat; }
.pc-qty { position: absolute; top: -8px; right: -8px; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 10px; background: #111; color: #fff; font-size: 12px; line-height: 20px; text-align: center; }
.pc-detail { display: block; font-size: 12px; color: #555; margin-top: 2px; line-height: 1.4; }
.pc-totals { margin-top: 18px; padding-top: 14px; border-top: 1px solid #e2e2e2; font-size: 14px; }
.pc-totals p { display: flex; justify-content: space-between; margin: 0 0 8px; font-variant-numeric: tabular-nums; }
.pc-total { font-size: 18px; font-weight: 700; }
.pc-empty { font-size: 14px; }

.pc-done { max-width: 640px; margin: 40px auto; padding: 28px; border: 1px solid #e6e2dc; border-radius: 12px; background: #fff; display: grid; gap: 16px; }
.pc-done h1 { margin: 0; font-size: 26px; font-weight: 800; }
.pc-done-box { padding: 16px; border-radius: 8px; background: #f5f3ef; display: grid; gap: 6px; font-size: 14px; }
@media (max-width: 560px) {
	.pc-top { padding: 14px 16px; font-size: 18px; }
	.pc-form { padding: 20px 16px 48px; }
	.pc-sum { padding: 20px 16px; }
	.pc-row, .pc-seg { grid-template-columns: 1fr; }
	.pc-field, .pc-textarea { font-size: 16px; }
	.pc-done { margin: 20px 14px; padding: 20px; }
}
`;

export function PreviewCheckout() {
	const { planId } = useParams({ strict: false }) as { planId?: string };
	const search = useSearch({ strict: false }) as { items?: string; quantity?: number };
	const lines = useCartStore((state) => state.lines);
	const clearCart = useCartStore((state) => state.clear);

	const shown = resolveCheckoutLines(planId, lines, search.items);
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [phone, setPhone] = useState("");
	const [fulfillment, setFulfillment] = useState<FulfillmentMethod>("delivery");
	const [street, setStreet] = useState("");
	const [city, setCity] = useState("Kampala");
	const [landmark, setLandmark] = useState("");
	const [notes, setNotes] = useState("");
	const [driverLocation, setDriverLocation] = useState<DriverLocation | null>(null);
	const [gpsLoading, setGpsLoading] = useState(false);
	const [gpsError, setGpsError] = useState<string | null>(null);
	const [manualCoords, setManualCoords] = useState("");

	const [customNote, setCustomNote] = useState("");
	const [promoCode, setPromoCode] = useState("");
	const [formError, setFormError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [confirmedState, setConfirmedState] = useState<{
		order: CustomOrderRecord;
		waMessage: string;
		waUrl: string;
	} | null>(null);
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!useCartStore.persist.hasHydrated()) {
			void useCartStore.persist.rehydrate();
		}
		void trackStoreMetric("checkouts");
	}, []);

	const storeLabel = storeName("Victory Sports");
	const totals = (shown ?? []).map(lineTotal);
	const subtotalUnits = totals.reduce((sum, total) => sum + (total?.units ?? 0), 0);
	const hasWelcome10 = promoCode.trim().toUpperCase() === "WELCOME10";
	const discountUnits = hasWelcome10 ? Math.round(subtotalUnits * 0.1) : 0;
	const finalUnits = Math.max(0, subtotalUnits - discountUnits);
	const moneyMeta = UGX;
	const count = (shown ?? []).reduce((sum, line) => sum + line.quantity, 0);

	const captureGps = () => {
		setGpsError(null);
		if (typeof navigator === "undefined" || !navigator.geolocation) {
			setGpsError("GPS is not supported in this browser. Paste a Google Maps link or coordinates below.");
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
				setGpsError("Could not read browser GPS (permission denied or blocked). You can paste a Google Maps link or lat,lng below.");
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
		setGpsError("Enter coordinates like 0.3136, 32.5811 or a full Google Maps URL.");
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setFormError(null);
		if (!shown || shown.length === 0) {
			setFormError("Your bag is empty.");
			return;
		}
		if (!name.trim() || phone.trim().length < 5) {
			setFormError("Please enter your full name and a valid WhatsApp / phone number.");
			return;
		}
		if (fulfillment === "delivery" && !street.trim() && !driverLocation) {
			setFormError("Please enter a delivery street/area or share your GPS location for the driver.");
			return;
		}

		setSubmitting(true);
		const normalizedItems = shown.map((line) => {
			const total = lineTotal(line);
			return {
				...line,
				shown: total ? { units: Math.round(total.units / Math.max(1, line.quantity)), money: UGX } : undefined,
			};
		});

		const combinedNote = [notes.trim(), customNote.trim() ? `Print/Custom: ${customNote.trim()}` : ""]
			.filter(Boolean)
			.join(" | ");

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
				promoCode: hasWelcome10 ? "WELCOME10" : undefined,
			},
			items: normalizedItems,
		};

		const waMessage = buildWhatsAppOrderMessage(order, moneyMeta, subtotalUnits, discountUnits, customNote);
		const waUrl = buildWhatsAppUrl(waMessage);

		// Persist to Firebase BEFORE opening WhatsApp so mobile tab switching never interrupts saving
		const saved = await submitCustomOrder(order);
		clearCart();
		setSubmitting(false);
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
					<h1>Send Order on WhatsApp — {confirmedOrder.id}</h1>
					<p style={{ margin: 0, color: "#444", lineHeight: 1.5 }}>
						Thank you, {confirmedOrder.customer.name}. Your order summary and{" "}
						{confirmedOrder.fulfillment === "delivery"
							? "delivery address & GPS pin"
							: "store pickup details"}{" "}
						are formatted and ready to send to Victory Sports Hub ({VICTORY_PROFILE.whatsappDisplay}).
					</p>

					<div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
						<a
							href={waUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="pc-wa-btn"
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

	return (
		<div className="pc">
			<style>{CSS}</style>
			<div className="pc-top">
				<Link to="/">{storeLabel}</Link>
				<Link to="/" className="pc-back-link">
					Back to store
				</Link>
			</div>
			<div className="pc-grid">
				<section className="pc-form" aria-label="Checkout">
					<form className="pc-form-in" onSubmit={handleSubmit}>
						<div className="pc-sec">
							<h2>1. Contact details</h2>
							<input
								className="pc-field"
								required
								placeholder="Full name *"
								value={name}
								onChange={(e) => setName(e.target.value)}
							/>
							<div className="pc-row">
								<input
									className="pc-field"
									required
									type="tel"
									placeholder="Phone / WhatsApp *"
									value={phone}
									onChange={(e) => setPhone(e.target.value)}
								/>
								<input
									className="pc-field"
									type="email"
									placeholder="Email (optional)"
									value={email}
									onChange={(e) => setEmail(e.target.value)}
								/>
							</div>
						</div>

						<div className="pc-sec">
							<h2>2. Pickup or Driver Delivery</h2>
							<div className="pc-seg" role="group" aria-label="Fulfillment option">
								<button
									type="button"
									className="pc-choice"
									aria-pressed={fulfillment === "delivery"}
									onClick={() => setFulfillment("delivery")}
								>
									<strong>Deliver to my location</strong>
									<span>Include GPS pin in WhatsApp order</span>
								</button>
								<button
									type="button"
									className="pc-choice"
									aria-pressed={fulfillment === "pickup"}
									onClick={() => setFulfillment("pickup")}
								>
									<strong>Pick up in store</strong>
									<span>Arua Park Plaza A2-144, Kampala</span>
								</button>
							</div>

							{fulfillment === "delivery" ? (
								<>
									<div className="pc-gps-box">
										<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
											<strong style={{ fontSize: 13 }}>Allow rider to locate you</strong>
											<button
												type="button"
												className="pc-gps-btn"
												disabled={gpsLoading}
												onClick={captureGps}
											>
												{gpsLoading
													? "Locating..."
													: driverLocation
														? "Refresh GPS Location"
														: "Share My GPS Location"}
											</button>
										</div>
										{driverLocation ? (
											<div>
												<div style={{ fontSize: 12, color: "#145938", fontWeight: 600 }}>
													Location pinned — attached automatically to your WhatsApp order:
												</div>
												<a
													href={driverLocation.mapsUrl}
													target="_blank"
													rel="noreferrer"
													className="pc-gps-link"
												>
													{driverLocation.mapsUrl} ↗
												</a>
											</div>
										) : (
											<div style={{ display: "flex", gap: 8 }}>
												<input
													className="pc-field"
													style={{ marginBottom: 0, height: 38, fontSize: 13 }}
													placeholder="Or paste Google Maps link / lat,lng"
													value={manualCoords}
													onChange={(e) => setManualCoords(e.target.value)}
												/>
												<button
													type="button"
													className="pc-gps-btn"
													style={{ height: 38, background: "#fff", color: "#111" }}
													onClick={applyManualLocation}
												>
													Attach Pin
												</button>
											</div>
										)}
										{gpsError ? <p className="pc-err">{gpsError}</p> : null}
									</div>

									<input
										className="pc-field"
										placeholder="Street / Neighborhood / Building"
										value={street}
										onChange={(e) => setStreet(e.target.value)}
									/>
									<div className="pc-row">
										<input
											className="pc-field"
											placeholder="City / Area"
											value={city}
											onChange={(e) => setCity(e.target.value)}
										/>
										<input
											className="pc-field"
											placeholder="Nearest landmark"
											value={landmark}
											onChange={(e) => setLandmark(e.target.value)}
										/>
									</div>
									<textarea
										className="pc-textarea"
										placeholder="Gate code or note for the delivery rider..."
										value={notes}
										onChange={(e) => setNotes(e.target.value)}
									/>
								</>
							) : (
								<div className="pc-gps-box">
									<strong style={{ fontSize: 13 }}>In-Store Pickup Counter</strong>
									<span style={{ fontSize: 13, color: "#555" }}>
										{VICTORY_PROFILE.address} · {VICTORY_PROFILE.hours}. We message your WhatsApp ({phone || VICTORY_PROFILE.phone}) as soon as your items are ready.
									</span>
								</div>
							)}
						</div>

						<div className="pc-sec">
							<h2>3. Customization &amp; Promo Code</h2>
							<textarea
								className="pc-textarea"
								placeholder="Optional post-purchase print note (e.g. Back Name & Number to press after order confirmation)"
								value={customNote}
								onChange={(e) => setCustomNote(e.target.value)}
							/>
							<input
								className="pc-field"
								placeholder="Promo code (e.g. WELCOME10)"
								value={promoCode}
								onChange={(e) => setPromoCode(e.target.value)}
							/>
						</div>

						{formError ? <p className="pc-err">{formError}</p> : null}

						<button type="submit" className="pc-pay" disabled={submitting}>
							{submitting
								? "Opening WhatsApp..."
								: `Send Order on WhatsApp · ${money(finalUnits, moneyMeta)}`}
						</button>
						<p className="pc-note">
							Opens WhatsApp ({VICTORY_PROFILE.phone}) with your items, UGX total, and pinned delivery location ready to send.
						</p>
					</form>
				</section>

				<section className="pc-sum" aria-label="Order summary">
					<div className="pc-sum-in">
						{shown.length === 0 ? (
							<p className="pc-empty">
								Your bag is empty. <Link to="/">Back to the store</Link>
							</p>
						) : (
							<>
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
											<div>
												<strong style={{ display: "block" }}>{line.title}</strong>
												{line.detail ? <span className="pc-detail">{line.detail}</span> : null}
											</div>
											<span style={{ fontVariantNumeric: "tabular-nums" }}>
												{total ? money(total.units, total.money) : ""}
											</span>
										</div>
									);
								})}
								<div className="pc-totals">
									<p>
										<span>
											Subtotal · {count} item{count === 1 ? "" : "s"}
										</span>
										<span>{money(subtotalUnits, moneyMeta)}</span>
									</p>
									{discountUnits > 0 ? (
										<p style={{ color: "#145938" }}>
											<span>Promo (WELCOME10)</span>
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
							</>
						)}
					</div>
				</section>
			</div>
		</div>
	);
}
