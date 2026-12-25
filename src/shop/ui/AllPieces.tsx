import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SHOP } from "../../custom/shop.config";
import type { Catalog } from "../catalog.server";
import { DEFAULT_CATEGORIES, loadStoreCategories, type StoreCategory } from "../categories";
import {
	BASE_PIECES,
	devCatalogItems,
	hasFirestoreCatalogLoaded,
	readPieceOverrides,
	readStoredCustomPieces,
} from "../dev-catalog";
import { pieceOf } from "../rack";
import { smartFilterAndSort } from "../smart-search";
import { priceText } from "./Cards";
import { listAllShoes } from "../footwear-catalog";
import { PhonePhoto } from "./PhonePhoto";
import { WishlistButton } from "./WishlistButton";

const GRID_STYLES = `
.g-root { max-width: 1296px; margin: 0 auto; padding: 24px 48px 72px; }
.g-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 10px 24px; }
.g-title-group { display: flex; flex-direction: column; gap: 8px; flex: 1 1 420px; min-width: 0; max-width: 100%; }
.g-title { font-size: clamp(26px, 2.8vw, 38px); font-weight: 500; letter-spacing: -.025em; line-height: 1.05; }
.g-tabs { display: flex; flex-wrap: nowrap; align-items: center; gap: 18px; width: 100%; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; -webkit-overflow-scrolling: touch; border-bottom: 1px solid var(--line); }
.g-tabs::-webkit-scrollbar { display: none; }
.g-tab { position: relative; flex: none; height: 32px; padding: 0 2px; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; background: transparent; font-size: 12.5px; letter-spacing: .01em; font-weight: 500; color: var(--muted); white-space: nowrap; transition: color .18s ease, border-color .18s ease; cursor: pointer; }
.g-tab:hover { color: var(--ink); }
.g-tab[aria-pressed="true"] { color: var(--ink); font-weight: 700; border-bottom-color: var(--accent); }
.g-search { height: 36px; width: min(290px, 100%); padding: 0 14px; border: 1px solid var(--line); border-radius: 999px; background: var(--soft); font-size: 13px; color: var(--ink); outline: none; }
.g-search:focus { border-color: var(--ink); background: var(--paper); }
.g-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 36px 16px; margin: 28px 0 0; padding: 0; list-style: none; }
.g-card { display: flex; flex-direction: column; gap: 4px; }
.g-photo { position: relative; display: block; aspect-ratio: 3 / 4; margin-bottom: 8px; border-radius: 14px; background: var(--soft); overflow: hidden; transition: background .25s; }
.g-card:hover .g-photo { background: var(--chip); }
.g-photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; padding: 7% 9%; transition: transform .35s cubic-bezier(.16, 1, .3, 1); }
.g-gear-photo img { padding: 0; object-fit: cover; }
.g-card:hover .g-photo img { transform: scale(1.03); }
.g-shoe-photo { background: radial-gradient(circle at 50% 45%, rgba(16, 185, 129, 0.1) 0%, rgba(245, 158, 11, 0.06) 40%, var(--soft) 80%); }
.g-shoe-photo img { padding: 14% 8% 18%; }
.g-shoe-ledge {
	position: absolute;
	left: 12%;
	right: 12%;
	bottom: 13%;
	height: 5px;
	border-radius: 999px;
	background: linear-gradient(90deg, rgba(18,18,18,0.06), rgba(18,18,18,0.28), rgba(18,18,18,0.06));
	box-shadow: 0 6px 18px var(--ledge-glow, rgba(16, 185, 129, 0.45));
	pointer-events: none;
}
.g-card.sold .g-photo img { filter: grayscale(1); opacity: .55; }
.g-name { font-size: 15px; font-weight: 500; }
.g-line { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; font-variant-numeric: tabular-nums; }
.g-line span:last-child { color: var(--muted); }
.g-views { font-size: 12px; color: var(--muted); }
.g-card.sold .g-name, .g-card.sold .g-line span:first-child { color: var(--muted); }
.g-note { margin-top: 28px; font-size: 15px; color: var(--body); }
@media (max-width: 1100px) { .g-root { padding-inline: 32px; } .g-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 760px) {
	.g-root { padding: 16px var(--pad) 56px; }
	.g-title { font-size: 28px; }
	.g-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 8px; margin-top: 20px; }
	.g-name { font-size: 14px; }
	.g-line { font-size: 13px; }
}
`;

const CATEGORY_LABEL: Record<string, string> = {
	runner: "Runner",
	court: "Court",
	cleat: "Cleat",
};

