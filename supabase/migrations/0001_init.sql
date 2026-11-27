-- FitCounter: schema inicial
-- Rode no SQL Editor do Supabase (ou `supabase db push`).

-- Perfil + metas -------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  sex text not null check (sex in ('male', 'female')),
  birth_date date not null,
  height_cm numeric(5, 1) not null check (height_cm between 80 and 260),
  weight_kg numeric(5, 1) not null check (weight_kg between 25 and 400),
  activity_level text not null
    check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  goal text not null check (goal in ('lose', 'maintain', 'gain')),
  timezone text not null default 'America/Sao_Paulo',
  kcal_target integer not null,
  protein_target_g integer not null,
  carbs_target_g integer not null,
  fat_target_g integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Refeições -------------------------------------------------------------------
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_on date not null,
  meal_type text not null
    check (meal_type in ('breakfast', 'lunch', 'snack', 'dinner')),
  photo_path text,
  description text,
  created_at timestamptz not null default now()
);
create index meals_user_day_idx on public.meals (user_id, eaten_on);

create table public.meal_items (
  id uuid primary key default gen_random_uuid(),
  meal_id uuid not null references public.meals (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  portion_g numeric(7, 1) not null default 0,
  kcal numeric(7, 1) not null default 0,
  protein_g numeric(6, 1) not null default 0,
  carbs_g numeric(6, 1) not null default 0,
  fat_g numeric(6, 1) not null default 0,
  position smallint not null default 0
);
create index meal_items_meal_idx on public.meal_items (meal_id);

-- Peso ------------------------------------------------------------------------
create table public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  logged_on date not null,
  weight_kg numeric(5, 1) not null check (weight_kg between 25 and 400),
  unique (user_id, logged_on)
);

-- Totais diários (respeita o RLS de quem consulta) ----------------------------
create view public.daily_totals with (security_invoker = true) as
select
  m.user_id,
  m.eaten_on,
  coalesce(sum(i.kcal), 0)::float8 as kcal,
  coalesce(sum(i.protein_g), 0)::float8 as protein_g,
  coalesce(sum(i.carbs_g), 0)::float8 as carbs_g,
  coalesce(sum(i.fat_g), 0)::float8 as fat_g
from public.meals m
left join public.meal_items i on i.meal_id = m.id
group by m.user_id, m.eaten_on;

-- Row Level Security ----------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.meals enable row level security;
alter table public.meal_items enable row level security;
alter table public.weight_logs enable row level security;

create policy "own profile" on public.profiles
  for all using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "own meals" on public.meals
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "own meal items" on public.meal_items
  for all using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.meals m where m.id = meal_id and m.user_id = (select auth.uid()))
  );

create policy "own weight logs" on public.weight_logs
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Storage: fotos em meal-photos/<user_id>/<arquivo> ---------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-photos', 'meal-photos', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "read own photos" on storage.objects
  for select using (
    bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "upload own photos" on storage.objects
  for insert with check (
    bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "delete own photos" on storage.objects
  for delete using (
    bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
