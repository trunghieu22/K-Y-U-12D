# Security Specification — 12D Yearbook (`kyeu-12d`)

## 1. Data Invariants
1. **Public Read Scope**: Every document in `/photos`, `/members`, `/notes`, `/letters`, and `/timeline` must have `isPublic == true`. List queries must evaluate `resource.data.isPublic == true`.
2. **Verified Identity for Writes**: All create, update, and delete operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Creator Ownership**: Creating a photo, note, letter, timeline entry, or like requires `authorUid == request.auth.uid` (or `userId == request.auth.uid`).
4. **Atomic Likes**: Incrementing or decrementing `lovesCount` on `/photos/{photoId}` or `/notes/{noteId}` is strictly coupled via `existsAfter`/`getAfter` with creating or deleting the caller's `/likes/{request.auth.uid}` subcollection document.
5. **Time-Capsule Lock**: A `TimeCapsuleLetter` cannot be marked `opened: true` before `request.time.toMillis() >= existing().openAt`, and once `opened == true`, it cannot be modified again (except deletion by author/admin).
6. **Temporal Integrity**: `createdAt` is immutable after creation and must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update. `TimelineEntry.sortTs` must be on or after `2026-09-05`.
7. **ID Poisoning Guard**: All document IDs are validated with `^[a-zA-Z0-9_\\-]+$` and length <= 128. Member document IDs are constrained to `^m([0-9]|[12][0-9]|3[0-6])$`.
8. **Admin Landscape Showcase**: Creating, editing, or deleting `/classShowcase/{photoId}` requires `isAdmin()` (verified admin email or `/admins/{uid}` entry) and enforces landscape dimensions (`w > h`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing (Note Create)**: `{ who: "Hacker", msg: "Hi", color: "#FFE3A3", lovesCount: 0, ts: 1700000000000, isPublic: true, authorUid: "victim_uid", createdAt: REQUEST_TIME, updatedAt: REQUEST_TIME }` -> Expect `PERMISSION_DENIED`.
2. **Shadow Field Injection (Photo Create)**: Valid photo payload plus `ghostAdminFlag: true` -> Expect `PERMISSION_DENIED`.
3. **Email Spoofing (Admin Override)**: User with `email: "hieunt220209@gmail.com"` and `email_verified: false` attempting admin delete -> Expect `PERMISSION_DENIED`.
4. **Unverified User Write (Note Create)**: Authenticated user with `email_verified: false` creating a note -> Expect `PERMISSION_DENIED`.
5. **Resource Poisoning (ID > 128 chars)**: Creating `/notes/{150-char-id}` -> Expect `PERMISSION_DENIED`.
6. **Value Poisoning (Oversized Message)**: Creating a note with `msg` length > 300 chars -> Expect `PERMISSION_DENIED`.
7. **State Shortcutting (Time Capsule Early Open)**: Updating a letter with `openAt` in the future to `opened: true` -> Expect `PERMISSION_DENIED`.
8. **Terminal State Tampering (Modify Opened Letter)**: Updating `msg` or `opened` on a letter where `existing().opened == true` -> Expect `PERMISSION_DENIED`.
9. **Like Count Inflation (Non-Atomic Update)**: Updating `lovesCount` by `+10` without creating `/likes/{uid}` -> Expect `PERMISSION_DENIED`.
10. **Orphaned Like Creation**: Creating `/photos/{photoId}/likes/{uid}` without atomically incrementing `Photo.lovesCount` -> Expect `PERMISSION_DENIED`.
11. **Immutable Field Modification**: Updating `authorUid` or `createdAt` on an existing note/photo -> Expect `PERMISSION_DENIED`.
12. **Invalid Member Slot**: Creating `/members/m99` (outside `m0..m35`) -> Expect `PERMISSION_DENIED`.
