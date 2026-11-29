# WearWhere Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`private/profile`, `garments`, `disposedGarments`, `homeZones`, `calendarOutfits`, `trips`, `savedLooks`, `vtonPhotos`) may only be read or mutated by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Identity & Parent Integrity**: Every record must carry `uid == request.auth.uid` on creation and preserve `uid == existing().uid` and `id == existing().id` on update. Subcollection writes validate the parent `/users/{userId}` user document.
3. **PII Isolation**: User personal information (`email`, `fullName`, `city`, `avatarUrl`) lives exclusively in `/users/{userId}/private/profile`, accessible only to the verified owner.
4. **Volumetric & Schema Boundaries**: All strings enforce explicit `.size()` bounds matching `firebase-blueprint.json` (`id <= 128`, `name <= 120`, `image/avatarUrl <= 240000`, etc.). All lists enforce strict `.size()` limits (`wornTodayIds <= 30`, `garmentNames <= 30`, `dailyPlans <= 31`, `items <= 100`). Unknown ghost keys are rejected via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
5. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on creation and update.
6. **Disposal Immutability**: `disposedGarments` records represent settled financial outcomes (`sold`, `donated`, `discarded`) and forbid in-place updates (`allow update: if false;`), permitting only verified owner creation or deletion upon wardrobe restoration.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: Creating a garment with `request.auth == null`. Expected: `PERMISSION_DENIED`.
2. **Email Spoofing (`email_verified == false`)**: Owner UID matches, `email` matches, but `request.auth.token.email_verified == false`. Expected: `PERMISSION_DENIED`.
3. **Cross-Tenant Ownership Spoof**: User A (`uid: "userA"`) writes `/users/userB/garments/g1` or `/users/userA/garments/g1` with `uid: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Cross-Tenant PII Read**: User A reads `/users/userB/private/profile`. Expected: `PERMISSION_DENIED`.
5. **ID Poisoning**: Document path ID exceeds 128 chars or contains disallowed characters (`g$../hack`). Expected: `PERMISSION_DENIED`.
6. **Shadow / Ghost Field Injection**: Garment create or update includes undeclared field `{ isAdmin: true }`. Expected: `PERMISSION_DENIED`.
7. **Oversized Image / String Exhaustion**: Garment `image` exceeds `240000` bytes or `name` exceeds `120` chars. Expected: `PERMISSION_DENIED`.
8. **Type Poisoning**: Updating garment `price` with a string `"free"` or negative number `-10`. Expected: `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Setting `createdAt` or `updatedAt` to a client timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
10. **Immortal Field Mutation**: Updating `uid` or `createdAt` on an existing garment or homeZone. Expected: `PERMISSION_DENIED`.
11. **Unbounded Array Attack**: Pushing 35 items into `garmentNames` on a `calendarOutfit` (limit 30) or 105 items into `trip.items` (limit 100). Expected: `PERMISSION_DENIED`.
12. **Terminal Disposal Record Tampering**: Updating `recoveredAmount` or `outcome` in `/users/{userId}/disposedGarments/{recordId}`. Expected: `PERMISSION_DENIED`.
