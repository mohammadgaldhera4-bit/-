# Security Specification — યાદગાર આઈસ ડીશ ગોલા (Yadgar Ice Dish Gola)

## 1. Data Invariants
1. **Verified Phone Identity on Orders**: A customer creating an order MUST be authenticated with a verified Firebase Auth phone number (`request.auth.token.phone_number`), and `order.customerPhone` MUST equal `request.auth.token.phone_number` (unless created by a verified admin).
2. **Owner-Only PII Isolation**: Customer phone numbers in `/users/{userId}` and `/orders/{orderId}` can ONLY be read by the owning UID (`resource.data.customerUid == request.auth.uid`) or a verified admin (`isAdmin()`). No blanket reads or client-delegated list queries are permitted.
3. **Immutable Identity & Timestamps**: `customerUid`, `customerPhone`, `tokenNumber`, and `createdAt` can never change after creation. `createdAt` and `updatedAt` must strictly equal `request.time`.
4. **Initial Status & Terminal State Lock**: Every newly created order MUST start in `status: 'pending'`. Customers can only transition their own `'pending'` order to `'cancelled'`. Once `'completed'` or `'cancelled'`, non-admins cannot alter the order.
5. **Admin Integrity**: Only verified admins (`email_verified == true` for the owner email or existing doc in `/admins/{uid}`) can edit `/menuItems`, `/shopConfig`, `/admins`, or progress orders to `preparing`, `ready`, or `completed`.
6. **Strict Schema & Bounds**: Every string, number, and array field is strictly bounded; shadow/unknown keys are rejected via `hasAll` + `hasOnly`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Order**: `POST /orders/ord_1` with no auth token -> `PERMISSION_DENIED`.
2. **Spoofed Phone Number**: Phone user `+919876543210` posts `customerPhone: "+919999999999"` -> `PERMISSION_DENIED`.
3. **Spoofed Customer UID**: User `uid_a` posts `customerUid: "uid_b"` -> `PERMISSION_DENIED`.
4. **Fake Initial Status**: Customer creates order with `status: "completed"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field**: Customer posts order with extra field `isPaid: true` -> `PERMISSION_DENIED`.
6. **Client-Forged Timestamp**: Customer posts `createdAt: "2020-01-01T00:00:00Z"` instead of server time -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/orders/` with 200-char ID or invalid chars (`$%^*`) -> `PERMISSION_DENIED`.
8. **Cross-User PII Read**: Customer `uid_a` attempts `get /users/uid_b` or `list /orders` without `customerUid == uid_a` -> `PERMISSION_DENIED`.
9. **Self-Assigned Admin**: Customer writes `/admins/uid_a` -> `PERMISSION_DENIED`.
10. **Unauthorized Price Edit**: Customer updates `/menuItems/stick-gola` setting `price: 1` -> `PERMISSION_DENIED`.
11. **Terminal State Override**: Customer tries to reopen their `'cancelled'` order back to `'pending'` -> `PERMISSION_DENIED`.
12. **Unverified Admin Email Spoof**: User with matching owner email but `email_verified: false` reads all orders -> `PERMISSION_DENIED`.
