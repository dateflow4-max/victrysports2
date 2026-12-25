import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { VICTORY_PROFILE } from "../../custom/store-profile";
import { useCartStore } from "../../lib/cart";
import { money } from "../../lib/checkout/order";
import { listAllCatalogPieces, UGX } from "../dev-catalog";
import { BackLink } from "./Back";

type WizardStep = 1 | 2 | 3 | 4 | 5;

type PresetJersey = {
	id: string;
	slug: string;
	name: string;
	team: string;
	price: number;
	image: string;
	sideImage?: string;
	defaultName: string;
	defaultNumber: string;
	fontColor: string;
	accentColor: string;
	bgTone: string;
};

const PRESET_JERSEYS: PresetJersey[] = [
	{
		id: "portugal-ronaldo",
		slug: "racing-stripe-football-jersey",
		name: "Portugal Ronaldo #7 Polo Jersey",
		team: "Portugal Match Edition",
		price: 145000,
		image: "/catalog/racing-stripe-football-jersey-front.webp",
		sideImage: "/catalog/racing-stripe-football-jersey-side.webp",
		defaultName: "RONALDO",
		defaultNumber: "7",
		fontColor: "#ffffff",
		accentColor: "#d97706",
		bgTone: "#1c1917",
	},
	{
		id: "crimson-classic-match-jersey",
		slug: "crimson-classic-match-jersey",
		name: "Crimson Classic #7 Match Jersey",
		team: "Retro Pro",
		price: 135000,
		image: "/catalog/crimson-classic-match-jersey-front.webp",
		sideImage: "/catalog/crimson-classic-match-jersey-side.webp",
		defaultName: "VICTORY",
		defaultNumber: "7",
		fontColor: "#ffffff",
		accentColor: "#dc2626",
		bgTone: "#450a0a",
	},
	{
		id: "emerald-gold-club-jersey",
		slug: "emerald-gold-club-jersey",
		name: "Emerald & Gold Match Jersey",
		team: "Match Spec",
		price: 140000,
		image: "/catalog/emerald-gold-club-jersey-front.webp",
		sideImage: "/catalog/emerald-gold-club-jersey-side.webp",
		defaultName: "KAMPALA",
		defaultNumber: "10",
		fontColor: "#fef08a",
		accentColor: "#eab308",
		bgTone: "#064e3b",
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

const STEP_META: Record<
	WizardStep,
	{ tag: string; heading: string; nextCta: string; side: "back" | "front" }
> = {
	1: { tag: "Back Print", heading: "Name & Number", nextCta: "Next: Size →", side: "back" },
	2: { tag: "Fit", heading: "Select Size", nextCta: "Next: Sleeve →", side: "back" },
	3: { tag: "Cut & Patch", heading: "Sleeve & Patch", nextCta: "Flip to Front →", side: "back" },
	4: { tag: "Front Crest", heading: "Upload Chest Badge", nextCta: "Next: Sponsor →", side: "front" },
	5: { tag: "Front Sponsor", heading: "Upload Sponsor Logo", nextCta: "Finish Kit ✓", side: "front" },
};

const JC_STYLES = `
.jc-page { max-width: 1100px; margin: 0 auto; padding: 14px var(--pad) 88px; }
.jc-top-row { margin-bottom: 14px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.jc-header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
.jc-header h1 { font-size: clamp(22px, 3vw, 32px); font-weight: 800; letter-spacing: -.025em; margin: 0 0 4px; color: var(--ink); line-height: 1.08; }
.jc-header p { color: var(--muted); font-size: 13.5px; margin: 0; }
.dc .jc-wizard-reopen {
	display: inline-flex;
	align-items: center;
	gap: 7px;
	min-height: 38px;
	padding: 0 15px;
	border-radius: 999px;
	border: 1.5px solid var(--ink);
	background: var(--paper);
	color: var(--ink) !important;
	font-size: 12.5px;
	font-weight: 700;
	white-space: nowrap;
	transition: background .18s, color .18s;
}
.dc .jc-wizard-reopen:hover {
	background: var(--ink) !important;
	color: #ffffff !important;
}

.jc-grid { display: grid; grid-template-columns: minmax(0, 0.94fr) minmax(0, 1.08fr); gap: 30px; align-items: start; }
@media (max-width: 860px) { .jc-grid { grid-template-columns: 1fr; gap: 20px; } }

.jc-stage-col { display: flex; flex-direction: column; gap: 12px; position: sticky; top: 88px; }
@media (max-width: 860px) { .jc-stage-col { position: static; } }

/* 3D Flippable Jersey Card */
.jc-flip-scene { perspective: 1200px; width: 100%; }
.jc-flip-inner {
	position: relative;
	width: 100%;
	aspect-ratio: 4 / 4.6;
	transform-style: preserve-3d;
	transition: transform .88s cubic-bezier(.22, 1, .36, 1);
}
.jc-flip-inner.is-front { transform: rotateY(180deg); }
.jc-face {
	position: absolute;
	inset: 0;
	backface-visibility: hidden;
	-webkit-backface-visibility: hidden;
	border-radius: 18px;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	box-shadow: 0 18px 40px rgba(0, 0, 0, 0.14);
	overflow: hidden;
	border: 1px solid var(--line);
	padding: 28px 18px;
}
.jc-face.is-front-face { transform: rotateY(180deg); }
.jc-canvas-photo {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	object-fit: contain;
	opacity: 0.25;
	filter: contrast(1.06);
	pointer-events: none;
	user-select: none;
}

.jc-flip-wrap {
	align-self: center;
	display: inline-flex;
	align-items: center;
	background: #18181b;
	border: 1px solid rgba(255, 255, 255, 0.16);
	border-radius: 999px;
	padding: 4px;
	gap: 4px;
	box-shadow: 0 8px 20px rgba(0, 0, 0, 0.16);
}
.dc .jc-flip-btn {
	min-height: 34px;
	padding: 0 15px;
	border: 0;
	border-radius: 999px;
	background: transparent !important;
	color: #f8fafc !important;
	font-size: 12px;
	font-weight: 700;
	letter-spacing: .02em;
	cursor: pointer;
	transition: background .2s ease, color .2s ease;
	white-space: nowrap;
}
.dc .jc-flip-btn[aria-pressed="true"] {
	background: #ffffff !important;
	color: #111111 !important;
}

.jc-crest-spot {
	position: absolute;
	top: 18%;
	right: 18%;
	width: 56px;
	height: 56px;
	border-radius: 12px;
	background: rgba(255, 255, 255, 0.14);
	border: 1px dashed rgba(255, 255, 255, 0.44);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 4px;
	z-index: 3;
	backdrop-filter: blur(2px);
}
.jc-crest-spot img { width: 100%; height: 100%; object-fit: contain; border-radius: 6px; }
.jc-sponsor-spot {
	position: relative;
	z-index: 3;
	margin-top: 16px;
	width: 72%;
	min-height: 68px;
	padding: 10px 14px;
	border-radius: 14px;
	border: 1px dashed rgba(255, 255, 255, 0.36);
	background: rgba(0, 0, 0, 0.24);
	display: flex;
	align-items: center;
	justify-content: center;
	text-align: center;
}
.jc-sponsor-spot img { max-width: 100%; max-height: 64px; object-fit: contain; }

.jc-controls { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.jc-selected-bar {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 12px 14px;
	border-radius: 14px;
	border: 1px solid var(--line);
	background: var(--soft);
}
.jc-selected-thumb {
	width: 50px;
	height: 50px;
	border-radius: 10px;
	background: #ffffff;
	border: 1px solid var(--line);
	object-fit: contain;
	padding: 3px;
	flex: none;
}

.jc-card-section {
	padding: 16px;
	border: 1px solid var(--line);
	border-radius: 14px;
	background: var(--paper);
	display: grid;
	gap: 12px;
}
.jc-section-head {
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
}

.jc-label {
	display: block;
	font-size: 11px;
	font-weight: 800;
	margin-bottom: 6px;
	text-transform: uppercase;
	letter-spacing: .06em;
	color: var(--ink);
}
.jc-input, .jc-select {
	width: 100%;
	min-height: 44px;
	padding: 8px 13px;
	border: 1.5px solid #c7c3ba;
	border-radius: 10px;
	background: #ffffff;
	color: var(--ink);
	font: inherit;
	font-size: 14px;
	box-sizing: border-box;
	transition: border-color .16s ease, box-shadow .16s ease;
}
.jc-input::placeholder { color: #8c887e; font-weight: 400; }
.jc-input:focus, .jc-select:focus {
	outline: none;
	border-color: var(--accent);
	box-shadow: 0 0 0 3px rgba(34, 54, 255, 0.14);
}

.jc-chips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
@media (min-width: 480px) {
	.jc-chips { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
.dc .jc-chip-btn {
	width: 100%;
	min-height: 44px;
	padding: 8px 12px;
	border-radius: 10px;
	border: 1.5px solid #c7c3ba;
	background: #ffffff;
	color: var(--ink) !important;
	font: inherit;
	font-size: 13px;
	font-weight: 700;
	line-height: 1.25;
	text-align: center;
	cursor: pointer;
	white-space: normal;
	word-break: break-word;
	display: flex;
	align-items: center;
	justify-content: center;
	transition: background .18s ease, color .18s ease, border-color .18s ease;
}
.dc .jc-chip-btn:hover { border-color: var(--ink); }
.dc .jc-chip-btn[aria-pressed="true"] {
	background: var(--ink) !important;
	border-color: var(--ink);
	color: #ffffff !important;
}

.dc .jc-alt-toggle {
	justify-self: start;
	padding: 4px 0;
	border: 0;
	background: transparent !important;
	color: var(--accent) !important;
	font: inherit;
	font-size: 12.5px;
	font-weight: 700;
	text-decoration: underline;
	text-underline-offset: 3px;
	cursor: pointer;
}

.jc-upload-row {
	display: flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
	padding: 12px 14px;
	border: 1.5px dashed #b9b5ac;
	border-radius: 12px;
	background: var(--soft);
}
.jc-upload-thumb {
	width: 46px;
	height: 46px;
	border-radius: 8px;
	object-fit: contain;
	background: #ffffff;
	border: 1px solid var(--line);
}
.jc-upload-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-height: 40px;
	padding: 0 16px;
	border-radius: 10px;
	background: var(--ink);
	color: #ffffff !important;
	font-size: 13px;
	font-weight: 700;
	white-space: nowrap;
	cursor: pointer;
}
.dc .jc-clear-btn {
	min-height: 36px;
	padding: 0 10px;
	border-radius: 8px;
	border: 1px solid var(--line);
	background: #ffffff;
	color: #b91c1c !important;
	font-size: 12px;
	font-weight: 600;
	cursor: pointer;
}

.jc-summary-pills {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
	gap: 8px;
}
.dc .jc-sum-tile {
	text-align: left;
	padding: 11px 12px;
	border-radius: 10px;
	background: var(--soft);
	border: 1px solid var(--line);
	cursor: pointer;
	transition: border-color .16s ease, background .16s ease;
}
.dc .jc-sum-tile:hover {
	border-color: var(--accent);
	background: #ffffff !important;
}
.jc-sum-tile span {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 6px;
	font-size: 10.5px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: .06em;
	color: var(--muted);
}
.jc-sum-tile strong {
	display: block;
	margin-top: 3px;
	font-size: 13.5px;
	color: var(--ink);
	word-break: break-word;
}

.jc-total-box {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 12px;
	padding: 16px 18px;
	border-radius: 14px;
	background: var(--soft);
	border: 1px solid var(--line);
}
.dc .jc-primary-btn {
	width: 100%;
	min-height: 50px;
	padding: 0 20px;
	border-radius: 999px;
	border: 0;
	background: var(--accent) !important;
	color: #ffffff !important;
	font: inherit;
	font-size: 15px;
	font-weight: 700;
	cursor: pointer;
	transition: background .2s ease;
}
.dc .jc-primary-btn:hover { background: var(--ink) !important; color: #ffffff !important; }
.dc .jc-wa-btn {
	width: 100%;
	min-height: 50px;
	padding: 0 20px;
	border-radius: 999px;
	background: #16a34a !important;
	color: #ffffff !important;
	font: inherit;
	font-size: 14px;
	font-weight: 700;
	text-decoration: none;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	transition: background .2s ease;
}
.dc .jc-wa-btn:hover { background: #15803d !important; color: #ffffff !important; }

/* Team Jerseys & Interactive Slider */
.jc-order-type-row {
	display: flex;
	background: var(--soft);
	padding: 4px;
	border-radius: 12px;
	border: 1.5px solid var(--line);
	gap: 6px;
}
.dc .jc-type-btn {
	flex: 1;
	padding: 9px 12px;
	font-size: 13px;
	font-weight: 700;
	border: none;
	background: transparent;
	color: var(--muted);
	border-radius: 9px;
	cursor: pointer;
	transition: all .16s ease;
	text-align: center;
}
.dc .jc-type-btn[data-active="true"] {
	background: #ffffff !important;
	color: var(--ink) !important;
	box-shadow: 0 2px 8px rgba(0,0,0,0.06);
}
.jc-team-card {
	padding: 16px;
	border: 1.5px solid var(--accent);
	border-radius: 14px;
	background: #ffffff;
	display: grid;
	gap: 12px;
	box-shadow: 0 4px 16px rgba(34, 54, 255, 0.06);
	animation: jc-fade 0.22s ease-out;
}
.jc-slider-wrap {
	position: relative;
	padding-top: 38px;
	padding-bottom: 6px;
}
.jc-slider-bubble {
	position: absolute;
	top: 0;
	transform: translateX(-50%);
	background: #121212;
	color: #ffffff;
	padding: 5px 11px;
	border-radius: 999px;
	font-size: 12px;
	font-weight: 800;
	white-space: nowrap;
	pointer-events: none;
	box-shadow: 0 3px 10px rgba(0,0,0,0.22);
	animation: jc-bubble-pop 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
	transition: left 0.06s ease-out;
	display: flex;
	align-items: center;
	gap: 5px;
	z-index: 10;
}
.jc-slider-bubble::after {
	content: "";
	position: absolute;
	bottom: -4px;
	left: 50%;
	transform: translateX(-50%);
	border-width: 4px 4px 0;
	border-style: solid;
	border-color: #121212 transparent transparent;
	display: block;
	width: 0;
}
@keyframes jc-bubble-pop {
	0% { transform: translateX(-50%) scale(0.8); opacity: 0; }
	100% { transform: translateX(-50%) scale(1); opacity: 1; }
}
.jc-range-slider {
	-webkit-appearance: none;
	appearance: none;
	width: 100%;
	height: 8px;
	border-radius: 999px;
	background: linear-gradient(to right, var(--accent) 0%, var(--accent) var(--slider-pct, 25%), #e2e8f0 var(--slider-pct, 25%), #e2e8f0 100%);
	outline: none;
	cursor: pointer;
}
.jc-range-slider::-webkit-slider-thumb {
	-webkit-appearance: none;
	appearance: none;
	width: 24px;
	height: 24px;
	border-radius: 50%;
	background: #ffffff;
	border: 3px solid var(--accent);
	box-shadow: 0 2px 8px rgba(34, 54, 255, 0.4);
	cursor: grab;
	transition: transform .12s ease, box-shadow .12s ease;
}
.jc-range-slider::-webkit-slider-thumb:active {
	cursor: grabbing;
	transform: scale(1.22);
	box-shadow: 0 0 0 6px rgba(34, 54, 255, 0.25);
}
.jc-range-slider::-moz-range-thumb {
	width: 24px;
	height: 24px;
	border-radius: 50%;
	background: #ffffff;
	border: 3px solid var(--accent);
	box-shadow: 0 2px 8px rgba(34, 54, 255, 0.4);
	cursor: grab;
}
.jc-slider-minmax {
	display: flex;
	justify-content: space-between;
	align-items: center;
	font-size: 11px;
	font-weight: 700;
	color: var(--muted);
	margin-top: 6px;
}
.jc-squad-chips {
	display: flex;
	gap: 6px;
	overflow-x: auto;
	scrollbar-width: none;
	padding-bottom: 2px;
}
.jc-squad-chips::-webkit-scrollbar { display: none; }
.dc .jc-squad-chip {
	flex: none;
	padding: 5px 10px;
	border-radius: 8px;
	border: 1px solid var(--line);
	background: var(--soft);
	font-size: 11px;
	font-weight: 700;
	color: var(--ink);
	cursor: pointer;
	transition: all .16s ease;
	white-space: nowrap;
}
.dc .jc-squad-chip[data-active="true"] {
	background: var(--ink) !important;
	color: #ffffff !important;
	border-color: var(--ink);
}

/* Zero-scroll Smooth Blurred Micro-Step Modal */
.jc-modal-backdrop {
	position: fixed;
	inset: 0;
	z-index: 75;
	background: rgba(12, 14, 18, 0.62);
	backdrop-filter: blur(14px);
	-webkit-backdrop-filter: blur(14px);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 14px;
	overflow: hidden;
	animation: jc-fade .36s ease;
}
@keyframes jc-fade { from { opacity: 0; } to { opacity: 1; } }
.jc-modal {
	width: min(540px, 100%);
	max-height: 94dvh;
	background: var(--paper, #ffffff);
	color: var(--ink, #121212);
	border: 1.5px solid var(--line);
	border-radius: 22px;
	box-shadow: 0 28px 80px rgba(0, 0, 0, 0.36);
	display: flex;
	flex-direction: column;
	overflow: hidden;
	animation: jc-pop .42s cubic-bezier(.16, 1, .3, 1);
}
@keyframes jc-pop {
	from { opacity: 0; transform: translateY(16px) scale(0.96); }
	to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes jc-step-slide {
	from { opacity: 0; transform: translateX(14px); }
	to { opacity: 1; transform: translateX(0); }
}
.jc-modal-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	padding: 14px 18px;
	border-bottom: 1px solid var(--line);
}
.jc-step-pill {
	font-size: 11px;
	font-weight: 800;
	text-transform: uppercase;
	letter-spacing: .07em;
	color: var(--accent);
}
.jc-modal-title {
	margin: 2px 0 0;
	font-size: 17px;
	font-weight: 800;
	color: var(--ink);
	line-height: 1.2;
}
.dc .jc-modal-close {
	min-height: 32px;
	padding: 0 12px;
	border-radius: 999px;
	border: 1px solid var(--line);
	background: var(--soft);
	color: var(--ink) !important;
	font-size: 12px;
	font-weight: 700;
	white-space: nowrap;
	flex-shrink: 0;
}
.jc-dots-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	padding: 9px 18px;
	background: var(--soft);
	border-bottom: 1px solid var(--line);
}
.jc-dots {
	display: flex;
	align-items: center;
	gap: 6px;
}
.dc .jc-dot {
	width: 22px;
	height: 6px;
	padding: 0;
	border: 0;
	border-radius: 999px;
	background: #d4d4d8 !important;
	cursor: pointer;
	transition: width .28s ease, background-color .28s ease;
}
.dc .jc-dot[data-active="true"] {
	width: 34px;
	background: var(--accent) !important;
}
.dc .jc-dot[data-done="true"] {
	background: #16a34a !important;
}
.jc-modal-body {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 14px 18px;
	overflow: hidden;
}
.jc-modal-preview .jc-flip-inner {
	aspect-ratio: 4 / 2.75;
	max-height: 220px;
}
.jc-modal-preview .jc-face {
	padding: 16px 14px;
}
.jc-step-panel {
	display: grid;
	gap: 10px;
	animation: jc-step-slide .38s cubic-bezier(.16, 1, .3, 1);
}
.jc-modal-foot {
	display: flex;
	flex-wrap: nowrap;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding: 12px 18px;
	border-top: 1px solid var(--line);
	background: var(--soft);
}
.jc-modal-foot-right {
	display: inline-flex;
	align-items: center;
	flex-wrap: nowrap;
	gap: 8px;
	margin-left: auto;
}
.dc .jc-step-btn-secondary {
	min-height: 40px;
	padding: 0 14px;
	border-radius: 999px;
	border: 1px solid #c7c3ba;
	background: #ffffff !important;
	color: var(--ink) !important;
	font-size: 13px;
	font-weight: 700;
	white-space: nowrap;
	flex-shrink: 0;
}
.dc .jc-step-btn-secondary:hover { border-color: var(--ink); }
.dc .jc-step-btn-primary {
	min-height: 40px;
	padding: 0 18px;
	border-radius: 999px;
	border: 0;
	background: var(--accent) !important;
	color: #ffffff !important;
	font-size: 13px;
	font-weight: 700;
	white-space: nowrap;
	flex-shrink: 0;
}
.dc .jc-step-btn-primary:hover { background: var(--ink) !important; }

@media (max-width: 560px) {
	.jc-modal { border-radius: 18px; }
	.jc-modal-head, .jc-dots-bar, .jc-modal-body, .jc-modal-foot { padding-left: 14px; padding-right: 14px; }
	.jc-modal-preview .jc-flip-inner { max-height: 175px; }
	.dc .jc-step-btn-secondary { padding: 0 12px; font-size: 12.5px; }
	.dc .jc-step-btn-primary { padding: 0 14px; font-size: 12.5px; }
}
`;

async function compressOverlayImage(file: File, maxDim = 320): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onerror = () => reject(new Error("Could not read file"));
		reader.onload = () => {
			const img = new Image();
			img.onerror = () => reject(new Error("Invalid image"));
			img.onload = () => {
				const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
				const width = Math.max(1, Math.round(img.width * scale));
				const height = Math.max(1, Math.round(img.height * scale));
				const canvas = document.createElement("canvas");
				canvas.width = width;
				canvas.height = height;
				const ctx = canvas.getContext("2d");
				if (!ctx) {
					resolve(String(reader.result ?? ""));
					return;
				}
				ctx.drawImage(img, 0, 0, width, height);
				const hasAlpha = file.type === "image/png" || file.type === "image/webp";
				resolve(canvas.toDataURL(hasAlpha ? "image/png" : "image/jpeg", 0.78));
			};
			img.src = String(reader.result ?? "");
		};
		reader.readAsDataURL(file);
	});
}

