import { createFileRoute } from "@tanstack/react-router";
import { tabTitle } from "../custom/store";
import { StoreGallery } from "../shop/ui/StoreGallery";

export const Route = createFileRoute("/gallery")({
	head: () => ({
		meta: tabTitle("Store Gallery"),
	}),
	component: StoreGallery,
});
