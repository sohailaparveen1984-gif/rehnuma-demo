-- ============================================================================
-- Rehnuma Cosmos Hospital — Hardened Supabase PostgreSQL Schema & RLS Policies
-- Enforces strict Row-Level Security (RLS), blocks anonymous reads on ALL
-- sensitive tables, enables Supabase Realtime for instant multi-device Admin
-- Desk sync, and supports WhatsApp + Website registrations & audit trails.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. User Profiles & Protected Admin Roles (for future password/Auth lock mode)
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  role text not null default 'user' check (role in ('user', 'admin')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Patient Appointment Requests (website, WhatsApp, and walk-in registrations)
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  reference_id text not null unique,
  patient_name text not null check (char_length(patient_name) between 2 and 120),
  phone text not null check (char_length(phone) between 10 and 24),
  department text not null check (char_length(department) between 2 and 80),
  preferred_date date not null,
  notes text not null default '' check (char_length(notes) <= 500),
  status text not null default 'Scheduled' check (status in ('Scheduled', 'Confirmed', 'Rejected', 'Completed', 'Cancelled')),
  source text not null default 'website' check (source in ('website', 'whatsapp', 'walk_in')),
  decision_note text not null default '' check (char_length(decision_note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ensure columns stay in sync if upgrading an existing project
alter table public.appointments
  add column if not exists source text not null default 'website';
alter table public.appointments
  add column if not exists decision_note text not null default '';
alter table public.appointments
  add column if not exists updated_at timestamptz not null default now();
alter table public.appointments drop constraint if exists appointments_status_check;
alter table public.appointments
  add constraint appointments_status_check
  check (status in ('Scheduled', 'Confirmed', 'Rejected', 'Completed', 'Cancelled'));

-- 3. Contact Enquiries & Complaints
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  reference_id text not null unique,
  sender_name text not null check (char_length(sender_name) between 2 and 120),
  phone text not null check (char_length(phone) between 10 and 24),
  subject text not null check (subject in ('General Enquiry', 'Billing Estimate', 'Patient Feedback', 'Complaint')),
  message text not null check (char_length(message) between 10 and 1500),
  status text not null default 'Open' check (status in ('Open', 'Reviewed')),
  source text not null default 'website' check (source in ('website', 'whatsapp', 'walk_in')),
  created_at timestamptz not null default now()
);

alter table public.contact_messages
  add column if not exists source text not null default 'website';

-- 4. Passwordless Enrolled Admin Desk Members (server-managed via service role)
create table if not exists public.admin_enrollments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id text not null unique,
  full_name text not null check (char_length(full_name) between 2 and 120),
  role_label text not null check (char_length(role_label) between 2 and 80),
  phone text not null check (char_length(phone) between 10 and 24),
  email text not null default '' check (char_length(email) <= 160),
  access_level text not null default 'staff' check (access_level in ('owner', 'staff')),
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now()
);

-- 5. Immutable Admin Activity Audit Log
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor text not null check (char_length(actor) between 1 and 140),
  action text not null check (char_length(action) between 1 and 80),
  target text not null default '' check (char_length(target) <= 80),
  detail text not null default '' check (char_length(detail) <= 500),
  created_at timestamptz not null default now()
);

-- 6. Hospital Desk & WhatsApp Configuration (public non-secret fields read via server API)
create table if not exists public.hospital_settings (
  id text primary key default 'default',
  whatsapp_number text not null default '919457605483',
  desk_label text not null default 'Rehnuma Cosmos 24x7 Reception',
  updated_at timestamptz not null default now()
);

insert into public.hospital_settings (id, whatsapp_number, desk_label)
values ('default', '919457605483', 'Rehnuma Cosmos 24x7 Reception')
on conflict (id) do nothing;

-- 7. Server-Tracked AI Daily Usage Logs
create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  day_key date not null default current_date,
  request_count integer not null default 1 check (request_count >= 0),
  created_at timestamptz not null default now()
);

-- Indexes for fast LIMIT 50 sorted pagination
create index if not exists idx_appointments_created_at on public.appointments (created_at desc);
create index if not exists idx_appointments_user_id on public.appointments (user_id);
create index if not exists idx_appointments_status on public.appointments (status);
create index if not exists idx_contact_messages_created_at on public.contact_messages (created_at desc);
create index if not exists idx_contact_messages_user_id on public.contact_messages (user_id);
create index if not exists idx_admin_enrollments_created_at on public.admin_enrollments (created_at desc);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);
create index if not exists idx_ai_usage_user_day on public.ai_usage_logs (user_id, day_key);

