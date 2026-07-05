# Changelog

All notable changes to the University E-Clearance System (UECS) since June 1, 2026.

## [v1.2.9] - July 5, 2026

### Updates
- General system improvements and bug fixes

## [v1.2.8] - July 4, 2026

### Updates
- System refinements and performance improvements

## [v1.2.7] - July 3, 2026

### Small Changes
- Minor UI adjustments and bug fixes

## [v1.2.6] - July 2, 2026

### Big Update
- Major system enhancements
- Database schema improvements
- Performance optimizations

## [v1.2.5] - June 30, 2026

### Updates
- Feature enhancements and bug fixes

## [v1.2.4] - June 30, 2026

### Countersign Feature
**Major Feature Addition**

- **Executive Board System**
  - Created executive board table with approval workflow
  - Added executive board login and dashboard
  - Implemented executive board requirements management
  - Added executive board approval actions with role-based access

- **Office Sub-Users**
  - Created office_sub_users table for hierarchical office access
  - Added office sub-user login and dashboard
  - Implemented sub-user approval workflow
  - Added office sub-user authentication middleware

- **Organizations**
  - Created organizations table for student group management
  - Added organization management panel for admins
  - Implemented organization-based clearance requirements
  - Added adviser designation for organizations

- **Positions**
  - Created positions table for role hierarchy
  - Added position management interface
  - Implemented position-based access control
  - Added governor position for executive board

- **Course-Organization Mapping**
  - Added course-organization mapping for automatic assignments
  - Implemented sub-user approval based on course/organization
  - Added student sub-user assignments

- **Database Migrations**
  - `060_create_organizations.sql` - Organizations table
  - `061_add_adviser_for_org_designation.sql` - Adviser role
  - `062_add_organization_id_to_staff_users.sql` - Staff org mapping
  - `063_create_office_sub_users_table.sql` - Sub-users
  - `064_create_executive_board_table.sql` - Executive board
  - `065_create_positions_table.sql` - Positions
  - `066_add_course_organization_mapping_and_sub_user_approval.sql` - Course mapping
  - `067_add_executive_board_approval.sql` - Approval workflow
  - `068_add_flag_column_to_student_clearance_statuses.sql` - Flagging system
  - `069_create_executive_board_requirements_table.sql` - Requirements

**New Pages:**
- `/admin/organization` - Organization management
- `/admin/position-management` - Position management
- `/executive-board/dashboard` - Executive board dashboard
- `/executive-board/requirements` - Executive board requirements
- `/office-sub-user/dashboard` - Sub-user dashboard
- `/office-sub-user/executive-board` - Sub-user executive board view
- `/student/dashboard/office/[officeId]` - Detailed office view for students

**New Actions:**
- `lib/actions/admin-organization-actions.ts` - Organization CRUD
- `lib/actions/admin-position-actions.ts` - Position management
- `lib/actions/executive-board-actions.ts` - Executive board operations
- `lib/actions/executive-board-approval-actions.ts` - Approval workflow
- `lib/actions/executive-board-requirements-actions.ts` - Requirements management
- `lib/actions/office-sub-user-approval-actions.ts` - Sub-user approval
- `lib/actions/office-sub-user-auth.ts` - Sub-user authentication
- `lib/actions/office-evaluation-actions.ts` - Enhanced evaluation logic

## [v1.2.3] - June 29, 2026

### Updates
- System improvements and bug fixes

## [v1.2.2] - June 29, 2026

### Updates
- Feature enhancements

## [v1.2.1] - June 27, 2026

### Updates
- System refinements

## [v1.2.0] - June 26, 2026

### Updates
- Major feature additions

## [v1.1.9] - June 25, 2026

### Updates
- System improvements

## [v1.1.8] - June 24, 2026

### Updates
- Feature enhancements

## [v1.1.7] - June 23, 2026

### Updates
- Bug fixes and improvements

## [v1.1.6] - June 22, 2026

### Updates
- System refinements

## [v1.1.5] - June 22, 2026

### Updates
- Feature improvements

## [v1.1.4] - June 21, 2026

### Updates
- System enhancements

## [v1.1.3] - June 21, 2026

### Updates
- Bug fixes

## [v1.1.2] - June 20, 2026

### Another Update
- Feature improvements and system refinements

## [v1.1.1] - June 20, 2026

