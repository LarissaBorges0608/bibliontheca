-- ============================================================
-- ÍNDICE — Schema Relacional Completo para Supabase
-- Tabelas:
--   1. public.books               (Estante Física, PDFs, EPUBs, Kindle e Audiolivros)
--   2. public.authors             (Autores, foto, país/Mapa-Múndi, bio e ordem do universo)
--   3. public.loans               (Controle de empréstimos)
--   4. public.annual_goals        (Metas anuais, recorrentes e histórico de ciclos)
--   5. public.literary_challenges (Desafios literários por ano, contínuos, personalizados e banco)
--   6. public.bingo_boards        (Cartelas do Bingo Literário 5x5 por ano/ciclo)
--   7. public.library_extras      (Sagas, coleções, lançamentos, parceiros e preferências)
--   8. public.sync_tokens         (Tokens pessoais SHA-256 para integração com o app Estante)
--   9. public.reading_sessions    (Histórico de múltiplas leituras e releituras por livro)
--  10. public.custom_shelves      (Sub-coleções / Prateleiras personalizadas independentes das Sagas)
--
-- Cole no Supabase Dashboard → SQL Editor → New Query → Run
-- ============================================================

-- Função auxiliar de timestamp automático
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- 1. LIVROS (separação clara entre Físicos, PDF, EPUB, Kindle e Audiolivro)
-- ============================================================
create table if not exists public.books (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  title text not null default '',
  author text not null default '',
  publisher text not null default '',
  year integer,
  isbn text not null default '',
  pages integer not null default 0,
  cover_url text not null default '',
  spine_color text not null default '#4a3a2c',
  status text not null default 'unread',
  -- Separação de acervos e formatos
  shelf_space text not null default 'physical', -- 'physical' | 'digital' | 'both' | 'wishlist' | 'former'
  formats text[] not null default '{}',
  has_physical boolean not null default false,
  has_pdf boolean not null default false,
  has_epub boolean not null default false,
  has_kindle boolean not null default false,
  has_audiobook boolean not null default false,
  custom_format text not null default '',
  location text not null default '',
  audio_duration text not null default '',
  -- Classificação e séries
  genre text not null default '',
  tags text[] not null default '{}',
  language text not null default 'Português',
  origin text not null default 'international',
  country text not null default '',
  series_name text not null default '',
  series_type text not null default 'standalone',
  volume_number numeric,
  collections text[] not null default '{}',
  -- Avaliação, aquisição e leitura conjunta
  favorite boolean not null default false,
  rating numeric not null default 0,
  special_edition boolean not null default false,
  acquisition_date text not null default '',
  acquisition_source text not null default '',
  acquisition_source_detail text not null default '',
  acquisition_condition text not null default '',
  gifted_by text not null default '',
  price numeric,
  read_date text not null default '',
  reading_mode text not null default 'individual',
  reading_partners text[] not null default '{}',
  notes text not null default '',
  manual_order integer not null default 0,
  extra_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_books_user_space on public.books (user_id, shelf_space);
create index if not exists idx_books_user_status on public.books (user_id, status);
create index if not exists idx_books_user_formats on public.books (user_id, has_physical, has_pdf, has_kindle, has_audiobook);

drop trigger if exists trg_books_updated_at on public.books;
create trigger trg_books_updated_at
  before update on public.books
  for each row execute function public.set_updated_at();

-- ============================================================
-- 2. AUTORES (perfis, fotos, países do Mapa-Múndi e ordem do universo)
-- ============================================================
create table if not exists public.authors (
  user_id uuid not null references auth.users(id) on delete cascade,
  author_key text not null,
  name text not null default '',
  photo_url text not null default '',
  country text not null default '',
  bio text not null default '',
  links text not null default '',
  favorite boolean not null default false,
  extra_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, author_key)
);

create index if not exists idx_authors_user_country on public.authors (user_id, country);

drop trigger if exists trg_authors_updated_at on public.authors;
create trigger trg_authors_updated_at
  before update on public.authors
  for each row execute function public.set_updated_at();

