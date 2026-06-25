-- Add Student Development Services to existing internal clearances
-- This migration backports SDS to clearances that were created before it was added to the template

DO $$
DECLARE
  clearance_rec RECORD;
  office_rec RECORD;
  max_sort_order INTEGER;
  new_office_id INTEGER;
  clearance_office_id INTEGER;
BEGIN
  -- Loop through all existing internal clearances
  FOR clearance_rec IN 
    SELECT clearance_id, campus_id 
    FROM clearances 
    WHERE clearance_type = 'internal'
  LOOP
    -- Check if SDS already exists in this clearance
    SELECT office_id INTO office_rec
    FROM clearance_offices
    WHERE clearance_id = clearance_rec.clearance_id
      AND office_key = 'student_development_services'
    LIMIT 1;
    
    -- Only add if not already present
    IF office_rec IS NULL THEN
      -- Get the maximum sort_order for this clearance
      SELECT COALESCE(MAX(sort_order), 0) + 1 INTO max_sort_order
      FROM clearance_offices
      WHERE clearance_id = clearance_rec.clearance_id;
      
      -- Get the office_id from the offices table
      SELECT office_id INTO new_office_id
      FROM offices
      WHERE campus_id = clearance_rec.campus_id
        AND office_key = 'student_development_services';
      
      IF new_office_id IS NOT NULL THEN
        -- Insert SDS into clearance_offices (office_id is auto-generated)
        INSERT INTO clearance_offices (
          clearance_id,
          office_key,
          office_name,
          sort_order
        )
        VALUES (
          clearance_rec.clearance_id,
          'student_development_services',
          'Student Development Services',
          max_sort_order
        )
        RETURNING office_id INTO clearance_office_id;
        
        -- Create student clearance statuses for all students in this clearance
        INSERT INTO student_clearance_statuses (student_clearance_id, office_id, status)
        SELECT sc.student_clearance_id, clearance_office_id, 'pending'
        FROM student_clearances sc
        WHERE sc.clearance_id = clearance_rec.clearance_id;
      END IF;
    END IF;
  END LOOP;
END $$;
