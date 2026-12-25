import { useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { VICTORY_PROFILE } from "../../custom/store-profile";
import { useCartStore } from "../../lib/cart";
import { money } from "../../lib/checkout/order";
import { listAllCatalogPieces, UGX } from "../dev-catalog";
import { getTeamDiscountPercent, useStoreSettings } from "../store-settings";
import { BackLink } from "./Back";

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6;

type PickableJersey = {
	slug: string;
	title: string;
	subtitle: string;
	price: number;
	image: string;
	size: string;
	category: string;
	teamEligible: boolean;
};

const FALLBACK_JERSEYS: PickableJersey[] = [
	{
		slug: "racing-stripe-football-jersey",
		title: "Portugal Ronaldo #7 Polo Jersey",
		subtitle: "Match Edition",
		price: 145000,
		image: "/catalog/racing-stripe-football-jersey-front.webp",
		size: "L",
		category: "jersey",
		teamEligible: true,
	},
	{
		slug: "crimson-classic-match-jersey",
		title: "Crimson Classic Match Jersey",
		subtitle: "Retro Pro",
		price: 135000,
		image: "/catalog/crimson-classic-match-jersey-front.webp",
		size: "L",
		category: "jersey",
		teamEligible: true,
	},
	{
		slug: "emerald-gold-club-jersey",
		title: "Emerald & Gold Match Jersey",
		subtitle: "Match Spec",
		price: 140000,
		image: "/catalog/emerald-gold-club-jersey-front.webp",
		size: "L",
		category: "jersey",
		teamEligible: true,
	},
];

const PATCHES = [
	{ id: "none", label: "No Sleeve Patch", cost: 0 },
	{ id: "ucl", label: "UEFA Champions League (+UGX 15,000)", cost: 15000 },
	{ id: "epl", label: "Premier League Lion (+UGX 15,000)", cost: 15000 },
	{ id: "world_cup", label: "FIFA World Champions (+UGX 15,000)", cost: 15000 },
];

const CREST_OPTIONS = [
	{ id: "club-standard", label: "Club Crest" },
	{ id: "gold-heritage", label: "Gold Shield" },
	{ id: "victory-lion", label: "Victory Emblem" },
	{ id: "none", label: "No Crest" },
];

const SLEEVE_OPTIONS = [
	{ id: "Short Sleeve", label: "Short Sleeve", cost: 0 },
	{ id: "Long Sleeve", label: "Long Sleeve (+15k)", cost: 15000 },
];

const SIZES = ["S", "M", "L", "XL", "XXL"];
const MIN_TEAM_QTY = 5;
const MAX_TEAM_QTY = 50;

const SINGLE_STEP_META: Record<1 | 2 | 3 | 4 | 5, { tag: string; heading: string; nextCta: string }> = {
	1: { tag: "Back Print", heading: "Player Name & Number", nextCta: "Next →" },
	2: { tag: "Sizing", heading: "Select Size", nextCta: "Next →" },
	3: { tag: "Cut & Patch", heading: "Sleeve & Patch", nextCta: "Next →" },
	4: { tag: "Front Badge", heading: "Chest Crest", nextCta: "Next →" },
	5: { tag: "Front Sponsor", heading: "Sponsor Print", nextCta: "Done ✓" },
};

const TEAM_STEP_META: Record<WizardStep, { tag: string; heading: string; nextCta: string }> = {
	1: { tag: "Back Print", heading: "Player Name & Number", nextCta: "Next →" },
	2: { tag: "Team Order", heading: "Team Quantity", nextCta: "Next →" },
	3: { tag: "Squad Sizes", heading: "Size Breakdown", nextCta: "Next →" },
	4: { tag: "Cut & Patch", heading: "Sleeve & Patch", nextCta: "Next →" },
	5: { tag: "Front Badge", heading: "Chest Crest", nextCta: "Next →" },
	6: { tag: "Front Sponsor", heading: "Sponsor Print", nextCta: "Done ✓" },
};

const JC_STYLES = `
.jc-page {
	max-width: 1120px;
	margin: 0 auto;
	padding: 16px var(--pad) 92px;
}
.jc-top-row {
	margin-bottom: 16px;
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
}
.jc-header {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	justify-content: space-between;
	gap: 14px;
	margin-bottom: 22px;
}
.jc-header h1 {
	font-size: clamp(24px, 3.2vw, 36px);
	font-weight: 800;
	letter-spacing: -0.025em;
	margin: 0 0 6px;
	color: var(--ink, #111111);
	line-height: 1.06;
}
.jc-header p {
	color: var(--muted, #64748b);
	font-size: 14px;
	margin: 0;
}

/* Mode toggle tabs */
.jc-mode-tabs {
	display: inline-flex;
	padding: 4px;
	border-radius: 999px;
	background: var(--soft, #f1f5f9);
	border: 1px solid var(--line, #e2e8f0);
	gap: 4px;
}
.jc-mode-tab {
	min-height: 38px;
	padding: 0 18px;
	border-radius: 999px;
	border: 0;
	background: transparent;
	color: var(--muted, #475569);
	font-size: 13px;
	font-weight: 700;
	cursor: pointer;
	transition: background 0.18s ease, color 0.18s ease;
	white-space: nowrap;
}
.jc-mode-tab[data-active="true"] {
	background: var(--ink, #111111);
	color: #ffffff;
}

/* Products-style jersey picker grid */
.jc-picker-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
	gap: 18px;
	list-style: none;
	margin: 0;
	padding: 0;
}
.jc-picker-card {
	width: 100%;
	display: flex;
	flex-direction: column;
	text-align: left;
	border: 1px solid var(--line, #e5e7eb);
	border-radius: 16px;
	background: var(--paper, #ffffff);
	overflow: hidden;
	padding: 0;
	cursor: pointer;
	transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}
.jc-picker-card:hover {
	transform: translateY(-2px);
	border-color: var(--ink, #111111);
	box-shadow: 0 14px 32px rgba(0, 0, 0, 0.08);
}
.jc-picker-card.is-selected {
	border-color: var(--accent, #2236ff);
	box-shadow: 0 0 0 2px rgba(34, 54, 255, 0.16);
}
.jc-picker-media {
	position: relative;
	aspect-ratio: 4 / 4.4;
	background: var(--soft, #f3f4f6);
	overflow: hidden;
	display: grid;
	place-items: center;
	padding: 14px;
}
.jc-picker-media img {
	width: 100%;
	height: 100%;
	object-fit: contain;
	transition: transform 0.28s ease;
}
.jc-picker-card:hover .jc-picker-media img {
	transform: scale(1.04);
}
.jc-picker-body {
	padding: 14px;
	display: flex;
	flex-direction: column;
	gap: 6px;
}
.jc-picker-title {
	font-size: 14.5px;
	font-weight: 700;
	color: var(--ink, #111111);
	line-height: 1.3;
}
.jc-picker-meta {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
	font-size: 13px;
	color: var(--muted, #64748b);
	font-variant-numeric: tabular-nums;
}
.jc-picker-cta {
	margin-top: 4px;
	font-size: 12.5px;
	font-weight: 700;
	color: var(--accent, #2236ff);
}

/* Clean summary card (NO mockup preview image overlaid with text) */
.jc-summary-wrap {
	max-width: 720px;
	margin: 0 auto;
	display: flex;
	flex-direction: column;
	gap: 16px;
}
.jc-selected-bar {
	display: flex;
	align-items: center;
	gap: 14px;
	padding: 14px 16px;
	border-radius: 16px;
	border: 1px solid var(--line, #e5e7eb);
	background: var(--soft, #f8fafc);
}
.jc-selected-thumb {
	width: 60px;
	height: 60px;
	border-radius: 12px;
	object-fit: contain;
	background: #ffffff;
	border: 1px solid var(--line, #e2e8f0);
	padding: 4px;
	flex-shrink: 0;
}
.jc-link-btn {
	background: none;
	border: 0;
	padding: 6px 8px;
	font-size: 12.5px;
	font-weight: 700;
	color: var(--accent, #2236ff);
	text-decoration: underline;
	cursor: pointer;
	flex-shrink: 0;
}

.jc-card-section {
	border: 1px solid var(--line, #e5e7eb);
	border-radius: 16px;
	padding: 16px;
	background: var(--paper, #ffffff);
	display: grid;
	gap: 12px;
}
.jc-summary-list {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 10px;
}
@media (max-width: 560px) {
	.jc-summary-list {
		grid-template-columns: 1fr;
	}
}
.jc-sum-tile {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 4px;
	padding: 12px 14px;
	border-radius: 12px;
	border: 1px solid var(--line, #e5e7eb);
	background: var(--soft, #f8fafc);
	text-align: left;
	cursor: pointer;
	transition: border-color 0.16s ease, background 0.16s ease;
}
.jc-sum-tile:hover {
	border-color: var(--ink, #111111);
	background: #ffffff;
}
.jc-sum-tile span {
	width: 100%;
	display: flex;
	justify-content: space-between;
	font-size: 11px;
	font-weight: 700;
	letter-spacing: 0.05em;
	text-transform: uppercase;
	color: var(--muted, #64748b);
}
.jc-sum-tile em {
	font-style: normal;
	color: var(--accent, #2236ff);
}
.jc-sum-tile strong {
	font-size: 14px;
	font-weight: 700;
	color: var(--ink, #111111);
	word-break: break-word;
}

.jc-total-box {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 12px;
	padding: 16px 18px;
	border-radius: 16px;
	background: var(--soft, #f8fafc);
	border: 1px solid var(--line, #e2e8f0);
}
.jc-primary-btn {
	min-height: 52px;
	border-radius: 999px;
	border: 0;
	background: var(--accent, #2236ff);
	color: #ffffff;
	font-size: 15px;
	font-weight: 800;
	cursor: pointer;
	transition: transform 0.18s ease, background 0.18s ease;
}
.jc-primary-btn:hover {
	transform: translateY(-1px);
	background: #1a2dd9;
}
.dc a.jc-wa-btn,
a.jc-wa-btn {
	min-height: 50px;
	border-radius: 999px;
	border: 1.5px solid #16a34a;
	background: #ffffff;
	color: #15803d !important;
	font-size: 14.5px;
	font-weight: 700;
	text-decoration: none;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	transition: background 0.18s ease, color 0.18s ease;
}
.dc a.jc-wa-btn:hover,
a.jc-wa-btn:hover {
	background: #16a34a;
	color: #ffffff !important;
}

/* Popup modal */
.jc-modal-backdrop {
	position: fixed;
	inset: 0;
	z-index: 90;
	background: rgba(12, 14, 18, 0.56);
	backdrop-filter: blur(8px);
	display: grid;
	place-items: center;
	padding: 16px;
	animation: jcFadeIn 0.22s ease;
}
.jc-modal {
	width: min(460px, 100%);
	max-height: 92vh;
	overflow-y: auto;
	background: var(--paper, #ffffff);
	color: var(--ink, #111111);
	border: 1px solid var(--line, #e2e8f0);
	border-radius: 22px;
	box-shadow: 0 28px 80px rgba(0, 0, 0, 0.28);
	display: flex;
	flex-direction: column;
	animation: jcPopUp 0.26s cubic-bezier(0.16, 1, 0.3, 1);
}
.jc-modal.is-shaking {
	animation: jcShake 0.42s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
}
.jc-modal-head {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 12px;
	padding: 20px 20px 10px;
}
.jc-step-kicker {
	font-size: 11px;
	font-weight: 700;
	letter-spacing: 0.08em;
	text-transform: uppercase;
	color: var(--accent, #2236ff);
	margin-bottom: 4px;
}
.jc-modal-title {
	margin: 0;
	font-size: 21px;
	font-weight: 800;
	letter-spacing: -0.02em;
	color: var(--ink, #111111);
}
.jc-modal-close {
	background: var(--soft, #f1f5f9);
	border: 0;
	border-radius: 999px;
	min-height: 34px;
	padding: 0 12px;
	font-size: 12.5px;
	font-weight: 700;
	color: var(--muted, #475569);
	cursor: pointer;
}
.jc-dots-bar {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 0 20px 14px;
	border-bottom: 1px solid var(--line, #f1f5f9);
}
.jc-dots {
	display: flex;
	gap: 6px;
}
.jc-dot {
	width: 22px;
	height: 4px;
	border: 0;
	border-radius: 999px;
	background: #e2e8f0;
	cursor: pointer;
	padding: 0;
	transition: width 0.2s ease, background 0.2s ease;
}
.jc-dot[data-done="true"] { background: #94a3b8; }
.jc-dot[data-active="true"] { width: 34px; background: var(--accent, #2236ff); }
.jc-modal-body {
	padding: 20px;
	display: grid;
	gap: 14px;
}
.jc-step-panel {
	display: grid;
	gap: 14px;
	animation: jcFadeIn 0.2s ease;
}
.jc-label {
	display: block;
	font-size: 11.5px;
	font-weight: 700;
	letter-spacing: 0.05em;
	text-transform: uppercase;
	color: var(--muted, #64748b);
	margin-bottom: 6px;
}
.jc-input,
.jc-select {
	width: 100%;
	min-height: 46px;
	padding: 10px 14px;
	border-radius: 12px;
	border: 1.5px solid var(--line, #cbd5e1);
	background: #ffffff;
	color: var(--ink, #111111);
	font-size: 14.5px;
	font-family: inherit;
	box-sizing: border-box;
	transition: border-color 0.16s ease, box-shadow 0.16s ease;
}
.jc-input:focus,
.jc-select:focus {
	outline: none;
	border-color: var(--accent, #2236ff);
	box-shadow: 0 0 0 3px rgba(34, 54, 255, 0.12);
}
.jc-input.is-error {
	border-color: #dc2626 !important;
	background: #fef2f2 !important;
	box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.14) !important;
}
.jc-error-msg {
	margin: 0;
	font-size: 12.5px;
	font-weight: 700;
	color: #dc2626;
	background: #fef2f2;
	border: 1px solid #fecaca;
	border-radius: 10px;
	padding: 9px 12px;
}
.jc-chips {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}
.jc-chip-btn {
	min-height: 42px;
	padding: 0 16px;
	border-radius: 12px;
	border: 1.5px solid var(--line, #e2e8f0);
	background: #ffffff;
	color: var(--ink, #111111);
	font-size: 13.5px;
	font-weight: 700;
	cursor: pointer;
	transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.jc-chip-btn[aria-pressed="true"] {
	background: var(--ink, #111111);
	border-color: var(--ink, #111111);
	color: #ffffff;
}
.jc-upload-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 10px;
}
.jc-upload-thumb {
	width: 52px;
	height: 52px;
	border-radius: 10px;
	object-fit: contain;
	border: 1px solid var(--line, #e2e8f0);
	padding: 4px;
	background: #ffffff;
}
.jc-upload-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-height: 44px;
	padding: 0 18px;
	border-radius: 12px;
	background: var(--ink, #111111);
	color: #ffffff;
	font-size: 13.5px;
	font-weight: 700;
	cursor: pointer;
}
.jc-clear-btn {
	background: none;
	border: 1px solid var(--line, #cbd5e1);
	border-radius: 10px;
	min-height: 36px;
	padding: 0 12px;
	font-size: 12px;
	font-weight: 700;
	color: #dc2626;
	cursor: pointer;
}
.jc-alt-toggle {
	background: none;
	border: 0;
	padding: 4px 0;
	text-align: left;
	font-size: 12.5px;
	font-weight: 700;
	color: var(--accent, #2236ff);
	cursor: pointer;
	text-decoration: underline;
}
.jc-modal-foot {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	padding: 14px 20px 18px;
	border-top: 1px solid var(--line, #f1f5f9);
	background: var(--paper, #ffffff);
}
.jc-modal-foot-right {
	display: flex;
	align-items: center;
	gap: 8px;
}
.jc-step-btn-secondary {
	min-height: 44px;
	padding: 0 16px;
	border-radius: 999px;
	border: 1.5px solid var(--line, #cbd5e1);
	background: #ffffff;
	color: var(--ink, #111111);
	font-size: 13.5px;
	font-weight: 700;
	cursor: pointer;
}
.jc-step-btn-primary {
	min-height: 44px;
	padding: 0 22px;
	border-radius: 999px;
	border: 0;
	background: var(--accent, #2236ff);
	color: #ffffff;
	font-size: 13.5px;
	font-weight: 800;
	cursor: pointer;
}

/* Team slider */
.jc-team-card {
	border: 1px solid var(--line, #e2e8f0);
	border-radius: 14px;
	padding: 16px;
	background: var(--soft, #f8fafc);
	display: grid;
	gap: 14px;
}
.jc-slider-wrap {
	position: relative;
	padding-top: 38px;
}
.jc-slider-bubble {
	position: absolute;
	top: 0;
	transform: translateX(-50%);
	background: var(--ink, #111111);
	color: #ffffff;
	font-size: 12px;
	font-weight: 800;
	padding: 5px 10px;
	border-radius: 999px;
	white-space: nowrap;
	pointer-events: none;
	animation: jcBubblePop 0.22s ease;
	font-variant-numeric: tabular-nums;
}
.jc-range-slider {
	width: 100%;
	height: 8px;
	border-radius: 999px;
	appearance: none;
	background: linear-gradient(
		90deg,
		var(--accent, #2236ff) 0%,
		var(--accent, #2236ff) var(--slider-pct, 30%),
		#cbd5e1 var(--slider-pct, 30%),
		#cbd5e1 100%
	);
	cursor: pointer;
}
.jc-range-slider::-webkit-slider-thumb {
	appearance: none;
	width: 24px;
	height: 24px;
	border-radius: 50%;
	background: #ffffff;
	border: 3px solid var(--accent, #2236ff);
	box-shadow: 0 3px 10px rgba(34, 54, 255, 0.35);
}
.jc-slider-minmax {
	display: flex;
	justify-content: space-between;
	margin-top: 6px;
	font-size: 11.5px;
	color: var(--muted, #64748b);
	font-variant-numeric: tabular-nums;
}
.jc-qty-meta-row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	font-size: 12.5px;
	color: var(--muted, #64748b);
	font-variant-numeric: tabular-nums;
}
.jc-qty-meta-row strong {
	color: var(--ink, #111111);
	font-weight: 800;
}
.jc-alloc-bar {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
	padding: 8px 12px;
	border-radius: 10px;
	background: var(--soft, #f1f5f9);
	border: 1px solid var(--line, #e2e8f0);
	font-size: 12.5px;
	font-weight: 700;
	color: var(--ink, #111111);
	font-variant-numeric: tabular-nums;
}
.jc-alloc-bar.is-complete {
	background: #ecfdf5;
	border-color: #a7f3d0;
	color: #047857;
}
.jc-size-rows {
	display: grid;
	gap: 6px;
}
.jc-size-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 6px 10px;
	border-radius: 10px;
	border: 1px solid var(--line, #e2e8f0);
	background: #ffffff;
}
.jc-size-row-label {
	font-size: 13.5px;
	font-weight: 800;
	color: var(--ink, #111111);
	min-width: 44px;
}
.jc-stepper {
	display: inline-flex;
	align-items: center;
	gap: 8px;
}
.jc-stepper-btn {
	width: 30px;
	height: 30px;
	border-radius: 999px;
	border: 1.5px solid var(--line, #cbd5e1);
	background: #ffffff;
	color: var(--ink, #111111);
	font-size: 15px;
	font-weight: 800;
	line-height: 1;
	display: grid;
	place-items: center;
	cursor: pointer;
}
.jc-stepper-btn:disabled {
	opacity: 0.35;
	cursor: not-allowed;
}
.jc-stepper-val {
	min-width: 24px;
	text-align: center;
	font-size: 14px;
	font-weight: 800;
	color: var(--ink, #111111);
	font-variant-numeric: tabular-nums;
}

@keyframes jcFadeIn {
	from { opacity: 0; }
	to { opacity: 1; }
}
@keyframes jcPopUp {
	from { opacity: 0; transform: scale(0.95) translateY(10px); }
	to { opacity: 1; transform: scale(1) translateY(0); }
}
@keyframes jcBubblePop {
	0% { transform: translateX(-50%) scale(0.9); }
	60% { transform: translateX(-50%) scale(1.08); }
	100% { transform: translateX(-50%) scale(1); }
}
@keyframes jcShake {
	10%, 90% { transform: translate3d(-2px, 0, 0); }
	20%, 80% { transform: translate3d(4px, 0, 0); }
	30%, 50%, 70% { transform: translate3d(-7px, 0, 0); }
	40%, 60% { transform: translate3d(7px, 0, 0); }
}
`;

async function compressOverlayImage(file: File, maxSize = 320): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onerror = () => reject(new Error("Read error"));
		reader.onload = () => {
			const img = new Image();
			img.onerror = () => reject(new Error("Image error"));
			img.onload = () => {
				const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
				const canvas = document.createElement("canvas");
				canvas.width = Math.max(1, Math.round(img.width * scale));
				canvas.height = Math.max(1, Math.round(img.height * scale));
				const ctx = canvas.getContext("2d");
				if (!ctx) return reject(new Error("Canvas error"));
				ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
				resolve(canvas.toDataURL("image/png"));
			};
			img.src = String(reader.result);
		};
		reader.readAsDataURL(file);
	});
}

