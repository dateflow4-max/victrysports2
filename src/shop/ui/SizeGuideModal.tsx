import { useEffect, useState } from "react";

type SizeTab = "apparel" | "footwear" | "headwear" | "accessories";

const APPAREL_ROWS = [
	{ size: "XS", chest: "86–91", waist: "71–76", length: "67", fit: "Slim" },
	{ size: "S", chest: "91–97", waist: "76–81", length: "70", fit: "Regular" },
	{ size: "M", chest: "97–102", waist: "81–86", length: "72", fit: "Regular" },
	{ size: "L", chest: "102–107", waist: "86–94", length: "75", fit: "Regular" },
	{ size: "XL", chest: "107–112", waist: "94–102", length: "77", fit: "Regular" },
	{ size: "XXL", chest: "112–118", waist: "102–110", length: "80", fit: "Relaxed" },
];

const FOOTWEAR_ROWS = [
	{ us: "US 6", uk: "UK 5.5", eu: "EU 38.5", cm: "24.0 cm" },
	{ us: "US 7", uk: "UK 6", eu: "EU 40", cm: "25.0 cm" },
	{ us: "US 8", uk: "UK 7", eu: "EU 41", cm: "26.0 cm" },
	{ us: "US 9", uk: "UK 8", eu: "EU 42.5", cm: "27.0 cm" },
	{ us: "US 10", uk: "UK 9", eu: "EU 44", cm: "28.0 cm" },
	{ us: "US 11", uk: "UK 10", eu: "EU 45", cm: "29.0 cm" },
	{ us: "US 12", uk: "UK 11", eu: "EU 46", cm: "30.0 cm" },
	{ us: "US 13", uk: "UK 12", eu: "EU 47.5", cm: "31.0 cm" },
];

const HEADWEAR_ROWS = [
	{ size: "S / M", headCm: "55–57 cm", fit: "Snug / Athletic" },
	{ size: "M / L", headCm: "57–59 cm", fit: "Standard Fit" },
	{ size: "L / XL", headCm: "59–61 cm", fit: "Relaxed Fit" },
	{ size: "One Size (Strap)", headCm: "54–61 cm", fit: "Adjustable Snapback / Strap" },
];

const ACCESSORY_ROWS = [
	{ item: "Pro Carbon Shin Guards (S)", spec: "Height 140–160 cm", fit: "Youth / Petite" },
	{ item: "Pro Carbon Shin Guards (M)", spec: "Height 160–178 cm", fit: "Standard Adult" },
	{ item: "Pro Carbon Shin Guards (L)", spec: "Height 178–195 cm", fit: "Tall / Wide" },
	{ item: "Match Football (Size 5 FIFA)", spec: "68–70 cm circumference · 430 g", fit: "Official Senior Pitch" },
	{ item: "Training / Youth Ball (Size 4)", spec: "63.5–66 cm circumference · 370 g", fit: "Under-13 / Futsal" },
	{ item: "Grip Match Socks (One Size)", spec: "Fits EU 38–46 (US 6–12)", fit: "High-Elastic Compression" },
];

