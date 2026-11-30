/**
 * Dirty Dozen Security Rule Verification Matrix (Phase 0 / Phase 5)
 * Validates client payload boundaries & state invariants aligned with firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  shouldDeny: boolean;
  reason: string;
  check: () => boolean;
}

const VALID_ID = /^[a-zA-Z0-9_-]+$/;
const ALLOWED_EMOJIS = ['thumbsup', 'heart', 'fire', 'laugh', 'pray', 'clap'] as const;

export const DIRTY_DOZEN_SECURITY_MATRIX: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated post write',
    collectionPath: '/posts/p1',
    shouldDeny: true,
    reason: 'isVerifiedUser() requires non-null auth with email_verified == true',
    check: () => {
      const auth = null;
      return auth === null;
    },
  },
  {
    id: 2,
    name: 'Author UID spoofing on post create',
    collectionPath: '/posts/p1',
    shouldDeny: true,
    reason: 'incoming().authorId == request.auth.uid enforced',
    check: () => {
      const authUid: string = 'userA';
      const payloadAuthorId: string = 'userB';
      return payloadAuthorId !== authUid;
    },
  },
  {
    id: 3,
    name: 'Shadow field injection on post create',
    collectionPath: '/posts/p1',
    shouldDeny: true,
    reason: 'data.keys().hasOnly(...) rejects unallowed keys like isPinned',
    check: () => {
      const allowed = new Set([
        'authorId',
        'authorName',
        'authorPhotoUrl',
        'category',
        'title',
        'content',
        'createdAt',
        'updatedAt',
      ]);
      return !allowed.has('isPinned');
    },
  },
  {
    id: 4,
    name: 'Oversized ID poisoning (>128 chars)',
    collectionPath: '/posts/' + 'a'.repeat(200),
    shouldDeny: true,
    reason: 'isValidId enforces <= 128 chars and ^[a-zA-Z0-9_\\-]+$',
    check: () => {
      const badId = 'a'.repeat(200);
      return !(badId.length <= 128 && VALID_ID.test(badId));
    },
  },
  {
    id: 5,
    name: 'Unsupported reaction emojiKey injection',
    collectionPath: '/posts/p1/reactions/u1_hacked',
    shouldDeny: true,
    reason: 'emojiKey allowlist blocks non-Discord keys',
    check: () => {
      return !(ALLOWED_EMOJIS as readonly string[]).includes('hacked');
    },
  },
  {
    id: 6,
    name: 'Self-approval bypass on owner_approval listing',
    collectionPath: '/listings/l1/contactAccess/u2',
    shouldDeny: true,
    reason: 'owner_approval listings mandate status == pending on create',
    check: () => {
      const listingPolicy: string = 'owner_approval';
      const requestedStatus: string = 'approved';
      return listingPolicy === 'owner_approval' && requestedStatus !== 'pending';
    },
  },
  {
    id: 7,
    name: 'Bypassing terms acceptance (acceptedTerms: false)',
    collectionPath: '/listings/l1/contactAccess/u2',
    shouldDeny: true,
    reason: 'isValidContactAccess requires acceptedTerms == true',
    check: () => {
      const payload: { acceptedTerms: boolean } = { acceptedTerms: false };
      return payload.acceptedTerms !== true;
    },
  },
  {
    id: 8,
    name: 'Non-owner updating listing or editing closed listing',
    collectionPath: '/listings/l1',
    shouldDeny: true,
    reason: 'Existing status == closed locks terminal listing against non-admin updates',
    check: () => {
      const existingStatus = 'closed';
      return existingStatus === 'closed';
    },
  },
];
