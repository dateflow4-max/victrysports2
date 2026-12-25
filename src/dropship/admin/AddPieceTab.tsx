import { useCallback, useEffect, useRef, useState } from "react";
import { money } from "../../lib/checkout/order";
import { uploadMediaToFirebase } from "../../lib/firebase";
import { DEFAULT_CATEGORIES, loadStoreCategories, type StoreCategory } from "../../shop/categories";
import {
	addDevPiece,
	CONDITION_PRIORITY_OPTIONS,
	type CustomPieceInput,
	listAllCatalogPieces,
	removeCustomPiece,
	setFirestoreCatalogCache,
	type ShoeColorwayInput,
	starterPiecesAsInputs,
	UGX,
	updatePieceOverride,
} from "../../shop/dev-catalog";
import {
	addSupabaseGalleryPhoto,
	deleteSupabasePiece,
	fetchSupabasePieces,
	hideSupabasePiece,
	toggleSupabasePieceRack,
	toggleSupabasePieceSold,
	toggleSupabasePieceTeamEligible,
	updateSupabasePieceStock,
	upsertSupabasePiece,
} from "../../shop/supabase-store";

const GALLERY_STORAGE_KEY = "victory_store_gallery";
const DRAFTS_STORAGE_KEY = "victory_admin_drafts";

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type SubTab = "stock" | "drafts" | "gallery";

type PieceDraft = {
	draftId: string;
	editingSlug?: string | null;
	step: WizardStep;
	updatedAt: number;
	title: string;
	category: string;
	showOnRack: boolean;
	customizable: boolean;
	teamEligible: boolean;
	sold: boolean;
	colorways: ShoeColorwayInput[];
	era: string;
	condition: string;
	size: string;
	pitToPit: string;
	length: string;
	waist: string;
	inseam: string;
	price: string;
	stockCount: string;
	description: string;
	frontPhoto: string;
	sidePhoto: string;
	backPhoto: string;
	extraPhotos: string[];
};

function createBlankDraft(): PieceDraft {
	return {
		draftId: `draft-${Date.now().toString(36)}`,
		editingSlug: null,
		step: 1,
		updatedAt: Date.now(),
		title: "",
		category: "jersey",
		// Strict opt-in for newly added items
		showOnRack: false,
		customizable: false,
		teamEligible: true,
		sold: false,
		colorways: [],
		era: "Match Issue",
		condition: "✨ Brand New / Fresh Drop",
		size: "L",
		pitToPit: "22",
		length: "28",
		waist: "32",
		inseam: "30",
		price: "145000",
		stockCount: "10",
		description: "",
		frontPhoto: "",
		sidePhoto: "",
		backPhoto: "",
		extraPhotos: [],
	};
}

function loadDrafts(): PieceDraft[] {
	if (typeof window === "undefined") return [];
	try {
		const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
		const parsed = raw ? JSON.parse(raw) : [];
		return Array.isArray(parsed) ? (parsed as PieceDraft[]) : [];
	} catch {
		return [];
	}
}

function persistDrafts(list: PieceDraft[]) {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(list));
	} catch {
		// ignore quota issues
	}
}

type CategoryFlow = "jersey" | "footwear" | "custom";

function getCategoryFlow(category: string): CategoryFlow {
	const c = (category || "").trim().toLowerCase();
	if (c === "footwear" || /shoe|boot|cleat|sneaker|runner|trainer/.test(c)) {
		return "footwear";
	}
	if (
		c === "jersey" ||
		c === "retro" ||
		c === "team_kits" ||
		c === "apparel" ||
		c === "shirt" ||
		c === "jacket" ||
		c === "hoodie" ||
		c === "tops" ||
		/jersey|shirt|kit|retro|jacket|hoodie|top/.test(c)
	) {
		return "jersey";
	}
	return "custom";
}

function getAnglePrompt(
	angle: "front" | "side" | "back" | "extra" | "shoe_main" | "shoe_detail" | "product_main",
	title: string,
	category: string,
): string {
	const subject = title.trim() || `${category || "sports"} item`;
	const base = `Use the attached product photo of "${subject}" as an exact reference. Do NOT change colors, logos, crests, sponsor branding, stitching, or patterns.`;
	if (angle === "side") {
		return `${base}

CRITICAL INSTRUCTIONS FOR SIDE PROFILE (RAIL PROFILE):
1. THINNESS & DRAPE: The garment is an authentic, lightweight, thin polyester athletic jersey/cloth. It must hang completely flat and PAPER-THIN (rail silhouette width MUST be under 15% of garment height).
2. DO NOT MAKE IT THICK: NO bulky padding, NO puffer volume, NO 3D mannequin torso, NO thick air pockets. Hangs flat and narrow side-on.
3. EXACT 90-DEGREE ANGLE: One single narrow sleeve hanging flat against the side seam, hung from a slim wooden clothes hanger (hook at top).
4. TRANSPARENT BACKGROUND: Output on a 100% TRANSPARENT BACKGROUND (alpha PNG cutout). If transparency is unsupported, use completely flat solid pure white (#FFFFFF) with ZERO drop shadows, ZERO ambient occlusion, ZERO studio floor or walls.`;
	}
	if (angle === "front") {
		return `${base}

CRITICAL INSTRUCTIONS FOR FRONT VIEW:
1. FLAT ATHLETIC DRAPE: Authentic lightweight sports garment hanging straight-on facing the camera on a slim wooden hanger (hook centered at top).
2. DO NOT MAKE IT THICK: Flat natural drape, NOT a bulky mannequin, NO chest volume or thick padding.
3. TRANSPARENT BACKGROUND: 100% TRANSPARENT BACKGROUND (alpha PNG cutout). If transparency is unsupported, use solid flat pure white (#FFFFFF) with ZERO shadows, ZERO floor, and ZERO studio props.`;
	}
	if (angle === "back") {
		return `${base}

CRITICAL INSTRUCTIONS FOR BACK VIEW:
1. FLAT REAR VIEW: Exact rear side of "${subject}" hanging straight-on on the wooden hanger, showing a clean unprinted back panel ready for custom player name & number.
2. DO NOT MAKE IT THICK: Lightweight, thin fabric drape (NOT bulky).
3. TRANSPARENT BACKGROUND: 100% TRANSPARENT BACKGROUND (alpha PNG cutout) or solid pure white (#FFFFFF) with zero shadows.`;
	}
	if (angle === "shoe_main") {
		return `${base}

CRITICAL INSTRUCTIONS FOR FOOTWEAR HERO SHOT:
1. EXACT SIDE PROFILE: Single shoe facing LEFT in a crisp horizontal side view, heel slightly grounded, full toe-to-heel silhouette cleanly in frame.
2. CLEAN STUDIO CUTOUT: 100% TRANSPARENT BACKGROUND (alpha PNG cutout). If unsupported, pure solid white (#FFFFFF) with only a razor-thin soft contact line under the sole.
3. NO BOX, NO FOOT, NO PROPS: Keep exact lace pattern, sole unit, stitching, and colorway identical to the reference.`;
	}
	if (angle === "shoe_detail") {
		return `${base}

CRITICAL INSTRUCTIONS FOR SOLE & TRACTION DETAIL:
Crisp studio close-up showing the outsole grip/studs, heel counter texture, and midsole craftsmanship of "${subject}". Isolated on a transparent background or pure solid white (#FFFFFF).`;
	}
	if (angle === "product_main") {
		return `${base}

CRITICAL INSTRUCTIONS FOR CLEAN PRODUCT SHOT (${category || "sports gear"}):
1. CENTERED FRONT 3/4 VIEW: Keep the entire "${subject}" crisp, sharp, and centered with generous margin around all edges.
2. NO CLUTTER: Do NOT add hangers, mannequins, hands, or props unless naturally part of the item.
3. TRANSPARENT BACKGROUND: 100% TRANSPARENT BACKGROUND (alpha PNG cutout) or flat solid pure white (#FFFFFF) with zero distracting shadows.`;
	}
	return `${base}

CRITICAL INSTRUCTIONS FOR DETAIL / CLOSE-UP SHOT:
Crisp editorial close-up of the logo, stitching, texture, and authentic build details of "${subject}". Isolated on a transparent background or pure white (#FFFFFF) with zero shadows.`;
}

export async function removeImageBackground(imageSrc: string): Promise<string> {
	return new Promise((resolve) => {
		const img = new Image();
		img.crossOrigin = "anonymous";
		img.onload = () => {
			const canvas = document.createElement("canvas");
			const w = img.naturalWidth || img.width;
			const h = img.naturalHeight || img.height;
			canvas.width = w;
			canvas.height = h;
			const ctx = canvas.getContext("2d", { willReadFrequently: true });
			if (!ctx) {
				resolve(imageSrc);
				return;
			}
			ctx.drawImage(img, 0, 0, w, h);
			try {
				const imgData = ctx.getImageData(0, 0, w, h);
				const d = imgData.data;

				// Sample background from 4 corners
				const cornerIndices = [
					0,
					(w - 1) * 4,
					((h - 1) * w) * 4,
					((h - 1) * w + (w - 1)) * 4,
				];
				let sumR = 0;
				let sumG = 0;
				let sumB = 0;
				let valid = 0;
				for (const ci of cornerIndices) {
					const a = d[ci + 3] ?? 255;
					if (a < 40) continue; // already transparent
					sumR += d[ci]!;
					sumG += d[ci + 1]!;
					sumB += d[ci + 2]!;
					valid++;
				}
				const bgR = valid > 0 ? Math.round(sumR / valid) : 255;
				const bgG = valid > 0 ? Math.round(sumG / valid) : 255;
				const bgB = valid > 0 ? Math.round(sumB / valid) : 255;

				// BFS flood fill starting strictly from outer borders
				const visited = new Uint8Array(w * h);
				const queue: number[] = [];

				const isExteriorBg = (idx: number): boolean => {
					const pi = idx * 4;
					const a = d[pi + 3]!;
					if (a < 20) return true;
					const r = d[pi]!;
					const g = d[pi + 1]!;
					const b = d[pi + 2]!;
					if (r > 222 && g > 222 && b > 222) return true;
					const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
					return dist < 42;
				};

				for (let x = 0; x < w; x++) {
					const top = x;
					const bot = (h - 1) * w + x;
					if (isExteriorBg(top)) { visited[top] = 1; queue.push(top); }
					if (isExteriorBg(bot)) { visited[bot] = 1; queue.push(bot); }
				}
				for (let y = 0; y < h; y++) {
					const left = y * w;
					const right = y * w + (w - 1);
					if (isExteriorBg(left)) { visited[left] = 1; queue.push(left); }
					if (isExteriorBg(right)) { visited[right] = 1; queue.push(right); }
				}

				let qHead = 0;
				while (qHead < queue.length) {
					const curr = queue[qHead++]!;
					const cx = curr % w;
					const cy = Math.floor(curr / w);

					if (cx > 0) {
						const n = curr - 1;
						if (visited[n] === 0 && isExteriorBg(n)) { visited[n] = 1; queue.push(n); }
					}
					if (cx < w - 1) {
						const n = curr + 1;
						if (visited[n] === 0 && isExteriorBg(n)) { visited[n] = 1; queue.push(n); }
					}
					if (cy > 0) {
						const n = curr - w;
						if (visited[n] === 0 && isExteriorBg(n)) { visited[n] = 1; queue.push(n); }
					}
					if (cy < h - 1) {
						const n = curr + w;
						if (visited[n] === 0 && isExteriorBg(n)) { visited[n] = 1; queue.push(n); }
					}
				}

				for (let i = 0; i < visited.length; i++) {
					if (visited[i] === 1) {
						d[i * 4 + 3] = 0;
					}
				}

				ctx.putImageData(imgData, 0, 0);
				resolve(canvas.toDataURL("image/webp", 0.92));
			} catch {
				resolve(imageSrc);
			}
		};
		img.onerror = () => resolve(imageSrc);
		img.src = imageSrc;
	});
}

