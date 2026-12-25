// The owner hub's styles, scoped under `.ad` so they stay crisp, high-contrast,
// and completely isolated from the storefront styles.
export const ADMIN_STYLES = `
.ad {
	--ad-ink: #0f172a;
	--ad-muted: #475569;
	--ad-line: #e2e8f0;
	--ad-line-strong: #cbd5e1;
	--ad-soft: #f1f5f9;
	--ad-canvas: #f8fafc;
	--ad-card: #ffffff;
	--ad-accent: #2236ff;
	--ad-accent-hover: #1727cc;
	--ad-accent-soft: #eef2ff;
	--ad-alert: #b91c1c;
	--ad-good: #15803d;
	min-height: 100vh;
	background: var(--ad-canvas);
	color: var(--ad-ink);
	font-family: 'Archivo', system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
	line-height: 1.5;
	-webkit-font-smoothing: antialiased;
}
.ad *, .ad *::before, .ad *::after {
	box-sizing: border-box;
	scrollbar-width: none;
	-ms-overflow-style: none;
}
.ad *::-webkit-scrollbar { display: none; }
.ad a { color: inherit; }
.ad-wrap { max-width: 1020px; margin: 0 auto; padding: 28px 18px 72px; }
.ad-top {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 12px 20px;
	margin-bottom: 20px;
	padding-bottom: 16px;
	border-bottom: 1px solid var(--ad-line);
}
.ad-top h1 {
	margin: 0;
	font-size: clamp(22px, 3.6vw, 28px);
	font-weight: 800;
	letter-spacing: -0.025em;
	line-height: 1.15;
	color: var(--ad-ink);
}
.ad-nav { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 0; padding: 0; list-style: none; font-size: 14px; }
.ad-nav a { padding: 6px 12px; border-radius: 8px; text-decoration: none; color: var(--ad-muted); font-weight: 600; transition: background-color .15s ease, color .15s ease; }
.ad-nav a:hover { background: var(--ad-soft); color: var(--ad-ink); }
.ad-nav a[aria-current="page"] { background: var(--ad-accent-soft); color: var(--ad-accent); font-weight: 700; }
.ad-preview { margin: 0 0 20px; padding: 12px 14px; border-radius: 10px; background: var(--color-caution-bg); color: var(--color-caution-fg); font-size: 13px; }
.ad-card {
	padding: 22px;
	border: 1px solid var(--ad-line);
	border-radius: 16px;
	background: var(--ad-card);
	box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04), 0 6px 20px rgba(15, 23, 42, 0.02);
}
.ad-card + .ad-card { margin-top: 18px; }
.ad-card h2 { margin: 0 0 6px; font-size: 18px; font-weight: 700; letter-spacing: -0.015em; line-height: 1.3; color: var(--ad-ink); }
.ad-card h3 { margin: 0 0 8px; font-size: 15px; font-weight: 700; color: var(--ad-ink); }
.ad-card p { margin: 0 0 12px; color: var(--ad-muted); }
.ad-tabs {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin: 0 0 18px;
	padding: 5px;
	border-radius: 14px;
	border: 1px solid var(--ad-line);
	background: var(--ad-soft);
}
.ad .ad-tab {
	flex: 1 1 auto;
	min-height: 40px;
	padding: 6px 14px;
	border: 1px solid transparent;
	border-radius: 10px;
	background: transparent;
	color: var(--ad-muted);
	font: inherit;
	font-size: 14px;
	font-weight: 600;
	white-space: nowrap;
	cursor: pointer;
	transition: background-color .15s ease, color .15s ease, box-shadow .15s ease;
}
.ad .ad-tab:hover { color: var(--ad-ink); background: rgba(255, 255, 255, 0.65); }
.ad .ad-tab[aria-selected="true"] {
	background: #ffffff;
	color: var(--ad-accent);
	border-color: var(--ad-line);
	box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
	font-weight: 700;
}
.ad-empty { padding: 32px 16px; border: 1px dashed var(--ad-line-strong); border-radius: 12px; background: var(--ad-canvas); color: var(--ad-muted); text-align: center; font-size: 14px; }
.ad-list { margin: 0; padding-left: 20px; color: var(--ad-muted); font-size: 14px; }
.ad-field { display: grid; gap: 6px; margin: 0 0 14px; }
.ad-field label { font-size: 13.5px; font-weight: 600; color: var(--ad-ink); }
.ad .ad-input {
	width: 100%;
	min-height: 44px;
	padding: 0 13px;
	border: 1px solid var(--ad-line-strong);
	border-radius: 10px;
	background: #ffffff;
	color: var(--ad-ink);
	font: inherit;
	font-size: 15px;
	transition: border-color .15s ease, box-shadow .15s ease;
}
.ad .ad-input::placeholder { color: #94a3b8; }
.ad .ad-input:focus {
	outline: none;
	border-color: var(--ad-accent);
	box-shadow: 0 0 0 3px rgba(34, 54, 255, 0.14);
}
.ad-hint { color: var(--ad-muted); font-size: 13px; line-height: 1.45; }

/* High-specificity button rules so storefront CSS never overrides admin contrast */
.ad .ad-button,
.ad a.ad-button {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
	min-height: 44px;
	padding: 0 18px;
	border: 1px solid var(--ad-accent);
	border-radius: 10px;
	background: var(--ad-accent);
	color: #ffffff !important;
	font: inherit;
	font-size: 14.5px;
	font-weight: 600;
	text-decoration: none;
	cursor: pointer;
	transition: background-color .15s ease, border-color .15s ease, color .15s ease, box-shadow .15s ease, transform .12s ease;
}
.ad .ad-button:hover:not(:disabled),
.ad a.ad-button:hover {
	background: var(--ad-accent-hover);
	border-color: var(--ad-accent-hover);
	color: #ffffff !important;
	box-shadow: 0 4px 12px rgba(34, 54, 255, 0.22);
}
.ad .ad-button:focus-visible,
.ad a.ad-button:focus-visible {
	outline: 2px solid var(--ad-accent);
	outline-offset: 2px;
}
.ad .ad-button:disabled {
	cursor: not-allowed;
	opacity: 0.55;
}
.ad .ad-button[data-kind="quiet"],
.ad a.ad-button[data-kind="quiet"] {
	background: #ffffff !important;
	color: var(--ad-ink) !important;
	border-color: var(--ad-line-strong);
	box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}
.ad .ad-button[data-kind="quiet"]:hover:not(:disabled),
.ad a.ad-button[data-kind="quiet"]:hover {
	background: var(--ad-accent-soft) !important;
	border-color: var(--ad-accent);
	color: var(--ad-accent) !important;
	box-shadow: 0 1px 4px rgba(34, 54, 255, 0.12);
}
.ad .ad-button[aria-pressed="true"]:not([data-kind="quiet"]) {
	background: var(--ad-accent) !important;
	border-color: var(--ad-accent);
	color: #ffffff !important;
}
.ad .ad-button[data-kind="danger"] {
	background: #fef2f2 !important;
	border-color: #fecaca;
	color: #b91c1c !important;
}
.ad .ad-button[data-kind="danger"]:hover:not(:disabled) {
	background: #fee2e2 !important;
	border-color: #f87171;
	color: #991b1b !important;
	box-shadow: none;
}
.ad .ad-button-sm {
	min-height: 36px;
	padding: 0 13px;
	font-size: 13.5px;
	border-radius: 9px;
}
.ad-alert-strip {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 10px 14px;
	margin-bottom: 14px;
	padding: 12px 16px;
	border-radius: 14px;
	border: 1px solid #fde68a;
	background: #fffbeb;
	color: #92400e;
	font-size: 14px;
	font-weight: 600;
}
.ad-bars {
	display: grid;
	grid-template-columns: repeat(7, minmax(0, 1fr));
	gap: 8px;
	align-items: end;
	height: 120px;
	padding: 14px 10px 8px;
	border-radius: 12px;
	border: 1px solid var(--ad-line);
	background: var(--ad-canvas);
}
.ad-bar-col {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: flex-end;
	gap: 6px;
	height: 100%;
}
.ad-bar-fill {
	width: 100%;
	max-width: 34px;
	min-height: 4px;
	border-radius: 6px 6px 2px 2px;
	background: var(--ad-accent);
	transition: height .25s ease;
}
.ad-bar-label {
	font-size: 11px;
	color: var(--ad-muted);
	font-weight: 600;
}
.ad-bar-num {
	font-size: 11px;
	color: var(--ad-ink);
	font-weight: 700;
	font-variant-numeric: tabular-nums;
}
.ad input[type="file"] {
	font-size: 13px;
	color: var(--ad-muted);
	max-width: 100%;
}
.ad input[type="file"]::file-selector-button {
	min-height: 38px;
	padding: 0 14px;
	margin-right: 10px;
	border: 1px solid var(--ad-line-strong);
	border-radius: 9px;
	background: #ffffff;
	color: var(--ad-ink);
	font: inherit;
	font-size: 13px;
	font-weight: 600;
	cursor: pointer;
	transition: background-color .15s ease, border-color .15s ease, color .15s ease;
}
.ad input[type="file"]::file-selector-button:hover {
	background: var(--ad-accent-soft);
	border-color: var(--ad-accent);
	color: var(--ad-accent);
}

.ad-status {
	margin: 12px 0 0;
	padding: 10px 14px;
	border-radius: 10px;
	background: var(--ad-soft);
	color: var(--ad-ink);
	font-size: 13.5px;
	font-weight: 500;
}
.ad-status[data-tone="bad"] { background: #fef2f2; border: 1px solid #fecaca; color: var(--ad-alert); }
.ad-status[data-tone="good"] { background: #f0fdf4; border: 1px solid #bbf7d0; color: var(--ad-good); }
.ad-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; overflow-wrap: anywhere; }
.ad-who { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 0 0 16px; color: var(--ad-muted); font-size: 13px; }
.ad .ad-link-button {
	padding: 6px 10px;
	border: 1px solid transparent;
	border-radius: 8px;
	background: none;
	color: var(--ad-accent);
	font: inherit;
	font-size: 13.5px;
	font-weight: 600;
	text-decoration: none;
	cursor: pointer;
	transition: background-color .15s ease, color .15s ease;
}
.ad .ad-link-button:hover:not(:disabled) { background: var(--ad-accent-soft); color: var(--ad-accent-hover); }
.ad .ad-link-button:disabled { color: var(--ad-muted); cursor: not-allowed; opacity: 0.6; }
.ad-steps { display: grid; gap: 12px; margin: 16px 0 0; padding: 0; list-style: none; }
.ad-step { display: grid; grid-template-columns: 28px 1fr; gap: 10px; align-items: start; }
.ad-step-mark { display: inline-flex; width: 24px; height: 24px; align-items: center; justify-content: center; border-radius: 50%; background: var(--ad-soft); color: var(--ad-muted); font-size: 13px; font-weight: 700; }
.ad-step[data-state="ok"] .ad-step-mark { background: var(--color-good-bg); color: var(--ad-good); }
.ad-step[data-state="failed"] .ad-step-mark { background: var(--color-bad-bg); color: var(--ad-alert); }
.ad-step-title { display: block; font-size: 15px; font-weight: 600; }
.ad-step-text { display: block; color: var(--ad-muted); font-size: 14px; overflow-wrap: anywhere; }
.ad-row { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; }
.ad-badges { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 12px; }
.ad-badge { display: inline-flex; align-items: center; min-height: 24px; padding: 0 10px; border-radius: 999px; background: var(--ad-soft); color: var(--ad-ink); font-size: 12px; font-weight: 600; }
.ad-badge[data-tone="good"] { background: #dcfce7; color: #166534; }
.ad-badge[data-tone="caution"] { background: #fef3c7; color: #92400e; }
.ad-badge[data-tone="bad"] { background: #fee2e2; color: #991b1b; }
.ad-warn { margin: 0 0 8px; padding: 10px 12px; border-radius: 10px; font-size: 14px; }
.ad-warn[data-tone="bad"] { background: var(--color-bad-bg); color: var(--color-bad-fg); }
.ad-warn[data-tone="caution"] { background: var(--color-caution-bg); color: var(--color-caution-fg); }
.ad-section { margin: 20px 0 0; padding: 18px 0 0; border-top: 1px solid var(--ad-line); }
.ad-section h3 { margin: 0 0 10px; font-size: 15px; }
.ad-photos { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 10px; }
.ad-photo { position: relative; aspect-ratio: 1; padding: 4px; overflow: hidden; border: 2px solid var(--ad-line); border-radius: 10px; background: var(--ad-canvas); cursor: pointer; }
.ad-photo img { display: block; width: 100%; height: 100%; object-fit: contain; }
.ad-photo[aria-pressed="true"] { border-color: var(--ad-accent); }
.ad-photo[aria-pressed="false"] img { opacity: 0.35; }
.ad-photo-mark { position: absolute; top: 4px; right: 4px; display: inline-flex; width: 22px; height: 22px; align-items: center; justify-content: center; border-radius: 50%; background: var(--ad-accent); color: #ffffff; font-size: 11px; font-weight: 700; }
.ad-photo:disabled { cursor: not-allowed; }
.ad-table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
.ad-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.ad-table th, .ad-table td { padding: 8px 6px; border-bottom: 1px solid var(--ad-line); text-align: left; vertical-align: middle; white-space: nowrap; }
.ad-table th { color: var(--ad-muted); font-size: 12px; font-weight: 600; }
.ad-table .ad-num { text-align: right; font-variant-numeric: tabular-nums; }
.ad-table td.ad-wrap { white-space: normal; min-width: 140px; }
.ad-input-sm { width: 92px; min-height: 36px; padding: 0 8px; font-size: 15px; }
.ad-input-mid { width: 140px; min-height: 36px; padding: 0 8px; font-size: 15px; }
.ad-textarea { min-height: 120px; padding: 10px 13px; line-height: 1.5; resize: vertical; }
.ad-thumb { display: block; width: 44px; height: 44px; border-radius: 8px; background: var(--ad-soft); object-fit: cover; }
.ad-check { display: flex; gap: 8px; align-items: flex-start; margin: 0 0 10px; font-size: 14px; }
.ad-check input { flex: none; width: 18px; height: 18px; margin: 2px 0 0; }
.ad-negative { color: var(--ad-alert); font-weight: 600; }
.ad .ad-select {
	width: 100%;
	min-height: 44px;
	padding: 0 12px;
	border: 1px solid var(--ad-line-strong);
	border-radius: 10px;
	background: #ffffff;
	color: var(--ad-ink);
	font: inherit;
	font-size: 15px;
	cursor: pointer;
}
.ad .ad-select:focus {
	outline: none;
	border-color: var(--ad-accent);
	box-shadow: 0 0 0 3px rgba(34, 54, 255, 0.14);
}
.ad-progress { display: grid; gap: 4px; margin: 12px 0 0; padding: 0; list-style: none; font-size: 14px; }
.ad-progress li { display: grid; grid-template-columns: 22px 1fr; gap: 6px; }
.ad-progress li[data-state="done"] { color: var(--ad-good); }
.ad-progress li[data-state="failed"] { color: var(--ad-alert); font-weight: 600; }
.ad-progress li[data-state="waiting"] { color: var(--ad-muted); }
.ad-checks { display: grid; gap: 2px; margin: 6px 0 14px; padding: 0; list-style: none; font-size: 13px; }
.ad-checks li { display: grid; grid-template-columns: 20px 1fr; gap: 6px; }
.ad-checks li[data-ok="true"] { color: var(--ad-good); }
.ad-checks li[data-ok="false"] { color: var(--ad-alert); font-weight: 600; }
.ad-checks li[data-ok="null"] { color: var(--ad-muted); }
.ad-hits { display: grid; gap: 10px; margin: 12px 0 0; padding: 0; list-style: none; }
.ad-hit { display: grid; grid-template-columns: 64px 1fr; gap: 12px; align-items: start; padding: 10px; border: 1px solid var(--ad-line); border-radius: 12px; }
.ad-hit img, .ad-hit .ad-hit-blank { width: 64px; height: 64px; border-radius: 8px; background: var(--ad-soft); object-fit: cover; }
.ad-hit-name { margin: 0 0 4px; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ad-small { color: var(--ad-muted); font-size: 12.5px; }
.ad-variants { display: grid; gap: 8px; margin: 8px 0 0; padding: 0; list-style: none; }
.ad-variant { padding: 10px; border: 1px solid var(--ad-line); border-radius: 10px; font-size: 14px; }
.ad-panel { display: grid; gap: 18px; }
.ad-panel > .ad-card + .ad-card { margin-top: 0; }
.ad-between { justify-content: space-between; }
.ad-row.ad-between h2 { margin: 0; }
.ad-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 14px 0; }
.ad-stat { display: grid; gap: 4px; padding: 14px; border: 1px solid var(--ad-line); border-radius: 12px; background: var(--ad-canvas); }
.ad-stat-label { color: var(--ad-muted); font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
.ad-stat-value { font-size: 21px; font-weight: 800; font-variant-numeric: tabular-nums; color: var(--ad-ink); }
.ad-stat-value[data-tone="good"] { color: var(--ad-good); }
.ad-stat-value[data-tone="caution"] { color: var(--color-caution-strong); }
.ad-orders { display: grid; gap: 10px; margin: 12px 0 0; padding: 0; list-style: none; }
.ad-order {
	display: flex;
	flex-wrap: wrap;
	gap: 10px 16px;
	justify-content: space-between;
	padding: 14px;
	border: 1px solid var(--ad-line);
	border-radius: 12px;
	background: #ffffff;
	transition: border-color .15s ease;
}
.ad-order:hover { border-color: var(--ad-line-strong); }
.ad-order-main { flex: 1 1 260px; min-width: 0; display: grid; gap: 4px; justify-items: start; }
.ad-order-main p { margin: 0; }
.ad-order-title { font-size: 15px; overflow-wrap: anywhere; color: var(--ad-ink); }
.ad-order-text { color: var(--ad-muted); font-size: 14px; }
.ad-order-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.ad-order .ad-status { margin: 4px 0 0; }
.ad-detail { margin: 0 0 16px; padding: 0 0 16px; border-bottom: 1px solid var(--ad-line); }
.ad-detail h3 { margin: 0; font-size: 15px; }
.ad-pre { margin: 0 0 12px; padding: 12px; overflow-x: auto; border-radius: 10px; background: var(--ad-soft); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.ad-count { display: inline-flex; min-width: 20px; height: 20px; margin-left: 6px; padding: 0 6px; align-items: center; justify-content: center; border-radius: 999px; background: var(--ad-accent-soft); color: var(--ad-accent); font-size: 11.5px; font-weight: 700; vertical-align: 1px; }
.ad-count[data-tone="bad"] { background: #fee2e2; color: var(--ad-alert); }
.ad-visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ad-lead { display: flex; gap: 8px; align-items: baseline; margin: 0 0 8px; font-size: 16px; font-weight: 600; }
.ad-card p.ad-lead[data-tone="good"] { color: var(--ad-good); }
.ad-card p.ad-lead[data-tone="caution"] { color: var(--color-caution-strong); }
.ad-card p.ad-lead[data-tone="bad"] { color: var(--ad-alert); }
.ad-next { font-size: 15px; }
.ad-next a { font-weight: 600; }
.ad-keybox { margin: 0 0 16px; padding: 14px 16px; border-radius: 12px; background: var(--ad-soft); }
.ad-card a:not(.ad-button) { color: var(--ad-accent); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; }
ul.ad-list { list-style: disc; }
ol.ad-list { list-style: decimal; }
.ad-keybox ol { display: grid; gap: 6px; margin: 0 0 8px; padding-left: 20px; list-style: decimal; font-size: 14px; }
.ad-keybox a { font-weight: 600; }
.ad-keybox .ad-hint { display: block; margin: 0; }
.ad-more > summary { cursor: pointer; font-size: 15px; font-weight: 600; color: var(--ad-ink); }
.ad-more[open] > summary { margin-bottom: 12px; }
.ad-more + .ad-hint { display: block; margin-top: 8px; }
.ad-guide { display: grid; gap: 6px; margin: 12px 0 0; padding: 0; list-style: none; }
.ad-guide-step { display: grid; grid-template-columns: 28px 1fr; gap: 10px; align-items: start; padding: 10px 12px; border: 1px solid transparent; border-radius: 12px; }
.ad-guide-step[data-next="true"] { border-color: var(--ad-accent); background: var(--ad-accent-soft); }
.ad-guide-step[data-done="true"] .ad-step-mark { background: var(--color-good-bg); color: var(--ad-good); }
.ad-guide-step[data-done="true"] .ad-step-title { color: var(--ad-muted); font-weight: 500; }
.ad-guide-step[data-next="true"] .ad-step-mark { background: var(--ad-accent); color: #ffffff; }
.ad-guide-step .ad-button { margin-top: 8px; }
@keyframes ad-shake {
	0%, 100% { transform: translateX(0); }
	20%, 60% { transform: translateX(-8px); }
	40%, 80% { transform: translateX(8px); }
}
.ad-shake {
	animation: ad-shake 0.44s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
	border-color: #fca5a5 !important;
}

/* Sub-views & Blurred Stock Onboarding Wizard */
.ad-subtabs {
	display: inline-flex;
	flex-wrap: wrap;
	gap: 6px;
	padding: 4px;
	border-radius: 12px;
	background: var(--ad-soft);
	border: 1px solid var(--ad-line);
}
.ad .ad-subtab {
	min-height: 36px;
	padding: 0 12px;
	border: 1px solid transparent;
	border-radius: 9px;
	background: transparent;
	color: var(--ad-muted) !important;
	font: inherit;
	font-size: 13px;
	font-weight: 600;
	cursor: pointer;
	transition: background-color .15s ease, color .15s ease;
}
.ad .ad-subtab[aria-selected="true"] {
	background: #ffffff !important;
	color: var(--ad-accent) !important;
	border-color: var(--ad-line);
	box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
	font-weight: 700;
}

.ad-modal-backdrop {
	position: fixed;
	inset: 0;
	z-index: 80;
	background: rgba(15, 23, 42, 0.56);
	backdrop-filter: blur(12px);
	-webkit-backdrop-filter: blur(12px);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 16px;
	overflow-y: auto;
	animation: ad-modal-fade 0.34s ease;
}
@keyframes ad-modal-fade {
	from { opacity: 0; }
	to { opacity: 1; }
}
.ad-modal {
	width: min(560px, 100%);
	max-height: min(84vh, 580px);
	display: flex;
	flex-direction: column;
	background: #ffffff;
	color: var(--ad-ink);
	border: 1px solid var(--ad-line-strong);
	border-radius: 20px;
	box-shadow: 0 30px 80px rgba(15, 23, 42, 0.34);
	overflow: hidden;
	animation: ad-modal-pop 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes ad-modal-pop {
	from { opacity: 0; transform: translateY(14px) scale(0.97); }
	to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes ad-step-enter {
	from { opacity: 0; transform: translateY(8px); }
	to { opacity: 1; transform: translateY(0); }
}
.ad-modal-head {
	display: flex;
	flex-wrap: nowrap;
	align-items: center;
	justify-content: space-between;
	gap: 10px 14px;
	padding: 12px 18px;
	border-bottom: 1px solid var(--ad-line);
	background: #ffffff;
}
.ad-modal-progress-wrap {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	padding: 8px 18px;
	background: var(--ad-canvas);
	border-bottom: 1px solid var(--ad-line);
}
.ad-modal-dots {
	display: flex;
	align-items: center;
	gap: 6px;
}
.ad .ad-modal-dot {
	width: 24px;
	height: 6px;
	padding: 0;
	border: 0;
	border-radius: 999px;
	background: var(--ad-line-strong);
	cursor: pointer;
	transition: width 0.25s ease, background-color 0.25s ease;
}
.ad .ad-modal-dot[data-active="true"] {
	width: 34px;
	background: var(--ad-accent);
}
.ad .ad-modal-dot[data-done="true"] {
	background: #16a34a;
}
.ad-modal-body {
	flex: 1;
	overflow-y: auto;
	padding: 14px 18px;
	display: grid;
	gap: 10px;
	align-content: start;
	animation: ad-step-enter 0.36s cubic-bezier(0.16, 1, 0.3, 1);
}
.ad-modal-foot {
	display: flex;
	flex-wrap: nowrap;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	padding: 14px 20px;
	border-top: 1px solid var(--ad-line);
	background: var(--ad-canvas);
}
.ad-modal-foot .ad-row {
	flex-wrap: nowrap;
	gap: 8px;
}
.ad-modal-foot .ad-button {
	white-space: nowrap;
}

.ad-photo-guide {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 10px;
	padding: 12px;
	border: 1px solid var(--ad-line);
	border-radius: 14px;
	background: var(--ad-canvas);
}
.ad-guide-tile {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 6px;
	padding: 10px 8px;
	border-radius: 10px;
	background: #ffffff;
	border: 1px solid var(--ad-line);
	text-align: center;
}
.ad-guide-tile strong { font-size: 12px; color: var(--ad-ink); }
.ad-guide-tile span { font-size: 11px; color: var(--ad-muted); line-height: 1.35; }

.ad-photo-slot {
	display: grid;
	gap: 8px;
	padding: 12px;
	border: 1px solid var(--ad-line);
	border-radius: 12px;
	background: var(--ad-canvas);
}
.ad-photo-slot-head {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
}
.ad-flow-badge {
	display: inline-flex;
	align-items: center;
	padding: 2px 8px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 700;
	letter-spacing: 0.02em;
	background: #eef2ff;
	color: #1e3a8a;
	border: 1px solid #c7d2fe;
	margin-left: 6px;
}
.ad-prompt-box {
	display: grid;
	gap: 6px;
	padding: 9px 10px;
	border-radius: 10px;
	border: 1px dashed #93c5fd;
	background: #f8fafc;
}
.ad-prompt-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	flex-wrap: wrap;
}
.ad-prompt-head strong {
	font-size: 12px;
	color: #1e3a8a;
}
.ad-prompt-text {
	margin: 0;
	padding: 8px 9px;
	border-radius: 8px;
	background: #ffffff;
	border: 1px solid #e2e8f0;
	font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 11px;
	line-height: 1.45;
	color: #334155;
	white-space: pre-wrap;
	word-break: break-word;
	max-height: 104px;
	overflow-y: auto;
}
.ad-input.is-error,
.ad-select.is-error {
	border-color: #ef4444 !important;
	background: #fff8f8 !important;
	box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.14);
}

@media (max-width: 640px) {
	.ad-wrap { padding: 18px 12px 56px; }
	.ad-card { padding: 16px; border-radius: 14px; }
	.ad .ad-tab { padding: 6px 12px; font-size: 13px; }
	.ad-order-actions { width: 100%; }
	.ad-order-actions .ad-button { flex: 1 1 auto; }
	.ad-modal { max-height: 92vh; border-radius: 16px; }
	.ad-modal-head, .ad-modal-progress-wrap, .ad-modal-body, .ad-modal-foot { padding-left: 14px; padding-right: 14px; }
	.ad-modal-foot { flex-wrap: wrap; }
	.ad-photo-guide { grid-template-columns: 1fr; }
}
`;

