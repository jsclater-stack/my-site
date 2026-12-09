-- One-row table: your own capstone problem, your service's answer, and the
-- chart summary the report draws. Run once in the Supabase SQL Editor.

create table if not exists public.capstone_latest (
  id int primary key default 1,
  problem jsonb not null,
  answer jsonb not null,
  summary jsonb not null,
  updated_at timestamptz not null default now(),
  constraint capstone_latest_singleton check (id = 1)
);

alter table public.capstone_latest enable row level security;

drop policy if exists "anyone can read" on public.capstone_latest;
drop policy if exists "anyone can insert" on public.capstone_latest;
drop policy if exists "anyone can update" on public.capstone_latest;

create policy "anyone can read" on public.capstone_latest
  for select using (true);
create policy "anyone can insert" on public.capstone_latest
  for insert with check (true);
create policy "anyone can update" on public.capstone_latest
  for update using (true);

-- The grant: the policies say which rows; the grant lets the "anon" role
-- (the publishable key) use the table at all. Without it, saving fails with
-- "permission denied for table capstone_latest".
grant select, insert, update on public.capstone_latest to anon;
