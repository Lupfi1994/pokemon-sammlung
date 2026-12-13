-- Sammlung: Positionen, eigene Sammlungen, Einstellungen (je Benutzer, per RLS geschützt)
create table if not exists public.items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('card', 'sealed')),
  tcg_id text,
  id_product integer,
  name text not null,
  set_name text not null default '',
  number text,
  rarity text,
  language text not null default 'de',
  condition text,
  grading text,
  grade numeric,
  qty integer not null default 1 check (qty > 0),
  purchase_price numeric,
  purchase_date date,
  sold_price numeric,
  sold_date date,
  notes text,
  photo text,
  created_at timestamptz not null default now()
);
create index if not exists items_user on public.items (user_id);

create table if not exists public.collections (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  item_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null default '{}'::jsonb
);

alter table public.items enable row level security;
alter table public.collections enable row level security;
alter table public.settings enable row level security;

create policy "eigene Positionen" on public.items for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "eigene Sammlungen" on public.collections for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "eigene Einstellungen" on public.settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.items, public.collections, public.settings to authenticated;
revoke all on public.items, public.collections, public.settings from anon;

-- Speicher: eigene Fotos (privat) + Preisarchiv (öffentlich lesbar, Marktdaten)
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('archive', 'archive', true) on conflict (id) do nothing;

create policy "eigene Fotos lesen" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "eigene Fotos hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "eigene Fotos löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
