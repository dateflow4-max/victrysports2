import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
	tryInstantLocalResponse,
	type AgentAction,
	type CatalogSnapshotItem,
	type MascotExpression,
} from "../assistant-local";
import { useCartStore } from "../../lib/cart";
import type { CustomLineSpec } from "../../lib/cart-migrate";
import { checkoutSearchFor } from "../../lib/checkout/order";
import { useWishlistStore } from "../../lib/wishlist";
import { devCatalogItems, listAllCatalogPieces } from "../dev-catalog";
import { listAllShoes } from "../footwear-catalog";
import { loadStoreSettings } from "../store-settings";

export type { MascotExpression };

type RecommendedItem = CatalogSnapshotItem;

type ChatMessage = {
	id: string;
	role: "user" | "assistant";
	text: string;
	recommendations?: RecommendedItem[];
	agentActions?: AgentAction[];
	quickReplies?: string[];
	error?: boolean;
};

const STARTER_PROMPTS = [
	"✦ Customize Kit",
	"✦ Order Turf Boots",
	"✦ Match Jerseys",
	"✦ Store Hours & Info",
];

const MASCOT_STYLES = `
.vx-wrap {
	position: fixed;
	right: 22px;
	bottom: 22px;
	z-index: 48;
	display: flex;
	flex-direction: column;
	align-items: flex-end;
	gap: 10px;
	font-family: inherit;
}
@media (max-width: 768px) {
	.vx-wrap {
		right: 14px;
		bottom: calc(68px + env(safe-area-inset-bottom, 0px));
	}
}
.vx-fab-row {
	display: flex;
	align-items: center;
	gap: 8px;
}
.vx-call {
	padding: 6px 11px;
	border-radius: 999px;
	background: var(--paper, #ffffff);
	color: var(--ink, #121212);
	border: 1px solid var(--line, #e2e8f0);
	font-size: 11px;
	font-weight: 700;
	letter-spacing: 0.04em;
	box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
	pointer-events: none;
	animation: vx-float 3.2s ease-in-out infinite;
}
@media (max-width: 520px) {
	.vx-call { display: none; }
}
@keyframes vx-float {
	0%, 100% { transform: translateY(0); }
	50% { transform: translateY(-3px); }
}
.vx-bubble {
	width: 54px;
	height: 54px;
	border-radius: 14px;
	border: 0;
	background: transparent;
	display: grid;
	place-items: center;
	padding: 0;
	cursor: pointer;
	position: relative;
	box-shadow: none;
	filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.22));
	transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), filter 0.22s ease;
}
.vx-bubble:hover {
	transform: translateY(-3px) scale(1.06);
	filter: drop-shadow(0 12px 24px rgba(34, 54, 255, 0.28));
}
.vx-bubble[data-state="excited"],
.vx-bubble[data-state="happy"] {
	animation: vx-bounce 0.55s cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes vx-bounce {
	0%, 100% { transform: translateY(0) scale(1); }
	40% { transform: translateY(-6px) scale(1.06); }
	70% { transform: translateY(1px) scale(0.98); }
}
.vx-dot-live {
	position: absolute;
	top: 1px;
	right: 1px;
	width: 11px;
	height: 11px;
	border-radius: 50%;
	background: #10b981;
	border: 2px solid #ffffff;
}

.vx-drawer {
	width: min(392px, calc(100vw - 24px));
	max-height: min(540px, 76vh);
	background: var(--paper, #ffffff);
	color: var(--ink, #121212);
	border: 1.5px solid var(--ink, #121212);
	border-radius: 18px;
	box-shadow: 0 24px 60px rgba(0, 0, 0, 0.24);
	display: flex;
	flex-direction: column;
	overflow: hidden;
	animation: vx-pop 0.26s cubic-bezier(0.16, 1, 0.3, 1);
}
@media (max-width: 520px) {
	.vx-drawer {
		width: calc(100vw - 20px);
		max-height: 78vh;
	}
}
@keyframes vx-pop {
	from { opacity: 0; transform: translateY(12px) scale(0.96); }
	to { opacity: 1; transform: translateY(0) scale(1); }
}
.vx-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	padding: 12px 14px;
	background: #121212;
	color: #ffffff;
}
.vx-head-id {
	display: flex;
	align-items: center;
	gap: 10px;
	min-width: 0;
}
.vx-head-avatar {
	width: 36px;
	height: 36px;
	border-radius: 10px;
	background: #ffffff;
	display: grid;
	place-items: center;
	flex: none;
}
.vx-head-title {
	font-size: 13px;
	font-weight: 800;
	letter-spacing: 0.02em;
	line-height: 1.15;
}
.vx-head-sub {
	font-size: 11px;
	color: rgba(255, 255, 255, 0.72);
}
.vx-head-btns {
	display: flex;
	align-items: center;
	gap: 6px;
}
.vx-hbtn {
	border: 1px solid rgba(255, 255, 255, 0.22);
	background: rgba(255, 255, 255, 0.08);
	color: #ffffff !important;
	border-radius: 8px;
	height: 28px;
	padding: 0 9px;
	font-size: 11px;
	font-weight: 600;
	cursor: pointer;
}
.vx-hbtn:hover { background: rgba(255, 255, 255, 0.18); }

.vx-body {
	flex: 1;
	overflow-y: auto;
	scrollbar-width: none;
	-ms-overflow-style: none;
	padding: 14px;
	display: flex;
	flex-direction: column;
	gap: 10px;
	background: var(--soft, #f8fafc);
}
.vx-body::-webkit-scrollbar { display: none; }

.vx-starters {
	display: flex;
	gap: 6px;
	overflow-x: auto;
	padding: 4px 2px 6px;
	margin-top: auto;
	scrollbar-width: none;
	-ms-overflow-style: none;
	white-space: nowrap;
	width: 100%;
	flex-shrink: 0;
}
.vx-starters::-webkit-scrollbar { display: none; }
.vx-starter {
	flex: none;
	border: 1px solid var(--line, #cbd5e1);
	background: #ffffff;
	color: #121212 !important;
	border-radius: 999px;
	padding: 6px 12px;
	font-size: 11px;
	font-weight: 700;
	cursor: pointer;
	white-space: nowrap;
	box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
	transition: border-color 0.16s, background 0.16s, color 0.16s;
}
.vx-starter:hover {
	border-color: #121212;
	background: #121212;
	color: #ffffff !important;
}

.vx-msg {
	display: flex;
	flex-direction: column;
	gap: 6px;
	max-width: 94%;
}
.vx-msg.is-user {
	align-self: flex-end;
	align-items: flex-end;
}
.vx-msg.is-bot {
	align-self: flex-start;
	align-items: flex-start;
	width: 100%;
}
.vx-text {
	padding: 10px 13px;
	border-radius: 14px;
	font-size: 13px;
	line-height: 1.48;
	word-break: break-word;
}
.vx-msg.is-user .vx-text {
	background: var(--accent, #2236ff);
	color: #ffffff;
	border-bottom-right-radius: 4px;
}
.vx-msg.is-bot .vx-text {
	background: var(--paper, #ffffff);
	color: var(--ink, #121212);
	border: 1px solid var(--line, #e2e8f0);
	border-bottom-left-radius: 4px;
	box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
}
.vx-msg.is-error .vx-text {
	background: #fef2f2;
	border-color: #fecaca;
	color: #991b1b;
}

.vx-recs-wrap {
	width: 100%;
	display: flex;
	flex-direction: column;
	gap: 4px;
	margin-top: 2px;
	animation: vx-fade 0.34s ease;
}
.vx-recs-label {
	font-size: 10px;
	font-weight: 800;
	text-transform: uppercase;
	letter-spacing: 0.06em;
	color: var(--muted, #64748b);
	padding-left: 2px;
}
.vx-rec-loading {
	font-size: 11px;
	font-weight: 600;
	color: var(--muted, #64748b);
	padding: 3px 6px;
	font-style: italic;
	animation: vx-pulse 1.4s infinite ease-in-out;
}
@keyframes vx-fade {
	from { opacity: 0; transform: translateY(4px); }
	to { opacity: 1; transform: translateY(0); }
}
@keyframes vx-pulse {
	0%, 100% { opacity: 0.55; }
	50% { opacity: 1; }
}

/* Quick reply action chips */
.vx-quick-replies {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin-top: 4px;
	animation: vx-fade 0.24s ease;
}
.dc .vx-quick-chip,
.vx-quick-chip {
	padding: 5px 12px;
	border-radius: 999px;
	border: 1.5px solid var(--accent, #2236ff);
	background: #ffffff !important;
	color: var(--accent, #2236ff) !important;
	font-size: 11.5px;
	font-weight: 700;
	cursor: pointer;
	box-shadow: 0 1px 4px rgba(34, 54, 255, 0.08);
	transition: all 0.16s ease;
}
.dc .vx-quick-chip:hover,
.vx-quick-chip:hover {
	background: var(--accent, #2236ff) !important;
	color: #ffffff !important;
	transform: translateY(-1px);
}

/* Horizontal Compact Cards */
.vx-recs {
	display: flex;
	gap: 8px;
	overflow-x: auto;
	padding: 2px 2px 6px;
	width: 100%;
	scrollbar-width: none;
	-ms-overflow-style: none;
	scroll-snap-type: x mandatory;
}
.vx-recs::-webkit-scrollbar { display: none; }

.vx-rec {
	flex: 0 0 min(250px, 84%);
	scroll-snap-align: start;
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 7px 9px;
	background: #ffffff;
	border: 1px solid var(--line, #e2e8f0);
	border-radius: 11px;
	box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}
.vx-kit-card {
	padding: 9px 11px;
	background: #ffffff;
	border: 1.5px solid var(--accent, #2236ff);
	border-radius: 12px;
	display: flex;
	flex-direction: column;
	gap: 6px;
	width: 100%;
	box-shadow: 0 4px 14px rgba(34, 54, 255, 0.08);
}
.vx-kit-badge {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	width: fit-content;
	padding: 2px 7px;
	border-radius: 999px;
	background: #eef2ff;
	color: var(--accent, #2236ff);
	font-size: 9.5px;
	font-weight: 800;
	letter-spacing: 0.05em;
	text-transform: uppercase;
}
.vx-kit-specs {
	display: flex;
	flex-wrap: wrap;
	gap: 3px 6px;
	font-size: 10.5px;
	color: var(--muted, #475569);
}
.vx-rec-img {
	width: 44px;
	height: 48px;
	flex: none;
	border-radius: 6px;
	background: var(--soft, #f1f5f9);
	overflow: hidden;
	display: grid;
	place-items: center;
}
.vx-rec-img img {
	width: 100%;
	height: 100%;
	object-fit: contain;
	padding: 2px;
}
.vx-rec-info {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 2px;
}
.vx-rec-title {
	font-size: 11.5px;
	font-weight: 700;
	color: var(--ink, #121212);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
.vx-rec-meta {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 5px;
	font-size: 10.5px;
	color: var(--muted, #64748b);
	font-variant-numeric: tabular-nums;
}
.vx-rec-price {
	font-weight: 800;
	color: var(--ink, #121212);
}
.vx-rec-actions {
	display: flex;
	align-items: center;
	gap: 4px;
	margin-top: 3px;
	flex-wrap: nowrap;
}
.vx-act-bag,
.vx-act-order,
.dc .vx-act-custom {
	height: 26px;
	padding: 0 9px;
	font-size: 10.5px;
	font-weight: 700;
	border-radius: 999px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	white-space: nowrap;
	cursor: pointer;
}
.vx-act-bag {
	border: 1px solid var(--ink, #121212);
	background: transparent;
	color: var(--ink, #121212);
}
.vx-act-bag:hover {
	background: var(--ink, #121212);
	color: #ffffff;
}
.vx-act-bag.is-added {
	background: #10b981;
	border-color: #10b981;
	color: #ffffff;
}
.vx-act-order {
	border: 0;
	background: var(--accent, #2236ff);
	color: #ffffff !important;
}
.vx-act-order:hover { background: var(--ink, #121212); }
.dc .vx-act-custom {
	border: 1px solid var(--line, #cbd5e1);
	background: var(--soft, #f8fafc);
	color: var(--ink, #121212) !important;
	text-decoration: none;
}
.vx-util-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin-top: 2px;
}
.vx-util-btn {
	height: 28px;
	padding: 0 11px;
	border-radius: 999px;
	border: 1px solid var(--line, #cbd5e1);
	background: #ffffff;
	color: var(--ink, #121212);
	font-size: 11px;
	font-weight: 700;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	gap: 5px;
	transition: background 0.15s ease, border-color 0.15s ease;
}
.vx-util-btn:hover {
	background: #f1f5f9;
	border-color: var(--accent, #2236ff);
}

.vx-foot {
	display: flex;
	align-items: center;
	gap: 7px;
	padding: 10px 12px;
	border-top: 1px solid var(--line, #e2e8f0);
	background: var(--paper, #ffffff);
}
.vx-input {
	flex: 1;
	min-width: 0;
	height: 38px;
	padding: 0 13px;
	border: 1px solid var(--line, #cbd5e1);
	border-radius: 999px;
	background: var(--soft, #f8fafc);
	font-size: 13px;
	color: var(--ink, #121212);
	outline: none;
}
.vx-input:focus {
	border-color: var(--ink, #121212);
	background: var(--paper, #ffffff);
}
.dc .vx-mic,
.vx-mic {
	width: 38px;
	height: 38px;
	padding: 0;
	flex: none;
	border: 1px solid var(--line, #cbd5e1);
	border-radius: 50%;
	background: #2c2d31 !important;
	color: #e5e7eb !important;
	display: grid;
	place-items: center;
	cursor: pointer;
	transition: background 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}
.dc .vx-mic:hover,
.vx-mic:hover {
	background: #121212 !important;
	color: #ffffff !important;
	transform: scale(1.04);
}
.dc .vx-mic.is-listening,
.vx-mic.is-listening {
	background: #dc2626 !important;
	border-color: #dc2626 !important;
	color: #ffffff !important;
	animation: vx-mic-pulse 1.15s ease-in-out infinite;
}
@keyframes vx-mic-pulse {
	0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.45); }
	50% { box-shadow: 0 0 0 7px rgba(220, 38, 38, 0); }
}
.dc .vx-send,
.vx-send {
	width: 38px;
	height: 38px;
	padding: 0;
	flex: none;
	border: 0;
	border-radius: 50%;
	background: #121212 !important;
	color: #ffffff !important;
	display: grid;
	place-items: center;
	cursor: pointer;
	transition: background 0.16s ease, transform 0.16s ease;
}
.dc .vx-send:hover:not(:disabled),
.vx-send:hover:not(:disabled) {
	background: var(--accent, #2236ff) !important;
	color: #ffffff !important;
	transform: scale(1.04);
}
.dc .vx-send:disabled,
.vx-send:disabled {
	background: #e2e8f0 !important;
	color: #64748b !important;
	opacity: 1;
	cursor: default;
}
.vx-voice-bar {
	padding: 5px 12px;
	font-size: 11px;
	font-weight: 600;
	color: #dc2626;
	background: #fef2f2;
	border-top: 1px solid #fecaca;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
}
.vx-voice-bar.is-info {
	color: #991b1b;
}
`;

