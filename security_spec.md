# CampusGenie Firestore Security Specification

## 1. Data Invariants
1. **Owner & Identity Integrity**: Every document under `/users/{userId}` and its subcollections (`private`, `chatSessions`, `messages`, `studySets`, `pdfAnalyses`, `timetable`, `attendance`, `studyPlanner`) belongs strictly to `{userId}` matching `request.auth.uid` with `email_verified == true`.
2. **RBAC Escalation Prevention**: Users creating `/users/{userId}` can only self-assign `'student'` or `'faculty'` unless `isAdmin()` is true. Profile updates forbid modifying `role` unless `isAdmin()` is true.
3. **PII Isolation**: Private contact data (`email`, `campusId`) resides exclusively in `/users/{userId}/private/{docId}` and is readable/writable only by `isOwner(userId)` or `isAdmin()`.
4. **Master Gate on Chat Messages**: Messages in `/users/{userId}/chatSessions/{sessionId}/messages/{messageId}` require the parent `chatSession` document to exist and have `userId == request.auth.uid`.
5. **Temporal & Relational Integrity**: `createdAt` and `updatedAt` timestamps must equal `request.time`; `createdAt` and ownership/author IDs are immutable after creation.
6. **Faculty & Admin Publishing**: Published `campusNotices`, `exams`, and `academicResources` are readable by verified campus users; Faculty can author and manage only their own notices, exams, and study materials, while Administrators manage campus-wide records, `departments`, `campusEvents`, and `appSettings`.
7. **Student Query Privacy & Terminal Locking**: `studentQueries` are readable only by the submitting student (`studentId == request.auth.uid`) or `isFacultyOrAdmin()`, and resolved queries are locked except to `isAdmin()`.
8. **Immutable Activity Audit Trail**: `systemActivity` entries are append-only (`allow update: if false`), validate `actorId == request.auth.uid` and server role consistency, and are listable/readable only by `isAdmin()`.
9. **Role-Scoped Approved Campus Knowledge Documents**: `campusDocuments` enforce visibility by `accessScope` (`public`, `student`, `faculty`, `admin`) and `isApproved`. Students cannot read `faculty` or `admin` documents or unapproved drafts; Faculty cannot read `admin`-only documents or self-approve institutional policies; only Administrators can approve governance documents or mark `accessScope: 'admin'`.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection on UserProfile**: `{ uid, displayName, role: 'student', ..., isAdmin: true }` -> Blocked by `keys().hasOnly(...)`.
2. **Self-Assigned Admin Role**: `{ uid, displayName, role: 'admin', ... }` from non-admin UID -> Blocked by role allowlist check.
3. **Cross-User Subcollection Read**: Student B reading `/users/studentA/timetable/{id}` or `attendance` -> Blocked by `isOwner(userId)`.
4. **Student Uploading Faculty Study Material**: Student creating `/academicResources/{id}` -> Blocked by `isFacultyOrAdmin()`.
5. **Faculty Editing Another Faculty's Resource**: Faculty B updating resource with `authorId == facultyA` -> Blocked by `existing().authorId == request.auth.uid`.
6. **Student Listing All Student Queries**: Student A running unfiltered query on `studentQueries` -> Blocked (`allow list` requires `existing().studentId == request.auth.uid || isFacultyOrAdmin()`).
7. **Student Creating Department or Event**: Non-admin writing to `/departments/{id}` or `/campusEvents/{id}` -> Blocked by `isAdmin()`.
8. **Attendance Ratio Tampering**: Writing `attendedClasses: 12, totalClasses: 5` -> Blocked by `attendedClasses <= totalClasses`.
9. **Spoofed Admin Activity Log**: Student logging `actorRole: 'admin'` in `systemActivity` -> Blocked by role verification on `systemActivity`.
10. **Unverified Email Write**: Request with `email_verified: false` writing any document -> Blocked by `isEmailVerified()`.
11. **ID Poisoning**: Document ID > 128 chars or invalid chars (`../hack`) -> Blocked by `isValidId()`.
12. **Reading System Activity as Non-Admin**: Faculty or Student querying `systemActivity` -> Blocked by `isAdmin()`.
13. **Role Scope Escalation on Campus Documents**: Student reading `/campusDocuments/{id}` with `accessScope: 'faculty'` or `'admin'` -> Blocked by `allow get` & `allow list` scope guards.
14. **Self-Approving Institutional Policy by Non-Admin**: Faculty creating `rules` document with `isApproved: true` -> Blocked by category/role approval gate.
15. **Invalid Language Preference Injection**: Writing `preferredLanguage: 'xx'` or unsupported locale on `/users/{uid}` -> Blocked by `['en', 'kn', 'hi', 'ta', 'te']` allowlist check.