export function AllPieces(props: {
	catalog: Catalog;
	initialTab?: string;
	initialQuery?: string;
}) {
	const [catalogTick, setCatalogTick] = useState(0);
	const [searchQuery, setSearchQuery] = useState(props.initialQuery ?? "");
	const [tab, setTab] = useState<string>(props.initialTab ?? "all");
	const [categories, setCategories] = useState<StoreCategory[]>(DEFAULT_CATEGORIES);

	useEffect(() => {
		if (props.initialTab) setTab(props.initialTab);
	}, [props.initialTab]);

	useEffect(() => {
		if (typeof props.initialQuery === "string") setSearchQuery(props.initialQuery);
	}, [props.initialQuery]);

	useEffect(() => {
		const syncExtra = () => setCatalogTick((t) => t + 1);
		const syncCats = () => setCategories(loadStoreCategories());
		syncExtra();
		syncCats();
		window.addEventListener("victory:admin-update", syncExtra);
		window.addEventListener("victory:categories-update", syncCats);
		return () => {
			window.removeEventListener("victory:admin-update", syncExtra);
			window.removeEventListener("victory:categories-update", syncCats);
		};
	}, []);

	const allMap = new Map<string, Catalog["items"][number]>();
	const isClientSynced =
		catalogTick > 0 &&
		(hasFirestoreCatalogLoaded() ||
			readStoredCustomPieces().length > 0 ||
			Object.keys(readPieceOverrides()).length > 0);
	if (isClientSynced) {
		const hiddenSlugs = new Set<string>();
		for (const p of readStoredCustomPieces()) {
			if (p.hidden) hiddenSlugs.add(p.slug);
		}
		for (const [slug, ov] of Object.entries(readPieceOverrides())) {
			if (ov?.hidden) hiddenSlugs.add(slug);
		}
		for (const item of devCatalogItems()) {
			allMap.set(item.slug, item);
		}
		for (const item of props.catalog.items) {
			if (
				!hiddenSlugs.has(item.slug) &&
				!allMap.has(item.slug) &&
				!BASE_PIECES.some((b) => b.slug === item.slug)
			) {
				allMap.set(item.slug, item);
			}
		}
	} else {
		for (const item of props.catalog.items) {
			allMap.set(item.slug, item);
		}
	}
	const allItems = Array.from(allMap.values());
	const pieces = allItems
		.map((item) => ({
			...pieceOf(item),
			photoCount: item.photos.length,
		}))
		.filter((piece) => piece.front);

	const q = searchQuery.trim();

	const tabFilteredPieces = pieces.filter((piece) => {
		const isGear = piece.tag === "gear" || piece.category === "gear";
		const isFootwear = piece.category === "footwear";
		const isRetro =
			!isGear &&
			!isFootwear &&
			(piece.category === "retro" ||
				/70s|80s|90s|00s|y2k|retro|vintage/i.test(`${piece.era ?? ""} ${piece.title}`));
		const isTeamKit =
			piece.category === "team_kits" ||
			/ronaldo|messi|bellingham|saka|portugal|arsenal|real madrid|barcelona|brazil|argentina|fc|united|club|jersey/i.test(
				`${piece.title} ${piece.details ?? ""}`,
			);

		if (tab === "all") {
			return true;
		} else if (tab === "jersey") {
			return (
				piece.category === "jersey" ||
				piece.category === "team_kits" ||
				/jersey/i.test(piece.title)
			);
		} else if (tab === "apparel") {
			return !isGear && !isFootwear;
		} else if (tab === "team_kits") {
			return isTeamKit;
		} else if (tab === "retro") {
			return isRetro;
		} else if (tab === "footwear") {
			return isFootwear;
		} else if (tab === "gear") {
			return isGear;
		}
		return piece.category === tab;
	});

	const filteredPieces = smartFilterAndSort(tabFilteredPieces, q, (piece) => {
		const isGear = piece.tag === "gear" || piece.category === "gear";
		return [
			piece.title,
			piece.size,
			piece.details,
			piece.era,
			piece.category,
			isGear ? "ball football shin guards gear" : "jersey shirt apparel",
		];
	});

	const shownPieces = [
		...filteredPieces.filter((piece) => piece.available),
		...filteredPieces.filter((piece) => !piece.available),
	];

	const shownShoes =
		tab !== "all" && tab !== "footwear"
			? []
			: smartFilterAndSort(listAllShoes(), q, (shoe) => [
					shoe.name,
					shoe.category,
					shoe.code,
					shoe.subtitle,
					"footwear boots cleats trainers sneakers shoes",
				]);

	const nothingFound = shownPieces.length === 0 && shownShoes.length === 0;

	return (
		<>
			<style>{GRID_STYLES}</style>
			<div className="g-root">
				<div className="g-head vs-enter-head">
					<div className="g-title-group">
						<h1 className="g-title">{SHOP.products.title}</h1>
						<div className="g-tabs" role="group" aria-label="Filter products">
							{categories.map((c) => (
								<button
									key={c.id}
									type="button"
									className="g-tab"
									aria-pressed={tab === c.id}
									onClick={() => setTab(c.id)}
								>
									{c.label}
								</button>
							))}
						</div>
					</div>
					<input
						type="search"
						className="g-search"
						placeholder="Search jerseys, shoes, balls, shin guards..."
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						aria-label="Search products"
					/>
				</div>

				{props.catalog.unread && tab !== "footwear" ? (
					<p className="g-note" role="alert">
						The pieces didn't load. Refresh the page to try again.
					</p>
				) : nothingFound ? (
					<p className="g-note">No matching products found.</p>
				) : (
					<ul className="g-grid" key={tab}>
						{shownPieces.map((piece, at) => {
							const isGear = piece.tag === "gear";
							return (
								<li
									key={piece.id}
									className="vs-enter-card"
									style={{ position: "relative", "--enter-i": Math.min(at, 10) } as React.CSSProperties}
								>
									<WishlistButton
										item={{
											id: piece.id,
											slug: piece.slug,
											title: piece.title,
											price: piece.price?.units ?? 0,
											priceFormatted: priceText(piece.price) ?? "",
											size: piece.size ?? "",
											image: piece.front ?? "",
											category: piece.category ?? undefined,
										}}
										style={{ position: "absolute", top: 8, right: 8, zIndex: 5 }}
									/>
									<Link
										className={piece.available ? "g-card" : "g-card sold"}
										to="/piece/$slug"
										params={{ slug: piece.slug }}
									>
										<span className={isGear ? "g-photo g-gear-photo" : "g-photo"}>
											<PhonePhoto src={piece.front ?? ""} loading={at < 4 ? "eager" : "lazy"} />
										</span>
										<span className="g-name">{piece.title}</span>
										<span className="g-line">
											<span>{piece.available ? priceText(piece.price) : "Sold"}</span>
											<span>{piece.size ? (isGear ? piece.size : `Size ${piece.size}`) : ""}</span>
										</span>
										{isGear && piece.photoCount >= 2 ? (
											<span className="g-views">{piece.photoCount} photos · Close-up view</span>
										) : piece.photoCount > 2 ? (
											<span className="g-views">{piece.photoCount} photos</span>
										) : null}
									</Link>
									{piece.available && !isGear && piece.category !== "footwear" && piece.customizable !== false ? (
										<Link
											to="/customize"
											search={{ piece: piece.slug, mode: "team" }}
											style={{
												display: "inline-flex",
												alignItems: "center",
												justifyContent: "center",
												width: "100%",
												minHeight: 34,
												marginTop: 8,
												borderRadius: 999,
												border: "1px solid var(--line, #d4d4d8)",
												background: "var(--paper, #ffffff)",
												color: "var(--ink, #111111)",
												fontSize: 12,
												fontWeight: 700,
												textDecoration: "none",
											}}
										>
											Order for a Team
										</Link>
									) : null}
								</li>
							);
						})}

						{shownShoes.map((shoe, sIdx) => (
							<li
								key={shoe.id}
								className="vs-enter-card"
								style={{
									position: "relative",
									"--enter-i": Math.min(shownPieces.length + sIdx, 12),
								} as React.CSSProperties}
							>
								<WishlistButton
									item={{
										id: shoe.id,
										slug: shoe.id,
										title: shoe.name,
										price: shoe.basePrice,
										priceFormatted: `UGX ${shoe.basePrice.toLocaleString("en-US")}`,
										size: "Adult UK/US",
										image: shoe.image,
										category: "footwear",
									}}
									style={{ position: "absolute", top: 8, right: 8, zIndex: 5 }}
								/>
								<Link
									className="g-card"
									to="/footwear"
									search={{ shoe: shoe.id }}
								>
									<span
										className="g-photo g-shoe-photo"
										style={{ "--ledge-glow": shoe.shelfGlow } as React.CSSProperties}
									>
										<img
											src={shoe.image}
											alt={shoe.name}
											loading="lazy"
											referrerPolicy="no-referrer"
										/>
										<span className="g-shoe-ledge" aria-hidden="true" />
									</span>
									<span className="g-name">{shoe.name}</span>
									<span className="g-line">
										<span>UGX {shoe.basePrice.toLocaleString("en-US")}</span>
										<span>{CATEGORY_LABEL[shoe.category] ?? shoe.category}</span>
									</span>
								</Link>
							</li>
						))}
					</ul>
				)}
			</div>
		</>
	);
}