-- ============================================================
-- 3. EMPRÉSTIMOS
-- ============================================================
create table if not exists public.loans (
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null,
  book_title text not null default '',
  borrower_name text not null default '',
  lent_date text not null default '',
  returned_date text not null default '',
  status text not null default 'active', -- 'active' | 'returned'
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create index if not exists idx_loans_user_status on public.loans (user_id, status);

drop trigger if exists trg_loans_updated_at on public.loans;
create trigger trg_loans_updated_at
  before update on public.loans
  for each row execute function public.set_updated_at();

-- ============================================================
-- 4. METAS ANUAIS E POR PERÍODO
-- ============================================================
create table if not exists public.annual_goals (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  title text not null default '',
  duration_type text not null default 'recurring_annual',
  period_type text not null default 'current_year',
  start_date text not null default '',
  deadline_date text not null default '',
  duration_value integer,
  duration_unit text not null default 'days',
  target_books integer not null default 12,
  target_pages integer not null default 0,
  auto_count_period boolean not null default true,
  linked_book_ids text[] not null default '{}',
  last_cycle_key text not null default '',
  cycle_history jsonb not null default '[]'::jsonb,
  extra_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

drop trigger if exists trg_annual_goals_updated_at on public.annual_goals;
create trigger trg_annual_goals_updated_at
  before update on public.annual_goals
  for each row execute function public.set_updated_at();

-- ============================================================
-- 5. DESAFIOS LITERÁRIOS (anuais, contínuos, personalizados e banco de 1 livro)
-- ============================================================
create table if not exists public.literary_challenges (
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_key text not null, -- ex.: 'yearly:2026', 'continuous:slots', 'config:global', 'bank:state', 'custom:<id>'
  challenge_type text not null default 'yearly', -- 'yearly' | 'continuous' | 'config' | 'bank' | 'custom'
  cycle_year integer,
  is_annual boolean not null default true,
  title text not null default '',
  progress_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, challenge_key)
);

create index if not exists idx_challenges_user_type_year on public.literary_challenges (user_id, challenge_type, cycle_year);

drop trigger if exists trg_literary_challenges_updated_at on public.literary_challenges;
create trigger trg_literary_challenges_updated_at
  before update on public.literary_challenges
  for each row execute function public.set_updated_at();

-- ============================================================
-- 6. BINGO LITERÁRIO 5x5 (por ano/ciclo + contínuo = 0)
-- ============================================================
create table if not exists public.bingo_boards (
  user_id uuid not null references auth.users(id) on delete cascade,
  cycle_year integer not null default 0, -- 0 = modo contínuo; 2026, 2027... = ciclo anual
  is_annual boolean not null default true,
  cells jsonb not null default '[]'::jsonb,
  stamped_count integer not null default 0,
  completed_lines integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, cycle_year)
);

drop trigger if exists trg_bingo_boards_updated_at on public.bingo_boards;
create trigger trg_bingo_boards_updated_at
  before update on public.bingo_boards
  for each row execute function public.set_updated_at();

