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
	max-width: 1296px;
	margin: 0 auto;
	padding: 16px var(--pad) 72px;
}
.fw-head-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	margin-bottom: 18px;
}
.fw-back-link {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	height: 36px;
	padding: 0;
	border: 0;
	background: transparent;
	font-size: 14px;
	font-weight: 500;
	color: var(--ink);
	cursor: pointer;
	transition: color .2s ease;
}
.fw-back-link:hover { color: var(--accent); }
.fw-counter {
	font-size: 13px;
	color: var(--muted);
	font-variant-numeric: tabular-nums;
	letter-spacing: .04em;
}

.fw-layout {
	display: grid;
	grid-template-columns: minmax(0, 1.32fr) minmax(340px, 0.88fr);
	gap: 44px;
	align-items: start;
}

/* Left Column: Editorial Stage + Model Selector Rail */
.fw-stage-col {
	display: flex;
	flex-direction: column;
	gap: 14px;
	min-width: 0;
}
.fw-stage-card {
	position: relative;
	border-radius: 14px;
	background: radial-gradient(circle at 50% 45%, rgba(16, 185, 129, 0.09) 0%, rgba(245, 158, 11, 0.05) 38%, var(--soft) 80%);
	padding: 28px 24px 26px;
	min-height: clamp(360px, 54vh, 520px);
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: space-between;
	overflow: hidden;
	touch-action: pan-y;
	cursor: grab;
	user-select: none;
}
.fw-stage-card:active { cursor: grabbing; }

.fw-stage-nav {
	position: absolute;
	top: 50%;
	left: 16px;
	right: 16px;
	transform: translateY(-50%);
	display: flex;
	justify-content: space-between;
	pointer-events: none;
	z-index: 4;
}
.fw-nav-btn {
	pointer-events: auto;
	width: 40px;
	height: 40px;
	border-radius: 50%;
	border: 1px solid var(--line);
	background: var(--paper);
	color: var(--ink);
	display: grid;
	place-items: center;
	cursor: pointer;
	transition: background .2s ease, color .2s ease, border-color .2s ease, transform .2s ease;
	box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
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
	min-height: 250px;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 16px 36px 12px;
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
	max-height: clamp(220px, 38vh, 360px);
	object-fit: contain;
	transition: filter .22s ease, transform .3s ease;
	pointer-events: none;
	user-select: none;
	-webkit-user-drag: none;
}
.fw-stage-card:hover .fw-hero-img { transform: scale(1.025); }

.fw-pedestal-bar {
	width: min(74%, 500px);
	height: 8px;
	border-radius: 999px;
	background: linear-gradient(90deg, rgba(18,18,18,0.06), rgba(18,18,18,0.28), rgba(18,18,18,0.06));
	box-shadow: 0 12px 30px 4px var(--pedestal-glow, rgba(16, 185, 129, 0.4)), 0 4px 16px rgba(245, 158, 11, 0.28);
	flex: none;
}

.fw-model-rail {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
	gap: 8px;
}
.fw-model-thumb {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 6px;
	padding: 10px 6px 8px;
	border: 1px solid var(--line);
	border-radius: 10px;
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
	height: 44px;
	object-fit: contain;
	pointer-events: none;
}
.fw-model-thumb span {
	font-size: 11px;
	font-weight: 600;
	color: var(--ink);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	max-width: 100%;
}

/* Right Column: Contiguous Purchase Module */
.fw-buy-col {
	position: sticky;
	top: 86px;
	display: flex;
	flex-direction: column;
	gap: 18px;
	min-width: 0;
}
.fw-kicker {
	font-size: 12px;
	letter-spacing: .08em;
	text-transform: uppercase;
	color: var(--muted);
}
.fw-title {
	margin: 4px 0 0;
	font-size: clamp(26px, 2.7vw, 38px);
	font-weight: 800;
	letter-spacing: -.025em;
	line-height: 1.02;
	text-transform: uppercase;
	text-wrap: balance;
}
.fw-subtitle {
	margin: 10px 0 0;
	font-size: 15px;
	line-height: 1.5;
	color: var(--body);
}
.fw-price-row {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 12px;
	padding-bottom: 16px;
	border-bottom: 1px solid var(--line);
}
.fw-price {
	font-size: 26px;
	font-weight: 800;
	letter-spacing: -.015em;
	font-variant-numeric: tabular-nums;
}
.fw-stock-note {
	font-size: 13px;
	color: var(--muted);
}

