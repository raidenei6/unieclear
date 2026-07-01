-- Remove duplicate dean entries from clearance_offices table
-- This fixes the issue where multiple deans appear for the same college

-- First, let's identify which dean entries are duplicates
-- We'll keep only one dean per college (the one with the lower id)

-- Delete duplicate dean clearance offices (keeping the first one)
DELETE FROM clearance_offices 
WHERE id IN (
  SELECT id FROM (
    SELECT id,
           ROW_NUMBER() OVER (
             PARTITION BY campus_id, office_key, college 
             ORDER BY id
           ) as rn
    FROM clearance_offices
    WHERE office_key = 'dean' AND college IS NOT NULL
  ) t
  WHERE rn > 1
);

-- Also remove any dean entries without a college assignment if there are proper college-specific deans
DELETE FROM clearance_offices
WHERE office_key = 'dean' 
  AND college IS NULL
  AND EXISTS (
    SELECT 1 FROM clearance_offices co2
    WHERE co2.office_key = 'dean'
      AND co2.college IS NOT NULL
      AND co2.campus_id = clearance_offices.campus_id
  );