-- ============================================================
-- 7. METADADOS EXTRAS (sagas/séries incl. readingStatus, coleções, lançamentos, parceiros e preferências)
--    Cada entrada em series_meta (jsonb) armazena o status da saga em "readingStatus":
--    'not_started' (Não iniciada) | 'in_progress' (Em andamento) | 'completed' (Finalizada) | 'abandoned' (Abandonada)
-- ============================================================
create table if not exists public.library_extras (
  user_id uuid primary key references auth.users(id) on delete cascade,
  series_meta jsonb not null default '{}'::jsonb,
  collections jsonb not null default '[]'::jsonb,
  upcoming_releases jsonb not null default '[]'::jsonb,
  reading_partners jsonb not null default '[]'::jsonb,
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_library_extras_updated_at on public.library_extras;
create trigger trg_library_extras_updated_at
  before update on public.library_extras
  for each row execute function public.set_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY (RLS) — Cada usuário acessa apenas seus próprios dados
-- ============================================================
alter table public.books enable row level security;
alter table public.authors enable row level security;
alter table public.loans enable row level security;
alter table public.annual_goals enable row level security;
alter table public.literary_challenges enable row level security;
alter table public.bingo_boards enable row level security;
alter table public.library_extras enable row level security;

-- Políticas para books
drop policy if exists "books_owner_all" on public.books;
create policy "books_owner_all" on public.books
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Políticas para authors
drop policy if exists "authors_owner_all" on public.authors;
create policy "authors_owner_all" on public.authors
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Políticas para loans
drop policy if exists "loans_owner_all" on public.loans;
create policy "loans_owner_all" on public.loans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Políticas para annual_goals
drop policy if exists "annual_goals_owner_all" on public.annual_goals;
create policy "annual_goals_owner_all" on public.annual_goals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Políticas para literary_challenges
drop policy if exists "literary_challenges_owner_all" on public.literary_challenges;
create policy "literary_challenges_owner_all" on public.literary_challenges
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Políticas para bingo_boards
drop policy if exists "bingo_boards_owner_all" on public.bingo_boards;
create policy "bingo_boards_owner_all" on public.bingo_boards
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Políticas para library_extras
drop policy if exists "library_extras_owner_all" on public.library_extras;
create policy "library_extras_owner_all" on public.library_extras
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- 8. TOKENS DE SINCRONIZAÇÃO EXTERNA (ex.: App Estante de José Carlos)
-- ============================================================
create table if not exists public.sync_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'App Estante',
  token_hash text not null unique,
  token_preview text not null default '',
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_sync_tokens_user on public.sync_tokens (user_id);

alter table public.sync_tokens enable row level security;

drop policy if exists "sync_tokens_owner_select" on public.sync_tokens;
create policy "sync_tokens_owner_select" on public.sync_tokens
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "sync_tokens_owner_insert" on public.sync_tokens;
create policy "sync_tokens_owner_insert" on public.sync_tokens
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "sync_tokens_owner_delete" on public.sync_tokens;
create policy "sync_tokens_owner_delete" on public.sync_tokens
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Realtime na tabela books para sincronização automática ao vivo
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'books'
  ) then
    alter publication supabase_realtime add table public.books;
  end if;
end;
$$;

-- ============================================================
-- 9. HISTÓRICO DE RELEITURAS (múltiplas leituras por livro)
-- ============================================================
create table if not exists public.reading_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  book_id text not null,
  start_date text not null default '',
  end_date text not null default '',
  format text not null default 'physical', -- 'physical' | 'ebook' | 'audiobook'
  rating numeric not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_reading_sessions_user_book on public.reading_sessions (user_id, book_id);
create index if not exists idx_reading_sessions_user_end on public.reading_sessions (user_id, end_date);

drop trigger if exists trg_reading_sessions_updated_at on public.reading_sessions;
create trigger trg_reading_sessions_updated_at
  before update on public.reading_sessions
  for each row execute function public.set_updated_at();

alter table public.reading_sessions enable row level security;

drop policy if exists "reading_sessions_owner_select" on public.reading_sessions;
create policy "reading_sessions_owner_select" on public.reading_sessions
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "reading_sessions_owner_insert" on public.reading_sessions;
create policy "reading_sessions_owner_insert" on public.reading_sessions
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "reading_sessions_owner_update" on public.reading_sessions;
create policy "reading_sessions_owner_update" on public.reading_sessions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "reading_sessions_owner_delete" on public.reading_sessions;
create policy "reading_sessions_owner_delete" on public.reading_sessions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ============================================================
-- 10. PRATELEIRAS PERSONALIZADAS / SUB-COLEÇÕES LIVRES
-- ============================================================
create table if not exists public.custom_shelves (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null default '',
  description text not null default '',
  book_ids text[] not null default '{}',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_custom_shelves_user_order on public.custom_shelves (user_id, sort_order);

drop trigger if exists trg_custom_shelves_updated_at on public.custom_shelves;
create trigger trg_custom_shelves_updated_at
  before update on public.custom_shelves
  for each row execute function public.set_updated_at();

alter table public.custom_shelves enable row level security;

drop policy if exists "custom_shelves_owner_select" on public.custom_shelves;
create policy "custom_shelves_owner_select" on public.custom_shelves
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "custom_shelves_owner_insert" on public.custom_shelves;
create policy "custom_shelves_owner_insert" on public.custom_shelves
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "custom_shelves_owner_update" on public.custom_shelves;
create policy "custom_shelves_owner_update" on public.custom_shelves
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "custom_shelves_owner_delete" on public.custom_shelves;
create policy "custom_shelves_owner_delete" on public.custom_shelves
  for delete to authenticated using ((select auth.uid()) = user_id);