.fw-stage-color-wrap {
	position: absolute;
	top: 14px;
	right: 14px;
	z-index: 6;
	display: flex;
	flex-direction: column;
	align-items: flex-end;
	gap: 6px;
}
.fw-stage-color-btn {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	height: 36px;
	padding: 0 12px 0 8px;
	border: 1px solid rgba(18, 18, 18, 0.14);
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.92);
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
	box-shadow: 0 0 0 1px rgba(18, 18, 18, 0.2);
	flex: none;
}
.fw-stage-color-cue {
	padding: 4px 10px;
	border-radius: 999px;
	background: #121212;
	color: #ffffff;
	font-size: 11px;
	font-weight: 600;
	box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
	pointer-events: none;
	animation: fw-cue-float 2.4s ease-in-out infinite;
}
@keyframes fw-cue-float {
	0%, 100% { transform: translateY(0); }
	50% { transform: translateY(-2px); }
}

/* Compact inline colorway dot strip + blurred Size popup */
.fw-picker-group {
	display: flex;
	flex-direction: column;
	gap: 8px;
	position: relative;
}
.fw-color-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding: 10px 14px;
	border: 1px solid var(--line);
	border-radius: 12px;
	background: var(--paper);
}
.fw-color-meta {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}
.fw-color-dots {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 7px;
	flex: none;
}
.fw-color-dot-btn {
	width: 26px;
	height: 26px;
	padding: 2px;
	border-radius: 50%;
	border: 1.5px solid var(--line);
	background: #ffffff;
	display: grid;
	place-items: center;
	cursor: pointer;
	transition: transform .16s ease, border-color .16s ease;
}
.fw-color-dot-btn:hover {
	transform: scale(1.08);
	border-color: var(--ink);
}
.fw-color-dot-btn[aria-pressed="true"] {
	border-color: #121212;
	box-shadow: 0 0 0 2px #121212;
}
.fw-color-dot-fill {
	width: 100%;
	height: 100%;
	border-radius: 50%;
	border: 1px solid rgba(0, 0, 0, 0.14);
}
.fw-trigger-btn {
	width: 100%;
	min-height: 50px;
	padding: 0 14px;
	border: 1px solid var(--line);
	border-radius: 12px;
	background: var(--paper);
	color: var(--ink) !important;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	cursor: pointer;
	transition: border-color .2s ease, background .2s ease, box-shadow .2s ease;
}
.fw-trigger-btn:hover,
.fw-trigger-btn[aria-expanded="true"] {
	border-color: var(--ink);
	background: var(--soft);
}
.fw-trigger-left {
	display: flex;
	align-items: center;
	gap: 10px;
	min-width: 0;
}
.fw-trigger-k {
	font-size: 11px;
	font-weight: 700;
	letter-spacing: .08em;
	text-transform: uppercase;
	color: var(--muted);
}
.fw-trigger-v {
	font-size: 14px;
	font-weight: 700;
	color: var(--ink);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
.fw-trigger-chevron {
	font-size: 12px;
	color: var(--muted);
	transition: transform .24s cubic-bezier(.16, 1, .3, 1);
	flex: none;
}

.fw-modal-backdrop {
	position: fixed;
	inset: 0;
	z-index: 75;
	background: rgba(15, 18, 24, 0.5);
	backdrop-filter: blur(10px);
	-webkit-backdrop-filter: blur(10px);
	display: grid;
	place-items: center;
	padding: 20px;
	animation: fw-fade .18s ease;
}
@keyframes fw-fade {
	from { opacity: 0; }
	to { opacity: 1; }
}
.fw-size-modal {
	width: min(440px, 100%);
	background: var(--paper, #ffffff);
	color: var(--ink, #121212);
	border: 1.5px solid var(--ink, #121212);
	border-radius: 18px;
	padding: 18px;
	box-shadow: 0 28px 68px rgba(0, 0, 0, 0.28);
	animation: fw-pop .2s cubic-bezier(.16, 1, .3, 1);
}
@keyframes fw-pop {
	from { opacity: 0; transform: translateY(8px) scale(0.97); }
	to { opacity: 1; transform: translateY(0) scale(1); }
}
.fw-size-pop-head {
	display: flex;
	justify-content: space-between;
	align-items: center;
	font-size: 12px;
	font-weight: 800;
	letter-spacing: .08em;
	text-transform: uppercase;
	color: var(--ink);
	margin-bottom: 14px;
}
.fw-size-pop-close {
	border: 1px solid var(--line);
	border-radius: 999px;
	background: var(--soft);
	font-size: 12px;
	font-weight: 700;
	color: #121212 !important;
	cursor: pointer;
	padding: 5px 11px;
}
.fw-size-pop-close:hover {
	border-color: #121212;
	background: #121212;
	color: #ffffff !important;
}
.fw-size-grid {
	display: grid;
	grid-template-columns: repeat(4, minmax(0, 1fr));
	gap: 8px;
}
.fw-size-btn {
	min-height: 44px;
	padding: 0 8px;
	border: 1px solid var(--line);
	border-radius: 10px;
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

.fw-actions {
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding-top: 4px;
}
.fw-primary-btn {
	width: 100%;
	height: 52px;
	padding: 0 24px;
	border: 0;
	border-radius: 999px;
	background: var(--accent);
	color: var(--accent-ink) !important;
	font-size: 15px;
	font-weight: 700;
	white-space: nowrap;
	cursor: pointer;
	transition: background .2s ease;
}
.fw-primary-btn:hover { background: var(--ink); }

.fw-secondary-btn {
	width: 100%;
	height: 48px;
	padding: 0 24px;
	border: 1px solid var(--ink);
	border-radius: 999px;
	background: transparent;
	color: var(--ink) !important;
	font-size: 14px;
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
	display: grid;
	gap: 6px;
	padding-top: 14px;
	border-top: 1px solid var(--line);
	font-size: 13px;
	color: var(--muted);
	line-height: 1.45;
}

@media (max-width: 960px) {
	.fw-layout {
		grid-template-columns: 1fr;
		gap: 24px;
	}
	.fw-buy-col {
		position: static;
	}
}

@media (max-width: 768px) {
	.fw-page {
		padding: 12px var(--pad) 92px;
	}
	.fw-head-row {
		margin-bottom: 12px;
	}
	.fw-stage-card {
		min-height: 290px;
		padding: 18px 14px 20px;
		border-radius: 12px;
	}
	.fw-stage-nav {
		left: 10px;
		right: 10px;
	}
	.fw-nav-btn {
		width: 36px;
		height: 36px;
	}
	.fw-hero-wrap {
		min-height: 205px;
		padding: 10px 28px;
	}
	.fw-hero-img {
		max-height: 210px;
	}
	.fw-model-rail {
		display: flex;
		overflow-x: auto;
		scrollbar-width: none;
		gap: 8px;
		padding-bottom: 2px;
	}
	.fw-model-rail::-webkit-scrollbar { display: none; }
	.fw-model-thumb {
		flex: 0 0 92px;
		padding: 8px 6px;
	}
	.fw-title {
		font-size: 25px;
	}
	.fw-price {
		font-size: 23px;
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
	const [sizeOpen, setSizeOpen] = useState(false);

	const [dragOffset, setDragOffset] = useState(0);
	const [isDragging, setIsDragging] = useState(false);
	const dragStartX = useRef<number | null>(null);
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
		if (!sizeOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setSizeOpen(false);
		};
		window.addEventListener("keydown", onKey);
		return () => {
			window.removeEventListener("keydown", onKey);
		};
	}, [sizeOpen]);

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

				<div className="fw-layout">
					<div className="fw-stage-col">
						<div
							className="fw-stage-card"
							onPointerDown={(e) => {
								if ((e.target as HTMLElement).closest("button")) return;
								dragStartX.current = e.clientX;
								setIsDragging(true);
								setDragOffset(0);
								try {
									e.currentTarget.setPointerCapture(e.pointerId);
								} catch {}
							}}
							onPointerMove={(e) => {
								if (dragStartX.current === null) return;
								setDragOffset(e.clientX - dragStartX.current);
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
									aria-label={`Change colorway, current ${activeFinish.label}`}
									onClick={(e) => {
										e.stopPropagation();
										cycleFinish();
									}}
								>
									<span className="fw-stage-color-dot" style={{ background: activeFinish.swatch }} />
									<span>{activeFinish.label}</span>
									{activeShoe.finishes.length > 1 ? (
										<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
											<path
												d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3"
												fill="none"
												stroke="currentColor"
												strokeWidth="1.6"
												strokeLinecap="round"
												strokeLinejoin="round"
											/>
										</svg>
									) : null}
								</button>
								{!colorHintDismissed && activeShoe.finishes.length > 1 ? (
									<span className="fw-stage-color-cue">Tap to change color</span>
								) : null}
							</div>

							<div className="fw-stage-nav">
								<button
									type="button"
									className="fw-nav-btn"
									aria-label="Previous shoe model"
									onClick={() => stepShoe(-1)}
								>
									<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
										<path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
									</svg>
								</button>
								<button
									type="button"
									className="fw-nav-btn"
									aria-label="Next shoe model"
									onClick={() => stepShoe(1)}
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

					<aside className="fw-buy-col" aria-label="Footwear options and purchase">
						<div>
							<p className="fw-kicker">
								{activeShoe.code} · {CATEGORY_NAME[activeShoe.category]}
							</p>
							<h1 className="fw-title">{activeShoe.name}</h1>
							<p className="fw-subtitle">{activeShoe.subtitle}</p>
						</div>

						<div className="fw-price-row">
							<strong className="fw-price">UGX {activeShoe.basePrice.toLocaleString("en-US")}</strong>
							<span className="fw-stock-note">Pickup or Rider Delivery</span>
						</div>

						{/* Compact Inline Colorway Strip */}
						<div className="fw-picker-group">
							<div className="fw-color-bar">
								<div className="fw-color-meta">
									<span className="fw-trigger-k">Colorway Finishes</span>
								</div>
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
						</div>

						{/* Size Popup Modal Trigger */}
						<div className="fw-picker-group">
							<button
								type="button"
								className="fw-trigger-btn"
								aria-expanded={sizeOpen}
								aria-haspopup="dialog"
								onClick={() => setSizeOpen(true)}
							>
								<span className="fw-trigger-left">
									<span className="fw-trigger-k">Size</span>
									<span className="fw-trigger-v">{size}</span>
								</span>
								<span className="fw-trigger-chevron" aria-hidden="true">Change ▾</span>
							</button>

							{sizeOpen ? (
								<div
									className="fw-modal-backdrop"
									role="presentation"
									onClick={(e) => {
										if (e.target === e.currentTarget) setSizeOpen(false);
									}}
								>
									<div className="fw-size-modal" role="dialog" aria-modal="true" aria-label="Choose footwear size">
										<div className="fw-size-pop-head">
											<span>Select Size (US)</span>
											<button
												type="button"
												className="fw-size-pop-close"
												onClick={() => setSizeOpen(false)}
											>
												Done ✕
											</button>
										</div>
										<div className="fw-size-grid" role="group" aria-label="Select shoe size">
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

						<div className="fw-actions">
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
								{isInBag ? "In your bag" : "Add to bag"}
							</button>
						</div>

						<div className="fw-promises">
							<span>Same-day Kampala dispatch &amp; GPS delivery</span>
							<span>In-store fitting at Arua Park Plaza, Shop A2-144</span>
						</div>
					</aside>
				</div>
			</div>
		</>
	);
}
