import { createFileRoute } from "@tanstack/react-router";
import { JerseyCustomizer } from "../shop/ui/JerseyCustomizer";

export const Route = createFileRoute("/customize")({
	validateSearch: (search: Record<string, unknown>): { piece?: string } =>
		typeof search.piece === "string" ? { piece: search.piece } : {},
	component: JerseyCustomizer,
});