function PixelMascotSprite(props: {
	expression: MascotExpression;
	blink: boolean;
	talkFrame: boolean;
	size?: number;
}) {
	const { expression, blink, talkFrame, size = 38 } = props;
	const closed = blink || expression === "happy";
	const excited = expression === "excited";
	const thinking = expression === "thinking";
	const curious = expression === "curious";
	const mouthOpen =
		(expression === "talking" && talkFrame) || expression === "excited";

	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 16 16"
			shapeRendering="crispEdges"
			aria-hidden="true"
		>
			<rect x="4" y="1" width="8" height="1" fill="#121212" />
			<rect x="3" y="2" width="10" height="2" fill="#2236FF" />
			<rect x="6" y="2" width="4" height="1" fill="#10B981" />
			<rect x="2" y="4" width="1" height="8" fill="#121212" />
			<rect x="13" y="4" width="1" height="8" fill="#121212" />
			<rect x="3" y="12" width="1" height="1" fill="#121212" />
			<rect x="12" y="12" width="1" height="1" fill="#121212" />
			<rect x="4" y="13" width="8" height="1" fill="#121212" />
			<rect x="3" y="4" width="10" height="8" fill="#F8FAFC" />
			<rect x="4" y="12" width="8" height="1" fill="#F8FAFC" />

			{closed ? (
				expression === "happy" ? (
					<>
						<rect x="4" y="7" width="1" height="1" fill="#121212" />
						<rect x="5" y="6" width="1" height="1" fill="#121212" />
						<rect x="6" y="7" width="1" height="1" fill="#121212" />
						<rect x="9" y="7" width="1" height="1" fill="#121212" />
						<rect x="10" y="6" width="1" height="1" fill="#121212" />
						<rect x="11" y="7" width="1" height="1" fill="#121212" />
					</>
				) : (
					<>
						<rect x="4" y="7" width="3" height="1" fill="#121212" />
						<rect x="9" y="7" width="3" height="1" fill="#121212" />
					</>
				)
			) : thinking ? (
				<>
					<rect x="5" y="6" width="2" height="2" fill="#121212" />
					<rect x="10" y="6" width="2" height="2" fill="#121212" />
					<rect x="6" y="6" width="1" height="1" fill="#FFFFFF" />
					<rect x="11" y="6" width="1" height="1" fill="#FFFFFF" />
					<rect x="14" y="2" width="1" height="1" fill="#2236FF" />
					<rect x="15" y="1" width="1" height="1" fill="#10B981" />
				</>
			) : (
				<>
					<rect x="4" y={excited ? 5 : 6} width="2" height={excited ? 3 : 2} fill="#121212" />
					<rect x="10" y={excited ? 5 : 6} width="2" height={excited ? 3 : 2} fill="#121212" />
					<rect x="4" y={excited ? 5 : 6} width="1" height="1" fill="#FFFFFF" />
					<rect x="10" y={excited ? 5 : 6} width="1" height="1" fill="#FFFFFF" />
					{curious ? <rect x="9" y="5" width="3" height="1" fill="#2236FF" /> : null}
				</>
			)}

			{expression === "happy" || excited ? (
				<>
					<rect x="3" y="9" width="1" height="1" fill="#FB7185" />
					<rect x="12" y="9" width="1" height="1" fill="#FB7185" />
				</>
			) : null}

			{thinking ? (
				<rect x="7" y="10" width="2" height="1" fill="#121212" />
			) : curious && !talkFrame ? (
				<>
					<rect x="7" y="9" width="2" height="2" fill="#121212" />
					<rect x="7" y="10" width="1" height="1" fill="#FB7185" />
				</>
			) : mouthOpen ? (
				<>
					<rect x="6" y="9" width="4" height="2" fill="#121212" />
					<rect x="7" y="10" width="2" height="1" fill="#FB7185" />
				</>
			) : (
				<>
					<rect x="6" y="9" width="1" height="1" fill="#121212" />
					<rect x="7" y="10" width="2" height="1" fill="#121212" />
					<rect x="9" y="9" width="1" height="1" fill="#121212" />
				</>
			)}
		</svg>
	);
}