function CrestGraphic(props: { crestStyle: string; accentColor: string }) {
	if (props.crestStyle === "No Crest" || props.crestStyle === "Minimal / No Crest") return null;
	return (
		<svg viewBox="0 0 40 44" width="36" height="40" aria-hidden="true">
			<path
				d="M20 3 L35 9 V22 C35 31 27.5 38.5 20 41 C12.5 38.5 5 31 5 22 V9 Z"
				fill={props.crestStyle === "Gold Shield" ? "#eab308" : props.accentColor}
				stroke="#ffffff"
				strokeWidth="2"
			/>
			<path d="M13 17 L20 11 L27 17 L24.5 26 H15.5 Z" fill="#ffffff" opacity="0.92" />
		</svg>
	);
}

function JerseyFlipStage(props: {
	activePiece: PresetJersey;
	viewSide: "back" | "front";
	compact?: boolean;
	customName: string;
	customNumber: string;
	selectedSize: string;
	sleeveLabel: string;
	patchShortLabel?: string;
	crestMode: "preset" | "upload";
	crestStyle: string;
	logoDataUrl: string;
	sponsorMode: "text" | "logo";
	sponsorText: string;
	sponsorLogoDataUrl: string;
	onCrestClick?: () => void;
	onSponsorClick?: () => void;
}) {
	const {
		activePiece,
		viewSide,
		compact = false,
		customName,
		customNumber,
		selectedSize,
		sleeveLabel,
		patchShortLabel,
		crestMode,
		crestStyle,
		logoDataUrl,
		sponsorMode,
		sponsorText,
		sponsorLogoDataUrl,
	} = props;

	const cardBg = `radial-gradient(circle at 50% 35%, rgba(255,255,255,0.09) 0%, rgba(0,0,0,0.48) 100%), ${activePiece.bgTone}`;

	return (
		<div className="jc-flip-scene">
			<div className={viewSide === "front" ? "jc-flip-inner is-front" : "jc-flip-inner"}>
				{/* BACK FACE */}
				<div className="jc-face" style={{ background: cardBg }}>
					<img
						src={activePiece.image}
						alt={`${activePiece.name} back preview`}
						className="jc-canvas-photo"
						referrerPolicy="no-referrer"
					/>
					<div
						style={{
							position: "absolute",
							top: 0,
							width: "44%",
							height: compact ? 14 : 20,
							borderBottomLeftRadius: 36,
							borderBottomRightRadius: 36,
							borderBottom: `4px solid ${activePiece.accentColor}`,
							background: "rgba(0,0,0,0.28)",
							zIndex: 2,
						}}
					/>
					<div style={{ position: "absolute", top: 14, left: 12, zIndex: 4 }}>
						<span
							style={{
								background: "rgba(255,255,255,0.18)",
								color: "#ffffff",
								padding: "3px 9px",
								borderRadius: 999,
								fontSize: 10,
								fontWeight: 700,
								letterSpacing: ".05em",
								textTransform: "uppercase",
							}}
						>
							{sleeveLabel}
						</span>
					</div>
					{patchShortLabel ? (
						<div
							style={{
								position: "absolute",
								top: 14,
								right: 12,
								background: "rgba(255,255,255,0.92)",
								color: "#0f172a",
								padding: "3px 9px",
								borderRadius: 999,
								fontSize: 10,
								fontWeight: 800,
								textTransform: "uppercase",
								zIndex: 4,
							}}
						>
							★ {patchShortLabel}
						</div>
					) : null}

					<div
						style={{
							fontSize: compact ? "clamp(16px, 2.8vw, 24px)" : "clamp(20px, 3.6vw, 32px)",
							fontWeight: 900,
							letterSpacing: "0.14em",
							textTransform: "uppercase",
							color: activePiece.fontColor,
							textShadow: "0 3px 8px rgba(0,0,0,0.45)",
							transform: "perspective(400px) rotateX(8deg)",
							marginBottom: compact ? 2 : 8,
							textAlign: "center",
							wordBreak: "break-word",
							maxWidth: "88%",
							zIndex: 3,
						}}
					>
						{customName.trim() || "YOUR NAME"}
					</div>
					<div
						style={{
							fontSize: compact ? "clamp(54px, 9vw, 84px)" : "clamp(72px, 12vw, 118px)",
							fontWeight: 900,
							lineHeight: 0.9,
							letterSpacing: "-0.04em",
							color: activePiece.fontColor,
							textShadow: `0 8px 24px rgba(0,0,0,0.45), 2px 2px 0 ${activePiece.accentColor}`,
							fontFamily: "Impact, Haettenschweiler, 'Arial Black', sans-serif",
							transform: "perspective(400px) rotateX(6deg)",
							textAlign: "center",
							zIndex: 3,
						}}
					>
						{customNumber.trim() || "10"}
					</div>
					<div
						style={{
							position: "absolute",
							bottom: 12,
							left: 14,
							fontSize: 10,
							fontWeight: 700,
							letterSpacing: ".1em",
							textTransform: "uppercase",
							color: "rgba(255,255,255,0.75)",
							zIndex: 3,
						}}
					>
						BACK VIEW · SIZE {selectedSize}
					</div>
				</div>

				{/* FRONT FACE */}
				<div className="jc-face is-front-face" style={{ background: cardBg }}>
					<img
						src={activePiece.image}
						alt={`${activePiece.name} front preview`}
						className="jc-canvas-photo"
						referrerPolicy="no-referrer"
					/>
					<div
						style={{
							position: "absolute",
							top: 0,
							width: "44%",
							height: compact ? 14 : 20,
							borderBottomLeftRadius: 36,
							borderBottomRightRadius: 36,
							borderBottom: `4px solid ${activePiece.accentColor}`,
							background: "rgba(0,0,0,0.28)",
							zIndex: 2,
						}}
					/>
					<button
						type="button"
						onClick={props.onCrestClick}
						className="jc-crest-spot"
						title="Edit badge / crest"
						style={{ cursor: props.onCrestClick ? "pointer" : "default" }}
					>
						{crestMode === "upload" && logoDataUrl ? (
							<img src={logoDataUrl} alt="Uploaded crest" />
						) : crestMode === "upload" ? (
							<span style={{ fontSize: 9, fontWeight: 700, color: "#fff", textAlign: "center", lineHeight: 1.15 }}>
								BADGE
							</span>
						) : (
							<CrestGraphic crestStyle={crestStyle} accentColor={activePiece.accentColor} />
						)}
					</button>

					<button
						type="button"
						onClick={props.onSponsorClick}
						className="jc-sponsor-spot"
						title="Edit chest sponsor"
						style={{ cursor: props.onSponsorClick ? "pointer" : "default" }}
					>
						{sponsorMode === "logo" && sponsorLogoDataUrl ? (
							<img src={sponsorLogoDataUrl} alt="Sponsor logo" />
						) : sponsorMode === "logo" ? (
							<span style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".08em", color: "rgba(255,255,255,0.82)", textTransform: "uppercase" }}>
								SPONSOR LOGO SPOT
							</span>
						) : (
							<span
								style={{
									fontSize: compact ? "clamp(14px, 2.4vw, 20px)" : "clamp(16px, 2.8vw, 24px)",
									fontWeight: 900,
									letterSpacing: ".1em",
									textTransform: "uppercase",
									color: activePiece.fontColor,
									textShadow: "0 3px 10px rgba(0,0,0,0.45)",
									wordBreak: "break-word",
								}}
							>
								{sponsorText.trim() || "SPONSOR TEXT"}
							</span>
						)}
					</button>

					<div
						style={{
							position: "absolute",
							bottom: 12,
							left: 14,
							fontSize: 10,
							fontWeight: 700,
							letterSpacing: ".1em",
							textTransform: "uppercase",
							color: "rgba(255,255,255,0.75)",
							zIndex: 3,
						}}
					>
						FRONT VIEW · SIZE {selectedSize}
					</div>
				</div>
			</div>
		</div>
	);
}

