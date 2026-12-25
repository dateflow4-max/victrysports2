# Security Spec — Victory Sports Hub UG

## Entities & Access Invariants
1. **Default Deny**: `match /{document=**} { allow read, write: if false; }` is declared first.
2. **`/pieces/{pieceId}`** (Public Catalog)
   - `read`: Public (`true`) so visitors browse jerseys, footwear, balls, and shin guards without sign-in.
   - `create`, `update`, `delete`: Restricted exclusively to verified store admin (`isAdmin()`, i.e. `request.auth.token.email_verified == true && (request.auth.token.email == 'dateflow2.0@gmail.com' || exists(/databases/$(database)/documents/admins/$(request.auth.uid)))`).
   - Strict field validation (`hasOnly`), bounded strings, non-negative integer `priceUgx`, boolean `sold`, array `photos` (`<= 8` items, each bounded), immutable `createdAt == request.time` on create, `updatedAt == request.time`.
3. **`/gallery/{photoId}`** (Store Interior Gallery)
   - `read`: Public (`true`).
   - `create`, `update`, `delete`: Verified admin only (`isAdmin()`), strict field validation and bounded strings.
4. **`/orders/{orderId}`** (WhatsApp Customer Orders — PII Protected)
   - `read`, `update`, `delete`: Verified admin only (`isAdmin()`). Guest shoppers NEVER list or read arbitrary orders (protects customer phone, email, street address, and GPS pin).
   - `create`: Validated guest order creation (`isValidId(orderId)` and `isValidOrderCreate(incoming())`) enforcing `status == 'pending'`, `totalUgx >= 0`, `currency == 'ugx'`, `items.size() >= 1 && items.size() <= 50`, bounded strings, `createdAt == request.time`, `updatedAt == request.time`.
5. **`/admins/{uid}`** (Admin Registry)
   - `read`, `create`, `update`, `delete`: Verified admin only (`isAdmin()`).

## Dirty Dozen Payload Checks
- Unauthenticated `write`/`delete` on `/pieces/*` or `/gallery/*`: DENIED.
- Unauthenticated `get` or `list` on `/orders` or `/admins`: DENIED.
- Authenticated non-admin (`evil@example.com`) `read` on `/orders` or `write` on `/pieces`: DENIED.
- Client spoofing `status: 'completed'` or injecting unknown fields on `/orders` create: DENIED.
- Client backdating `createdAt` or mutating `createdAt` on `/pieces` update: DENIED.
- Non-integer `priceUgx` or negative `totalUgx` or `items.size() > 50`: DENIED.
- Malformed doc ID (`..`, `/`, > 100 chars): DENIED.
