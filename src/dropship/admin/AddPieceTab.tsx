import { useCallback, useEffect, useState } from "react";
import { money } from "../../lib/checkout/order";
import { uploadMediaToFirebase } from "../../lib/firebase";
import { DEFAULT_CATEGORIES, loadStoreCategories, type StoreCategory } from "../../shop/categories";
import {
	addDevPiece,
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
	upsertSupabasePiece,
} from "../../shop/supabase-store";

const GALLERY_STORAGE_KEY = "victory_store_gallery";
const DRAFTS_STORAGE_KEY = "victory_admin_drafts";

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6;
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
		sold: false,
		colorways: [],
		era: "Match Issue",
		condition: "New",
		size: "L",
		pitToPit: "22",
		length: "28",
		waist: "32",
		inseam: "30",
		price: "145000",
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

function getAnglePrompt(angle: "front" | "side" | "back" | "extra", title: string, category: string): string {
	const subject = title.trim() || `${category || "sports"} garment`;
	const base = `Use the attached product photo of "${subject}" as an exact reference. Do NOT change colors, logos, crests, sponsor branding, stitching, or patterns.`;
	if (angle === "side") {
		return `${base}

CRITICAL INSTRUCTIONS FOR SIDE PROFILE (RAIL PROFILE):
1. THINNESS & DRAPE: The garment is an authentic, lightweight, thin polyester athletic jersey. It must hang completely flat and PAPER-THIN (rail silhouette width MUST be under 15% of garment height).
2. DO NOT MAKE IT THICK: NO bulky padding, NO puffer volume, NO 3D mannequin torso, NO thick air pockets. Hangs flat and narrow side-on.
3. EXACT 90-DEGREE ANGLE: One single narrow sleeve hanging flat against the side seam, hung from a slim wooden clothes hanger (hook at top).
4. TRANSPARENT BACKGROUND: Output on a 100% TRANSPARENT BACKGROUND (alpha PNG cutout). If transparency is unsupported, use completely flat solid pure white (#FFFFFF) with ZERO drop shadows, ZERO ambient occlusion, ZERO studio floor or walls.`;
	}
	if (angle === "front") {
		return `${base}

CRITICAL INSTRUCTIONS FOR FRONT VIEW:
1. FLAT ATHLETIC DRAPE: Authentic lightweight sports jersey hanging straight-on facing the camera on a slim wooden hanger (hook centered at top).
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
	return `${base}

CRITICAL INSTRUCTIONS FOR DETAIL / COLLAR SHOT:
Crisp editorial close-up of the crest embroidery, neckline trim, and breathable mesh weave. Isolated on a transparent background or pure white (#FFFFFF) with zero shadows.`;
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
	const [copiedAngle, setCopiedAngle] = useState<string | null>(null);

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
			sold: piece.sold === true,
			colorways: Array.isArray(piece.colorways) ? piece.colorways : [],
			era: piece.era ?? "Match Issue",
			condition: piece.condition ?? "New",
			size: piece.size ?? "L",
			pitToPit: piece.measures && "pit_to_pit" in piece.measures ? piece.measures.pit_to_pit : "",
			length: piece.measures && "length" in piece.measures ? piece.measures.length : "",
			waist: isPants && piece.measures && "waist" in piece.measures ? piece.measures.waist : "",
			inseam: isPants && piece.measures && "inseam" in piece.measures ? piece.measures.inseam : "",
			price: String(piece.price),
			description: piece.description ?? piece.title,
			frontPhoto: piece.photos?.[0] ?? `/catalog/${piece.slug}-front.webp`,
			sidePhoto: piece.photos?.[1] ?? "",
			backPhoto: piece.photos?.[2] ?? "",
			extraPhotos: (piece.photos ?? []).slice(3),
		});
		setExtraUrlInput("");
		setWizardError(null);
		setWizardOpen(true);
	};

	const openSavedDraft = (saved: PieceDraft) => {
		setDraft({ ...saved });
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

	const copyPromptFor = (angle: "front" | "side" | "back" | "extra") => {
		const prompt = getAnglePrompt(angle, draft.title, draft.category);
		try {
			void navigator.clipboard.writeText(prompt);
		} catch {
			// clipboard fallback
		}
		setCopiedAngle(angle);
		window.setTimeout(() => setCopiedAngle((cur) => (cur === angle ? null : cur)), 2000);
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
			setWizardError("Essential fields are missing: Title and Front Photo are required. Would you like to fill them in or skip with auto-defaults?");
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
		const supportsRack = draft.category !== "gear" && draft.category !== "footwear";
		const allowRack = draft.showOnRack && supportsRack;
		const allowCustomizable = draft.customizable && supportsRack;
		const side = draft.sidePhoto.trim() || finalFront;
		const back = draft.backPhoto.trim();
		const cleanedColorways =
			draft.category === "footwear"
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

		const payload: CustomPieceInput = {
			slug,
			title: finalTitle,
			category: draft.category,
			showOnRack: allowRack,
			customizable: allowCustomizable,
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
			sold: draft.sold === true,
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
					size: payload.size,
					era: payload.era,
					condition: payload.condition,
					showOnRack: payload.showOnRack,
					customizable: payload.customizable,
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

	const supportsRackAndCustom = draft.category !== "gear" && draft.category !== "footwear";
	const stepLabels: Array<{ id: WizardStep; title: string }> = [
		{ id: 1, title: "Title & Category" },
		{ id: 2, title: "Price & Size" },
		{ id: 3, title: "Specs & Notes" },
		{ id: 4, title: "Front Photo" },
		{ id: 5, title: "Side & Back Photos" },
		{ id: 6, title: "Rack & Publish" },
	];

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
								const thumb = item.photos?.[0] ?? `/catalog/${item.slug}-front.webp`;
								const canRack = item.category !== "gear" && item.category !== "footwear";
								const onRack = canRack && item.showOnRack === true;
								return (
									<li key={item.slug} className="ad-order" style={{ alignItems: "center" }}>
										<div className="ad-row" style={{ gap: 12, flex: 1 }}>
											<img
												src={thumb}
												alt=""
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
													{item.sold ? "SOLD · " : ""}
													{fsSlugs.has(item.slug) ? "Database" : "Starter"}
												</p>
											</div>
										</div>
										<div className="ad-order-actions">
											{canRack ? (
												<button
													type="button"
													className="ad-button ad-button-sm"
													data-kind="quiet"
													onClick={() => void handleToggleRack(item)}
												>
													{onRack ? "Remove from Rack" : "Add to Rack"}
												</button>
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
												{d.category} · Step {d.step} of 6 · Saved{" "}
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
						className="ad-modal"
						role="dialog"
						aria-modal="true"
						aria-label={draft.editingSlug ? "Edit stock item" : "Add new stock item"}
					>
						<div className="ad-modal-head">
							<div>
								<strong style={{ fontSize: 16 }}>
									{draft.editingSlug ? `Edit: ${draft.title || draft.editingSlug}` : "Add New Stock Item"}
								</strong>
								<div className="ad-small">
									Step {draft.step} of 6 · {stepLabels[draft.step - 1]?.title}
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

						<div key={draft.step} className="ad-modal-body">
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
													setDraft((p) => ({ ...p, step: !draft.title.trim() ? 1 : 4 }));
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

							{/* STEP 1: Title & Category */}
							{draft.step === 1 ? (
								<>
									<div className="ad-field" style={{ margin: 0 }}>
										<label htmlFor="wiz-title">Piece Title *</label>
										<input
											id="wiz-title"
											className="ad-input"
											placeholder="e.g. Crimson Classic Match Jersey"
											value={draft.title}
											onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
										/>
									</div>

									<div className="ad-field" style={{ margin: 0 }}>
										<label htmlFor="wiz-cat">Category</label>
										<select
											id="wiz-cat"
											className="ad-select"
											value={draft.category}
											onChange={(e) => {
												const nextCat = e.target.value;
												setDraft((p) => ({
													...p,
													category: nextCat,
													showOnRack: nextCat === "gear" || nextCat === "footwear" ? false : p.showOnRack,
													customizable:
														nextCat === "gear" || nextCat === "footwear" ? false : p.customizable,
												}));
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

							{/* STEP 2: Price & Size (+ Colorways for Footwear) */}
							{draft.step === 2 ? (
								<>
									<div className="ad-row" style={{ gap: 12 }}>
										<div className="ad-field" style={{ flex: 1, minWidth: 140, margin: 0 }}>
											<label htmlFor="wiz-price">Price (UGX)</label>
											<input
												id="wiz-price"
												className="ad-input"
												type="number"
												placeholder="145000"
												value={draft.price}
												onChange={(e) => setDraft((p) => ({ ...p, price: e.target.value }))}
											/>
										</div>
										<div className="ad-field" style={{ flex: 1, minWidth: 120, margin: 0 }}>
											<label htmlFor="wiz-size">Size</label>
											<input
												id="wiz-size"
												className="ad-input"
												placeholder="S, M, L, XL"
												value={draft.size}
												onChange={(e) => setDraft((p) => ({ ...p, size: e.target.value }))}
											/>
										</div>
									</div>

									{draft.category === "footwear" ? (
										<div className="ad-photo-slot">
											<div className="ad-photo-slot-head">
												<strong style={{ fontSize: 13 }}>
													Footwear Colorways ({draft.colorways.length})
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
													+ Add Colorway
												</button>
											</div>
											{draft.colorways.map((cw, idx) => (
												<div
													key={cw.id}
													className="ad-row"
													style={{
														gap: 8,
														padding: 8,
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
															width: 34,
															height: 34,
															padding: 2,
															borderRadius: 6,
															border: "1px solid var(--ad-line)",
														}}
													/>
													<input
														className="ad-input"
														style={{ flex: 1, minWidth: 100 }}
														placeholder="Colorway name"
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
														style={{ flex: 1.4, minWidth: 110 }}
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

							{/* STEP 3: Era, Condition, Measurements & Notes */}
							{draft.step === 3 ? (
								<>
									<div className="ad-row" style={{ gap: 12 }}>
										<div className="ad-field" style={{ flex: 1, minWidth: 120, margin: 0 }}>
											<label htmlFor="wiz-era">Era / Spec</label>
											<input
												id="wiz-era"
												className="ad-input"
												placeholder="Match Issue"
												value={draft.era}
												onChange={(e) => setDraft((p) => ({ ...p, era: e.target.value }))}
											/>
										</div>
										<div className="ad-field" style={{ flex: 1, minWidth: 120, margin: 0 }}>
											<label htmlFor="wiz-cond">Condition</label>
											<input
												id="wiz-cond"
												className="ad-input"
												placeholder="New or 9/10"
												value={draft.condition}
												onChange={(e) => setDraft((p) => ({ ...p, condition: e.target.value }))}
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
									) : draft.category !== "gear" && draft.category !== "footwear" ? (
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

									<div className="ad-field" style={{ margin: 0 }}>
										<label htmlFor="wiz-desc">Description &amp; Notes</label>
										<textarea
											id="wiz-desc"
											className="ad-input ad-textarea"
											style={{ minHeight: 74 }}
											placeholder="Crest embroidery, breathable mesh fabric, fit notes..."
											value={draft.description}
											onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
										/>
									</div>
								</>
							) : null}

							{/* STEP 4: Front Photo & Framing */}
							{draft.step === 4 ? (
								<>
									<div className="ad-guide-tile" style={{ flexDirection: "row", textAlign: "left", padding: "10px 12px" }}>
										<FramingSvg mode="front" />
										<div>
											<strong>Front Hanger Framing</strong>
											<span style={{ display: "block", marginTop: 2 }}>
												Straight-on hanging cleanly on a wooden hanger, solid #FFFFFF backdrop, zero shadows.
											</span>
										</div>
									</div>

									<div className="ad-photo-slot">
										<div className="ad-photo-slot-head">
											<label htmlFor="wiz-front" style={{ fontSize: 13, fontWeight: 700 }}>
												Front Photo * (Required)
											</label>
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind="quiet"
												onClick={() => copyPromptFor("front")}
											>
												{copiedAngle === "front" ? "Copied Prompt ✓" : "Copy AI Prompt (Front)"}
											</button>
										</div>
										<div className="ad-row" style={{ gap: 8 }}>
											{draft.frontPhoto ? (
												<img
													src={draft.frontPhoto}
													alt=""
													style={{
														width: 44,
														height: 44,
														objectFit: "contain",
														borderRadius: 6,
														background: "#ffffff",
														border: "1px solid var(--ad-line)",
													}}
												/>
											) : null}
											<input
												id="wiz-front"
												className="ad-input"
												style={{ flex: 1, minWidth: 160 }}
												placeholder="Paste front photo URL or upload..."
												value={draft.frontPhoto}
												onChange={(e) => setDraft((p) => ({ ...p, frontPhoto: e.target.value }))}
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
											<div style={{ display: "flex", gap: 6, marginTop: 2 }}>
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

							{/* STEP 5: Side, Back & Extra Photos */}
							{draft.step === 5 ? (
								<>
									<div className="ad-photo-slot">
										<div className="ad-photo-slot-head">
											<div className="ad-row" style={{ gap: 8 }}>
												<FramingSvg mode="side" />
												<label htmlFor="wiz-side" style={{ fontSize: 13, fontWeight: 700 }}>
													Side Profile (Rail Turn)
												</label>
											</div>
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind="quiet"
												onClick={() => copyPromptFor("side")}
											>
												{copiedAngle === "side" ? "Copied Side Prompt ✓" : "Copy AI Prompt (Side)"}
											</button>
										</div>
										<div className="ad-row" style={{ gap: 8 }}>
											{draft.sidePhoto ? (
												<img
													src={draft.sidePhoto}
													alt=""
													style={{
														width: 36,
														height: 36,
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
												style={{ flex: 1, minWidth: 140 }}
												placeholder="Optional 90° side URL..."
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
											<div style={{ display: "flex", gap: 6, marginTop: 2 }}>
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

									<div className="ad-photo-slot">
										<div className="ad-photo-slot-head">
											<div className="ad-row" style={{ gap: 8 }}>
												<FramingSvg mode="back" />
												<label htmlFor="wiz-back" style={{ fontSize: 13, fontWeight: 700 }}>
													Back &amp; Extra ({draft.extraPhotos.length}/5)
												</label>
											</div>
											<button
												type="button"
												className="ad-button ad-button-sm"
												data-kind="quiet"
												onClick={() => copyPromptFor("back")}
											>
												{copiedAngle === "back" ? "Copied Back Prompt ✓" : "Copy AI Prompt (Back)"}
											</button>
										</div>
										<div className="ad-row" style={{ gap: 8 }}>
											{draft.backPhoto ? (
												<img
													src={draft.backPhoto}
													alt=""
													style={{
														width: 36,
														height: 36,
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
												style={{ flex: 1, minWidth: 140 }}
												placeholder="Optional back photo URL..."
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
											<div style={{ display: "flex", gap: 6, marginTop: 2 }}>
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
										<div className="ad-row" style={{ gap: 8 }}>
											<input
												className="ad-input"
												style={{ flex: 1, minWidth: 130 }}
												placeholder="Extra gallery URL..."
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
									</div>
								</>
							) : null}

							{/* STEP 6: Opt-In Visibility & Publish */}
							{draft.step === 6 ? (
								<>
									<div className="ad-photo-slot" style={{ background: "#ffffff" }}>
										<strong style={{ fontSize: 14 }}>Placement &amp; Printing (Opt-In)</strong>
										<label className="ad-check" style={{ margin: "4px 0 0", opacity: supportsRackAndCustom ? 1 : 0.55 }}>
											<input
												type="checkbox"
												checked={draft.showOnRack && supportsRackAndCustom}
												disabled={!supportsRackAndCustom}
												onChange={(e) =>
													setDraft((p) => ({ ...p, showOnRack: e.target.checked }))
												}
											/>
											<span>
												<strong>Show on Home Rack</strong> (plus All Products)
												{!supportsRackAndCustom ? " · Apparel only" : ""}
											</span>
										</label>

										<label className="ad-check" style={{ margin: 0, opacity: supportsRackAndCustom ? 1 : 0.55 }}>
											<input
												type="checkbox"
												checked={draft.customizable && supportsRackAndCustom}
												disabled={!supportsRackAndCustom}
												onChange={(e) =>
													setDraft((p) => ({ ...p, customizable: e.target.checked }))
												}
											/>
											<span>
												<strong>Enable Jersey Customization</strong> (Name, #, Badge &amp; Sponsor)
											</span>
										</label>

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
													style={{
														width: 48,
														height: 48,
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
													{draft.category} · Size {draft.size || "L"} ·{" "}
													{draft.showOnRack && supportsRackAndCustom ? "Home Rack + All" : "All Products Only"} ·{" "}
													{draft.customizable && supportsRackAndCustom ? "Customizable" : "Standard"} ·{" "}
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

								{draft.step < 6 ? (
									<>
										<button
											type="button"
											className="ad-button ad-button-sm"
											data-kind="quiet"
											onClick={() =>
												setDraft((p) => ({
													...p,
													step: Math.min(6, p.step + 1) as WizardStep,
												}))
											}
										>
											Skip
										</button>
										<button
											type="button"
											className="ad-button ad-button-sm"
											onClick={() =>
												setDraft((p) => ({
													...p,
													step: Math.min(6, p.step + 1) as WizardStep,
												}))
											}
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
