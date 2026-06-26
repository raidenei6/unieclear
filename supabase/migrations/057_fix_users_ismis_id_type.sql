-- Fix users.ismis_id data type from INTEGER to BIGINT to match clearance_offices.staff_ismis_id
-- This resolves the foreign key constraint violation when creating clearance offices

DO $$
BEGIN
  -- Check if the column exists and is INTEGER type
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'ismis_id' 
    AND data_type = 'integer'
    AND table_schema = 'public'
  ) THEN
    -- Drop the unique constraint first (will be re-added after type change)
    ALTER TABLE users DROP CONSTRAINT IF EXISTS users_ismis_id_unique;
    
    -- Alter column type from INTEGER to BIGINT
    ALTER TABLE users ALTER COLUMN ismis_id TYPE BIGINT USING ismis_id::BIGINT;
    
    -- Re-add the unique constraint
    ALTER TABLE users ADD CONSTRAINT users_ismis_id_unique UNIQUE (ismis_id);
    
    RAISE NOTICE 'Changed users.ismis_id from INTEGER to BIGINT';
  END IF;
END $$;
