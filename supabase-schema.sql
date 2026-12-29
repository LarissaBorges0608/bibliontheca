-- ============================================================
-- ÍNDICE — Schema Supabase para Sincronização da Biblioteca
-- Cole este SQL em: Supabase Dashboard → SQL Editor → New Query → Run
-- ============================================================

create table if not exists public.library_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.library_snapshots enable row level security;

drop policy if exists "Usuario le apenas sua propria biblioteca" on public.library_snapshots;
create policy "Usuario le apenas sua propria biblioteca"
  on public.library_snapshots
  for select
  using (auth.uid() = user_id);

drop policy if exists "Usuario insere apenas sua propria biblioteca" on public.library_snapshots;
create policy "Usuario insere apenas sua propria biblioteca"
  on public.library_snapshots
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Usuario atualiza apenas sua propria biblioteca" on public.library_snapshots;
create policy "Usuario atualiza apenas sua propria biblioteca"
  on public.library_snapshots
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Usuario deleta apenas sua propria biblioteca" on public.library_snapshots;
create policy "Usuario deleta apenas sua propria biblioteca"
  on public.library_snapshots
  for delete
  using (auth.uid() = user_id);