### Big Update
- Major system enhancements
- Database schema improvements
- Performance optimizations

## [v1.1.0] - June 18, 2026

### Clearance Types and Office Management
**Major Feature Addition**

- **Clearance Types**
  - Added `clearance_type` enum (internal, graduating, non_graduating) to clearances table
  - Implemented type-specific clearance workflows
  - Added filtering by clearance type in dashboards

- **Office Management**
  - Created offices table for campus-scoped master list of roles/offices
  - Added clearance_type_offices table for role templates per clearance type
  - Implemented admin office management panel
  - Added office template management for different clearance types

- **Dedicated Clearance Creation**
  - Moved clearance creation from modal to dedicated page at `/registrar/clearances/create`
  - Enhanced clearance creation form with better UX
  - Added validation and error handling

- **Roster Period Integration**
  - Updated clearance creation to use roster periods
  - Auto-fill school year/semester from selected period
  - Added period-based student enrollment

- **Student Requirements**
  - Added student requirements page at `/student/requirements`
  - Implemented requirements display per clearance type
  - Added progress tracking for requirements

- **UI Improvements**
  - Filtered graduating clearance preview to only show 4th year students
  - Fixed campus ID vs name issue in admin-users.ts
  - Moved Create Clearance button to sidebar
  - Fixed sidebar active state logic

**Database Migrations:**
- `025_clearance_types_and_offices.sql` - Clearance types and offices tables
- `026_seed_offices_and_templates.sql` - Seed data for offices and templates

**New Pages:**
- `/registrar/clearances/create` - Dedicated clearance creation page
- `/student/requirements` - Student requirements view

**New Components:**
- `admin-clearance-template-panel.tsx` - Template management
- `admin-offices-master-panel.tsx` - Office management

**New Actions:**
- `lib/actions/admin-office-actions.ts` - Office CRUD operations

## [v1.0.10] - June 17, 2026

### Office Requirements Broadcast to Students

- **Office Requirements System**
  - Created office_requirements table with RLS scoped per campus + office
  - Implemented create/edit/delete server actions for requirements
  - Offices can manage requirements from their dashboard
  - Students see requirements read-only on their clearance dashboard

- **Security Improvements**
  - Moved office routes under `(secure)` route group for better auth
  - Removed redundant login forms (consolidated to shared components)
  - Enhanced role-based access control

- **UI Enhancements**
  - Added pagination component for roster preview
  - Improved profile-icon styling across dashboards
  - Enhanced office dashboard with requirements management
  - Improved registrar dashboard with better data visualization

**Database Migration:**
- `024_office_requirements.sql` - Office requirements table

**New Actions:**
- `lib/actions/office-requirement-actions.ts` - Requirements CRUD

**New Components:**
- `components/shared/eclearance/Pagination.tsx` - Reusable pagination

**Route Changes:**
- `/office/dashboard` → `/office/(secure)/dashboard`
- `/office/evaluations` → `/office/(secure)/evaluations`

## [v1.0.9] - June 16, 2026

### Responsive Design and Period-Based Clearance

- **Mobile Responsiveness**
  - Made role shell responsive with off-canvas sidebar drawer
  - Added hamburger menu for mobile navigation
  - Converted student dashboard tables to card lists on mobile
  - Improved touch interactions for mobile devices

- **Period-Based Clearance Roster**
  - Registrar create-clearance now enrolls only admin-imported roster
  - Added school year + semester selection from imported periods
  - Implemented period-based student filtering
  - Added period management in admin panel

- **Registrar View Students**
  - Added ability to view real students in a clearance
  - Implemented Cleared/Missing filters
  - Added per-office tallies and statistics
  - Enhanced student data display

- **Performance**
  - Persisted Turbopack filesystem cache for faster dev/build
  - Optimized data fetching for dashboards

**Database Migrations:**
- `012_student_roster_periods.sql` - Period management
- `013_student_roster_members.sql` - Roster membership

**Enhanced Components:**
- `components/shared/eclearance/role-shell.tsx` - Responsive shell
- `components/shared/eclearance/Sidebar.tsx` - Mobile drawer
- `registrar-dashboard-view.tsx` - Enhanced student view

## [v1.0.8] - June 15, 2026

### New Roles and Staff Role Fixes

