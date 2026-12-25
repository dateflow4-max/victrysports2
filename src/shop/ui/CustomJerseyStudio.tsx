import { useNavigate } from "@tanstack/react-router";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useCartStore } from "../../lib/cart";
import { devCatalogItems } from "../dev-catalog";

export type StudioMode = "name-number" | "custom-build" | "team";
type SectionId = "kit" | "colors" | "crest" | "identity" | "fit" | "roster";
type StudioPhase = "choose-type" | "onboarding" | "control-panel";
type JerseyView = "front" | "back";
type PatternKind = "solid" | "center-panel" | "stripes" | "sash" | "hoops";
type CrestKind = "victory" | "portugal" | "crown" | "star" | "custom";
type SleevePatch = "none" | "champion" | "league" | "captain";
type FontStyle = "block" | "heritage" | "modern";
type InlineEditField = "name" | "number" | "sponsor" | "team" | null;

type OnboardingStepDef = {
	id: SectionId;
	shortLabel: string;
	prompt: string;
	defaultView: JerseyView;
};

const ONBOARDING_FLOWS: Record<StudioMode, OnboardingStepDef[]> = {
	"name-number": [
		{ id: "kit", shortLabel: "Kit", prompt: "First, pick your pre-printed kit", defaultView: "front" },
		{ id: "identity", shortLabel: "Name & #", prompt: "Now add your name and squad number", defaultView: "back" },
		{ id: "fit", shortLabel: "Size", prompt: "Finally, choose your match fit size", defaultView: "back" },
	],
	"custom-build": [
		{ id: "kit", shortLabel: "Starter", prompt: "First, pick your starter jersey base", defaultView: "front" },
		{ id: "colors", shortLabel: "Colors", prompt: "Choose your colors and kit pattern", defaultView: "front" },
		{ id: "crest", shortLabel: "Crest", prompt: "Add your club crest and chest sponsor", defaultView: "front" },
		{ id: "identity", shortLabel: "Name & #", prompt: "Add back player name and number", defaultView: "back" },
		{ id: "fit", shortLabel: "Size", prompt: "Pick your size and sleeve cut", defaultView: "front" },
	],
	team: [
		{ id: "kit", shortLabel: "Base", prompt: "First, pick your team starter kit", defaultView: "front" },
		{ id: "colors", shortLabel: "Colors", prompt: "Pick your team colors and pattern", defaultView: "front" },
		{ id: "crest", shortLabel: "Crest", prompt: "Set your club name, crest, and sponsor", defaultView: "front" },
		{ id: "roster", shortLabel: "Roster", prompt: "Add your squad players and numbers", defaultView: "back" },
	],
};

const PANEL_TABS: Record<StudioMode, Array<{ id: SectionId; label: string; view?: JerseyView }>> = {
	"name-number": [
		{ id: "kit", label: "Kit", view: "front" },
		{ id: "identity", label: "Name & #", view: "back" },
		{ id: "fit", label: "Size", view: "back" },
	],
	"custom-build": [
		{ id: "kit", label: "Base", view: "front" },
		{ id: "colors", label: "Colors", view: "front" },
		{ id: "crest", label: "Crest", view: "front" },
		{ id: "identity", label: "Name & #", view: "back" },
		{ id: "fit", label: "Size", view: "front" },
	],
	team: [
		{ id: "kit", label: "Base", view: "front" },
		{ id: "colors", label: "Colors", view: "front" },
		{ id: "crest", label: "Crest", view: "front" },
		{ id: "roster", label: "Roster", view: "back" },
	],
};

type PreprintedPreset = {
	slug: string;
	title: string;
	teamName: string;
	primaryColor: string;
	secondaryColor: string;
	collarColor: string;
	pattern: PatternKind;
	sponsorText: string;
	defaultName: string;
	defaultNumber: string;
	image: string;
	lockFrontPhoto?: boolean;
	price: number;
};

const PREPRINTED_PRESETS: PreprintedPreset[] = [
	{
		slug: "racing-stripe-football-jersey",
		title: "Portugal Ronaldo #7 Polo Jersey",
		teamName: "Portugal Heritage",
		primaryColor: "#F2ECE0",
		secondaryColor: "#145938",
		collarColor: "#8C1D24",
		pattern: "center-panel",
		sponsorText: "PORTUGAL",
		defaultName: "RONALDO",
		defaultNumber: "7",
		image: "/catalog/racing-stripe-football-jersey-front.webp",
		lockFrontPhoto: true,
		price: 145,
	},
	{
		slug: "victory-home-navy",
		title: "Victory Sports Home Match Kit",
		teamName: "Victory FC",
		primaryColor: "#14213D",
		secondaryColor: "#2236FF",
		collarColor: "#FFFFFF",
		pattern: "sash",
		sponsorText: "VICTORY ATHLETICS",
		defaultName: "SILVA",
		defaultNumber: "10",
		image: "/jerseys/blank-front.webp",
		price: 120,
	},
	{
		slug: "crimson-classic-home",
		title: "Crimson Heritage Club Jersey",
		teamName: "Crimson Athletic",
		primaryColor: "#9E1B24",
		secondaryColor: "#F4F1EA",
		collarColor: "#161514",
		pattern: "stripes",
		sponsorText: "MATCHDAY 98",
		defaultName: "SANTOS",
		defaultNumber: "9",
		image: "/jerseys/blank-front.webp",
		price: 125,
	},
];

const CLUB_TEMPLATES = [
	{ id: "blank", label: "Blank Chalk", team: "Victory FC", primary: "#F8F7F4", secondary: "#2236FF", collar: "#161514", pattern: "solid" as PatternKind },
	{ id: "victory", label: "Victory Navy", team: "Victory FC", primary: "#14213D", secondary: "#2236FF", collar: "#FFFFFF", pattern: "sash" as PatternKind },
	{ id: "lisbon", label: "Lisbon Cream", team: "Portugal Heritage", primary: "#F2ECE0", secondary: "#145938", collar: "#8C1D24", pattern: "center-panel" as PatternKind },
	{ id: "milan", label: "Milan Rosso", team: "Milano Club", primary: "#9E1B24", secondary: "#161514", collar: "#FFFFFF", pattern: "stripes" as PatternKind },
	{ id: "emerald", label: "Emerald SC", team: "Emerald SC", primary: "#0F5132", secondary: "#D4AF37", collar: "#F8F7F4", pattern: "hoops" as PatternKind },
	{ id: "sky", label: "Sky United", team: "Sky United", primary: "#6CABDD", secondary: "#1C2C5B", collar: "#FFFFFF", pattern: "solid" as PatternKind },
];

const COLOR_SWATCHES = [
	"#161514",
	"#FFFFFF",
	"#F2ECE0",
	"#2236FF",
	"#14213D",
	"#9E1B24",
	"#145938",
	"#D4AF37",
	"#6CABDD",
	"#EA580C",
];

const PRINT_COLORS = [
	{ label: "Auto Contrast", value: "auto", hex: "#FFFFFF" },
	{ label: "Crisp White", value: "#FFFFFF", hex: "#FFFFFF" },
	{ label: "Obsidian Ink", value: "#161514", hex: "#161514" },
	{ label: "Match Gold", value: "#FACC15", hex: "#FACC15" },
	{ label: "Victory Cobalt", value: "#2236FF", hex: "#2236FF" },
	{ label: "Crimson Red", value: "#DC2626", hex: "#DC2626" },
];

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;

type RosterMember = {
	id: string;
	name: string;
	number: string;
	size: string;
	sleeve: "Short" | "Long";
};

function contrastInk(hex: string): string {
	const clean = hex.replace("#", "");
	if (clean.length !== 6) return "#111111";
	const r = Number.parseInt(clean.slice(0, 2), 16);
	const g = Number.parseInt(clean.slice(2, 4), 16);
	const b = Number.parseInt(clean.slice(4, 6), 16);
	const luma = 0.299 * r + 0.587 * g + 0.114 * b;
	return luma > 155 ? "#161514" : "#FFFFFF";
}

function getNameFontSize(name: string): number {
	const len = name.trim().length;
	if (len <= 6) return 26;
	if (len <= 9) return 23;
	if (len <= 11) return 19.5;
	return 16.5;
}

function getSponsorFontSize(text: string): number {
	const len = text.trim().length;
	if (len <= 7) return 24;
	if (len <= 11) return 19.5;
	if (len <= 15) return 15.5;
	return 13;
}

function JerseyCrestVector(props: { crest: CrestKind; logoDataUrl: string | null; collarColor: string }) {
	const { crest, logoDataUrl, collarColor } = props;
	if (crest === "custom" && logoDataUrl) {
		return (
			<image
				href={logoDataUrl}
				x="-20"
				y="-20"
				width="40"
				height="40"
				preserveAspectRatio="xMidYMid meet"
			/>
		);
	}
	if (crest === "portugal") {
		return (
			<g transform="translate(-17, -19)">
				<path d="M4 3 H30 V19 C30 29 17 36 17 36 C17 36 4 29 4 19 Z" fill="#8C1D24" stroke="#D4AF37" strokeWidth="2.4" />
				<circle cx="17" cy="17" r="7.5" fill="#145938" />
				<rect x="12.5" y="12.5" width="9" height="9" fill="#FFFFFF" rx="1.5" />
			</g>
		);
	}
	if (crest === "crown") {
		return (
			<g transform="translate(-17, -17)">
				<circle cx="17" cy="17" r="15" fill={collarColor} stroke="#D4AF37" strokeWidth="2" />
				<path d="M9 22 L11 11 L17 16 L23 11 L25 22 Z" fill="#D4AF37" />
			</g>
		);
	}
	if (crest === "star") {
		return (
			<g transform="translate(-17, -17)">
				<polygon points="17,2 21,12 32,12 23,19 26,30 17,23 8,30 11,19 2,12 13,12" fill="#D4AF37" stroke="#161514" strokeWidth="1.5" />
			</g>
		);
	}
	return (
		<g transform="translate(-17, -19)">
			<path d="M4 3 H30 V19 C30 29 17 36 17 36 C17 36 4 29 4 19 Z" fill={collarColor} stroke={contrastInk(collarColor) === "#FFFFFF" ? "#D4AF37" : "#161514"} strokeWidth="2.2" />
			<text
				x="17"
				y="22.5"
				textAnchor="middle"
				fontSize="12"
				fontWeight="900"
				fontFamily="'Archivo', sans-serif"
				fill={contrastInk(collarColor)}
			>
				VS
			</text>
		</g>
	);
}

