/**
 * Security Rules Unit & Red-Team Test Specification (Emulator Test Matrix)
 * Covers positive owner/guest flows and the "Dirty Dozen" adversarial vectors.
 */
export const DIRTY_DOZEN_CASES = [
  { name: "unauth_write_pieces", path: "/pieces/hacked-kit", auth: null, expected: "DENIED" },
  { name: "unauth_read_orders", path: "/orders/VS-1234", auth: null, expected: "DENIED" },
  { name: "non_admin_read_orders", path: "/orders/VS-1234", auth: { email: "buyer@example.com", email_verified: true }, expected: "DENIED" },
  { name: "non_verified_admin_spoof", path: "/pieces/fake", auth: { email: "dateflow2.0@gmail.com", email_verified: false }, expected: "DENIED" },
  { name: "order_status_spoof_completed", path: "/orders/VS-999", data: { status: "completed" }, expected: "DENIED" },
  { name: "order_extra_field_injection", path: "/orders/VS-999", data: { isAdmin: true }, expected: "DENIED" },
  { name: "piece_negative_price", path: "/pieces/test", data: { priceUgx: -5000 }, expected: "DENIED" },
  { name: "piece_backdated_timestamp", path: "/pieces/test", data: { createdAt: "2020-01-01T00:00:00Z" }, expected: "DENIED" },
  { name: "order_oversized_items", path: "/orders/VS-999", data: { itemsCount: 51 }, expected: "DENIED" },
  { name: "admin_elevation_self_write", path: "/admins/attacker-uid", auth: { email: "attacker@example.com", email_verified: true }, expected: "DENIED" },
  { name: "admin_update_mutation", path: "/admins/uid", data: { email: "other@example.com" }, expected: "DENIED" },
  { name: "guest_create_valid_pending_order", path: "/orders/VS-1001", data: { status: "pending", currency: "ugx" }, expected: "ALLOWED" },
] as const;
