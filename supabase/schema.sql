-- Wantswap database. Paste this whole file into Supabase > SQL Editor > New query > Run.

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade default auth.uid(),
  owner text not null,              -- trader name shown on the card
  name text not null,
  category text not null default '',
  value int not null default 0,     -- estimated real-world value in dollars
  descr text default '',
  wants_for text default '',
  notes text default '',
  photo text default '',            -- public URL in the photos bucket
  created_at timestamptz default now()
);

create table if not exists wants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade default auth.uid(),
  owner text not null,
  text text not null,
  category text not null default '',
  photo text default '',
  created_at timestamptz default now()
);

create table if not exists offers (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references items on delete cascade,
  item_name text not null,
  item_value int default 0,
  to_id uuid not null references auth.users on delete cascade,
  to_owner text not null,
  from_id uuid not null references auth.users on delete cascade default auth.uid(),
  from_owner text not null,
  offered_ids uuid[] not null default '{}',
  offered_names text[] not null default '{}',
  offered_value int default 0,
  note text default '',
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  decided_at timestamptz,
  created_at timestamptz default now()
);

alter table profiles enable row level security;
alter table items enable row level security;
alter table wants enable row level security;
alter table offers enable row level security;

-- Everyone signed in can see every profile, item and want (marketplace + middlemen).
create policy "read profiles" on profiles for select to authenticated using (true);
create policy "own profile" on profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "read items" on items for select to authenticated using (true);
create policy "own items" on items for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "read wants" on wants for select to authenticated using (true);
create policy "own wants" on wants for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
-- Offers: only the two people in the trade see it; sender creates it, receiver accepts or declines.
create policy "read my offers" on offers for select to authenticated using (auth.uid() in (to_id, from_id));
create policy "send offers" on offers for insert to authenticated with check (from_id = auth.uid());
create policy "answer offers" on offers for update to authenticated using (to_id = auth.uid());

-- Live updates in the app
alter publication supabase_realtime add table items, wants, offers;

-- Photo storage: public bucket, each person uploads into their own folder.
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict do nothing;
create policy "upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