async function compressImageFile(file: File, maxDim = 640): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onerror = () => reject(new Error("Could not read file"));
		reader.onload = () => {
			const rawData = String(reader.result ?? "");
			const img = new Image();
			img.onerror = () => reject(new Error("Invalid image"));
			img.onload = async () => {
				const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
				const width = Math.max(1, Math.round(img.width * scale));
				const height = Math.max(1, Math.round(img.height * scale));
				const canvas = document.createElement("canvas");
				canvas.width = width;
				canvas.height = height;
				const ctx = canvas.getContext("2d", { willReadFrequently: true });
				if (!ctx) {
					resolve(rawData);
					return;
				}
				ctx.drawImage(img, 0, 0, width, height);
				const intermediate = canvas.toDataURL("image/webp", 0.9);
				// Automatically knock out white/light exterior background for clean cutouts
				const cleaned = await removeImageBackground(intermediate);
				resolve(cleaned);
			};
			img.src = rawData;
		};
		reader.readAsDataURL(file);
	});
}

function FramingSvg(props: { mode: "front" | "side" | "back" }) {
	const { mode } = props;
	return (
		<svg width="58" height="58" viewBox="0 0 64 64" aria-hidden="true">
			<rect x="4" y="4" width="56" height="56" rx="8" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
			{/* Hanger hook */}
			<path d="M32 10a2.5 2.5 0 1 1 2.2 3.7L32 16" fill="none" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
			{mode === "side" ? (
				<>
					{/* Narrow side-profile hanger silhouette */}
					<line x1="29" y1="16" x2="35" y2="16" stroke="#92400e" strokeWidth="2.5" strokeLinecap="round" />
					<path d="M27 20 L37 20 L38 50 L26 50 Z" fill="#1e293b" />
					<line x1="32" y1="22" x2="32" y2="48" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" />
				</>
			) : mode === "back" ? (
				<>
					{/* Back view jersey silhouette */}
					<path d="M22 19 L32 16 L42 19" fill="none" stroke="#92400e" strokeWidth="2" strokeLinecap="round" />
					<path d="M18 22 L25 18 L39 18 L46 22 L50 31 L43 33 L41 28 L41 51 L23 51 L23 28 L21 33 L14 31 Z" fill="#0f172a" />
					<rect x="26" y="25" width="12" height="3" rx="1" fill="#e2e8f0" />
					<text x="32" y="42" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">10</text>
				</>
			) : (
				<>
					{/* Front view jersey silhouette */}
					<path d="M22 19 L32 16 L42 19" fill="none" stroke="#92400e" strokeWidth="2" strokeLinecap="round" />
					<path d="M18 22 L25 18 L39 18 L46 22 L50 31 L43 33 L41 28 L41 51 L23 51 L23 28 L21 33 L14 31 Z" fill="#2236ff" />
					<circle cx="36.5" cy="27" r="2.2" fill="#facc15" />
					<rect x="26" y="34" width="12" height="3.5" rx="1" fill="#ffffff" opacity="0.9" />
				</>
			)}
		</svg>
	);
}