export function JerseyCustomizer() {
	const search = useRouterState({
		select: (state) => (state.location.search as Record<string, unknown>) ?? {},
	});
	const initialSlug = typeof search.piece === "string" ? search.piece.trim() : "";

	const [catalogTick, setCatalogTick] = useState(0);
	useEffect(() => {
		const refresh = () => setCatalogTick((t) => t + 1);
		window.addEventListener("victory:admin-update", refresh);
		return () => window.removeEventListener("victory:admin-update", refresh);
	}, []);

	const matchedCatalogPiece = initialSlug
		? listAllCatalogPieces().find((p) => p.slug === initialSlug) ?? null
		: null;
	const matchedPresetFallback = initialSlug
		? PRESET_JERSEYS.find((p) => p.slug === initialSlug) ?? null
		: null;

	const [selectedPreset, setSelectedPreset] = useState<PresetJersey>(
		() => matchedPresetFallback ?? PRESET_JERSEYS[0]!,
	);

	useEffect(() => {
		if (!initialSlug) return;
		const piece = listAllCatalogPieces().find((p) => p.slug === initialSlug);
		if (piece) {
			setSelectedPreset({
				id: piece.slug,
				slug: piece.slug,
				name: piece.title,
				team: piece.era || "Match Edition",
				price: piece.price,
				image: piece.photos?.[0] ?? `/catalog/${piece.slug}-front.webp`,
				sideImage: piece.photos?.[1],
				defaultName: "VICTORY",
				defaultNumber: "10",
				fontColor: "#ffffff",
				accentColor: "#2236ff",
				bgTone: "#18181b",
			});
			setSelectedSize(
				SIZES.includes((piece.size || "").toUpperCase()) ? piece.size.toUpperCase() : "L",
			);
			setCustomName(piece.slug === "racing-stripe-football-jersey" ? "RONALDO" : "VICTORY");
			setCustomNumber(piece.slug === "racing-stripe-football-jersey" ? "7" : "10");
		}
	}, [initialSlug, catalogTick]);

	// 5 single-purpose micro-steps inside blurred overlay
	const [wizardOpen, setWizardOpen] = useState(true);
	const [wizardStep, setWizardStep] = useState<WizardStep>(1);
	const [viewSide, setViewSide] = useState<"back" | "front">("back");

	const [customName, setCustomName] = useState(selectedPreset.defaultName);
	const [customNumber, setCustomNumber] = useState(selectedPreset.defaultNumber);
	const [selectedSize, setSelectedSize] = useState("L");
	const [sleeveOption, setSleeveOption] = useState(SLEEVE_OPTIONS[0]!);
	const [selectedPatch, setSelectedPatch] = useState(PATCHES[0]!);

	// Front defaults strictly to Upload Badge & Upload Sponsor Logo
	const [crestMode, setCrestMode] = useState<"upload" | "preset">("upload");
	const [crestStyle, setCrestStyle] = useState(CREST_OPTIONS[0]!.label);
	const [logoDataUrl, setLogoDataUrl] = useState("");

	const [sponsorMode, setSponsorMode] = useState<"logo" | "text">("logo");
	const [sponsorText, setSponsorText] = useState("VICTORY HUB");
	const [sponsorLogoDataUrl, setSponsorLogoDataUrl] = useState("");
	const [uploadError, setUploadError] = useState<string | null>(null);
	const [addedToast, setAddedToast] = useState(false);

	// Team / Squad Order state & slider
	const [isTeamOrder, setIsTeamOrder] = useState(false);
	const [teamQuantity, setTeamQuantity] = useState(15);
	const [rosterNote, setRosterNote] = useState("");
	const [isDraggingSlider, setIsDraggingSlider] = useState(false);

	const MIN_TEAM_QTY = 5;
	const MAX_TEAM_QTY = 50;

	const activePiece = matchedCatalogPiece
		? {
				...selectedPreset,
				name: matchedCatalogPiece.title,
				price: matchedCatalogPiece.price,
				image: matchedCatalogPiece.photos?.[0] ?? selectedPreset.image,
				team: matchedCatalogPiece.era || selectedPreset.team,
			}
		: selectedPreset;

	const teamDiscountPercent = isTeamOrder
		? teamQuantity >= 20
			? 15
			: teamQuantity >= 10
				? 10
				: 5
		: 0;

	const singleUnitPrice = activePiece.price + selectedPatch.cost + sleeveOption.cost;
	const discountedUnitPrice = Math.round(singleUnitPrice * (1 - teamDiscountPercent / 100));
	const totalPrice = isTeamOrder ? discountedUnitPrice * teamQuantity : singleUnitPrice;

	const goStep = (next: WizardStep) => {
		setWizardStep(next);
		setViewSide(STEP_META[next].side);
		setWizardOpen(true);
	};

	const handleUploadFile = async (
		file: File | undefined,
		setter: (dataUrl: string) => void,
	) => {
		if (!file) return;
		setUploadError(null);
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
				: "No Badge Yet (Tap to Upload)"
			: crestStyle;

	const resolvedSponsorLabel =
		sponsorMode === "logo"
			? sponsorLogoDataUrl
				? "Uploaded Sponsor Logo"
				: "No Logo Yet (Tap to Upload)"
			: sponsorText.trim() || "None";

	const [validationError, setValidationError] = useState<string | null>(null);
	const [showSkipConfirm, setShowSkipConfirm] = useState(false);

	const handleAddCustomToBag = (skipCheck = false) => {
		if (!skipCheck && (!customName.trim() || !customNumber.trim())) {
			setValidationError("Essential customization fields (Player Name or Number) are empty. Would you like to fill them in or skip with defaults (VICTORY #10)?");
			setShowSkipConfirm(true);
			return;
		}
		setValidationError(null);
		setShowSkipConfirm(false);

		const planId = `custom-jersey-${activePiece.slug}-${Date.now().toString(36)}`;
		const parts = [
			`${customName.trim() || "VICTORY"} #${customNumber.trim() || "10"}`,
			isTeamOrder ? `Squad Order (${teamQuantity} Kits)` : `Size ${selectedSize}`,
			sleeveOption.id,
			`Crest: ${resolvedCrestLabel}`,
			`Sponsor: ${resolvedSponsorLabel}`,
			...(patchShortLabel ? [patchShortLabel] : []),
			...(isTeamOrder ? [`${teamDiscountPercent}% Squad Discount`] : []),
		];

		useCartStore.getState().addLine({
			planId,
			title: isTeamOrder
				? `${activePiece.name} (Team Squad · ${teamQuantity} Kits)`
				: `${activePiece.name} (Custom Print)`,
			detail: parts.join(" · "),
			image: activePiece.image,
			slug: activePiece.slug,
			size: isTeamOrder ? `Squad (${teamQuantity} Kits)` : selectedSize,
			quantity: isTeamOrder ? teamQuantity : 1,
			shown: { units: totalPrice, money: UGX },
			customSpec: {
				category: isTeamOrder ? "team_kit" : "custom_jersey",
				modeLabel: isTeamOrder
					? `Team Squad Order (${teamQuantity} Kits · ${teamDiscountPercent}% Bulk Discount)`
					: "Official Jersey Printing",
				playerName: customName.trim() || "VICTORY",
				playerNumber: customNumber.trim() || "10",
				sponsorText: sponsorMode === "text" ? sponsorText.trim() || undefined : undefined,
				sleeveStyle: sleeveOption.id,
				patchLabel: patchShortLabel,
				crestStyle: resolvedCrestLabel,
				logoDataUrl: crestMode === "upload" && logoDataUrl ? logoDataUrl : undefined,
				sponsorLogoDataUrl:
					sponsorMode === "logo" && sponsorLogoDataUrl ? sponsorLogoDataUrl : undefined,
				size: isTeamOrder ? `Squad Mixed Sizes (${teamQuantity} Kits)` : selectedSize,
				teamQuantity: isTeamOrder ? teamQuantity : undefined,
				squadDiscount: isTeamOrder ? `${teamDiscountPercent}%` : undefined,
				notes: isTeamOrder && rosterNote.trim() ? rosterNote.trim() : undefined,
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
					`- Jersey: ${activePiece.name}`,
					`- Squad Quantity: ${teamQuantity} Kits`,
					`- Bulk Discount: ${teamDiscountPercent}% OFF`,
					`- Unit Price: UGX ${discountedUnitPrice.toLocaleString("en-US")} each (was UGX ${singleUnitPrice.toLocaleString("en-US")})`,
					`- Grand Total: UGX ${totalPrice.toLocaleString("en-US")}`,
					`- Sleeve Style: ${sleeveOption.id}`,
					`- Front Chest Badge: ${crestMode === "upload" && logoDataUrl ? "Uploaded badge image (attaching in chat)" : resolvedCrestLabel}`,
					`- Front Chest Sponsor: ${sponsorMode === "logo" && sponsorLogoDataUrl ? "Uploaded sponsor logo (attaching in chat)" : resolvedSponsorLabel}`,
					`- Sleeve Patch: ${patchShortLabel ?? "None"}`,
					`- Sample Print: ${(customName.trim() || "VICTORY").toUpperCase()} #${customNumber.trim() || "10"}`,
					`- Full Roster / Squad Sizes: ${rosterNote.trim() || "Will specify full player names, numbers, and sizes in chat"}`,
					...(hasImages ? ["", "*Note:* Sending team crest/sponsor image(s) right below in WhatsApp."] : []),
					"",
					"Delivery / Pickup details:",
				]
			: [
					`*VICTORY SPORTS HUB — CUSTOM JERSEY ORDER*`,
					`- Jersey: ${activePiece.name}`,
					`- Size: ${selectedSize}`,
					`- Sleeve: ${sleeveOption.id}`,
					`- Back Name: ${(customName.trim() || "VICTORY").toUpperCase()}`,
					`- Back Number: #${customNumber.trim() || "10"}`,
					`- Front Chest Badge: ${crestMode === "upload" && logoDataUrl ? "Uploaded badge image (attaching in chat)" : resolvedCrestLabel}`,
					`- Front Chest Sponsor: ${sponsorMode === "logo" && sponsorLogoDataUrl ? "Uploaded sponsor logo (attaching in chat)" : resolvedSponsorLabel}`,
					`- Sleeve Patch: ${patchShortLabel ?? "None"}`,
					`- Total Price: UGX ${totalPrice.toLocaleString("en-US")}`,
					...(hasImages ? ["", "*Note:* Sending custom crest/sponsor image(s) right below in WhatsApp."] : []),
					"",
					"Delivery / Pickup details:",
				];
		return `https://wa.me/${VICTORY_PROFILE.whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
	};

	const currentMeta = STEP_META[wizardStep];

	return (
		<div className="jc-page">
			<style>{JC_STYLES}</style>

			{/* Zero-Scroll Smooth Micro-Step Customizer Modal */}
			{wizardOpen ? (
				<div
					className="jc-modal-backdrop"
					role="dialog"
					aria-modal="true"
					aria-label="Guided Jersey Customization"
				>
					<div className="jc-modal">
						<div className="jc-modal-head">
							<div>
								<div className="jc-step-pill">
									Step {wizardStep} of 5 · {currentMeta.tag}
								</div>
								<h2 className="jc-modal-title">{currentMeta.heading}</h2>
							</div>
							<button
								type="button"
								className="jc-modal-close"
								onClick={() => setWizardOpen(false)}
							>
								Review ✕
							</button>
						</div>

						<div className="jc-dots-bar">
							<div className="jc-dots" role="tablist" aria-label="Customization steps">
								{([1, 2, 3, 4, 5] as WizardStep[]).map((s) => (
									<button
										key={s}
										type="button"
										className="jc-dot"
										aria-label={`Go to step ${s}: ${STEP_META[s].heading}`}
										data-active={wizardStep === s ? "true" : undefined}
										data-done={wizardStep > s ? "true" : undefined}
										onClick={() => goStep(s)}
									/>
								))}
							</div>
							<span style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", fontVariantNumeric: "tabular-nums" }}>
								{money(totalPrice, UGX)}
							</span>
						</div>

						<div className="jc-modal-body">
							<div key={wizardStep} className="jc-step-panel">
								{wizardStep === 1 ? (
									<div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 10 }}>
										<div>
											<label htmlFor="jc-step-name" className="jc-label">
												Back Name
											</label>
											<input
												id="jc-step-name"
												type="text"
												maxLength={14}
												className="jc-input"
												placeholder="Type name..."
												value={customName}
												onChange={(e) => setCustomName(e.target.value.toUpperCase())}
												style={{ fontWeight: 700, letterSpacing: ".06em" }}
											/>
										</div>
										<div>
											<label htmlFor="jc-step-num" className="jc-label">
												Number #
											</label>
											<input
												id="jc-step-num"
												type="text"
												maxLength={3}
												className="jc-input"
												placeholder="10"
												value={customNumber}
												onChange={(e) => setCustomNumber(e.target.value.replace(/[^0-9]/g, ""))}
												style={{ fontSize: 16, fontWeight: 800, textAlign: "center" }}
											/>
										</div>
									</div>
								) : null}

								{wizardStep === 2 ? (
									<div>
										<span className="jc-label">Pick Your Fit Size</span>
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
								) : null}

								{wizardStep === 3 ? (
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
												Sleeve Patch (Optional)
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

								{wizardStep === 4 ? (
									<div style={{ display: "grid", gap: 8 }}>
										{crestMode === "upload" ? (
											<div className="jc-upload-row">
												{logoDataUrl ? (
													<img src={logoDataUrl} alt="Badge preview" className="jc-upload-thumb" />
												) : null}
												<label className="jc-upload-btn">
													{logoDataUrl ? "Replace Badge Image" : "Upload Badge Image"}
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
												) : (
													<span style={{ fontSize: 12, color: "var(--muted)" }}>
														PNG, JPG, or WebP crest logo
													</span>
												)}
											</div>
										) : (
											<div className="jc-chips">
												{CREST_OPTIONS.map((opt) => (
													<button
														key={opt.id}
														type="button"
														className="jc-chip-btn"
														aria-pressed={crestStyle === opt.label}
														onClick={() => setCrestStyle(opt.label)}
													>
														{opt.label}
													</button>
												))}
											</div>
										)}
										<button
											type="button"
											className="jc-alt-toggle"
											onClick={() => setCrestMode((m) => (m === "upload" ? "preset" : "upload"))}
										>
											{crestMode === "upload"
												? "Or pick a preset shield / no crest"
												: "← Back to upload badge"}
										</button>
									</div>
								) : null}

								{wizardStep === 5 ? (
									<div style={{ display: "grid", gap: 8 }}>
										{sponsorMode === "logo" ? (
											<div className="jc-upload-row">
												{sponsorLogoDataUrl ? (
													<img
														src={sponsorLogoDataUrl}
														alt="Sponsor preview"
														className="jc-upload-thumb"
													/>
												) : null}
												<label className="jc-upload-btn">
													{sponsorLogoDataUrl ? "Replace Sponsor Logo" : "Upload Sponsor Logo"}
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
												) : (
													<span style={{ fontSize: 12, color: "var(--muted)" }}>
														Upload chest sponsor image
													</span>
												)}
											</div>
										) : (
											<input
												id="jc-step-sponsor"
												type="text"
												maxLength={24}
												className="jc-input"
												placeholder="Type sponsor word or brand..."
												value={sponsorText}
												onChange={(e) => setSponsorText(e.target.value)}
											/>
										)}
										<button
											type="button"
											className="jc-alt-toggle"
											onClick={() => setSponsorMode((m) => (m === "logo" ? "text" : "logo"))}
										>
											{sponsorMode === "logo"
												? "Or type sponsor text instead"
												: "← Back to upload sponsor logo"}
										</button>
									</div>
								) : null}

								{uploadError ? (
									<p style={{ margin: 0, fontSize: 12, color: "#dc2626", fontWeight: 600 }}>
										{uploadError}
									</p>
								) : null}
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
									onClick={() => setWizardOpen(false)}
								>
									Cancel
								</button>
							)}

							<div className="jc-modal-foot-right">
								<button
									type="button"
									className="jc-step-btn-secondary"
									onClick={() => {
										if (wizardStep < 5) goStep((wizardStep + 1) as WizardStep);
										else setWizardOpen(false);
									}}
								>
									Skip
								</button>
								<button
									type="button"
									className="jc-step-btn-primary"
									onClick={() => {
										if (wizardStep < 5) goStep((wizardStep + 1) as WizardStep);
										else setWizardOpen(false);
									}}
								>
									{currentMeta.nextCta}
								</button>
							</div>
						</div>
					</div>
				</div>
			) : null}

			<div className="jc-top-row">
				<BackLink className="m-back" />
				<span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>
					{viewSide === "front" ? "Viewing Front (Badge & Sponsor)" : "Viewing Back (Name & Number)"}
				</span>
			</div>

			<div className="jc-header">
				<div>
					<h1>Jersey Printing Studio</h1>
					<p>Review your custom kit configuration or tap any field below to adjust it.</p>
				</div>
				<button
					type="button"
					className="jc-wizard-reopen"
					onClick={() => goStep(1)}
				>
					✦ Step-by-Step Customize
				</button>
			</div>

			<div className="jc-grid">
				<div className="jc-stage-col">
					<JerseyFlipStage
						activePiece={activePiece}
						viewSide={viewSide}
						customName={customName}
						customNumber={customNumber}
						selectedSize={selectedSize}
						sleeveLabel={sleeveOption.id}
						patchShortLabel={patchShortLabel}
						crestMode={crestMode}
						crestStyle={crestStyle}
						logoDataUrl={logoDataUrl}
						sponsorMode={sponsorMode}
						sponsorText={sponsorText}
						sponsorLogoDataUrl={sponsorLogoDataUrl}
						onCrestClick={() => goStep(4)}
						onSponsorClick={() => goStep(5)}
					/>

					<div className="jc-flip-wrap" role="group" aria-label="Switch jersey view">
						<button
							type="button"
							className="jc-flip-btn"
							aria-pressed={viewSide === "front"}
							onClick={() => setViewSide("front")}
						>
							Front View
						</button>
						<button
							type="button"
							className="jc-flip-btn"
							aria-pressed={viewSide === "back"}
							onClick={() => setViewSide("back")}
						>
							Back View
						</button>
					</div>
				</div>

				<div className="jc-controls">
					<div className="jc-selected-bar">
						<img
							src={activePiece.image}
							alt={activePiece.name}
							className="jc-selected-thumb"
							referrerPolicy="no-referrer"
						/>
						<div style={{ flex: 1, minWidth: 0 }}>
							<div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: ".06em", color: "var(--muted)", fontWeight: 700 }}>
								Selected Jersey
							</div>
							<div style={{ fontSize: 15, fontWeight: 800, color: "var(--ink)" }}>
								{activePiece.name}
							</div>
							<div style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)", fontVariantNumeric: "tabular-nums" }}>
								Base: {money(activePiece.price, UGX)}
							</div>
						</div>
						<Link
							to="/collections/$label"
							params={{ label: "jersey" }}
							style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", textDecoration: "underline", flexShrink: 0 }}
						>
							Browse
						</Link>
					</div>

					<div className="jc-card-section">
						<div className="jc-section-head">
							<span className="jc-label" style={{ margin: 0 }}>Your Custom Kit Specs (Tap to Edit)</span>
						</div>
						<div className="jc-summary-pills">
							<button type="button" className="jc-sum-tile" onClick={() => goStep(1)}>
								<span>Back Name &amp; # <em>Edit</em></span>
								<strong>{customName.trim() || "VICTORY"} #{customNumber.trim() || "10"}</strong>
							</button>
							<button type="button" className="jc-sum-tile" onClick={() => goStep(2)}>
								<span>Size <em>Edit</em></span>
								<strong>{isTeamOrder ? `Squad (${teamQuantity} Kits)` : selectedSize}</strong>
							</button>
							<button type="button" className="jc-sum-tile" onClick={() => goStep(3)}>
								<span>Sleeve &amp; Patch <em>Edit</em></span>
								<strong>{sleeveOption.id}{patchShortLabel ? ` · ${patchShortLabel}` : ""}</strong>
							</button>
							<button type="button" className="jc-sum-tile" onClick={() => goStep(4)}>
								<span>Front Badge <em>Edit</em></span>
								<strong>{resolvedCrestLabel}</strong>
							</button>
							<button type="button" className="jc-sum-tile" onClick={() => goStep(5)}>
								<span>Front Sponsor <em>Edit</em></span>
								<strong>{resolvedSponsorLabel}</strong>
							</button>
						</div>
					</div>

					{/* Order Type: Single Kit vs Team / Squad Order */}
					<div style={{ display: "grid", gap: 8 }}>
						<div className="jc-order-type-row" role="radiogroup" aria-label="Order Mode">
							<button
								type="button"
								className="jc-type-btn"
								data-active={!isTeamOrder ? "true" : undefined}
								onClick={() => setIsTeamOrder(false)}
							>
								👤 Single Kit (1)
							</button>
							<button
								type="button"
								className="jc-type-btn"
								data-active={isTeamOrder ? "true" : undefined}
								onClick={() => setIsTeamOrder(true)}
							>
								⚽ Team / Squad Order (Min 5 · Max 50)
							</button>
						</div>

						{isTeamOrder ? (
							<div className="jc-team-card">
								<div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
									<div>
										<span style={{ fontSize: 13, fontWeight: 800, color: "var(--ink)" }}>
											Squad Quantity Slider
										</span>
										<div style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>
											Drag slider left to right · Up to 15% bulk club discount
										</div>
									</div>
									<span style={{ fontSize: 12, fontWeight: 800, color: "var(--accent)" }}>
										{teamDiscountPercent}% Squad Discount
									</span>
								</div>

								{/* Interactive Slider with Floating Pop-up Animated Bubble */}
								<div className="jc-slider-wrap">
									<div
										key={teamQuantity}
										className="jc-slider-bubble"
										style={{
											left: `calc(${((teamQuantity - MIN_TEAM_QTY) / (MAX_TEAM_QTY - MIN_TEAM_QTY)) * 100}%)`,
										}}
									>
										<span>{teamQuantity} Kits</span>
										<span style={{ opacity: 0.8, fontSize: 10 }}>(-{teamDiscountPercent}%)</span>
									</div>
									<input
										type="range"
										min={MIN_TEAM_QTY}
										max={MAX_TEAM_QTY}
										step={1}
										value={teamQuantity}
										onChange={(e) => setTeamQuantity(Number(e.target.value))}
										className="jc-range-slider"
										aria-label="Team Squad Quantity"
										style={{
											"--slider-pct": `${((teamQuantity - MIN_TEAM_QTY) / (MAX_TEAM_QTY - MIN_TEAM_QTY)) * 100}%`,
										} as React.CSSProperties}
									/>
									<div className="jc-slider-minmax">
										<span>Min: 5 Kits (5-a-side)</span>
										<span style={{ fontWeight: 800, color: "var(--ink)" }}>{teamQuantity} Kits</span>
										<span>Max: 50 Kits (Full Club)</span>
									</div>
								</div>

								{/* Squad Preset Chips */}
								<div className="jc-squad-chips">
									{[
										{ count: 5, label: "5 Kits (Futsal · 5%)" },
										{ count: 11, label: "11 Kits (Starting XI · 10%)" },
										{ count: 15, label: "15 Kits (Full Squad · 10%)" },
										{ count: 22, label: "22 Kits (Home & Away · 15%)" },
										{ count: 30, label: "30 Kits (Academy · 15%)" },
									].map((sq) => (
										<button
											key={sq.count}
											type="button"
											className="jc-squad-chip"
											data-active={teamQuantity === sq.count ? "true" : undefined}
											onClick={() => setTeamQuantity(sq.count)}
										>
											{sq.label}
										</button>
									))}
								</div>

								{/* Optional Squad Roster Details */}
								<div style={{ display: "grid", gap: 4 }}>
									<label htmlFor="jc-roster-note" className="jc-label" style={{ margin: 0 }}>
										Squad Roster / Names &amp; Numbers (Optional)
									</label>
									<textarea
										id="jc-roster-note"
										className="jc-input"
										style={{ minHeight: 64, resize: "vertical", fontSize: 12.5 }}
										placeholder="e.g. S: #8 Kaka, M: #10 Modric, L: #7 Ronaldo, XL: #4 Ramos... or leave blank to confirm sizes & names on WhatsApp"
										value={rosterNote}
										onChange={(e) => setRosterNote(e.target.value)}
									/>
								</div>

								<div style={{ padding: "8px 12px", borderRadius: 8, background: "var(--soft)", fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
									<span style={{ color: "var(--muted)" }}>Unit price ({teamDiscountPercent}% off):</span>
									<span style={{ fontWeight: 700, color: "var(--ink)" }}>
										{money(discountedUnitPrice, UGX)} each <del style={{ color: "var(--muted)", fontWeight: 400, marginLeft: 4 }}>{money(singleUnitPrice, UGX)}</del>
									</span>
								</div>
							</div>
						) : null}
					</div>

					<div className="jc-total-box">
						<div>
							<div style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: ".05em", color: "var(--muted)", fontWeight: 700 }}>
								{isTeamOrder ? `Squad Order (${teamQuantity} Kits)` : "Custom Kit Total"}
							</div>
							<div style={{ fontSize: 22, fontWeight: 800, color: "var(--ink)", fontVariantNumeric: "tabular-nums" }}>
								{money(totalPrice, UGX)}
							</div>
						</div>
						<div style={{ fontSize: 12, color: "var(--muted)", textAlign: "right" }}>
							{isTeamOrder ? `${teamDiscountPercent}% Squad Discount Applied` : "Front & Back ready"}
						</div>
					</div>

					{showSkipConfirm && validationError ? (
						<div style={{ padding: 14, borderRadius: 12, background: "#fef2f2", border: "1.5px solid #fecaca", display: "grid", gap: 8 }}>
							<p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#b91c1c" }}>{validationError}</p>
							<div style={{ display: "flex", gap: 8 }}>
								<button
									type="button"
									className="jc-step-btn-secondary"
									onClick={() => {
										setShowSkipConfirm(false);
										goStep(1);
									}}
								>
									← Fill In Fields
								</button>
								<button
									type="button"
									className="jc-step-btn-primary"
									onClick={() => handleAddCustomToBag(true)}
								>
									Skip &amp; Use Defaults ✓
								</button>
							</div>
						</div>
					) : null}

					<div style={{ display: "grid", gap: 10 }}>
						<button type="button" className="jc-primary-btn" onClick={() => handleAddCustomToBag(false)}>
							{addedToast ? "✓ Added to Your Bag!" : "+ Add Customized Kit to Bag"}
						</button>

						<a
							href={buildWhatsAppUrl()}
							target="_blank"
							rel="noreferrer"
							className="jc-wa-btn"
						>
							<span>Order Custom Kit on WhatsApp</span> →
						</a>
					</div>
				</div>
			</div>
		</div>
	);
}