-- Helper: verify authenticated caller is a confirmed admin
create or replace function public.is_current_user_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = auth.uid()
      and p.role = 'admin'
      and p.is_admin = true
  );
$$;

-- Trigger: prevent client-side privilege escalation on profiles
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('role', true) <> 'service_role' then
    if tg_op = 'INSERT' then
      new.role := 'user';
      new.is_admin := false;
    elsif tg_op = 'UPDATE' then
      if new.role is distinct from old.role or new.is_admin is distinct from old.is_admin then
        raise exception 'Only server administrators may change account roles.';
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_escalation on public.profiles;
create trigger trg_prevent_role_escalation
  before insert or update on public.profiles
  for each row
  execute function public.prevent_role_escalation();

-- Enable Row-Level Security on EVERY table
alter table public.profiles enable row level security;
alter table public.appointments enable row level security;
alter table public.contact_messages enable row level security;
alter table public.admin_enrollments enable row level security;
alter table public.audit_logs enable row level security;
alter table public.hospital_settings enable row level security;
alter table public.ai_usage_logs enable row level security;

-- Revoke ALL anonymous public access (server API mediates writes & reads safely)
revoke all on public.profiles from anon;
revoke all on public.appointments from anon;
revoke all on public.contact_messages from anon;
revoke all on public.admin_enrollments from anon;
revoke all on public.audit_logs from anon;
revoke all on public.hospital_settings from anon;
revoke all on public.ai_usage_logs from anon;

-- ---- PROFILES POLICIES ----
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = user_id and role = 'user' and is_admin = false);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  to authenticated
  using (auth.uid() = user_id);

-- ---- APPOINTMENTS POLICIES ----
drop policy if exists "appointments_select_own_or_admin" on public.appointments;
create policy "appointments_select_own_or_admin"
  on public.appointments for select
  to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin());

drop policy if exists "appointments_insert_own" on public.appointments;
create policy "appointments_insert_own"
  on public.appointments for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "appointments_update_own_or_admin" on public.appointments;
create policy "appointments_update_own_or_admin"
  on public.appointments for update
  to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin())
  with check (auth.uid() = user_id or public.is_current_user_admin());

drop policy if exists "appointments_delete_own_or_admin" on public.appointments;
create policy "appointments_delete_own_or_admin"
  on public.appointments for delete
  to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin());

-- ---- CONTACT MESSAGES POLICIES ----
drop policy if exists "messages_select_own_or_admin" on public.contact_messages;
create policy "messages_select_own_or_admin"
  on public.contact_messages for select
  to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin());

drop policy if exists "messages_insert_own" on public.contact_messages;
create policy "messages_insert_own"
  on public.contact_messages for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "messages_update_own_or_admin" on public.contact_messages;
create policy "messages_update_own_or_admin"
  on public.contact_messages for update
  to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin())
  with check (auth.uid() = user_id or public.is_current_user_admin());

drop policy if exists "messages_delete_own_or_admin" on public.contact_messages;
create policy "messages_delete_own_or_admin"
  on public.contact_messages for delete
  to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin());

-- ---- ADMIN ENROLLMENTS, AUDIT LOGS & SETTINGS (admin/service-role only) ----
drop policy if exists "enrollments_admin_only" on public.admin_enrollments;
create policy "enrollments_admin_only"
  on public.admin_enrollments for all
  to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

drop policy if exists "audit_logs_admin_read" on public.audit_logs;
create policy "audit_logs_admin_read"
  on public.audit_logs for select
  to authenticated
  using (public.is_current_user_admin());

drop policy if exists "settings_admin_only" on public.hospital_settings;
create policy "settings_admin_only"
  on public.hospital_settings for all
  to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

-- ---- AI USAGE LOGS POLICIES ----
drop policy if exists "ai_usage_select_own_or_admin" on public.ai_usage_logs;
create policy "ai_usage_select_own_or_admin"
  on public.ai_usage_logs for select
  to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin());

drop policy if exists "ai_usage_insert_own" on public.ai_usage_logs;
create policy "ai_usage_insert_own"
  on public.ai_usage_logs for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "ai_usage_update_own" on public.ai_usage_logs;
create policy "ai_usage_update_own"
  on public.ai_usage_logs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "ai_usage_delete_own_or_admin" on public.ai_usage_logs;
create policy "ai_usage_delete_own_or_admin"
  on public.ai_usage_logs for delete
  to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin());

-- Enable Supabase Realtime replication for live multi-device sync
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.appointments; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.contact_messages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.admin_enrollments; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.audit_logs; exception when duplicate_object then null; end;
  end if;
end $$;