function buildLiveCatalogSnapshot(): RecommendedItem[] {
	const pieceMap = new Map(listAllCatalogPieces().map((p) => [p.slug, p]));
	const pieces: RecommendedItem[] = devCatalogItems().map((item) => {
		const live = pieceMap.get(item.slug);
		const units = live ? live.price : (item.variants[0]?.price?.units ?? 0);
		const available = live ? !live.sold : item.variants.some((v) => v.available);
		const size = live?.size || item.meta.size || "Standard";
		return {
			id: item.slug,
			slug: item.slug,
			kind: item.meta.category === "footwear" ? "shoe" : "piece",
			title: live?.title || item.title,
			priceUgx: units,
			size,
			category: live?.category || item.meta.category || "apparel",
			available,
			customizable:
				(live?.customizable ?? item.meta.customizable) !== false &&
				item.meta.tag !== "gear" &&
				(live?.category ?? item.meta.category) !== "footwear",
			image: live?.photos?.[0] ?? item.image,
			subtitle: item.headline ?? undefined,
		};
	});

	const shoes: RecommendedItem[] = listAllShoes().map((shoe) => ({
		id: shoe.id,
		slug: shoe.id,
		kind: "shoe",
		title: shoe.name,
		priceUgx: shoe.basePrice,
		size: "US 6 - US 13",
		category: `footwear (${shoe.category})`,
		available: true,
		customizable: false,
		image: shoe.image,
		subtitle: shoe.subtitle,
	}));

	return [...pieces, ...shoes];
}

type KitAgentAction = Extract<
	AgentAction,
	{ type: "customize_jersey" | "add_to_bag" | "order_now" }
>;
type SquadAgentAction = Extract<
	AgentAction,
	{ type: "team_squad_add" | "team_squad_order" }
>;
type WishlistAgentAction = Extract<AgentAction, { type: "save_wishlist" }>;
type ItemAgentAction = KitAgentAction | SquadAgentAction | WishlistAgentAction;

function isSquadAgentAction(action: AgentAction): action is SquadAgentAction {
	return action.type === "team_squad_add" || action.type === "team_squad_order";
}

function isWishlistAgentAction(action: AgentAction): action is WishlistAgentAction {
	return action.type === "save_wishlist";
}