- **New Staff Roles**
  - Added Research Director role
  - Added Extension role
  - Added Innovation role
  - Fixed staff role mislabel issues

- **Role Management**
  - Updated role constants and enums
  - Fixed role assignment logic
  - Enhanced role-based access control

**Database Migration:**
- `023_add_research_extension_innovation_roles.sql` - New roles

## [v1.0.7] - June 15, 2026

### PIO and Paragon Roles

- **New Roles**
  - Added PIO (Public Information Officer) role
  - Added Paragon role
  - Enhanced role hierarchy and permissions

- **Magic Link Improvements**
  - Gated "Send All Magic Link" by clearance period
  - Added period validation for magic link distribution
  - Improved email sending logic

- **Email System**
  - Enhanced email-sender with better error handling
  - Improved magic link email templates
  - Added batch processing for magic links

**Database Migration:**
- `022_add_pio_paragon_roles.sql` - New roles

**Enhanced Components:**
- `admin-students-roster-panel.tsx` - Period-based roster management
- `admin-magic-link-panel.tsx` - Improved magic link UI

## [v1.0.6] - June 11, 2026

### UI Layout Improvements

- **Content Area**
  - Widened content area across all screens
  - Improved dashboard layouts
  - Better use of screen real estate

## [v1.0.5] - June 11, 2026

### Admin Magic Links Management

- **Magic Links Panel**
  - Added admin magic-links management panel
  - Implemented magic link creation and tracking
  - Added magic link expiration management
  - Enhanced magic link security

**New Pages:**
- `/admin/magic-links` - Magic links management

**New Components:**
- `admin-magic-links-panel.tsx` - Magic links UI

**New Actions:**
- `lib/actions/admin-magic-link-actions.ts` - Magic link operations

## [v1.0.4] - June 10, 2026

### Role Header and Magic Link Auth

- **Reusable Role Header**
  - Created reusable fixed role header component
  - Consistent header across all role dashboards
  - Added user profile display
  - Implemented logout functionality

- **Magic Link Authentication**
  - Enhanced magic link authentication flow
  - Improved callback handling
  - Added session management

- **Roster Updates**
  - Enhanced student roster management
  - Improved roster import functionality
  - Added roster validation

**New Components:**
- `components/shared/eclearance/role-header.tsx` - Reusable header
- `components/shared/eclearance/role-shell.tsx` - Role shell layout

## [v1.0.3] - June 4, 2026

### Student Registration with OTP Verification

- **Student Registration Flow**
  - Implemented student self-registration with email verification
  - Added OTP (One-Time Password) verification system
  - Created registration form with validation
  - Added OTP send and verify functionality

- **Email System**
  - Implemented email sending for OTP codes
  - Added email templates for registration
  - Enhanced email configuration

- **Authentication**
  - Enhanced student login with registration option
  - Improved auth actions for registration flow
  - Added session management for new users

**New Pages:**
- `/student/register` - Student registration
- `/student/register/verify` - OTP verification
- `/student/login` - Dedicated student login

**New Components:**
- `student-register-form.tsx` - Registration form
- `student-otp-verify-form.tsx` - OTP verification
- `student-login-form.tsx` - Student login

**New Actions:**
- `lib/actions/student-registration-actions.ts` - Registration logic
- `lib/actions/student-auth-actions.ts` - Enhanced auth

**Database Migrations:**
- `005_otp_codes.sql` - OTP codes table
- `006_otp_rls.sql` - RLS policies for OTP
- `007_profiles_insert_policy.sql` - Profile insert policy
- `008_register_student_function.sql` - Registration function

## [v1.0.2] - June 3, 2026

### Dashboard and Auth Updates

- **Dashboard Components**
  - Updated dashboard components across all roles
  - Improved data visualization
  - Enhanced loading states

- **Auth Actions**
  - Enhanced authentication actions
  - Improved error handling
  - Added better session management

## [v1.0.1] - June 2, 2026

### Admin Auth and Profile Handling

- **Admin Authentication**
  - Refined admin auth handling
  - Improved profile management
  - Enhanced dashboard data wiring

## [v1.0.0] - June 2, 2026

### Supabase Authentication and API Refactor

**Major Architecture Change**

- **Supabase Integration**
  - Integrated Supabase authentication system
  - Replaced mock authentication with real Supabase auth
  - Implemented session management with Supabase
  - Added auth callback handling

