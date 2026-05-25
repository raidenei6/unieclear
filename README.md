# BISU E-Clearance System (UECS)

University e-clearance dashboard built with **Next.js App Router**, following the MVC + RBAC architecture in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

**Database:** Supabase

## Architecture (quick reference)

| Layer | Location | Responsibility |
|-------|----------|----------------|
| **Controller** | `app/<role>/<feature>/page.tsx` | Server Components — fetch from internal API, pass data + actions to views |
| **View** | `app/<role>/<feature>/_components/` | Client UI — no direct API calls; receives callbacks from controller |
| **Model** | `app/api/<role>/<feature>/route.ts` | Auth, validation, Supabase/data access |
| **Actions** | `lib/actions/` | Mutations with `requireAuth()` / role guards |
| **Validators** | `lib/validators/` | Zod schemas |
| **Shared UI** | `components/shared/eclearance/` | Reusable presentation components |

## Routes

| Role | Paths |
|------|-------|
| All | `/login` |
| Student | `/student/dashboard`, `/student/status` |
| Office | `/office/dashboard`, `/office/evaluations` |
| Registrar | `/registrar/dashboard`, `/registrar/monitoring` |
| Admin | `/admin/dashboard`, `/admin/users` |

## Getting started

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Super Admin (default, not listed in User Management):** `admin@bisu.edu.ph` / `password`

Other users are created in Super Admin → Dashboard. Without Supabase env vars, created accounts use the dev registry for login.

## Next steps

1. Create Supabase tables (users, clearances, office_status, etc.)
2. Replace `lib/mock-data.ts` usage in API routes with Supabase queries
3. Add `middleware.ts` for edge session refresh (optional)
4. Wire remaining server actions (evaluations, clearance cycles)

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for full patterns and anti-patterns.
