-- KEEL — run storage
--
-- One row per run. The whole world lives in `state` as jsonb: tens of records,
-- read-modify-write once per cycle. A normalised schema would cost migrations
-- and buy nothing at this size, and the shape is genuinely one document.
--
-- The scalar columns are duplicated out of the jsonb purely so the run list can
-- be queried and sorted without loading every state blob.

create table if not exists public.runs (
  id            uuid primary key,
  scenario      text        not null,
  seed          integer     not null,
  status        text        not null default 'running',
  cycle         integer     not null default 0,
  -- Set once auth is added; null until then.
  user_id       uuid        references auth.users(id) on delete cascade,
  state         jsonb       not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists runs_created_at_idx on public.runs (created_at desc);
create index if not exists runs_user_id_idx    on public.runs (user_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists runs_touch_updated_at on public.runs;
create trigger runs_touch_updated_at
  before update on public.runs
  for each row execute function public.touch_updated_at();

alter table public.runs enable row level security;

-- ── Access ──────────────────────────────────────────────────────────────────
-- The app authenticates with the publishable (anon) key and there is no login
-- yet, so anon needs full access to make this work at all.
--
-- This is open by design for now: anyone with the URL can read and write any
-- run. That is acceptable for a demo and is NOT acceptable once real supplier
-- data or mail credentials are stored. When auth lands, drop these two policies
-- and use the owner policy underneath instead.

drop policy if exists "demo: anon full access" on public.runs;
create policy "demo: anon full access"
  on public.runs for all
  to anon
  using (true)
  with check (true);

drop policy if exists "demo: authenticated full access" on public.runs;
create policy "demo: authenticated full access"
  on public.runs for all
  to authenticated
  using (true)
  with check (true);

-- Enable this and delete the two above once sign-in exists:
--
-- create policy "owner reads and writes own runs"
--   on public.runs for all
--   to authenticated
--   using (auth.uid() = user_id)
--   with check (auth.uid() = user_id);
