import { useState } from "react";

export function SmartHighlights(props: {
	title: string;
	price: number;
	era?: string;
	condition?: string;
}) {
	const [activeHotspot, setActiveHotspot] = useState<number | null>(null);

	const hotspots = [
		{ id: 1, x: 28, y: 35, label: "Embroidered Woven Crest & Authenticity Tag", desc: "High-definition stitching inspected by hand for match-grade authenticity." },
		{ id: 2, x: 72, y: 52, label: "Breathable Micro-Mesh Weave", desc: "Optimized airflow fabric designed for elite pitch performance and vintage durability." },
		{ id: 3, x: 50, y: 80, label: "Verified 1-of-1 Archive Grading", desc: `Inspected and graded ${props.condition || "Pristine"} condition. Verified archival rarity.` },
	];

	return (
		<div
			style={{
				position: "relative",
				borderRadius: 16,
				border: "1px solid var(--line)",
				background: "var(--soft)",
				padding: 16,
				display: "grid",
				gap: 12,
			}}
		>
			<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
				<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
					<span
						style={{
							width: 8,
							height: 8,
							borderRadius: "50%",
							background: "#2236ff",
							boxShadow: "0 0 10px #2236ff",
							animation: "pulse 2s infinite",
						}}
					/>
					<span style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".06em", color: "var(--ink)" }}>
						AI Smart Highlights &amp; Inspection Hotspots
					</span>
				</div>
				<span style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }}>Tap spots to inspect</span>
			</div>

			<div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
				{hotspots.map((spot) => (
					<button
						key={spot.id}
						type="button"
						onClick={() => setActiveHotspot(activeHotspot === spot.id ? null : spot.id)}
						style={{
							flex: "1 1 auto",
							padding: "8px 12px",
							borderRadius: 10,
							border: `1.5px solid ${activeHotspot === spot.id ? "var(--accent)" : "var(--line)"}`,
							background: activeHotspot === spot.id ? "var(--accent)" : "#ffffff",
							color: activeHotspot === spot.id ? "#ffffff" : "var(--ink)",
							fontSize: 12,
							fontWeight: 700,
							cursor: "pointer",
							textAlign: "left",
							transition: "all .16s ease",
						}}
					>
						Spot {spot.id}: {spot.label}
					</button>
				))}
			</div>

			{activeHotspot !== null ? (
				<div
					style={{
						padding: 12,
						borderRadius: 10,
						background: "#ffffff",
						border: "1px solid var(--line)",
						fontSize: 13,
						color: "var(--ink)",
						lineHeight: 1.45,
						animation: "fadeIn .2s ease",
					}}
				>
					<strong>{hotspots.find((s) => s.id === activeHotspot)?.label}:</strong>{" "}
					{hotspots.find((s) => s.id === activeHotspot)?.desc}
				</div>
			) : null}
		</div>
	);
}