function isKitAgentAction(action: AgentAction): action is KitAgentAction {
	return (
		action.type === "customize_jersey" ||
		action.type === "add_to_bag" ||
		action.type === "order_now"
	);
}

function isItemAgentAction(action: AgentAction): action is ItemAgentAction {
	return isKitAgentAction(action) || isSquadAgentAction(action) || isWishlistAgentAction(action);
}

function actionKeyOf(action: ItemAgentAction): string {
	if (isSquadAgentAction(action)) {
		return `${action.itemId}:squad:${action.quantity}:${action.teamName ?? ""}`;
	}
	if (isWishlistAgentAction(action)) {
		return `${action.itemId}:wish:${action.size}`;
	}
	return `${action.itemId}:${action.playerName ?? ""}:${action.playerNumber ?? ""}:${action.size}`;
}

function buildCartLineFromAgentAction(action: ItemAgentAction): {
	planId: string;
	title: string;
	detail: string;
	size: string;
	quantity: number;
	unitPriceUgx: number;
	image?: string;
	slug: string;
	customSpec?: CustomLineSpec;
} {
	if (isSquadAgentAction(action)) {
		const qty = Math.max(1, action.quantity || 1);
		const planId = `agent-squad-${action.slug}-${Date.now().toString(36)}`;
		const sleeveLabel = action.sleeveStyle || "Short Sleeve";
		const crestLabel = action.crestStyle || "Official Crest";
		const detailParts = [
			action.teamName || "Squad Order",
			`Qty ${qty}`,
			action.sizeBreakdown || `${qty}x Assorted`,
			sleeveLabel,
			`Crest: ${crestLabel}`,
			...(action.sponsorText ? [`Sponsor: ${action.sponsorText}`] : []),
		];
		return {
			planId,
			title: `${action.title} (Team Squad · ${qty} Kits)`,
			quantity: qty,
			size: action.sizeBreakdown || `${qty} Kits`,
			unitPriceUgx: action.unitPriceUgx,
			image: action.image ?? undefined,
			slug: action.slug,
			detail: detailParts.join(" · "),
			customSpec: {
				category: "team_kit",
				modeLabel: "Vix Agent Squad Order",
				teamName: action.teamName || "Squad Order",
				sleeveStyle: sleeveLabel,
				crestStyle: crestLabel,
				sponsorText: action.sponsorText,
				teamQuantity: qty,
				notes: action.sizeBreakdown,
			},
		};
	}

	if (isWishlistAgentAction(action)) {
		return {
			planId: `dev-${action.slug}-0`,
			title: action.title,
			quantity: 1,
			size: action.size || "L",
			unitPriceUgx: action.unitPriceUgx,
			image: action.image ?? undefined,
			slug: action.slug,
			detail: `Size ${action.size || "L"}`,
		};
	}

	const qty = Math.max(1, action.quantity || 1);
	const hasCustomPrint = Boolean(
		action.playerName ||
			action.playerNumber ||
			action.sleeveStyle ||
			action.patchLabel ||
			action.crestStyle ||
			action.sponsorText,
	);

	if (action.kind === "shoe") {
		const planId = `agent-shoe-${action.slug}-${Date.now().toString(36)}`;
		const colorway = action.shoeColorway || "Signature Colorway";
		return {
			planId,
			title: action.title,
			quantity: qty,
			size: action.size || "US 10",
			unitPriceUgx: action.unitPriceUgx,
			image: action.image ?? undefined,
			slug: action.slug,
			detail: `${colorway} · ${action.size || "US 10"}`,
			customSpec: {
				category: "footwear",
				modeLabel: "Vix Agent Footwear Order",
				shoeModel: action.title,
				shoeColorway: colorway,
				size: action.size || "US 10",
			},
		};
	}

	if (hasCustomPrint) {
		const planId = `agent-custom-${action.slug}-${Date.now().toString(36)}`;
		const nameLabel = action.playerName || "VICTORY";
		const numLabel = action.playerNumber || "10";
		const sleeveLabel = action.sleeveStyle || "Short Sleeve";
		const crestLabel = action.crestStyle || "Club Crest";
		const detailParts = [
			`${nameLabel} #${numLabel}`,
			`Size ${action.size || "L"}`,
			sleeveLabel,
			`Crest: ${crestLabel}`,
			...(action.sponsorText ? [`Sponsor: ${action.sponsorText}`] : []),
			...(action.patchLabel ? [action.patchLabel] : []),
		];
		return {
			planId,
			title: `${action.title} (Custom Print)`,
			quantity: qty,
			size: action.size || "L",
			unitPriceUgx: action.unitPriceUgx,
			image: action.image ?? undefined,
			slug: action.slug,
			detail: detailParts.join(" · "),
			customSpec: {
				category: "custom_jersey",
				modeLabel: "Vix Agent Custom Kit",
				playerName: nameLabel,
				playerNumber: numLabel,
				sleeveStyle: sleeveLabel,
				patchLabel: action.patchLabel,
				crestStyle: crestLabel,
				sponsorText: action.sponsorText,
				size: action.size || "L",
			},
		};
	}

	return {
		planId: `dev-${action.slug}-0`,
		title: action.title,
		quantity: qty,
		size: action.size || "L",
		unitPriceUgx: action.unitPriceUgx,
		image: action.image ?? undefined,
		slug: action.slug,
		detail: `Size ${action.size || "Standard"}`,
	};
}

function lineForRecommendation(item: RecommendedItem): {
	planId: string;
	lineTitle: string;
	detail: string;
	size: string;
	customSpec?: CustomLineSpec;
} {
	if (item.kind === "shoe") {
		const planId = `dev-footwear-${item.slug}-${Date.now().toString(36)}`;
		return {
			planId,
			lineTitle: item.title,
			size: "US 10",
			detail: "Match Fit Footwear · US 10 · Standard Finish",
			customSpec: {
				category: "footwear",
				modeLabel: "Victory Sports Footwear",
				shoeModel: item.title,
				size: "US 10",
			},
		};
	}
	return {
		planId: `dev-${item.slug}-0`,
		lineTitle: item.title,
		size: item.size || "L",
		detail: `${item.category} · Size ${item.size || "Standard"}`,
	};
}

