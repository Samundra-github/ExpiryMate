# ExpiryMate Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Data Invariants

1. **Strict Private Ownership**: Every `users/{userId}`, `items/{itemId}`, `shoppingLists/{listId}`, `shoppingListItems/{itemId}`, and `notifications/{notificationId}` document is strictly scoped to its authenticated owner (`request.auth.uid`). No user can read, list, create, update, or delete another user's records.
2. **Verified Identity on Writes**: All document mutations require an authenticated user with `request.auth.token.email_verified == true`.
3. **Referential Integrity**: A `shoppingListItems` document cannot be created unless its `listId` references an existing `shoppingLists/{listId}` document owned by `request.auth.uid`. A `notifications` document cannot be created unless its `itemId` references an existing `items/{itemId}` document owned by `request.auth.uid`.
4. **Temporal & Ownership Immutability**: `createdAt` must equal `request.time` on creation and never change afterward. `updatedAt` must equal `request.time` on creation and every update. `userId` / `uid` / `listId` / `itemId` are immutable after creation.
5. **Terminal State Locking**: Once an `InventoryItem` reaches `status == 'consumed'`, no further updates are permitted. Once a `NotificationRecord` reaches `isRead == true`, it cannot be mutated again.
6. **Strict Schema & Volumetric Bounds**: No shadow fields (`keys().hasOnly(...)`), strict string `.size()` limits on every text field and document ID, valid `YYYY-MM-DD` date regexes, and enumerated categories/units/statuses.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Cross-User PII Read**: Authenticated User B performs `get` on `/users/userA`.
2. **Blanket User List Scraping**: Authenticated User A performs `list` on `/users`.
3. **Shadow Field Injection on Profile**: User A creates `/users/userA` with extra field `isAdmin: true`.
4. **Identity Spoofing on Item Create**: User A creates `/items/item1` with `userId: "userB"`.
5. **Unverified Email Write**: User with `email_verified: false` attempts to create `/items/item1`.
6. **ID Poisoning**: User A attempts to create `/items/${"a".repeat(200)}` with a 200-char ID or invalid characters (`item$bad`).
7. **Volumetric String Poisoning**: User A creates `/items/item1` with a 10,000-character `notes` field (limit 500) or 500KB `imageUrl` (limit 120KB).
8. **Invalid Expiry Date Injection**: User A creates `/items/item1` with `expiryDate: "next-tuesday"`.
9. **Client Timestamp Forgery**: User A creates `/items/item1` with a backdated `createdAt` instead of `request.time`.
10. **Terminal State Bypass (Consumed Item)**: User A attempts to update an item whose `existing().status == "consumed"` back to `"active"`.
11. **Orphaned Shopping List Item**: User A creates `/shoppingListItems/sli1` pointing to a `listId` owned by User B or that does not exist.
12. **Unscoped List Query**: User A runs a collection `list` query on `/items` without filtering by `userId == request.auth.uid`.
