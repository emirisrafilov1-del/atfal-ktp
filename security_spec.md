# Security Spec — УРОК+

## Data Invariants
1. Unauthenticated requests are denied globally.
2. Users may only read/write their own `/users/{userId}` and `/users/{userId}/memberships/{classId}`.
3. Class subcollections (`students`, `ktpTopics`, `lessons`, `homeworks`, `submissions`, `attendance`, `messages`) require membership in `/classes/{classId}/members/{request.auth.uid}` (Master Gate).
4. Only the class owner (`ownerId == request.auth.uid`) can update/delete the class, manage roster/КТП/lessons/homework/attendance, or post in the `announcements` channel.
5. Students joining a class via `/classCodes/{code}` can only create a member document for their own `uid` with `role == 'student'` and cannot self-escalate to `'teacher'`.
6. Direct messages (`channel == 'direct'`) are readable only by the class teacher or the student owning that `threadId == request.auth.uid`.
7. All document IDs are validated with `isValidId()`, strings carry strict `.size()` limits, lists are bounded, and timestamps must match `request.time`.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read on `/classes/c1/messages`.
2. Shadow field `isAdmin: true` injected on `/classes/c1/messages/m1` create.
3. Forged `senderId` (different from `request.auth.uid`) in chat message.
4. Self-assigned `role: 'teacher'` when joining `/classes/c1/members/{attackerUid}`.
5. Student trying to post `channel: 'announcements'`.
6. Student reading another student's direct message thread (`threadId != request.auth.uid`).
7. Non-member listing `/classes/c1/students`.
8. Oversized 10KB `text` in chat message exceeding `2000` limit.
9. Client-spoofed `createdAt` timestamp (not `request.time`).
10. Overwriting immutable `ownerId` during class update.
11. Poisoned document ID (`../../evil` or >128 chars) on single-doc create.
12. `list` scraping on `/classCodes`.