export function PixelMascot() {
	const navigate = useNavigate();
	const pathname = useRouterState({
		select: (s) => (s.resolvedLocation ?? s.location).pathname,
	});
	const cartLines = useCartStore((s) => s.lines);
	const addLine = useCartStore((s) => s.addLine);
	const removeLine = useCartStore((s) => s.removeLine);
	const clearCart = useCartStore((s) => s.clear);
	const openCart = useCartStore((s) => s.openCart);
	const addWishlistItem = useWishlistStore((s) => s.addItem);
	const cartCount = cartLines.reduce((total, line) => total + line.quantity, 0);
	const cartTotalUgx = cartLines.reduce(
		(total, line) => total + Math.round((line.shown?.units ?? 0) * line.quantity),
		0,
	);

	const [open, setOpen] = useState(false);
	const [expression, setExpression] = useState<MascotExpression>("idle");
	const [blink, setBlink] = useState(false);
	const [talkFrame, setTalkFrame] = useState(false);
	const [busy, setBusy] = useState(false);
	const [input, setInput] = useState("");
	const [listening, setListening] = useState(false);
	const [voiceError, setVoiceError] = useState<string | null>(null);
	const [bookedIds, setBookedIds] = useState<Record<string, boolean>>({});
	const [revealedRecIds, setRevealedRecIds] = useState<Record<string, boolean>>({});
	const [messages, setMessages] = useState<ChatMessage[]>([
		{
			id: "welcome",
			role: "assistant",
			text: "Hey! I'm Vix at Victory Sports Hub UG. Ask me any store question, customize jerseys or squad orders, manage your bag, apply promos, or go straight to checkout.",
		},
	]);

	const scrollRef = useRef<HTMLDivElement>(null);
	const wrapRef = useRef<HTMLDivElement>(null);
	const isFirstOpen = useRef(true);
	const recognitionRef = useRef<{ stop: () => void } | null>(null);

	const isVisible =
		!pathname.startsWith("/checkout") &&
		!pathname.startsWith("/order-complete") &&
		!pathname.startsWith("/admin");

	useEffect(() => {
		if (!open) return;
		const handleOutside = (e: MouseEvent | TouchEvent) => {
			if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
				setOpen(false);
			}
		};
		const handleKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setOpen(false);
		};
		document.addEventListener("mousedown", handleOutside);
		document.addEventListener("touchstart", handleOutside, { passive: true });
		window.addEventListener("keydown", handleKey);
		return () => {
			document.removeEventListener("mousedown", handleOutside);
			document.removeEventListener("touchstart", handleOutside);
			window.removeEventListener("keydown", handleKey);
		};
	}, [open]);

	useEffect(() => {
		if (!isVisible) return;
		const id = window.setInterval(() => {
			setBlink(true);
			window.setTimeout(() => setBlink(false), 150);
		}, 3800);
		return () => window.clearInterval(id);
	}, [isVisible]);

	useEffect(() => {
		if (expression !== "talking") {
			setTalkFrame(false);
			return;
		}
		const interval = window.setInterval(() => setTalkFrame((f) => !f), 140);
		const stop = window.setTimeout(() => {
			setExpression("happy");
		}, 1450);
		return () => {
			window.clearInterval(interval);
			window.clearTimeout(stop);
		};
	}, [expression]);

	// Auto-scroll ensures the TOP of assistant answers is in view, not pushed off-screen
	useEffect(() => {
		if (!open || !scrollRef.current) return;
		if (isFirstOpen.current) {
			isFirstOpen.current = false;
			scrollRef.current.scrollTop = 0;
			return;
		}

		const lastMsg = messages[messages.length - 1];
		if (!lastMsg) return;

		if (lastMsg.role === "assistant") {
			const el = document.getElementById(lastMsg.id);
			if (el && scrollRef.current) {
				const targetTop = Math.max(0, el.offsetTop - 8);
				scrollRef.current.scrollTo({ top: targetTop, behavior: "smooth" });
			}
		} else {
			scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
		}
	}, [messages, open, busy]);

	useEffect(() => {
		return () => {
			try {
				recognitionRef.current?.stop();
			} catch {}
		};
	}, []);

	if (!isVisible) return null;

	const toggleVoiceInput = () => {
		setVoiceError(null);
		if (listening) {
			try {
				recognitionRef.current?.stop();
			} catch {}
			setListening(false);
			return;
		}
		if (typeof window === "undefined") return;
		type SpeechEventLike = {
			results: ArrayLike<{
				isFinal?: boolean;
				[index: number]: { transcript?: string } | undefined;
			}>;
		};
		type SpeechRecognitionLike = {
			lang: string;
			continuous: boolean;
			interimResults: boolean;
			maxAlternatives: number;
			onstart: (() => void) | null;
			onresult: ((e: SpeechEventLike) => void) | null;
			onerror: ((e: { error?: string }) => void) | null;
			onend: (() => void) | null;
			start: () => void;
			stop: () => void;
		};
		const w = window as unknown as {
			SpeechRecognition?: new () => SpeechRecognitionLike;
			webkitSpeechRecognition?: new () => SpeechRecognitionLike;
		};
		const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
		if (!SpeechCtor) {
			setVoiceError("Voice input isn't supported in this browser. Try Chrome, Edge, or Safari.");
			return;
		}

		try {
			const recognition = new SpeechCtor();
			recognition.lang = navigator.language?.startsWith("en") ? navigator.language : "en-UG";
			recognition.continuous = false;
			recognition.interimResults = true;
			recognition.maxAlternatives = 1;

			let finalTranscript = "";
			recognition.onstart = () => {
				setListening(true);
				setExpression("curious");
			};
			recognition.onresult = (event) => {
				let interim = "";
				let finalText = "";
				for (let i = 0; i < event.results.length; i += 1) {
					const res = event.results[i];
					const txt = res?.[0]?.transcript || "";
					if (res?.isFinal) finalText += txt;
					else interim += txt;
				}
				const combined = (finalText || interim).trim();
				if (combined) setInput(combined);
				if (finalText.trim()) finalTranscript = finalText.trim();
			};
			recognition.onerror = (event) => {
				setListening(false);
				if (event.error === "not-allowed" || event.error === "service-not-allowed") {
					setVoiceError("Microphone access denied. Allow mic permission to speak to Vix.");
				} else if (event.error === "no-speech") {
					setVoiceError("Didn't catch that. Tap the mic and try again.");
				} else if (event.error !== "aborted") {
					setVoiceError("Voice input stopped unexpectedly. Please try again.");
				}
			};
			recognition.onend = () => {
				setListening(false);
				recognitionRef.current = null;
				if (finalTranscript) {
					void sendQuery(finalTranscript);
				}
			};
			recognitionRef.current = recognition;
			recognition.start();
		} catch {
			setListening(false);
			setVoiceError("Could not start microphone. Please type your message.");
		}
	};

	const goToCheckoutFromBag = () => {
		const latestLines = useCartStore.getState().lines;
		const checkout = checkoutSearchFor(latestLines);
		if (!checkout) return;
		setOpen(false);
		void navigate({
			to: "/checkout/$planId",
			params: { planId: checkout.planId },
			search: {
				quantity: checkout.quantity,
				items: checkout.items,
			},
		});
	};

	const executeUtilityAction = (action: Exclude<AgentAction, ItemAgentAction>) => {
		if (action.type === "open_bag") {
			setOpen(false);
			openCart();
			return;
		}
		if (action.type === "open_size_guide") {
			if (typeof window !== "undefined") {
				window.dispatchEvent(new Event("victory:open-size-guide"));
			}
			setOpen(false);
			return;
		}
		if (action.type === "clear_bag") {
			clearCart();
			setExpression("happy");
			return;
		}
		if (action.type === "remove_from_bag") {
			const q = action.query.trim().toLowerCase();
			if (q === "all" || q === "everything") {
				clearCart();
				return;
			}
			const current = useCartStore.getState().lines;
			for (const line of current) {
				const haystack = `${line.title} ${line.slug ?? ""} ${line.detail ?? ""}`.toLowerCase();
				if (haystack.includes(q)) {
					removeLine(line.planId);
				}
			}
			return;
		}
		if (action.type === "apply_promo") {
			if (typeof window !== "undefined") {
				try {
					window.localStorage.setItem("victory_welcome_promo", action.code);
					window.dispatchEvent(new Event("victory:promo-applied"));
				} catch {
					// ignore storage quota
				}
			}
			setExpression("excited");
			return;
		}
		if (action.type === "go_checkout") {
			goToCheckoutFromBag();
			return;
		}
		if (action.type === "navigate") {
			setOpen(false);
			void navigate({ to: action.to as never });
		}
	};

	const commitAgentAction = (action: ItemAgentAction, goCheckout: boolean) => {
		if (action.type === "save_wishlist") {
			addWishlistItem({
				id: action.itemId,
				slug: action.slug,
				title: action.title,
				price: Math.round(action.unitPriceUgx),
				priceFormatted: `UGX ${Math.round(action.unitPriceUgx).toLocaleString("en-US")}`,
				size: action.size || "L",
				image: action.image || "/brand/logo.png",
			});
			setBookedIds((prev) => ({ ...prev, [actionKeyOf(action)]: true }));
			setExpression("excited");
			return;
		}

		const spec = buildCartLineFromAgentAction(action);
		addLine({
			planId: spec.planId,
			title: spec.title,
			quantity: spec.quantity,
			image: spec.image,
			size: spec.size,
			shown: {
				units: Math.round(spec.unitPriceUgx),
				money: { currency: "ugx", decimals: 0, displayDecimals: 0 },
			},
			detail: spec.detail,
			slug: spec.slug,
			...(spec.customSpec ? { customSpec: spec.customSpec } : {}),
		});
		setBookedIds((prev) => ({
			...prev,
			[actionKeyOf(action)]: true,
		}));
		setExpression("excited");

		if (goCheckout) {
			setOpen(false);
			void navigate({
				to: "/checkout/$planId",
				params: { planId: spec.planId },
				search: { quantity: spec.quantity, items: `${spec.planId}:${spec.quantity}` },
			});
		}
	};

	const sendQuery = async (textToSend: string) => {
		const clean = textToSend.trim();
		if (!clean || busy) return;
		const userMsg: ChatMessage = {
			id: `u-${Date.now().toString(36)}`,
			role: "user",
			text: clean,
		};
		const nextHistory = [...messages, userMsg]
			.filter((m) => !m.error && m.id !== "welcome")
			.slice(-8)
			.map((m) => ({ role: m.role, text: m.text }));

		const catalogItems = buildLiveCatalogSnapshot();
		const catalogMap = new Map(catalogItems.map((i) => [i.id, i]));
		const liveSettings = loadStoreSettings();
		const cartContext = {
			cartCount,
			cartTotalUgx,
			cartLines: cartLines.map((l) => ({
				title: l.title,
				size: l.size || "Standard",
				quantity: l.quantity,
				unitPriceUgx: l.shown?.units ?? 0,
				detail: l.detail,
			})),
		};

		const applyAssistantPayload = (data: {
			reply: string;
			expression?: MascotExpression;
			recommendations?: RecommendedItem[];
			quickReplies?: string[];
			agentActions?: AgentAction[];
		}) => {
			const actions = Array.isArray(data.agentActions) ? data.agentActions : [];
			const recs = Array.isArray(data.recommendations) ? data.recommendations : [];
			const quickReplies = Array.isArray(data.quickReplies) ? data.quickReplies : [];
			const botMsgId = `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

			setMessages((prev) => [
				...prev,
				{
					id: botMsgId,
					role: "assistant",
					text: data.reply || "",
					recommendations: recs,
					quickReplies,
					agentActions: actions,
				},
			]);
			setExpression(data.expression || "talking");

			if (actions.length > 0 || recs.length > 0) {
				window.setTimeout(() => {
					setRevealedRecIds((prev) => ({ ...prev, [botMsgId]: true }));
				}, 220);
			}

			for (const action of actions) {
				if (!isItemAgentAction(action)) {
					executeUtilityAction(action);
					continue;
				}
				if (action.type === "order_now" || action.type === "team_squad_order") {
					commitAgentAction(action, true);
					break;
				}
				if (
					action.type === "add_to_bag" ||
					action.type === "team_squad_add" ||
					action.type === "save_wishlist"
				) {
					commitAgentAction(action, false);
				}
			}
		};

		// 0ms instant browser fast-path for greetings, FAQ, store info, size guide, navigation, bag actions & lookups
		const instant = tryInstantLocalResponse(clean, catalogMap, liveSettings, cartContext, false);
		if (instant) {
			setMessages((prev) => [...prev, userMsg]);
			setInput("");
			applyAssistantPayload(instant);
			return;
		}

		setMessages((prev) => [...prev, userMsg]);
		setInput("");
		setBusy(true);
		setExpression("thinking");

		const controller = new AbortController();
		const timeoutId = window.setTimeout(() => controller.abort(), 8500);

		try {
			const response = await fetch("/api/assistant", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				signal: controller.signal,
				body: JSON.stringify({
					message: clean,
					history: nextHistory.slice(0, -1),
					pathname,
					...cartContext,
					catalogSnapshot: catalogItems,
					storeSettingsSnapshot: liveSettings,
				}),
			});
			const data = (await response.json().catch(() => ({}))) as {
				reply?: string;
				expression?: MascotExpression;
				recommendations?: RecommendedItem[];
				quickReplies?: string[];
				agentActions?: AgentAction[];
				error?: string;
			};

			if (!response.ok || !data.reply) {
				const fallback = tryInstantLocalResponse(clean, catalogMap, liveSettings, cartContext, true);
				if (fallback) {
					applyAssistantPayload(fallback);
					return;
				}
				const errText =
					data.error || `Assistant unavailable (HTTP ${response.status}).`;
				setMessages((prev) => [
					...prev,
					{
						id: `err-${Date.now().toString(36)}`,
						role: "assistant",
						text: errText,
						error: true,
					},
				]);
				setExpression("curious");
				return;
			}

			applyAssistantPayload({
				reply: data.reply,
				expression: data.expression,
				recommendations: data.recommendations,
				quickReplies: data.quickReplies,
				agentActions: data.agentActions,
			});
		} catch {
			// If remote AI times out or is offline, serve local fallback cleanly so customer never gets stuck
			const fallback = tryInstantLocalResponse(clean, catalogMap, liveSettings, cartContext, true);
			if (fallback) {
				applyAssistantPayload(fallback);
			} else {
				setMessages((prev) => [
					...prev,
					{
						id: `err-${Date.now().toString(36)}`,
						role: "assistant",
						text: "Connection took too long. Try asking in a shorter line or tap a quick button below!",
						error: true,
					},
				]);
				setExpression("curious");
			}
		} finally {
			window.clearTimeout(timeoutId);
			setBusy(false);
		}
	};

	const bookItem = (item: RecommendedItem, goCheckout: boolean) => {
		const spec = lineForRecommendation(item);
		addLine({
			planId: spec.planId,
			title: spec.lineTitle,
			quantity: 1,
			image: item.image ?? undefined,
			size: spec.size,
			shown: {
				units: Math.round(item.priceUgx),
				money: { currency: "ugx", decimals: 0, displayDecimals: 0 },
			},
			detail: spec.detail,
			slug: item.slug,
			...(spec.customSpec ? { customSpec: spec.customSpec } : {}),
		});
		setBookedIds((prev) => ({ ...prev, [item.id]: true }));
		setExpression("excited");

		if (goCheckout) {
			setOpen(false);
			void navigate({
				to: "/checkout/$planId",
				params: { planId: spec.planId },
				search: { quantity: 1, items: `${spec.planId}:1` },
			});
		}
	};

	return (
		<>
			<style>{MASCOT_STYLES}</style>
			<div className="vx-wrap" ref={wrapRef}>
				{open ? (
					<section
						className="vx-drawer"
						role="dialog"
						aria-label="Victory Sports AI Shopping Assistant"
					>
						<div className="vx-head">
							<div className="vx-head-id">
								<div className="vx-head-avatar">
									<PixelMascotSprite
										expression={expression}
										blink={blink}
										talkFrame={talkFrame}
										size={28}
									/>
								</div>
								<div>
									<div className="vx-head-title">Vix · Kit &amp; Order Agent</div>
									<div className="vx-head-sub">
										{busy ? "Configuring your kit..." : "Customize kits or order in chat"}
									</div>
								</div>
							</div>
							<div className="vx-head-btns">
								<button
									type="button"
									className="vx-hbtn"
									onClick={() => {
										setMessages([
											{
												id: "welcome",
												role: "assistant",
												text: "Fresh chat ready! Ask me to customize any jersey, pick shoe sizes, or place an order.",
											},
										]);
										setExpression("happy");
									}}
								>
									Clear
								</button>
								<button
									type="button"
									className="vx-hbtn"
									aria-label="Close assistant"
									onClick={() => setOpen(false)}
								>
									✕
								</button>
							</div>
						</div>

						<div className="vx-body" ref={scrollRef}>
							{messages.map((msg) => (
								<div
									key={msg.id}
									id={msg.id}
									className={`vx-msg ${msg.role === "user" ? "is-user" : "is-bot"}${msg.error ? " is-error" : ""}`}
								>
									<div className="vx-text">{msg.text}</div>

									{msg.quickReplies && msg.quickReplies.length > 0 ? (
										<div className="vx-quick-replies" role="group" aria-label="Quick options">
											{msg.quickReplies.map((qr) => (
												<button
													key={qr}
													type="button"
													className="vx-quick-chip"
													onClick={() => void sendQuery(qr)}
												>
													{qr}
												</button>
											))}
										</div>
									) : null}

									{msg.agentActions && msg.agentActions.length > 0 ? (() => {
										const itemActions = msg.agentActions.filter(isItemAgentAction);
										const utilActions = msg.agentActions.filter(
											(a): a is Exclude<AgentAction, ItemAgentAction> => !isItemAgentAction(a),
										);
										return (
											<>
												{utilActions.length > 0 ? (
													<div className="vx-util-actions">
														{utilActions.map((u, idx) => {
															const label =
																u.type === "open_bag"
																	? "Open Bag"
																	: u.type === "open_size_guide"
																		? "Open Size Guide"
																		: u.type === "go_checkout"
																			? "Go to Checkout →"
																			: u.type === "clear_bag"
																				? "Bag Cleared ✓"
																				: u.type === "remove_from_bag"
																					? `Removed ${u.query}`
																					: u.type === "apply_promo"
																						? `Promo ${u.code} Applied ✓`
																						: u.type === "navigate"
																							? u.label || `Go to ${u.to} ↗`
																							: "Done ✓";
															return (
																<button
																	key={`${u.type}-${idx}`}
																	type="button"
																	className="vx-util-btn"
																	onClick={() => executeUtilityAction(u)}
																>
																	{label}
																</button>
															);
														})}
													</div>
												) : null}

												{itemActions.length > 0 ? (
													revealedRecIds[msg.id] || msg.id === "welcome" ? (
														<div className="vx-recs-wrap">
															<span className="vx-recs-label">✦ Ready in Storefront:</span>
															<div className="vx-recs">
																{itemActions.map((act, idx) => {
																	const key = actionKeyOf(act);
																	const squadAct: SquadAgentAction | null = isSquadAgentAction(act)
																		? act
																		: null;
																	const wishAct: WishlistAgentAction | null = isWishlistAgentAction(act)
																		? act
																		: null;
																	const kitAct: KitAgentAction | null = isKitAgentAction(act)
																		? act
																		: null;
																	const isAdded =
																		act.type === "add_to_bag" ||
																		act.type === "team_squad_add" ||
																		act.type === "save_wishlist" ||
																		Boolean(bookedIds[key]);
																	const qty = squadAct
																		? squadAct.quantity
																		: kitAct
																			? kitAct.quantity
																			: 1;
																	const totalUgx = act.unitPriceUgx * qty;
																	const canOpenStudio = Boolean(
																		squadAct || (kitAct && kitAct.kind === "piece"),
																	);
																	return (
																		<div key={`${key}-${idx}`} className="vx-kit-card">
																			<div className="vx-kit-badge">
																				{act.type === "order_now" ||
																				act.type === "team_squad_order"
																					? "Order Ready ✓"
																					: act.type === "add_to_bag" ||
																						  act.type === "team_squad_add"
																						? "Added to Bag ✓"
																						: wishAct
																							? "Saved to Wishlist ♥"
																							: "Custom Kit Configured"}
																			</div>
																			<div className="vx-rec" style={{ padding: 0, border: 0 }}>
																				<div className="vx-rec-img">
																					{act.image ? (
																						<img
																							src={act.image}
																							alt={act.title}
																							referrerPolicy="no-referrer"
																						/>
																					) : (
																						<span style={{ fontSize: 11, color: "var(--muted)" }}>Kit</span>
																					)}
																				</div>
																				<div className="vx-rec-info">
																					<div className="vx-rec-title">{act.title}</div>
																					<div className="vx-rec-meta">
																						<span className="vx-rec-price">
																							UGX {Math.round(totalUgx).toLocaleString("en-US")}
																						</span>
																						{!wishAct ? <span>· Qty {qty}</span> : null}
																						<span>
																							·{" "}
																							{squadAct
																								? squadAct.sizeBreakdown || `${squadAct.quantity} Kits`
																								: wishAct
																									? `Size ${wishAct.size}`
																									: `Size ${kitAct?.size || "L"}`}
																						</span>
																					</div>
																					{squadAct ? (
																						<div className="vx-kit-specs">
																							{squadAct.teamName ? (
																								<span>
																									Squad: <strong>{squadAct.teamName}</strong>
																								</span>
																							) : null}
																							{squadAct.sleeveStyle ? <span>· {squadAct.sleeveStyle}</span> : null}
																							{squadAct.crestStyle ? <span>· {squadAct.crestStyle}</span> : null}
																							{squadAct.sponsorText ? <span>· Sponsor: {squadAct.sponsorText}</span> : null}
																						</div>
																					) : kitAct ? (
																						<div className="vx-kit-specs">
																							{kitAct.playerName || kitAct.playerNumber ? (
																								<span>
																									Back: <strong>{kitAct.playerName || "VICTORY"} #{kitAct.playerNumber || "10"}</strong>
																								</span>
																							) : null}
																							{kitAct.sleeveStyle ? <span>· {kitAct.sleeveStyle}</span> : null}
																							{kitAct.patchLabel ? <span>· {kitAct.patchLabel}</span> : null}
																							{kitAct.crestStyle ? <span>· {kitAct.crestStyle}</span> : null}
																							{kitAct.sponsorText ? <span>· Sponsor: {kitAct.sponsorText}</span> : null}
																							{kitAct.shoeColorway ? <span>· {kitAct.shoeColorway}</span> : null}
																						</div>
																					) : null}
																				</div>
																			</div>
																			<div className="vx-rec-actions">
																				<button
																					type="button"
																					className={`vx-act-bag${isAdded ? " is-added" : ""}`}
																					onClick={() => {
																						if (wishAct) {
																							setOpen(false);
																							void navigate({ to: "/wishlist" });
																						} else if (isAdded) {
																							setOpen(false);
																							openCart();
																						} else {
																							commitAgentAction(act, false);
																						}
																					}}
																				>
																					{wishAct
																						? "View Wishlist ♥"
																						: isAdded
																							? "In Bag · View ✓"
																							: squadAct
																								? "Add Squad to Bag"
																								: "Add Kit to Bag"}
																				</button>
																				<button
																					type="button"
																					className="vx-act-order"
																					onClick={() => commitAgentAction(act, true)}
																				>
																					Order Now →
																				</button>
																				{canOpenStudio ? (
																					<Link
																						to="/customize"
																						search={{ piece: act.slug }}
																						className="vx-act-custom"
																						onClick={() => setOpen(false)}
																					>
																						Open Studio
																					</Link>
																				) : null}
																			</div>
																		</div>
																	);
																})}
															</div>
														</div>
													) : (
														<div className="vx-rec-loading">✦ Preparing your storefront action...</div>
													)
												) : null}
											</>
										);
									})() : null}

									{msg.recommendations && msg.recommendations.length > 0 ? (
										revealedRecIds[msg.id] || msg.id === "welcome" ? (
											<div className="vx-recs-wrap">
												<span className="vx-recs-label">✦ Matching Pieces:</span>
												<div className="vx-recs">
													{msg.recommendations.map((rec) => {
														const isBooked = Boolean(bookedIds[rec.id]);
														return (
															<div key={rec.id} className="vx-rec">
																<div className="vx-rec-img">
																	{rec.image ? (
																		<img
																			src={rec.image}
																			alt={rec.title}
																			referrerPolicy="no-referrer"
																		/>
																	) : (
																		<span style={{ fontSize: 11, color: "var(--muted)" }}>Item</span>
																	)}
																</div>
																<div className="vx-rec-info">
																	<div className="vx-rec-title">{rec.title}</div>
																	<div className="vx-rec-meta">
																		<span className="vx-rec-price">
																			UGX {Math.round(rec.priceUgx).toLocaleString("en-US")}
																		</span>
																		<span>· {rec.size}</span>
																		<span>· {rec.available ? "In stock" : "Sold out"}</span>
																	</div>
																	<div className="vx-rec-actions">
																		{rec.available ? (
																			<>
																				<button
																					type="button"
																					className={`vx-act-bag${isBooked ? " is-added" : ""}`}
																					onClick={() => bookItem(rec, false)}
																				>
																					{isBooked ? "Booked ✓" : "+ Bag"}
																				</button>
																				<button
																					type="button"
																					className="vx-act-order"
																					onClick={() => bookItem(rec, true)}
																				>
																					Order →
																				</button>
																			</>
																		) : (
																			<Link
																				to="/piece/$slug"
																				params={{ slug: rec.slug }}
																				className="vx-act-custom"
																				onClick={() => setOpen(false)}
																			>
																				View Piece
																			</Link>
																		)}
																		{rec.customizable && rec.kind === "piece" && rec.available ? (
																			<Link
																				to="/customize"
																				search={{ piece: rec.slug }}
																				className="vx-act-custom"
																				onClick={() => setOpen(false)}
																			>
																				Customize
																			</Link>
																		) : null}
																	</div>
																</div>
															</div>
														);
													})}
												</div>
											</div>
										) : (
											<div className="vx-rec-loading">✦ Finding matching pieces in stock...</div>
										)
									) : null}
								</div>
							))}

							{messages.length <= 1 ? (
								<div className="vx-starters">
									{STARTER_PROMPTS.map((q) => (
										<button
											key={q}
											type="button"
											className="vx-starter"
											onClick={() => void sendQuery(q)}
										>
											{q}
										</button>
									))}
								</div>
							) : null}

							{busy ? (
								<div className="vx-msg is-bot">
									<div className="vx-text">Thinking...</div>
								</div>
							) : null}
						</div>

						{listening || voiceError ? (
							<div className={`vx-voice-bar${voiceError ? " is-info" : ""}`} role="status">
								<span>{voiceError || "Listening... speak to Vix"}</span>
								<button
									type="button"
									style={{
										border: 0,
										background: "transparent",
										color: "inherit",
										fontSize: 11,
										fontWeight: 800,
										cursor: "pointer",
									}}
									onClick={() => {
										if (listening) toggleVoiceInput();
										setVoiceError(null);
									}}
								>
									{listening ? "Stop" : "✕"}
								</button>
							</div>
						) : null}

						<form
							className="vx-foot"
							onSubmit={(e) => {
								e.preventDefault();
								if (listening) {
									try {
										recognitionRef.current?.stop();
									} catch {}
									setListening(false);
								}
								void sendQuery(input);
							}}
						>
							<input
								type="text"
								className="vx-input"
								placeholder={listening ? "Listening..." : "Customize a kit or order boots..."}
								value={input}
								onChange={(e) => setInput(e.target.value)}
								aria-label="Ask Vix to customize or order"
							/>
							<button
								type="button"
								className={`vx-mic${listening ? " is-listening" : ""}`}
								aria-label={listening ? "Stop voice input" : "Speak to Vix with voice"}
								aria-pressed={listening}
								title={listening ? "Stop listening" : "Voice input"}
								onClick={toggleVoiceInput}
							>
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
									<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
									<path d="M19 10v2a7 7 0 0 1-14 0v-2" />
									<line x1="12" x2="12" y1="19" y2="22" />
								</svg>
							</button>
							<button
								type="submit"
								className="vx-send"
								aria-label="Send message"
								disabled={busy || !input.trim()}
							>
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
									<path d="M12 19V5" />
									<path d="m5 12 7-7 7 7" />
								</svg>
							</button>
						</form>
					</section>
				) : null}

				<div className="vx-fab-row">
					{!open ? <span className="vx-call">Ask Vix</span> : null}
					<button
						type="button"
						className="vx-bubble"
						data-state={expression}
						aria-label={open ? "Close AI shopping assistant" : "Open AI shopping assistant"}
						aria-expanded={open}
						onMouseEnter={() => {
							if (!busy && expression === "idle") setExpression("curious");
						}}
						onMouseLeave={() => {
							if (!busy && expression === "curious") setExpression("idle");
						}}
						onClick={() => {
							setOpen((cur) => !cur);
							if (!open) setExpression("happy");
						}}
					>
						<PixelMascotSprite
							expression={open ? "happy" : expression}
							blink={blink}
							talkFrame={talkFrame}
							size={36}
						/>
						<span className="vx-dot-live" aria-hidden="true" />
					</button>
				</div>
			</div>
		</>
	);
}
