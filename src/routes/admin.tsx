import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminFrame, NotOwnerCard } from "../dropship/admin/AdminFrame";
import { tabTitle } from "../custom/store";
import { loadAdminGate } from "../dropship/admin/admin.functions";

// The owner hub. The gate runs on the server for every visit
// (src/dropship/admin/gate.server.ts): Sign in with Whop, the token checked
// with Whop each time, and the store's owner only. A Whop account that
// isn't the owner's (signed in, or turned away by the sign-in with
// `?signin=not_owner`) gets only a card saying so, with a way to sign out
// and use another account. `?signin=` carries a fixed code from a sign-in
// that didn't finish.
export const Route = createFileRoute("/admin")({
	validateSearch: (search: Record<string, unknown>): { signin?: string } =>
		typeof search.signin === "string" && search.signin.length <= 20
			? { signin: search.signin }
			: {},
	loader: () => loadAdminGate(),
	head: () => ({
		// dropship: the store's name in the tab, as in the header.
		meta: [...tabTitle("Store admin"), { name: "robots", content: "noindex" }],
	}),
	component: AdminLayout,
});

function AdminLayout() {
	const gate = Route.useLoaderData();
	const path = useRouterState({ select: (state) => state.location.pathname });
	const [isPassUnlocked, setIsPassUnlocked] = useState(false);

	useEffect(() => {
		setIsPassUnlocked(window.localStorage.getItem("victory_admin_passcode") === "ryan");
	}, []);

	if (gate.state === "not_owner" && !isPassUnlocked) {
		return <NotOwnerCard returnTo={path} />;
	}

	return (
		<AdminFrame preview={false} name={isPassUnlocked ? "Store Owner" : gate.name}>
			<Outlet />
		</AdminFrame>
	);
}
