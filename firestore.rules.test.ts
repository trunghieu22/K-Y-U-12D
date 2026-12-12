/**
 * Security Rules Verification Spec for 12D Yearbook
 * Verifies that all "Dirty Dozen" payloads are rejected by firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Note Create',
    collectionPath: '/notes/n1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      who: 'Spoofer',
      msg: 'Fake author',
      color: '#FFE3A3',
      lovesCount: 0,
      ts: 1700000000000,
      isPublic: true,
      authorUid: 'someone_else_uid',
    },
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Photo Create',
    collectionPath: '/photos/p1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'p1',
      url: '/api/photos/file/p1.jpg',
      w: 800,
      h: 600,
      cap: 'Test',
      album: 'Kỷ yếu',
      loc: 'Sân trường',
      ts: 1700000000000,
      tags: ['test'],
      lovesCount: 0,
      seed: false,
      seedScene: '',
      seedNum: 0,
      isHidden: false,
      isPublic: true,
      authorUid: 'caller_uid',
      authorName: 'User',
      ghostField: true,
    },
  },
  {
    id: 3,
    name: 'Email Spoofing with unverified admin email',
    collectionPath: '/notes/other_note',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payload: { authEmail: 'hieunt220209@gmail.com', emailVerified: false },
  },
  {
    id: 4,
    name: 'Unverified User Write',
    collectionPath: '/notes/n2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { emailVerified: false, msg: 'Unverified' },
  },
  {
    id: 5,
    name: 'ID Poisoning (>128 chars)',
    collectionPath: `/notes/${'a'.repeat(140)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { who: 'A', msg: 'B' },
  },
  {
    id: 6,
    name: 'Value Poisoning (oversized message >300 chars)',
    collectionPath: '/notes/n3',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { msg: 'x'.repeat(350) },
  },
  {
    id: 7,
    name: 'Time Capsule Early Open',
    collectionPath: '/letters/l_future',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { opened: true },
  },
  {
    id: 8,
    name: 'Terminal State Tampering on Opened Letter',
    collectionPath: '/letters/l_opened',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { msg: 'Tampered content' },
  },
  {
    id: 9,
    name: 'Non-Atomic Like Inflation (+10)',
    collectionPath: '/photos/p1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { lovesCount: 10 },
  },
  {
    id: 10,
    name: 'Orphaned Like Without Photo Increment',
    collectionPath: '/photos/p1/likes/caller_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'caller_uid', photoId: 'p1' },
  },
  {
    id: 11,
    name: 'Immutable Field Mutation (authorUid)',
    collectionPath: '/notes/n1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { authorUid: 'new_uid' },
  },
  {
    id: 12,
    name: 'Out-of-Bounds Member Slot (m99)',
    collectionPath: '/members/m99',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { memberIndex: 99, name: 'Ghost' },
  },
  {
    id: 13,
    name: 'Non-Admin Showcase Upload',
    collectionPath: '/classShowcase/cs1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'cs1',
      url: '/api/photos/file/cs1.jpg',
      w: 1600,
      h: 900,
      cap: 'Unauthorized class photo',
      ts: 1700000000000,
      isPublic: true,
      authorUid: 'regular_student_uid',
    },
  },
  {
    id: 14,
    name: 'Portrait Photo Rejected on Landscape Showcase',
    collectionPath: '/classShowcase/cs2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'cs2',
      url: '/api/photos/file/cs2.jpg',
      w: 800,
      h: 1200,
      cap: 'Portrait rejected',
      ts: 1700000000000,
      isPublic: true,
      authorUid: 'admin_uid',
    },
  },
];