function SvgPatternFill(props: {
	idPrefix: string;
	pattern: PatternKind;
	primaryColor: string;
	secondaryColor: string;
	collarColor: string;
}) {
	const { idPrefix, pattern, primaryColor, secondaryColor, collarColor } = props;
	if (pattern === "stripes") {
		return (
			<pattern id={`${idPrefix}-pat`} width="44" height="500" patternUnits="userSpaceOnUse">
				<rect x="0" y="0" width="22" height="500" fill={primaryColor} />
				<rect x="22" y="0" width="22" height="500" fill={secondaryColor} />
			</pattern>
		);
	}
	if (pattern === "hoops") {
		return (
			<pattern id={`${idPrefix}-pat`} width="420" height="64" patternUnits="userSpaceOnUse">
				<rect x="0" y="0" width="420" height="32" fill={primaryColor} />
				<rect x="0" y="32" width="420" height="32" fill={secondaryColor} />
			</pattern>
		);
	}
	if (pattern === "sash") {
		return (
			<linearGradient id={`${idPrefix}-pat`} x1="0%" y1="0%" x2="100%" y2="100%">
				<stop offset="0%" stopColor={primaryColor} />
				<stop offset="40%" stopColor={primaryColor} />
				<stop offset="40.5%" stopColor={collarColor} />
				<stop offset="42.5%" stopColor={collarColor} />
				<stop offset="43%" stopColor={secondaryColor} />
				<stop offset="56%" stopColor={secondaryColor} />
				<stop offset="56.5%" stopColor={collarColor} />
				<stop offset="58.5%" stopColor={collarColor} />
				<stop offset="59%" stopColor={primaryColor} />
				<stop offset="100%" stopColor={primaryColor} />
			</linearGradient>
		);
	}
	if (pattern === "center-panel") {
		return (
			<linearGradient id={`${idPrefix}-pat`} x1="0%" y1="0%" x2="100%" y2="0%">
				<stop offset="0%" stopColor={secondaryColor} />
				<stop offset="32%" stopColor={secondaryColor} />
				<stop offset="32.4%" stopColor={collarColor} />
				<stop offset="34.2%" stopColor={collarColor} />
				<stop offset="34.6%" stopColor={primaryColor} />
				<stop offset="65.4%" stopColor={primaryColor} />
				<stop offset="65.8%" stopColor={collarColor} />
				<stop offset="67.6%" stopColor={collarColor} />
				<stop offset="68%" stopColor={secondaryColor} />
				<stop offset="100%" stopColor={secondaryColor} />
			</linearGradient>
		);
	}
	return (
		<linearGradient id={`${idPrefix}-pat`} x1="0%" y1="0%" x2="0%" y2="100%">
			<stop offset="0%" stopColor={primaryColor} />
			<stop offset="100%" stopColor={primaryColor} />
		</linearGradient>
	);
}

