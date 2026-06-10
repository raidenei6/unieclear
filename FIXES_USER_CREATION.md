# User Creation Error Fix

## Problem
When creating new admin/staff users (Office Staff, Registrar, SDS Admin, SAO Admin, Guard, Accreditation Admin, MIS Director), the system was failing with:
```
Failed to create account in Supabase Auth: Database error creating new user
```

## Root Causes Identified & Fixed

### 1. **Metadata with null values**
The Supabase auth trigger (`handle_new_user`) was receiving metadata with `null` values for optional fields like `office` and `email`. This could cause constraint violations in the profiles table.

**Fix:** Only include non-null values in the user metadata and database inserts. [admin-users.ts](lib/data/admin-users.ts#L420-L440)

### 2. **Improved error logging**
The original error message didn't provide enough detail about what was failing.

**Fix:** Enhanced error logging to show the actual metadata, role, campus_id, and userId being sent to Supabase. [admin-users.ts](lib/data/admin-users.ts#L454-L461)

### 3. **Better trigger error handling**
The database trigger needed improvement to handle edge cases and provide clearer error messages.

**Fix:** Created improved version of `handle_new_user()` trigger in [supabase/migrations/017_improve_auth_trigger.sql](supabase/migrations/017_improve_auth_trigger.sql)

### 4. **Optimized insert/upsert operations**
Both the `staff_users` insert and `profiles` upsert now only include non-null values for optional fields.

**Fix:** Build data objects conditionally based on field values. [admin-users.ts](lib/data/admin-users.ts#L464-L517)

## What You Need to Do

### 1. **Apply the new database migration**
If you have Supabase CLI configured, run:
```bash
supabase migration up
```

Or if using Supabase dashboard, execute the SQL from [supabase/migrations/017_improve_auth_trigger.sql](supabase/migrations/017_improve_auth_trigger.sql) directly.

### 2. **Verify all migrations are applied**
Make sure migration `016_add_new_roles.sql` is also applied (adds new roles to the enum). The `handle_new_user()` trigger should now properly support these roles:
- `sds_admin`
- `sao_admin`
- `guard`
- `accreditation_admin`
- `mis_director`

### 3. **Test the fix**
Try creating a new user from the admin dashboard. You should see more detailed error messages if there are any remaining issues.

## Additional Improvements Made

- **Better error context:** Logs now include metadata, role, campusId, and userId for debugging
- **Constraint validation:** The trigger now validates that office staff have an office specified
- **Null handling:** The trigger gracefully handles missing optional fields
- **Rollback on failure:** Staff user creation failure properly rolls back the auth user

## If issues persist

If you still see errors, check:
1. The Supabase logs for the detailed trigger error
2. That the `campus_admins` table has entries for your campus
3. That the ISMIS ID doesn't already exist in the `staff_users` table
4. That the campus name matches exactly (case-sensitive)

For additional debugging, check the browser console and Supabase project logs for more detailed error information.
