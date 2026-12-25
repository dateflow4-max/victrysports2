export function triggerFlyToBag(sourceEl?: Element | null, imageUrl?: string | null): void {
	if (typeof window === "undefined" || typeof document === "undefined") return;
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

	const targets = Array.from(
		document.querySelectorAll<HTMLElement>("[data-bag-target], .m-bag-btn, .fw-bag-pill"),
	);
	const visibleTarget =
		targets.find((el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0) ??
		targets[0];
	if (!visibleTarget) return;

	const endRect = visibleTarget.getBoundingClientRect();
	const endX = endRect.left + endRect.width / 2;
	const endY = endRect.top + endRect.height / 2;

	let startX = window.innerWidth / 2;
	let startY = window.innerHeight / 2;
	if (sourceEl) {
		const r = sourceEl.getBoundingClientRect();
		if (r.width > 0 || r.height > 0) {
			startX = r.left + r.width / 2;
			startY = r.top + r.height / 2;
		}
	}

	const flyer = document.createElement("div");
	flyer.setAttribute("aria-hidden", "true");
	Object.assign(flyer.style, {
		position: "fixed",
		left: `${startX - 20}px`,
		top: `${startY - 20}px`,
		width: "40px",
		height: "40px",
		borderRadius: "999px",
		zIndex: "9999",
		pointerEvents: "none",
		background: imageUrl ? `#ffffff url(${JSON.stringify(imageUrl)}) center / contain no-repeat` : "#2236FF",
		border: "2px solid #2236FF",
		boxShadow: "0 10px 26px rgba(34, 54, 255, 0.35)",
		transform: "translate3d(0, 0, 0) scale(1)",
	});

	document.body.appendChild(flyer);

	const dx = endX - startX;
	const dy = endY - startY;

	const anim = flyer.animate(
		[
			{ transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
			{ transform: `translate3d(${dx * 0.45}px, ${Math.min(dy * 0.45, -48)}px, 0) scale(0.86)`, opacity: 0.95, offset: 0.45 },
			{ transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.32)`, opacity: 0.25 },
		],
		{
			duration: 540,
			easing: "cubic-bezier(0.22, 1, 0.36, 1)",
			fill: "forwards",
		},
	);

	anim.onfinish = () => {
		flyer.remove();
		visibleTarget.animate(
			[
				{ transform: "scale(1)" },
				{ transform: "scale(1.16)" },
				{ transform: "scale(1)" },
			],
			{ duration: 240, easing: "ease-out" },
		);
	};
}