export function AddPieceTab() {
	const [subTab, setSubTab] = useState<SubTab>("stock");
	const [searchQuery, setSearchQuery] = useState("");
	const [catFilter, setCatFilter] = useState("all");

	// Wizard modal state
	const [wizardOpen, setWizardOpen] = useState(false);
	const [draft, setDraft] = useState<PieceDraft>(() => createBlankDraft());
	const [drafts, setDrafts] = useState<PieceDraft[]>([]);
	const [extraUrlInput, setExtraUrlInput] = useState("");
	const [savingPiece, setSavingPiece] = useState(false);
	const [wizardError, setWizardError] = useState<string | null>(null);
	const [wizardShaking, setWizardShaking] = useState(false);
	const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});
	const shakeTimerRef = useRef<number | null>(null);
	const [copiedAngle, setCopiedAngle] = useState<string | null>(null);
	const [showCustomShelfPrompts, setShowCustomShelfPrompts] = useState(false);
	const [aiSuggestBusy, setAiSuggestBusy] = useState(false);
	const [aiSuggestion, setAiSuggestion] = useState<{
		title: string;
		description: string;
		era: string;
		seoKeywords: string[];
		provider?: string;
	} | null>(null);
	const [aiSuggestError, setAiSuggestError] = useState<string | null>(null);

	// Catalog feedback & categories
	const [categories, setCategories] = useState<StoreCategory[]>(() =>
		DEFAULT_CATEGORIES.filter((c) => c.id !== "all"),
	);
	const [catalogItems, setCatalogItems] = useState<ReturnType<typeof listAllCatalogPieces>>([]);
	const [fsSlugs, setFsSlugs] = useState<Set<string>>(new Set());
	const [syncingStarter, setSyncingStarter] = useState(false);
	const [inventoryMsg, setInventoryMsg] = useState<string | null>(null);
	const [successSlug, setSuccessSlug] = useState<string | null>(null);

	// Gallery uploader state
	const [galleryTitle, setGalleryTitle] = useState("");
	const [galleryCaption, setGalleryCaption] = useState("");
	const [galleryImage, setGalleryImage] = useState("");
	const [gallerySaved, setGallerySaved] = useState(false);
	const [galleryError, setGalleryError] = useState<string | null>(null);
	const [uploadingLabel, setUploadingLabel] = useState<string | null>(null);

	const refreshInventoryAndGallery = useCallback(async () => {
		try {
			const fsPieces = await fetchSupabasePieces();
			setFsSlugs(
				new Set(
					fsPieces
						.filter((p: { hidden?: boolean; slug: string }) => !p.hidden)
						.map((p: { slug: string }) => p.slug),
				),
			);
			if (fsPieces.length > 0) {
				setFirestoreCatalogCache(fsPieces);
			}
		} catch {
			// Fallback to local list
		}
		setCatalogItems(listAllCatalogPieces());
	}, []);

	useEffect(() => {
		setCategories(loadStoreCategories().filter((c) => c.id !== "all"));
		setDrafts(loadDrafts());
		void refreshInventoryAndGallery();
		const onUpdate = () => setCatalogItems(listAllCatalogPieces());
		const syncCats = () => setCategories(loadStoreCategories().filter((c) => c.id !== "all"));
		window.addEventListener("victory:admin-update", onUpdate);
		window.addEventListener("victory:categories-update", syncCats);
		return () => {
			window.removeEventListener("victory:admin-update", onUpdate);
			window.removeEventListener("victory:categories-update", syncCats);
		};
	}, [refreshInventoryAndGallery]);

	useEffect(() => {
		if (!wizardOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setWizardOpen(false);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [wizardOpen]);

	const openNewWizard = () => {
		setDraft(createBlankDraft());
		setExtraUrlInput("");
		setWizardError(null);
		setWizardOpen(true);
	};

	const openEditWizard = (piece: ReturnType<typeof listAllCatalogPieces>[number]) => {
		const isPants = piece.category === "pants" || (piece.measures && "waist" in piece.measures);
		setDraft({
			draftId: `edit-${piece.slug}`,
			editingSlug: piece.slug,
			step: 1,
			updatedAt: Date.now(),
			title: piece.title,
			category: piece.category ?? "jersey",
			showOnRack: piece.showOnRack === true,
			customizable: piece.customizable === true && piece.category !== "gear" && piece.category !== "footwear",
			teamEligible:
				typeof piece.teamEligible === "boolean"
					? piece.teamEligible
					: (piece.category ?? "jersey") === "jersey",
			sold: piece.sold === true,
			colorways: Array.isArray(piece.colorways) ? piece.colorways : [],
			era: piece.era ?? "Match Issue",
			condition: piece.condition ?? "✨ Brand New / Fresh Drop",
			size: piece.size ?? "L",
			pitToPit: piece.measures && "pit_to_pit" in piece.measures ? piece.measures.pit_to_pit : "",
			length: piece.measures && "length" in piece.measures ? piece.measures.length : "",
			waist: isPants && piece.measures && "waist" in piece.measures ? piece.measures.waist : "",
			inseam: isPants && piece.measures && "inseam" in piece.measures ? piece.measures.inseam : "",
			price: String(piece.price),
			stockCount: String(
				piece.sold === true
					? 0
					: typeof piece.stockCount === "number"
						? Math.max(0, Math.floor(piece.stockCount))
						: 10,
			),
			description: piece.description ?? piece.title,
			frontPhoto: (piece.photos?.[0] && piece.photos[0].trim()) || "/catalog/racing-stripe-football-jersey-front.webp",
			sidePhoto: piece.photos?.[1] ?? "",
			backPhoto: piece.photos?.[2] ?? "",
			extraPhotos: (piece.photos ?? []).slice(3),
		});
		setExtraUrlInput("");
		setWizardError(null);
		setAiSuggestion(null);
		setAiSuggestError(null);
		setWizardOpen(true);
	};

	const openSavedDraft = (saved: PieceDraft) => {
		setDraft({
			...saved,
			teamEligible:
				typeof saved.teamEligible === "boolean"
					? saved.teamEligible
					: saved.category === "jersey",
			step: Math.max(1, Math.min(9, saved.step || 1)) as WizardStep,
		});
		setExtraUrlInput("");
		setWizardError(null);
		setWizardOpen(true);
	};

	const saveCurrentDraft = () => {
		const entry: PieceDraft = { ...draft, updatedAt: Date.now() };
		const next = [entry, ...drafts.filter((d) => d.draftId !== entry.draftId)];
		setDrafts(next);
		persistDrafts(next);
		setWizardOpen(false);
		setSubTab("drafts");
		setInventoryMsg(`Saved "${entry.title.trim() || "Untitled Draft"}" to Drafts.`);
	};

	const discardCurrentDraft = () => {
		const next = drafts.filter((d) => d.draftId !== draft.draftId);
		if (next.length !== drafts.length) {
			setDrafts(next);
			persistDrafts(next);
		}
		setWizardOpen(false);
		setWizardError(null);
	};

	const deleteDraft = (draftId: string) => {
		const next = drafts.filter((d) => d.draftId !== draftId);
		setDrafts(next);
		persistDrafts(next);
	};

	const clearWizardError = () => {
		setWizardError(null);
		setInvalidFields({});
	};

	const triggerWizardShake = (msg: string, fields: Record<string, boolean> = {}) => {
		setWizardError(msg);
		setInvalidFields(fields);
		setWizardShaking(false);
		if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
		window.requestAnimationFrame(() => {
			setWizardShaking(true);
			shakeTimerRef.current = window.setTimeout(() => setWizardShaking(false), 460);
		});
	};

	const copyPromptFor = (
		angle: "front" | "side" | "back" | "extra" | "shoe_main" | "shoe_detail" | "product_main",
	) => {
		const prompt = getAnglePrompt(angle, draft.title, draft.category);
		try {
			void navigator.clipboard.writeText(prompt);
		} catch {
			// clipboard fallback
		}
		setCopiedAngle(angle);
		window.setTimeout(() => setCopiedAngle((cur) => (cur === angle ? null : cur)), 2000);
	};

	const renderPromptBox = (
		angle: "front" | "side" | "back" | "extra" | "shoe_main" | "shoe_detail" | "product_main",
		label: string,
	) => {
		const promptText = getAnglePrompt(angle, draft.title, draft.category);
		return (
			<div className="ad-prompt-box">
				<div className="ad-prompt-head">
					<strong>✨ {label}</strong>
					<button
						type="button"
						className="ad-button ad-button-sm"
						data-kind="quiet"
						onClick={() => copyPromptFor(angle)}
					>
						{copiedAngle === angle ? "Copied ✓" : "Copy Prompt"}
					</button>
				</div>
				<pre className="ad-prompt-text">{promptText}</pre>
			</div>
		);
	};

	const handleSingleUpload = async (
		file: File | undefined,
		setter: (value: string) => void,
		folder: "pieces" | "gallery" = "pieces",
	) => {
		if (!file) return;
		setWizardError(null);
		setGalleryError(null);
		setUploadingLabel(`Optimizing ${file.name}...`);
		try {
			const dataUrl = await compressImageFile(file);
			try {
				const publicUrl = await uploadMediaToFirebase(file, folder);
				setter(publicUrl);
				return;
			} catch {
				setter(dataUrl);
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Upload failed";
			if (folder === "gallery") setGalleryError(msg);
			else setWizardError(msg);
		} finally {
			setUploadingLabel(null);
		}
	};

	const handleMultiUpload = async (files: FileList | null) => {
		if (!files || files.length === 0) return;
		setWizardError(null);
		setUploadingLabel("Uploading extra gallery photos...");
		try {
			const urls: string[] = [];
			for (const file of Array.from(files).slice(0, 6)) {
				try {
					urls.push(await uploadMediaToFirebase(file, "pieces"));
				} catch {
					urls.push(await compressImageFile(file));
				}
			}
			setDraft((prev) => ({
				...prev,
				extraPhotos: [...prev.extraPhotos, ...urls].slice(0, 5),
			}));
		} catch (err) {
			setWizardError(err instanceof Error ? err.message : "Upload failed");
		} finally {
			setUploadingLabel(null);
		}
	};

	const [showPublishConfirm, setShowPublishConfirm] = useState(false);

	const handlePublishWizard = async (forceSkip = false) => {
		const title = draft.title.trim();
		const front = draft.frontPhoto.trim();

		if (!forceSkip && (!title || !front)) {
			triggerWizardShake(
				!title && !front
					? "Missing required fields: enter a Title and add a main Photo (or choose Skip with Defaults)."
					: !title
						? "Please enter a Title before publishing."
						: "Please add a main/front Photo before publishing.",
				{ title: !title, frontPhoto: !front },
			);
			setShowPublishConfirm(true);
			return;
		}

		setWizardError(null);
		setShowPublishConfirm(false);
		setSavingPiece(true);

		const finalTitle = title || "Vintage Match Jersey";
		const finalFront = front || "/catalog/racing-stripe-football-jersey-front.webp";

		const isEdit = Boolean(draft.editingSlug);
		const slug =
			draft.editingSlug ||
			finalTitle
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, "-")
				.replace(/^-|-$/g, "") ||
			`piece-${Date.now().toString(36)}`;
		const numPrice = Math.max(0, Math.round(Number(draft.price) || 120000));
		const publishFlow = getCategoryFlow(draft.category);
		const allowRack = draft.showOnRack && publishFlow !== "footwear";
		const allowCustomizable = draft.customizable && publishFlow === "jersey";
		const allowTeamEligible = draft.teamEligible && publishFlow === "jersey";
		const side = draft.sidePhoto.trim() || finalFront;
		const back = draft.backPhoto.trim();
		const cleanedColorways =
			publishFlow === "footwear"
				? draft.colorways
						.map((c, idx) => ({
							id: c.id || `cw-${idx + 1}`,
							label: c.label.trim() || `Colorway ${idx + 1}`,
							swatch: c.swatch || "#111111",
							image: c.image.trim() || finalFront,
						}))
						.filter((c) => c.label)
				: undefined;
		const orderedPhotos = [
			finalFront,
			side,
			...(back ? [back] : []),
			...draft.extraPhotos.map((u) => u.trim()).filter(Boolean),
		].slice(0, 8);

		const numStock = Math.max(0, Math.floor(Number(draft.stockCount)));
		const resolvedStock = Number.isFinite(numStock) ? numStock : 10;
		const resolvedSold = draft.sold === true || resolvedStock === 0;

		const payload: CustomPieceInput = {
			slug,
			title: finalTitle,
			category: draft.category,
			showOnRack: allowRack,
			customizable: allowCustomizable,
			teamEligible: allowTeamEligible,
			...(cleanedColorways && cleanedColorways.length > 0 ? { colorways: cleanedColorways } : {}),
			hidden: false,
			era: draft.era.trim() || "Match Issue",
			condition: draft.condition.trim() || "New",
			size: draft.size.trim() || "L",
			pitToPit: draft.pitToPit.trim(),
			length: draft.length.trim(),
			waist: draft.category === "pants" ? draft.waist.trim() : undefined,
			inseam: draft.category === "pants" ? draft.inseam.trim() : undefined,
			price: numPrice,
			stockCount: resolvedSold ? 0 : resolvedStock,
			sold: resolvedSold,
			description: draft.description.trim() || finalTitle,
			photoUrl: finalFront,
			photos: orderedPhotos,
		};

		try {
			await upsertSupabasePiece(payload, 1);
			if (isEdit) {
				await updatePieceOverride(slug, {
					hidden: false,
					title: payload.title,
					category: payload.category,
					price: payload.price,
					stockCount: payload.stockCount,
					size: payload.size,
					era: payload.era,
					condition: payload.condition,
					showOnRack: payload.showOnRack,
					customizable: payload.customizable,
					teamEligible: payload.teamEligible,
					sold: payload.sold,
					...(cleanedColorways ? { colorways: cleanedColorways } : {}),
					description: payload.description,
					photos: payload.photos,
				});
			} else {
				await addDevPiece(payload);
			}
			// Remove from drafts if published from a saved draft
			const remainingDrafts = drafts.filter((d) => d.draftId !== draft.draftId);
			if (remainingDrafts.length !== drafts.length) {
				setDrafts(remainingDrafts);
				persistDrafts(remainingDrafts);
			}
			await refreshInventoryAndGallery();
			setSuccessSlug(slug);
			setInventoryMsg(
				isEdit ? `Saved changes to "${payload.title}"!` : `"${payload.title}" is now live in the catalog!`,
			);
			setWizardOpen(false);
			setSubTab("stock");
		} catch (err) {
			setWizardError(err instanceof Error ? err.message : "Could not save piece to Store Database.");
		} finally {
			setSavingPiece(false);
		}
	};

	const handleToggleSold = async (piece: ReturnType<typeof listAllCatalogPieces>[number]) => {
		const nextSold = !piece.sold;
		setInventoryMsg(null);
		try {
			if (fsSlugs.has(piece.slug)) {
				await toggleSupabasePieceSold(piece.slug, nextSold);
			} else {
				const starter = starterPiecesAsInputs().find((s) => s.slug === piece.slug);
				if (starter) {
					await upsertSupabasePiece({ ...starter, sold: nextSold }, 20);
				}
			}
			await updatePieceOverride(piece.slug, { sold: nextSold });
			await refreshInventoryAndGallery();
		} catch (err) {
			setInventoryMsg(err instanceof Error ? err.message : "Could not update piece status.");
		}
	};

	const handleAdjustStock = async (
		piece: ReturnType<typeof listAllCatalogPieces>[number],
		delta: number,
	) => {
		const current =
			piece.sold === true ? 0 : typeof piece.stockCount === "number" ? piece.stockCount : 10;
		const nextStock = Math.max(0, current + delta);
		const nextSold = nextStock === 0;
		setInventoryMsg(null);
		try {
			if (fsSlugs.has(piece.slug)) {
				await updateSupabasePieceStock(piece.slug, nextStock, nextSold);
			} else {
				const starter = starterPiecesAsInputs().find((s) => s.slug === piece.slug);
				if (starter) {
					await upsertSupabasePiece({ ...starter, stockCount: nextStock, sold: nextSold }, 20);
				}
			}
			await updatePieceOverride(piece.slug, { stockCount: nextStock, sold: nextSold });
			await refreshInventoryAndGallery();
		} catch (err) {
			setInventoryMsg(err instanceof Error ? err.message : "Could not update stock count.");
		}
	};

	const handleRequestAiSuggestion = async () => {
		setAiSuggestBusy(true);
		setAiSuggestError(null);
		setAiSuggestion(null);
		try {
			const res = await fetch("/api/admin/suggest-product", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					title: draft.title,
					category: draft.category,
					era: draft.era,
					size: draft.size,
					price: draft.price,
					description: draft.description,
					imageUrl: draft.frontPhoto,
				}),
			});
			const data = (await res.json().catch(() => ({}))) as {
				title?: string;
				description?: string;
				era?: string;
				seoKeywords?: string[];
				provider?: string;
				error?: string;
			};
			if (!res.ok || !data.title) {
				setAiSuggestError(data.error || "Could not generate AI suggestion right now. Skip to keep your own.");
				return;
			}
			setAiSuggestion({
				title: data.title,
				description: data.description || "",
				era: data.era || draft.era || "Match Issue",
				seoKeywords: Array.isArray(data.seoKeywords) ? data.seoKeywords : [],
				provider: data.provider,
			});
		} catch (err) {
			setAiSuggestError(
				err instanceof Error ? err.message : "Network error generating AI suggestion.",
			);
		} finally {
			setAiSuggestBusy(false);
		}
	};

	const handleToggleRack = async (piece: ReturnType<typeof listAllCatalogPieces>[number]) => {
		const nextRack = piece.showOnRack === false;
		setInventoryMsg(null);
		try {
			if (fsSlugs.has(piece.slug)) {
				await toggleSupabasePieceRack(piece.slug, nextRack);
			} else {
				const starter = starterPiecesAsInputs().find((s) => s.slug === piece.slug);
				if (starter) {
					await upsertSupabasePiece({ ...starter, showOnRack: nextRack }, 20);
				}
			}
			await updatePieceOverride(piece.slug, { showOnRack: nextRack });
			await refreshInventoryAndGallery();
		} catch (err) {
			setInventoryMsg(err instanceof Error ? err.message : "Could not update placement.");
		}
	};

	const handleToggleTeamEligible = async (
		piece: ReturnType<typeof listAllCatalogPieces>[number],
	) => {
		const currentlyOn = piece.teamEligible ?? (piece.category === "jersey");
		const nextTeam = !currentlyOn;
		setInventoryMsg(null);
		try {
			if (fsSlugs.has(piece.slug)) {
				await toggleSupabasePieceTeamEligible(piece.slug, nextTeam);
			} else {
				const starter = starterPiecesAsInputs().find((s) => s.slug === piece.slug);
				if (starter) {
					await upsertSupabasePiece({ ...starter, teamEligible: nextTeam }, 20);
				}
			}
			await updatePieceOverride(piece.slug, { teamEligible: nextTeam });
			await refreshInventoryAndGallery();
		} catch (err) {
			setInventoryMsg(err instanceof Error ? err.message : "Could not update team eligibility.");
		}
	};

	const handleDelete = async (slug: string, pieceTitle: string) => {
		const ok = window.confirm(`Remove "${pieceTitle}" from the store catalog?`);
		if (!ok) return;
		setInventoryMsg(null);
		try {
			const starter = starterPiecesAsInputs().find((s) => s.slug === slug);
			if (starter) {
				await hideSupabasePiece(slug, starter);
			} else if (fsSlugs.has(slug)) {
				await deleteSupabasePiece(slug);
			}
			await removeCustomPiece(slug);
			await updatePieceOverride(slug, { hidden: true });
			await refreshInventoryAndGallery();
			setInventoryMsg(`"${pieceTitle}" has been removed from the live catalog.`);
		} catch (err) {
			setInventoryMsg(err instanceof Error ? err.message : "Could not remove piece.");
		}
	};

	const handleSyncStarter = async () => {
		setSyncingStarter(true);
		setInventoryMsg(null);
		try {
			const starters = starterPiecesAsInputs();
			for (let i = 0; i < starters.length; i += 1) {
				const item = starters[i];
				if (!item) continue;
				if (!fsSlugs.has(item.slug)) {
					await upsertSupabasePiece(item, (i + 1) * 10);
				}
			}
			await refreshInventoryAndGallery();
			setInventoryMsg("Starter catalog synced to Store Database.");
		} catch (err) {
			setInventoryMsg(err instanceof Error ? err.message : "Could not sync starter catalog.");
		} finally {
			setSyncingStarter(false);
		}
	};

	const handleAddGalleryPhoto = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!galleryTitle.trim() || !galleryImage.trim()) return;
		setGalleryError(null);
		const photo = {
			id: `gal-${Date.now()}`,
			title: galleryTitle.trim(),
			caption: galleryCaption.trim() || "Inside Victory Sports",
			src: galleryImage.trim(),
			area: "Showroom Upload",
		};
		try {
			await addSupabaseGalleryPhoto(photo);
			try {
				const raw = window.localStorage.getItem(GALLERY_STORAGE_KEY);
				const existing = raw ? JSON.parse(raw) : [];
				const next = [photo, ...(Array.isArray(existing) ? existing : [])];
				window.localStorage.setItem(GALLERY_STORAGE_KEY, JSON.stringify(next));
			} catch {}
			setGallerySaved(true);
			setGalleryTitle("");
			setGalleryCaption("");
			setGalleryImage("");
			window.dispatchEvent(new Event("victory:admin-update"));
		} catch (err) {
			setGalleryError(err instanceof Error ? err.message : "Could not save gallery media to Store Database.");
		}
	};

	const filteredItems = catalogItems.filter((item) => {
		const matchCat = catFilter === "all" || item.category === catFilter;
		const q = searchQuery.trim().toLowerCase();
		const matchText =
			!q ||
			item.title.toLowerCase().includes(q) ||
			(item.category || "").toLowerCase().includes(q) ||
			(item.size || "").toLowerCase().includes(q);
		return matchCat && matchText;
	});

	const flow = getCategoryFlow(draft.category);
	const isJerseyFlow = flow === "jersey";
	const isFootwearFlow = flow === "footwear";
	const isCustomFlow = flow === "custom";
	const supportsRack = !isFootwearFlow;
	const supportsTeamAndCustom = isJerseyFlow;

	const flowLabel = isFootwearFlow
		? "Footwear Flow"
		: isJerseyFlow
			? "Jersey / Shirt Flow"
			: `${categories.find((c) => c.id === draft.category)?.label || draft.category} Flow`;

	const stepLabels: Array<{ id: WizardStep; title: string }> = isJerseyFlow
		? [
				{ id: 1, title: "Title & Category" },
				{ id: 2, title: "Price, Stock & Priority" },
				{ id: 3, title: "Size, Era & Measurements" },
				{ id: 4, title: "Placement & Notes" },
				{ id: 5, title: "Front Profile & Prompt" },
				{ id: 6, title: "Side Profile & Prompt" },
				{ id: 7, title: "Back Profile & Prompt" },
				{ id: 8, title: "Extra Details & Prompt" },
				{ id: 9, title: "Review & Publish" },
			]
		: isFootwearFlow
			? [
					{ id: 1, title: "Title & Category" },
					{ id: 2, title: "Price, Stock & Priority" },
					{ id: 3, title: "Shoe Sizes & Colorways" },
					{ id: 4, title: "Edition & Description" },
					{ id: 5, title: "Main Boot Photo & Prompt" },
					{ id: 6, title: "Sole / Extra Angles" },
					{ id: 7, title: "Review & Publish" },
				]
			: [
					{ id: 1, title: "Title & Category" },
					{ id: 2, title: "Price, Stock & Priority" },
					{ id: 3, title: "Size / Spec & Style" },
					{ id: 4, title: "Shelf Toggle & Notes" },
					{ id: 5, title: "Main Photo & Prompts" },
					{ id: 6, title: draft.showOnRack ? "Side Shelf Photo & Prompt" : "Extra Angles" },
					{ id: 7, title: "Review & Publish" },
				];
	const totalSteps = stepLabels.length;

	const validateAndAdvance = () => {
		const step = draft.step;
		if (step === 1) {
			if (!draft.title.trim()) {
				triggerWizardShake("Please enter a product title before continuing.", { title: true });
				return;
			}
		} else if (step === 2) {
			const priceNum = Number(draft.price);
			const stockNum = Number(draft.stockCount);
			const badPrice = !draft.price.trim() || !Number.isFinite(priceNum) || priceNum <= 0;
			const badStock = draft.stockCount.trim() === "" || !Number.isFinite(stockNum) || stockNum < 0;
			if (badPrice || badStock) {
				triggerWizardShake(
					badPrice && badStock
						? "Enter a valid price (UGX) and stock quantity."
						: badPrice
							? "Enter a price greater than 0 UGX."
							: "Enter a valid stock quantity (0 or more).",
					{ price: badPrice, stockCount: badStock },
				);
				return;
			}
		} else if (step === 5 && !draft.frontPhoto.trim()) {
			triggerWizardShake(
				isJerseyFlow
					? "Upload or paste the Front Profile photo (or tap Skip to add it later)."
					: "Upload or paste the main product photo (or tap Skip to add it later).",
				{ frontPhoto: true },
			);
			return;
		}
		clearWizardError();
		setDraft((p) => ({
			...p,
			step: Math.min(totalSteps, p.step + 1) as WizardStep,
		}));
	};

	return (
		<>
			<div className="ad-card">
				<div className="ad-row ad-between" style={{ gap: 12, marginBottom: 14 }}>
					<div>
						<h2 style={{ margin: 0 }}>Inventory &amp; Merchandising</h2>
						<p className="ad-hint" style={{ margin: "4px 0 0" }}>
							Launch guided stock onboarding, resume drafts, or manage live rack visibility.
						</p>
					</div>
					<div className="ad-row" style={{ gap: 8 }}>
						<button type="button" className="ad-button" onClick={openNewWizard}>
							+ Add New Stock
						</button>
						<button
							type="button"
							className="ad-button ad-button-sm"
							data-kind="quiet"
							disabled={syncingStarter}
							onClick={() => void handleSyncStarter()}
						>
							{syncingStarter ? "Syncing..." : "Sync Starter Stock"}
						</button>
					</div>
				</div>

				<div className="ad-subtabs" role="tablist" aria-label="Stock workspace views">
					<button
						type="button"
						role="tab"
						aria-selected={subTab === "stock"}
						className="ad-subtab"
						onClick={() => setSubTab("stock")}
					>
						Live Stock ({catalogItems.length})
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={subTab === "drafts"}
						className="ad-subtab"
						onClick={() => setSubTab("drafts")}
					>
						Drafts ({drafts.length})
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={subTab === "gallery"}
						className="ad-subtab"
						onClick={() => setSubTab("gallery")}
					>
						Showroom Gallery
					</button>
				</div>

				{inventoryMsg ? (
					<div className="ad-status" data-tone="good" style={{ marginTop: 14 }}>
						{inventoryMsg}{" "}
						{successSlug ? (
							<>
								<a href={`/piece/${successSlug}`} target="_blank" rel="noreferrer">
									View Item ↗
								</a>
								{" · "}
								<a href="/collections/all" target="_blank" rel="noreferrer">
									Catalog ↗
								</a>
							</>
						) : null}
					</div>
				) : null}
			</div>

			{subTab === "stock" ? (
				<div className="ad-card">
					<div className="ad-row" style={{ gap: 10, marginBottom: 14 }}>
						<input
							type="search"
							className="ad-input"
							style={{ flex: 2, minWidth: 180 }}
							placeholder="Search items by title, category, or size..."
							value={searchQuery}
							onChange={(e) => setSearchQuery(e.target.value)}
						/>
						<select
							aria-label="Filter stock by category"
							className="ad-select"
							style={{ flex: 1, minWidth: 150 }}
							value={catFilter}
							onChange={(e) => setCatFilter(e.target.value)}
						>
							<option value="all">All Categories</option>
							{categories.map((c) => (
								<option key={c.id} value={c.id}>
									{c.label}
								</option>
							))}
						</select>
					</div>

					{filteredItems.length === 0 ? (
						<div className="ad-empty">
							No stock items match your filter. Click <strong>+ Add New Stock</strong> to onboard one.
						</div>
					) : (
						<ul className="ad-orders">
							{filteredItems.map((item) => {
								const thumb = (item.photos?.[0] && item.photos[0].trim()) || "/catalog/racing-stripe-football-jersey-front.webp";
								const canRack = item.category !== "gear" && item.category !== "footwear";
								const onRack = canRack && item.showOnRack === true;
								return (
									<li key={item.slug} className="ad-order" style={{ alignItems: "center" }}>
										<div className="ad-row" style={{ gap: 12, flex: 1 }}>
											<img
												src={thumb}
												alt=""
												onError={(e) => {
													e.currentTarget.onerror = null;
													e.currentTarget.src = "/catalog/racing-stripe-football-jersey-front.webp";
												}}
												style={{
													width: 48,
													height: 48,
													objectFit: "contain",
													borderRadius: 8,
													background: "var(--ad-soft)",
												}}
											/>
											<div>
												<p className="ad-order-title">
													<strong>{item.title}</strong> · {money(item.price, UGX)}
												</p>
												<p className="ad-small">
													{item.size} · {item.category} · {onRack ? "Home Rack + All" : "All Products Only"} ·{" "}
													{item.customizable === true && canRack ? "Customizable · " : ""}
													{(item.teamEligible ?? (item.category === "jersey")) && canRack ? "Team Ready · " : ""}
													{(() => {
														const qty =
															item.sold === true
																? 0
																: typeof item.stockCount === "number"
																	? item.stockCount
																	: 10;
														const toneColor =
															qty === 0 ? "#dc2626" : qty <= 3 ? "#d97706" : "#059669";
														return (
															<span style={{ color: toneColor, fontWeight: 700 }}>
																{qty === 0 ? "OUT OF STOCK" : `${qty} in stock`} ·{" "}
															</span>
														);
													})()}
													{item.condition ? (
														<span style={{ color: "var(--ad-accent)", fontWeight: 700 }}>
															{item.condition} ·{" "}
														</span>
													) : null}
													{fsSlugs.has(item.slug) ? "Database" : "Starter"}
												</p>
											</div>
										</div>
										<div className="ad-order-actions">
											<div
												className="ad-row"
												style={{
													gap: 4,
													alignItems: "center",
													border: "1px solid var(--ad-line)",
													borderRadius: 999,
													padding: "2px 6px",
													background: "#ffffff",
												}}
												aria-label={`Adjust stock for ${item.title}`}
											>
												<button
													type="button"
													className="ad-button ad-button-sm"
													data-kind="quiet"
													style={{ minWidth: 24, height: 24, padding: "0 6px" }}
													aria-label={`Decrease stock for ${item.title}`}
													onClick={() => void handleAdjustStock(item, -1)}
												>
													−
												</button>
												<span
													style={{
														minWidth: 24,
														textAlign: "center",
														fontSize: 12,
														fontWeight: 800,
														fontVariantNumeric: "tabular-nums",
													}}
												>
													{item.sold === true ? 0 : (item.stockCount ?? 10)}
												</span>
												<button
													type="button"
													className="ad-button ad-button-sm"
													data-kind="quiet"
													style={{ minWidth: 24, height: 24, padding: "0 6px" }}
													aria-label={`Increase stock for ${item.title}`}
													onClick={() => void handleAdjustStock(item, 1)}
												>
													+
												</button>
											</div>
											{canRack ? (
												<>
													<button
														type="button"
														className="ad-button ad-button-sm"
														data-kind="quiet"
														onClick={() => void handleToggleRack(item)}
													>
														{onRack ? "Remove from Rack" : "Add to Rack"}
													</button>
													<button
														type="button"
														className="ad-button ad-button-sm"
														data-kind={(item.teamEligible ?? (item.category === "jersey")) ? undefined : "quiet"}
														onClick={() => void handleToggleTeamEligible(item)}
													>
														{(item.teamEligible ?? (item.category === "jersey")) ? "Team: On" : "Team: Off"}
													</button>
												</>
											) : null}
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind={item.sold ? undefined : "quiet"}
												onClick={() => void handleToggleSold(item)}
											>
												{item.sold ? "Mark Available" : "Mark Sold"}
											</button>
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind="quiet"
												onClick={() => openEditWizard(item)}
											>
												Edit
											</button>
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind="danger"
												onClick={() => void handleDelete(item.slug, item.title)}
											>
												Remove
											</button>
										</div>
									</li>
								);
							})}
						</ul>
					)}
				</div>
			) : null}

			{subTab === "drafts" ? (
				<div className="ad-card">
					<div className="ad-row ad-between" style={{ marginBottom: 10 }}>
						<h2 style={{ margin: 0 }}>Saved Drafts ({drafts.length})</h2>
						<button type="button" className="ad-button ad-button-sm" onClick={openNewWizard}>
							+ Start New Draft
						</button>
					</div>
					<p className="ad-hint">
						Drafts stay saved in this browser until you publish them to the live store or discard them.
					</p>
					{drafts.length === 0 ? (
						<div className="ad-empty">
							No saved drafts yet. Start adding a stock item and click <strong>Save Draft</strong> anytime.
						</div>
					) : (
						<ul className="ad-orders">
							{drafts.map((d) => (
								<li key={d.draftId} className="ad-order" style={{ alignItems: "center" }}>
									<div className="ad-row" style={{ gap: 12, flex: 1 }}>
										{d.frontPhoto ? (
											<img
												src={d.frontPhoto}
												alt=""
												onError={(e) => {
													e.currentTarget.onerror = null;
													e.currentTarget.src = "/catalog/racing-stripe-football-jersey-front.webp";
												}}
												style={{
													width: 44,
													height: 44,
													objectFit: "contain",
													borderRadius: 8,
													background: "var(--ad-soft)",
												}}
											/>
										) : (
											<div
												style={{
													width: 44,
													height: 44,
													borderRadius: 8,
													background: "var(--ad-soft)",
													display: "grid",
													placeItems: "center",
													fontSize: 11,
													fontWeight: 700,
													color: "var(--ad-muted)",
												}}
											>
												Step {d.step}
											</div>
										)}
										<div>
											<p className="ad-order-title">
												<strong>{d.title.trim() || "Untitled Item"}</strong> · UGX{" "}
												{Number(d.price || 0).toLocaleString("en-US")}
											</p>
											<p className="ad-small">
												{d.category} · Step {d.step} · Saved{" "}
												{new Date(d.updatedAt).toLocaleDateString()}
											</p>
										</div>
									</div>
									<div className="ad-order-actions">
										<button
											type="button"
											className="ad-button ad-button-sm"
											onClick={() => openSavedDraft(d)}
										>
											Resume
										</button>
										<button
											type="button"
											className="ad-button ad-button-sm"
											data-kind="danger"
											onClick={() => deleteDraft(d.draftId)}
										>
											Delete
										</button>
									</div>
								</li>
							))}
						</ul>
					)}
				</div>
			) : null}

			{subTab === "gallery" ? (
				<div className="ad-card">
					<h2>Add Showroom Gallery Photo</h2>
					<p>Add showroom drop photos directly to /gallery.</p>
					{galleryError ? (
						<div className="ad-status" data-tone="bad" role="alert" style={{ marginBottom: 12 }}>
							{galleryError}
						</div>
					) : null}
					{gallerySaved ? (
						<div className="ad-status" data-tone="good" style={{ marginBottom: 12 }}>
							Added to Store Gallery!{" "}
							<a href="/gallery" target="_blank" rel="noreferrer">
								View Gallery ↗
							</a>
						</div>
					) : null}
					<form onSubmit={(e) => void handleAddGalleryPhoto(e)} style={{ display: "grid", gap: 12 }}>
						<div className="ad-row" style={{ gap: 12 }}>
							<div className="ad-field" style={{ flex: 1, margin: 0 }}>
								<label htmlFor="gal-title">Photo Title</label>
								<input
									id="gal-title"
									className="ad-input"
									required
									placeholder="e.g. Match Kit Wall or Friday Drop"
									value={galleryTitle}
									onChange={(e) => setGalleryTitle(e.target.value)}
								/>
							</div>
							<div className="ad-field" style={{ flex: 1, margin: 0 }}>
								<label htmlFor="gal-caption">Short Caption</label>
								<input
									id="gal-caption"
									className="ad-input"
									placeholder="Latest arrivals at Shop A2-144"
									value={galleryCaption}
									onChange={(e) => setGalleryCaption(e.target.value)}
								/>
							</div>
						</div>
						<div className="ad-row" style={{ gap: 8 }}>
							<input
								className="ad-input"
								style={{ flex: 1 }}
								type="text"
								placeholder="Paste image URL or upload photo..."
								value={galleryImage}
								onChange={(e) => setGalleryImage(e.target.value)}
							/>
							<input
								type="file"
								accept="image/*"
								aria-label="Upload gallery photo"
								onChange={(e) =>
									void handleSingleUpload(e.target.files?.[0], setGalleryImage, "gallery")
								}
							/>
							<button type="submit" className="ad-button" disabled={Boolean(uploadingLabel)}>
								Add Photo to Gallery
							</button>
						</div>
					</form>
				</div>
			) : null}

			{/* Blurred Step-by-Step Stock Onboarding Wizard Modal */}
			{wizardOpen ? (
				<div
					className="ad-modal-backdrop"
					role="presentation"
					onClick={(e) => {
						if (e.target === e.currentTarget) setWizardOpen(false);
					}}
				>
					<div
						className={`ad-modal${wizardShaking ? " ad-shake" : ""}`}
						role="dialog"
						aria-modal="true"
						aria-label={draft.editingSlug ? "Edit stock item" : "Add new stock item"}
					>
						<div className="ad-modal-head">
							<div>
								<strong style={{ fontSize: 16 }}>
									{draft.editingSlug ? `Edit: ${draft.title || draft.editingSlug}` : "Add New Stock Item"}
									<span className="ad-flow-badge">{flowLabel}</span>
								</strong>
								<div className="ad-small">
									Step {draft.step} of {totalSteps} · {stepLabels[draft.step - 1]?.title}
								</div>
							</div>
							<button
								type="button"
								className="ad-button ad-button-sm"
								data-kind="quiet"
								onClick={() => setWizardOpen(false)}
							>
								Close ✕
							</button>
						</div>

						<div className="ad-modal-progress-wrap">
							<span className="ad-small" style={{ fontWeight: 700, color: "var(--ad-ink)" }}>
								{stepLabels[draft.step - 1]?.title}
							</span>
							<div className="ad-modal-dots" role="tablist" aria-label="Onboarding steps">
								{stepLabels.map((s) => (
									<button
										key={s.id}
										type="button"
										className="ad-modal-dot"
										aria-label={`Step ${s.id}: ${s.title}`}
										data-active={draft.step === s.id ? "true" : undefined}
										data-done={draft.step > s.id ? "true" : undefined}
										onClick={() => setDraft((p) => ({ ...p, step: s.id }))}
									/>
								))}
							</div>
						</div>

						<div key={`${draft.category}-${draft.step}`} className="ad-modal-body">
							{uploadingLabel ? (
								<div className="ad-status" role="status" style={{ margin: 0 }}>
									{uploadingLabel}
								</div>
							) : null}
							{wizardError ? (
								<div className="ad-status" data-tone="bad" role="alert" style={{ margin: 0, display: "grid", gap: 8 }}>
									<span>{wizardError}</span>
									{showPublishConfirm ? (
										<div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind="quiet"
												onClick={() => {
													setShowPublishConfirm(false);
													setDraft((p) => ({ ...p, step: !draft.title.trim() ? 1 : 5 }));
												}}
											>
												← Fill In Missing Fields
											</button>
											<button
												type="button"
												className="ad-button ad-button-sm"
												onClick={() => void handlePublishWizard(true)}
											>
												Skip &amp; Publish with Defaults ✓
											</button>
										</div>
									) : null}
								</div>
							) : null}

							{/* STEP 1: Title & Category (Short, zero-scroll popup) */}
							{draft.step === 1 ? (
								<>
									<div className="ad-field" style={{ margin: 0 }}>
										<div className="ad-row ad-between" style={{ gap: 8, marginBottom: 4 }}>
											<label htmlFor="wiz-title" style={{ margin: 0 }}>Piece Title *</label>
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind="quiet"
												disabled={aiSuggestBusy}
												onClick={() => void handleRequestAiSuggestion()}
											>
												{aiSuggestBusy ? "Analyzing..." : "✨ AI Suggest"}
											</button>
										</div>
										<input
											id="wiz-title"
											className={`ad-input${invalidFields.title ? " is-error" : ""}`}
											placeholder={
												isFootwearFlow
													? "e.g. Cobalt Air Runner"
													: isJerseyFlow
														? "e.g. Crimson Classic Match Jersey"
														: "e.g. Match Pro Helmet / Body Hug"
											}
											value={draft.title}
											onChange={(e) => {
												setDraft((p) => ({ ...p, title: e.target.value }));
												if (invalidFields.title) clearWizardError();
											}}
										/>
									</div>

									{aiSuggestError ? (
										<div className="ad-status" data-tone="bad" role="alert" style={{ margin: 0 }}>
											{aiSuggestError}
										</div>
									) : null}

									{aiSuggestion ? (
										<div
											className="ad-photo-slot"
											style={{
												background: "#eef2ff",
												borderColor: "#c7d2fe",
												gap: 6,
											}}
										>
											<div className="ad-row ad-between" style={{ gap: 8 }}>
												<strong style={{ fontSize: 12.5, color: "#1e3a8a" }}>
													✨ AI Suggested ({aiSuggestion.provider === "openrouter" ? "OpenRouter" : "Gemini"})
												</strong>
												<div className="ad-row" style={{ gap: 6 }}>
													<button
														type="button"
														className="ad-button ad-button-sm"
														onClick={() => {
															setDraft((p) => ({
																...p,
																title: aiSuggestion.title,
																description: aiSuggestion.description || p.description,
																era: aiSuggestion.era || p.era,
															}));
															setAiSuggestion(null);
														}}
													>
														Use
													</button>
													<button
														type="button"
														className="ad-button ad-button-sm"
														data-kind="quiet"
														onClick={() => setAiSuggestion(null)}
													>
														Skip
													</button>
												</div>
											</div>
											<div style={{ fontSize: 13.5, fontWeight: 800, color: "#0f172a" }}>
												{aiSuggestion.title}
											</div>
										</div>
									) : null}

									<div className="ad-field" style={{ margin: 0 }}>
										<label htmlFor="wiz-cat">Category</label>
										<select
											id="wiz-cat"
											className="ad-select"
											value={draft.category}
											onChange={(e) => {
												const nextCat = e.target.value;
												const nextFlow = getCategoryFlow(nextCat);
												setDraft((p) => ({
													...p,
													category: nextCat,
													step: Math.min(p.step, nextFlow === "jersey" ? 9 : 7) as WizardStep,
													showOnRack: nextFlow === "footwear" ? false : p.showOnRack,
													customizable: nextFlow === "jersey" ? p.customizable : false,
													teamEligible: nextFlow === "jersey" ? (nextCat === "jersey" || p.teamEligible) : false,
												}));
												clearWizardError();
											}}
										>
											{categories.map((c) => (
												<option key={c.id} value={c.id}>
													{c.label}
												</option>
											))}
										</select>
									</div>
								</>
							) : null}

							{/* STEP 2: Price, Stock & Condition Priority (Short, zero-scroll popup) */}
							{draft.step === 2 ? (
								<>
									<div className="ad-row" style={{ gap: 12 }}>
										<div className="ad-field" style={{ flex: 1.2, margin: 0 }}>
											<label htmlFor="wiz-price">Price (UGX) *</label>
											<input
												id="wiz-price"
												className={`ad-input${invalidFields.price ? " is-error" : ""}`}
												type="number"
												placeholder="145000"
												value={draft.price}
												onChange={(e) => {
													setDraft((p) => ({ ...p, price: e.target.value }));
													if (invalidFields.price) clearWizardError();
												}}
											/>
										</div>
										<div className="ad-field" style={{ flex: 0.9, margin: 0 }}>
											<label htmlFor="wiz-stock">Stock Qty *</label>
											<input
												id="wiz-stock"
												className={`ad-input${invalidFields.stockCount ? " is-error" : ""}`}
												type="number"
												min={0}
												step={1}
												placeholder="10"
												value={draft.stockCount}
												onChange={(e) => {
													setDraft((p) => ({ ...p, stockCount: e.target.value }));
													if (invalidFields.stockCount) clearWizardError();
												}}
											/>
										</div>
									</div>

									<div className="ad-field" style={{ margin: 0 }}>
										<label htmlFor="wiz-cond">Condition &amp; Store Priority *</label>
										<select
											id="wiz-cond"
											className="ad-select"
											value={draft.condition}
											onChange={(e) => setDraft((p) => ({ ...p, condition: e.target.value }))}
										>
											{CONDITION_PRIORITY_OPTIONS.map((opt: { value: string; label: string }) => (
												<option key={opt.value} value={opt.value}>
													{opt.label}
												</option>
											))}
											{!CONDITION_PRIORITY_OPTIONS.some((opt: { value: string }) => opt.value === draft.condition) && draft.condition ? (
												<option value={draft.condition}>{draft.condition}</option>
											) : null}
										</select>
									</div>
								</>
							) : null}

							{/* STEP 3: Size, Era & Measurements / Footwear Colorways */}
							{draft.step === 3 ? (
								<>
									<div className="ad-row" style={{ gap: 12 }}>
										<div className="ad-field" style={{ flex: 1, margin: 0 }}>
											<label htmlFor="wiz-size">Size</label>
											<input
												id="wiz-size"
												className="ad-input"
												placeholder="S, M, L, XL"
												value={draft.size}
												onChange={(e) => setDraft((p) => ({ ...p, size: e.target.value }))}
											/>
										</div>
										<div className="ad-field" style={{ flex: 1, margin: 0 }}>
											<label htmlFor="wiz-era">Era / Spec</label>
											<input
												id="wiz-era"
												className="ad-input"
												placeholder="Match Issue"
												value={draft.era}
												onChange={(e) => setDraft((p) => ({ ...p, era: e.target.value }))}
											/>
										</div>
									</div>

									{draft.category === "pants" || draft.category === "shorts" ? (
										<div className="ad-row" style={{ gap: 12 }}>
											<div className="ad-field" style={{ flex: 1, margin: 0 }}>
												<label htmlFor="wiz-waist">Waist (in)</label>
												<input
													id="wiz-waist"
													className="ad-input"
													value={draft.waist}
													onChange={(e) => setDraft((p) => ({ ...p, waist: e.target.value }))}
												/>
											</div>
											<div className="ad-field" style={{ flex: 1, margin: 0 }}>
												<label htmlFor="wiz-inseam">Outseam / Inseam (in)</label>
												<input
													id="wiz-inseam"
													className="ad-input"
													value={draft.inseam}
													onChange={(e) => setDraft((p) => ({ ...p, inseam: e.target.value }))}
												/>
											</div>
										</div>
									) : isJerseyFlow ? (
										<div className="ad-row" style={{ gap: 12 }}>
											<div className="ad-field" style={{ flex: 1, margin: 0 }}>
												<label htmlFor="wiz-pit">Pit to pit (in)</label>
												<input
													id="wiz-pit"
													className="ad-input"
													value={draft.pitToPit}
													onChange={(e) => setDraft((p) => ({ ...p, pitToPit: e.target.value }))}
												/>
											</div>
											<div className="ad-field" style={{ flex: 1, margin: 0 }}>
												<label htmlFor="wiz-len">Length (in)</label>
												<input
													id="wiz-len"
													className="ad-input"
													value={draft.length}
													onChange={(e) => setDraft((p) => ({ ...p, length: e.target.value }))}
												/>
											</div>
										</div>
									) : null}

									{draft.category === "footwear" ? (
										<div className="ad-photo-slot">
											<div className="ad-photo-slot-head">
												<strong style={{ fontSize: 13 }}>
													Colorways ({draft.colorways.length})
												</strong>
												<button
													type="button"
													className="ad-button ad-button-sm"
													data-kind="quiet"
													onClick={() =>
														setDraft((p) => ({
															...p,
															colorways: [
																...p.colorways,
																{
																	id: `cw-${Date.now()}`,
																	label: "",
																	swatch: "#2236FF",
																	image: p.frontPhoto || "",
																},
															],
														}))
													}
												>
													+ Add
												</button>
											</div>
											{draft.colorways.map((cw, idx) => (
												<div
													key={cw.id}
													className="ad-row"
													style={{
														gap: 8,
														padding: 6,
														border: "1px solid var(--ad-line)",
														borderRadius: 8,
														background: "#ffffff",
													}}
												>
													<input
														type="color"
														aria-label="Color swatch"
														value={cw.swatch || "#2236FF"}
														onChange={(e) =>
															setDraft((p) => ({
																...p,
																colorways: p.colorways.map((r, i) =>
																	i === idx ? { ...r, swatch: e.target.value } : r,
																),
															}))
														}
														style={{
															width: 32,
															height: 32,
															padding: 2,
															borderRadius: 6,
															border: "1px solid var(--ad-line)",
														}}
													/>
													<input
														className="ad-input"
														style={{ flex: 1, minWidth: 90 }}
														placeholder="Color name"
														value={cw.label}
														onChange={(e) =>
															setDraft((p) => ({
																...p,
																colorways: p.colorways.map((r, i) =>
																	i === idx ? { ...r, label: e.target.value } : r,
																),
															}))
														}
													/>
													<input
														className="ad-input"
														style={{ flex: 1.3, minWidth: 100 }}
														placeholder="Photo URL"
														value={cw.image}
														onChange={(e) =>
															setDraft((p) => ({
																...p,
																colorways: p.colorways.map((r, i) =>
																	i === idx ? { ...r, image: e.target.value } : r,
																),
															}))
														}
													/>
													<button
														type="button"
														className="ad-button ad-button-sm"
														data-kind="danger"
														onClick={() =>
															setDraft((p) => ({
																...p,
																colorways: p.colorways.filter((_, i) => i !== idx),
															}))
														}
													>
														✕
													</button>
												</div>
											))}
										</div>
									) : null}
								</>
							) : null}

							{/* STEP 4: Placement Toggles & Optional Description */}
							{draft.step === 4 ? (
								<>
									{isJerseyFlow ? (
										<div className="ad-photo-slot" style={{ background: "#ffffff", gap: 6 }}>
											<label className="ad-check" style={{ margin: 0 }}>
												<input
													type="checkbox"
													checked={draft.showOnRack}
													onChange={(e) =>
														setDraft((p) => ({ ...p, showOnRack: e.target.checked }))
													}
												/>
												<span><strong>Show on Home Rack</strong> (uses Front + Side prompts)</span>
											</label>
											<label className="ad-check" style={{ margin: 0 }}>
												<input
													type="checkbox"
													checked={draft.teamEligible}
													onChange={(e) =>
														setDraft((p) => ({ ...p, teamEligible: e.target.checked }))
													}
												/>
												<span><strong>Allow in Team Jerseys</strong> (5–50 kits)</span>
											</label>
											<label className="ad-check" style={{ margin: 0 }}>
												<input
													type="checkbox"
													checked={draft.customizable}
													onChange={(e) =>
														setDraft((p) => ({ ...p, customizable: e.target.checked }))
													}
												/>
												<span><strong>Allow Single Custom Printing</strong></span>
											</label>
										</div>
									) : isCustomFlow ? (
										<div className="ad-photo-slot" style={{ background: "#ffffff", gap: 6 }}>
											<label className="ad-check" style={{ margin: 0 }}>
												<input
													type="checkbox"
													checked={draft.showOnRack}
													onChange={(e) =>
														setDraft((p) => ({ ...p, showOnRack: e.target.checked }))
													}
												/>
												<span>
													<strong>Show on Home Rack / Shelf</strong>{" "}
													<span className="ad-small">(optional — unlocks Front &amp; Side hanger prompts)</span>
												</span>
											</label>
										</div>
									) : null}
									<div className="ad-field" style={{ margin: 0 }}>
										<label htmlFor="wiz-desc">
											{isFootwearFlow ? "Edition & Fit Notes (Optional)" : "Description & Notes (Optional)"}
										</label>
										<textarea
											id="wiz-desc"
											className="ad-input ad-textarea"
											style={{ minHeight: 84 }}
											placeholder={
												isFootwearFlow
													? "Upper material, cushioning, sole type, sizing advice..."
													: isJerseyFlow
														? "Crest embroidery, breathable mesh, fit notes..."
														: "Material, protective rating, fit or care notes..."
											}
											value={draft.description}
											onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
										/>
									</div>
								</>
							) : null}

							{/* JERSEY / SHIRT FLOW: STEP 5 (Front Profile + Visible Prompt) */}
							{isJerseyFlow && draft.step === 5 ? (
								<>
									<div className="ad-guide-tile" style={{ flexDirection: "row", textAlign: "left", padding: "10px 12px" }}>
										<FramingSvg mode="front" />
										<div>
											<strong>Front Profile (Straight-On Hanger)</strong>
											<span style={{ display: "block", marginTop: 2 }}>
												Straight-on facing the camera on a slim hanger, pure white background or transparent PNG cutout.
											</span>
										</div>
									</div>

									{renderPromptBox("front", "AI Prompt — Front Shirt / Jersey Photo")}

									<div className="ad-photo-slot">
										<div className="ad-photo-slot-head">
											<label htmlFor="wiz-front" style={{ fontSize: 13, fontWeight: 700 }}>
												Front Photo * (Required)
											</label>
										</div>
										<div className="ad-row" style={{ gap: 8 }}>
											{draft.frontPhoto ? (
												<img
													src={draft.frontPhoto}
													alt=""
													onError={(e) => {
														e.currentTarget.onerror = null;
														e.currentTarget.src = "/catalog/racing-stripe-football-jersey-front.webp";
													}}
													style={{
														width: 52,
														height: 52,
														objectFit: "contain",
														borderRadius: 6,
														background: "#ffffff",
														border: "1px solid var(--ad-line)",
													}}
												/>
											) : null}
											<input
												id="wiz-front"
												className={`ad-input${invalidFields.frontPhoto ? " is-error" : ""}`}
												style={{ flex: 1, minWidth: 160 }}
												placeholder="Paste front photo URL or upload..."
												value={draft.frontPhoto}
												onChange={(e) => {
													setDraft((p) => ({ ...p, frontPhoto: e.target.value }));
													if (invalidFields.frontPhoto) clearWizardError();
												}}
											/>
											<input
												type="file"
												accept="image/*"
												aria-label="Upload front photo"
												onChange={(e) =>
													void handleSingleUpload(e.target.files?.[0], (url) =>
														setDraft((p) => ({ ...p, frontPhoto: url })),
													)
												}
											/>
										</div>
										{draft.frontPhoto ? (
											<div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
												<button
													type="button"
													className="ad-button ad-button-sm"
													data-kind="quiet"
													onClick={async () => {
														if (!draft.frontPhoto) return;
														setUploadingLabel("Removing background...");
														const transparent = await removeImageBackground(draft.frontPhoto);
														setDraft((p) => ({ ...p, frontPhoto: transparent }));
														setUploadingLabel(null);
													}}
												>
													✨ Make Background Transparent
												</button>
												<button
													type="button"
													className="ad-button ad-button-sm"
													disabled={aiSuggestBusy}
													onClick={() => void handleRequestAiSuggestion()}
												>
													{aiSuggestBusy ? "Analyzing Photo..." : "✨ Analyze Photo for Name & Bio"}
												</button>
											</div>
										) : null}
										{aiSuggestion && draft.step === 5 ? (
											<div
												className="ad-photo-slot"
												style={{ background: "#eef2ff", borderColor: "#c7d2fe", gap: 6, marginTop: 8 }}
											>
												<div className="ad-row ad-between" style={{ gap: 8 }}>
													<strong style={{ fontSize: 12.5, color: "#1e3a8a" }}>
														✨ AI Suggestion ({aiSuggestion.provider === "openrouter" ? "OpenRouter" : "Gemini"})
													</strong>
													<div className="ad-row" style={{ gap: 6 }}>
														<button
															type="button"
															className="ad-button ad-button-sm"
															onClick={() => {
																setDraft((p) => ({
																	...p,
																	title: aiSuggestion.title,
																	description: aiSuggestion.description || p.description,
																	era: aiSuggestion.era || p.era,
																}));
																setAiSuggestion(null);
															}}
														>
															Use This
														</button>
														<button
															type="button"
															className="ad-button ad-button-sm"
															data-kind="quiet"
															onClick={() => setAiSuggestion(null)}
														>
															Skip
														</button>
													</div>
												</div>
												<div style={{ fontSize: 13.5, fontWeight: 800, color: "#0f172a" }}>
													{aiSuggestion.title}
												</div>
												{aiSuggestion.description ? (
													<p className="ad-small" style={{ margin: 0, color: "#334155" }}>
														{aiSuggestion.description}
													</p>
												) : null}
											</div>
										) : null}
										{aiSuggestError && draft.step === 5 ? (
											<div className="ad-status" data-tone="bad" role="alert" style={{ marginTop: 6 }}>
												{aiSuggestError}
											</div>
										) : null}
									</div>
								</>
							) : null}

							{/* JERSEY / SHIRT FLOW: STEP 6 (Side Profile + Visible Prompt) */}
							{isJerseyFlow && draft.step === 6 ? (
								<>
									<div className="ad-guide-tile" style={{ flexDirection: "row", textAlign: "left", padding: "10px 12px" }}>
										<FramingSvg mode="side" />
										<div>
											<strong>Side Profile (Rail Turn Silhouette)</strong>
											<span style={{ display: "block", marginTop: 2 }}>
												Exact 90° side profile showing thin athletic drape on the rail. Width must be paper-thin (under 15% of height).
											</span>
										</div>
									</div>

									{renderPromptBox("side", "AI Prompt — Side Profile (Thin Rail Shot)")}

									<div className="ad-photo-slot">
										<div className="ad-photo-slot-head">
											<label htmlFor="wiz-side" style={{ fontSize: 13, fontWeight: 700 }}>
												Side Profile Photo (Rail View)
											</label>
										</div>
										<div className="ad-row" style={{ gap: 8 }}>
											{draft.sidePhoto ? (
												<img
													src={draft.sidePhoto}
													alt=""
													onError={(e) => {
														e.currentTarget.onerror = null;
														e.currentTarget.src = "/catalog/racing-stripe-football-jersey-front.webp";
													}}
													style={{
														width: 52,
														height: 52,
														objectFit: "contain",
														borderRadius: 6,
														background: "#ffffff",
														border: "1px solid var(--ad-line)",
													}}
												/>
											) : null}
											<input
												id="wiz-side"
												className="ad-input"
												style={{ flex: 1, minWidth: 160 }}
												placeholder="Paste 90° side profile URL or upload..."
												value={draft.sidePhoto}
												onChange={(e) => setDraft((p) => ({ ...p, sidePhoto: e.target.value }))}
											/>
											<input
												type="file"
												accept="image/*"
												aria-label="Upload side photo"
												onChange={(e) =>
													void handleSingleUpload(e.target.files?.[0], (url) =>
														setDraft((p) => ({ ...p, sidePhoto: url })),
													)
												}
											/>
										</div>
										{draft.sidePhoto ? (
											<div style={{ display: "flex", gap: 6, marginTop: 4 }}>
												<button
													type="button"
													className="ad-button ad-button-sm"
													data-kind="quiet"
													onClick={async () => {
														if (!draft.sidePhoto) return;
														setUploadingLabel("Removing background...");
														const transparent = await removeImageBackground(draft.sidePhoto);
														setDraft((p) => ({ ...p, sidePhoto: transparent }));
														setUploadingLabel(null);
													}}
												>
													✨ Make Background Transparent
												</button>
											</div>
										) : null}
									</div>
								</>
							) : null}

							{/* JERSEY / SHIRT FLOW: STEP 7 (Back Profile + Visible Prompt) */}
							{isJerseyFlow && draft.step === 7 ? (
								<>
									<div className="ad-guide-tile" style={{ flexDirection: "row", textAlign: "left", padding: "10px 12px" }}>
										<FramingSvg mode="back" />
										<div>
											<strong>Back Profile (Player Name &amp; Number Area)</strong>
											<span style={{ display: "block", marginTop: 2 }}>
												Rear view of the garment on hanger, showing the unprinted back panel ready for custom player printing.
											</span>
										</div>
									</div>

									{renderPromptBox("back", "AI Prompt — Back Profile Photo")}

									<div className="ad-photo-slot">
										<div className="ad-photo-slot-head">
											<label htmlFor="wiz-back" style={{ fontSize: 13, fontWeight: 700 }}>
												Back Profile Photo
											</label>
										</div>
										<div className="ad-row" style={{ gap: 8 }}>
											{draft.backPhoto ? (
												<img
													src={draft.backPhoto}
													alt=""
													onError={(e) => {
														e.currentTarget.onerror = null;
														e.currentTarget.src = "/catalog/racing-stripe-football-jersey-front.webp";
													}}
													style={{
														width: 52,
														height: 52,
														objectFit: "contain",
														borderRadius: 6,
														background: "#ffffff",
														border: "1px solid var(--ad-line)",
													}}
												/>
											) : null}
											<input
												id="wiz-back"
												className="ad-input"
												style={{ flex: 1, minWidth: 160 }}
												placeholder="Paste back profile photo URL or upload..."
												value={draft.backPhoto}
												onChange={(e) => setDraft((p) => ({ ...p, backPhoto: e.target.value }))}
											/>
											<input
												type="file"
												accept="image/*"
												aria-label="Upload back photo"
												onChange={(e) =>
													void handleSingleUpload(e.target.files?.[0], (url) =>
														setDraft((p) => ({ ...p, backPhoto: url })),
													)
												}
											/>
										</div>
										{draft.backPhoto ? (
											<div style={{ display: "flex", gap: 6, marginTop: 4 }}>
												<button
													type="button"
													className="ad-button ad-button-sm"
													data-kind="quiet"
													onClick={async () => {
														if (!draft.backPhoto) return;
														setUploadingLabel("Removing background...");
														const transparent = await removeImageBackground(draft.backPhoto);
														setDraft((p) => ({ ...p, backPhoto: transparent }));
														setUploadingLabel(null);
													}}
												>
													✨ Make Background Transparent
												</button>
											</div>
										) : null}
									</div>
								</>
							) : null}

							{/* JERSEY / SHIRT FLOW: STEP 8 (Extra Details & Visible Prompt) */}
							{isJerseyFlow && draft.step === 8 ? (
								<>
									{renderPromptBox("extra", "AI Prompt — Detail / Crest Embroidery Shot")}
									<div className="ad-photo-slot">
										<div className="ad-photo-slot-head">
											<label style={{ fontSize: 13, fontWeight: 700 }}>
												Extra Details, Crest Embroidery &amp; Badges ({draft.extraPhotos.length}/5)
											</label>
										</div>
										<p className="ad-hint" style={{ margin: "0 0 8px" }}>
											Upload close-up shots of club crest stitching, sleeve competition badges, collar tags, or authentic match weave.
										</p>
										<div className="ad-row" style={{ gap: 8 }}>
											<input
												className="ad-input"
												style={{ flex: 1, minWidth: 140 }}
												placeholder="Paste extra detail image URL..."
												value={extraUrlInput}
												onChange={(e) => setExtraUrlInput(e.target.value)}
											/>
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind="quiet"
												onClick={() => {
													if (!extraUrlInput.trim()) return;
													setDraft((p) => ({
														...p,
														extraPhotos: [...p.extraPhotos, extraUrlInput.trim()].slice(0, 5),
													}));
													setExtraUrlInput("");
												}}
											>
												Add URL
											</button>
											<input
												type="file"
												accept="image/*"
												multiple
												aria-label="Upload extra gallery photos"
												onChange={(e) => void handleMultiUpload(e.target.files)}
											/>
										</div>

										{draft.extraPhotos.length > 0 ? (
											<div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
												{draft.extraPhotos.map((url, idx) => (
													<div
														key={url + idx}
														style={{
															position: "relative",
															border: "1px solid var(--ad-line)",
															borderRadius: 8,
															padding: 3,
															background: "#ffffff",
														}}
													>
														<img
															src={url}
															alt=""
															onError={(e) => {
																e.currentTarget.onerror = null;
																e.currentTarget.src = "/catalog/racing-stripe-football-jersey-front.webp";
															}}
															style={{
																width: 48,
																height: 48,
																objectFit: "contain",
																borderRadius: 6,
															}}
														/>
														<button
															type="button"
															onClick={() =>
																setDraft((p) => ({
																	...p,
																	extraPhotos: p.extraPhotos.filter((_, i) => i !== idx),
																}))
															}
															style={{
																position: "absolute",
																top: -4,
																right: -4,
																background: "#ef4444",
																color: "#ffffff",
																border: "none",
																borderRadius: "50%",
																width: 16,
																height: 16,
																fontSize: 10,
																cursor: "pointer",
																display: "grid",
																placeItems: "center",
															}}
														>
															✕
														</button>
													</div>
												))}
											</div>
										) : null}
									</div>
								</>
							) : null}

							{/* FOOTWEAR & CUSTOM CATEGORY FLOW: STEP 5 (Main Photo + Visible AI Prompts) */}
							{!isJerseyFlow && draft.step === 5 ? (
								<>
									<div className="ad-guide-tile" style={{ textAlign: "left", padding: "10px 12px" }}>
										<div>
											<strong>
												{isFootwearFlow
													? "Main Boot / Shoe Photo (Side Studio Cutout)"
													: `Main Product Photo (${categories.find((c) => c.id === draft.category)?.label || draft.category})`}
											</strong>
											<span style={{ display: "block", marginTop: 2 }}>
												{isFootwearFlow
													? "Clean side-profile cutout facing left so it sits properly on the footwear shelf."
													: "Clean centered studio photo on white or transparent background. If you plan to hang this on the shelf later, use the Front & Side Shelf prompts below."}
											</span>
										</div>
									</div>

									{isFootwearFlow
										? renderPromptBox("shoe_main", "AI Prompt — Footwear Hero Side Shot")
										: renderPromptBox("product_main", "AI Prompt — Main Product Cutout Shot")}

									{isCustomFlow ? (
										<div>
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind="quiet"
												onClick={() => setShowCustomShelfPrompts((v) => !v)}
											>
												{showCustomShelfPrompts || draft.showOnRack
													? "Hide Front & Side Shelf Prompts"
													: "Show Front & Side Shelf Prompts (for hanging later)"}
											</button>
											{showCustomShelfPrompts || draft.showOnRack ? (
												<div style={{ display: "grid", gap: 8, marginTop: 8 }}>
													{renderPromptBox("front", "Shelf Prompt — Front Hanging View")}
													{renderPromptBox("side", "Shelf Prompt — Thin Side Profile View")}
												</div>
											) : null}
										</div>
									) : null}

									<div className="ad-photo-slot">
										<div className="ad-photo-slot-head">
											<label htmlFor="wiz-gear-main" style={{ fontSize: 13, fontWeight: 700 }}>
												Main Photo * (Required)
											</label>
										</div>
										<div className="ad-row" style={{ gap: 8 }}>
											{draft.frontPhoto ? (
												<img
													src={draft.frontPhoto}
													alt=""
													onError={(e) => {
														e.currentTarget.onerror = null;
														e.currentTarget.src = "/catalog/racing-stripe-football-jersey-front.webp";
													}}
													style={{
														width: 52,
														height: 52,
														objectFit: "contain",
														borderRadius: 6,
														background: "#ffffff",
														border: "1px solid var(--ad-line)",
													}}
												/>
											) : null}
											<input
												id="wiz-gear-main"
												className={`ad-input${invalidFields.frontPhoto ? " is-error" : ""}`}
												style={{ flex: 1, minWidth: 160 }}
												placeholder="Paste main photo URL or upload..."
												value={draft.frontPhoto}
												onChange={(e) => {
													setDraft((p) => ({ ...p, frontPhoto: e.target.value }));
													if (invalidFields.frontPhoto) clearWizardError();
												}}
											/>
											<input
												type="file"
												accept="image/*"
												aria-label="Upload main photo"
												onChange={(e) =>
													void handleSingleUpload(e.target.files?.[0], (url) =>
														setDraft((p) => ({ ...p, frontPhoto: url })),
													)
												}
											/>
										</div>
										{draft.frontPhoto ? (
											<div style={{ display: "flex", gap: 6, marginTop: 4 }}>
												<button
													type="button"
													className="ad-button ad-button-sm"
													data-kind="quiet"
													onClick={async () => {
														if (!draft.frontPhoto) return;
														setUploadingLabel("Removing background...");
														const transparent = await removeImageBackground(draft.frontPhoto);
														setDraft((p) => ({ ...p, frontPhoto: transparent }));
														setUploadingLabel(null);
													}}
												>
													✨ Make Background Transparent
												</button>
											</div>
										) : null}
									</div>
								</>
							) : null}

							{/* FOOTWEAR & CUSTOM CATEGORY FLOW: STEP 6 (Extra Angles / Optional Side Shelf Shot) */}
							{!isJerseyFlow && draft.step === 6 ? (
								<>
									{isFootwearFlow
										? renderPromptBox("shoe_detail", "AI Prompt — Sole & Traction Detail Shot")
										: draft.showOnRack
											? renderPromptBox("side", "Shelf Prompt — Thin Side Profile Shot")
											: renderPromptBox("extra", "AI Prompt — Close-Up Detail Shot")}
									{isCustomFlow && draft.showOnRack ? (
										<div className="ad-photo-slot">
											<div className="ad-photo-slot-head">
												<label htmlFor="wiz-custom-side" style={{ fontSize: 13, fontWeight: 700 }}>
													Side Shelf Profile Photo (optional)
												</label>
											</div>
											<div className="ad-row" style={{ gap: 8 }}>
												<input
													id="wiz-custom-side"
													className="ad-input"
													style={{ flex: 1, minWidth: 160 }}
													placeholder="Paste side shelf photo URL or upload..."
													value={draft.sidePhoto}
													onChange={(e) => setDraft((p) => ({ ...p, sidePhoto: e.target.value }))}
												/>
												<input
													type="file"
													accept="image/*"
													aria-label="Upload side shelf photo"
													onChange={(e) =>
														void handleSingleUpload(e.target.files?.[0], (url) =>
															setDraft((p) => ({ ...p, sidePhoto: url })),
														)
													}
												/>
											</div>
										</div>
									) : null}
									<div className="ad-photo-slot">
										<div className="ad-photo-slot-head">
											<label style={{ fontSize: 13, fontWeight: 700 }}>
												Extra Angles &amp; Gallery Shots ({draft.extraPhotos.length}/5)
											</label>
										</div>
										<p className="ad-hint" style={{ margin: "0 0 8px" }}>
											Add traction sole views, ball valve stitching, brand packaging, or close-up grip textures.
										</p>
										<div className="ad-row" style={{ gap: 8 }}>
											<input
												className="ad-input"
												style={{ flex: 1, minWidth: 140 }}
												placeholder="Paste extra photo URL..."
												value={extraUrlInput}
												onChange={(e) => setExtraUrlInput(e.target.value)}
											/>
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind="quiet"
												onClick={() => {
													if (!extraUrlInput.trim()) return;
													setDraft((p) => ({
														...p,
														extraPhotos: [...p.extraPhotos, extraUrlInput.trim()].slice(0, 5),
													}));
													setExtraUrlInput("");
												}}
											>
												Add URL
											</button>
											<input
												type="file"
												accept="image/*"
												multiple
												aria-label="Upload extra photos"
												onChange={(e) => void handleMultiUpload(e.target.files)}
											/>
										</div>

										{draft.extraPhotos.length > 0 ? (
											<div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
												{draft.extraPhotos.map((url, idx) => (
													<div
														key={url + idx}
														style={{
															position: "relative",
															border: "1px solid var(--ad-line)",
															borderRadius: 8,
															padding: 3,
															background: "#ffffff",
														}}
													>
														<img
															src={url}
															alt=""
															onError={(e) => {
																e.currentTarget.onerror = null;
																e.currentTarget.src = "/catalog/racing-stripe-football-jersey-front.webp";
															}}
															style={{
																width: 48,
																height: 48,
																objectFit: "contain",
																borderRadius: 6,
															}}
														/>
														<button
															type="button"
															onClick={() =>
																setDraft((p) => ({
																	...p,
																	extraPhotos: p.extraPhotos.filter((_, i) => i !== idx),
																}))
															}
															style={{
																position: "absolute",
																top: -4,
																right: -4,
																background: "#ef4444",
																color: "#ffffff",
																border: "none",
																borderRadius: "50%",
																width: 16,
																height: 16,
																fontSize: 10,
																cursor: "pointer",
																display: "grid",
																placeItems: "center",
															}}
														>
															✕
														</button>
													</div>
												))}
											</div>
										) : null}
									</div>
								</>
							) : null}

							{/* FINAL STEP: Review, Placement & Publish */}
							{draft.step === totalSteps ? (
								<>
									<div className="ad-photo-slot" style={{ background: "#ffffff" }}>
										<strong style={{ fontSize: 14 }}>Placement ({flowLabel})</strong>
										{supportsRack ? (
											<label className="ad-check" style={{ margin: "4px 0 0" }}>
												<input
													type="checkbox"
													checked={draft.showOnRack}
													onChange={(e) =>
														setDraft((p) => ({ ...p, showOnRack: e.target.checked }))
													}
												/>
												<span>
													<strong>Show on Home Rack</strong> (plus All Products)
												</span>
											</label>
										) : (
											<div className="ad-small" style={{ color: "var(--ad-muted)" }}>
												Shown in <strong>Footwear Shelf</strong> &amp; All Products.
											</div>
										)}

										{supportsTeamAndCustom ? (
											<>
												<label className="ad-check" style={{ margin: 0 }}>
													<input
														type="checkbox"
														checked={draft.teamEligible}
														onChange={(e) =>
															setDraft((p) => ({ ...p, teamEligible: e.target.checked }))
														}
													/>
													<span>
														<strong>Show in Team Jerseys</strong> (Available for 5–50 kit orders)
													</span>
												</label>

												<label className="ad-check" style={{ margin: 0 }}>
													<input
														type="checkbox"
														checked={draft.customizable}
														onChange={(e) =>
															setDraft((p) => ({ ...p, customizable: e.target.checked }))
														}
													/>
													<span>
														<strong>Enable Jersey Customization</strong> (Name, #, Badge &amp; Sponsor)
													</span>
												</label>
											</>
										) : null}

										<label className="ad-check" style={{ margin: 0 }}>
											<input
												type="checkbox"
												checked={draft.sold}
												onChange={(e) => setDraft((p) => ({ ...p, sold: e.target.checked }))}
											/>
											<span>
												<strong>Mark as Sold Out</strong>
											</span>
										</label>
									</div>

									<div
										className="ad-order"
										style={{ background: "var(--ad-canvas)", alignItems: "center" }}
									>
										<div className="ad-row" style={{ gap: 12, flex: 1 }}>
											{draft.frontPhoto ? (
												<img
													src={draft.frontPhoto}
													alt=""
													onError={(e) => {
														e.currentTarget.onerror = null;
														e.currentTarget.src = "/catalog/racing-stripe-football-jersey-front.webp";
													}}
													style={{
														width: 52,
														height: 52,
														objectFit: "contain",
														borderRadius: 8,
														background: "#ffffff",
														border: "1px solid var(--ad-line)",
													}}
												/>
											) : null}
											<div>
												<p className="ad-order-title">
													<strong>{draft.title.trim() || "Untitled Item"}</strong> · UGX{" "}
													{Number(draft.price || 0).toLocaleString("en-US")}
												</p>
												<p className="ad-small">
													{draft.category} · Size {draft.size || "One Size"} · Stock:{" "}
													<strong>{Math.max(0, Math.floor(Number(draft.stockCount) || 0))}</strong> ·{" "}
													<span style={{ color: "var(--ad-accent)", fontWeight: 700 }}>
														{draft.condition || "New"}
													</span>{" "}
													· {draft.showOnRack && supportsRack ? "Home Rack + All" : isFootwearFlow ? "Footwear Shelf + All" : "All Products"} ·{" "}
													{[draft.frontPhoto, draft.sidePhoto, draft.backPhoto, ...draft.extraPhotos].filter(Boolean).length}{" "}
													photo(s)
												</p>
											</div>
										</div>
									</div>
								</>
							) : null}
						</div>

						<div className="ad-modal-foot">
							<div className="ad-row">
								<button
									type="button"
									className="ad-button ad-button-sm"
									data-kind="danger"
									onClick={discardCurrentDraft}
								>
									Discard
								</button>
								<button
									type="button"
									className="ad-button ad-button-sm"
									data-kind="quiet"
									onClick={saveCurrentDraft}
								>
									Save Draft
								</button>
							</div>

							<div className="ad-row">
								{draft.step > 1 ? (
									<button
										type="button"
										className="ad-button ad-button-sm"
										data-kind="quiet"
										onClick={() =>
											setDraft((p) => ({
												...p,
												step: Math.max(1, p.step - 1) as WizardStep,
											}))
										}
									>
										← Back
									</button>
								) : null}

								{draft.step < totalSteps ? (
									<>
										<button
											type="button"
											className="ad-button ad-button-sm"
											data-kind="quiet"
											onClick={() =>
												setDraft((p) => ({
													...p,
													step: Math.min(totalSteps, p.step + 1) as WizardStep,
												}))
											}
										>
											Skip
										</button>
										<button
											type="button"
											className="ad-button ad-button-sm"
											onClick={validateAndAdvance}
										>
											Next →
										</button>
									</>
								) : (
									<button
										type="button"
										className="ad-button ad-button-sm"
										disabled={savingPiece || Boolean(uploadingLabel)}
										onClick={() => void handlePublishWizard()}
									>
										{savingPiece
											? "Saving..."
											: draft.editingSlug
												? "Save ✓"
												: "Publish ✓"}
									</button>
								)}
							</div>
						</div>
					</div>
				</div>
			) : null}
		</>
	);
}
