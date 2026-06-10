# Users Table Integration

## Overview
The `users` table is now automatically populated whenever an admin creates a new user (staff) or when a student registers. This provides a denormalized cache for user account data.

## What Changed

### 1. Admin User Creation
When an admin creates a new staff/office user, the system now:
1. Creates Supabase Auth user
2. Inserts into `staff_users` table (existing)
3. Inserts into `profiles` table (existing)
4. **NEW:** Inserts into `users` table with the following data:
   - `user_id`: The Supabase Auth UUID
   - `username`: Auto-generated from first/last name (e.g., "john.smith")
   - `email`: The user's email address
   - `password`: Stored (already secured by Supabase Auth)
   - `first_name`, `last_name`: From input
   - `contact_number`: Optional contact info
   - `role`: The assigned role (office, registrar, sds_admin, etc.)
   - `is_active`: Set to true
   - `created_at`: Auto-set to current timestamp

**File:** [lib/data/admin-users.ts](lib/data/admin-users.ts#L475-L492)

### 2. Student Registration
When a student verifies OTP and registers, the system now:
1. Creates profile record (existing)
2. Updates `students` table (existing)
3. **NEW:** Inserts into `users` table with:
   - `user_id`: Generated UUID
   - `username`: Student school ID
   - `email`: Student email (from roster)
   - `password`: Empty (students use OTP-based auth)
   - `first_name`, `middle_name`, `last_name`: From roster
   - `contact_number`: From roster if available
   - `role`: Set to 'student'
   - `is_active`: Set to true

**File:** [lib/actions/student-auth-actions.ts](lib/actions/student-auth-actions.ts#L164-L182)

## Database Security

### Row-Level Security (RLS)
The `users` table has RLS enabled with these policies:
- **Service role**: Can insert/update/delete (for admin operations)
- **Users**: Can read their own record
- **Super admins**: Can read all users
- **Campus admins**: Can read users in their campus

**Migration:** [supabase/migrations/018_users_table_rls.sql](supabase/migrations/018_users_table_rls.sql)

### Indexes
Created indexes for fast lookups:
- `idx_users_user_id`: Primary lookup by UUID
- `idx_users_username`: For username-based searches
- `idx_users_email`: For email lookups
- `idx_users_role`: For role-based filtering

## How to Apply

### Via Supabase CLI
```bash
supabase migration up
```

### Via Supabase Dashboard
1. Go to **SQL Editor** in your Supabase project
2. Create a new query
3. Copy the content from [supabase/migrations/018_users_table_rls.sql](supabase/migrations/018_users_table_rls.sql)
4. Execute

## Error Handling

If inserting into the `users` table fails:
- **For admin users**: Error is logged but doesn't block the user creation (staff_users and profiles were already created)
- **For students**: Error is logged but doesn't block the registration (profile was already created)

This ensures the system remains resilient if there are any issues with the users table.

## Schema Mapping

| users Table Column | Source | Admin Creation | Student Registration |
|-------------------|--------|-----------------|----------------------|
| `user_id` | Supabase Auth UUID | auth.uid() | Generated UUID |
| `username` | Calculated | firstname.lastname | school_id |
| `email` | Input or default | input.email or ismis_id@bisu.local | roster email |
| `password` | Secured in Auth | stored | empty (OTP-based) |
| `first_name` | Input | input.firstName | roster.first_name |
| `middle_name` | Input/Roster | null | roster.middle_name |
| `last_name` | Input | input.lastName | roster.last_name |
| `contact_number` | Input/Roster | input.contactNumber | roster.contact_number |
| `role` | Enum | input.role | 'student' |
| `is_active` | Default | true | true |

## Notes

- The `users` table complements (not replaces) the existing `profiles`, `staff_users`, and `students` tables
- Use this table for quick lookups, dashboards, or auditing
- Passwords in this table are already hashed and secured via Supabase Auth
- Always use the appropriate role-based queries when accessing this table
