-- Add INSERT policy for profiles table to allow service_role to create profiles during registration
-- This is needed for the student registration OTP verification flow

CREATE POLICY profiles_insert_service ON profiles
  FOR INSERT WITH CHECK (true);
