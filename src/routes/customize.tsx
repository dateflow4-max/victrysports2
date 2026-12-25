import { createFileRoute } from "@tanstack/react-router";
import { JerseyCustomizer } from "../shop/ui/JerseyCustomizer";

export const Route = createFileRoute("/customize")({
	validateSearch: (search: Record<string, unknown>): { piece?: string; mode?: "team" | "single" } => ({
		...(typeof search.piece === "string" ? { piece: search.piece } : {}),
		...(search.mode === "team" || search.mode === "single" ? { mode: search.mode } : {}),
	}),
	component: JerseyCustomizer,
});
