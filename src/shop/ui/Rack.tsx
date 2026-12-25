import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { SHOP } from "../../custom/shop.config";
import { useCartStore } from "../../lib/cart";
import {
	devCatalogItems,
	hasFirestoreCatalogLoaded,
	readPieceOverrides,
	readStoredCustomPieces,
} from "../dev-catalog";
import { onTheRack, type Piece } from "../rack";
import type { RackData } from "../rack.functions";
import { BackLink } from "./Back";
import { priceText, useAddToBag } from "./Cards";
import { listAllShoes } from "../footwear-catalog";
import { Reviews, Signup, TeamJerseysBanner } from "./Home";
import { type RackEngine, startRack } from "./rack-engine";
import { WishlistButton } from "./WishlistButton";

// The home page: the rack. Every piece the store sells hangs side-on on a
// chrome rail (rack-engine.ts moves it); a click opens the piece in the
// product view on the same screen, with its one size, measurements, era,
// condition, a swinging hang tag and the buy buttons. A sold piece stays on
// the rack, greyed, its tag flipped to SOLD. Reviews and the email signup
// sit below the rack.


const RACK_STYLES = `
.r-root {
	position: relative; display: grid; grid-template-rows: minmax(0, 1fr);
	height: clamp(360px, calc(100svh - 240px), 510px); min-height: 360px; max-height: 520px;
	padding-inline: var(--pad); overflow: hidden;
	--gh: clamp(200px, 38vh, 380px); --r-out: cubic-bezier(0.16, 1, 0.3, 1); --r-io: cubic-bezier(0.65, 0, 0.35, 1);
	font-size: 14px;
}
.r-root .r-g, .r-root .r-nav { background: none; border: 0; padding: 0; }
.r-root .r-pill {
	display: inline-flex; align-items: center; justify-content: center; gap: 8px;
	height: 34px; padding: 0 16px; border: 1px solid var(--ink); border-radius: 999px;
	background: transparent; color: var(--ink) !important;
	font-size: 11px; letter-spacing: .14em; text-transform: uppercase; font-weight: 500; font-stretch: 112%;
	transition: background .25s, color .25s, border-color .25s; white-space: nowrap;
}
.r-root .r-pill:hover { background: var(--ink) !important; color: #ffffff !important; border-color: var(--ink); }
.r-root .r-solid { background: var(--accent) !important; color: #ffffff !important; border-color: var(--accent); }
.r-root .r-solid:hover { background: var(--ink) !important; border-color: var(--ink); color: #ffffff !important; }
.r-root .r-pill:disabled { background: transparent; color: var(--muted) !important; border-color: var(--line); cursor: default; }
.r-root .r-era, .r-root .r-chip.r-era { text-transform: none; font-style: normal; }

.r-stage {
	position: relative; min-height: 0;
	background: radial-gradient(ellipse at 50% 20%, rgba(16, 185, 129, 0.09) 0%, rgba(245, 158, 11, 0.06) 36%, transparent 68%);
}
.r-rack { position: absolute; inset: 0; transition: opacity .5s var(--r-io), transform .7s var(--r-io); }
.r-backdrop {
	position: absolute; left: 50%; top: 52%; transform: translate(-50%, -50%);
	width: min(500px, 68vw); max-height: 78%; height: auto; object-fit: contain;
	opacity: 0.22; pointer-events: none; user-select: none; z-index: 0;
	-webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.9) 72%, rgba(0,0,0,0) 100%);
	mask-image: linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.9) 72%, rgba(0,0,0,0) 100%);
	transition: opacity .45s var(--r-io);
}
.r-rail {
	position: absolute; left: 50%; top: 15%; width: min(1120px, 90%); height: 9px; transform: translateX(-50%); border-radius: 9px; z-index: 1;
	background: linear-gradient(180deg, var(--color-rail-1) 0%, var(--color-rail-2) 35%, var(--color-rail-3) 62%, var(--color-rail-4) 82%, var(--color-rail-5) 100%);
	box-shadow: 0 7px 14px var(--color-shade-10), 0 0 24px rgba(16, 185, 129, 0.18), 0 4px 18px rgba(245, 158, 11, 0.12);
}
.r-rail::before, .r-rail::after {
	content: ""; position: absolute; top: 50%; width: 12px; height: 30px; margin-top: -15px; border-radius: 4px;
	background: linear-gradient(90deg, var(--color-rail-end-1), var(--color-rail-end-2) 55%, var(--color-rail-end-3)); box-shadow: 0 4px 10px var(--color-shade-12);
}
.r-rail::before { left: -6px; }
.r-rail::after { right: -6px; }
.r-g {
	position: absolute; top: 0; left: 0; width: 1px; height: var(--gh);
	transform: translate3d(calc(var(--x, 0px) + var(--shift, 0px) + var(--enter, 0px)), var(--y, 0px), 0);
	transition: transform .6s var(--r-out); z-index: 1; outline: none;
}
.r-g.entering { transition: transform 1.25s var(--r-out); }
/* Until the engine has placed them on the rail, the hangers aren't drawn:
   the server's page has no positions, so they would pile up in the corner. */
.r-root:not(.r-placed) .r-g { visibility: hidden; transition: none; }
.r-g.on { z-index: 5; }
.r-sway { position: absolute; inset: 0; transform-origin: 50% 1.6%; will-change: transform; }
.r-lift { position: absolute; inset: 0; transform-origin: 50% 1.6%; transition: transform .55s var(--r-out), opacity .4s, filter .4s; }
.r-g.on .r-lift { transform: scale(var(--lift, 1.3)); }
.r-lift img {
	position: absolute; top: 0; left: 50%; height: 100%; width: auto; max-width: none;
	user-select: none; -webkit-user-drag: none; pointer-events: auto;
	transition: opacity .28s ease, transform .5s var(--r-out);
}
.r-lift .r-side { transform: translateX(-50%); }
.r-lift .r-front { transform: translateX(-50%) scaleX(.22); opacity: 0; filter: drop-shadow(0 18px 22px var(--color-shade-10)); }
.r-g.on .r-side { opacity: 0; transform: translateX(-50%) scaleX(2.6); }
.r-g.on .r-front { opacity: 1; transform: translateX(-50%) scaleX(1); }
/* Frame pieces turn by playing real frames, not by squeezing the front
   photo: no scaleX fake turn on either photo. */
.r-g[data-frames] .r-lift img { height: 86%; top: 6%; }
.r-g[data-frames] .r-front { transform: translateX(-50%); }
.r-g[data-frames].on .r-front { transform: translateX(-50%) scaleX(1); }
.r-g[data-frames].on .r-side { transform: translateX(-50%); }
/* Single-photo pieces fold narrow into a side profile when hanging on the rail
   and swing open smoothly into the full front view on hover/tap. */
.r-g[data-solo="1"] .r-lift .r-side { transform: translateX(-50%) scaleX(.24); filter: brightness(.92); }
.r-g[data-solo="1"].on .r-lift .r-side { opacity: 0; transform: translateX(-50%) scaleX(1.04); }
.r-g:focus-visible .r-side { outline: 2px solid var(--accent); outline-offset: 4px; }
.r-g.sold .r-lift { filter: grayscale(1); opacity: .4; }
.r-g.sold.on .r-lift { opacity: .62; }
.r-mini { position: absolute; top: 5.5%; left: calc(50% + 3px); transform-origin: 0 0; transform: rotate(7deg); pointer-events: none; }
.r-mini i { display: block; width: 1px; height: calc(var(--gh) * .07); margin-left: 21px; background: var(--color-string); }
.r-mini b {
	display: block; width: 42px; padding: 6px 0 5px; border-radius: 3px; background: var(--accent); color: var(--accent-ink);
	text-align: center; font-size: 9px; font-weight: 700; letter-spacing: .14em; box-shadow: 0 6px 10px var(--color-shade-14);
}
.r-caption {
	position: absolute; left: 50%; bottom: 32px; transform: translate(-50%, 6px); margin: 0;
	font-size: 11px; letter-spacing: .14em; text-transform: uppercase; font-stretch: 112%;
	opacity: 0; transition: opacity .25s, transform .4s var(--r-out); white-space: nowrap; pointer-events: none; z-index: 6;
}
.r-caption.show { opacity: 1; transform: translate(-50%, 0); }
.r-caption span { color: var(--muted); margin-left: 10px; }

.r-drop { position: absolute; left: 0; bottom: 10px; margin: 0; font-size: 11px; letter-spacing: .14em; font-stretch: 112%; font-weight: 700; text-transform: uppercase; }
.r-empty { position: absolute; left: 0; right: 0; top: 34%; text-align: center; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; font-stretch: 112%; color: var(--muted); }


.r-pdp { position: absolute; inset: 0; z-index: 10; pointer-events: none; }
.r-pdp.open { pointer-events: auto; }
.r-garment { position: absolute; left: 50%; top: 2%; height: min(78%, 132vw); transform-origin: 0 0; z-index: 2; opacity: 0; }
.r-pdp.open .r-garment { opacity: 1; }
.r-garment img.r-hero {
	display: block; height: 100%; width: auto; max-width: none;
	filter: drop-shadow(0 26px 30px var(--color-shade-12)); user-select: none; -webkit-user-drag: none; transition: filter .6s, opacity .6s;
}
.r-garment.sold img.r-hero { filter: grayscale(1) drop-shadow(0 26px 30px var(--color-shade-08)); opacity: .55; }
.r-tag { position: absolute; top: 15%; left: 77%; width: 0; height: 0; transform-origin: 0 0; perspective: 420px; opacity: 0; transition: opacity .35s .35s; }
.r-pdp.open .r-tag { opacity: 1; }
.r-string { position: absolute; left: -.5px; top: 0; width: 1px; height: 38px; background: var(--color-string); }
.r-card { position: absolute; top: 36px; left: -41px; width: 82px; height: 84px; transform-style: preserve-3d; transition: transform .9s var(--r-out); }
.r-card.flipped { transform: rotateY(180deg); }
.r-face {
	position: absolute; inset: 0; padding: 14px 7px 6px; background: var(--color-tag); color: var(--ink); border-radius: 3px;
	box-shadow: 0 8px 14px var(--color-shade-14), inset 0 0 0 1px var(--color-shade-06);
	display: grid; gap: 3px; align-content: start; overflow: hidden;
	font-size: 7.5px; letter-spacing: .08em; text-transform: uppercase; line-height: 1.2;
	backface-visibility: hidden; -webkit-backface-visibility: hidden;
}
.r-face::before {
	content: ""; position: absolute; top: 5px; left: 50%; width: 5px; height: 5px; margin-left: -2.5px;
	border-radius: 50%; background: var(--soft); box-shadow: inset 0 0 0 1px var(--color-shade-25);
}
.r-face b { font-family: var(--display); font-weight: 400; color: var(--accent); font-size: 7.5px; letter-spacing: 0; text-transform: lowercase; line-height: .9; white-space: pre-line; }
.r-face .r-price { font-size: 9px; font-weight: 800; letter-spacing: -.02em; line-height: 1.15; font-variant-numeric: tabular-nums; white-space: nowrap; }
.r-face .r-num { font-size: 7px; color: var(--muted); font-variant-numeric: tabular-nums; }
.r-face.r-back { transform: rotateY(180deg); background: var(--accent); color: var(--accent-ink); align-content: center; justify-items: center; text-align: center; padding-top: 16px; }
.r-face.r-back strong { font-size: 15px; font-weight: 800; font-stretch: 118%; letter-spacing: .06em; }
.r-face.r-back .r-num { color: var(--accent-ink); opacity: .75; }

.r-info, .r-buy { position: absolute; bottom: 22px; z-index: 3; opacity: 0; transform: translateY(14px); transition: opacity .4s, transform .6s var(--r-out); }
.r-pdp.open .r-info, .r-pdp.open .r-buy { opacity: 1; transform: none; transition-delay: .32s; }
.r-info { left: 0; max-width: min(34vw, 440px); }
.r-info h1 { margin: 0; font-size: clamp(26px, 3.3vw, 52px); line-height: .92; font-weight: 800; font-stretch: 125%; text-transform: uppercase; letter-spacing: -.02em; text-wrap: balance; }
.r-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.r-chip { display: inline-flex; align-items: center; height: 30px; padding: 0 12px; border: 1px solid var(--line); border-radius: 999px; font-size: 13px; font-variant-numeric: tabular-nums; }
.r-buy { right: 0; width: min(330px, 30vw); display: grid; gap: 12px; }
.r-price-line { display: flex; justify-content: space-between; align-items: baseline; }
.r-price-line strong { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -.01em; }
.r-buy.sold .r-price-line strong { color: var(--muted); text-decoration: line-through; text-decoration-thickness: 1.5px; }
.r-fit { display: flex; align-items: center; gap: 12px; }
.r-size { display: inline-grid; place-items: center; min-width: 42px; height: 30px; padding: 0 10px; border-radius: 999px; background: var(--ink); color: var(--paper); font-size: 13px; font-weight: 600; }
.r-measure { font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; line-height: 1.45; }
.r-root .r-big { height: 46px; font-size: 15px; font-weight: 600; letter-spacing: 0; text-transform: none; font-stretch: 100%; }
.r-more { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
.r-root .r-ghost { height: 30px; padding: 0 14px; border-color: var(--line); font-size: 13px; letter-spacing: 0; text-transform: none; font-stretch: 100%; }
.r-root .r-ghost[aria-expanded="true"] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
.r-details { margin: 0; font-size: 14px; line-height: 1.5; color: var(--body); }
.r-root .r-nav { position: absolute; top: 40%; z-index: 4; width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--ink); background: transparent; display: grid; place-items: center; opacity: 0; transition: opacity .3s, background .2s, color .2s; }
.r-pdp.open .r-nav { opacity: 1; transition-delay: .3s, 0s, 0s; }
.r-root .r-nav:hover { background: var(--ink); color: var(--paper); }
.r-prev { left: 0; }
.r-next { right: 0; }
.r-nav svg { width: 16px; height: 16px; }
.r-close { position: absolute; left: 0; top: 4px; z-index: 4; transform: translateY(-6px); opacity: 0; transition: opacity .3s, transform .5s var(--r-out), background .25s, color .25s; }
.r-pdp.open .r-close { opacity: 1; transform: none; transition-delay: .35s, .35s, 0s, 0s; }

.r-stage.viewing .r-rack { opacity: 0; transform: translateY(-3%) scale(.97); pointer-events: none; }
.r-stage.viewing .r-backdrop { opacity: 0; }
.r-stage.viewing .r-drop { opacity: 0; pointer-events: none; }
.r-drop { transition: opacity .4s; }

.r-toast {
	position: fixed; left: 50%; bottom: calc(52px + env(safe-area-inset-bottom, 0px)); z-index: 70;
	transform: translate(-50%, 12px); opacity: 0; padding: 10px 16px; border-radius: 999px; background: var(--ink); color: var(--paper);
	font-size: 14px; font-weight: 500;
	transition: opacity .25s, transform .4s var(--r-out); pointer-events: none; white-space: nowrap;
}
.r-toast.show { opacity: 1; transform: translate(-50%, 0); }

/* Seamless Swipeable Footwear Stage on Homepage (Flows directly below Rack) */
.r-shoe-showcase {
	width: 100%;
	margin: 0;
}
.r-shoe-stage {
	position: relative;
	width: 100%;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 4px var(--pad) 32px;
	overflow: hidden;
	background: radial-gradient(ellipse 68% 58% at 50% 44%, rgba(16, 185, 129, 0.09) 0%, rgba(245, 158, 11, 0.05) 36%, transparent 74%);
	touch-action: pan-y;
	cursor: grab;
	user-select: none;
}
.r-shoe-stage:active { cursor: grabbing; }
.r-shoe-carousel {
	position: relative;
	width: 100%;
	max-width: 1400px;
	height: clamp(200px, 30vh, 280px);
	flex: none;
	display: flex;
	align-items: center;
	justify-content: center;
	overflow: hidden;
}
.r-shoe-peek {
	position: absolute;
	top: 50%;
	width: clamp(110px, 16vw, 220px);
	max-height: 75%;
	object-fit: contain;
	opacity: 0.22;
	filter: blur(1px) grayscale(0.2);
	pointer-events: none;
	user-select: none;
	transition: transform .28s cubic-bezier(.16, 1, .3, 1);
}
.r-shoe-peek.left { left: 0; }
.r-shoe-peek.right { right: 0; }
.r-shoe-active {
	position: relative;
	width: min(82vw, 540px);
	height: 100%;
	max-height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 8px 0;
	overflow: hidden;
	will-change: transform;
	animation: r-shoe-enter .34s cubic-bezier(.16, 1, .3, 1) both;
}
@keyframes r-shoe-enter {
	from { opacity: 0; transform: scale(.94) translateY(6px); }
	to { opacity: 1; transform: scale(1) translateY(0); }
}
.r-shoe-active img {
	display: block;
	width: auto;
	height: auto;
	max-width: 100%;
	max-height: 100%;
	object-fit: contain;
	object-position: center center;
	filter: drop-shadow(0 18px 26px rgba(0, 0, 0, 0.18));
	user-select: none;
	-webkit-user-drag: none;
	pointer-events: none;
	transition: transform .3s ease;
}
.r-shoe-active:hover img { transform: scale(1.03); }
.r-shoe-pedestal {
	position: relative;
	width: min(76vw, 580px);
	height: 9px;
	flex: none;
	border-radius: 999px;
	background: linear-gradient(90deg, rgba(18,18,18,0.08), rgba(18,18,18,0.34), rgba(18,18,18,0.08));
	box-shadow: 0 12px 34px 4px var(--pedestal-glow, rgba(16, 185, 129, 0.45)), 0 4px 18px rgba(245, 158, 11, 0.35);
	margin-top: 4px;
}
.r-shoe-info {
	display: flex;
	flex: none;
	align-items: baseline;
	justify-content: center;
	gap: 12px;
	margin-top: 18px;
	font-variant-numeric: tabular-nums;
	text-align: center;
}
.r-shoe-title {
	font-size: clamp(15px, 1.8vw, 19px);
	font-weight: 800;
	letter-spacing: -.015em;
	text-transform: uppercase;
	color: var(--ink);
}
.r-shoe-price {
	font-size: 16px;
	font-weight: 700;
	color: var(--ink);
}
.r-shoe-dots {
	display: flex;
	flex: none;
	align-items: center;
	gap: 7px;
	margin-top: 10px;
}
.r-shoe-dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: var(--ink);
	opacity: 0.2;
	transition: opacity .2s ease, transform .2s ease;
}
.r-shoe-dot.on {
	opacity: 0.9;
	transform: scale(1.3);
}

@media (max-width: 760px) {
	.r-root { --gh: min(clamp(180px, 34vh, 310px), 64vw); height: clamp(320px, 48svh, 390px); min-height: 320px; }
	.r-backdrop { width: min(360px, 84vw); top: 46%; opacity: 0.18; }
	.r-rail { width: 100%; top: 17%; }
	.r-drop { display: none; }
	.r-caption {
		bottom: 14px;
		padding: 6px 14px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		border: 1px solid var(--line);
		box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
		backdrop-filter: blur(8px);
		font-size: 10.5px;
		letter-spacing: .1em;
		max-width: calc(100% - 28px);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.r-mini b { width: 34px; font-size: 7.5px; padding: 5px 0 4px; }
	.r-mini i { margin-left: 17px; }
	.r-pdp.open { overflow-y: auto; -webkit-overflow-scrolling: touch; }
	.r-garment { top: 44px; height: min(46%, 104vw); }
	.r-info, .r-buy { position: absolute; bottom: auto; left: 0; right: 0; max-width: none; width: auto; }
	.r-info { top: calc(min(46%, 104vw) + 56px); }
	.r-info h1 { font-size: 24px; }
	.r-chips { margin-top: 10px; }
	.r-buy { top: calc(min(46%, 104vw) + 170px); padding-bottom: 84px; }
	.r-root .r-nav { top: 24%; width: 44px; height: 44px; }
	.r-close { top: 0; min-height: 44px; }
	.r-tag { left: 74%; top: 12%; transform: scale(.68); }
	.r-shoe-stage { padding: 4px var(--pad) 24px; }
	.r-shoe-carousel { height: 180px; }
	.r-shoe-active { width: 82vw; height: 100%; }
	.r-shoe-peek { width: 84px; opacity: 0.16; }
}
@media (prefers-reduced-motion: reduce) {
	.r-g, .r-lift, .r-lift img, .r-rack, .r-info, .r-buy, .r-card { transition-duration: .01s !important; }
}
`;

