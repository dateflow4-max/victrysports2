import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { DEFAULT_GALLERY_PHOTOS, type GalleryPhoto } from "../../custom/store-profile";
import { isVideoUrl } from "../../lib/firebase";
import { isSupabaseConfigured } from "../../lib/supabase";
import { fetchSupabaseGallery } from "../supabase-store";

const GALLERY_STYLES = `
.gl-wrap { max-width: 1296px; margin: 0 auto; padding: 28px var(--pad) 72px; }
.gl-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px; padding-bottom: 20px; border-bottom: 1px solid var(--line); }
.gl-title { font-size: clamp(28px, 3.6vw, 48px); font-weight: 800; letter-spacing: -.025em; line-height: 1; text-transform: uppercase; text-wrap: balance; }
.gl-actions { display: flex; flex-wrap: wrap; gap: 10px; }

.gl-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-top: 22px; }
.gl-card { position: relative; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: var(--paper); transition: transform .25s ease; }
.gl-card:hover { transform: translateY(-2px); }
.gl-photo-btn { position: relative; display: block; width: 100%; aspect-ratio: 16 / 10; padding: 0; border: 0; background: var(--soft); overflow: hidden; cursor: zoom-in; }
.gl-photo-btn img { width: 100%; height: 100%; object-fit: cover; transition: transform .5s ease; }
.gl-card:hover .gl-photo-btn img { transform: scale(1.03); }
.gl-hover-label {
	position: absolute; left: 12px; bottom: 12px; padding: 6px 12px; border-radius: 6px;
	background: rgba(22, 21, 20, 0.82); color: #fff; font-size: 13px; font-weight: 600;
	pointer-events: none;
}

.gl-zoom { position: fixed; inset: 0; z-index: 90; background: rgba(16, 16, 16, 0.92); display: grid; place-items: center; padding: 24px; }
.gl-zoom img { max-width: 100%; max-height: 82vh; object-fit: contain; border-radius: 6px; }
.gl-zoom-close { position: fixed; top: 18px; right: 20px; min-height: 44px; padding: 0 20px; border-radius: 999px; border: 1px solid #fff; background: #111; color: #fff; font-size: 14px; font-weight: 600; }

@media (max-width: 720px) {
	.gl-wrap { padding: 20px var(--pad) 56px; }
	.gl-grid { grid-template-columns: 1fr; gap: 14px; }
	.gl-actions { width: 100%; }
	.gl-actions a { flex: 1; text-align: center; }
}
`;

export function StoreGallery() {
	const [photos, setPhotos] = useState<GalleryPhoto[]>(DEFAULT_GALLERY_PHOTOS);
	const [zoomSrc, setZoomSrc] = useState<{ src: string; title: string } | null>(null);

	useEffect(() => {
		const loadGallery = async () => {
			const merged = new Map<string, GalleryPhoto>();
			if (isSupabaseConfigured) {
				try {
					const sbPhotos = await fetchSupabaseGallery();
					for (const item of sbPhotos) merged.set(item.id, item);
				} catch {
					// fallback to defaults below
				}
			} else {
				try {
					const extra = JSON.parse(localStorage.getItem("victory_store_gallery") || "[]");
					if (Array.isArray(extra)) {
						for (const item of extra as GalleryPhoto[]) {
							if (item?.id && !merged.has(item.id)) merged.set(item.id, item);
						}
					}
				} catch {}
			}
			for (const def of DEFAULT_GALLERY_PHOTOS) {
				if (!merged.has(def.id)) merged.set(def.id, def);
			}
			setPhotos(Array.from(merged.values()));
		};
		void loadGallery();
		const onUpdate = () => void loadGallery();
		window.addEventListener("victory:admin-update", onUpdate);
		return () => window.removeEventListener("victory:admin-update", onUpdate);
	}, []);

	return (
		<>
			<style>{GALLERY_STYLES}</style>
			<div className="gl-wrap">
				<header className="gl-head">
					<h1 className="gl-title">Inside Victory Sports</h1>
					<div className="gl-actions">
						<Link className="m-btn m-btn-line" style={{ minHeight: 44 }} to="/collections/$label" params={{ label: "all" }}>
							Browse Pieces
						</Link>
						<Link className="m-btn" style={{ minHeight: 44 }} to="/footwear">
							Shop Footwear
						</Link>
					</div>
				</header>

				<div className="gl-grid">
					{photos.map((photo) => {
						const isVideo = isVideoUrl(photo.src);
						return (
							<article key={photo.id} className="gl-card">
								<button
									type="button"
									className="gl-photo-btn"
									aria-label={`View media: ${photo.title}`}
									onClick={() => setZoomSrc({ src: photo.src, title: photo.title })}
								>
									{isVideo ? (
										<>
											<video src={photo.src} preload="metadata" muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
											<span
												style={{
													position: "absolute",
													top: 12,
													right: 12,
													padding: "5px 10px",
													borderRadius: 999,
													background: "rgba(18, 18, 18, 0.78)",
													color: "#fff",
													fontSize: 11,
													fontWeight: 700,
													letterSpacing: "0.06em",
													textTransform: "uppercase",
												}}
											>
												▶ Play Video
											</span>
										</>
									) : (
										<img src={photo.src} alt={photo.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
									)}
									<span className="gl-hover-label">{photo.title}</span>
								</button>
							</article>
						);
					})}
				</div>
			</div>

			{zoomSrc ? (
				<div className="gl-zoom" role="dialog" aria-modal="true" aria-label={zoomSrc.title} onClick={() => setZoomSrc(null)}>
					<button type="button" className="gl-zoom-close" onClick={() => setZoomSrc(null)}>
						Close
					</button>
					{isVideoUrl(zoomSrc.src) ? (
						<video src={zoomSrc.src} controls autoPlay playsInline style={{ maxWidth: "100%", maxHeight: "82vh", borderRadius: 6 }} onClick={(e) => e.stopPropagation()} />
					) : (
						<img src={zoomSrc.src} alt={zoomSrc.title} onClick={(e) => e.stopPropagation()} />
					)}
				</div>
			) : null}
		</>
	);
}
