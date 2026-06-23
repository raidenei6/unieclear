-- Remove designation prefixes (Director, Head, etc.) from office names
-- Since designations are now managed separately, office names should be clean

UPDATE offices SET title = 'Scholarship and Admission' WHERE title = 'Director, Scholarship and Admission';
UPDATE offices SET title = 'Student Discipline' WHERE title = 'Head, Student Discipline';
UPDATE offices SET title = 'Guidance and Counseling Services' WHERE title = 'Director, Guidance and Counseling Services';
UPDATE offices SET title = 'Health and Wellness Services' WHERE title = 'Director, Health and Wellness Services';
UPDATE offices SET title = 'Sports Development' WHERE title = 'Director, Sports Development';
UPDATE offices SET title = 'Culture and Arts Affair' WHERE title = 'Director, Culture and Arts Affair';
UPDATE offices SET title = 'Housing and Residential Services' WHERE title = 'Head, Housing and Residential Services';
UPDATE offices SET title = 'Alumni Relations' WHERE title = 'Director, Alumni Relations';
UPDATE offices SET title = 'Student Government' WHERE title = 'Head, Student Government';
UPDATE offices SET title = 'Student Organization' WHERE title = 'Head, Student Organization';
UPDATE offices SET title = 'Student Publication' WHERE title = 'Head, Student Publication';
UPDATE offices SET title = 'FSTLP' WHERE title = 'Head, FSTLP';
UPDATE offices SET title = 'SAS' WHERE title = 'Director, SAS';
