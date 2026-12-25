import { createFileRoute } from "@tanstack/react-router";
import type { CustomOrderRecord, CustomOrderStatus } from "../shop/custom-orders";

// Edge-safe shared order store for Victory Sports custom & mobile-paid orders.
// Works uniformly in Vite dev and Cloudflare Worker runtimes alongside localStorage mirroring.
const globalOrders = globalThis as unknown as {
	__victoryCustomOrders?: CustomOrderRecord[];
};

function getOrders(): CustomOrderRecord[] {
	if (!globalOrders.__victoryCustomOrders) {
		globalOrders.__victoryCustomOrders = [];
	}
	return globalOrders.__victoryCustomOrders;
}

export const Route = createFileRoute("/api/custom-orders")({
	server: {
		handlers: {
			GET: async () => {
				return Response.json({ orders: getOrders() });
			},
			POST: async ({ request }) => {
				try {
					const body = (await request.json()) as {
						action?: string;
						order?: CustomOrderRecord;
						id?: string;
						status?: CustomOrderStatus;
					};
					const orders = getOrders();
					if (body.action === "status" && body.id && body.status) {
						globalOrders.__victoryCustomOrders = orders.map((entry) =>
							entry.id === body.id ? { ...entry, status: body.status! } : entry,
						);
						return Response.json({ ok: true });
					}
					if (body.order && typeof body.order.id === "string") {
						globalOrders.__victoryCustomOrders = [
							body.order,
							...orders.filter((entry) => entry.id !== body.order!.id),
						].slice(0, 150);
						return Response.json({ ok: true, order: body.order });
					}
					return Response.json({ error: "invalid_payload" }, { status: 400 });
				} catch {
					return Response.json({ error: "bad_request" }, { status: 400 });
				}
			},
		},
	},
});
