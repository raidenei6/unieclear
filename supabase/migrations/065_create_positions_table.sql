-- Create positions table for dynamic position management
-- This allows admins to manage positions like President, Vice President, etc.

DROP TABLE IF EXISTS positions CASCADE;

CREATE TABLE positions (
  position_id BIGSERIAL PRIMARY KEY,
  campus_id BIGINT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  position_key TEXT NOT NULL,
  title TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(campus_id, position_key)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_positions_campus ON positions(campus_id);
CREATE INDEX IF NOT EXISTS idx_positions_active ON positions(campus_id, is_active);

-- Enable RLS
ALTER TABLE positions ENABLE ROW LEVEL SECURITY;

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_positions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_positions_updated_at ON positions;
CREATE TRIGGER tr_positions_updated_at
  BEFORE UPDATE ON positions
  FOR EACH ROW
  EXECUTE FUNCTION update_positions_updated_at();

-- RLS policies: Campus admins can manage positions for their campus
CREATE POLICY "Campus admins can view positions for their campus"
  ON positions FOR SELECT
  USING (
    campus_id = (
      SELECT campus_id
      FROM campus_admins
      WHERE c_admin_id = auth.uid()::text
    )
  );

CREATE POLICY "Campus admins can insert positions for their campus"
  ON positions FOR INSERT
  WITH CHECK (
    campus_id = (
      SELECT campus_id
      FROM campus_admins
      WHERE c_admin_id = auth.uid()::text
    )
  );

CREATE POLICY "Campus admins can update positions for their campus"
  ON positions FOR UPDATE
  USING (
    campus_id = (
      SELECT campus_id
      FROM campus_admins
      WHERE c_admin_id = auth.uid()::text
    )
  );

CREATE POLICY "Campus admins can delete positions for their campus"
  ON positions FOR DELETE
  USING (
    campus_id = (
      SELECT campus_id
      FROM campus_admins
      WHERE c_admin_id = auth.uid()::text
    )
  );

-- Super admins can manage all positions
CREATE POLICY "Super admins can view all positions"
  ON positions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can insert positions"
  ON positions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can update positions"
  ON positions FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can delete positions"
  ON positions FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

-- Insert default positions for all campuses
INSERT INTO positions (campus_id, position_key, title, is_active, sort_order)
SELECT 
  id,
  'president',
  'President',
  true,
  1
FROM campuses
WHERE NOT EXISTS (
  SELECT 1 FROM positions WHERE campus_id = campuses.id AND position_key = 'president'
);

INSERT INTO positions (campus_id, position_key, title, is_active, sort_order)
SELECT 
  id,
  'vice_president',
  'Vice President',
  true,
  2
FROM campuses
WHERE NOT EXISTS (
  SELECT 1 FROM positions WHERE campus_id = campuses.id AND position_key = 'vice_president'
);

INSERT INTO positions (campus_id, position_key, title, is_active, sort_order)
SELECT 
  id,
  'secretary',
  'Secretary',
  true,
  3
FROM campuses
WHERE NOT EXISTS (
  SELECT 1 FROM positions WHERE campus_id = campuses.id AND position_key = 'secretary'
);

INSERT INTO positions (campus_id, position_key, title, is_active, sort_order)
SELECT 
  id,
  'treasurer',
  'Treasurer',
  true,
  4
FROM campuses
WHERE NOT EXISTS (
  SELECT 1 FROM positions WHERE campus_id = campuses.id AND position_key = 'treasurer'
);

INSERT INTO positions (campus_id, position_key, title, is_active, sort_order)
SELECT 
  id,
  'auditor',
  'Auditor',
  true,
  5
FROM campuses
WHERE NOT EXISTS (
  SELECT 1 FROM positions WHERE campus_id = campuses.id AND position_key = 'auditor'
);
