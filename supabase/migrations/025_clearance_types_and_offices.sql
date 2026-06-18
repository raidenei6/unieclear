-- Typed, configurable clearances.
-- Adds a clearance_type, a campus-scoped master `offices` list (replacing the
-- hardcoded OFFICE_DEPARTMENTS constant), and per-type role templates. Also
-- extends clearance_offices to carry the head's name + display order.

-- ---------------------------------------------------------------------------
-- clearance_type enum + column on clearances
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'clearance_type') THEN
    CREATE TYPE clearance_type AS ENUM ('internal', 'graduating', 'non_graduating');
  END IF;
END $$;

ALTER TABLE clearances
  ADD COLUMN IF NOT EXISTS clearance_type clearance_type NOT NULL DEFAULT 'internal';

-- Widen the period uniqueness to include the type, so a campus can run an
-- internal + graduating + non-graduating clearance for the same period.
ALTER TABLE clearances
  DROP CONSTRAINT IF EXISTS clearances_campus_id_school_year_semester_key;

ALTER TABLE clearances
  ADD CONSTRAINT clearances_campus_period_type_key
  UNIQUE (campus_id, school_year, semester, clearance_type);

-- ---------------------------------------------------------------------------
-- offices — campus-scoped master list of roles/offices (dynamic)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS offices (
  office_id   BIGSERIAL PRIMARY KEY,
  campus_id   SMALLINT NOT NULL REFERENCES campuses (id) ON DELETE CASCADE,
  office_key  TEXT NOT NULL,
  title       TEXT NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, office_key)
);

CREATE INDEX IF NOT EXISTS idx_offices_campus ON offices (campus_id, sort_order);

-- ---------------------------------------------------------------------------
-- clearance_type_offices — default role template per (campus, type)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clearance_type_offices (
  template_id    BIGSERIAL PRIMARY KEY,
  campus_id      SMALLINT NOT NULL REFERENCES campuses (id) ON DELETE CASCADE,
  clearance_type clearance_type NOT NULL,
  office_key     TEXT NOT NULL,
  title_override TEXT,
  sort_order     INTEGER NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, clearance_type, office_key)
);

CREATE INDEX IF NOT EXISTS idx_ct_offices_lookup
  ON clearance_type_offices (campus_id, clearance_type, sort_order);

-- ---------------------------------------------------------------------------
-- clearance_offices — carry the head name + display order on each line
-- (office_name already holds the displayed title)
-- ---------------------------------------------------------------------------
ALTER TABLE clearance_offices
  ADD COLUMN IF NOT EXISTS head_name  TEXT,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- updated_at triggers (mirror existing convention)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_offices_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_offices_updated_at ON offices;
CREATE TRIGGER tr_offices_updated_at
  BEFORE UPDATE ON offices
  FOR EACH ROW
  EXECUTE FUNCTION update_offices_updated_at();

CREATE OR REPLACE FUNCTION update_clearance_type_offices_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_ct_offices_updated_at ON clearance_type_offices;
CREATE TRIGGER tr_ct_offices_updated_at
  BEFORE UPDATE ON clearance_type_offices
  FOR EACH ROW
  EXECUTE FUNCTION update_clearance_type_offices_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: readable by any authenticated user; writes go through the service role.
-- ---------------------------------------------------------------------------
ALTER TABLE offices ENABLE ROW LEVEL SECURITY;
ALTER TABLE clearance_type_offices ENABLE ROW LEVEL SECURITY;

CREATE POLICY offices_select_authenticated ON offices
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY ct_offices_select_authenticated ON clearance_type_offices
  FOR SELECT TO authenticated
  USING (true);
