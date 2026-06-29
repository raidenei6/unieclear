-- Add ADVISER FOR ORG designation for Student Organization office
INSERT INTO designations (designation_key, display_name, description, sort_order) VALUES
  ('adviser_for_org', 'ADVISER FOR ORG', 'Adviser for Student Organization', 10)
ON CONFLICT (designation_key) DO NOTHING;