function Measurements(props: { piece: Piece }) {
	const { pitToPit, length, waist, inseam } = props.piece;
	const lines = [
		pitToPit ? `Pit to pit ${pitToPit} in` : null,
		length ? `Length ${length} in` : null,
		waist ? `Waist ${waist} in` : null,
		inseam ? `Inseam ${inseam} in` : null,
	].filter((line): line is string => Boolean(line));
	if (lines.length === 0) return null;
	return (
		<span className="r-measure">
			{lines.map((line, at) => (
				<span key={line}>
					{at > 0 ? <br /> : null}
					{line}
				</span>
			))}
		</span>
	);
}

function HomeFootwearShowcase() {
	const navigate = useNavigate();
	const [shoes, setShoes] = useState(() => listAllShoes());
	const [activeIndex, setActiveIndex] = useState(0);
	const [dragOffset, setDragOffset] = useState(0);
	const [isDragging, setIsDragging] = useState(false);
	const startXRef = useRef<number | null>(null);
	const didSwipeRef = useRef(false);
	const wheelLockRef = useRef(0);

	useEffect(() => {
		const refreshShoes = () => setShoes(listAllShoes());
		window.addEventListener("victory:admin-update", refreshShoes);
		return () => window.removeEventListener("victory:admin-update", refreshShoes);
	}, []);

	const shoeCount = Math.max(1, shoes.length);
	const activeShoe = shoes[activeIndex % shoeCount] ?? shoes[0];
	const prevShoe = shoes[(activeIndex - 1 + shoeCount) % shoeCount];
	const nextShoe = shoes[(activeIndex + 1) % shoeCount];

	useEffect(() => {
		const timer = window.setInterval(() => {
			if (!isDragging) {
				setActiveIndex((cur) => (cur + 1) % shoeCount);
			}
		}, 4000);
		return () => window.clearInterval(timer);
	}, [isDragging, shoeCount]);

	return (
		<section className="r-shoe-showcase" aria-label="Footwear">
			<div
				className="r-shoe-stage"
				data-fade
				onPointerDown={(e) => {
					startXRef.current = e.clientX;
					didSwipeRef.current = false;
					setIsDragging(true);
					setDragOffset(0);
					try {
						e.currentTarget.setPointerCapture(e.pointerId);
					} catch {}
				}}
				onPointerMove={(e) => {
					if (startXRef.current === null) return;
					const dx = e.clientX - startXRef.current;
					if (Math.abs(dx) > 8) didSwipeRef.current = true;
					setDragOffset(dx);
				}}
				onPointerUp={(e) => {
					if (startXRef.current === null) return;
					const dx = e.clientX - startXRef.current;
					startXRef.current = null;
					setIsDragging(false);
					setDragOffset(0);
					try {
						e.currentTarget.releasePointerCapture(e.pointerId);
					} catch {}
					if (dx < -42) {
						setActiveIndex((cur) => (cur + 1) % shoeCount);
					} else if (dx > 42) {
						setActiveIndex((cur) => (cur - 1 + shoeCount) % shoeCount);
					}
				}}
				onPointerCancel={() => {
					startXRef.current = null;
					setIsDragging(false);
					setDragOffset(0);
				}}
				onWheel={(e) => {
					if (Math.abs(e.deltaX) > 24 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
						const now = Date.now();
						if (now - wheelLockRef.current < 360) return;
						wheelLockRef.current = now;
						if (e.deltaX > 0) {
							setActiveIndex((cur) => (cur + 1) % shoeCount);
						} else {
							setActiveIndex((cur) => (cur - 1 + shoeCount) % shoeCount);
						}
					}
				}}
				onClick={() => {
					if (!didSwipeRef.current && activeShoe) {
						void navigate({ to: "/footwear", search: { shoe: activeShoe.id } });
					}
				}}
			>
				<div className="r-shoe-carousel">
					{prevShoe ? (
						<img
							src={prevShoe.image}
							alt=""
							aria-hidden="true"
							className="r-shoe-peek left"
							draggable={false}
							style={{ transform: `translate3d(${dragOffset * 0.25}px, -50%, 0) scale(.84)` }}
							referrerPolicy="no-referrer"
						/>
					) : null}

					{activeShoe ? (
						<div
							key={activeShoe.id}
							className="r-shoe-active"
							style={{
								transform: `translate3d(${dragOffset}px, 0, 0) rotate(${dragOffset * 0.014}deg)`,
								transition: isDragging ? "none" : "transform .28s cubic-bezier(.16, 1, .3, 1)",
							}}
						>
							<img
								src={activeShoe.image}
								alt={activeShoe.name}
								draggable={false}
								loading="lazy"
								referrerPolicy="no-referrer"
							/>
						</div>
					) : null}

					{nextShoe ? (
						<img
							src={nextShoe.image}
							alt=""
							aria-hidden="true"
							className="r-shoe-peek right"
							draggable={false}
							style={{ transform: `translate3d(${dragOffset * 0.25}px, -50%, 0) scale(.84)` }}
							referrerPolicy="no-referrer"
						/>
					) : null}
				</div>

				<div
					className="r-shoe-pedestal"
					style={{ "--pedestal-glow": activeShoe?.shelfGlow } as React.CSSProperties}
					aria-hidden="true"
				/>

				{activeShoe ? (
					<div className="r-shoe-info">
						<span className="r-shoe-title">{activeShoe.name}</span>
						<span className="r-shoe-price">UGX {activeShoe.basePrice.toLocaleString("en-US")}</span>
					</div>
				) : null}

				<div className="r-shoe-dots" aria-hidden="true">
					{shoes.map((shoe, idx) => (
						<span key={shoe.id} className={idx === activeIndex % shoeCount ? "r-shoe-dot on" : "r-shoe-dot"} />
					))}
				</div>
			</div>
		</section>
	);
}

