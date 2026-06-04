-- Enable RLS on otp_codes and create policies for server-side operations
ALTER TABLE otp_codes ENABLE ROW LEVEL SECURITY;

-- Allow service role (backend) to do everything with OTP codes
CREATE POLICY otp_codes_service_role ON otp_codes
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to read their own OTP records (if needed)
CREATE POLICY otp_codes_read_self ON otp_codes
  FOR SELECT
  TO authenticated
  USING (email = (SELECT email FROM auth.users WHERE id = auth.uid()));