function RealPhotoJerseyStage(props: {
	view: JerseyView;
	usePreprintedFrontPhoto: boolean;
	preprintedFrontImage: string;
	primaryColor: string;
	secondaryColor: string;
	collarColor: string;
	printColor: string;
	fontStyle: FontStyle;
	sleevePatch: SleevePatch;
	pattern: PatternKind;
	teamName: string;
	playerName: string;
	playerNumber: string;
	sponsorText: string;
	crest: CrestKind;
	logoDataUrl: string | null;
	frontMiniNumber: boolean;
	sleeveStyle: "Short" | "Long";
	readOnlyFront: boolean;
	interactive?: boolean;
	editingField: InlineEditField;
	onStartInlineEdit: (field: InlineEditField) => void;
	onTeamChange: (val: string) => void;
	onSponsorChange: (val: string) => void;
	onPlayerNameChange: (val: string) => void;
	onPlayerNumberChange: (val: string) => void;
	onSelectSection: (section: SectionId) => void;
}) {
	const isLockedPhotoFront = props.view === "front" && props.usePreprintedFrontPhoto;
	const interactive = props.interactive !== false;
	const autoInk = contrastInk(props.primaryColor);
	const resolvedPrintInk = props.printColor === "auto" ? autoInk : props.printColor;
	const strokeInk = resolvedPrintInk === "#161514" ? "#FFFFFF" : "#111111";
	const needsOutline =
		props.pattern === "stripes" ||
		props.pattern === "hoops" ||
		props.pattern === "sash" ||
		props.printColor !== "auto";

	const numFontFamily =
		props.fontStyle === "heritage"
			? "Georgia, 'Times New Roman', serif"
			: props.fontStyle === "modern"
				? "'Archivo', system-ui, sans-serif"
				: "'Archivo', 'Arial Black', sans-serif";

	const nameFontFamily =
		props.fontStyle === "heritage"
			? "Georgia, 'Times New Roman', serif"
			: "'Archivo', 'Helvetica Neue', sans-serif";

	const reactId = useId().replace(/:/g, "");
	const isLongSleeve = props.sleeveStyle === "Long";
	const idPrefix = `cj-${reactId}`;

	const torsoPath =
		"M 162,46 Q 210,60 258,46 L 314,68 L 312,172 Q 306,286 314,436 Q 210,454 106,436 Q 114,286 108,172 L 106,68 Z";

	const leftSleevePath = isLongSleeve
		? "M 108,68 L 28,266 L 62,282 L 114,174 Z"
		: "M 108,68 L 42,168 L 86,192 L 112,166 Z";

	const rightSleevePath = isLongSleeve
		? "M 312,68 L 392,266 L 358,282 L 306,174 Z"
		: "M 312,68 L 378,168 L 334,192 L 308,166 Z";

	const leftCuffPath = isLongSleeve
		? "M 28,266 L 62,282 L 66,272 L 32,256 Z"
		: "M 42,168 L 86,192 L 90,183 L 47,160 Z";

	const rightCuffPath = isLongSleeve
		? "M 392,266 L 358,282 L 354,272 L 388,256 Z"
		: "M 378,168 L 334,192 L 330,183 L 373,160 Z";

	const combinedClipPath = isLongSleeve
		? "M 162,46 Q 210,60 258,46 L 314,68 L 392,266 L 358,282 L 310,174 Q 306,286 314,436 Q 210,454 106,436 Q 114,286 110,174 L 62,282 L 28,266 L 106,68 Z"
		: "M 162,46 Q 210,60 258,46 L 314,68 L 378,168 L 334,192 L 310,172 Q 306,286 314,436 Q 210,454 106,436 Q 114,286 110,172 L 86,192 L 42,168 L 106,68 Z";

	const cleanName = props.playerName.trim() ? props.playerName.toUpperCase() : "PLAYER";
	const cleanNum = props.playerNumber.trim() || "0";
	const cleanSponsor = (props.sponsorText || "SPONSOR").toUpperCase();
	const cleanTeam = (props.teamName || "VICTORY FC").toUpperCase();

	if (isLockedPhotoFront) {
		return (
			<div className="cj-garment-box">
				<img
					src={props.preprintedFrontImage}
					alt="Pre-printed jersey front"
					className="cj-photo-img cj-photo-shadow"
					draggable={false}
					referrerPolicy="no-referrer"
				/>
			</div>
		);
	}

	return (
		<div className="cj-garment-box">
			<svg
				viewBox="0 0 420 480"
				className="cj-kit-svg"
				role="img"
				aria-label={`Custom jersey ${props.view} preview`}
			>
				<defs>
					<SvgPatternFill
						idPrefix={idPrefix}
						pattern={props.pattern}
						primaryColor={props.primaryColor}
						secondaryColor={props.secondaryColor}
						collarColor={props.collarColor}
					/>
					<clipPath id={`${idPrefix}-clip`}>
						<path d={combinedClipPath} />
					</clipPath>
					<pattern id={`${idPrefix}-mesh`} width="6" height="6" patternUnits="userSpaceOnUse">
						<circle cx="1.5" cy="1.5" r="0.65" fill="#000000" fillOpacity="0.06" />
						<circle cx="4.5" cy="4.5" r="0.65" fill="#ffffff" fillOpacity="0.08" />
					</pattern>
					<linearGradient id={`${idPrefix}-shade-x`} x1="0%" y1="0%" x2="100%" y2="0%">
						<stop offset="0%" stopColor="#000000" stopOpacity="0.22" />
						<stop offset="16%" stopColor="#000000" stopOpacity="0.06" />
						<stop offset="46%" stopColor="#ffffff" stopOpacity="0.12" />
						<stop offset="76%" stopColor="#000000" stopOpacity="0.03" />
						<stop offset="100%" stopColor="#000000" stopOpacity="0.24" />
					</linearGradient>
					<linearGradient id={`${idPrefix}-shade-y`} x1="0%" y1="0%" x2="0%" y2="100%">
						<stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
						<stop offset="32%" stopColor="#ffffff" stopOpacity="0.04" />
						<stop offset="78%" stopColor="#000000" stopOpacity="0.08" />
						<stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
					</linearGradient>
					<radialGradient id={`${idPrefix}-chest-glow`} cx="45%" cy="34%" r="48%">
						<stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
						<stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
					</radialGradient>
					<filter id={`${idPrefix}-shadow`} x="-10%" y="-8%" width="120%" height="120%">
						<feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#000000" floodOpacity="0.18" />
					</filter>
					<path id={`${idPrefix}-name-arc`} d="M 118,128 Q 210,104 302,128" />
				</defs>

				<g filter={`url(#${idPrefix}-shadow)`}>
					{props.view === "front" ? (
						<path d="M 162,46 Q 210,36 258,46 L 250,92 Q 210,112 170,92 Z" fill="#18181B" opacity="0.88" />
					) : null}

					<g clipPath={`url(#${idPrefix}-clip)`}>
						<path d={leftSleevePath} fill={`url(#${idPrefix}-pat)`} />
						<path d={rightSleevePath} fill={`url(#${idPrefix}-pat)`} />
						<path d={torsoPath} fill={`url(#${idPrefix}-pat)`} />

						<path d={leftCuffPath} fill={props.collarColor} />
						<path d={rightCuffPath} fill={props.collarColor} />

						{props.view === "front" ? (
							<path
								d="M 158,42 Q 210,94 262,42 L 253,54 Q 210,104 167,54 Z"
								fill={props.collarColor}
							/>
						) : (
							<path
								d="M 160,44 Q 210,60 260,44 L 256,56 Q 210,72 164,56 Z"
								fill={props.collarColor}
							/>
						)}

						<path d="M 108,68 Q 116,120 112,172" fill="none" stroke="#000000" strokeOpacity="0.16" strokeWidth="1.8" />
						<path d="M 312,68 Q 304,120 308,172" fill="none" stroke="#000000" strokeOpacity="0.16" strokeWidth="1.8" />
						<path d="M 110,172 Q 134,196 126,246" fill="none" stroke="#000000" strokeOpacity="0.12" strokeWidth="4" strokeLinecap="round" />
						<path d="M 310,172 Q 286,196 294,246" fill="none" stroke="#000000" strokeOpacity="0.12" strokeWidth="4" strokeLinecap="round" />
						<path d="M 140,360 Q 178,382 192,425" fill="none" stroke="#000000" strokeOpacity="0.06" strokeWidth="6" strokeLinecap="round" />
						<path d="M 285,350 Q 252,374 236,422" fill="none" stroke="#000000" strokeOpacity="0.06" strokeWidth="6" strokeLinecap="round" />
						{props.view === "back" ? (
							<path d="M 122,90 Q 210,104 298,90" fill="none" stroke="#000000" strokeOpacity="0.12" strokeWidth="1.5" />
						) : null}
						<path d="M 108,424 Q 210,442 312,424" fill="none" stroke="#000000" strokeOpacity="0.14" strokeWidth="1.2" />

						<rect x="0" y="0" width="420" height="480" fill={`url(#${idPrefix}-mesh)`} />
						<rect x="0" y="0" width="420" height="480" fill={`url(#${idPrefix}-shade-x)`} />
						<rect x="0" y="0" width="420" height="480" fill={`url(#${idPrefix}-shade-y)`} />
						<rect x="0" y="0" width="420" height="480" fill={`url(#${idPrefix}-chest-glow)`} />

						{props.view === "front" ? (
							<g>
								<g transform="translate(262, 146)">
									<JerseyCrestVector crest={props.crest} logoDataUrl={props.logoDataUrl} collarColor={props.collarColor} />
								</g>

								{props.frontMiniNumber && cleanNum ? (
									<text
										x="154"
										y="154"
										textAnchor="middle"
										fontSize="22"
										fontWeight="900"
										fontFamily={numFontFamily}
										fill={resolvedPrintInk}
										stroke={needsOutline ? strokeInk : "none"}
										strokeWidth={needsOutline ? "3.2" : "0"}
										strokeLinejoin="round"
										paintOrder="stroke fill"
									>
										{cleanNum}
									</text>
								) : null}

								<text
									x="210"
									y="178"
									textAnchor="middle"
									fontSize={cleanTeam.length > 14 ? "8.5" : "10"}
									fontWeight="800"
									letterSpacing="2.4"
									fontFamily="'Archivo', sans-serif"
									fill={resolvedPrintInk}
									stroke={needsOutline ? strokeInk : "none"}
									strokeWidth={needsOutline ? "2.4" : "0"}
									strokeLinejoin="round"
									paintOrder="stroke fill"
									opacity="0.92"
								>
									{cleanTeam}
								</text>

								<text
									x="210"
									y="224"
									textAnchor="middle"
									fontSize={getSponsorFontSize(cleanSponsor)}
									fontWeight="900"
									letterSpacing="1.4"
									fontFamily="'Archivo', 'Arial Black', sans-serif"
									fill={resolvedPrintInk}
									stroke={needsOutline ? strokeInk : "none"}
									strokeWidth={needsOutline ? "4" : "0"}
									strokeLinejoin="round"
									paintOrder="stroke fill"
								>
									{cleanSponsor}
								</text>

								{props.sleevePatch !== "none" ? (
									<g transform="translate(342, 134) rotate(22)">
										<rect x="-20" y="-10" width="40" height="18" rx="4" fill="#D4AF37" stroke="#161514" strokeWidth="1" />
										<text x="0" y="3" textAnchor="middle" fontSize="8" fontWeight="900" fontFamily="'Archivo', sans-serif" fill="#161514">
											{props.sleevePatch === "captain" ? "CAPT C" : props.sleevePatch === "champion" ? "GOLD 26" : "PRO CUP"}
										</text>
									</g>
								) : null}
							</g>
						) : (
							<g>
								<text
									fontSize={getNameFontSize(cleanName)}
									fontWeight="900"
									letterSpacing={cleanName.length > 10 ? "1.6" : "3.2"}
									fontFamily={nameFontFamily}
									fill={resolvedPrintInk}
									stroke={needsOutline ? strokeInk : "none"}
									strokeWidth={needsOutline ? "4" : "0"}
									strokeLinejoin="round"
									paintOrder="stroke fill"
								>
									<textPath href={`#${idPrefix}-name-arc`} startOffset="50%" textAnchor="middle">
										{cleanName}
									</textPath>
								</text>

								<text
									x="210"
									y="314"
									textAnchor="middle"
									fontSize={cleanNum.length >= 3 ? "118" : "152"}
									fontWeight="900"
									letterSpacing="-4"
									fontFamily={numFontFamily}
									fill={resolvedPrintInk}
									stroke={needsOutline ? strokeInk : "none"}
									strokeWidth={needsOutline ? "7" : "0"}
									strokeLinejoin="round"
									paintOrder="stroke fill"
								>
									{cleanNum}
								</text>
							</g>
						)}
					</g>
				</g>
			</svg>

			{interactive && props.view === "front" && !props.readOnlyFront ? (
				<div className="cj-overlay-layer">
					<button
						type="button"
						className="cj-hotspot cj-spot-crest"
						onClick={(e) => {
							e.stopPropagation();
							props.onSelectSection("crest");
						}}
						title="Click to edit crest"
					/>

					{props.frontMiniNumber && props.playerNumber ? (
						<button
							type="button"
							className="cj-hotspot cj-spot-mini-num"
							onClick={() => props.onStartInlineEdit("number")}
							title="Click to edit number"
						/>
					) : null}

					{props.editingField === "team" ? (
						<input
							autoFocus
							maxLength={20}
							className="cj-inline-input cj-spot-team-in"
							value={props.teamName}
							onChange={(e) => props.onTeamChange(e.target.value)}
							onBlur={() => props.onStartInlineEdit(null)}
							onKeyDown={(e) => {
								if (e.key === "Enter" || e.key === "Escape") props.onStartInlineEdit(null);
							}}
							aria-label="Edit team name on jersey"
						/>
					) : (
						<button
							type="button"
							className="cj-hotspot cj-spot-team"
							onClick={() => props.onStartInlineEdit("team")}
							title="Click to edit club text"
						/>
					)}

					{props.editingField === "sponsor" ? (
						<input
							autoFocus
							maxLength={18}
							className="cj-inline-input cj-spot-sponsor-in"
							value={props.sponsorText}
							onChange={(e) => props.onSponsorChange(e.target.value)}
							onBlur={() => props.onStartInlineEdit(null)}
							onKeyDown={(e) => {
								if (e.key === "Enter" || e.key === "Escape") props.onStartInlineEdit(null);
							}}
							aria-label="Edit sponsor text on jersey"
						/>
					) : (
						<button
							type="button"
							className="cj-hotspot cj-spot-sponsor"
							onClick={() => props.onStartInlineEdit("sponsor")}
							title="Click directly to edit sponsor"
						/>
					)}
				</div>
			) : null}

			{interactive && props.view === "back" ? (
				<div className="cj-overlay-layer">
					{props.editingField === "name" ? (
						<input
							autoFocus
							maxLength={14}
							className="cj-inline-input cj-spot-name-in"
							value={props.playerName}
							onChange={(e) => props.onPlayerNameChange(e.target.value.toUpperCase())}
							onBlur={() => props.onStartInlineEdit(null)}
							onKeyDown={(e) => {
								if (e.key === "Enter" || e.key === "Escape") props.onStartInlineEdit(null);
							}}
							placeholder="NAME"
							aria-label="Edit player name on back"
						/>
					) : (
						<button
							type="button"
							className="cj-hotspot cj-spot-name"
							onClick={() => props.onStartInlineEdit("name")}
							title="Click directly on name to edit"
						/>
					)}

					{props.editingField === "number" ? (
						<input
							autoFocus
							maxLength={3}
							inputMode="numeric"
							className="cj-inline-input cj-spot-num-in"
							value={props.playerNumber}
							onChange={(e) => props.onPlayerNumberChange(e.target.value.replace(/[^0-9]/g, ""))}
							onBlur={() => props.onStartInlineEdit(null)}
							onKeyDown={(e) => {
								if (e.key === "Enter" || e.key === "Escape") props.onStartInlineEdit(null);
							}}
							placeholder="7"
							aria-label="Edit player number on back"
						/>
					) : (
						<button
							type="button"
							className="cj-hotspot cj-spot-num"
							onClick={() => props.onStartInlineEdit("number")}
							title="Click directly on number to edit"
						/>
					)}
				</div>
			) : null}
		</div>
	);
}

