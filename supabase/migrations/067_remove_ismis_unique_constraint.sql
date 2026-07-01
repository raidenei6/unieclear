-- Remove all unique constraints on ISMIS ID for office sub-users
-- This allows multiple sub-users with the same ISMIS ID and email within the same campus and office
-- This is needed for Student Government where one person can hold multiple positions (e.g., Governor and President)

ALTER TABLE office_sub_users DROP CONSTRAINT IF EXISTS office_sub_users_campus_office_ismis_unique;
ALTER TABLE office_sub_users DROP CONSTRAINT IF EXISTS office_sub_users_campus_ismis_unique;
ALTER TABLE office_sub_users DROP CONSTRAINT IF EXISTS office_sub_users_campus_ismis_email_unique;

-- Do not add any new constraint - allow ISMIS ID + email to be reused freely
