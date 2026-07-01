-- Update college dean assignments to use new college keys
-- This fixes the dean assignments after switching college keys and titles

-- Update assignments that reference old college names/keys to new keys
UPDATE college_dean_assignments 
SET college = 'csm'
WHERE campus_id = 2 AND college IN ('College of Science and Management', 'CSM', 'csm');

UPDATE college_dean_assignments 
SET college = 'cte'
WHERE campus_id = 2 AND college IN ('College of Teacher Education', 'CTE', 'cte');

-- Remove any duplicate dean assignments for the same college
DELETE FROM college_dean_assignments a
WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY campus_id, college ORDER BY id) as rn
    FROM college_dean_assignments
  ) t
  WHERE rn > 1
);