export function SizeGuideModal(props: { open: boolean; onClose: () => void }) {
	const { open, onClose } = props;
	const [tab, setTab] = useState<SizeTab>("apparel");

	useEffect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open, onClose]);

	if (!open) return null;

	return (
		<div
			className="vs-signup-backdrop"
			onClick={onClose}
			role="dialog"
			aria-modal="true"
			aria-labelledby="vs-size-guide-title"
		>
			<div
				className="vs-signup-modal"
				style={{ width: "min(640px, 100%)", borderRadius: 14 }}
				onClick={(e) => e.stopPropagation()}
			>
				<div
					className="vs-signup-head"
					style={{ padding: "18px 22px 12px", borderBottom: 0, alignItems: "flex-start" }}
				>
					<div>
						<h2
							id="vs-size-guide-title"
							style={{
								margin: 0,
								fontSize: 22,
								fontWeight: 900,
								letterSpacing: "-0.02em",
								textTransform: "uppercase",
							}}
						>
							SIZE GUIDE
						</h2>
						<p style={{ margin: "5px 0 0", fontSize: 13.5, color: "#52525b" }}>
							Measurements are in centimetres. If you&apos;re between two sizes, we recommend sizing up.
						</p>
					</div>
					<button
						type="button"
						className="vs-signup-close"
						aria-label="Close size guide"
						onClick={onClose}
					>
						✕
					</button>
				</div>

				<div style={{ padding: "0 22px 22px", overflowY: "auto" }}>
					<div
						role="tablist"
						aria-label="Size categories"
						style={{
							display: "grid",
							gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
							background: "#f4f4f5",
							padding: 4,
							borderRadius: 8,
							gap: 4,
							marginBottom: 14,
						}}
					>
						{(
							[
								{ id: "apparel", label: "Apparel" },
								{ id: "footwear", label: "Footwear" },
								{ id: "headwear", label: "Headwear" },
								{ id: "accessories", label: "Accessories" },
							] as Array<{ id: SizeTab; label: string }>
						).map((t) => {
							const active = tab === t.id;
							return (
								<button
									key={t.id}
									type="button"
									role="tab"
									aria-selected={active}
									onClick={() => setTab(t.id)}
									style={{
										height: 36,
										border: 0,
										borderRadius: 6,
										background: active ? "#ffffff" : "transparent",
										color: active ? "#121212" : "#52525b",
										fontSize: 13,
										fontWeight: active ? 700 : 500,
										boxShadow: active ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
										cursor: "pointer",
									}}
								>
									{t.label}
								</button>
							);
						})}
					</div>

					{tab === "apparel" ? (
						<div>
							<p style={{ margin: "0 0 12px", fontSize: 13, color: "#52525b" }}>
								Jerseys, match shirts, track jackets, and tops. Measure around the fullest part of your chest with arms relaxed.
							</p>
							<table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
								<thead>
									<tr style={{ borderBottom: "1px solid #e4e4e7", textAlign: "left", color: "#52525b" }}>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Size</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Chest (cm)</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Waist (cm)</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Length (cm)</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Fit</th>
									</tr>
								</thead>
								<tbody>
									{APPAREL_ROWS.map((r) => (
										<tr key={r.size} style={{ borderBottom: "1px solid #f1f1f4" }}>
											<td style={{ padding: "11px 6px", fontWeight: 700 }}>{r.size}</td>
											<td style={{ padding: "11px 6px" }}>{r.chest}</td>
											<td style={{ padding: "11px 6px" }}>{r.waist}</td>
											<td style={{ padding: "11px 6px" }}>{r.length}</td>
											<td style={{ padding: "11px 6px" }}>{r.fit}</td>
										</tr>
									))}
								</tbody>
							</table>
							<p style={{ margin: "12px 0 0", fontSize: 12.5, color: "#52525b" }}>
								Player-issue slim kits fit slightly tighter; choose one size larger than usual for a relaxed street fit. Shorts &amp; pants run true to waist (W28–W36).
							</p>
						</div>
					) : null}

					{tab === "footwear" ? (
						<div>
							<p style={{ margin: "0 0 12px", fontSize: 13, color: "#52525b" }}>
								Football cleats, turf trainers, and court sneakers. Free try-on &amp; fitting available daily at Shop A2-144, Arua Park Plaza, Kampala.
							</p>
							<table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
								<thead>
									<tr style={{ borderBottom: "1px solid #e4e4e7", textAlign: "left", color: "#52525b" }}>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>US Size</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>UK Size</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>EU Size</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Foot Length</th>
									</tr>
								</thead>
								<tbody>
									{FOOTWEAR_ROWS.map((r) => (
										<tr key={r.us} style={{ borderBottom: "1px solid #f1f1f4" }}>
											<td style={{ padding: "11px 6px", fontWeight: 700 }}>{r.us}</td>
											<td style={{ padding: "11px 6px" }}>{r.uk}</td>
											<td style={{ padding: "11px 6px" }}>{r.eu}</td>
											<td style={{ padding: "11px 6px" }}>{r.cm}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					) : null}

					{tab === "headwear" ? (
						<div>
							<p style={{ margin: "0 0 12px", fontSize: 13, color: "#52525b" }}>
								Training caps, sideline beanies, and visors. Measure circumference just above your ears.
							</p>
							<table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
								<thead>
									<tr style={{ borderBottom: "1px solid #e4e4e7", textAlign: "left", color: "#52525b" }}>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Size</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Head (cm)</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Fit</th>
									</tr>
								</thead>
								<tbody>
									{HEADWEAR_ROWS.map((r) => (
										<tr key={r.size} style={{ borderBottom: "1px solid #f1f1f4" }}>
											<td style={{ padding: "11px 6px", fontWeight: 700 }}>{r.size}</td>
											<td style={{ padding: "11px 6px" }}>{r.headCm}</td>
											<td style={{ padding: "11px 6px" }}>{r.fit}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					) : null}

					{tab === "accessories" ? (
						<div>
							<p style={{ margin: "0 0 12px", fontSize: 13, color: "#52525b" }}>
								Match balls, carbon shin guards, grip socks, and training equipment sizing.
							</p>
							<table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
								<thead>
									<tr style={{ borderBottom: "1px solid #e4e4e7", textAlign: "left", color: "#52525b" }}>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Item</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Measurement / Spec</th>
										<th style={{ padding: "10px 6px", fontWeight: 600 }}>Recommended For</th>
									</tr>
								</thead>
								<tbody>
									{ACCESSORY_ROWS.map((r) => (
										<tr key={r.item} style={{ borderBottom: "1px solid #f1f1f4" }}>
											<td style={{ padding: "11px 6px", fontWeight: 700 }}>{r.item}</td>
											<td style={{ padding: "11px 6px" }}>{r.spec}</td>
											<td style={{ padding: "11px 6px" }}>{r.fit}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					) : null}
				</div>
			</div>
		</div>
	);
}
