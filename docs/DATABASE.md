# UECS Database Schema (Supabase)

This document explains improvements to the DeZign ERD export (`create_postgresql.sql`) and how the schema maps to the Next.js app.

## Problems in the original SQL

| Issue | Original | Fixed |
|-------|----------|-------|
| Invalid identifiers | `Super Admin`, `User` (reserved) | `super_admins`, `staff_users` |
| ID types | `INTEGER` for all IDs | `TEXT` for Admin IDs, `BIGINT` for Student/ISMIS IDs |
| Student PK | `ismis_id` on Student | `school_id` (students sign in with School ID) |
| Passwords in DB | `*_pass` columns | Removed — use **Supabase Auth** |
| Timestamps | `DATE` only | `TIMESTAMPTZ` with `updated_at` triggers |
| Missing campus on clearance | Global clearance | `clearances.campus_id` per campus |
| Weak constraints | Nullable FKs, bad defaults | `NOT NULL`, enums, `UNIQUE`, indexes |
| No auth integration | Standalone tables | `profiles` ↔ `auth.users` |

Your `CreateDBLog_202605262.txt` shows the old script **did run** in PostgreSQL 18 locally. For **Supabase**, use the migrations in `supabase/migrations/` instead.

## Entity mapping (ERD → Supabase)

```
super_admins     ← Super Admin (s_admin_id)
campus_admins    ← Admin (c_admin_id, campus, s_admin_id FK)
students         ← Student (school_id PK, c_admin_id FK)
staff_users      ← User (ismis_id PK, role, office, c_admin_id FK)
clearances       ← Clearance (+ campus_id)
clearance_offices← Clearance_Office
student_clearances ← Student_Clearance
student_clearance_statuses ← Student_Clearance_Status
profiles         ← NEW: links auth.users to role/campus/login_id
campuses         ← NEW: normalized campus list
```

## Auth flow (Supabase)

**Students:** Campus admin enters School ID + `@bisu.edu.ph` email. The app creates the auth user and sends a **magic link** (no password). The student opens the email link and lands on `/auth/callback`.

**Staff (office/registrar/admin):** ID + password via `signInWithPassword`.

1. Create user in **Authentication** (students: real BISU email; staff: email or `{login_id}@bisu.local`).
2. Set `raw_user_meta_data`: `login_id`, `role`, `campus_id`, `full_name`, `office`, `student_id` (students).
3. Trigger `handle_new_user` inserts into `profiles`.
4. Insert matching row in `super_admins` / `campus_admins` / `students` / `staff_users` with `auth_user_id`.

Passwords are **only** in `auth.users` for staff accounts, never in public tables.

## Apply to Supabase

### Option A — SQL Editor (quick)

1. Open [Supabase Dashboard](https://supabase.com/dashboard) → your project → **SQL Editor**.
2. Run `supabase/migrations/000_drop_legacy.sql` (only if old tables exist).
3. Run `supabase/migrations/001_initial_schema.sql`.
4. Run `supabase/migrations/002_rls_policies.sql`.
5. Optionally run `supabase/seed.sql` after creating auth users.

### Option B — Supabase CLI

```bash
npm i -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

## App alignment

| App role | Login ID field | Table |
|----------|----------------|-------|
| Super Admin | `SADMIN-00001` | `super_admins` + `profiles` |
| Campus Admin | `CADMIN-10001` | `campus_admins` + `profiles` |
| Student | `202100123` | `students.school_id` (`BIGINT`) |
| Office / Registrar | `10001` | `staff_users.ismis_id` (`BIGINT`) |

`lib/user-profile.ts` reads `profiles`; extend selects to join domain tables when you replace mock data.

## Optional next migrations

- `campus_admin_id` audit on `students` / `staff_users` (already have `c_admin_id`)
- Soft-delete (`deleted_at`) instead of hard delete
- `clearance_templates` for default office list per campus
- Storage bucket policies for student documents
