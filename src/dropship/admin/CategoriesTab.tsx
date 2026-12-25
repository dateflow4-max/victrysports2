import { useEffect, useState } from "react";
import {
	addStoreCategory,
	DEFAULT_CATEGORIES,
	loadStoreCategories,
	removeStoreCategory,
	setFirestoreCategoriesCache,
	type StoreCategory,
} from "../../shop/categories";
import {
	deleteSupabaseCategory,
	fetchSupabaseCategories,
	upsertSupabaseCategory,
} from "../../shop/supabase-store";

export function CategoriesTab() {
	const [categories, setCategories] = useState<StoreCategory[]>(DEFAULT_CATEGORIES);
	const [newId, setNewId] = useState("");
	const [newLabel, setNewLabel] = useState("");
	const [busy, setBusy] = useState(false);
	const [msg, setMsg] = useState<string | null>(null);
	const [err, setErr] = useState<string | null>(null);

	useEffect(() => {
		let live = true;
		setCategories(loadStoreCategories());
		void fetchSupabaseCategories()
			.then((cats) => {
				if (!live || cats.length === 0) return;
				setFirestoreCategoriesCache(cats);
				setCategories(loadStoreCategories());
			})
			.catch(() => {
				// fallback to current cache
			});
		const onSync = () => setCategories(loadStoreCategories());
		window.addEventListener("victory:categories-update", onSync);
		return () => {
			live = false;
			window.removeEventListener("victory:categories-update", onSync);
		};
	}, []);

	const handleAdd = async (e: React.FormEvent) => {
		e.preventDefault();
		const label = newLabel.trim();
		if (!label) return;
		const id = (newId.trim() || label).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
		if (!id) return;

		setBusy(true);
		setErr(null);
		setMsg(null);
		try {
			await upsertSupabaseCategory({ id, label, isDefault: false }, categories.length + 10);
			const updated = addStoreCategory(id, label);
			setCategories(updated);
			setNewId("");
			setNewLabel("");
			setMsg(`Category "${label}" saved to Supabase and added to storefront filters.`);
			setTimeout(() => setMsg(null), 3500);
		} catch (error) {
			setErr(error instanceof Error ? error.message : "Could not save category to Supabase.");
		} finally {
			setBusy(false);
		}
	};

	const handleRemove = async (id: string, label: string) => {
		const ok = window.confirm(`Remove category "${label}"?`);
		if (!ok) return;
		setBusy(true);
		setErr(null);
		setMsg(null);
		try {
			await deleteSupabaseCategory(id);
			const updated = removeStoreCategory(id);
			setCategories(updated);
			setMsg(`Category "${label}" removed from Supabase.`);
			setTimeout(() => setMsg(null), 3500);
		} catch (error) {
			setErr(error instanceof Error ? error.message : "Could not remove category from Supabase.");
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="ad-card">
			<div className="ad-row ad-between" style={{ marginBottom: 8 }}>
				<h2>Categories ({categories.length})</h2>
			</div>
			<p className="ad-hint">Manage store filter tabs.</p>

			{err ? (
				<div className="ad-status" data-tone="bad" role="alert" style={{ marginBottom: 12 }}>
					{err}
				</div>
			) : null}

			{msg ? (
				<div className="ad-status" data-tone="good" style={{ marginBottom: 12 }}>
					{msg}
				</div>
			) : null}

			<form onSubmit={(e) => void handleAdd(e)} style={{ display: "grid", gap: 12, margin: "16px 0 24px" }}>
				<h3>Add New Category</h3>
				<div className="ad-row" style={{ gap: 12 }}>
					<div className="ad-field" style={{ flex: 2, margin: 0 }}>
						<label htmlFor="cat-label">Display Name</label>
						<input
							id="cat-label"
							className="ad-input"
							required
							placeholder="e.g. Tracksuits, Fan Jerseys, 90s Vintage"
							value={newLabel}
							onChange={(e) => {
								setNewLabel(e.target.value);
								if (!newId) {
									setNewId(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
								}
							}}
						/>
					</div>
					<div className="ad-field" style={{ flex: 1, margin: 0 }}>
						<label htmlFor="cat-id">Category Key (Slug)</label>
						<input
							id="cat-id"
							className="ad-input"
							placeholder="e.g. tracksuits"
							value={newId}
							onChange={(e) => setNewId(e.target.value)}
						/>
					</div>
					<button
						type="submit"
						className="ad-button"
						disabled={busy}
						style={{ alignSelf: "flex-end", minHeight: 40 }}
					>
						{busy ? "Saving..." : "+ Add Category"}
					</button>
				</div>
			</form>

			<ul className="ad-orders" style={{ marginTop: 12 }}>
				{categories.map((cat) => (
					<li key={cat.id} className="ad-order" style={{ alignItems: "center" }}>
						<div>
							<p className="ad-order-title">
								<strong>{cat.label}</strong>
								{cat.isDefault ? (
									<span className="ad-small" style={{ marginLeft: 8, color: "var(--ad-muted)" }}>
										(Default)
									</span>
								) : null}
							</p>
							<p className="ad-small ad-mono">Key: {cat.id}</p>
						</div>
						<div className="ad-order-actions">
							{!cat.isDefault ? (
								<button
									type="button"
									className="ad-button ad-button-sm"
									data-kind="danger"
									disabled={busy}
									onClick={() => void handleRemove(cat.id, cat.label)}
								>
									Delete
								</button>
							) : null}
						</div>
					</li>
				))}
			</ul>
		</div>
	);
}