const STUDIO_STYLES = `
/* Strictly Zero-Scroll Locked Viewport Studio */
.dc:has(.cj-viewport) {
	height: 100svh;
	min-height: 0 !important;
	overflow: hidden;
}
.dc:has(.cj-viewport) > main {
	flex: 1;
	min-height: 0;
	display: flex;
	flex-direction: column;
}
.dc:has(.cj-viewport) .m-bar,
.dc:has(.cj-viewport) .m-foot {
	display: none;
}
.dc .cj-viewport {
	position: relative;
	width: 100%;
	flex: 1;
	height: 100%;
	min-height: 0;
	overflow: hidden;
	display: flex;
	flex-direction: column;
	background: var(--paper);
}

/* Entry Category Picker */
.cj-type-gate { flex: 1; min-height: 0; width: 100%; max-width: 1120px; margin: 0 auto; padding: 20px var(--pad); display: flex; flex-direction: column; justify-content: center; gap: 18px; overflow-y: auto; }
.cj-type-head h1 { font-size: clamp(24px, 3vw, 38px); font-weight: 800; text-transform: uppercase; letter-spacing: -.025em; line-height: 1.02; }
.cj-type-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.cj-type-card {
	display: flex; flex-direction: column; justify-content: space-between; gap: 14px; padding: 20px;
	border: 1px solid var(--line); border-radius: 14px; background: var(--soft); text-align: left;
	transition: transform .22s ease, border-color .22s ease, box-shadow .22s ease;
}
.cj-type-card:hover { transform: translateY(-4px); border-color: var(--ink); background: var(--paper); box-shadow: 0 12px 28px rgba(0,0,0,0.08); }
.cj-type-preview { height: 150px; display: grid; place-items: center; }
.cj-type-preview img { max-height: 140px; max-width: 100%; object-fit: contain; filter: drop-shadow(0 8px 16px rgba(0,0,0,0.12)); }
.cj-type-preview .cj-garment-box { width: 122px; height: 138px; pointer-events: none; }
.cj-type-copy { display: flex; flex-direction: column; gap: 4px; }
.cj-type-title { font-size: 18px; font-weight: 800; color: var(--ink); line-height: 1.15; }
.cj-type-cta { font-size: 13px; font-weight: 700; color: var(--accent); }

/* Phase 2: Dedicated Guided Onboarding Modal (Before Showing Control Panel) */
.cj-onboard-backdrop {
	flex: 1;
	min-height: 0;
	display: grid;
	place-items: center;
	padding: 20px var(--pad);
	background: radial-gradient(circle at 50% 40%, rgba(16, 185, 129, 0.08) 0%, rgba(34, 54, 255, 0.04) 48%, var(--soft) 100%);
	overflow: hidden;
}
.cj-onboard-modal {
	width: min(980px, 100%);
	height: min(640px, 100%);
	max-height: 100%;
	background: var(--paper);
	border: 1px solid var(--ink);
	border-radius: 16px;
	box-shadow: 0 24px 64px rgba(0,0,0,0.16);
	display: grid;
	grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
	overflow: hidden;
	animation: cj-modal-in .22s cubic-bezier(.16, 1, .3, 1) both;
}
@keyframes cj-modal-in {
	from { opacity: 0; transform: translateY(10px) scale(0.985); }
	to { opacity: 1; transform: translateY(0) scale(1); }
}
.cj-onboard-stage {
	container-type: size;
	position: relative;
	display: grid;
	place-items: center;
	padding: 20px;
	background: radial-gradient(circle at 50% 45%, rgba(16, 185, 129, 0.09) 0%, rgba(245, 158, 11, 0.05) 38%, var(--soft) 80%);
	border-right: 1px solid var(--line);
	min-height: 0;
}
.cj-onboard-stage .cj-garment-box {
	height: min(92cqh, calc(92cqw * 1.14));
	width: min(92cqw, calc(92cqh / 1.14));
}
.cj-onboard-flip {
	position: absolute;
	bottom: 12px;
	left: 50%;
	transform: translateX(-50%);
	z-index: 6;
	background: var(--paper);
	border: 1px solid var(--line);
	border-radius: 999px;
	padding: 3px;
	display: inline-flex;
	gap: 2px;
	box-shadow: 0 4px 12px rgba(0,0,0,0.08);
}
.cj-onboard-side {
	display: flex;
	flex-direction: column;
	min-height: 0;
	min-width: 0;
	background: var(--paper);
}
.cj-onboard-top {
	padding: 16px 22px 14px;
	border-bottom: 1px solid var(--line);
	display: flex;
	flex-direction: column;
	gap: 10px;
	flex: none;
}
.cj-onboard-bar {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 10px;
}
.cj-onboard-step-num {
	font-size: 12px;
	font-weight: 700;
	color: var(--accent);
	font-variant-numeric: tabular-nums;
}
.cj-onboard-skip {
	border: 0;
	background: none;
	padding: 4px 6px;
	font-size: 12px;
	font-weight: 600;
	color: var(--muted);
	cursor: pointer;
}
.cj-onboard-skip:hover { color: var(--ink); text-decoration: underline; }
.cj-progress-track {
	display: grid;
	grid-template-columns: repeat(var(--steps, 4), minmax(0, 1fr));
	gap: 5px;
}
.cj-progress-seg {
	height: 4px;
	border-radius: 999px;
	background: var(--line);
	transition: background .2s;
}
.cj-progress-seg.active { background: var(--accent); }
.cj-progress-seg.done { background: var(--ink); }
.cj-onboard-prompt {
	font-size: clamp(18px, 2vw, 22px);
	font-weight: 800;
	letter-spacing: -.015em;
	line-height: 1.18;
	color: var(--ink);
}
.cj-onboard-body {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	scrollbar-width: thin;
	padding: 18px 22px;
	display: flex;
	flex-direction: column;
	gap: 14px;
}
.cj-onboard-foot {
	padding: 12px 22px 16px;
	border-top: 1px solid var(--line);
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	flex: none;
}

/* Phase 3: Full Studio Control Panel (Shown After Onboarding) */
.cj-topbar {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 10px;
	padding: 10px var(--pad);
	border-bottom: 1px solid var(--line);
	background: var(--paper);
	z-index: 12;
	flex: none;
}
.cj-top-left, .cj-top-right { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
.cj-type-back { height: 34px; padding: 0 12px; border: 1px solid var(--line); border-radius: 999px; background: var(--paper); font-size: 12px; font-weight: 600; white-space: nowrap; }
.cj-type-back:hover { background: var(--ink); color: var(--paper); border-color: var(--ink); }
.cj-mode-pills { display: inline-flex; gap: 3px; padding: 3px; background: var(--soft); border-radius: 8px; border: 1px solid var(--line); }
.cj-mode-pill { height: 32px; padding: 0 12px; border: 0; border-radius: 6px; background: transparent; font-size: 12px; font-weight: 600; color: var(--muted); white-space: nowrap; }
.cj-mode-pill[aria-pressed="true"] { background: var(--ink); color: var(--paper); }

.cj-view-toggle { display: inline-flex; gap: 3px; padding: 3px; background: var(--soft); border-radius: 8px; border: 1px solid var(--line); }
.cj-view-btn { height: 30px; padding: 0 12px; border: 0; border-radius: 6px; background: transparent; font-size: 12px; font-weight: 700; color: var(--muted); white-space: nowrap; }
.cj-view-btn[aria-pressed="true"] { background: var(--paper); color: var(--ink); box-shadow: 0 1px 3px rgba(0,0,0,0.1); }

.cj-buy-pill {
	display: inline-flex; align-items: center; gap: 6px; height: 38px; padding: 0 16px;
	border-radius: 999px; border: 0; background: var(--accent); color: var(--accent-ink) !important;
	font-size: 13px; font-weight: 700; white-space: nowrap;
}
.cj-buy-pill:hover { background: var(--ink); }
.cj-buy-pill:disabled { opacity: .45; cursor: not-allowed; }
.cj-bag-pill {
	height: 38px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--line);
	background: var(--paper); font-size: 13px; font-weight: 600; white-space: nowrap;
}
.cj-bag-pill:hover { border-color: var(--ink); background: var(--ink); color: var(--paper); }

.cj-workspace {
	position: relative;
	flex: 1;
	min-height: 0;
	min-width: 0;
	width: 100%;
	display: grid;
	grid-template-columns: minmax(0, 1fr) 410px;
	overflow: hidden;
}
.cj-stage-center {
	container-type: size;
	position: relative;
	width: 100%;
	height: 100%;
	min-width: 0;
	min-height: 0;
	display: grid;
	place-items: center;
	padding: 16px 24px;
	overflow: hidden;
	background: radial-gradient(circle at 50% 45%, rgba(16, 185, 129, 0.08) 0%, rgba(245, 158, 11, 0.05) 35%, transparent 72%);
}
.cj-garment-box {
	position: relative;
	width: 100%;
	height: 100%;
	display: grid;
	place-items: center;
	user-select: none;
}
.cj-stage-center .cj-garment-box {
	height: min(92cqh, calc(92cqw * 1.14));
	width: min(92cqw, calc(92cqh / 1.14));
}
.cj-kit-svg { width: 100%; height: 100%; display: block; overflow: visible; }
.cj-photo-img { position: relative; z-index: 2; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
.cj-photo-shadow { filter: drop-shadow(0 16px 24px rgba(0,0,0,0.14)); }

.cj-overlay-layer { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
.cj-hotspot {
	position: absolute; pointer-events: auto; border: 1.5px dashed transparent; border-radius: 8px; background: transparent;
	padding: 0; transform: translate(-50%, -50%); transition: border-color .15s, background .15s;
}
.cj-hotspot:hover { border-color: var(--accent); background: rgba(34, 54, 255, 0.08); cursor: pointer; }
.cj-spot-crest { left: 62.4%; top: 30.5%; width: 13%; height: 11%; }
.cj-spot-mini-num { left: 36.6%; top: 30.5%; width: 11%; height: 8%; }
.cj-spot-team { left: 50%; top: 36.5%; width: 42%; height: 5.5%; }
.cj-spot-sponsor { left: 50%; top: 45%; width: 46%; height: 10%; }
.cj-spot-name { left: 50%; top: 24%; width: 46%; height: 10%; }
.cj-spot-num { left: 50%; top: 53%; width: 38%; height: 32%; }

.cj-inline-input {
	position: absolute; pointer-events: auto; transform: translate(-50%, -50%); z-index: 8;
	border: 2px solid var(--accent); border-radius: 8px; background: rgba(255,255,255,0.98); color: #161514;
	text-align: center; font-weight: 800; box-shadow: 0 10px 26px rgba(0,0,0,0.22); outline: none;
}
.cj-spot-team-in { left: 50%; top: 36.5%; width: 170px; height: 34px; font-size: 13px; }
.cj-spot-sponsor-in { left: 50%; top: 45%; width: 196px; height: 38px; font-size: 15px; }
.cj-spot-name-in { left: 50%; top: 24%; width: 196px; height: 40px; font-size: 16px; text-transform: uppercase; }
.cj-spot-num-in { left: 50%; top: 53%; width: 120px; height: 84px; font-size: 48px; }

/* Docked Control Panel */
.cj-control-panel {
	display: flex;
	flex-direction: column;
	min-height: 0;
	border-left: 1px solid var(--line);
	background: var(--paper);
	z-index: 10;
}
.cj-panel-head {
	padding: 12px 18px;
	border-bottom: 1px solid var(--line);
	display: flex;
	flex-direction: column;
	gap: 8px;
	flex: none;
}
.cj-panel-top {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 10px;
}
.cj-panel-top strong {
	font-size: 14px;
	font-weight: 800;
	letter-spacing: -.01em;
}
.cj-panel-tabs {
	display: flex;
	gap: 4px;
	overflow-x: auto;
	scrollbar-width: none;
}
.cj-panel-tabs::-webkit-scrollbar { display: none; }
.cj-panel-tab {
	flex: 1 0 auto;
	height: 32px;
	padding: 0 11px;
	border-radius: 7px;
	border: 1px solid var(--line);
	background: var(--soft);
	font-size: 12px;
	font-weight: 600;
	color: var(--muted);
	white-space: nowrap;
}
.cj-panel-tab[aria-selected="true"] {
	background: var(--ink);
	border-color: var(--ink);
	color: var(--paper);
}
.cj-panel-body {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	scrollbar-width: thin;
	padding: 16px 18px;
	display: flex;
	flex-direction: column;
	gap: 14px;
}
.cj-panel-foot {
	padding: 12px 18px 14px;
	border-top: 1px solid var(--line);
	background: var(--paper);
	display: grid;
	grid-template-columns: auto minmax(0, 1fr);
	gap: 8px;
	flex: none;
}

/* Shared Form & Selector Controls */
.cj-field-label {
	display: block;
	font-size: 12px;
	font-weight: 600;
	color: var(--muted);
	margin-bottom: 6px;
}
.cj-btn-back {
	height: 44px;
	padding: 0 18px;
	border-radius: 999px;
	border: 1px solid var(--line);
	background: var(--paper);
	font-size: 14px;
	font-weight: 600;
	color: var(--ink);
	white-space: nowrap;
}
.cj-btn-back:hover { border-color: var(--ink); background: var(--soft); }
.cj-btn-next {
	flex: 1;
	height: 44px;
	padding: 0 20px;
	border-radius: 999px;
	border: 0;
	background: var(--accent);
	color: var(--accent-ink);
	font-size: 14px;
	font-weight: 700;
	white-space: nowrap;
}
.cj-btn-next:hover { background: var(--ink); }

.cj-swatches { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
.cj-swatch { width: 28px; height: 28px; padding: 0; border-radius: 50%; border: 1px solid rgba(0,0,0,0.24); flex: none; }
.cj-swatch[aria-pressed="true"] { outline: 2px solid var(--accent); outline-offset: 2px; }
.cj-color-native { width: 32px; height: 28px; padding: 0; border: 1px solid var(--line); border-radius: 6px; background: none; cursor: pointer; }
.cj-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.cj-chip-btn { height: 38px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); font-size: 13px; font-weight: 600; white-space: nowrap; }
.cj-chip-btn[aria-pressed="true"] { background: var(--ink); border-color: var(--ink); color: var(--paper); }

.cj-input, .cj-select { width: 100%; height: 42px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); color: var(--ink); font-size: 14px; }
.cj-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.cj-sizes { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
.cj-size-btn { height: 42px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); font-size: 13px; font-weight: 700; }
.cj-size-btn[aria-pressed="true"] { background: var(--ink); border-color: var(--ink); color: var(--paper); }
.cj-mini-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.cj-mini-card { display: flex; flex-direction: column; gap: 4px; padding: 8px; border: 1px solid var(--line); border-radius: 10px; background: var(--paper); text-align: left; font-size: 12px; min-width: 0; overflow: hidden; }
.cj-mini-thumb { width: 76px; height: 84px; margin: 0 auto; pointer-events: none; overflow: hidden; display: grid; place-items: center; flex: none; }
.cj-mini-thumb .cj-garment-box { width: 72px; height: 82px; }
.cj-mini-card strong { font-size: 12px; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cj-mini-card[aria-pressed="true"] { border-color: var(--accent); box-shadow: 0 0 0 1.5px var(--accent); background: var(--soft); }
.cj-roster-row { display: grid; grid-template-columns: 1.3fr 56px 64px auto; gap: 6px; align-items: center; }

@media (max-width: 960px) {
	.cj-workspace { grid-template-columns: minmax(0, 1fr) 350px; }
}

@media (max-width: 860px) {
	.dc .cj-viewport { height: 100%; min-height: 0; }
	.cj-type-gate { padding: 14px var(--pad) 20px; gap: 12px; justify-content: flex-start; }
	.cj-type-grid { grid-template-columns: 1fr; gap: 10px; flex: none; }
	.cj-type-card { flex-direction: row; align-items: center; justify-content: flex-start; padding: 12px 14px; gap: 14px; }
	.cj-type-preview { height: 68px; width: 68px; flex: none; }
	.cj-type-preview img { max-height: 64px; }
	.cj-type-preview .cj-garment-box { width: 58px; height: 66px; }
	.cj-type-copy { flex: 1; min-width: 0; }
	.cj-type-title { font-size: 15px; }

	.cj-onboard-backdrop { padding: 8px; }
	.cj-onboard-modal {
		height: 100%;
		border-radius: 14px;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: minmax(160px, 34svh) minmax(0, 1fr);
	}
	.cj-onboard-stage {
		border-right: 0;
		border-bottom: 1px solid var(--line);
		padding: 8px 12px 34px;
	}
	.cj-onboard-flip { bottom: 6px; }
	.cj-onboard-top { padding: 10px 14px; gap: 7px; }
	.cj-onboard-prompt { font-size: 17px; }
	.cj-onboard-body { padding: 12px 14px; gap: 12px; }
	.cj-onboard-foot { padding: 10px 14px 12px; }

	.cj-topbar { padding: 8px 12px; gap: 6px; }
	.cj-mode-pills { display: none; }
	.cj-view-btn { padding: 0 10px; font-size: 11px; height: 28px; }
	.cj-bag-pill { display: none; }
	.cj-top-right .cj-buy-pill { display: none; }
	.cj-workspace {
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: minmax(180px, 40svh) minmax(0, 1fr);
	}
	.cj-stage-center { padding: 8px 10px; }
	.cj-control-panel {
		border-left: 0;
		border-top: 1px solid var(--line);
	}
	.cj-panel-head { padding: 10px 14px; }
	.cj-panel-body { padding: 12px 14px; gap: 12px; }
	.cj-panel-foot { padding: 10px 14px 12px; grid-template-columns: 1fr 1.4fr; }
	.cj-sizes { grid-template-columns: repeat(3, 1fr); }
	.cj-input, .cj-select { font-size: 16px; height: 42px; }
}
`;

