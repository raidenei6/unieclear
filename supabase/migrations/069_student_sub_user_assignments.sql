-- Create student_sub_user_assignments table for multi-level sub-user approvals
-- This allows multiple sub-users (e.g., Governor, President) to be assigned to a student
-- with a defined approval order

CREATE TABLE IF NOT EXISTS public.student_sub_user_assignments (
  assignment_id bigserial not null,
  student_clearance_status_id bigint not null,
  sub_user_id bigint not null,
  position_id bigint not null,
  approval_order integer not null,
  approved_at timestamp with time zone null,
  approved_by text null,
  approval_remarks text null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint student_sub_user_assignments_pkey primary key (assignment_id),
  constraint student_sub_user_assignments_status_fkey foreign KEY (student_clearance_status_id) references student_clearance_statuses (id) on delete cascade,
  constraint student_sub_user_assignments_sub_user_fkey foreign KEY (sub_user_id) references office_sub_users (sub_user_id) on delete cascade,
  constraint student_sub_user_assignments_position_fkey foreign KEY (position_id) references positions (position_id) on delete set null,
  constraint student_sub_user_assignments_unique unique (student_clearance_status_id, sub_user_id)
) TABLESPACE pg_default;

create index IF not exists idx_student_sub_user_assignments_status on public.student_sub_user_assignments using btree (student_clearance_status_id) TABLESPACE pg_default;
create index IF not exists idx_student_sub_user_assignments_sub_user on public.student_sub_user_assignments using btree (sub_user_id) TABLESPACE pg_default;
create index IF not exists idx_student_sub_user_assignments_position on public.student_sub_user_assignments using btree (position_id) TABLESPACE pg_default;

-- Create function to update updated_at if it doesn't exist
CREATE OR REPLACE FUNCTION update_student_sub_user_assignments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add trigger for updated_at
DROP TRIGGER IF EXISTS tr_student_sub_user_assignments_updated_at ON public.student_sub_user_assignments;
CREATE TRIGGER tr_student_sub_user_assignments_updated_at BEFORE
update on student_sub_user_assignments for EACH row
execute FUNCTION update_student_sub_user_assignments_updated_at ();

-- Add RLS policies
ALTER TABLE public.student_sub_user_assignments ENABLE ROW LEVEL SECURITY;

-- Policy: Office users can read assignments for their office
CREATE POLICY "Office users can read assignments"
ON public.student_sub_user_assignments
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM student_clearance_statuses scs
    JOIN clearance_offices co ON scs.office_id = co.office_id
    JOIN offices o ON co.office_key = o.office_key
    WHERE scs.id = student_sub_user_assignments.student_clearance_status_id
    AND o.campus_id = (
      SELECT campus_id FROM profiles
      WHERE id = auth.uid()
    )
  )
);

-- Policy: Office sub-users can update their own assignments
CREATE POLICY "Sub-users can update their own assignments"
ON public.student_sub_user_assignments
FOR UPDATE
USING (
  sub_user_id IN (
    SELECT sub_user_id FROM office_sub_users
    WHERE email = (
      SELECT email FROM profiles
      WHERE id = auth.uid()
    )
  )
);

-- Policy: Office users can insert assignments
CREATE POLICY "Office users can insert assignments"
ON public.student_sub_user_assignments
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM student_clearance_statuses scs
    JOIN clearance_offices co ON scs.office_id = co.office_id
    JOIN offices o ON co.office_key = o.office_key
    WHERE scs.id = student_sub_user_assignments.student_clearance_status_id
    AND o.campus_id = (
      SELECT campus_id FROM profiles
      WHERE id = auth.uid()
    )
  )
);
