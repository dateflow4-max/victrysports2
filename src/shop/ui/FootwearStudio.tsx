import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useCartStore } from "../../lib/cart";
import {
	BASE_SHOE_MODELS,
	CATEGORY_NAME,
	listAllShoes,
	type ShoeCategory,
	type ShoeModel,
} from "../footwear-catalog";
import { triggerFlyToBag } from "./bag-motion";

export type { ShoeCategory, ShoeModel };
export const SHOE_MODELS: ShoeModel[] = BASE_SHOE_MODELS;

const SHOE_SIZES = ["US 6", "US 7", "US 8", "US 8.5", "US 9", "US 9.5", "US 10", "US 10.5", "US 11", "US 12", "US 13"];

const FW_STYLES = `
.fw-page {
	max-width: 980px;
	margin: 0 auto;
	padding: 12px var(--pad) 28px;
	min-height: calc(100svh - 120px);
	display: flex;
	flex-direction: column;
	justify-content: center;
	gap: 12px;
}
.fw-head-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
}
.fw-back-link {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	height: 32px;
	padding: 0;
	border: 0;
	background: transparent;
	font-size: 13.5px;
	font-weight: 500;
	color: var(--ink);
	cursor: pointer;
	transition: color .2s ease;
}
.fw-back-link:hover { color: var(--accent); }
.fw-counter {
	font-size: 12.5px;
	color: var(--muted);
	font-variant-numeric: tabular-nums;
	letter-spacing: .04em;
}

.fw-showcase {
	display: flex;
	flex-direction: column;
	gap: 12px;
	width: 100%;
	min-width: 0;
}

/* Main Hero Stage */
.fw-stage-card {
	position: relative;
	border-radius: 18px;
	background: radial-gradient(circle at 50% 45%, rgba(16, 185, 129, 0.09) 0%, rgba(245, 158, 11, 0.05) 38%, var(--soft) 80%);
	padding: 20px 20px 22px;
	height: clamp(290px, 50svh, 460px);
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: space-between;
	overflow: hidden;
	touch-action: pan-y;
	cursor: pointer;
	user-select: none;
}
.fw-stage-card:active { cursor: grabbing; }

.fw-stage-nav {
	position: absolute;
	top: 50%;
	left: 14px;
	right: 14px;
	transform: translateY(-50%);
	display: flex;
	justify-content: space-between;
	pointer-events: none;
	z-index: 4;
}
.fw-nav-btn {
	pointer-events: auto;
	width: 38px;
	height: 38px;
	border-radius: 50%;
	border: 1px solid var(--line);
	background: rgba(255, 255, 255, 0.94);
	color: var(--ink);
	display: grid;
	place-items: center;
	cursor: pointer;
	transition: background .2s ease, color .2s ease, border-color .2s ease, transform .2s ease;
	box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
}
.fw-nav-btn:hover {
	background: var(--ink);
	border-color: var(--ink);
	color: var(--paper);
	transform: scale(1.05);
}

.fw-hero-wrap {
	position: relative;
	width: 100%;
	flex: 1;
	min-height: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 12px 38px 8px;
	will-change: transform;
	animation: fw-enter .32s cubic-bezier(.16, 1, .3, 1) both;
}
@keyframes fw-enter {
	from { opacity: 0; transform: scale(.94) translateY(8px); }
	to { opacity: 1; transform: scale(1) translateY(0); }
}
.fw-hero-img {
	display: block;
	width: auto;
	height: auto;
	max-width: 100%;
	max-height: clamp(190px, 37svh, 330px);
	object-fit: contain;
	transition: filter .22s ease, transform .3s ease;
	pointer-events: none;
	user-select: none;
	-webkit-user-drag: none;
}
.fw-stage-card:hover .fw-hero-img { transform: scale(1.025); }

.fw-pedestal-bar {
	width: min(72%, 440px);
	height: 7px;
	border-radius: 999px;
	background: linear-gradient(90deg, rgba(18,18,18,0.06), rgba(18,18,18,0.28), rgba(18,18,18,0.06));
	box-shadow: 0 12px 28px 4px var(--pedestal-glow, rgba(16, 185, 129, 0.36)), 0 4px 16px rgba(245, 158, 11, 0.24);
	flex: none;
}

.fw-stage-color-wrap {
	position: absolute;
	top: 12px;
	right: 12px;
	z-index: 6;
	display: flex;
	flex-direction: column;
	align-items: flex-end;
	gap: 6px;
}
.fw-stage-color-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 5px;
	height: 32px;
	padding: 0 8px 0 6px;
	border: 1px solid rgba(18, 18, 18, 0.14);
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.94);
	backdrop-filter: blur(8px);
	-webkit-backdrop-filter: blur(8px);
	color: #121212 !important;
	font-size: 12px;
	font-weight: 700;
	cursor: pointer;
	box-shadow: 0 6px 18px rgba(0, 0, 0, 0.1);
	transition: transform .18s ease, border-color .18s ease, background .18s ease;
}
.fw-stage-color-btn:hover {
	transform: translateY(-1px);
	border-color: #121212;
	background: #ffffff;
}
.fw-stage-color-dot {
	width: 18px;
	height: 18px;
	border-radius: 50%;
	border: 1.5px solid rgba(255, 255, 255, 0.85);
	box-shadow: 0 0 0 1px rgba(18, 18, 18, 0.22);
	flex: none;
}
.fw-stage-color-cue {
	padding: 3px 9px;
	border-radius: 999px;
	background: #121212;
	color: #ffffff;
	font-size: 10.5px;
	font-weight: 600;
	box-shadow: 0 6px 14px rgba(0, 0, 0, 0.16);
	pointer-events: none;
	animation: fw-cue-float 2.4s ease-in-out infinite;
}
@keyframes fw-cue-float {
	0%, 100% { transform: translateY(0); }
	50% { transform: translateY(-2px); }
}

/* Compact Inline Action Bar Directly Below the Shoe Stage */
.fw-caption-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding: 6px 4px 2px;
}
.fw-caption-meta {
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 1px;
}
.fw-caption-name {
	font-size: 15px;
	font-weight: 800;
	letter-spacing: -.01em;
	color: var(--ink);
	text-transform: uppercase;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
.fw-caption-price {
	font-size: 13px;
	font-weight: 600;
	color: var(--muted);
	font-variant-numeric: tabular-nums;
}
.fw-buy-trigger {
	flex: none;
	height: 36px;
	padding: 0 22px;
	border: 0;
	border-radius: 999px;
	background: var(--accent);
	color: var(--accent-ink) !important;
	font-size: 13px;
	font-weight: 800;
	letter-spacing: .04em;
	text-transform: uppercase;
	cursor: pointer;
	transition: background .2s ease, transform .18s ease;
	box-shadow: 0 6px 16px rgba(34, 54, 255, 0.22);
}
.fw-buy-trigger:hover {
	background: var(--ink);
	transform: translateY(-1px);
}

/* Other Shoes Rail Directly Underneath */
.fw-model-rail {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
	gap: 8px;
}
.fw-model-thumb {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 5px;
	padding: 9px 6px 7px;
	border: 1px solid var(--line);
	border-radius: 12px;
	background: var(--paper);
	cursor: pointer;
	transition: border-color .2s ease, background .2s ease, transform .2s ease;
	min-width: 0;
}
.fw-model-thumb:hover {
	border-color: var(--ink);
	transform: translateY(-2px);
}
.fw-model-thumb[aria-pressed="true"] {
	border-color: var(--ink);
	background: var(--soft);
	box-shadow: inset 0 0 0 1px var(--ink);
}
.fw-model-thumb img {
	width: 100%;
	height: 46px;
	object-fit: contain;
	pointer-events: none;
}
.fw-model-thumb span {
	font-size: 11px;
	font-weight: 700;
	color: var(--ink);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	max-width: 100%;
}

/* Unified Quick-Buy Popup Modal */
.fw-modal-backdrop {
	position: fixed;
	inset: 0;
	z-index: 90;
	background: rgba(15, 18, 24, 0.58);
	backdrop-filter: blur(12px);
	-webkit-backdrop-filter: blur(12px);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 16px;
	animation: fw-fade .2s ease;
}
@keyframes fw-fade {
	from { opacity: 0; }
	to { opacity: 1; }
}
.fw-buy-modal {
	width: min(460px, 100%);
	max-height: min(90svh, 660px);
	display: flex;
	flex-direction: column;
	background: var(--paper, #ffffff);
	color: var(--ink, #121212);
	border: 1px solid rgba(18, 18, 18, 0.12);
	border-radius: 22px;
	box-shadow: 0 30px 76px rgba(0, 0, 0, 0.34);
	overflow: hidden;
	animation: fw-pop .24s cubic-bezier(.16, 1, .3, 1);
}
@keyframes fw-pop {
	from { opacity: 0; transform: translateY(14px) scale(0.97); }
	to { opacity: 1; transform: translateY(0) scale(1); }
}
.fw-modal-head {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 16px 18px 14px;
	border-bottom: 1px solid var(--line);
}
.fw-modal-thumb {
	width: 68px;
	height: 54px;
	border-radius: 12px;
	background: var(--soft);
	padding: 4px;
	object-fit: contain;
	flex: none;
}
.fw-modal-head-copy {
	flex: 1;
	min-width: 0;
}
.fw-kicker {
	margin: 0;
	font-size: 11px;
	font-weight: 700;
	letter-spacing: .08em;
	text-transform: uppercase;
	color: var(--muted);
}
.fw-title {
	margin: 2px 0 0;
	font-size: 19px;
	font-weight: 800;
	letter-spacing: -.02em;
	line-height: 1.08;
	text-transform: uppercase;
}
.fw-modal-close {
	width: 34px;
	height: 34px;
	border-radius: 50%;
	border: 1px solid var(--line);
	background: var(--soft);
	color: var(--ink) !important;
	font-size: 15px;
	display: grid;
	place-items: center;
	cursor: pointer;
	flex: none;
}
.fw-modal-close:hover {
	background: var(--ink);
	border-color: var(--ink);
	color: #ffffff !important;
}

.fw-modal-body {
	flex: 1;
	overflow-y: auto;
	padding: 14px 18px 16px;
	display: flex;
	flex-direction: column;
	gap: 14px;
}
.fw-subtitle {
	margin: 0;
	font-size: 13.5px;
	line-height: 1.45;
	color: var(--body);
}
.fw-price-row {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 10px;
}
.fw-price {
	font-size: 22px;
	font-weight: 800;
	letter-spacing: -.015em;
	font-variant-numeric: tabular-nums;
}
.fw-stock-note {
	font-size: 12px;
	color: var(--muted);
}

.fw-color-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	min-height: 54px;
	padding: 8px 18px;
	border: 1px solid var(--line);
	border-radius: 18px;
	background: var(--paper);
}
.fw-trigger-k {
	font-size: 11px;
	font-weight: 700;
	letter-spacing: .08em;
	text-transform: uppercase;
	color: var(--muted);
	white-space: nowrap;
}
.fw-trigger-v {
	font-size: 14.5px;
	font-weight: 800;
	color: var(--ink);
	white-space: nowrap;
}
.fw-color-dots {
	display: flex;
	align-items: center;
	flex-wrap: nowrap;
	gap: 8px;
	flex: none;
}
.fw-color-dot-btn {
	width: 30px;
	height: 30px;
	padding: 2.5px;
	border-radius: 50%;
	border: 2px solid transparent;
	background: #ffffff;
	box-shadow: 0 0 0 1px rgba(18, 18, 18, 0.1);
	display: grid;
	place-items: center;
	cursor: pointer;
	transition: transform .16s ease, border-color .16s ease, box-shadow .16s ease;
}
.fw-color-dot-btn:hover {
	transform: scale(1.06);
	box-shadow: 0 0 0 1px rgba(18, 18, 18, 0.35);
}
.fw-color-dot-btn[aria-pressed="true"] {
	border-color: #121212;
	box-shadow: none;
	background: #ffffff;
}
.fw-color-dot-fill {
	width: 100%;
	height: 100%;
	border-radius: 50%;
	border: 1px solid rgba(0, 0, 0, 0.08);
}

.fw-size-trigger {
	width: 100%;
	min-height: 54px;
	padding: 0 18px;
	border: 1px solid var(--line);
	border-radius: 18px;
	background: var(--paper);
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	cursor: pointer;
	transition: border-color .18s ease, background .18s ease;
}
.fw-size-trigger:hover {
	border-color: var(--ink);
	background: var(--soft);
}
.fw-size-trigger-left {
	display: inline-flex;
	align-items: center;
	gap: 12px;
	min-width: 0;
}
.fw-size-trigger-action {
	font-size: 13px;
	font-weight: 500;
	color: var(--muted);
	white-space: nowrap;
}

.fw-size-backdrop {
	position: fixed;
	inset: 0;
	z-index: 100;
	background: rgba(15, 18, 24, 0.45);
	backdrop-filter: blur(8px);
	-webkit-backdrop-filter: blur(8px);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 16px;
	animation: fw-fade .18s ease;
}
.fw-size-modal {
	width: min(380px, 100%);
	background: var(--paper, #ffffff);
	color: var(--ink, #121212);
	border: 1px solid rgba(18, 18, 18, 0.12);
	border-radius: 20px;
	box-shadow: 0 24px 64px rgba(0, 0, 0, 0.32);
	padding: 18px;
	display: flex;
	flex-direction: column;
	gap: 14px;
	animation: fw-pop .2s cubic-bezier(.16, 1, .3, 1);
}
.fw-size-modal-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
}
.fw-size-modal-title {
	margin: 0;
	font-size: 16px;
	font-weight: 800;
	letter-spacing: -.01em;
}
.fw-size-modal-sub {
	margin: 2px 0 0;
	font-size: 12.5px;
	color: var(--muted);
}
.fw-size-grid {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 8px;
}
.fw-size-btn {
	min-height: 44px;
	padding: 0 8px;
	border: 1px solid var(--line);
	border-radius: 12px;
	background: #ffffff;
	color: #121212 !important;
	font-size: 13px;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
	cursor: pointer;
	transition: background .18s ease, color .18s ease, border-color .18s ease;
}
.fw-size-btn:hover { border-color: #121212; }
.fw-size-btn[aria-pressed="true"] {
	background: #121212 !important;
	border-color: #121212 !important;
	color: #ffffff !important;
}

.fw-modal-foot {
	padding: 12px 18px 16px;
	border-top: 1px solid var(--line);
	display: grid;
	gap: 8px;
	background: var(--paper, #ffffff);
}
.fw-primary-btn {
	width: 100%;
	height: 48px;
	padding: 0 22px;
	border: 0;
	border-radius: 999px;
	background: var(--accent);
	color: var(--accent-ink) !important;
	font-size: 14.5px;
	font-weight: 700;
	white-space: nowrap;
	cursor: pointer;
	transition: background .2s ease;
}
.fw-primary-btn:hover { background: var(--ink); }

.fw-secondary-btn {
	width: 100%;
	height: 44px;
	padding: 0 22px;
	border: 1px solid var(--ink);
	border-radius: 999px;
	background: transparent;
	color: var(--ink) !important;
	font-size: 13.5px;
	font-weight: 600;
	white-space: nowrap;
	cursor: pointer;
	transition: background .2s ease, color .2s ease;
}
.fw-secondary-btn:hover {
	background: var(--ink);
	color: var(--paper) !important;
}

.fw-promises {
	font-size: 12px;
	color: var(--muted);
	text-align: center;
	margin: 0;
}

@media (max-width: 768px) {
	.fw-page {
		padding: 10px var(--pad) 76px;
		min-height: calc(100svh - 110px);
		justify-content: flex-start;
		gap: 10px;
	}
	.fw-stage-card {
		height: clamp(270px, 46svh, 360px);
		padding: 16px 12px 18px;
		border-radius: 16px;
	}
	.fw-stage-nav {
		left: 8px;
		right: 8px;
	}
	.fw-nav-btn {
		width: 34px;
		height: 34px;
	}
	.fw-hero-wrap {
		padding: 10px 26px 6px;
	}
	.fw-hero-img {
		max-height: clamp(180px, 34svh, 250px);
	}
	.fw-model-rail {
		display: flex;
		overflow-x: auto;
		scrollbar-width: none;
		gap: 8px;
		padding-bottom: 4px;
	}
	.fw-model-rail::-webkit-scrollbar { display: none; }
	.fw-model-thumb {
		flex: 0 0 92px;
		padding: 8px 6px 6px;
	}
	.fw-model-thumb img {
		height: 40px;
	}
	.fw-modal-backdrop {
		align-items: flex-end;
		padding: 0;
	}
	.fw-buy-modal {
		width: 100%;
		border-radius: 22px 22px 0 0;
		max-height: 88svh;
		padding-bottom: env(safe-area-inset-bottom, 0px);
	}
}
`;