export function CustomJerseyStudio(props: { initialMode?: StudioMode; initialJerseySlug?: string }) {
	const navigate = useNavigate();
	const addLine = useCartStore((state) => state.addLine);
	const openCart = useCartStore((state) => state.openCart);
	const fileRef = useRef<HTMLInputElement>(null);

	const initialMode: StudioMode = props.initialMode ?? "custom-build";
	const hasDirectJersey = Boolean(props.initialJerseySlug);

	const [phase, setPhase] = useState<StudioPhase>(
		props.initialMode || props.initialJerseySlug ? "onboarding" : "choose-type",
	);
	const [mode, setMode] = useState<StudioMode>(initialMode);
	const [onboardIdx, setOnboardIdx] = useState<number>(
		initialMode === "name-number" && hasDirectJersey ? 1 : 0,
	);
	const [activeSection, setActiveSection] = useState<SectionId>(
		initialMode === "name-number" && hasDirectJersey ? "identity" : "kit",
	);
	const [view, setView] = useState<JerseyView>(
		initialMode === "name-number" && hasDirectJersey ? "back" : "front",
	);
	const [editingField, setEditingField] = useState<InlineEditField>(null);

	const allJerseys = useMemo(() => {
		const catalogJerseys = devCatalogItems()
			.filter((item) => item.slug.includes("jersey") || item.title.toLowerCase().includes("jersey"))
			.map((item) => {
				const existing = PREPRINTED_PRESETS.find((p) => p.slug === item.slug);
				if (existing) return existing;
				return {
					slug: item.slug,
					title: item.title,
					teamName: "Victory Sports",
					primaryColor: "#F2ECE0",
					secondaryColor: "#2236FF",
					collarColor: "#161514",
					pattern: "solid" as PatternKind,
					sponsorText: "VICTORY",
					defaultName: "PLAYER",
					defaultNumber: "10",
					image: item.image ?? "/jerseys/blank-front.webp",
					price: (item.quick?.price?.units ?? 14500) / 100,
				};
			});
		const merged = [...catalogJerseys];
		for (const p of PREPRINTED_PRESETS) {
			if (!merged.some((m) => m.slug === p.slug)) merged.push(p);
		}
		return merged;
	}, []);

	const [selectedPresetSlug, setSelectedPresetSlug] = useState<string>(
		props.initialJerseySlug && allJerseys.some((j) => j.slug === props.initialJerseySlug)
			? props.initialJerseySlug
			: allJerseys[0]?.slug ?? "racing-stripe-football-jersey",
	);
	const selectedPreset =
		allJerseys.find((j) => j.slug === selectedPresetSlug) ?? allJerseys[0] ?? PREPRINTED_PRESETS[0];

	const [teamName, setTeamName] = useState("Victory FC");
	const [playerName, setPlayerName] = useState("RONALDO");
	const [playerNumber, setPlayerNumber] = useState("7");
	const [sponsorText, setSponsorText] = useState("VICTORY");
	const [primaryColor, setPrimaryColor] = useState("#14213D");
	const [secondaryColor, setSecondaryColor] = useState("#2236FF");
	const [collarColor, setCollarColor] = useState("#FFFFFF");
	const [printColor, setPrintColor] = useState("auto");
	const [fontStyle, setFontStyle] = useState<FontStyle>("block");
	const [sleevePatch, setSleevePatch] = useState<SleevePatch>("none");
	const [pattern, setPattern] = useState<PatternKind>("sash");
	const [crest, setCrest] = useState<CrestKind>("victory");
	const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
	const [sleeveStyle, setSleeveStyle] = useState<"Short" | "Long">("Short");
	const [frontMiniNumber, setFrontMiniNumber] = useState(true);
	const [size, setSize] = useState<string>("L");
	const [notes, setNotes] = useState("");
	const [roster, setRoster] = useState<RosterMember[]>([]);

	useEffect(() => {
		if (mode === "name-number") {
			setTeamName(selectedPreset.teamName);
			setPrimaryColor(selectedPreset.primaryColor);
			setSecondaryColor(selectedPreset.secondaryColor);
			setCollarColor(selectedPreset.collarColor);
			setPattern(selectedPreset.pattern);
			setSponsorText(selectedPreset.sponsorText);
			setPlayerName(selectedPreset.defaultName);
			setPlayerNumber(selectedPreset.defaultNumber);
			setCrest(selectedPreset.slug === "racing-stripe-football-jersey" ? "portugal" : "victory");
		}
	}, [mode, selectedPreset]);

	const beginOnboarding = (targetMode: StudioMode) => {
		const first = ONBOARDING_FLOWS[targetMode][0];
		setMode(targetMode);
		setOnboardIdx(0);
		setActiveSection(first.id);
		setView(first.defaultView);
		setEditingField(null);
		setPhase("onboarding");
	};

	const openControlPanel = (section?: SectionId) => {
		const tabs = PANEL_TABS[mode];
		const chosen = tabs.find((t) => t.id === section) ?? tabs[0];
		setActiveSection(chosen.id);
		if (chosen.view) setView(chosen.view);
		setEditingField(null);
		setPhase("control-panel");
	};

	const selectPanelTab = (section: SectionId) => {
		const tab = PANEL_TABS[mode].find((t) => t.id === section);
		setActiveSection(section);
		if (tab?.view) setView(tab.view);
		setEditingField(null);
	};

	const unitPrice = useMemo(() => {
		if (mode === "name-number") return selectedPreset.price;
		if (mode === "custom-build") return (sleeveStyle === "Long" ? 140 : 125) + (sleevePatch !== "none" ? 8 : 0);
		return roster.length >= 10 ? 95 : 110;
	}, [mode, selectedPreset.price, sleeveStyle, sleevePatch, roster.length]);

	const totalPrice = mode === "team" ? (roster.length === 0 ? 110 : unitPrice * roster.length) : unitPrice;

	const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result === "string") {
				setLogoDataUrl(reader.result);
				setCrest("custom");
				setView("front");
			}
		};
		reader.readAsDataURL(file);
	};

	const buildCartLine = () => {
		const idSuffix = Date.now().toString(36);
		if (mode === "name-number") {
			const cleanName = playerName.trim().toUpperCase() || "NONE";
			const cleanNum = playerNumber.trim() || "0";
			return {
				planId: `dev-custom-preprinted-${selectedPreset.slug}-${idSuffix}`,
				title: `${selectedPreset.title} (Custom #${cleanNum})`,
				quantity: 1,
				image: selectedPreset.image,
				slug: selectedPreset.slug,
				size,
				shown: { units: Math.round(unitPrice * 100), money: { currency: "usd", decimals: 2, displayDecimals: 2 } },
				detail: `Pre-printed kit · Back print: ${cleanName} #${cleanNum} · Size ${size}`,
				customSpec: {
					category: "preprinted_jersey" as const,
					modeLabel: "Pre-printed Jersey (Name & Number)",
					teamName: selectedPreset.teamName,
					playerName: cleanName,
					playerNumber: cleanNum,
					size,
				},
			};
		}
		if (mode === "custom-build") {
			const cleanTeam = teamName.trim() || "Custom Club";
			const cleanName = playerName.trim().toUpperCase();
			const cleanNum = playerNumber.trim();
			return {
				planId: `dev-custom-jersey-${idSuffix}`,
				title: `Custom Jersey — ${cleanTeam}`,
				quantity: 1,
				image: "/jerseys/blank-front.webp",
				size,
				shown: { units: Math.round(unitPrice * 100), money: { currency: "usd", decimals: 2, displayDecimals: 2 } },
				detail: `${cleanTeam} · ${cleanName || "Blank"} #${cleanNum || "—"} · Sponsor: ${sponsorText || "None"} · ${sleeveStyle} sleeve · Size ${size}`,
				customSpec: {
					category: "custom_jersey" as const,
					modeLabel: "Full Custom Jersey Builder",
					teamName: cleanTeam,
					playerName: cleanName,
					playerNumber: cleanNum,
					sponsorText: sponsorText.trim(),
					primaryColor,
					secondaryColor,
					collarColor,
					pattern,
					sleeveStyle,
					crestStyle: crest,
					logoDataUrl: logoDataUrl ?? undefined,
					size,
					notes: [sleevePatch !== "none" ? `Sleeve badge: ${sleevePatch}` : "", `Font: ${fontStyle}`, notes.trim()]
						.filter(Boolean)
						.join(" · ") || undefined,
				},
			};
		}
		const cleanTeam = teamName.trim() || "Squad Kit";
		const count = Math.max(1, roster.length);
		return {
			planId: `dev-team-kit-${idSuffix}`,
			title: `Team Order — ${cleanTeam} (${count} Jerseys)`,
			quantity: count,
			image: "/jerseys/blank-front.webp",
			shown: { units: Math.round(unitPrice * 100), money: { currency: "usd", decimals: 2, displayDecimals: 2 } },
			detail: `${cleanTeam} · ${count} player kits · Sponsor: ${sponsorText || "None"} · ${roster.map((r) => `#${r.number} ${r.name} (${r.size})`).slice(0, 3).join(", ")}${count > 3 ? ` +${count - 3} more` : ""}`,
			customSpec: {
				category: "team_kit" as const,
				modeLabel: "Team Roster Order",
				teamName: cleanTeam,
				sponsorText: sponsorText.trim(),
				primaryColor,
				secondaryColor,
				collarColor,
				pattern,
				crestStyle: crest,
				logoDataUrl: logoDataUrl ?? undefined,
				notes: notes.trim() || undefined,
				roster: roster.map((r) => ({
					name: r.name.trim().toUpperCase() || "PLAYER",
					number: r.number.trim() || "0",
					size: r.size,
					sleeve: r.sleeve,
				})),
			},
		};
	};

	const handleOrder = (goCheckout: boolean) => {
		if (mode === "team" && roster.length === 0) {
			selectPanelTab("roster");
			return;
		}
		const line = buildCartLine();
		addLine(line);
		if (goCheckout) {
			void navigate({
				to: "/checkout/$planId",
				params: { planId: line.planId },
				search: { quantity: line.quantity, items: `${line.planId}:${line.quantity}` },
			});
			return;
		}
		openCart();
	};

	const activePlayerName = mode === "team" ? roster[0]?.name?.trim() || "CAPTAIN" : playerName;
	const activePlayerNumber = mode === "team" ? roster[0]?.number?.trim() || "10" : playerNumber;

	const renderSectionControls = (section: SectionId) => {
		if (section === "kit") {
			if (mode === "name-number") {
				return (
					<div className="cj-mini-grid">
						{allJerseys.map((p) => (
							<button
								key={p.slug}
								type="button"
								className="cj-mini-card"
								aria-pressed={selectedPresetSlug === p.slug}
								onClick={() => {
									setSelectedPresetSlug(p.slug);
									setView("front");
								}}
							>
								{p.lockFrontPhoto ? (
									<img src={p.image} alt={p.title} style={{ width: "100%", height: 84, objectFit: "contain" }} referrerPolicy="no-referrer" />
								) : (
									<div className="cj-mini-thumb">
										<RealPhotoJerseyStage
											view="front"
											usePreprintedFrontPhoto={false}
											preprintedFrontImage=""
											primaryColor={p.primaryColor}
											secondaryColor={p.secondaryColor}
											collarColor={p.collarColor}
											printColor="auto"
											fontStyle="block"
											sleevePatch="none"
											pattern={p.pattern}
											teamName={p.teamName}
											playerName={p.defaultName}
											playerNumber={p.defaultNumber}
											sponsorText={p.sponsorText}
											crest="victory"
											logoDataUrl={null}
											frontMiniNumber={false}
											sleeveStyle="Short"
											readOnlyFront={true}
											interactive={false}
											editingField={null}
											onStartInlineEdit={() => {}}
											onTeamChange={() => {}}
											onSponsorChange={() => {}}
											onPlayerNameChange={() => {}}
											onPlayerNumberChange={() => {}}
											onSelectSection={() => {}}
										/>
									</div>
								)}
								<strong>{p.title}</strong>
								<span style={{ color: "var(--muted)" }}>${p.price}</span>
							</button>
						))}
					</div>
				);
			}
			return (
				<div className="cj-mini-grid">
					{CLUB_TEMPLATES.map((tpl) => (
						<button
							key={tpl.id}
							type="button"
							className="cj-mini-card"
							aria-pressed={teamName === tpl.team && primaryColor === tpl.primary}
							onClick={() => {
								setTeamName(tpl.team);
								setPrimaryColor(tpl.primary);
								setSecondaryColor(tpl.secondary);
								setCollarColor(tpl.collar);
								setPattern(tpl.pattern);
								setView("front");
							}}
						>
							<div className="cj-mini-thumb">
								<RealPhotoJerseyStage
									view="front"
									usePreprintedFrontPhoto={false}
									preprintedFrontImage=""
									primaryColor={tpl.primary}
									secondaryColor={tpl.secondary}
									collarColor={tpl.collar}
									printColor="auto"
									fontStyle="block"
									sleevePatch="none"
									pattern={tpl.pattern}
									teamName={tpl.team}
									playerName="PLAYER"
									playerNumber="10"
									sponsorText={sponsorText}
									crest="victory"
									logoDataUrl={null}
									frontMiniNumber={false}
									sleeveStyle="Short"
									readOnlyFront={true}
									interactive={false}
									editingField={null}
									onStartInlineEdit={() => {}}
									onTeamChange={() => {}}
									onSponsorChange={() => {}}
									onPlayerNameChange={() => {}}
									onPlayerNumberChange={() => {}}
									onSelectSection={() => {}}
								/>
							</div>
							<strong>{tpl.label}</strong>
							<span style={{ color: "var(--muted)", textTransform: "capitalize" }}>{tpl.pattern}</span>
						</button>
					))}
				</div>
			);
		}

		if (section === "colors") {
			return (
				<>
					<div>
						<span className="cj-field-label">Primary Jersey Color</span>
						<div className="cj-swatches">
							{COLOR_SWATCHES.map((c) => (
								<button key={c} type="button" className="cj-swatch" style={{ background: c }} aria-pressed={primaryColor.toLowerCase() === c.toLowerCase()} onClick={() => setPrimaryColor(c)} />
							))}
							<input type="color" className="cj-color-native" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} aria-label="Custom primary color" />
						</div>
					</div>
					<div>
						<span className="cj-field-label">Secondary Pattern Color</span>
						<div className="cj-swatches">
							{COLOR_SWATCHES.slice(0, 8).map((c) => (
								<button key={c} type="button" className="cj-swatch" style={{ background: c }} aria-pressed={secondaryColor.toLowerCase() === c.toLowerCase()} onClick={() => setSecondaryColor(c)} />
							))}
							<input type="color" className="cj-color-native" value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} aria-label="Custom secondary color" />
						</div>
					</div>
					<div>
						<span className="cj-field-label">Collar &amp; Trim Color</span>
						<div className="cj-swatches">
							{COLOR_SWATCHES.slice(0, 6).map((c) => (
								<button key={c} type="button" className="cj-swatch" style={{ background: c }} aria-pressed={collarColor.toLowerCase() === c.toLowerCase()} onClick={() => setCollarColor(c)} />
							))}
							<input type="color" className="cj-color-native" value={collarColor} onChange={(e) => setCollarColor(e.target.value)} aria-label="Custom trim color" />
						</div>
					</div>
					<div>
						<span className="cj-field-label">Kit Pattern</span>
						<div className="cj-chips">
							{(
								[
									["solid", "Solid"],
									["center-panel", "Center Panel"],
									["stripes", "Stripes"],
									["sash", "Diagonal Sash"],
									["hoops", "Hoops"],
								] as const
							).map(([id, label]) => (
								<button key={id} type="button" className="cj-chip-btn" aria-pressed={pattern === id} onClick={() => setPattern(id)}>
									{label}
								</button>
							))}
						</div>
					</div>
				</>
			);
		}

		if (section === "crest") {
			return (
				<>
					<div>
						<label className="cj-field-label" htmlFor="cj-team-in">Club / Team Label</label>
						<input id="cj-team-in" className="cj-input" maxLength={20} value={teamName} onChange={(e) => setTeamName(e.target.value)} />
					</div>
					<div>
						<label className="cj-field-label" htmlFor="cj-sponsor-in">Front Chest Sponsor</label>
						<input id="cj-sponsor-in" className="cj-input" maxLength={18} value={sponsorText} onChange={(e) => setSponsorText(e.target.value)} placeholder="VICTORY AIR" />
					</div>
					<div>
						<span className="cj-field-label">Crest Style</span>
						<div className="cj-chips">
							{(
								[
									["victory", "Victory Shield"],
									["portugal", "Heritage Crest"],
									["crown", "Royal Crown"],
									["star", "Star"],
								] as const
							).map(([id, label]) => (
								<button key={id} type="button" className="cj-chip-btn" aria-pressed={crest === id} onClick={() => setCrest(id)}>
									{label}
								</button>
							))}
						</div>
					</div>
					<div>
						<button type="button" className="cj-chip-btn" style={{ width: "100%" }} onClick={() => fileRef.current?.click()}>
							{logoDataUrl ? "Replace Uploaded Logo" : "Upload Custom Crest Logo (PNG/JPG)"}
						</button>
					</div>
					<div>
						<span className="cj-field-label">Sleeve Badge (+$8)</span>
						<div className="cj-chips">
							{(
								[
									["none", "None"],
									["league", "Pro Cup"],
									["champion", "Gold 26"],
									["captain", "Captain C"],
								] as const
							).map(([id, label]) => (
								<button key={id} type="button" className="cj-chip-btn" aria-pressed={sleevePatch === id} onClick={() => setSleevePatch(id)}>
									{label}
								</button>
							))}
						</div>
					</div>
					<label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
						<input type="checkbox" checked={frontMiniNumber} onChange={(e) => setFrontMiniNumber(e.target.checked)} />
						Show mini squad number on chest
					</label>
				</>
			);
		}

		if (section === "identity") {
			return (
				<>
					<div className="cj-row2">
						<div>
							<label className="cj-field-label" htmlFor="cj-pname">Player Name</label>
							<input
								id="cj-pname"
								className="cj-input"
								maxLength={14}
								value={playerName}
								onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
								placeholder="RONALDO"
							/>
						</div>
						<div>
							<label className="cj-field-label" htmlFor="cj-pnum">Squad #</label>
							<input
								id="cj-pnum"
								className="cj-input"
								maxLength={3}
								inputMode="numeric"
								value={playerNumber}
								onChange={(e) => setPlayerNumber(e.target.value.replace(/[^0-9]/g, ""))}
								placeholder="7"
							/>
						</div>
					</div>
					<div>
						<span className="cj-field-label">Lettering Font</span>
						<div className="cj-chips">
							{(
								[
									["block", "Athletic Block"],
									["heritage", "Classic Serif"],
									["modern", "Clean Sans"],
								] as const
							).map(([id, label]) => (
								<button key={id} type="button" className="cj-chip-btn" aria-pressed={fontStyle === id} onClick={() => setFontStyle(id)}>
									{label}
								</button>
							))}
						</div>
					</div>
					<div>
						<span className="cj-field-label">Print Ink Color</span>
						<div className="cj-swatches">
							{PRINT_COLORS.map((pc) => (
								<button
									key={pc.value}
									type="button"
									className="cj-swatch"
									style={{ background: pc.hex }}
									title={pc.label}
									aria-pressed={printColor === pc.value}
									onClick={() => setPrintColor(pc.value)}
								/>
							))}
						</div>
					</div>
				</>
			);
		}

		if (section === "fit") {
			return (
				<>
					<div>
						<span className="cj-field-label">Select Size</span>
						<div className="cj-sizes">
							{SIZES.map((s) => (
								<button key={s} type="button" className="cj-size-btn" aria-pressed={size === s} onClick={() => setSize(s)}>
									{s}
								</button>
							))}
						</div>
					</div>
					{mode === "custom-build" ? (
						<div>
							<span className="cj-field-label">Sleeve Cut</span>
							<div className="cj-row2">
								<button type="button" className="cj-chip-btn" aria-pressed={sleeveStyle === "Short"} onClick={() => setSleeveStyle("Short")}>
									Short Sleeve ($125)
								</button>
								<button type="button" className="cj-chip-btn" aria-pressed={sleeveStyle === "Long"} onClick={() => setSleeveStyle("Long")}>
									Long Sleeve (+$15)
								</button>
							</div>
						</div>
					) : null}
					<div>
						<label className="cj-field-label" htmlFor="cj-notes">Tailoring Note (Optional)</label>
						<input id="cj-notes" className="cj-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Heat press or fit note..." />
					</div>
				</>
			);
		}

		return (
			<>
				{roster.length > 0 ? (
					<div style={{ display: "grid", gap: 8 }}>
						{roster.map((player, idx) => (
							<div key={player.id} className="cj-roster-row">
								<input
									className="cj-input"
									style={{ height: 38 }}
									placeholder={`Player ${idx + 1} name`}
									value={player.name}
									onChange={(e) =>
										setRoster((cur) => cur.map((r) => (r.id === player.id ? { ...r, name: e.target.value.toUpperCase() } : r)))
									}
								/>
								<input
									className="cj-input"
									style={{ height: 38 }}
									placeholder="#"
									maxLength={3}
									inputMode="numeric"
									value={player.number}
									onChange={(e) =>
										setRoster((cur) => cur.map((r) => (r.id === player.id ? { ...r, number: e.target.value.replace(/[^0-9]/g, "") } : r)))
									}
								/>
								<select
									className="cj-select"
									style={{ height: 38, paddingInline: 6 }}
									value={player.size}
									onChange={(e) => setRoster((cur) => cur.map((r) => (r.id === player.id ? { ...r, size: e.target.value } : r)))}
								>
									{SIZES.map((s) => (
										<option key={s} value={s}>{s}</option>
									))}
								</select>
								<button
									type="button"
									className="cj-chip-btn"
									style={{ height: 38, paddingInline: 10 }}
									onClick={() => setRoster((cur) => cur.filter((r) => r.id !== player.id))}
									aria-label={`Remove ${player.name || `player ${idx + 1}`}`}
								>
									×
								</button>
							</div>
						))}
					</div>
				) : null}
				<button
					type="button"
					className="cj-chip-btn"
					style={{ width: "100%" }}
					onClick={() => {
						setRoster((cur) => [...cur, { id: `r-${Date.now()}`, name: "", number: String(cur.length + 1), size: "L", sleeve: "Short" }]);
						setView("back");
					}}
				>
					+ Add Player ({roster.length >= 10 ? "$95/kit" : "$110/kit · 10+ = $95"})
				</button>
				<div>
					<label className="cj-field-label" htmlFor="cj-roster-notes">Team Delivery / Press Note (Optional)</label>
					<input id="cj-roster-notes" className="cj-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Match date or sleeve preference..." />
				</div>
			</>
		);
	};

	const onboardSteps = ONBOARDING_FLOWS[mode];
	const currentOnboard = onboardSteps[Math.min(onboardIdx, onboardSteps.length - 1)] ?? onboardSteps[0];
	const isLastOnboard = onboardIdx >= onboardSteps.length - 1;

	const goOnboardStep = (idx: number) => {
		const clamped = Math.max(0, Math.min(onboardSteps.length - 1, idx));
		setOnboardIdx(clamped);
		setView(onboardSteps[clamped].defaultView);
	};

	if (phase === "choose-type") {
		return (
			<>
				<style>{STUDIO_STYLES}</style>
				<div className="cj-viewport">
					<section className="cj-type-gate" aria-label="Choose customization type">
						<div className="cj-type-head">
							<h1>Custom Jersey Studio</h1>
						</div>
						<div className="cj-type-grid">
							<button type="button" className="cj-type-card" onClick={() => beginOnboarding("name-number")}>
								<div className="cj-type-preview">
									<img src="/catalog/racing-stripe-football-jersey-front.webp" alt="Pre-printed club kits" referrerPolicy="no-referrer" />
								</div>
								<div className="cj-type-copy">
									<div className="cj-type-title">Pre-Printed Player Kits</div>
									<span className="cj-type-cta">Start Guided Setup →</span>
								</div>
							</button>

							<button type="button" className="cj-type-card" onClick={() => beginOnboarding("custom-build")}>
								<div className="cj-type-preview">
									<RealPhotoJerseyStage
										view="front"
										usePreprintedFrontPhoto={false}
										preprintedFrontImage=""
										primaryColor="#14213D"
										secondaryColor="#2236FF"
										collarColor="#FFFFFF"
										printColor="#FFFFFF"
										fontStyle="block"
										sleevePatch="none"
										pattern="sash"
										teamName="VICTORY FC"
										playerName="PLAYER"
										playerNumber="10"
										sponsorText="VICTORY"
										crest="victory"
										logoDataUrl={null}
										frontMiniNumber={true}
										sleeveStyle="Short"
										readOnlyFront={true}
										interactive={false}
										editingField={null}
										onStartInlineEdit={() => {}}
										onTeamChange={() => {}}
										onSponsorChange={() => {}}
										onPlayerNameChange={() => {}}
										onPlayerNumberChange={() => {}}
										onSelectSection={() => {}}
									/>
								</div>
								<div className="cj-type-copy">
									<div className="cj-type-title">Build Blank Custom</div>
									<span className="cj-type-cta">Start Guided Setup →</span>
								</div>
							</button>

							<button type="button" className="cj-type-card" onClick={() => beginOnboarding("team")}>
								<div className="cj-type-preview">
									<RealPhotoJerseyStage
										view="back"
										usePreprintedFrontPhoto={false}
										preprintedFrontImage=""
										primaryColor="#0F5132"
										secondaryColor="#D4AF37"
										collarColor="#F8F7F4"
										printColor="#FFFFFF"
										fontStyle="block"
										sleevePatch="none"
										pattern="hoops"
										teamName="EMERALD SC"
										playerName="CAPTAIN"
										playerNumber="10"
										sponsorText="VICTORY"
										crest="victory"
										logoDataUrl={null}
										frontMiniNumber={true}
										sleeveStyle="Short"
										readOnlyFront={true}
										interactive={false}
										editingField={null}
										onStartInlineEdit={() => {}}
										onTeamChange={() => {}}
										onSponsorChange={() => {}}
										onPlayerNameChange={() => {}}
										onPlayerNumberChange={() => {}}
										onSelectSection={() => {}}
									/>
								</div>
								<div className="cj-type-copy">
									<div className="cj-type-title">Team &amp; Squad Order</div>
									<span className="cj-type-cta">Start Guided Setup →</span>
								</div>
							</button>
						</div>
					</section>
				</div>
			</>
		);
	}

	if (phase === "onboarding") {
		return (
			<>
				<style>{STUDIO_STYLES}</style>
				<div className="cj-viewport">
					<input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleLogoUpload} />
					<div className="cj-onboard-backdrop">
						<div className="cj-onboard-modal" role="dialog" aria-modal="true" aria-label={currentOnboard.prompt}>
							<div className="cj-onboard-stage">
								<RealPhotoJerseyStage
									view={view}
									usePreprintedFrontPhoto={mode === "name-number" && Boolean(selectedPreset.lockFrontPhoto)}
									preprintedFrontImage={selectedPreset.image}
									primaryColor={primaryColor}
									secondaryColor={secondaryColor}
									collarColor={collarColor}
									printColor={printColor}
									fontStyle={fontStyle}
									sleevePatch={sleevePatch}
									pattern={pattern}
									teamName={teamName}
									playerName={activePlayerName}
									playerNumber={activePlayerNumber}
									sponsorText={sponsorText}
									crest={crest}
									logoDataUrl={logoDataUrl}
									frontMiniNumber={frontMiniNumber}
									sleeveStyle={sleeveStyle}
									readOnlyFront={true}
									interactive={false}
									editingField={null}
									onStartInlineEdit={() => {}}
									onTeamChange={() => {}}
									onSponsorChange={() => {}}
									onPlayerNameChange={() => {}}
									onPlayerNumberChange={() => {}}
									onSelectSection={() => {}}
								/>
								<div className="cj-onboard-flip" role="group" aria-label="Preview front or back">
									<button type="button" className="cj-view-btn" aria-pressed={view === "front"} onClick={() => setView("front")}>
										Front
									</button>
									<button type="button" className="cj-view-btn" aria-pressed={view === "back"} onClick={() => setView("back")}>
										Back
									</button>
								</div>
							</div>

							<div className="cj-onboard-side">
								<div className="cj-onboard-top">
									<div className="cj-onboard-bar">
										<span className="cj-onboard-step-num">
											Step {onboardIdx + 1} of {onboardSteps.length} · {currentOnboard.shortLabel}
										</span>
										<button type="button" className="cj-onboard-skip" onClick={() => openControlPanel(currentOnboard.id)}>
											Open Studio Panel →
										</button>
									</div>
									<div
										className="cj-progress-track"
										style={{ "--steps": onboardSteps.length } as React.CSSProperties}
										aria-hidden="true"
									>
										{onboardSteps.map((st, idx) => (
											<span
												key={st.id}
												className={
													idx < onboardIdx
														? "cj-progress-seg done"
														: idx === onboardIdx
															? "cj-progress-seg active"
															: "cj-progress-seg"
												}
											/>
										))}
									</div>
									<h2 className="cj-onboard-prompt">{currentOnboard.prompt}</h2>
								</div>

								<div className="cj-onboard-body">{renderSectionControls(currentOnboard.id)}</div>

								<div className="cj-onboard-foot">
									<button
										type="button"
										className="cj-btn-back"
										onClick={() => (onboardIdx === 0 ? setPhase("choose-type") : goOnboardStep(onboardIdx - 1))}
									>
										← {onboardIdx === 0 ? "Categories" : "Back"}
									</button>
									{!isLastOnboard ? (
										<button type="button" className="cj-btn-next" onClick={() => goOnboardStep(onboardIdx + 1)}>
											Next: {onboardSteps[onboardIdx + 1]?.shortLabel} →
										</button>
									) : (
										<button type="button" className="cj-btn-next" onClick={() => openControlPanel(currentOnboard.id)}>
											Open Control Panel →
										</button>
									)}
								</div>
							</div>
						</div>
					</div>
				</div>
			</>
		);
	}

	const panelTabs = PANEL_TABS[mode];

	return (
		<>
			<style>{STUDIO_STYLES}</style>
			<div className="cj-viewport">
				<input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleLogoUpload} />

				<header className="cj-topbar">
					<div className="cj-top-left">
						<button type="button" className="cj-type-back" onClick={() => setPhase("choose-type")}>
							← Categories
						</button>
						<div className="cj-mode-pills" role="group" aria-label="Jersey mode">
							<button type="button" className="cj-mode-pill" aria-pressed={mode === "name-number"} onClick={() => beginOnboarding("name-number")}>
								Pre-Printed
							</button>
							<button type="button" className="cj-mode-pill" aria-pressed={mode === "custom-build"} onClick={() => beginOnboarding("custom-build")}>
								Blank Custom
							</button>
							<button type="button" className="cj-mode-pill" aria-pressed={mode === "team"} onClick={() => beginOnboarding("team")}>
								Team Kit
							</button>
						</div>

						<div className="cj-view-toggle" role="group" aria-label="Front or back view">
							<button type="button" className="cj-view-btn" aria-pressed={view === "front"} onClick={() => setView("front")}>
								Front
							</button>
							<button type="button" className="cj-view-btn" aria-pressed={view === "back"} onClick={() => setView("back")}>
								Back
							</button>
						</div>
					</div>

					<div className="cj-top-right">
						<button type="button" className="cj-type-back" onClick={() => beginOnboarding(mode)}>
							Guided Setup
						</button>
						<button type="button" className="cj-bag-pill" onClick={() => handleOrder(false)}>
							+ Bag
						</button>
						<button
							type="button"
							className="cj-buy-pill"
							disabled={mode === "team" && roster.length === 0}
							onClick={() => handleOrder(true)}
						>
							Order ${totalPrice} →
						</button>
					</div>
				</header>

				<div className="cj-workspace">
					<main className="cj-stage-center">
						<RealPhotoJerseyStage
							view={view}
							usePreprintedFrontPhoto={mode === "name-number" && Boolean(selectedPreset.lockFrontPhoto)}
							preprintedFrontImage={selectedPreset.image}
							primaryColor={primaryColor}
							secondaryColor={secondaryColor}
							collarColor={collarColor}
							printColor={printColor}
							fontStyle={fontStyle}
							sleevePatch={sleevePatch}
							pattern={pattern}
							teamName={teamName}
							playerName={activePlayerName}
							playerNumber={activePlayerNumber}
							sponsorText={sponsorText}
							crest={crest}
							logoDataUrl={logoDataUrl}
							frontMiniNumber={frontMiniNumber}
							sleeveStyle={sleeveStyle}
							readOnlyFront={mode === "name-number"}
							interactive={true}
							editingField={editingField}
							onStartInlineEdit={setEditingField}
							onTeamChange={setTeamName}
							onSponsorChange={setSponsorText}
							onPlayerNameChange={(val) => {
								if (mode === "team" && roster.length > 0) {
									setRoster((cur) => cur.map((r, i) => (i === 0 ? { ...r, name: val } : r)));
								} else {
									setPlayerName(val);
								}
							}}
							onPlayerNumberChange={(val) => {
								if (mode === "team" && roster.length > 0) {
									setRoster((cur) => cur.map((r, i) => (i === 0 ? { ...r, number: val } : r)));
								} else {
									setPlayerNumber(val);
								}
							}}
							onSelectSection={selectPanelTab}
						/>
					</main>

					<aside className="cj-control-panel" aria-label="Jersey control panel">
						<div className="cj-panel-head">
							<div className="cj-panel-top">
								<strong>Control Panel</strong>
								<span style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
									${totalPrice}
								</span>
							</div>
							<div className="cj-panel-tabs" role="tablist" aria-label="Control panel sections">
								{panelTabs.map((tab) => (
									<button
										key={tab.id}
										type="button"
										role="tab"
										className="cj-panel-tab"
										aria-selected={activeSection === tab.id}
										onClick={() => selectPanelTab(tab.id)}
									>
										{tab.label}
									</button>
								))}
							</div>
						</div>

						<div className="cj-panel-body">{renderSectionControls(activeSection)}</div>

						<div className="cj-panel-foot">
							<button type="button" className="cj-btn-back" onClick={() => handleOrder(false)}>
								+ Bag
							</button>
							<button
								type="button"
								className="cj-btn-next"
								disabled={mode === "team" && roster.length === 0}
								onClick={() => handleOrder(true)}
							>
								{mode === "team" && roster.length === 0
									? "Add players to roster"
									: `Finish & Order $${totalPrice} →`}
							</button>
						</div>
					</aside>
				</div>
			</div>
		</>
	);
}
