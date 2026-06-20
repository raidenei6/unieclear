-- Create postgraduate_education_titles table
CREATE TABLE IF NOT EXISTS postgraduate_education_titles (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Add postgraduate_education_id column to staff_users table
ALTER TABLE staff_users
ADD COLUMN IF NOT EXISTS postgraduate_education_id INTEGER REFERENCES postgraduate_education_titles(id) ON DELETE SET NULL;

-- Add postgraduate_education_id column to students table
ALTER TABLE students
ADD COLUMN IF NOT EXISTS postgraduate_education_id INTEGER REFERENCES postgraduate_education_titles(id) ON DELETE SET NULL;

-- Insert default postgraduate education titles
INSERT INTO postgraduate_education_titles (title) VALUES
  ('Dr.'),
  ('Engr.'),
  ('Arch.'),
  ('Atty.'),
  ('Prof.'),
  ('Mr.'),
  ('Ms.'),
  ('Mrs.')
ON CONFLICT (title) DO NOTHING;

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_postgraduate_education_titles_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER postgraduate_education_titles_updated_at_trigger
BEFORE UPDATE ON postgraduate_education_titles
FOR EACH ROW
EXECUTE FUNCTION update_postgraduate_education_titles_updated_at();
