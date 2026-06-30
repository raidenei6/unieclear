-- Add 'hold' status to office_clearance_status enum
-- This migration ensures the 'hold' status is available for flagging students
ALTER TYPE office_clearance_status ADD VALUE IF NOT EXISTS 'hold';
