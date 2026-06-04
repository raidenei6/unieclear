-- OTP codes table for student registration verification
CREATE TABLE otp_codes (
  id          BIGSERIAL PRIMARY KEY,
  student_id  BIGINT NOT NULL,
  email       TEXT NOT NULL,
  code        TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_otp_codes_student ON otp_codes (student_id);
CREATE INDEX idx_otp_codes_email ON otp_codes (email);
CREATE INDEX idx_otp_codes_expires ON otp_codes (expires_at);

-- Add has_account column to students table
ALTER TABLE students ADD COLUMN IF NOT EXISTS has_account BOOLEAN DEFAULT FALSE;
