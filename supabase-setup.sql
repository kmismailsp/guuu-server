-- =====================================================================
--  SUPABASE SETUP for the portfolio site  (run this ONCE)
--  1) Change YOUR_EMAIL_HERE below (just one place) to the email you use to sign in as the owner.
--  2) Supabase dashboard > SQL Editor > New query > paste everything > Run.
--  It is safe to run again later.
-- =====================================================================

-- The one place that says who the owner is
create or replace function public.owner_email() returns text
language sql immutable as $$ select 'YOUR_EMAIL_HERE'::text $$;

-- Table holding the published site settings (one row called "main")
create table if not exists public.site_config (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_config enable row level security;

drop policy if exists "site_config read" on public.site_config;
drop policy if exists "site_config owner insert" on public.site_config;
drop policy if exists "site_config owner update" on public.site_config;
create policy "site_config read" on public.site_config for select using (true);                    -- everyone can read
create policy "site_config owner insert" on public.site_config for insert to authenticated
  with check ((auth.jwt() ->> 'email') = public.owner_email());                                    -- only you can write
create policy "site_config owner update" on public.site_config for update to authenticated
  using ((auth.jwt() ->> 'email') = public.owner_email())
  with check ((auth.jwt() ->> 'email') = public.owner_email());

-- Public storage bucket for the pictures you upload from the control panel
insert into storage.buckets (id, name, public) values ('site-images', 'site-images', true)
on conflict (id) do update set public = true;

drop policy if exists "site-images read" on storage.objects;
drop policy if exists "site-images owner insert" on storage.objects;
drop policy if exists "site-images owner update" on storage.objects;
drop policy if exists "site-images owner delete" on storage.objects;
create policy "site-images read" on storage.objects for select using (bucket_id = 'site-images');
create policy "site-images owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-images' and (auth.jwt() ->> 'email') = public.owner_email());
create policy "site-images owner update" on storage.objects for update to authenticated
  using (bucket_id = 'site-images' and (auth.jwt() ->> 'email') = public.owner_email());
create policy "site-images owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'site-images' and (auth.jwt() ->> 'email') = public.owner_email());
