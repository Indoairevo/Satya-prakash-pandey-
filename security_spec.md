# EduSphere AI 1.5 Firestore Security Specification

## Access Matrix

| Collection | Unauthenticated | Authenticated Learner | Verified Admin |
| :--- | :--- | :--- | :--- |
| `/users/{userId}` | Deny all | Get/Create/Update own profile (`uid == userId`), cannot delete or change `id`/`email` | Read/Write/Delete all |
| `/edusphere_chat_sessions/{sessionId}` | Deny all | Get/List/Create/Update/Delete own sessions (`userId == uid`) | Read/Delete all |
| `/edusphere_news/{newsId}` | Deny all | Get/List only | Create/Update/Delete with schema validation |
| `/edusphere_quizzes/{quizId}` | Deny all | Get/List only | Create/Update/Delete with schema validation |
| `/edusphere_facts/{factId}` | Deny all | Get/List only | Create/Update/Delete with schema validation |
| `/admins/{adminId}` | Deny all | Read own admin doc only (`uid == adminId`) | Read/Write/Delete |
| `/{document=**}` | Deny all | Deny all | Deny all |

## Key Invariants
- All authenticated access requires `request.auth != null && request.auth.token.email_verified == true`.
- Verified admin is `request.auth.token.email == 'sppandeysp5@gmail.com'` or an existing `/admins/$(request.auth.uid)` document.
- Every document ID is validated (`^[a-zA-Z0-9_-]+$`, max 128 chars).
- Every create and update enforces strict `hasOnly(...)` allowlists, type checks, numeric range bounds, and string/list length limits.
- Immutable ownership fields (`id`, `userId`, `email`, `joinedAt`) cannot be reassigned after creation.