export function RackView(props: {
	data: RackData;
	storeName: string;
	/** The piece the product view shows (from the address), or null. */
	openSlug: string | null;
	/** Called when the shopper opens, swaps or closes a piece. */
	onOpenSlug?: (slug: string | null, swapped: boolean) => void;
}) {
	const { unread } = props.data;
	const [pieces, setPieces] = useState<Piece[]>(props.data.pieces);

	useEffect(() => {
		setPieces(props.data.pieces);
	}, [props.data.pieces]);

	useEffect(() => {
		const sigOf = (list: Piece[]) =>
			list
				.map(
					(p) =>
						`${p.id}:${p.available ? 1 : 0}:${p.title}:${p.price?.units ?? 0}:${p.front ?? ""}:${p.side ?? ""}:${p.customizable ? 1 : 0}`,
				)
				.join(",");
		const refreshFromStore = () => {
			if (
				!hasFirestoreCatalogLoaded() &&
				readStoredCustomPieces().length === 0 &&
				Object.keys(readPieceOverrides()).length === 0
			) {
				return;
			}
			const next = onTheRack(devCatalogItems());
			if (next.length > 0) {
				setPieces((prev) => (sigOf(prev) === sigOf(next) ? prev : next));
			}
		};
		refreshFromStore();
		window.addEventListener("victory:admin-update", refreshFromStore);
		return () => window.removeEventListener("victory:admin-update", refreshFromStore);
	}, []);

	const rootRef = useRef<HTMLDivElement>(null);
	const engineRef = useRef<RackEngine | null>(null);
	const toastRef = useRef<HTMLDivElement>(null);
	const toastTimer = useRef(0);
	const opened = useRef<number | null>(null);
	const firstOpen = props.openSlug ? pieces.findIndex((piece) => piece.slug === props.openSlug) : -1;
	const [shown, setShown] = useState(Math.max(0, firstOpen));
	const [detailsOpen, setDetailsOpen] = useState(false);
	// Whether the product view is open: while it's closed, its Back is no tab stop.
	const [viewOpen, setViewOpen] = useState(false);
	const lines = useCartStore((state) => state.lines);
	const add = useAddToBag();
	const onOpenSlug = useRef(props.onOpenSlug);
	onOpenSlug.current = props.onOpenSlug;

	const wordmark = props.storeName.toLowerCase().replace(" ", "\n");

	function toast(message: string) {
		const el = toastRef.current;
		if (!el) return;
		el.textContent = message;
		el.classList.add("show");
		window.clearTimeout(toastTimer.current);
		toastTimer.current = window.setTimeout(() => el.classList.remove("show"), 2200);
	}

	// The engine starts once per set of pieces and owns every moving part.
	const pieceKey = pieces
		.map((piece) => `${piece.id}:${piece.available ? 1 : 0}:${piece.title}:${piece.price?.units ?? 0}`)
		.join(",");
	useEffect(() => {
		const root = rootRef.current;
		if (!root || pieces.length === 0) return;
		const engine = startRack(root, {
			captions: pieces.map((piece) => ({
				era: piece.era ?? "",
				rest: `${piece.title}${piece.size ? `, size ${piece.size}` : ""}`,
				price: piece.available ? (priceText(piece.price) ?? "") : "Sold",
			})),
			sold: pieces.map((piece) => !piece.available),
			frames: pieces.map((piece) => piece.frames),
			fill: (index) => {
				flushSync(() => {
					setShown(index);
					setDetailsOpen(false);
				});
			},
			onChange: (index) => {
				const before = opened.current;
				opened.current = index;
				setViewOpen(index !== null);
				onOpenSlug.current?.(index === null ? null : (pieces[index]?.slug ?? null), before !== null && index !== null);
			},
		});
		engineRef.current = engine;
		// Opened from a task of its own: the engine draws the piece at once
		// (flushSync), which React refuses inside an effect.
		const opening = firstOpen >= 0 ? window.setTimeout(() => void engine.open(firstOpen, false), 0) : 0;
		return () => {
			window.clearTimeout(opening);
			engine.destroy();
			engineRef.current = null;
		};
		// biome-ignore lint/correctness/useExhaustiveDependencies: the engine restarts only when the pieces change
	}, [pieceKey]);

	// Back and forward move between the rack and a piece.
	useEffect(() => {
		const engine = engineRef.current;
		if (!engine) return;
		const want = props.openSlug ? pieces.findIndex((piece) => piece.slug === props.openSlug) : -1;
		const now = engine.current();
		const move = window.setTimeout(() => {
			if (want >= 0 && now !== want) void engine.open(want, false);
			if (want < 0 && now !== null) void engine.close();
		}, 0);
		return () => window.clearTimeout(move);
	}, [props.openSlug, pieces]);

	const piece = pieces[shown] ?? null;
	const inBag = piece?.planId ? lines.some((line) => line.planId === piece.planId) : false;
	const sold = piece ? !piece.available : false;

	return (
		<>
			<style>{RACK_STYLES}</style>
			<div className="r-root" ref={rootRef}>
				<div className="r-stage" data-r="stage">
					<div className="r-rack">
						<img
							src="/brand/rack-backdrop.webp"
							alt=""
							aria-hidden="true"
							className="r-backdrop"
							draggable={false}
						/>
						<div className="r-rail" data-r="rail" />
						<div data-r="hangers">
							{pieces.map((entry) => (
								<button
									key={entry.id}
									type="button"
									className={entry.available ? "r-g" : "r-g sold"}
									data-piece={entry.slug}
									data-frames={entry.frames.length > 2 ? "1" : undefined}
									data-solo={entry.frames.length <= 2 && entry.side === entry.front ? "1" : undefined}
									aria-label={`${entry.era ? `${entry.era} ` : ""}${entry.title}${entry.size ? `, size ${entry.size}` : ""}, ${entry.available ? (priceText(entry.price) ?? "") : "sold"}`}
								>
									<span className="r-sway">
										<span className="r-lift">
											<img className="r-side" src={entry.side ?? entry.front ?? ""} alt="" draggable={false} />
											<img className="r-front" data-src={entry.front ?? undefined} alt="" draggable={false} fetchPriority="auto" />
										</span>
										{entry.available ? null : (
											<span className="r-mini" aria-hidden="true">
												<i />
												<b>SOLD</b>
											</span>
										)}
									</span>
								</button>
							))}
						</div>
						<p className="r-caption" data-r="caption" aria-live="polite" />
						{pieces.length === 0 ? (
							<p className="r-empty" role={unread ? "alert" : undefined}>
								{unread ? "The rack didn't load. Refresh the page to try again." : `${SHOP.rack.drop}. Check back soon.`}
							</p>
						) : null}
					</div>

					<section className="r-pdp" data-r="pdp" aria-label="Piece" inert={!viewOpen ? true : undefined}>
						<BackLink className="m-back r-close" data-r="close" tabIndex={viewOpen ? undefined : -1} />
						<button className="r-nav r-prev" type="button" aria-label="Previous piece" onClick={() => void engineRef.current?.swap(-1)}>
							<svg viewBox="0 0 16 16" aria-hidden="true">
								<path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
							</svg>
						</button>
						<button className="r-nav r-next" type="button" aria-label="Next piece" onClick={() => void engineRef.current?.swap(1)}>
							<svg viewBox="0 0 16 16" aria-hidden="true">
								<path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
							</svg>
						</button>
						{piece ? (
							<>
								<div className={sold ? "r-garment sold" : "r-garment"} data-r="garment">
									<img className="r-hero" data-r="hero" src={piece.front ?? ""} alt={`${piece.era ? `${piece.era} ` : ""}${piece.title}${piece.size ? `, size ${piece.size}` : ""}`} />
									<div className="r-tag" data-r="tag">
										<div className="r-string" />
										<div className="r-card" data-r="card">
											<div className="r-face r-front-face">
												<b>{wordmark}</b>
												<span className="r-price">{priceText(piece.price)}</span>
												<span className="r-num">1 of 1</span>
											</div>
											<div className="r-face r-back" aria-hidden="true">
												<strong>SOLD</strong>
											</div>
										</div>
									</div>
								</div>
								<div className="r-info">
									<h1>{piece.title}</h1>
									<div className="r-chips">
										{piece.era ? <span className="r-chip r-era">{piece.era}</span> : null}
										{piece.condition ? <span className="r-chip">Condition {piece.condition}</span> : null}
									</div>
								</div>
								<div className={sold ? "r-buy sold" : "r-buy"}>
									<div className="r-price-line">
										<strong>{priceText(piece.price)}</strong>
									</div>
									{piece.size || piece.pitToPit || piece.length || piece.waist || piece.inseam ? (
										<div className="r-fit">
											{piece.size ? <span className="r-size">{piece.size}</span> : null}
											<Measurements piece={piece} />
										</div>
									) : null}
									{sold || !piece.planId ? (
										<div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8 }}>
											<button className="r-pill r-big" type="button" disabled>
												Sold
											</button>
											<WishlistButton
												item={{
													id: piece.id,
													slug: piece.slug,
													title: piece.title,
													price: piece.price?.units ?? 0,
													priceFormatted: priceText(piece.price) ?? "",
													size: piece.size ?? "",
													image: piece.front ?? "",
												}}
												label={true}
												style={{ height: 46, padding: "0 14px", borderRadius: 999 }}
											/>
										</div>
									) : (
										<>
											<div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8 }}>
												<Link className="r-pill r-solid r-big" to="/checkout/$planId" params={{ planId: piece.planId }} search={{ quantity: 1, items: `${piece.planId}:1` }}>
													{SHOP.buyLabel}
												</Link>
												<WishlistButton
													item={{
														id: piece.id,
														slug: piece.slug,
														title: piece.title,
														price: piece.price?.units ?? 0,
														priceFormatted: priceText(piece.price) ?? "",
														size: piece.size ?? "",
														image: piece.front ?? "",
													}}
													label={true}
													style={{ height: 46, padding: "0 14px", borderRadius: 999 }}
												/>
											</div>
											<button
												className="r-pill r-big"
												type="button"
												onClick={(e) => {
													if (!piece.planId) return;
													if (inBag) {
														useCartStore.getState().openCart();
														return;
													}
													add(
														{ planId: piece.planId, title: piece.title, detail: piece.size ? `Size ${piece.size}` : "", image: piece.front, price: piece.price, slug: piece.slug, size: piece.size ?? undefined },
														{ open: false, sourceEl: e.currentTarget },
													);
													engineRef.current?.kick(0.12);
													toast(`Added: ${piece.title}`);
												}}
											>
												{inBag ? "In your bag" : SHOP.addLabel}
											</button>
											{piece.customizable && piece.tag !== "gear" && piece.category !== "footwear" ? (
												<>
													<Link
														className="r-pill r-big"
														style={{ background: "transparent", border: "1.5px solid var(--ink)", textAlign: "center" }}
														to="/customize"
														search={{ piece: piece.slug }}
													>
														Customize
													</Link>
													<Link
														className="r-pill r-big"
														style={{ background: "rgba(34, 54, 255, 0.08)", border: "1.5px solid var(--accent)", color: "var(--accent)", textAlign: "center" }}
														to="/customize"
														search={{ piece: piece.slug, mode: "team" }}
													>
														Order for a Team (5–50)
													</Link>
												</>
											) : null}
										</>
									)}
									{piece.details ? (
										<div className="r-more">
											<button className="r-pill r-ghost" type="button" aria-expanded={detailsOpen} aria-controls="r-details" onClick={() => setDetailsOpen(!detailsOpen)}>
												Details
											</button>
											<p className="r-details" id="r-details" hidden={!detailsOpen}>
												{piece.details}
											</p>
										</div>
									) : null}
								</div>
							</>
						) : null}
					</section>
				</div>

			</div>
			<div className="r-toast" ref={toastRef} role="status" />
			{!viewOpen && !props.openSlug ? <HomeFootwearShowcase /> : null}
			{!viewOpen && !props.openSlug ? <TeamJerseysBanner /> : null}
			<Reviews />
			<Signup />
		</>
	);
}