function getPickableJerseys(teamOnly: boolean): PickableJersey[] {
	const catalog = listAllCatalogPieces()
		.filter((p) => {
			if (p.tag === "gear" || p.category === "footwear") return false;
			if (teamOnly) {
				if (p.teamEligible === false) return false;
				return p.teamEligible === true || p.category === "jersey";
			}
			return p.customizable !== false;
		})
		.map((p) => ({
			slug: p.slug,
			title: p.title,
			subtitle: p.era || p.category || "Jersey",
			price: p.price,
			image: p.photos?.[0] ?? `/catalog/${p.slug}-front.webp`,
			size: p.size || "L",
			category: p.category || "jersey",
			teamEligible: p.teamEligible ?? (p.category === "jersey"),
		}));
	if (catalog.length > 0) return catalog;
	if (teamOnly) return [];
	return FALLBACK_JERSEYS;
}

export function JerseyCustomizer() {
	const storeSettings = useStoreSettings();
	const search = useRouterState({
		select: (state) => (state.location.search as Record<string, unknown>) ?? {},
	});
	const initialSlug = typeof search.piece === "string" ? search.piece.trim() : "";
	const initialTeamMode = search.mode === "team";

	const [catalogTick, setCatalogTick] = useState(0);
	useEffect(() => {
		const refresh = () => setCatalogTick((t) => t + 1);
		window.addEventListener("victory:admin-update", refresh);
		return () => window.removeEventListener("victory:admin-update", refresh);
	}, []);

	const [isTeamOrder, setIsTeamOrder] = useState(() => initialTeamMode);

	const jerseys = useMemo(() => {
		void catalogTick;
		return getPickableJerseys(isTeamOrder);
	}, [catalogTick, isTeamOrder]);

	const [selectedJersey, setSelectedJersey] = useState<PickableJersey | null>(() => {
		if (!initialSlug) return null;
		return getPickableJerseys(initialTeamMode).find((j) => j.slug === initialSlug) ?? null;
	});

	// Keep synced when navigating with ?piece= or ?mode=team
	useEffect(() => {
		if (search.mode === "team") setIsTeamOrder(true);
		else if (search.mode === "single") setIsTeamOrder(false);
	}, [search.mode]);

	useEffect(() => {
		if (!initialSlug) return;
		const match = jerseys.find((j) => j.slug === initialSlug);
		if (match) {
			setSelectedJersey(match);
			setWizardStep(1);
			setWizardOpen(true);
			setHasCompletedWizard(false);
		}
	}, [initialSlug, jerseys]);

	// Popup step state
	const [wizardOpen, setWizardOpen] = useState(() => Boolean(initialSlug));
	const [hasCompletedWizard, setHasCompletedWizard] = useState(false);
	const [wizardStep, setWizardStep] = useState<WizardStep>(1);

	// ZERO auto-fill: all text fields start completely empty!
	const [customName, setCustomName] = useState("");
	const [customNumber, setCustomNumber] = useState("");
	const [selectedSize, setSelectedSize] = useState("L");
	const [teamQuantity, setTeamQuantity] = useState(11);
	const [sizeCounts, setSizeCounts] = useState<Record<string, number>>({
		S: 0,
		M: 0,
		L: 0,
		XL: 0,
		XXL: 0,
	});
	const [sleeveOption, setSleeveOption] = useState(SLEEVE_OPTIONS[0]!);
	const [selectedPatch, setSelectedPatch] = useState(PATCHES[0]!);

	const [crestMode, setCrestMode] = useState<"upload" | "preset">("upload");
	const [crestStyle, setCrestStyle] = useState(CREST_OPTIONS[0]!.label);
	const [logoDataUrl, setLogoDataUrl] = useState("");

	const [sponsorMode, setSponsorMode] = useState<"logo" | "text">("logo");
	const [sponsorText, setSponsorText] = useState("");
	const [sponsorLogoDataUrl, setSponsorLogoDataUrl] = useState("");

	const [uploadError, setUploadError] = useState<string | null>(null);
	const [stepError, setStepError] = useState<string | null>(null);
	const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});
	const [shaking, setShaking] = useState(false);
	const [addedToast, setAddedToast] = useState(false);

	const triggerShake = (message: string, fields: Record<string, boolean> = {}) => {
		setStepError(message);
		setInvalidFields(fields);
		setShaking(false);
		window.requestAnimationFrame(() => {
			setShaking(true);
			window.setTimeout(() => setShaking(false), 450);
		});
	};

	const clearError = () => {
		setStepError(null);
		setInvalidFields({});
	};

	const activePiece = selectedJersey ?? jerseys[0] ?? FALLBACK_JERSEYS[0]!;

	const teamDiscountPercent = isTeamOrder
		? getTeamDiscountPercent(storeSettings, teamQuantity)
		: 0;

	const singleUnitPrice = activePiece.price + selectedPatch.cost + sleeveOption.cost;
	const discountedUnitPrice = Math.round(singleUnitPrice * (1 - teamDiscountPercent / 100));
	const totalPrice = isTeamOrder ? discountedUnitPrice * teamQuantity : singleUnitPrice;

	const openForJersey = (jersey: PickableJersey) => {
		setSelectedJersey(jersey);
		setSelectedSize(SIZES.includes(jersey.size.toUpperCase()) ? jersey.size.toUpperCase() : "L");
		setWizardStep(1);
		clearError();
		setWizardOpen(true);
	};

	const totalSteps: WizardStep = isTeamOrder ? 6 : 5;
	const activeStepMeta = isTeamOrder
		? TEAM_STEP_META[wizardStep]
		: SINGLE_STEP_META[Math.min(wizardStep, 5) as 1 | 2 | 3 | 4 | 5];
	const allocatedTotal = SIZES.reduce((sum, sz) => sum + (sizeCounts[sz] ?? 0), 0);
	const remainingToAllocate = teamQuantity - allocatedTotal;
	const sizeBreakdownLabel = SIZES.filter((sz) => (sizeCounts[sz] ?? 0) > 0)
		.map((sz) => `${sz}: ${sizeCounts[sz]}`)
		.join(", ");

	const adjustTeamSize = (sz: string, delta: number) => {
		clearError();
		setSizeCounts((prev) => {
			const current = prev[sz] ?? 0;
			const others = SIZES.reduce((s, k) => (k === sz ? s : s + (prev[k] ?? 0)), 0);
			const maxForThis = Math.max(0, teamQuantity - others);
			const nextVal = Math.max(0, Math.min(maxForThis, current + delta));
			return { ...prev, [sz]: nextVal };
		});
	};

	const clampSizeCountsToQty = (nextQty: number) => {
		setTeamQuantity(nextQty);
		setSizeCounts((prev) => {
			let sum = SIZES.reduce((s, k) => s + (prev[k] ?? 0), 0);
			if (sum <= nextQty) return prev;
			const next = { ...prev };
			for (let i = SIZES.length - 1; i >= 0 && sum > nextQty; i -= 1) {
				const k = SIZES[i]!;
				const cur = next[k] ?? 0;
				const drop = Math.min(cur, sum - nextQty);
				next[k] = cur - drop;
				sum -= drop;
			}
			return next;
		});
	};

	const goStep = (next: WizardStep) => {
		clearError();
		const safeNext = Math.max(1, Math.min(totalSteps, next)) as WizardStep;
		setWizardStep(safeNext);
		setWizardOpen(true);
	};

	const sleeveStep: WizardStep = isTeamOrder ? 4 : 3;
	const crestStep: WizardStep = isTeamOrder ? 5 : 4;
	const sponsorStep: WizardStep = isTeamOrder ? 6 : 5;

	const advanceFromCurrentStep = (skipping: boolean) => {
		if (!skipping) {
			if (wizardStep === 1) {
				const missingName = !customName.trim();
				const missingNum = !customNumber.trim();
				if (missingName || missingNum) {
					triggerShake(
						missingName && missingNum
							? "Enter a player name and number, or tap Skip."
							: missingName
								? "Enter a player name, or tap Skip."
								: "Enter a shirt number, or tap Skip.",
						{ name: missingName, number: missingNum },
					);
					return;
				}
			}
			if (isTeamOrder && wizardStep === 3 && allocatedTotal !== teamQuantity) {
				triggerShake(
					allocatedTotal < teamQuantity
						? `Assign all ${teamQuantity} sizes (${remainingToAllocate} left), or tap Skip.`
						: `Size total exceeds ${teamQuantity}. Adjust counts or tap Skip.`,
					{ sizes: true },
				);
				return;
			}
			if (wizardStep === crestStep && crestMode === "upload" && !logoDataUrl) {
				triggerShake("Upload a badge image, pick a preset crest, or tap Skip.", { badge: true });
				return;
			}
			if (wizardStep === sponsorStep) {
				if (sponsorMode === "logo" && !sponsorLogoDataUrl) {
					triggerShake("Upload a sponsor logo, switch to text, or tap Skip.", { sponsor: true });
					return;
				}
				if (sponsorMode === "text" && !sponsorText.trim()) {
					triggerShake("Type a sponsor name, or tap Skip.", { sponsorText: true });
					return;
				}
			}
		}

		clearError();
		if (wizardStep < totalSteps) {
			setWizardStep((wizardStep + 1) as WizardStep);
		} else {
			setWizardOpen(false);
			setHasCompletedWizard(true);
		}
	};

	const handleUploadFile = async (
		file: File | undefined,
		setter: (dataUrl: string) => void,
	) => {
		if (!file) return;
		setUploadError(null);
		clearError();
		try {
			const compressed = await compressOverlayImage(file, 320);
			setter(compressed);
		} catch {
			setUploadError("Could not load that image. Please try PNG, JPG, or WebP.");
		}
	};

	const patchShortLabel =
		selectedPatch.id !== "none" ? selectedPatch.label.split("(")[0]?.trim() : undefined;

	const resolvedCrestLabel =
		crestMode === "upload"
			? logoDataUrl
				? "Uploaded Badge Image"
				: "Skipped"
			: crestStyle;

	const resolvedSponsorLabel =
		sponsorMode === "logo"
			? sponsorLogoDataUrl
				? "Uploaded Sponsor Logo"
				: "Skipped"
			: sponsorText.trim() || "Skipped";

	const resolvedBackPrint =
		customName.trim() || customNumber.trim()
			? `${customName.trim() || "No Name"} ${customNumber.trim() ? `#${customNumber.trim()}` : ""}`.trim()
			: "Skipped (Blank)";

	const handleAddCustomToBag = () => {
		const planId = `custom-jersey-${activePiece.slug}-${Date.now().toString(36)}`;
		const parts = [
			resolvedBackPrint,
			isTeamOrder
				? `Squad Order (${teamQuantity} Kits${sizeBreakdownLabel ? ` · ${sizeBreakdownLabel}` : ""})`
				: `Size ${selectedSize}`,
			sleeveOption.id,
			`Crest: ${resolvedCrestLabel}`,
			`Sponsor: ${resolvedSponsorLabel}`,
			...(patchShortLabel ? [patchShortLabel] : []),
			...(isTeamOrder && teamDiscountPercent > 0 ? [`${teamDiscountPercent}% Squad Discount`] : []),
		];

		useCartStore.getState().addLine({
			planId,
			title: isTeamOrder
				? `${activePiece.title} (Team Squad · ${teamQuantity} Kits)`
				: `${activePiece.title} (Custom Print)`,
			detail: parts.join(" · "),
			image: activePiece.image,
			slug: activePiece.slug,
			size: isTeamOrder ? (sizeBreakdownLabel || `Squad (${teamQuantity} Kits)`) : selectedSize,
			quantity: isTeamOrder ? teamQuantity : 1,
			shown: { units: isTeamOrder ? discountedUnitPrice : singleUnitPrice, money: UGX },
			customSpec: {
				category: isTeamOrder ? "team_kit" : "custom_jersey",
				modeLabel: isTeamOrder
					? teamDiscountPercent > 0
						? `Team Squad Order (${teamQuantity} Kits · ${teamDiscountPercent}% Bulk Discount)`
						: `Team Squad Order (${teamQuantity} Kits)`
					: "Official Jersey Printing",
				playerName: customName.trim() || undefined,
				playerNumber: customNumber.trim() || undefined,
				sponsorText: sponsorMode === "text" ? sponsorText.trim() || undefined : undefined,
				sleeveStyle: sleeveOption.id,
				patchLabel: patchShortLabel,
				crestStyle: resolvedCrestLabel,
				logoDataUrl: crestMode === "upload" && logoDataUrl ? logoDataUrl : undefined,
				sponsorLogoDataUrl:
					sponsorMode === "logo" && sponsorLogoDataUrl ? sponsorLogoDataUrl : undefined,
				size: isTeamOrder
					? (sizeBreakdownLabel || `Squad Mixed Sizes (${teamQuantity} Kits)`)
					: selectedSize,
				teamQuantity: isTeamOrder ? teamQuantity : undefined,
				squadDiscount: isTeamOrder && teamDiscountPercent > 0 ? `${teamDiscountPercent}%` : undefined,
				notes: isTeamOrder && sizeBreakdownLabel ? `Sizes: ${sizeBreakdownLabel}` : undefined,
			},
		});
		useCartStore.getState().openCart();
		setAddedToast(true);
		window.setTimeout(() => setAddedToast(false), 2400);
	};

	const buildWhatsAppUrl = () => {
		const hasImages =
			(crestMode === "upload" && Boolean(logoDataUrl)) ||
			(sponsorMode === "logo" && Boolean(sponsorLogoDataUrl));
		const lines = isTeamOrder
			? [
					`*VICTORY SPORTS HUB — TEAM SQUAD JERSEY ORDER*`,
					`- Jersey: ${activePiece.title}`,
					`- Squad Quantity: ${teamQuantity} Kits`,
					`- Size Breakdown: ${sizeBreakdownLabel || "To confirm on WhatsApp"}`,
					...(teamDiscountPercent > 0 ? [`- Bulk Discount: ${teamDiscountPercent}% OFF`] : []),
					`- Unit Price: UGX ${discountedUnitPrice.toLocaleString("en-US")} each`,
					`- Grand Total: UGX ${totalPrice.toLocaleString("en-US")}`,
					`- Sleeve Style: ${sleeveOption.id}`,
					`- Back Print Sample: ${resolvedBackPrint}`,
					`- Front Chest Badge: ${resolvedCrestLabel}`,
					`- Front Sponsor: ${resolvedSponsorLabel}`,
					`- Sleeve Patch: ${patchShortLabel ?? "None"}`,
					...(hasImages ? ["", "*Note:* Attaching team crest/sponsor image(s) below."] : []),
				]
			: [
					`*VICTORY SPORTS HUB — CUSTOM JERSEY ORDER*`,
					`- Jersey: ${activePiece.title}`,
					`- Size: ${selectedSize}`,
					`- Sleeve: ${sleeveOption.id}`,
					`- Back Print: ${resolvedBackPrint}`,
					`- Front Chest Badge: ${resolvedCrestLabel}`,
					`- Front Sponsor: ${resolvedSponsorLabel}`,
					`- Sleeve Patch: ${patchShortLabel ?? "None"}`,
					`- Total Price: UGX ${totalPrice.toLocaleString("en-US")}`,
					...(hasImages ? ["", "*Note:* Attaching crest/sponsor image(s) below."] : []),
				];
		return `https://wa.me/${VICTORY_PROFILE.whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
	};

	const showPicker = !selectedJersey || (!wizardOpen && !hasCompletedWizard);
	const stepNumbers: WizardStep[] = isTeamOrder ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];

	return (
		<div className="jc-page">
			<style>{JC_STYLES}</style>

			{/* Step-by-Step Guided Popup (NO preview image!) */}
			{wizardOpen && selectedJersey ? (
				<div
					className="jc-modal-backdrop"
					role="dialog"
					aria-modal="true"
					aria-label="Jersey Customization Steps"
				>
					<div className={`jc-modal${shaking ? " is-shaking" : ""}`}>
						<div className="jc-modal-head">
							<div>
								<div className="jc-step-kicker">
									Step {wizardStep} of {totalSteps} · {activeStepMeta.tag}
								</div>
								<h2 className="jc-modal-title">{activeStepMeta.heading}</h2>
							</div>
							<button
								type="button"
								className="jc-modal-close"
								onClick={() => {
									setWizardOpen(false);
									setHasCompletedWizard(true);
								}}
							>
								Close ✕
							</button>
						</div>

						<div className="jc-dots-bar">
							<div className="jc-dots" role="tablist" aria-label="Customization steps">
								{stepNumbers.map((s) => {
									const label = isTeamOrder
										? TEAM_STEP_META[s].heading
										: SINGLE_STEP_META[Math.min(s, 5) as 1 | 2 | 3 | 4 | 5].heading;
									return (
										<button
											key={s}
											type="button"
											className="jc-dot"
											aria-label={`Step ${s}: ${label}`}
											data-active={wizardStep === s ? "true" : undefined}
											data-done={wizardStep > s ? "true" : undefined}
											onClick={() => goStep(s)}
										/>
									);
								})}
							</div>
							<span style={{ fontSize: 12.5, fontWeight: 800, color: "var(--ink)", fontVariantNumeric: "tabular-nums" }}>
								{money(totalPrice, UGX)}
							</span>
						</div>

						<div className="jc-modal-body">
							<div key={wizardStep} className="jc-step-panel">
								{wizardStep === 1 ? (
									<div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 10 }}>
										<div>
											<label htmlFor="jc-step-name" className="jc-label">
												Player Name
											</label>
											<input
												id="jc-step-name"
												type="text"
												maxLength={14}
												className={`jc-input${invalidFields.name ? " is-error" : ""}`}
												placeholder="Enter name"
												value={customName}
												onChange={(e) => {
													setCustomName(e.target.value.toUpperCase());
													if (invalidFields.name) clearError();
												}}
												style={{ fontWeight: 700, letterSpacing: ".05em" }}
											/>
										</div>
										<div>
											<label htmlFor="jc-step-num" className="jc-label">
												Number #
											</label>
											<input
												id="jc-step-num"
												type="text"
												inputMode="numeric"
												maxLength={3}
												className={`jc-input${invalidFields.number ? " is-error" : ""}`}
												placeholder="#"
												value={customNumber}
												onChange={(e) => {
													setCustomNumber(e.target.value.replace(/[^0-9]/g, ""));
													if (invalidFields.number) clearError();
												}}
												style={{ fontWeight: 800, textAlign: "center" }}
											/>
										</div>
									</div>
								) : null}

								{wizardStep === 2 ? (
									isTeamOrder ? (
										<div className="jc-team-card">
											<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
												<span style={{ fontSize: 13.5, fontWeight: 800 }}>Slide Squad Size</span>
												{teamDiscountPercent > 0 ? (
													<span style={{ fontSize: 12.5, fontWeight: 800, color: "var(--accent)" }}>
														{teamDiscountPercent}% Bulk Discount
													</span>
												) : null}
											</div>
											<div className="jc-slider-wrap">
												<div
													key={teamQuantity}
													className="jc-slider-bubble"
													style={{
														left: `calc(${((teamQuantity - MIN_TEAM_QTY) / (MAX_TEAM_QTY - MIN_TEAM_QTY)) * 100}%)`,
													}}
												>
													{teamQuantity} Kits
												</div>
												<input
													type="range"
													min={MIN_TEAM_QTY}
													max={MAX_TEAM_QTY}
													step={1}
													value={teamQuantity}
													onChange={(e) => clampSizeCountsToQty(Number(e.target.value))}
													className="jc-range-slider"
													aria-label="Team Squad Quantity"
													style={{
														"--slider-pct": `${((teamQuantity - MIN_TEAM_QTY) / (MAX_TEAM_QTY - MIN_TEAM_QTY)) * 100}%`,
													} as React.CSSProperties}
												/>
												<div className="jc-slider-minmax">
													<span>Min: 5</span>
													<span>Max: 50</span>
												</div>
											</div>
											<div className="jc-qty-meta-row">
												<span>Unit price after discount</span>
												<strong>{money(discountedUnitPrice, UGX)} / kit</strong>
											</div>
										</div>
									) : (
										<div>
											<span className="jc-label">Select Size</span>
											<div className="jc-chips">
												{SIZES.map((sz) => (
													<button
														key={sz}
														type="button"
														className="jc-chip-btn"
														aria-pressed={selectedSize === sz}
														onClick={() => setSelectedSize(sz)}
													>
														{sz}
													</button>
												))}
											</div>
										</div>
									)
								) : null}

								{isTeamOrder && wizardStep === 3 ? (
									<div style={{ display: "grid", gap: 10 }}>
										<div className={`jc-alloc-bar${remainingToAllocate === 0 ? " is-complete" : ""}`}>
											<span>
												Allocated: {allocatedTotal} / {teamQuantity}
											</span>
											<span>
												{remainingToAllocate === 0
													? "Ready ✓"
													: `${remainingToAllocate} left`}
											</span>
										</div>
										<div className="jc-size-rows">
											{SIZES.map((sz) => {
												const count = sizeCounts[sz] ?? 0;
												const canInc = allocatedTotal < teamQuantity;
												return (
													<div key={sz} className="jc-size-row">
														<span className="jc-size-row-label">{sz}</span>
														<div className="jc-stepper">
															<button
																type="button"
																className="jc-stepper-btn"
																disabled={count === 0}
																aria-label={`Remove one ${sz}`}
																onClick={() => adjustTeamSize(sz, -1)}
															>
																−
															</button>
															<span className="jc-stepper-val">{count}</span>
															<button
																type="button"
																className="jc-stepper-btn"
																disabled={!canInc}
																aria-label={`Add one ${sz}`}
																onClick={() => adjustTeamSize(sz, 1)}
															>
																+
															</button>
														</div>
													</div>
												);
											})}
										</div>
									</div>
								) : null}

								{wizardStep === sleeveStep ? (
									<>
										<div>
											<span className="jc-label">Sleeve Length</span>
											<div className="jc-chips">
												{SLEEVE_OPTIONS.map((sl) => (
													<button
														key={sl.id}
														type="button"
														className="jc-chip-btn"
														aria-pressed={sleeveOption.id === sl.id}
														onClick={() => setSleeveOption(sl)}
													>
														{sl.label}
													</button>
												))}
											</div>
										</div>
										<div>
											<label htmlFor="jc-step-patch" className="jc-label">
												Sleeve Patch
											</label>
											<select
												id="jc-step-patch"
												className="jc-select"
												value={selectedPatch.id}
												onChange={(e) => {
													const found = PATCHES.find((p) => p.id === e.target.value);
													if (found) setSelectedPatch(found);
												}}
											>
												{PATCHES.map((p) => (
													<option key={p.id} value={p.id}>
														{p.label}
													</option>
												))}
											</select>
										</div>
									</>
								) : null}

								{wizardStep === crestStep ? (
									<div style={{ display: "grid", gap: 10 }}>
										{crestMode === "upload" ? (
											<div className="jc-upload-row">
												{logoDataUrl ? (
													<img src={logoDataUrl} alt="Badge" className="jc-upload-thumb" />
												) : null}
												<label className="jc-upload-btn">
													{logoDataUrl ? "Replace Badge" : "Upload Badge Image"}
													<input
														type="file"
														accept="image/*"
														style={{ display: "none" }}
														onChange={(e) => void handleUploadFile(e.target.files?.[0], setLogoDataUrl)}
													/>
												</label>
												{logoDataUrl ? (
													<button type="button" className="jc-clear-btn" onClick={() => setLogoDataUrl("")}>
														Remove
													</button>
												) : null}
											</div>
										) : (
											<div className="jc-chips">
												{CREST_OPTIONS.map((opt) => (
													<button
														key={opt.id}
														type="button"
														className="jc-chip-btn"
														aria-pressed={crestStyle === opt.label}
														onClick={() => {
															setCrestStyle(opt.label);
															clearError();
														}}
													>
														{opt.label}
													</button>
												))}
											</div>
										)}
										<button
											type="button"
											className="jc-alt-toggle"
											onClick={() => {
												clearError();
												setCrestMode((m) => (m === "upload" ? "preset" : "upload"));
											}}
										>
											{crestMode === "upload"
												? "Or pick a preset crest / no crest"
												: "← Upload badge image instead"}
										</button>
									</div>
								) : null}

								{wizardStep === sponsorStep ? (
									<div style={{ display: "grid", gap: 10 }}>
										{sponsorMode === "logo" ? (
											<div className="jc-upload-row">
												{sponsorLogoDataUrl ? (
													<img src={sponsorLogoDataUrl} alt="Sponsor" className="jc-upload-thumb" />
												) : null}
												<label className="jc-upload-btn">
													{sponsorLogoDataUrl ? "Replace Sponsor" : "Upload Sponsor Logo"}
													<input
														type="file"
														accept="image/*"
														style={{ display: "none" }}
														onChange={(e) =>
															void handleUploadFile(e.target.files?.[0], setSponsorLogoDataUrl)
														}
													/>
												</label>
												{sponsorLogoDataUrl ? (
													<button
														type="button"
														className="jc-clear-btn"
														onClick={() => setSponsorLogoDataUrl("")}
													>
														Remove
													</button>
												) : null}
											</div>
										) : (
											<input
												id="jc-step-sponsor"
												type="text"
												maxLength={24}
												className={`jc-input${invalidFields.sponsorText ? " is-error" : ""}`}
												placeholder="Enter sponsor text"
												value={sponsorText}
												onChange={(e) => {
													setSponsorText(e.target.value);
													if (invalidFields.sponsorText) clearError();
												}}
											/>
										)}
										<button
											type="button"
											className="jc-alt-toggle"
											onClick={() => {
												clearError();
												setSponsorMode((m) => (m === "logo" ? "text" : "logo"));
											}}
										>
											{sponsorMode === "logo"
												? "Or type sponsor text instead"
												: "← Upload sponsor logo instead"}
										</button>
									</div>
								) : null}

								{stepError ? <p className="jc-error-msg" role="alert">{stepError}</p> : null}
								{uploadError ? <p className="jc-error-msg" role="alert">{uploadError}</p> : null}
							</div>
						</div>

						<div className="jc-modal-foot">
							{wizardStep > 1 ? (
								<button
									type="button"
									className="jc-step-btn-secondary"
									onClick={() => goStep((wizardStep - 1) as WizardStep)}
								>
									← Back
								</button>
							) : (
								<button
									type="button"
									className="jc-step-btn-secondary"
									onClick={() => {
										setWizardOpen(false);
										setHasCompletedWizard(false);
										setSelectedJersey(null);
									}}
								>
									Change Jersey
								</button>
							)}

							<div className="jc-modal-foot-right">
								<button
									type="button"
									className="jc-step-btn-secondary"
									onClick={() => advanceFromCurrentStep(true)}
								>
									Skip
								</button>
								<button
									type="button"
									className="jc-step-btn-primary"
									onClick={() => advanceFromCurrentStep(false)}
								>
									{activeStepMeta.nextCta}
								</button>
							</div>
						</div>
					</div>
				</div>
			) : null}

			<div className="jc-top-row">
				<BackLink className="m-back" />
				<div className="jc-mode-tabs" role="tablist" aria-label="Order Mode">
					<button
						type="button"
						role="tab"
						aria-selected={!isTeamOrder}
						className="jc-mode-tab"
						data-active={!isTeamOrder ? "true" : undefined}
						onClick={() => setIsTeamOrder(false)}
					>
						Single Kit
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={isTeamOrder}
						className="jc-mode-tab"
						data-active={isTeamOrder ? "true" : undefined}
						onClick={() => setIsTeamOrder(true)}
					>
						Team Jerseys (5–50)
					</button>
				</div>
			</div>

			<div className="jc-header vs-enter-head" key={isTeamOrder ? "team-head" : "single-head"}>
				<div>
					<h1>{isTeamOrder ? "Team & Squad Jerseys" : "Custom Jersey Studio"}</h1>
					<p>
						{showPicker
							? "Select a jersey below to open the customization steps."
							: "Review your details below or tap any row to edit."}
					</p>
				</div>
			</div>

			{showPicker ? (
				jerseys.length === 0 ? (
					<div className="jc-card-section vs-enter-card" style={{ textAlign: "center", padding: "36px 20px" }}>
						<p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--ink)" }}>
							No jerseys are currently enabled for Team Orders.
						</p>
						<p style={{ margin: "6px 0 0", fontSize: 13.5, color: "var(--muted)" }}>
							An admin can enable Team Jerseys from Live Stock, or switch to Single Kit above.
						</p>
					</div>
				) : (
					<ul className="jc-picker-grid" key={isTeamOrder ? "team-grid" : "single-grid"}>
						{jerseys.map((jersey, idx) => (
							<li
								key={jersey.slug}
								className="vs-enter-card"
								style={{ "--enter-i": Math.min(idx, 10) } as React.CSSProperties}
							>
								<button
									type="button"
									className={`jc-picker-card${selectedJersey?.slug === jersey.slug ? " is-selected" : ""}`}
									onClick={() => openForJersey(jersey)}
								>
									<span className="jc-picker-media">
										<img src={jersey.image} alt={jersey.title} loading="lazy" />
									</span>
									<span className="jc-picker-body">
										<span className="jc-picker-title">{jersey.title}</span>
										<span className="jc-picker-meta">
											<span>{money(jersey.price, UGX)}</span>
											<span>{jersey.subtitle}</span>
										</span>
										<span className="jc-picker-cta">
											{isTeamOrder ? "Order for a Team →" : "Customize →"}
										</span>
									</span>
								</button>
							</li>
						))}
					</ul>
				)
			) : (
				<div className="jc-summary-wrap">
					<div className="jc-selected-bar">
						<img src={activePiece.image} alt={activePiece.title} className="jc-selected-thumb" />
						<div style={{ flex: 1, minWidth: 0 }}>
							<div style={{ fontSize: 15, fontWeight: 800, color: "var(--ink)" }}>
								{activePiece.title}
							</div>
							<div style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)", fontVariantNumeric: "tabular-nums" }}>
								Base: {money(activePiece.price, UGX)}
							</div>
						</div>
						<button
							type="button"
							className="jc-link-btn"
							onClick={() => {
								setHasCompletedWizard(false);
								setSelectedJersey(null);
							}}
						>
							Change
						</button>
					</div>

					<div className="jc-card-section">
						<div className="jc-summary-list">
							<button type="button" className="jc-sum-tile" onClick={() => goStep(1)}>
								<span>Back Print <em>Edit</em></span>
								<strong>{resolvedBackPrint}</strong>
							</button>
							<button type="button" className="jc-sum-tile" onClick={() => goStep(2)}>
								<span>{isTeamOrder ? "Squad Qty" : "Size"} <em>Edit</em></span>
								<strong>{isTeamOrder ? `${teamQuantity} Kits` : selectedSize}</strong>
							</button>
							{isTeamOrder ? (
								<button type="button" className="jc-sum-tile" onClick={() => goStep(3)}>
									<span>Size Breakdown <em>Edit</em></span>
									<strong>{sizeBreakdownLabel || "Skipped (Share on WhatsApp)"}</strong>
								</button>
							) : null}
							<button type="button" className="jc-sum-tile" onClick={() => goStep(sleeveStep)}>
								<span>Sleeve &amp; Patch <em>Edit</em></span>
								<strong>{sleeveOption.id}{patchShortLabel ? ` · ${patchShortLabel}` : ""}</strong>
							</button>
							<button type="button" className="jc-sum-tile" onClick={() => goStep(crestStep)}>
								<span>Front Crest <em>Edit</em></span>
								<strong>{resolvedCrestLabel}</strong>
							</button>
							<button type="button" className="jc-sum-tile" onClick={() => goStep(sponsorStep)}>
								<span>Front Sponsor <em>Edit</em></span>
								<strong>{resolvedSponsorLabel}</strong>
							</button>
						</div>
					</div>

					{isTeamOrder ? (
						<div className="jc-team-card">
							<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
								<span style={{ fontSize: 13.5, fontWeight: 800 }}>Squad Quantity</span>
								{teamDiscountPercent > 0 ? (
									<span style={{ fontSize: 12.5, fontWeight: 800, color: "var(--accent)" }}>
										{teamDiscountPercent}% Bulk Discount
									</span>
								) : null}
							</div>
							<div className="jc-slider-wrap">
								<div
									key={teamQuantity}
									className="jc-slider-bubble"
									style={{
										left: `calc(${((teamQuantity - MIN_TEAM_QTY) / (MAX_TEAM_QTY - MIN_TEAM_QTY)) * 100}%)`,
									}}
								>
									{teamQuantity} Kits
								</div>
								<input
									type="range"
									min={MIN_TEAM_QTY}
									max={MAX_TEAM_QTY}
									step={1}
									value={teamQuantity}
									onChange={(e) => clampSizeCountsToQty(Number(e.target.value))}
									className="jc-range-slider"
									aria-label="Team Squad Quantity"
									style={{
										"--slider-pct": `${((teamQuantity - MIN_TEAM_QTY) / (MAX_TEAM_QTY - MIN_TEAM_QTY)) * 100}%`,
									} as React.CSSProperties}
								/>
								<div className="jc-slider-minmax">
									<span>Min: 5 Kits</span>
									<span>Max: 50 Kits</span>
								</div>
							</div>
							<div style={{ fontSize: 12.5, color: "var(--muted)", display: "flex", justifyContent: "space-between" }}>
								<span>Unit price after discount:</span>
								<strong style={{ color: "var(--ink)" }}>{money(discountedUnitPrice, UGX)} each</strong>
							</div>
						</div>
					) : null}

					<div className="jc-total-box">
						<div>
							<div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: ".06em", color: "var(--muted)", fontWeight: 700 }}>
								{isTeamOrder ? `Team Total (${teamQuantity} Kits)` : "Total"}
							</div>
							<div style={{ fontSize: 22, fontWeight: 800, color: "var(--ink)", fontVariantNumeric: "tabular-nums" }}>
								{money(totalPrice, UGX)}
							</div>
						</div>
						<button type="button" className="jc-step-btn-secondary" onClick={() => goStep(1)}>
							Edit Steps
						</button>
					</div>

					<button type="button" className="jc-primary-btn" onClick={handleAddCustomToBag}>
						{addedToast ? "✓ Added to Your Bag!" : isTeamOrder ? "Add Team Order to Bag" : "Add Customized Kit to Bag"}
					</button>

					<a href={buildWhatsAppUrl()} target="_blank" rel="noreferrer" className="jc-wa-btn">
						Order on WhatsApp →
					</a>
				</div>
			)}
		</div>
	);
}
