-- Create users table for storing user credentials and basic information
CREATE TABLE IF NOT EXISTS public.users (
  user_id uuid not null default gen_random_uuid (),
  username character varying(100) not null,
  email character varying(255) not null,
  password character varying(255) not null,
  first_name character varying(50) not null,
  middle_name character varying(50) null,
  last_name character varying(50) not null,
  contact_number character varying(20) null,
  role character varying(50) not null,
  is_active boolean null default true,
  created_at timestamp with time zone null default now(),
  auth_user_id uuid null,
  constraint users_pkey primary key (user_id),
  constraint users_email_key unique (email),
  constraint users_username_key unique (username),
  constraint users_auth_user_id_fkey foreign KEY (auth_user_id) references profiles (id) on delete set null
) TABLESPACE pg_default;

create index IF not exists idx_users_auth_user_id on public.users using btree (auth_user_id) TABLESPACE pg_default;
