-- Create ranks table for dynamic rank management
-- This allows admins to manage ranks instead of having them hardcoded

-- Drop table if it exists with old schema (to fix migration issues)
DROP TABLE IF EXISTS ranks CASCADE;

CREATE TABLE ranks (
  rank_id BIGSERIAL PRIMARY KEY,
  campus_id BIGINT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  rank_key TEXT NOT NULL,
  title TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(campus_id, rank_key)
);

-- Create indexes for better query performance
CREATE INDEX idx_ranks_campus ON ranks(campus_id);
CREATE INDEX idx_ranks_active ON ranks(campus_id, is_active);

-- Enable RLS
ALTER TABLE ranks ENABLE ROW LEVEL SECURITY;

-- RLS policies: Campus admins can manage ranks for their campus
CREATE POLICY "Campus admins can view ranks for their campus"
  ON ranks FOR SELECT
  USING (
    campus_id = (
      SELECT campus_id
      FROM campus_admins
      WHERE c_admin_id = auth.uid()::text
    )
  );

CREATE POLICY "Campus admins can insert ranks for their campus"
  ON ranks FOR INSERT
  WITH CHECK (
    campus_id = (
      SELECT campus_id
      FROM campus_admins
      WHERE c_admin_id = auth.uid()::text
    )
  );

CREATE POLICY "Campus admins can update ranks for their campus"
  ON ranks FOR UPDATE
  USING (
    campus_id = (
      SELECT campus_id
      FROM campus_admins
      WHERE c_admin_id = auth.uid()::text
    )
  );

CREATE POLICY "Campus admins can delete ranks for their campus"
  ON ranks FOR DELETE
  USING (
    campus_id = (
      SELECT campus_id
      FROM campus_admins
      WHERE c_admin_id = auth.uid()::text
    )
  );

-- Super admins can manage all ranks
CREATE POLICY "Super admins can view all ranks"
  ON ranks FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can insert ranks"
  ON ranks FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can update ranks"
  ON ranks FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can delete ranks"
  ON ranks FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_ranks_updated_at
  BEFORE UPDATE ON ranks
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Insert default ranks for all campuses
INSERT INTO ranks (campus_id, rank_key, title, is_active, sort_order)
SELECT 
  id,
  'lead',
  'Lead',
  true,
  1
FROM campuses
WHERE NOT EXISTS (
  SELECT 1 FROM ranks WHERE campus_id = campuses.id AND rank_key = 'lead'
);

INSERT INTO ranks (campus_id, rank_key, title, is_active, sort_order)
SELECT 
  id,
  'senior',
  'Senior',
  true,
  2
FROM campuses
WHERE NOT EXISTS (
  SELECT 1 FROM ranks WHERE campus_id = campuses.id AND rank_key = 'senior'
);

INSERT INTO ranks (campus_id, rank_key, title, is_active, sort_order)
SELECT 
  id,
  'junior',
  'Junior',
  true,
  3
FROM campuses
WHERE NOT EXISTS (
  SELECT 1 FROM ranks WHERE campus_id = campuses.id AND rank_key = 'junior'
);

INSERT INTO ranks (campus_id, rank_key, title, is_active, sort_order)
SELECT 
  id,
  'staff',
  'Staff',
  true,
  4
FROM campuses
WHERE NOT EXISTS (
  SELECT 1 FROM ranks WHERE campus_id = campuses.id AND rank_key = 'staff'
);
