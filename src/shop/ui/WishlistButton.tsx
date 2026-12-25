import type React from "react";
import { useWishlistStore, type WishlistItem } from "../../lib/wishlist";

export function WishlistButton(props: {
	item: WishlistItem;
	className?: string;
	style?: React.CSSProperties;
	size?: number;
	label?: boolean;
}) {
	const { item, className, style, size = 20, label = false } = props;
	const items = useWishlistStore((state) => state.items);
	const toggleItem = useWishlistStore((state) => state.toggleItem);
	const isSaved = items.some((i) => i.id === item.id || i.slug === item.slug);

	const handleClick = (e: React.MouseEvent) => {
		e.preventDefault();
		e.stopPropagation();
		toggleItem(item);
	};

	return (
		<button
			type="button"
			onClick={handleClick}
			aria-label={isSaved ? `Remove ${item.title} from wishlist` : `Add ${item.title} to wishlist`}
			aria-pressed={isSaved}
			className={className}
			style={{
				display: "inline-flex",
				alignItems: "center",
				justifyContent: "center",
				gap: 6,
				background: isSaved ? "rgba(239, 68, 68, 0.1)" : "rgba(255, 255, 255, 0.85)",
				border: isSaved ? "1px solid rgba(239, 68, 68, 0.4)" : "1px solid rgba(0, 0, 0, 0.12)",
				color: isSaved ? "#ef4444" : "var(--ink, #121212)",
				borderRadius: 999,
				cursor: "pointer",
				padding: label ? "6px 14px" : "8px",
				backdropFilter: "blur(6px)",
				WebkitBackdropFilter: "blur(6px)",
				transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
				...style,
			}}
		>
			<svg
				width={size}
				height={size}
				viewBox="0 0 24 24"
				fill={isSaved ? "#ef4444" : "none"}
				stroke={isSaved ? "#ef4444" : "currentColor"}
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
				style={{
					transform: isSaved ? "scale(1.08)" : "scale(1)",
					transition: "transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
				}}
			>
				<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
			</svg>
			{label ? (
				<span style={{ fontSize: 13, fontWeight: 600, letterSpacing: "-0.01em" }}>
					{isSaved ? "Saved" : "Save"}
				</span>
			) : null}
		</button>
	);
}
