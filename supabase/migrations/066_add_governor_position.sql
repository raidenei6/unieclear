-- Add Governor position to positions table for Student Government
-- This is needed for the Student Government unit to assign Governors who oversee specific courses

INSERT INTO positions (campus_id, position_key, title, is_active, sort_order)
SELECT 
  id,
  'governor',
  'Governor',
  true,
  6
FROM campuses
WHERE NOT EXISTS (
  SELECT 1 FROM positions WHERE campus_id = campuses.id AND position_key = 'governor'
);
