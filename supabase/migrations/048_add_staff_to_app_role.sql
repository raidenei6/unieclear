-- Add 'staff' to app_role enum (missing from previous migrations)
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'staff';
