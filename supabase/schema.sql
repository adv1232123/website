-- Run this SQL in your Supabase project's SQL Editor (Dashboard -> SQL Editor -> New query)
-- This creates the enquiries table used by the website form and the Admin Panel.

create extension if not exists pgcrypto;

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  full_name text not null,
  phone text not null,
  email text not null default '',
  room_type text not null default '',
  message text not null default '',
  status text not null default 'new'
    check (status in ('new', 'waiting', 'completed', 'finalized')),
  admin_notes text not null default ''
);

create index if not exists enquiries_created_at_idx
  on public.enquiries (created_at desc);

create index if not exists enquiries_status_idx
  on public.enquiries (status);

create or replace function public.set_enquiries_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_enquiries_updated_at on public.enquiries;
create trigger trg_enquiries_updated_at
  before update on public.enquiries
  for each row
  execute function public.set_enquiries_updated_at();

-- Keep public anonymous access locked down; server-side /api routes use SUPABASE_SERVICE_ROLE_KEY.
alter table public.enquiries enable row level security;

revoke all on table public.enquiries from anon, authenticated;
grant usage on schema public to service_role;
grant all on table public.enquiries to service_role;

-- Dynamic site configuration edited from /admin (rooms, pricing, timings, contact, FAQs)
create table if not exists public.site_config (
  id text primary key,
  config jsonb not null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_site_config_updated_at on public.site_config;
create trigger trg_site_config_updated_at
  before update on public.site_config
  for each row
  execute function public.set_enquiries_updated_at();

alter table public.site_config enable row level security;

revoke all on table public.site_config from anon, authenticated;
grant all on table public.site_config to service_role;
