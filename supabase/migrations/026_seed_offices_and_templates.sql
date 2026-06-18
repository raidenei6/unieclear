-- Seed the master offices list and the three clearance-type templates for every
-- campus (loop so future campuses can be re-seeded by re-running equivalent SQL).
-- Idempotent via ON CONFLICT DO NOTHING on the natural unique keys.

DO $$
DECLARE
  c_id SMALLINT;
BEGIN
  FOR c_id IN SELECT id FROM campuses LOOP

    -- Master offices (union of all roles across the three types).
    -- `dean` is a shared key whose displayed title is overridden per type
    -- ("College Dean" for graduating, "Dean" for non-graduating).
    INSERT INTO offices (campus_id, office_key, title, sort_order) VALUES
      (c_id, 'scholarship_admission', 'Director, Scholarship and Admission', 1),
      (c_id, 'student_discipline',    'Head, Student Discipline',            2),
      (c_id, 'guidance',              'Director, Guidance and Counseling Services', 3),
      (c_id, 'health_services',       'Director, Health and Wellness Services', 4),
      (c_id, 'sports_development',    'Director, Sports Development',         5),
      (c_id, 'culture_arts',          'Director, Culture and Arts Affair',   6),
      (c_id, 'housing',               'Head, Housing and Residential Services', 7),
      (c_id, 'alumni',                'Director, Alumni Relations',          8),
      (c_id, 'student_government',    'Head, Student Government',            9),
      (c_id, 'student_organization',  'Head, Student Organization',         10),
      (c_id, 'publication',           'Head, Student Publication',          11),
      (c_id, 'fstlp',                 'Head, FSTLP',                        12),
      (c_id, 'cashier',               'Cashier',                            13),
      (c_id, 'librarian',             'Librarian',                          14),
      (c_id, 'registrar',             'Registrar',                          15),
      (c_id, 'director_sas',          'Director, SAS',                      16),
      (c_id, 'gso_adviser',           'GSO Adviser',                        17),
      (c_id, 'dean',                  'Dean',                               18),
      (c_id, 'research_coordinator',  'College Research Coordinator',       19),
      (c_id, 'toga_incharge',         'Toga In-charge',                     20)
    ON CONFLICT (campus_id, office_key) DO NOTHING;

    -- Internal template (12)
    INSERT INTO clearance_type_offices (campus_id, clearance_type, office_key, title_override, sort_order) VALUES
      (c_id, 'internal', 'scholarship_admission', NULL, 1),
      (c_id, 'internal', 'student_discipline',    NULL, 2),
      (c_id, 'internal', 'guidance',              NULL, 3),
      (c_id, 'internal', 'health_services',       NULL, 4),
      (c_id, 'internal', 'sports_development',    NULL, 5),
      (c_id, 'internal', 'culture_arts',          NULL, 6),
      (c_id, 'internal', 'housing',               NULL, 7),
      (c_id, 'internal', 'alumni',                NULL, 8),
      (c_id, 'internal', 'student_government',    NULL, 9),
      (c_id, 'internal', 'student_organization',  NULL, 10),
      (c_id, 'internal', 'publication',           NULL, 11),
      (c_id, 'internal', 'fstlp',                 NULL, 12)
    ON CONFLICT (campus_id, clearance_type, office_key) DO NOTHING;

    -- Graduating template (9) — `dean` shows as "College Dean"
    INSERT INTO clearance_type_offices (campus_id, clearance_type, office_key, title_override, sort_order) VALUES
      (c_id, 'graduating', 'cashier',              NULL,           1),
      (c_id, 'graduating', 'librarian',            NULL,           2),
      (c_id, 'graduating', 'registrar',            NULL,           3),
      (c_id, 'graduating', 'director_sas',         NULL,           4),
      (c_id, 'graduating', 'gso_adviser',          NULL,           5),
      (c_id, 'graduating', 'dean',                 'College Dean', 6),
      (c_id, 'graduating', 'research_coordinator', NULL,           7),
      (c_id, 'graduating', 'toga_incharge',        NULL,           8),
      (c_id, 'graduating', 'alumni',               NULL,           9)
    ON CONFLICT (campus_id, clearance_type, office_key) DO NOTHING;

    -- Non-graduating template (4) — same format as external
    INSERT INTO clearance_type_offices (campus_id, clearance_type, office_key, title_override, sort_order) VALUES
      (c_id, 'non_graduating', 'cashier',      NULL, 1),
      (c_id, 'non_graduating', 'librarian',    NULL, 2),
      (c_id, 'non_graduating', 'director_sas', NULL, 3),
      (c_id, 'non_graduating', 'dean',         'Dean', 4)
    ON CONFLICT (campus_id, clearance_type, office_key) DO NOTHING;

  END LOOP;
END $$;
