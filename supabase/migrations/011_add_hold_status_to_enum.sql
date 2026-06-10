-- Add 'hold' status to office_clearance_status enum
ALTER TYPE office_clearance_status ADD VALUE 'hold';

-- Note: 'not_cleared' is already in the enum from the initial schema
