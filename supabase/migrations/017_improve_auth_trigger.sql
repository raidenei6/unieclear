-- Improve handle_new_user trigger to better support all roles
-- and prevent duplicate login_id errors

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_role app_role;
  v_login_id TEXT;
  v_campus_id SMALLINT;
BEGIN
  -- Extract login_id from metadata or use email as fallback
  v_login_id := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'login_id'), ''),
    NULLIF(TRIM(NEW.email), '')
  );
  
  IF v_login_id IS NULL THEN
    -- If no login_id can be determined, skip profile creation
    RETURN NEW;
  END IF;

  -- Try to extract role, defaulting to 'student' if invalid
  BEGIN
    v_role := (NEW.raw_user_meta_data->>'role')::app_role;
  EXCEPTION WHEN OTHERS THEN
    -- If role cast fails, default to student
    v_role := 'student'::app_role;
  END;

  -- Try to extract and validate campus_id
  BEGIN
    v_campus_id := (NEW.raw_user_meta_data->>'campus_id')::SMALLINT;
  EXCEPTION WHEN OTHERS THEN
    v_campus_id := NULL;
  END;

  -- Validate constraints
  IF v_role <> 'super_admin' AND v_role <> 'student' AND v_campus_id IS NULL THEN
    -- Admin, office, registrar, and other staff must have a campus_id
    RAISE EXCEPTION 'campus_id is required for role %', v_role;
  END IF;

  IF v_role = 'office' AND NOT (NEW.raw_user_meta_data ? 'office' AND TRIM(NEW.raw_user_meta_data->>'office') <> '') THEN
    -- Office staff must have an office specified
    RAISE EXCEPTION 'office is required for office staff role';
  END IF;

  -- Insert or update profile
  -- Use ON CONFLICT to handle edge cases where profile already exists
  BEGIN
    INSERT INTO public.profiles (id, login_id, role, campus_id, full_name, office)
    VALUES (
      NEW.id,
      v_login_id,
      v_role,
      v_campus_id,
      NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data->>'office'), '')
    )
    ON CONFLICT (id) DO UPDATE SET
      login_id = EXCLUDED.login_id,
      role = EXCLUDED.role,
      campus_id = EXCLUDED.campus_id,
      full_name = EXCLUDED.full_name,
      office = EXCLUDED.office,
      updated_at = now();
  EXCEPTION WHEN unique_violation THEN
    -- If login_id is duplicate, try to update existing
    UPDATE public.profiles SET
      role = v_role,
      campus_id = v_campus_id,
      full_name = NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
      office = NULLIF(TRIM(NEW.raw_user_meta_data->>'office'), ''),
      updated_at = now()
    WHERE login_id = v_login_id;
  END;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
