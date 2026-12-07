---
trigger: always_on
description: Core architecture, security, database, API, and UI standards for CA Practice Desk (ca-pms)
---

# CA Practice Desk (`ca-pms`) — Workspace Architecture & Security Rules

## 1. Stack & Project Boundaries
- Monorepo with `server/` (Node 20 LTS, Express, TypeScript strict, Prisma ORM, PostgreSQL 16+, Zod 3) and `client/` (React 18, Vite, TypeScript strict, Tailwind CSS 3.4.17, `lucide-react`, `react-router-dom`, `@tanstack/react-query`).
- All API routes are versioned under `/api/v1/*` and return `{ success: true, data }` or `{ success: false, error: { code, message } }`.

## 2. Database & Prisma Rules
- Never modify `schema.prisma` enums or models casually; all schema changes require Prisma migrations.
- Never use `$queryRawUnsafe` or `$executeRawUnsafe`. Use Prisma parameterized queries exclusively.
- Never select `passwordHash` in user queries returned to controllers or clients; use explicit Prisma `select` projections.
- Multi-client batch task creation (`POST /api/v1/tasks/batch`) and stage/submit/withdraw transitions must run inside `prisma.$transaction` and append immutable `TaskRemark` and `AuditLog` entries.

## 3. Security & Authentication Rules
- Passwords hashed with `bcryptjs` (cost factor 12), minimum 8 characters.
- Access token (15m) and Refresh token (7d) stored strictly in `HttpOnly`, `SameSite=Lax`, `Path=/` cookies (`Secure: true` in production). Never store auth tokens in `localStorage` or `sessionStorage`.
- Refresh tokens are stored as SHA-256 hashes in `refresh_tokens` and rotated on every `/api/v1/auth/refresh`. Reusing a revoked token revokes all tokens for that user.
- Enforce `requireAuth` on all `/api/v1/*` routes except `/auth/login` and `/auth/refresh`.
- Enforce object-level ownership (`assignedToId === req.user.id` for tasks, `userId === req.user.id` for reminders/notes, `senderId` or `recipientId` for messages).
- Validate all request bodies, queries, and params with Zod `.strict()`.
- Enforce Origin matching on state-changing requests (`POST`, `PATCH`, `PUT`, `DELETE`).
- Enforce max 10 active users in the firm at the user-creation service layer.

## 4. Frontend UI Rules
- Locked **Executive Navy** theme: `#1e3a5f` primary, `#152b47` hover, `#eef4fa` soft surface, `#c9d9eb` brand border, `#f4f6f9` page background, `#ffffff` cards, `Inter` font.
- Never use `dangerouslySetInnerHTML`, `alert()`, `confirm()`, or `prompt()`. Use in-page modals and toast notifications.
- All `fetch` calls use `credentials: 'include'` and automatically attempt one `/api/v1/auth/refresh` retry on HTTP 401 before redirecting to login.
