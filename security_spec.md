# Dukaan Khata — Firestore Security Specification

## 1. Security Architecture & Trust Boundary
- Every user's shop ledger is strictly **private and isolated** under `/users/{userId}/...`.
- Only **Google Sign-In** (`request.auth != null && request.auth.token.email_verified == true`) is allowed to read or write cloud records.
- Unauthenticated users continue using full offline-first `localStorage` + IndexedDB cleanly.
- No binary or base64 image blobs (`receiptId` image bytes, `avatarDataUrl`) and no AI API keys are ever stored in Firestore.

## 2. Collection Invariants
1. `/users/{userId}/ledgerMeta/{metaId}`
   - Only `metaId == "state"` is permitted.
   - `get`, `list`, `create`, `update`, `delete`: strictly requires `request.auth.uid == userId` and verified email.
   - On `list`, rule also asserts `resource.data.ownerId == request.auth.uid`.
   - `ownerId` and `createdAt` are immutable after creation.
   - `openingBalance` must be a non-negative integer `<= 100000000`.
   - `language` in `['ne', 'hi', 'en']`, `theme` in `['dark', 'light', 'system']`.
   - All string fields have strict upper bounds (`shopName <= 100`, `ownerName <= 100`, `budgetsJson/goalsJson/recurringJson/templatesJson <= 16000`).
2. `/users/{userId}/entries/{entryId}`
   - `entryId` must match valid safe ID regex and equal `request.resource.data.id`.
   - `get`, `list`, `create`, `update`, `delete`: strictly requires `request.auth.uid == userId` and verified email.
   - On `list`, rule also asserts `resource.data.ownerId == request.auth.uid`.
   - `ownerId` and `createdAt` are immutable after creation.
   - `amount` is a positive integer `1..100000000`.
   - `type`, `scope`, `category`, `source` strictly enum-validated.
   - `adDate` strictly validated as `YYYY-MM-DD`.
   - `bsYear` bounded `2070..2095`, `bsMonth` `1..12`, `bsDay` `1..32`.
   - `note <= 200`, `personName <= 100`.
   - Timestamps validated against `request.time`.

## 3. Dirty Dozen Attack Vectors Addressed
1. Cross-user read/list/write of `/users/{otherUid}/entries/*` -> DENIED (`uid != userId` and `resource.data.ownerId != uid`).
2. Unauthenticated read/write -> DENIED.
3. Unverified email spoofing -> DENIED (`email_verified == true` required).
4. Extra/injected fields on create or update (e.g. `isAdmin`, `apiKey`, `blob`) -> DENIED (`hasOnly` + `affectedKeys().hasOnly`).
5. Mutating `ownerId` or `createdAt` on update -> DENIED.
6. Negative, zero, float, or extreme rupee amounts -> DENIED (`int`, `>= 1`, `<= 100000000`).
7. Invalid enum values for `type`, `scope`, `category`, `source`, `language`, `theme` -> DENIED.
8. Oversized string payloads (>200 note, >16KB serialized settings JSON) -> DENIED.
9. Timestamp spoofing (future or backdated `createdAt`/`updatedAt`) -> DENIED (`== request.time`).
10. Wildcard document ID traversal or empty/oversized IDs -> DENIED (`isValidId`).
11. Creating mismatched `id` vs path `{entryId}` -> DENIED.
12. Deleting or hijacking another user's `ledgerMeta/state` -> DENIED.
