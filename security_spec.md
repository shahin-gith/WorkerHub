# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner-Only Profile & PII**: `/users/{userId}` may only be read or written by the verified owner (`request.auth.uid == userId`).
2. **Verified Authorship**: Posts (`/posts/{postId}`), comments (`/posts/{postId}/comments/{commentId}`), reactions (`/posts/{postId}/reactions/{reactionId}`), and listings (`/listings/{listingId}`) require `request.auth != null && request.auth.token.email_verified == true` and strict UID ownership (`authorId`/`userId`/`ownerId == request.auth.uid`).
3. **Reaction Identity Lock**: Reaction document IDs must equal `<uid>_<emojiKey>` and `emojiKey` must be one of `['thumbsup', 'heart', 'fire', 'laugh', 'pray', 'clap']`. Users cannot create or delete another user's reaction.
4. **PII Isolation on Buy/Sell/Rent**: `/listings/{listingId}` stores zero phone/WhatsApp/email fields. Seller/buyer contact PII lives in `/listings/{listingId}/private/contact` and is readable ONLY by the listing owner, admin, or a verified user whose `/listings/{listingId}/contactAccess/{uid}` record has `acceptedTerms == true` and `status == 'approved'` (and parent listing `contactPolicy != 'hidden'`, `status != 'closed'`).
5. **Approval Integrity**: When a listing sets `contactPolicy == 'owner_approval'`, a requester CANNOT self-create `status: 'approved'`; they must create `status: 'pending'`, and only the listing owner can transition `status` to `'approved'` or `'declined'`.
6. **Terminal State Locking**: Once a listing `status == 'closed'`, non-admin updates are blocked and contact unlocking is blocked.
7. **Server Timestamps & Strict Keys**: Every `create` validates `createdAt == request.time`, every `update` validates `updatedAt == request.time`, and strict `hasAll` / `hasOnly` / `affectedKeys().hasOnly()` guards block shadow fields.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/posts/p1`.
2. Verified user creating `/posts/p1` with `authorId: 'someone-else'`.
3. Creating `/posts/p1` with shadow field `isPinned: true`.
4. Creating `/posts/p1` with forged past timestamp `createdAt: '2020-01-01'`.
5. Creating `/posts/missingPost/comments/c1` where parent post does not exist.
6. Deleting `/posts/p1/reactions/otherUid_heart` as non-owner.
7. Creating `/posts/p1/reactions/myUid_hacked` with unsupported `emojiKey: 'hacked'`.
8. Non-owner reading `/listings/l1/private/contact` without creating/getting approved `/contactAccess/{uid}`.
9. Requester creating `/listings/l1/contactAccess/myUid` with `status: 'approved'` on an `'owner_approval'` listing.
10. Requester creating `/listings/l1/contactAccess/myUid` with `acceptedTerms: false`.
11. Requester updating their own `/listings/l1/contactAccess/myUid` to `status: 'approved'`.
12. Non-owner updating `/listings/l1` or updating a closed listing (`status: 'closed'`).
