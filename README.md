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
| Super Admin | `/super-admin/dashboard`, `/super-admin/admins` |
| Campus Admin | `/admin/dashboard`, `/admin/users`, `/admin/students`, `/admin/offices` |

## Getting started

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Super Admin (head of all campuses):** `SADMIN-00001` / `password`  
Creates campus admin accounts at `/super-admin/dashboard`.

**Campus Admin (per campus):** `CADMIN-10001` / `password` (BISU Main)  
Creates students, office staff, and registrars for their assigned campus only.

**Dev / local testing (no magic-link email):**

| Role | User ID | Password |
|------|---------|----------|
| Student | `179513` | `password` |
| Office | `123456` | `password` |
| Registrar | `234567` | `password` |

Production students use the magic link emailed after roster import. Without Supabase env vars (or in `npm run dev` if Supabase auth fails), accounts above use the dev registry.

**ID formats**
- **Student ID**: 6–10 digit number (example: `179513`)
- **ISMIS ID**: 6–10 digit number (example: `123456`)

## Database (Supabase)

Schema migrations: [`supabase/migrations/`](supabase/migrations/) — see [`docs/DATABASE.md`](docs/DATABASE.md) for ERD mapping and apply instructions.

## Next steps

1. Apply Supabase migrations (`supabase db push` or SQL Editor)
2. Replace `lib/mock-data.ts` usage in API routes with Supabase queries
3. Add `middleware.ts` for edge session refresh (optional)
4. Wire remaining server actions (evaluations, clearance cycles)

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for full patterns and anti-patterns.
