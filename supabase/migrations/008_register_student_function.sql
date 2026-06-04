-- Create a function to register a student with both auth.users and profile
CREATE OR REPLACE FUNCTION register_student(
  p_id UUID,
  p_email TEXT,
  p_student_id TEXT,
  p_role TEXT,
  p_campus_id SMALLINT
) RETURNS TABLE (success BOOLEAN, user_id UUID, message TEXT) AS $$
DECLARE
  v_user_id UUID;
BEGIN
  -- Validate inputs
  IF p_campus_id IS NULL AND p_role <> 'super_admin' THEN
    RETURN QUERY SELECT false, NULL::UUID, 'Campus ID is required for non-super_admin roles'::TEXT;
    RETURN;
  END IF;

  -- Create the auth.users record
  INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (
    p_id,
    p_email,
    NOW(),
    jsonb_build_object('student_id', p_student_id),
    NOW(),
    NOW()
  )
  ON CONFLICT (email) DO UPDATE SET updated_at = NOW()
  RETURNING id INTO v_user_id;

  -- If no user_id yet, get existing one
  IF v_user_id IS NULL THEN
    SELECT id INTO v_user_id FROM auth.users WHERE email = p_email LIMIT 1;
    IF v_user_id IS NULL THEN
      RETURN QUERY SELECT false, NULL::UUID, 'Failed to create or find auth user'::TEXT;
      RETURN;
    END IF;
  END IF;

  -- Create the profile record with explicit role cast
  INSERT INTO profiles (id, login_id, role, campus_id)
  VALUES (v_user_id, p_student_id, p_role::app_role, p_campus_id)
  ON CONFLICT (id) DO UPDATE SET updated_at = NOW()
  RETURNING true, v_user_id, 'Student registered successfully'::TEXT;

EXCEPTION WHEN OTHERS THEN
  RETURN QUERY SELECT false, NULL::UUID, ('Error: '::TEXT || SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

