-- Add organization_id column to offices table
-- This allows linking offices to organizations for executive board requirements filtering

ALTER TABLE offices
ADD COLUMN IF NOT EXISTS organization_id INTEGER REFERENCES organizations(organization_id) ON DELETE SET NULL;

-- Add index for organization_id
CREATE INDEX IF NOT EXISTS idx_offices_organization ON offices(organization_id);
