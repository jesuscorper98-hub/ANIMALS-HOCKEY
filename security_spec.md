# Avengers Hockey — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Owner-Only PII Isolation (`/users/{uid}`)**: A user account document contains `email` (PII) and progression state. Only `request.auth.uid == uid` with `email_verified == true` may `get`, `create`, or `update` it. Collection `list` and `delete` are strictly denied.
2. **Global Username Uniqueness (`/usernames/{username}`)**: Each document ID is a lowercase handle matching `^[a-z0-9._-]{3,20}$`. Only single-doc `get` is permitted for authenticated users (to check availability). `list` and `update` are denied. `create` requires `!exists(...)` and `incoming().uid == request.auth.uid`. `delete` requires `existing().uid == request.auth.uid` (for atomic username rename transactions).
3. **Immutable Unique Player ID (`/playerTags/{tagId}`)**: Each document ID is a 6-digit string `^[0-9]{6}$` representing `#123456`. Single-doc `get` is permitted for authenticated collision checks; `list`, `update`, and `delete` are strictly denied. `create` requires `!exists(...)` and `incoming().uid == request.auth.uid`.
4. **Immutable Core Fields**: `uid`, `email`, `playerTag`, and `createdAt` on `/users/{uid}` cannot be altered after creation.
5. **Temporal Integrity**: `createdAt == request.time` on creation and `updatedAt == request.time` on creation and update.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-User Read**: User B calls `get(/users/userA)` -> DENIED (`uid != request.auth.uid`).
2. **User Scraping**: User A calls `list(/users)` -> DENIED (`allow list: if false`).
3. **Shadow Field Injection**: User A creates `/users/userA` with extra field `isAdmin: true` -> DENIED (`keys().hasOnly(...)`).
4. **Identity Spoofing**: User A creates `/users/userA` with `uid: "userB"` -> DENIED (`data.uid == uid`).
5. **Unverified Email Write**: User with `email_verified: false` attempts `create` on `/users/userA` -> DENIED (`isVerified()`).
6. **Uppercase / Illegal Username**: User A creates `/usernames/Iron_Man!` -> DENIED (`isValidUsernameId` regex).
7. **Username Hijack**: User B attempts `delete` or `create` over existing `/usernames/spidey` owned by User A -> DENIED (`!exists` / `existing().uid == request.auth.uid`).
8. **Username Scraping**: User A calls `list(/usernames)` -> DENIED (`allow list: if false`).
9. **PlayerTag Mutation**: User A updates `/users/userA` changing `playerTag` from `#123456` to `#000001` -> DENIED (`affectedKeys().hasOnly(...)` + immutability check).
10. **PlayerTag Deletion**: User A calls `delete(/playerTags/123456)` -> DENIED (`allow delete: if false`).
11. **Oversized Payload / Array Flooding**: User A updates `titles` with 10 entries or `avatarValue` > 45000 chars -> DENIED (size checks in `isValidUserDoc`).
12. **Client Timestamp Forgery**: User A writes `updatedAt: 2020-01-01T00:00:00Z` instead of `serverTimestamp()` -> DENIED (`incoming().updatedAt == request.time`).

## 3. Online Matchmaking & Live Match Rooms (`/onlineQueue`, `/onlineMatches`)
- **Zero PII**: Only public handle (`username`), `#XXXXXX` tag, sprite/avatar preview, 5-player lineup, character levels, and WebRTC signaling/sync payloads exist in these collections.
- **Guest Isolation**: Guests must use `guest_*` IDs, `invitado_######` automatic usernames, and sprite-only avatars; verified Google accounts must match `request.auth.uid`.
- **Atomic Pairing & Clean Re-Entry**: Pairing requires `existsAfter(/onlineMatches/{matchId})` in the same transaction; owners may cleanly re-enter `onlineQueue` (`waiting`) if a prior ticket remains.
- **Single-Diff Match Validation & Terminal Locking**: `onlineMatches` updates validate actor ownership and mutable field allowlists with a single `diff()` evaluation (preserving immutable `matchId`, `hostId`, `guestId`, `hostProfile`, `guestProfile`, and `createdAt`); once `status == 'finished'`, all further updates are rejected.

## 4. Friends System & PII-Free Public Profiles (`/publicProfiles`, `/friendRequests`, `/friendships`)
- **Verified Google-Only Access**: Every read and write on `/publicProfiles`, `/friendRequests`, and `/friendships` requires `isVerified()` (`request.auth != null && request.auth.token.email_verified == true`), blocking guests and unverified accounts completely.
- **PII Isolation (Split Collection)**: `/publicProfiles/{uid}` stores only public gameplay identity (`uid`, `playerTag`, `username`, `avatarType`, `avatarValue`, `titles`, `globalTrophies`, `highestGlobalTrophies`, `heroTrophies`, `unlockedIds`, `lineup`, `updatedAt`) with `allow list: if false` so accounts cannot be scraped. Private `email` stays strictly inside `/users/{uid}`.
- **Target Verification on Friend Request**: Creating `/friendRequests/{fromUid__toUid}` enforces `fromUid == request.auth.uid`, `fromUid != toUid`, `exists(/playerTags/{tagId})` matching `toUid`, no duplicate/reverse pending request, and no existing friendship.
- **Atomic Acceptance Guarantee**: Creating `/friendships/{userA__userB}` requires `acceptedBy == request.auth.uid`, verifies an incoming `/friendRequests/{otherUid__request.auth.uid}` exists prior to the write, and uses `!existsAfter(...)` to guarantee that the request is deleted atomically in the exact same transaction.
- **Scoped List Queries**: `/friendRequests` list enforces `resource.data.fromUid == request.auth.uid || resource.data.toUid == request.auth.uid || isAdmin()`; `/friendships` list enforces `request.auth.uid in resource.data.memberUids || isAdmin()`.
- **Adversarial Payloads Blocked**:
  1. Guest or unverified user attempting to read or send friend requests -> DENIED (`isVerified()`).
  2. Scraping `/publicProfiles` via `list` -> DENIED (`allow list: if false`).
  3. Forging a friendship without an incoming friend request -> DENIED (`exists(/friendRequests/...)`).
  4. Accepting a friend request without atomically deleting the pending request -> DENIED (`!existsAfter(/friendRequests/...)`).
  5. Sending a friend request spoofing another player as `fromUid` -> DENIED (`incoming().fromUid == request.auth.uid`).
  6. Sending a friend request to a nonexistent `#ID` -> DENIED (`exists(/playerTags/...)` + UID match).
  7. Injecting shadow fields into `publicProfiles`, `friendRequests`, or `friendships` -> DENIED (`keys().hasOnly(...)`).