- **API Route Refactor**
  - Refactored all API routes to use Supabase
  - Removed mock data dependencies from API routes
  - Implemented proper error handling
  - Added validation layers

- **Authentication System**
  - Created unified login system for all roles
  - Implemented role-based authentication
  - Added session persistence
  - Enhanced security with proper auth guards

- **Database Integration**
  - Created Supabase query library
  - Implemented proper database queries
  - Added RLS (Row Level Security) policies
  - Created database migrations

- **New Auth Pages**
  - `/login` - Unified login page
  - `/auth/callback` - Auth callback handler
  - Role-specific login forms for admin, faculty, super-admin

- **Middleware**
  - Added authentication middleware
  - Implemented route protection
  - Added session validation

**Database Migrations:**
- `003_magic_links.sql` - Magic links table
- `004_cleanup_test_data.sql` - Test data cleanup

**New Libraries:**
- `lib/supabase/admin.ts` - Supabase admin client
- `lib/supabase/queries.ts` - Database queries
- `lib/supabase/roster-dob.ts` - Roster date of birth handling

**New Actions:**
- `lib/actions/student-auth-actions.ts` - Student authentication
- Enhanced `lib/actions/auth-actions.ts` - General auth

**Removed Files:**
- Removed old API routes that used mock data
- Consolidated login forms into shared components

---

## Database Migration Summary

Since June 1, 2026, the following database migrations have been added:

### Core Authentication (v1.0.0 - v1.0.3)
- `003_magic_links.sql` - Magic links for authentication
- `004_cleanup_test_data.sql` - Clean up test data
- `005_otp_codes.sql` - OTP codes for registration
- `006_otp_rls.sql` - RLS for OTP codes
- `007_profiles_insert_policy.sql` - Profile insert policy
- `008_register_student_function.sql` - Student registration function

### Role Enhancements (v1.0.7 - v1.0.8)
- `022_add_pio_paragon_roles.sql` - PIO and Paragon roles
- `023_add_research_extension_innovation_roles.sql` - Research, Extension, Innovation roles

### Office Requirements (v1.0.10)
- `024_office_requirements.sql` - Office requirements table

### Period-Based Clearance (v1.0.9)
- `012_student_roster_periods.sql` - Roster periods
- `013_student_roster_members.sql` - Roster membership

### Clearance Types and Offices (v1.1.0)
- `025_clearance_types_and_offices.sql` - Clearance types and offices
- `026_seed_offices_and_templates.sql` - Seed data

### Countersign Feature (v1.2.4)
- `060_create_organizations.sql` - Organizations
- `061_add_adviser_for_org_designation.sql` - Adviser designation
- `062_add_organization_id_to_staff_users.sql` - Staff org mapping
- `063_create_office_sub_users_table.sql` - Office sub-users
- `064_create_executive_board_table.sql` - Executive board
- `065_create_positions_table.sql` - Positions
- `066_add_course_organization_mapping_and_sub_user_approval.sql` - Course mapping
- `067_add_executive_board_approval.sql` - Approval workflow
- `068_add_flag_column_to_student_clearance_statuses.sql` - Flagging
- `069_create_executive_board_requirements_table.sql` - Requirements

---

## Technology Stack

- **Framework:** Next.js 16.2.6 (App Router)
- **Database:** Supabase (PostgreSQL)
- **Authentication:** Supabase Auth
- **Styling:** Tailwind CSS 4
- **UI Components:** Custom components with Lucide icons
- **Validation:** Zod 4.4.3
- **Email:** Nodemailer 8.0.11
- **Excel Processing:** XLSX 0.18.5
- **Password Hashing:** bcrypt 6.0.0

---

## Architecture Notes

The project follows the MVC + RBAC architecture defined in `docs/ARCHITECTURE.md`:

- **Controller:** Server Components in `app/<role>/<feature>/page.tsx`
- **View:** Client Components in `app/<role>/<feature>/_components/`
- **Model:** API Routes in `app/api/<role>/<feature>/route.ts`
- **Actions:** Server Actions in `lib/actions/`
- **Validators:** Zod schemas in `lib/validators/`
- **Shared UI:** Reusable components in `components/shared/eclearance/`

All changes since June 1, 2026 have adhered to this architecture pattern.
