-- Query to assign students to their respective college deans based on their college
-- This query matches students to deans using the college_dean_assignments table

-- First, let's see the current dean assignments
SELECT 
  cda.campus_id,
  cda.college,
  u.first_name,
  u.last_name,
  u.ismis_id
FROM college_dean_assignments cda
JOIN users u ON u.ismis_id = cda.dean_ismis_id
ORDER BY cda.campus_id, cda.college;

-- Query to assign students to their college dean for a specific clearance
-- This would be used when creating student_clearance_statuses entries

INSERT INTO student_clearance_statuses (
  student_clearance_id,
  office_id,
  status,
  updated_at
)
SELECT 
  sc.student_clearance_id,
  co.office_id,
  'pending'::office_clearance_status,
  now()
FROM student_clearances sc
JOIN students s ON s.school_id = sc.school_id
JOIN clearances c ON c.clearance_id = sc.clearance_id
-- Find the dean clearance office for this student's college
JOIN clearance_offices co ON 
  co.clearance_id = sc.clearance_id 
  AND co.office_key = 'dean'
  AND co.college = LOWER(s.college) -- Match college (e.g., 'CSM' -> 'csm')
-- Ensure there's a dean assignment for this college
JOIN college_dean_assignments cda ON 
  cda.campus_id = c.campus_id::SMALLINT 
  AND cda.college = LOWER(s.college)
WHERE 
  c.clearance_id = 1 -- REPLACE THIS WITH YOUR ACTUAL CLEARANCE_ID
  AND NOT EXISTS (
    -- Avoid duplicate assignments
    SELECT 1 FROM student_clearance_statuses scs
    WHERE scs.student_clearance_id = sc.student_clearance_id
    AND scs.office_id = co.office_id
  );

-- Alternative: View to see which dean each student should be assigned to
CREATE OR REPLACE VIEW student_dean_assignments AS
SELECT 
  s.school_id,
  s.first_name,
  s.last_name,
  s.college AS student_college,
  cda.college AS assigned_college,
  u.first_name AS dean_first_name,
  u.last_name AS dean_last_name,
  u.ismis_id AS dean_ismis_id,
  s.campus_id
FROM students s
LEFT JOIN college_dean_assignments cda ON 
  cda.campus_id = s.campus_id::SMALLINT 
  AND cda.college = LOWER(s.college)
LEFT JOIN users u ON u.ismis_id = cda.dean_ismis_id
ORDER BY s.college, s.last_name, s.first_name;

-- Query to check the assignment view
SELECT * FROM student_dean_assignments;

-- Query to get students by college for a specific campus
SELECT 
  college,
  COUNT(*) AS student_count
FROM students
WHERE campus_id = '2' -- BISU Clarin (TEXT type)
GROUP BY college
ORDER BY college;

-- Query to assign dean clearance offices to students during clearance creation
-- This would be part of the clearance creation process
WITH clearance_dean_offices AS (
  -- Get all dean offices for this clearance
  SELECT 
    co.office_id,
    co.college,
    co.clearance_id
  FROM clearance_offices co
  WHERE co.clearance_id = 1 -- REPLACE THIS WITH YOUR ACTUAL CLEARANCE_ID
    AND co.office_key = 'dean'
    AND co.college IS NOT NULL
),
students_in_clearance AS (
  -- Get all students in this clearance
  SELECT 
    sc.student_clearance_id,
    s.school_id,
    s.college,
    s.campus_id
  FROM student_clearances sc
  JOIN students s ON s.school_id = sc.school_id
  WHERE sc.clearance_id = 1 -- REPLACE THIS WITH YOUR ACTUAL CLEARANCE_ID
)
INSERT INTO student_clearance_statuses (
  student_clearance_id,
  office_id,
  status,
  updated_at
)
SELECT 
  sic.student_clearance_id,
  cdo.office_id,
  'pending'::office_clearance_status,
  now()
FROM students_in_clearance sic
JOIN clearance_dean_offices cdo ON 
  cdo.college = LOWER(sic.college)
  AND cdo.clearance_id = sic.clearance_id
WHERE NOT EXISTS (
  SELECT 1 FROM student_clearance_statuses scs
  WHERE scs.student_clearance_id = sic.student_clearance_id
  AND scs.office_id = cdo.office_id
);
