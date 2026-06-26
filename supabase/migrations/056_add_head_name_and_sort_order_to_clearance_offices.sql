-- Add head_name and sort_order columns to clearance_offices table
-- These columns are needed for the new clearance creation system

DO $$
BEGIN
  -- Add head_name column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'clearance_offices' 
    AND column_name = 'head_name' 
    AND table_schema = 'public'
  ) THEN
    ALTER TABLE clearance_offices 
    ADD COLUMN head_name TEXT;
    
    RAISE NOTICE 'Added head_name column to clearance_offices table';
  END IF;
END $$;

DO $$
BEGIN
  -- Add sort_order column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'clearance_offices' 
    AND column_name = 'sort_order' 
    AND table_schema = 'public'
  ) THEN
    ALTER TABLE clearance_offices 
    ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
    
    RAISE NOTICE 'Added sort_order column to clearance_offices table';
  END IF;
END $$;
