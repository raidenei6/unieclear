-- Check clearance offices for 2017-2018 - 1 clearances
-- Run this in Supabase SQL Editor

-- First, get the clearance IDs for 2017-2018 - 1
SELECT 
  clearance_id,
  school_year,
  semester,
  clearance_type,
  status,
  campus_id
FROM clearances
WHERE school_year = '2017-2018' 
  AND semester = '1'
ORDER BY clearance_type;

-- Then, check what offices are assigned to these clearances
SELECT 
  co.office_id,
  co.clearance_id,
  co.office_key,
  co.office_name,
  co.head_name,
  co.staff_ismis_id,
  co.sort_order,
  co.college_id,
  c.school_year,
  c.semester,
  c.clearance_type
FROM clearance_offices co
JOIN clearances c ON co.clearance_id = c.clearance_id
WHERE c.school_year = '2017-2018' 
  AND c.semester = '1'
ORDER BY c.clearance_type, co.sort_order;

-- Check if student 379513 is enrolled in these clearances
SELECT 
  sc.student_clearance_id,
  sc.school_id,
  sc.clearance_id,
  sc.overall_status,
  c.school_year,
  c.semester,
  c.clearance_type
FROM student_clearances sc
JOIN clearances c ON sc.clearance_id = c.clearance_id
WHERE sc.school_id = 379513
  AND c.school_year = '2017-2018' 
  AND c.semester = '1';

-- Check if student 379513 has clearance statuses for these clearances
SELECT 
  scs.id,
  scs.student_clearance_id,
  scs.office_id,
  scs.status,
  co.office_name,
  co.office_key,
  co.college_id,
  c.school_year,
  c.semester,
  c.clearance_type
FROM student_clearance_statuses scs
JOIN clearance_offices co ON scs.office_id = co.office_id
JOIN clearances c ON co.clearance_id = c.clearance_id
JOIN student_clearances sc ON scs.student_clearance_id = sc.student_clearance_id
WHERE sc.school_id = 379513
  AND c.school_year = '2017-2018' 
  AND c.semester = '1'
ORDER BY c.clearance_type, co.sort_order;

-- Check student's college value
SELECT 
  school_id,
  first_name,
  last_name,
  college,
  course,
  year_level
FROM students
WHERE school_id = 379513;

-- Check colleges table to see college_key values
SELECT 
  id,
  college_key,
  title,
  campus_id
FROM colleges
ORDER BY campus_id, title;

-- Check dean assignments with college info
SELECT 
  co.office_id,
  co.office_name,
  co.college_id,
  col.college_key,
  col.title as college_title,
  u.first_name,
  u.last_name
FROM clearance_offices co
LEFT JOIN colleges col ON co.college_id = col.id
LEFT JOIN users u ON co.staff_ismis_id = u.ismis_id
WHERE co.office_key = 'dean'
  AND co.clearance_id IN (
    SELECT clearance_id FROM clearances 
    WHERE school_year = '2017-2018' AND semester = '1'
  );
