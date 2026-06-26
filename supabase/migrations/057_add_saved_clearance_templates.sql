-- Table for saving custom clearance templates created by registrars
CREATE TABLE IF NOT EXISTS saved_clearance_templates (
  id BIGSERIAL PRIMARY KEY,
  campus_id INTEGER NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  clearance_type VARCHAR(50) NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(campus_id, name)
);

-- Table for saved template roles
CREATE TABLE IF NOT EXISTS saved_template_roles (
  id BIGSERIAL PRIMARY KEY,
  template_id BIGINT NOT NULL REFERENCES saved_clearance_templates(id) ON DELETE CASCADE,
  office_key VARCHAR(255) NOT NULL,
  title VARCHAR(255) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_saved_templates_campus ON saved_clearance_templates(campus_id);
CREATE INDEX IF NOT EXISTS idx_saved_templates_type ON saved_clearance_templates(clearance_type);
CREATE INDEX IF NOT EXISTS idx_saved_templates_created_by ON saved_clearance_templates(created_by);
CREATE INDEX IF NOT EXISTS idx_saved_template_roles_template ON saved_template_roles(template_id);

-- Enable RLS
ALTER TABLE saved_clearance_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_template_roles ENABLE ROW LEVEL SECURITY;

-- RLS Policies for saved_clearance_templates
-- Users can view templates for their campus
CREATE POLICY "Users can view saved templates for their campus"
  ON saved_clearance_templates FOR SELECT
  USING (
    campus_id IN (
      SELECT id FROM campuses WHERE id = (
        SELECT campus_id FROM profiles WHERE id = auth.uid()
      )
    )
  );

-- Registrars can create templates for their campus
CREATE POLICY "Registrars can create saved templates"
  ON saved_clearance_templates FOR INSERT
  WITH CHECK (
    campus_id IN (
      SELECT id FROM campuses WHERE id = (
        SELECT campus_id FROM profiles WHERE id = auth.uid()
      )
    )
    AND created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role = 'registrar'
    )
  );

-- Registrars can update their own templates
CREATE POLICY "Registrars can update their own saved templates"
  ON saved_clearance_templates FOR UPDATE
  USING (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role = 'registrar'
    )
  );

-- Registrars can delete their own templates
CREATE POLICY "Registrars can delete their own saved templates"
  ON saved_clearance_templates FOR DELETE
  USING (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role = 'registrar'
    )
  );

-- RLS Policies for saved_template_roles
-- Users can view roles for templates they can view
CREATE POLICY "Users can view saved template roles"
  ON saved_template_roles FOR SELECT
  USING (
    template_id IN (
      SELECT id FROM saved_clearance_templates
      WHERE campus_id IN (
        SELECT id FROM campuses WHERE id = (
          SELECT campus_id FROM profiles WHERE id = auth.uid()
        )
      )
    )
  );

-- Registrars can create roles for their templates
CREATE POLICY "Registrars can create saved template roles"
  ON saved_template_roles FOR INSERT
  WITH CHECK (
    template_id IN (
      SELECT id FROM saved_clearance_templates
      WHERE created_by = auth.uid()
      AND EXISTS (
        SELECT 1 FROM profiles
        WHERE id = auth.uid()
        AND role = 'registrar'
      )
    )
  );

-- Registrars can update roles for their templates
CREATE POLICY "Registrars can update saved template roles"
  ON saved_template_roles FOR UPDATE
  USING (
    template_id IN (
      SELECT id FROM saved_clearance_templates
      WHERE created_by = auth.uid()
      AND EXISTS (
        SELECT 1 FROM profiles
        WHERE id = auth.uid()
        AND role = 'registrar'
      )
    )
  );

-- Registrars can delete roles for their templates
CREATE POLICY "Registrars can delete saved template roles"
  ON saved_template_roles FOR DELETE
  USING (
    template_id IN (
      SELECT id FROM saved_clearance_templates
      WHERE created_by = auth.uid()
      AND EXISTS (
        SELECT 1 FROM profiles
        WHERE id = auth.uid()
        AND role = 'registrar'
      )
    )
  );

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_saved_template_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
CREATE TRIGGER update_saved_templates_updated_at
  BEFORE UPDATE ON saved_clearance_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_saved_template_updated_at();