export function FootwearStudio(props: { initialShoeId?: string }) {
	const navigate = useNavigate();
	const addLine = useCartStore((state) => state.addLine);
	const openCart = useCartStore((state) => state.openCart);

	const [shoes, setShoes] = useState<ShoeModel[]>(() => listAllShoes());
	const [selectedIndex, setSelectedIndex] = useState<number>(() => {
		const list = listAllShoes();
		if (!props.initialShoeId) return 0;
		const idx = list.findIndex((s) => s.id === props.initialShoeId);
		return idx >= 0 ? idx : 0;
	});
	const [finishByShoe, setFinishByShoe] = useState<Record<string, string>>({});
	const [size, setSize] = useState("US 10");
	const [addedKey, setAddedKey] = useState<string | null>(null);
	const [colorHintDismissed, setColorHintDismissed] = useState(false);
	const [buyOpen, setBuyOpen] = useState(false);
	const [sizeOpen, setSizeOpen] = useState(false);

	const [dragOffset, setDragOffset] = useState(0);
	const [isDragging, setIsDragging] = useState(false);
	const dragStartX = useRef<number | null>(null);
	const didDragRef = useRef(false);
	const wheelLockRef = useRef(0);

	useEffect(() => {
		const syncShoes = () => setShoes(listAllShoes());
		syncShoes();
		window.addEventListener("victory:admin-update", syncShoes);
		return () => window.removeEventListener("victory:admin-update", syncShoes);
	}, []);

	useEffect(() => {
		if (!props.initialShoeId) return;
		const idx = shoes.findIndex((s) => s.id === props.initialShoeId);
		if (idx >= 0) setSelectedIndex(idx);
	}, [props.initialShoeId, shoes]);

	useEffect(() => {
		if (!buyOpen && !sizeOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape") return;
			if (sizeOpen) setSizeOpen(false);
			else setBuyOpen(false);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [buyOpen, sizeOpen]);

	const safeIndex = shoes.length > 0 ? Math.min(selectedIndex, shoes.length - 1) : 0;
	const activeShoe = shoes[safeIndex] ?? BASE_SHOE_MODELS[0];
	const finishIdx = Math.max(
		0,
		activeShoe.finishes.findIndex((f) => f.id === finishByShoe[activeShoe.id]),
	);
	const activeFinish = activeShoe.finishes[finishIdx] ?? activeShoe.finishes[0];
	const activeShoeSrc = activeFinish.image || activeShoe.image;
	const activeFilter = activeFinish.image ? "none" : activeFinish.filter;
	const selectionKey = `${activeShoe.id}:${activeFinish.id}:${size}`;
	const isInBag = addedKey === selectionKey;

	const cycleFinish = () => {
		setColorHintDismissed(true);
		if (activeShoe.finishes.length <= 1) return;
		const nextFinish = activeShoe.finishes[(finishIdx + 1) % activeShoe.finishes.length];
		if (!nextFinish) return;
		setFinishByShoe((cur) => ({ ...cur, [activeShoe.id]: nextFinish.id }));
	};

	const stepShoe = (delta: number) => {
		if (shoes.length === 0) return;
		setSelectedIndex((cur) => (cur + delta + shoes.length) % shoes.length);
	};

	const submitShoe = (goCheckout: boolean, sourceEl?: Element | null) => {
		const planId = `dev-footwear-${activeShoe.id}-${Date.now().toString(36)}`;

		addLine({
			planId,
			title: `${activeShoe.name} (${activeFinish.label})`,
			quantity: 1,
			image: activeShoeSrc,
			size,
			shown: {
				units: Math.round(activeShoe.basePrice),
				money: { currency: "ugx", decimals: 0, displayDecimals: 0 },
			},
			detail: `Match Fit Footwear · ${size} · ${activeFinish.label}`,
			customSpec: {
				category: "footwear",
				modeLabel: "Victory Sports Footwear",
				shoeModel: activeShoe.name,
				shoeColorway: activeFinish.label,
				size,
			},
		});

		if (goCheckout) {
			setSizeOpen(false);
			setBuyOpen(false);
			void navigate({
				to: "/checkout/$planId",
				params: { planId },
				search: { quantity: 1, items: `${planId}:1` },
			});
			return;
		}
		triggerFlyToBag(sourceEl ?? null, activeShoeSrc);
		setAddedKey(selectionKey);
	};

	return (
		<>
			<style>{FW_STYLES}</style>
			<div className="fw-page">
				<div className="fw-head-row">
					<button
						type="button"
						className="fw-back-link"
						onClick={() => {
							if (window.history.length > 1) {
								window.history.back();
							} else {
								void navigate({ to: "/collections/$label", params: { label: "all" } });
							}
						}}
					>
						<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
							<path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
						</svg>
						Back to store
					</button>
					<span className="fw-counter">
						{String(safeIndex + 1).padStart(2, "0")} / {String(shoes.length).padStart(2, "0")}
					</span>
				</div>

				<div className="fw-showcase">
					<div
						className="fw-stage-card"
						role="button"
						tabIndex={0}
						aria-label={`Inspect and buy ${activeShoe.name}`}
						onKeyDown={(e) => {
							if (e.key === "Enter" || e.key === " ") {
								e.preventDefault();
								setBuyOpen(true);
							} else if (e.key === "ArrowLeft") {
								stepShoe(-1);
							} else if (e.key === "ArrowRight") {
								stepShoe(1);
							}
						}}
						onPointerDown={(e) => {
							if ((e.target as HTMLElement).closest("button")) return;
							dragStartX.current = e.clientX;
							didDragRef.current = false;
							setIsDragging(true);
							setDragOffset(0);
							try {
								e.currentTarget.setPointerCapture(e.pointerId);
							} catch {}
						}}
						onPointerMove={(e) => {
							if (dragStartX.current === null) return;
							const dx = e.clientX - dragStartX.current;
							if (Math.abs(dx) > 6) didDragRef.current = true;
							setDragOffset(dx);
						}}
						onPointerUp={(e) => {
							if (dragStartX.current === null) return;
							const dx = e.clientX - dragStartX.current;
							dragStartX.current = null;
							setIsDragging(false);
							setDragOffset(0);
							try {
								e.currentTarget.releasePointerCapture(e.pointerId);
							} catch {}
							if (dx < -42) stepShoe(1);
							else if (dx > 42) stepShoe(-1);
							else if (!didDragRef.current && !(e.target as HTMLElement).closest("button")) {
								setBuyOpen(true);
							}
						}}
						onPointerCancel={() => {
							dragStartX.current = null;
							setIsDragging(false);
							setDragOffset(0);
						}}
						onWheel={(e) => {
							if (Math.abs(e.deltaX) > 24 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
								const now = Date.now();
								if (now - wheelLockRef.current < 360) return;
								wheelLockRef.current = now;
								stepShoe(e.deltaX > 0 ? 1 : -1);
							}
						}}
					>
						<div className="fw-stage-color-wrap">
							<button
								type="button"
								className="fw-stage-color-btn"
								title={`Colorway: ${activeFinish.label}`}
								aria-label={`Change colorway, current ${activeFinish.label}`}
								onClick={(e) => {
									e.stopPropagation();
									cycleFinish();
								}}
							>
								<span className="fw-stage-color-dot" style={{ background: activeFinish.swatch }} />
								{activeShoe.finishes.length > 1 ? (
									<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
										<path
											d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3"
											fill="none"
											stroke="currentColor"
											strokeWidth="1.7"
											strokeLinecap="round"
											strokeLinejoin="round"
										/>
									</svg>
								) : null}
							</button>
							{!colorHintDismissed && activeShoe.finishes.length > 1 ? (
								<span className="fw-stage-color-cue">Tap color</span>
							) : null}
						</div>

						<div className="fw-stage-nav">
							<button
								type="button"
								className="fw-nav-btn"
								aria-label="Previous shoe model"
								onClick={(e) => {
									e.stopPropagation();
									stepShoe(-1);
								}}
							>
								<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
									<path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
								</svg>
							</button>
							<button
								type="button"
								className="fw-nav-btn"
								aria-label="Next shoe model"
								onClick={(e) => {
									e.stopPropagation();
									stepShoe(1);
								}}
							>
								<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
									<path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
								</svg>
							</button>
						</div>

						<div
							key={`${activeShoe.id}-${activeFinish.id}`}
							className="fw-hero-wrap"
							style={{
								transform: `translate3d(${dragOffset}px, 0, 0) rotate(${dragOffset * 0.014}deg)`,
								transition: isDragging ? "none" : "transform .28s cubic-bezier(.16, 1, .3, 1)",
							}}
						>
							<img
								src={activeShoeSrc}
								alt={`${activeShoe.name} in ${activeFinish.label}`}
								className="fw-hero-img"
								draggable={false}
								style={{ filter: `${activeFilter} drop-shadow(0 18px 24px rgba(0,0,0,0.16))` }}
								referrerPolicy="no-referrer"
							/>
						</div>

						<div
							className="fw-pedestal-bar"
							style={{ "--pedestal-glow": activeShoe.shelfGlow } as React.CSSProperties}
							aria-hidden="true"
						/>
					</div>

					{/* Compact Name / Price / Buy Trigger Directly Below the Shoe */}
					<div className="fw-caption-bar">
						<div className="fw-caption-meta">
							<span className="fw-caption-name">{activeShoe.name}</span>
							<span className="fw-caption-price">
								UGX {activeShoe.basePrice.toLocaleString("en-US")} · {activeFinish.label}
							</span>
						</div>
						<button
							type="button"
							className="fw-buy-trigger"
							onClick={() => setBuyOpen(true)}
						>
							Buy
						</button>
					</div>

					{/* Horizontal Thumbnail Selector Strip */}
					<div className="fw-model-rail" role="group" aria-label="Select footwear model">
						{shoes.map((shoe, idx) => (
							<button
								key={shoe.id}
								type="button"
								className="fw-model-thumb"
								aria-pressed={idx === safeIndex}
								onClick={() => setSelectedIndex(idx)}
							>
								<img src={shoe.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
								<span>{shoe.code}</span>
							</button>
						))}
					</div>
				</div>

				{/* Unified Buy Popup Modal (Name, Price, Colorway, Size, Actions) */}
				{buyOpen ? (
					<div
						className="fw-modal-backdrop"
						role="presentation"
						onClick={(e) => {
							if (e.target === e.currentTarget) {
								setSizeOpen(false);
								setBuyOpen(false);
							}
						}}
					>
						<div
							className="fw-buy-modal"
							role="dialog"
							aria-modal="true"
							aria-label={`Buy ${activeShoe.name}`}
						>
							<div className="fw-modal-head">
								<img
									src={activeShoeSrc}
									alt=""
									className="fw-modal-thumb"
									style={{ filter: activeFilter }}
									referrerPolicy="no-referrer"
								/>
								<div className="fw-modal-head-copy">
									<p className="fw-kicker">
										{activeShoe.code} · {CATEGORY_NAME[activeShoe.category]}
									</p>
									<h1 className="fw-title">{activeShoe.name}</h1>
								</div>
								<button
									type="button"
									className="fw-modal-close"
									aria-label="Close popup"
									onClick={() => {
										setSizeOpen(false);
										setBuyOpen(false);
									}}
								>
									✕
								</button>
							</div>

							<div className="fw-modal-body">
								<p className="fw-subtitle">{activeShoe.subtitle}</p>

								<div className="fw-price-row">
									<strong className="fw-price">UGX {activeShoe.basePrice.toLocaleString("en-US")}</strong>
									<span className="fw-stock-note">Pickup or Rider Delivery</span>
								</div>

								{/* Colorway Finishes (Original Inline Bar) */}
								<div className="fw-color-bar">
									<span className="fw-trigger-k">Colorway Finishes</span>
									<div className="fw-color-dots" role="group" aria-label="Colorway finishes">
										{activeShoe.finishes.map((finish) => (
											<button
												key={finish.id}
												type="button"
												className="fw-color-dot-btn"
												title={finish.label}
												aria-label={finish.label}
												aria-pressed={activeFinish.id === finish.id}
												onClick={() => {
													setColorHintDismissed(true);
													setFinishByShoe((cur) => ({ ...cur, [activeShoe.id]: finish.id }));
												}}
											>
												<span className="fw-color-dot-fill" style={{ background: finish.swatch }} />
											</button>
										))}
									</div>
								</div>

								{/* Size Trigger (Original Change Dropdown Modal) */}
								<button
									type="button"
									className="fw-size-trigger"
									aria-haspopup="dialog"
									aria-expanded={sizeOpen}
									onClick={() => setSizeOpen(true)}
								>
									<span className="fw-size-trigger-left">
										<span className="fw-trigger-k">Size</span>
										<span className="fw-trigger-v">{size}</span>
									</span>
									<span className="fw-size-trigger-action">Change ▾</span>
								</button>
							</div>

							<div className="fw-modal-foot">
								<button
									type="button"
									className="fw-primary-btn"
									onClick={() => submitShoe(true)}
								>
									Buy it now · UGX {activeShoe.basePrice.toLocaleString("en-US")}
								</button>
								<button
									type="button"
									className="fw-secondary-btn"
									onClick={(e) => (isInBag ? openCart() : submitShoe(false, e.currentTarget))}
								>
									{isInBag ? "In your bag — Open bag" : "Add to bag"}
								</button>
								<p className="fw-promises">
									Same-day Kampala dispatch · Free fitting at Arua Park Plaza, Shop A2-144
								</p>
							</div>
						</div>
					</div>
				) : null}

				{/* Original Size Picker Popup Modal */}
				{sizeOpen ? (
					<div
						className="fw-size-backdrop"
						role="presentation"
						onClick={(e) => {
							if (e.target === e.currentTarget) setSizeOpen(false);
						}}
					>
						<div
							className="fw-size-modal"
							role="dialog"
							aria-modal="true"
							aria-label="Select shoe size"
						>
							<div className="fw-size-modal-head">
								<div>
									<h2 className="fw-size-modal-title">Select Size</h2>
									<p className="fw-size-modal-sub">{activeShoe.name}</p>
								</div>
								<button
									type="button"
									className="fw-modal-close"
									aria-label="Close size picker"
									onClick={() => setSizeOpen(false)}
								>
									✕
								</button>
							</div>
							<div className="fw-size-grid" role="group" aria-label="US shoe sizes">
								{SHOE_SIZES.map((s) => (
									<button
										key={s}
										type="button"
										className="fw-size-btn"
										aria-pressed={size === s}
										onClick={() => {
											setSize(s);
											setSizeOpen(false);
										}}
									>
										{s}
									</button>
								))}
							</div>
						</div>
					</div>
				) : null}
			</div>
		</>
	);
}
