# Security Spec — نِظام الصّحوة Cloud Saves

## Data Invariants
1. A document at `/playerSaves/{userId}` may only be created, read, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `request.resource.data.ownerId == request.auth.uid`.
2. `list` queries on `/playerSaves` are strictly forbidden to prevent scanning or enumerating other players' save files.
3. No email, phone number, or personally identifiable information (PII) is stored in `/playerSaves/{userId}`.
4. `ownerId` and `createdAt` are immutable after document creation.
5. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
6. Every numeric stat, currency, inventory quantity, faction value, and array size is bounded to prevent resource poisoning or denial-of-wallet blobs.
7. Unknown shadow fields are strictly rejected via `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## Dirty Dozen Adversarial Payloads
1. **Unauthenticated read/write**: `auth = null` reads or writes `/playerSaves/userA` -> `PERMISSION_DENIED`.
2. **Cross-user theft**: `auth.uid = userB` reads `/playerSaves/userA` -> `PERMISSION_DENIED`.
3. **Identity spoofing on create**: `auth.uid = userA` creates `/playerSaves/userA` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
4. **Collection enumeration**: `auth.uid = userA` runs `list /playerSaves` -> `PERMISSION_DENIED`.
5. **Shadow ghost field on create**: adds `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Shadow ghost field on update**: modifies `isVerified: true` -> `PERMISSION_DENIED`.
7. **Immutable field mutation**: updates `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
8. **Client timestamp forgery**: sets `updatedAt` to a past/future client timestamp -> `PERMISSION_DENIED`.
9. **ID poisoning**: writes to `/playerSaves/../../bad$id` or >128 char ID -> `PERMISSION_DENIED`.
10. **String/list bloat**: sets `playerName` to 500 chars or `inventory` to 100 items -> `PERMISSION_DENIED`.
11. **Value poisoning**: sets `level: 999999` or `gold: -50` or `rank: "GOD"` -> `PERMISSION_DENIED`.
12. **Unverified email write**: `auth.token.email_verified = false` attempts create/update -> `PERMISSION_DENIED`.
