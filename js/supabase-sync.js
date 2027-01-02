/* ============================================================
   ÍNDICE — Sincronização Relacional em Nuvem com Supabase
   Persiste em 7 tabelas dedicadas (com RLS por auth.uid()):
   books | authors | loans | annual_goals | literary_challenges | bingo_boards | library_extras
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.SupabaseSync = (function () {
  const CLOUD_META_KEY = 'bibliotheca_v1_cloud_meta';
  let client = null;
  let currentUser = null;
  let autoSyncTimer = null;
  let pushInFlight = false;
  let lastLocalPushAt = 0;
  let realtimeChannel = null;
  let queuedPushSnapshot = null;
  let queuedPushResolvers = [];
  let syncStatus = 'idle'; // 'idle' | 'syncing' | 'synced' | 'error'
  let lastErrorMessage = '';
  const statusListeners = [];
  const PAGE_SIZE = 1000;
  const UPSERT_CHUNK_SIZE = 200;
  const DELETE_CHUNK_SIZE = 150;

  const BINGO_LINES = [
    [0, 1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [15, 16, 17, 18, 19], [20, 21, 22, 23, 24],
    [0, 5, 10, 15, 20], [1, 6, 11, 16, 21], [2, 7, 12, 17, 22], [3, 8, 13, 18, 23], [4, 9, 14, 19, 24],
    [0, 6, 12, 18, 24], [4, 8, 12, 16, 20]
  ];

  const SCHEMA_SQL = `-- Execute no Supabase Dashboard → SQL Editor → New Query → Run
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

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
  shelf_space text not null default 'physical',
  formats text[] not null default '{}',
  has_physical boolean not null default false,
  has_pdf boolean not null default false,
  has_epub boolean not null default false,
  has_kindle boolean not null default false,
  has_audiobook boolean not null default false,
  custom_format text not null default '',
  location text not null default '',
  audio_duration text not null default '',
  genre text not null default '',
  tags text[] not null default '{}',
  language text not null default 'Português',
  origin text not null default 'international',
  country text not null default '',
  series_name text not null default '',
  series_type text not null default 'standalone',
  volume_number numeric,
  collections text[] not null default '{}',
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
create trigger trg_books_updated_at before update on public.books for each row execute function public.set_updated_at();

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
create trigger trg_authors_updated_at before update on public.authors for each row execute function public.set_updated_at();

create table if not exists public.loans (
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null,
  book_title text not null default '',
  borrower_name text not null default '',
  lent_date text not null default '',
  returned_date text not null default '',
  status text not null default 'active',
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create index if not exists idx_loans_user_status on public.loans (user_id, status);
drop trigger if exists trg_loans_updated_at on public.loans;
create trigger trg_loans_updated_at before update on public.loans for each row execute function public.set_updated_at();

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
create trigger trg_annual_goals_updated_at before update on public.annual_goals for each row execute function public.set_updated_at();

create table if not exists public.literary_challenges (
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_key text not null,
  challenge_type text not null default 'yearly',
  cycle_year integer,
  is_annual boolean not null default true,
  title text not null default '',
  progress_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, challenge_key)
);

create index if not exists idx_challenges_user_type_year on public.literary_challenges (user_id, challenge_type, cycle_year);
drop trigger if exists trg_literary_challenges_updated_at on public.literary_challenges;
create trigger trg_literary_challenges_updated_at before update on public.literary_challenges for each row execute function public.set_updated_at();

create table if not exists public.bingo_boards (
  user_id uuid not null references auth.users(id) on delete cascade,
  cycle_year integer not null default 0,
  is_annual boolean not null default true,
  cells jsonb not null default '[]'::jsonb,
  stamped_count integer not null default 0,
  completed_lines integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, cycle_year)
);

drop trigger if exists trg_bingo_boards_updated_at on public.bingo_boards;
create trigger trg_bingo_boards_updated_at before update on public.bingo_boards for each row execute function public.set_updated_at();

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
create trigger trg_library_extras_updated_at before update on public.library_extras for each row execute function public.set_updated_at();

alter table public.books enable row level security;
alter table public.authors enable row level security;
alter table public.loans enable row level security;
alter table public.annual_goals enable row level security;
alter table public.literary_challenges enable row level security;
alter table public.bingo_boards enable row level security;
alter table public.library_extras enable row level security;

drop policy if exists "books_owner_all" on public.books;
create policy "books_owner_all" on public.books for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "authors_owner_all" on public.authors;
create policy "authors_owner_all" on public.authors for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "loans_owner_all" on public.loans;
create policy "loans_owner_all" on public.loans for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "annual_goals_owner_all" on public.annual_goals;
create policy "annual_goals_owner_all" on public.annual_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "literary_challenges_owner_all" on public.literary_challenges;
create policy "literary_challenges_owner_all" on public.literary_challenges for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "bingo_boards_owner_all" on public.bingo_boards;
create policy "bingo_boards_owner_all" on public.bingo_boards for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "library_extras_owner_all" on public.library_extras;
create policy "library_extras_owner_all" on public.library_extras for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 9. HISTÓRICO DE RELEITURAS (múltiplas sessões de leitura por livro)
create table if not exists public.reading_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  book_id text not null,
  start_date text default '',
  end_date text default '',
  format text default 'physical',
  rating numeric(3,1) default 0,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists idx_reading_sessions_user_book on public.reading_sessions (user_id, book_id);
create index if not exists idx_reading_sessions_user_end on public.reading_sessions (user_id, end_date);
drop trigger if exists trg_reading_sessions_updated_at on public.reading_sessions;
create trigger trg_reading_sessions_updated_at before update on public.reading_sessions for each row execute function public.set_updated_at();
alter table public.reading_sessions enable row level security;
drop policy if exists "reading_sessions_owner_select" on public.reading_sessions;
create policy "reading_sessions_owner_select" on public.reading_sessions for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "reading_sessions_owner_insert" on public.reading_sessions;
create policy "reading_sessions_owner_insert" on public.reading_sessions for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "reading_sessions_owner_update" on public.reading_sessions;
create policy "reading_sessions_owner_update" on public.reading_sessions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "reading_sessions_owner_delete" on public.reading_sessions;
create policy "reading_sessions_owner_delete" on public.reading_sessions for delete to authenticated using ((select auth.uid()) = user_id);

-- 10. PRATELEIRAS PERSONALIZADAS / SUB-COLEÇÕES LIVRES
create table if not exists public.custom_shelves (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  description text default '',
  book_ids text[] not null default '{}',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists idx_custom_shelves_user_order on public.custom_shelves (user_id, sort_order);
drop trigger if exists trg_custom_shelves_updated_at on public.custom_shelves;
create trigger trg_custom_shelves_updated_at before update on public.custom_shelves for each row execute function public.set_updated_at();
alter table public.custom_shelves enable row level security;
drop policy if exists "custom_shelves_owner_select" on public.custom_shelves;
create policy "custom_shelves_owner_select" on public.custom_shelves for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "custom_shelves_owner_insert" on public.custom_shelves;
create policy "custom_shelves_owner_insert" on public.custom_shelves for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "custom_shelves_owner_update" on public.custom_shelves;
create policy "custom_shelves_owner_update" on public.custom_shelves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "custom_shelves_owner_delete" on public.custom_shelves;
create policy "custom_shelves_owner_delete" on public.custom_shelves for delete to authenticated using ((select auth.uid()) = user_id);`;

  function notifyStatus(nextStatus, errMsg) {
    syncStatus = nextStatus || 'idle';
    lastErrorMessage = errMsg || '';
    statusListeners.forEach(fn => {
      try { fn({ status: syncStatus, error: lastErrorMessage, user: currentUser }); } catch { /* ignore */ }
    });
  }

  function onStatusChange(fn) {
    if (typeof fn === 'function') statusListeners.push(fn);
  }

  function getSyncStatus() {
    return { status: syncStatus, error: lastErrorMessage, user: currentUser };
  }

  function translateAuthError(rawMsg) {
    const msg = String(rawMsg || '');
    const low = msg.toLowerCase();
    if (low.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
    if (low.includes('email not confirmed')) return 'Confirme seu e-mail pelo link enviado na sua caixa de entrada antes de entrar.';
    if (low.includes('user already registered')) return 'Este e-mail já está cadastrado. Clique em "Entrar".';
    if (low.includes('password should be at least')) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (low.includes('invalid email') || low.includes('unable to validate email')) return 'Informe um endereço de e-mail válido.';
    if (low.includes('rate limit') || low.includes('too many requests')) return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
    if (low.includes('failed to fetch') || low.includes('network')) return 'Sem conexão com a internet. Seus dados continuam salvos localmente.';
    return msg || 'Não foi possível concluir a autenticação.';
  }

  function getConfig() {
    const cfg = window.LibApp.SupabaseConfig || {};
    const defaultTables = {
      books: 'books',
      authors: 'authors',
      loans: 'loans',
      goals: 'annual_goals',
      challenges: 'literary_challenges',
      bingo: 'bingo_boards',
      extras: 'library_extras',
      syncTokens: 'sync_tokens',
      readingSessions: 'reading_sessions',
      customShelves: 'custom_shelves'
    };
    const url = String(cfg.url || '').trim();
    return {
      url,
      anonKey: String(cfg.anonKey || '').trim(),
      estanteWebhookUrl: String(cfg.estanteWebhookUrl || (url ? `${url}/functions/v1/sync-estante` : '')).trim(),
      tables: { ...defaultTables, ...(cfg.tables || {}) }
    };
  }

  function getEstanteWebhookUrl() {
    return getConfig().estanteWebhookUrl;
  }

  function isConfigured() {
    const cfg = getConfig();
    return Boolean(cfg.url && cfg.anonKey);
  }

  function getClient() {
    if (client) return client;
    const cfg = getConfig();
    if (!cfg.url || !cfg.anonKey) return null;
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      client = window.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
      return client;
    }
    return null;
  }

  function loadCloudMeta() {
    try {
      const raw = localStorage.getItem(CLOUD_META_KEY);
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch {
      return {};
    }
  }

  function saveCloudMeta(patch) {
    try {
      const next = { ...loadCloudMeta(), ...patch };
      localStorage.setItem(CLOUD_META_KEY, JSON.stringify(next));
      return next;
    } catch {
      return {};
    }
  }

  async function initSession(onAuthChange) {
    const sb = getClient();
    if (!sb) return null;
    try {
      const { data } = await sb.auth.getSession();
      currentUser = (data && data.session && data.session.user) || null;
      sb.auth.onAuthStateChange((_event, session) => {
        currentUser = (session && session.user) || null;
        if (!currentUser) notifyStatus('idle', '');
        if (typeof onAuthChange === 'function') onAuthChange(currentUser);
      });
      return currentUser;
    } catch {
      return null;
    }
  }

  function getUser() {
    return currentUser;
  }

  async function signIn(email, password) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Cliente Supabase indisponível.' };
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return { ok: false, error: translateAuthError(error.message) };
      currentUser = (data && data.user) || null;
      notifyStatus('idle', '');
      return { ok: true, user: currentUser };
    } catch (err) {
      return { ok: false, error: translateAuthError(err && err.message ? err.message : err) };
    }
  }

  async function signUp(email, password) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Cliente Supabase indisponível.' };
    try {
      const { data, error } = await sb.auth.signUp({ email: email.trim(), password });
      if (error) return { ok: false, error: translateAuthError(error.message) };
      currentUser = (data && data.session && data.session.user) || null;
      const needsEmailConfirm = Boolean(data && data.user && !data.session);
      notifyStatus('idle', '');
      return { ok: true, user: currentUser, needsEmailConfirm };
    } catch (err) {
      return { ok: false, error: translateAuthError(err && err.message ? err.message : err) };
    }
  }

  async function resetPassword(email) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Cliente Supabase indisponível.' };
    try {
      const redirectTo = (location.protocol === 'https:' || location.protocol === 'http:')
        ? `${location.origin}${location.pathname}`
        : undefined;
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), redirectTo ? { redirectTo } : undefined);
      if (error) return { ok: false, error: translateAuthError(error.message) };
      return { ok: true };
    } catch (err) {
      return { ok: false, error: translateAuthError(err && err.message ? err.message : err) };
    }
  }

  function cancelPendingSync() {
    if (autoSyncTimer) {
      clearTimeout(autoSyncTimer);
      autoSyncTimer = null;
    }
    queuedPushSnapshot = null;
    if (queuedPushResolvers.length > 0) {
      const resolvers = queuedPushResolvers;
      queuedPushResolvers = [];
      resolvers.forEach(resolve => resolve({ ok: false, cancelled: true, error: 'Sincronização cancelada.' }));
    }
  }

  async function signOut() {
    cancelPendingSync();
    unsubscribeFromRemoteBooks();
    const sb = getClient();
    if (!sb) return { ok: true };
    try {
      await sb.auth.signOut();
      currentUser = null;
      notifyStatus('idle', '');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: translateAuthError(err && err.message ? err.message : err) };
    }
  }

  function isMissingTableError(error) {
    if (!error) return false;
    const msg = String(error.message || '') + ' ' + String(error.code || '');
    return msg.includes('42P01') || msg.includes('PGRST205') || msg.toLowerCase().includes('does not exist') || msg.toLowerCase().includes('could not find the table');
  }

  // ---- Serialização Relacional (App State → 7 Tabelas do Supabase) ----
  function computeBingoMetrics(cells) {
    const list = Array.isArray(cells) ? cells : [];
    const stampedFlags = list.map(c => Boolean(c && (c.stamped || c.bookId)));
    const stampedCount = stampedFlags.filter(Boolean).length;
    let completedLines = 0;
    if (stampedFlags.length === 25) {
      BINGO_LINES.forEach(line => {
        if (line.every(idx => stampedFlags[idx])) completedLines++;
      });
    }
    return { stampedCount, completedLines };
  }

  function bookToRow(b, userId, idx) {
    const fmts = Array.isArray(b.formats) ? b.formats.filter(Boolean) : [];
    const hasPhysical = fmts.some(f => f === 'physical' || String(f).startsWith('physical_'));
    const hasPdf = fmts.includes('digital_pdf');
    const hasEpub = fmts.includes('digital_epub') || fmts.includes('ebook');
    const hasKindle = fmts.includes('digital_kindle') || fmts.includes('ebook');
    const hasAudio = fmts.includes('audiobook');
    const hasBorrowed = fmts.includes('borrowed');
    const hasAnyDigital = hasPdf || hasEpub || hasKindle || hasAudio || fmts.includes('other');

    let shelfSpace = 'physical';
    if (b.status === 'wishlist') shelfSpace = 'wishlist';
    else if (b.status === 'someday') shelfSpace = 'someday';
    else if (hasPhysical && hasAnyDigital) shelfSpace = 'both';
    else if (hasPhysical) shelfSpace = 'physical';
    else if (hasAnyDigital) shelfSpace = 'digital';
    else if (hasBorrowed) shelfSpace = 'borrowed';

    const extraData = {
      amazonUrl: b.amazonUrl || '',
      synopsis: b.synopsis || '',
      loanedTo: b.loanedTo || '',
      loanedDate: b.loanedDate || '',
      borrowedFrom: b.borrowedFrom || '',
      audioListened: b.audioListened || '',
      audioNarrator: b.audioNarrator || '',
      audioPlatform: b.audioPlatform || '',
      wishlistPriority: b.wishlistPriority || 'no_rush',
      wishlistDesiredFormat: b.wishlistDesiredFormat || '',
      somedayPriority: b.somedayPriority || 'someday',
      forDeclutter: Boolean(b.forDeclutter),
      declutterType: b.declutterType || 'sale',
      declutterPrice: b.declutterPrice ?? '',
      declutterReservedTrade: Boolean(b.declutterReservedTrade ?? b.declutterTradeReserved),
      seriesTotalVolumes: b.seriesTotalVolumes ?? b.seriesTotal ?? '',
      readingOrder: b.readingOrder ?? '',
      publicationOrder: b.publicationOrder ?? '',
      recommendedOrder: b.recommendedOrder ?? '',
      isSeriesExtra: Boolean(b.isSeriesExtra),
      extraLabel: b.extraLabel || '',
      universe: b.universe || '',
      acquisitionSourceOther: b.acquisitionSourceOther || b.acquisitionSourceDetail || '',
      giftFrom: b.giftFrom || b.giftedBy || '',
      tradeDetails: b.tradeDetails || '',
      arrivalCondition: b.arrivalCondition || b.acquisitionCondition || '',
      purchaseLocation: b.purchaseLocation || '',
      autographed: Boolean(b.autographed),
      readingSessions: Array.isArray(b.readingSessions) ? b.readingSessions : [],
      createdAt: b.createdAt || ''
    };

    return {
      user_id: userId,
      id: String(b.id),
      title: String(b.title || ''),
      author: String(b.author || ''),
      publisher: String(b.publisher || ''),
      year: b.year !== '' && b.year != null && Number.isFinite(Number(b.year)) ? Number(b.year) : null,
      isbn: String(b.isbn || ''),
      pages: Number(b.pages) || 0,
      cover_url: String(b.coverUrl || ''),
      spine_color: String(b.spineColor || '#4a3a2c'),
      status: String(b.status || 'unread'),
      shelf_space: shelfSpace,
      formats: fmts,
      has_physical: hasPhysical,
      has_pdf: hasPdf,
      has_epub: hasEpub,
      has_kindle: hasKindle,
      has_audiobook: hasAudio,
      custom_format: String(b.customFormat || ''),
      location: String(b.location || ''),
      audio_duration: String(b.audioDuration || ''),
      genre: String(b.genre || ''),
      tags: Array.isArray(b.tags) ? b.tags.filter(Boolean) : [],
      language: String(b.language || ''),
      origin: String(b.origin || ''),
      country: String(b.country || ''),
      series_name: String(b.seriesName || ''),
      series_type: String(b.seriesType || 'standalone'),
      volume_number: b.volumeNumber !== '' && b.volumeNumber != null && Number.isFinite(Number(b.volumeNumber)) ? Number(b.volumeNumber) : null,
      collections: Array.isArray(b.collections) ? b.collections.filter(Boolean) : [],
      favorite: Boolean(b.favorite),
      rating: Number(b.rating) || 0,
      special_edition: Boolean(b.specialEdition),
      acquisition_date: String(b.acquisitionDate || ''),
      acquisition_source: String(b.acquisitionSource || ''),
      acquisition_source_detail: String(b.acquisitionSourceOther || b.acquisitionSourceDetail || ''),
      acquisition_condition: String(b.arrivalCondition || b.acquisitionCondition || ''),
      gifted_by: String(b.giftFrom || b.giftedBy || ''),
      price: b.price !== '' && b.price != null && Number.isFinite(Number(b.price)) ? Number(b.price) : null,
      read_date: String(b.readDate || ''),
      reading_mode: String(b.readingMode || 'individual'),
      reading_partners: Array.isArray(b.readingPartners) ? b.readingPartners.filter(Boolean) : [],
      notes: String(b.notes || ''),
      manual_order: typeof b.manualOrder === 'number' ? b.manualOrder : idx,
      extra_data: extraData
    };
  }

  function rowToBook(r) {
    const ex = (r && r.extra_data && typeof r.extra_data === 'object') ? r.extra_data : {};
    const raw = {
      ...ex,
      id: r.id,
      title: r.title || '',
      author: r.author || '',
      publisher: r.publisher || '',
      year: r.year != null ? r.year : '',
      isbn: r.isbn || '',
      amazonUrl: ex.amazonUrl || '',
      synopsis: ex.synopsis || '',
      pages: Number(r.pages) || 0,
      coverUrl: r.cover_url || '',
      spineColor: r.spine_color || '#4a3a2c',
      status: r.status || 'unread',
      formats: Array.isArray(r.formats) ? r.formats : [],
      customFormat: r.custom_format || '',
      location: r.location || '',
      audioDuration: r.audio_duration || '',
      genre: r.genre || '',
      tags: Array.isArray(r.tags) ? r.tags : [],
      language: r.language || '',
      origin: r.origin || '',
      country: r.country || '',
      seriesName: r.series_name || '',
      seriesType: r.series_type || 'standalone',
      volumeNumber: r.volume_number != null ? Number(r.volume_number) : '',
      seriesTotalVolumes: ex.seriesTotalVolumes !== undefined && ex.seriesTotalVolumes !== '' ? ex.seriesTotalVolumes : (ex.seriesTotal ?? ''),
      collections: Array.isArray(r.collections) ? r.collections : [],
      favorite: Boolean(r.favorite),
      rating: Number(r.rating) || 0,
      specialEdition: Boolean(r.special_edition),
      acquisitionDate: r.acquisition_date || '',
      acquisitionSource: r.acquisition_source || '',
      acquisitionSourceOther: ex.acquisitionSourceOther || r.acquisition_source_detail || '',
      arrivalCondition: ex.arrivalCondition || r.acquisition_condition || '',
      giftFrom: ex.giftFrom || r.gifted_by || '',
      tradeDetails: ex.tradeDetails || '',
      purchaseLocation: ex.purchaseLocation || '',
      declutterReservedTrade: Boolean(ex.declutterReservedTrade ?? ex.declutterTradeReserved),
      borrowedFrom: ex.borrowedFrom || '',
      price: r.price != null ? Number(r.price) : '',
      readDate: r.read_date || '',
      readingMode: r.reading_mode || 'individual',
      readingPartners: Array.isArray(r.reading_partners) ? r.reading_partners : [],
      notes: r.notes || '',
      manualOrder: typeof r.manual_order === 'number' ? r.manual_order : 0
    };
    return window.LibApp.Models ? window.LibApp.Models.normalizeBook(raw) : raw;
  }

  function buildRelationalRows(snapshot, userId) {
    const d = (snapshot && snapshot.data) ? snapshot.data : (snapshot || {});
    const booksList = Array.isArray(d.books) ? d.books : [];
    const authorsObj = (d.authorsMeta && typeof d.authorsMeta === 'object') ? d.authorsMeta : {};
    const goalsList = Array.isArray(d.goals) ? d.goals : [];
    const ch = (d.challenges && typeof d.challenges === 'object') ? d.challenges : {};
    const bank = (d.challengeBank && typeof d.challengeBank === 'object') ? d.challengeBank : {};

    // 1. books
    const bookRows = booksList.map((b, idx) => bookToRow(b, userId, idx));

    // 2. authors
    const authorRows = Object.entries(authorsObj).map(([key, a]) => {
      const obj = a || {};
      const { name, photoUrl, country, bio, links, favorite, ...rest } = obj;
      return {
        user_id: userId,
        author_key: String(key),
        name: String(name || key),
        photo_url: String(photoUrl || ''),
        country: String(country || ''),
        bio: String(bio || ''),
        links: String(links || ''),
        favorite: Boolean(favorite),
        extra_data: rest || {}
      };
    });

    // 3. loans (derivado dos livros com status = 'loaned')
    const loanRows = booksList
      .filter(b => b.status === 'loaned')
      .map(b => ({
        user_id: userId,
        book_id: String(b.id),
        book_title: String(b.title || ''),
        borrower_name: String(b.loanedTo || ''),
        lent_date: String(b.loanedDate || ''),
        returned_date: '',
        status: 'active',
        notes: String(b.notes || '')
      }));

    // 4. annual_goals
    const goalRows = goalsList.map(g => {
      const {
        id, title, durationType, periodType, startDate, deadlineDate,
        durationValue, durationUnit, targetBooks, targetPages,
        autoCountPeriod, linkedBookIds, lastCycleKey, cycleHistory, ...rest
      } = g || {};
      return {
        user_id: userId,
        id: String(id),
        title: String(title || ''),
        duration_type: String(durationType || 'recurring_annual'),
        period_type: String(periodType || 'current_year'),
        start_date: String(startDate || ''),
        deadline_date: String(deadlineDate || ''),
        duration_value: durationValue != null && durationValue !== '' ? Number(durationValue) : null,
        duration_unit: String(durationUnit || 'days'),
        target_books: Number(targetBooks) || 1,
        target_pages: Number(targetPages) || 0,
        auto_count_period: autoCountPeriod !== false,
        linked_book_ids: Array.isArray(linkedBookIds) ? linkedBookIds.map(String) : [],
        last_cycle_key: String(lastCycleKey || ''),
        cycle_history: Array.isArray(cycleHistory) ? cycleHistory : [],
        extra_data: rest || {}
      };
    });

    // 5. literary_challenges (config + contínuo + ciclos anuais + banco de 1 livro + personalizados)
    const challengeRows = [
      {
        user_id: userId,
        challenge_key: 'config:global',
        challenge_type: 'config',
        cycle_year: null,
        is_annual: false,
        title: 'Configurações de Desafios',
        progress_data: {
          annualFlags: ch.annualFlags || {},
          presetConfig: ch.presetConfig || {}
        }
      },
      {
        user_id: userId,
        challenge_key: 'continuous:slots',
        challenge_type: 'continuous',
        cycle_year: null,
        is_annual: false,
        title: 'Desafios Contínuos',
        progress_data: {
          slotLinks: ch.slotLinks || {},
          presetLinks: ch.presetLinks || {}
        }
      },
      {
        user_id: userId,
        challenge_key: 'bank:state',
        challenge_type: 'bank',
        cycle_year: null,
        is_annual: false,
        title: 'Banco de Desafios de 1 Livro',
        progress_data: bank
      }
    ];

    const yearlyData = (ch.yearlyData && typeof ch.yearlyData === 'object') ? ch.yearlyData : {};
    Object.entries(yearlyData).forEach(([yKey, bucket]) => {
      const yNum = Number(yKey);
      if (!Number.isFinite(yNum)) return;
      challengeRows.push({
        user_id: userId,
        challenge_key: `yearly:${yNum}`,
        challenge_type: 'yearly',
        cycle_year: yNum,
        is_annual: true,
        title: `Ciclo Anual ${yNum}`,
        progress_data: {
          slotLinks: (bucket && bucket.slotLinks) || {},
          presetLinks: (bucket && bucket.presetLinks) || {}
        }
      });
    });

    const customList = Array.isArray(ch.custom) ? ch.custom : [];
    customList.forEach(item => {
      if (!item || !item.id) return;
      challengeRows.push({
        user_id: userId,
        challenge_key: `custom:${item.id}`,
        challenge_type: 'custom',
        cycle_year: null,
        is_annual: item.durationType === 'recurring_annual',
        title: String(item.title || 'Desafio Personalizado'),
        progress_data: item
      });
    });

    // 6. bingo_boards (contínuo = 0 + cada ano em yearlyData)
    const bingoRows = [];
    const bingoAnnual = ch.annualFlags ? ch.annualFlags.bingo !== false : true;
    if (Array.isArray(ch.bingo5x5) && ch.bingo5x5.length === 25) {
      const m = computeBingoMetrics(ch.bingo5x5);
      bingoRows.push({
        user_id: userId,
        cycle_year: 0,
        is_annual: false,
        cells: ch.bingo5x5,
        stamped_count: m.stampedCount,
        completed_lines: m.completedLines
      });
    }
    Object.entries(yearlyData).forEach(([yKey, bucket]) => {
      const yNum = Number(yKey);
      if (!Number.isFinite(yNum) || !bucket || !Array.isArray(bucket.bingo5x5) || bucket.bingo5x5.length !== 25) return;
      const m = computeBingoMetrics(bucket.bingo5x5);
      bingoRows.push({
        user_id: userId,
        cycle_year: yNum,
        is_annual: bingoAnnual,
        cells: bucket.bingo5x5,
        stamped_count: m.stampedCount,
        completed_lines: m.completedLines
      });
    });

    // 7. library_extras (inclui series_meta com readingStatus normalizado)
    const normalizedSeriesMeta = {};
    Object.entries(d.seriesMeta || {}).forEach(([k, val]) => {
      if (!val || typeof val !== 'object') return;
      const entry = { ...val };
      const validSt = window.LibApp.Models && window.LibApp.Models.normalizeSeriesReadingStatus
        ? window.LibApp.Models.normalizeSeriesReadingStatus(entry.readingStatus)
        : (['not_started', 'in_progress', 'completed', 'abandoned'].includes(entry.readingStatus) ? entry.readingStatus : '');
      if (validSt) {
        entry.readingStatus = validSt;
        entry.abandoned = validSt === 'abandoned';
      } else if (entry.abandoned) {
        entry.readingStatus = 'abandoned';
      }
      normalizedSeriesMeta[k] = entry;
    });
    const extrasRow = {
      user_id: userId,
      series_meta: normalizedSeriesMeta,
      collections: Array.isArray(d.collections) ? d.collections : [],
      upcoming_releases: Array.isArray(d.upcoming) ? d.upcoming : [],
      reading_partners: Array.isArray(d.readingPartners) ? d.readingPartners : [],
      prefs: d.prefs || {}
    };

    // 8. reading_sessions (histórico de releituras)
    const readingSessionRows = [];
    booksList.forEach(b => {
      if (!b || !b.id || !Array.isArray(b.readingSessions)) return;
      b.readingSessions.forEach(rs => {
        if (!rs || !rs.id) return;
        readingSessionRows.push({
          user_id: userId,
          id: String(rs.id),
          book_id: String(b.id),
          start_date: String(rs.startDate || ''),
          end_date: String(rs.endDate || ''),
          format: String(rs.format || 'physical'),
          rating: Number(rs.rating) || 0,
          notes: String(rs.notes || '')
        });
      });
    });

    // 9. custom_shelves (prateleiras personalizadas)
    const shelvesList = Array.isArray(d.customShelves) ? d.customShelves : [];
    const customShelfRows = shelvesList
      .filter(sh => sh && sh.id && sh.name)
      .map((sh, idx) => ({
        user_id: userId,
        id: String(sh.id),
        name: String(sh.name || ''),
        description: String(sh.description || ''),
        book_ids: Array.isArray(sh.bookIds) ? sh.bookIds.filter(Boolean).map(String) : [],
        sort_order: typeof sh.sortOrder === 'number' ? sh.sortOrder : idx
      }));

    return { bookRows, authorRows, loanRows, goalRows, challengeRows, bingoRows, extrasRow, readingSessionRows, customShelfRows };
  }

  function assembleSnapshotFromTables(tablesData) {
    const books = (tablesData.books || [])
      .map(rowToBook)
      .sort((a, b) => (a.manualOrder ?? 9999) - (b.manualOrder ?? 9999));

    // Garante sincronia de empréstimos da tabela loans de volta nos livros
    const activeLoansMap = new Map();
    (tablesData.loans || []).forEach(l => {
      if (l && l.status === 'active' && l.book_id) activeLoansMap.set(String(l.book_id), l);
    });
    books.forEach(b => {
      const loan = activeLoansMap.get(String(b.id));
      if (loan) {
        if (!b.loanedTo && loan.borrower_name) b.loanedTo = loan.borrower_name;
        if (!b.loanedDate && loan.lent_date) b.loanedDate = loan.lent_date;
      }
    });

    // Mescla histórico relacional de releituras (reading_sessions) de volta nos livros
    if (Array.isArray(tablesData.readingSessions) && tablesData.readingSessions.length > 0) {
      const sessionsByBook = new Map();
      tablesData.readingSessions.forEach(r => {
        if (!r || !r.book_id) return;
        const key = String(r.book_id);
        if (!sessionsByBook.has(key)) sessionsByBook.set(key, []);
        const norm = window.LibApp.Models && window.LibApp.Models.normalizeReadingSession
          ? window.LibApp.Models.normalizeReadingSession({
            id: r.id,
            startDate: r.start_date || '',
            endDate: r.end_date || '',
            format: r.format || 'physical',
            rating: Number(r.rating) || 0,
            notes: r.notes || ''
          })
          : {
            id: r.id,
            startDate: r.start_date || '',
            endDate: r.end_date || '',
            format: r.format || 'physical',
            rating: Number(r.rating) || 0,
            notes: r.notes || ''
          };
        sessionsByBook.get(key).push(norm);
      });
      books.forEach(b => {
        const list = sessionsByBook.get(String(b.id));
        if (list && list.length > 0) {
          b.readingSessions = window.LibApp.Models && window.LibApp.Models.sortReadingSessions
            ? window.LibApp.Models.sortReadingSessions(list)
            : list;
        }
      });
    }

    const customShelves = (tablesData.customShelves || [])
      .map((r, idx) => {
        const raw = {
          id: r.id,
          name: r.name || '',
          description: r.description || '',
          bookIds: Array.isArray(r.book_ids) ? r.book_ids.filter(Boolean).map(String) : [],
          sortOrder: typeof r.sort_order === 'number' ? r.sort_order : idx,
          createdAt: r.created_at || ''
        };
        return window.LibApp.Models && window.LibApp.Models.normalizeCustomShelf
          ? window.LibApp.Models.normalizeCustomShelf(raw, idx)
          : raw;
      })
      .filter(s => s.name)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    const authorsMeta = {};
    (tablesData.authors || []).forEach(a => {
      if (!a || !a.author_key) return;
      const ex = (a.extra_data && typeof a.extra_data === 'object') ? a.extra_data : {};
      authorsMeta[a.author_key] = {
        ...ex,
        name: a.name || a.author_key,
        photoUrl: a.photo_url || '',
        country: a.country || '',
        bio: a.bio || '',
        links: a.links || '',
        favorite: Boolean(a.favorite)
      };
    });

    const goals = (tablesData.goals || []).map(g => {
      const ex = (g.extra_data && typeof g.extra_data === 'object') ? g.extra_data : {};
      return {
        ...ex,
        id: g.id,
        title: g.title || '',
        durationType: g.duration_type || 'recurring_annual',
        periodType: g.period_type || 'current_year',
        startDate: g.start_date || '',
        deadlineDate: g.deadline_date || '',
        durationValue: g.duration_value != null ? Number(g.duration_value) : 30,
        durationUnit: g.duration_unit || 'days',
        targetBooks: Number(g.target_books) || 1,
        targetPages: Number(g.target_pages) || 0,
        autoCountPeriod: g.auto_count_period !== false,
        linkedBookIds: Array.isArray(g.linked_book_ids) ? g.linked_book_ids : [],
        lastCycleKey: g.last_cycle_key || '',
        cycleHistory: Array.isArray(g.cycle_history) ? g.cycle_history : []
      };
    });

    const challenges = {
      presetLinks: {},
      slotLinks: {},
      bingo5x5: null,
      annualFlags: {},
      yearlyData: {},
      presetConfig: {},
      custom: []
    };
    let challengeBank = window.LibApp.ChallengesBank ? window.LibApp.ChallengesBank.defaultState() : { customItems: [], progress: {}, pinnedIds: [] };

    (tablesData.challenges || []).forEach(row => {
      const pd = (row && row.progress_data && typeof row.progress_data === 'object') ? row.progress_data : {};
      if (row.challenge_type === 'config' || row.challenge_key === 'config:global') {
        challenges.annualFlags = pd.annualFlags || {};
        challenges.presetConfig = pd.presetConfig || {};
      } else if (row.challenge_type === 'continuous' || row.challenge_key === 'continuous:slots') {
        challenges.slotLinks = pd.slotLinks || {};
        challenges.presetLinks = pd.presetLinks || {};
      } else if (row.challenge_type === 'bank' || row.challenge_key === 'bank:state') {
        challengeBank = pd;
      } else if (row.challenge_type === 'yearly' && row.cycle_year != null) {
        const yKey = String(row.cycle_year);
        challenges.yearlyData[yKey] = {
          ...(challenges.yearlyData[yKey] || {}),
          slotLinks: pd.slotLinks || {},
          presetLinks: pd.presetLinks || {}
        };
      } else if (row.challenge_type === 'custom' && pd.id) {
        challenges.custom.push(pd);
      }
    });

    (tablesData.bingo || []).forEach(b => {
      if (!b || !Array.isArray(b.cells) || b.cells.length !== 25) return;
      if (Number(b.cycle_year) === 0) {
        challenges.bingo5x5 = b.cells;
      } else {
        const yKey = String(b.cycle_year);
        challenges.yearlyData[yKey] = {
          slotLinks: {},
          presetLinks: {},
          ...(challenges.yearlyData[yKey] || {}),
          bingo5x5: b.cells
        };
      }
    });

    const ex = tablesData.extras || {};
    const updatedCandidates = [
      ex.updated_at,
      ...(tablesData.books || []).map(x => x.updated_at),
      ...(tablesData.authors || []).map(x => x.updated_at),
      ...(tablesData.loans || []).map(x => x.updated_at),
      ...(tablesData.challenges || []).map(x => x.updated_at),
      ...(tablesData.bingo || []).map(x => x.updated_at),
      ...(tablesData.goals || []).map(x => x.updated_at),
      ...(tablesData.readingSessions || []).map(x => x.updated_at),
      ...(tablesData.customShelves || []).map(x => x.updated_at)
    ].filter(Boolean).sort();
    const latestUpdatedAt = updatedCandidates[updatedCandidates.length - 1] || new Date().toISOString();

    return {
      schemaVersion: 2,
      app: 'Bibliontheca',
      exportedAt: latestUpdatedAt,
      data: {
        books,
        prefs: ex.prefs || {},
        seriesMeta: ex.series_meta || {},
        collections: Array.isArray(ex.collections) ? ex.collections : [],
        customShelves,
        upcoming: Array.isArray(ex.upcoming_releases) ? ex.upcoming_releases : [],
        authorsMeta,
        goals,
        challenges,
        challengeBank,
        readingPartners: Array.isArray(ex.reading_partners) ? ex.reading_partners : []
      }
    };
  }

  async function fetchAllUserRows(sb, tableName, selectCols, userId) {
    const all = [];
    let from = 0;
    while (true) {
      let query = sb.from(tableName).select(selectCols).eq('user_id', userId);
      const supportsRange = typeof query.range === 'function';
      if (supportsRange) {
        query = query.range(from, from + PAGE_SIZE - 1);
      }
      const { data, error } = await query;
      if (error) return { data: null, error };
      const batch = Array.isArray(data) ? data : [];
      all.push(...batch);
      if (batch.length < PAGE_SIZE || !supportsRange) {
        break;
      }
      from += PAGE_SIZE;
    }
    return { data: all, error: null };
  }

  async function syncTableRows(sb, tableName, pkCol, rows, userId, onConflict) {
    for (let i = 0; i < rows.length; i += UPSERT_CHUNK_SIZE) {
      const chunk = rows.slice(i, i + UPSERT_CHUNK_SIZE);
      const { error: upErr } = await sb.from(tableName).upsert(chunk, { onConflict });
      if (upErr) return upErr;
    }

    // Remove registros excluídos localmente para manter a nuvem 100% espelhada
    const { data: existing, error: selErr } = await fetchAllUserRows(sb, tableName, pkCol, userId);
    if (selErr) return selErr;

    const keepSet = new Set(rows.map(r => String(r[pkCol])));
    const toDelete = (existing || []).map(r => r[pkCol]).filter(v => !keepSet.has(String(v)));
    for (let i = 0; i < toDelete.length; i += DELETE_CHUNK_SIZE) {
      const chunk = toDelete.slice(i, i + DELETE_CHUNK_SIZE);
      const { error: delErr } = await sb
        .from(tableName)
        .delete()
        .eq('user_id', userId)
        .in(pkCol, chunk);
      if (delErr) return delErr;
    }
    return null;
  }

  async function executePushSnapshot(snapshot) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Cliente Supabase indisponível.' };
    if (!currentUser) return { ok: false, error: 'Entre na sua conta para salvar na nuvem.' };

    const cfg = getConfig();
    const t = cfg.tables;
    const uid = currentUser.id;
    notifyStatus('syncing', '');

    try {
      const rows = buildRelationalRows(snapshot, uid);
      const errors = await Promise.all([
        syncTableRows(sb, t.books, 'id', rows.bookRows, uid, 'user_id,id'),
        syncTableRows(sb, t.authors, 'author_key', rows.authorRows, uid, 'user_id,author_key'),
        syncTableRows(sb, t.loans, 'book_id', rows.loanRows, uid, 'user_id,book_id'),
        syncTableRows(sb, t.goals, 'id', rows.goalRows, uid, 'user_id,id'),
        syncTableRows(sb, t.challenges, 'challenge_key', rows.challengeRows, uid, 'user_id,challenge_key'),
        syncTableRows(sb, t.bingo, 'cycle_year', rows.bingoRows, uid, 'user_id,cycle_year'),
        syncTableRows(sb, t.readingSessions, 'id', rows.readingSessionRows, uid, 'user_id,id'),
        syncTableRows(sb, t.customShelves, 'id', rows.customShelfRows, uid, 'user_id,id'),
        sb.from(t.extras).upsert(rows.extrasRow, { onConflict: 'user_id' }).then(r => r.error)
      ]);

      const firstErr = errors.find(Boolean);
      if (firstErr) {
        const missing = isMissingTableError(firstErr);
        notifyStatus('error', firstErr.message);
        return { ok: false, missingTable: missing, error: firstErr.message };
      }

      const nowIso = new Date().toISOString();
      lastLocalPushAt = Date.now();
      saveCloudMeta({ lastCloudSyncAt: nowIso, lastEmail: currentUser.email || '' });
      notifyStatus('synced', '');
      return { ok: true, updatedAt: nowIso };
    } catch (err) {
      const msg = translateAuthError(err && err.message ? err.message : err);
      notifyStatus('error', msg);
      return { ok: false, error: msg };
    }
  }

  async function pushSnapshot(snapshot) {
    if (pushInFlight) {
      queuedPushSnapshot = snapshot;
      return new Promise(resolve => {
        queuedPushResolvers.push(resolve);
      });
    }

    pushInFlight = true;
    try {
      const firstResult = await executePushSnapshot(snapshot);
      while (queuedPushSnapshot) {
        const nextSnap = queuedPushSnapshot;
        const nextResolvers = queuedPushResolvers;
        queuedPushSnapshot = null;
        queuedPushResolvers = [];
        const nextRes = await executePushSnapshot(nextSnap);
        nextResolvers.forEach(resolve => resolve(nextRes));
      }
      return firstResult;
    } finally {
      pushInFlight = false;
    }
  }

  async function pullSnapshot() {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Cliente Supabase indisponível.' };
    if (!currentUser) return { ok: false, error: 'Entre na sua conta para baixar da nuvem.' };

    const cfg = getConfig();
    const t = cfg.tables;
    const uid = currentUser.id;
    notifyStatus('syncing', '');

    try {
      const [
        booksRes,
        authorsRes,
        loansRes,
        goalsRes,
        challengesRes,
        bingoRes,
        extrasRes,
        readingSessionsRes,
        customShelvesRes
      ] = await Promise.all([
        fetchAllUserRows(sb, t.books, '*', uid),
        fetchAllUserRows(sb, t.authors, '*', uid),
        fetchAllUserRows(sb, t.loans, '*', uid),
        fetchAllUserRows(sb, t.goals, '*', uid),
        fetchAllUserRows(sb, t.challenges, '*', uid),
        fetchAllUserRows(sb, t.bingo, '*', uid),
        sb.from(t.extras).select('*').eq('user_id', uid).maybeSingle(),
        fetchAllUserRows(sb, t.readingSessions, '*', uid),
        fetchAllUserRows(sb, t.customShelves, '*', uid)
      ]);

      const firstErr = [booksRes, authorsRes, loansRes, goalsRes, challengesRes, bingoRes, extrasRes, readingSessionsRes, customShelvesRes]
        .map(r => r.error)
        .find(Boolean);

      if (firstErr) {
        const missing = isMissingTableError(firstErr);
        notifyStatus('error', firstErr.message);
        return { ok: false, missingTable: missing, error: firstErr.message };
      }

      const tablesData = {
        books: booksRes.data || [],
        authors: authorsRes.data || [],
        loans: loansRes.data || [],
        goals: goalsRes.data || [],
        challenges: challengesRes.data || [],
        bingo: bingoRes.data || [],
        extras: extrasRes.data || null,
        readingSessions: readingSessionsRes.data || [],
        customShelves: customShelvesRes.data || []
      };

      const hasAnyCloudData = tablesData.books.length > 0 ||
        tablesData.authors.length > 0 ||
        tablesData.goals.length > 0 ||
        tablesData.bingo.length > 0 ||
        tablesData.readingSessions.length > 0 ||
        tablesData.customShelves.length > 0 ||
        tablesData.challenges.some(c => c.challenge_type === 'custom' || c.challenge_type === 'yearly');

      if (!hasAnyCloudData) {
        notifyStatus('idle', '');
        return { ok: false, empty: true, error: 'Nenhum dado salvo na nuvem para esta conta ainda.' };
      }

      const assembled = assembleSnapshotFromTables(tablesData);
      saveCloudMeta({ lastCloudSyncAt: assembled.exportedAt, lastEmail: currentUser.email || '' });
      notifyStatus('synced', '');
      return { ok: true, payload: assembled, updatedAt: assembled.exportedAt };
    } catch (err) {
      const msg = translateAuthError(err && err.message ? err.message : err);
      notifyStatus('error', msg);
      return { ok: false, error: msg };
    }
  }

  function snapshotHasContent(snap) {
    const d = (snap && snap.data) ? snap.data : snap;
    if (!d || typeof d !== 'object') return false;
    return (Array.isArray(d.books) && d.books.length > 0) ||
      (Array.isArray(d.goals) && d.goals.length > 0) ||
      Object.keys(d.authorsMeta || {}).length > 0;
  }

  async function syncAfterLogin(localSnapshot) {
    const pull = await pullSnapshot();
    if (pull.missingTable) return { status: 'missing_table', error: pull.error };
    if (!pull.ok && !pull.empty) return { status: 'error', error: pull.error };

    const hasLocal = snapshotHasContent(localSnapshot);
    const hasCloud = pull.ok && snapshotHasContent(pull.payload);

    if (!hasCloud && hasLocal) {
      const pushed = await pushSnapshot(localSnapshot);
      if (!pushed.ok) return { status: pushed.missingTable ? 'missing_table' : 'error', error: pushed.error };
      return { status: 'uploaded_local', updatedAt: pushed.updatedAt };
    }
    if (hasCloud && !hasLocal) {
      return { status: 'auto_restore', payload: pull.payload, updatedAt: pull.updatedAt };
    }
    if (hasCloud && hasLocal) {
      return { status: 'conflict', cloudPayload: pull.payload, cloudUpdatedAt: pull.updatedAt };
    }
    return { status: 'empty_both' };
  }

  async function wipeCloudData() {
    cancelPendingSync();
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Cliente Supabase indisponível.' };
    if (!currentUser) return { ok: true, skipped: true };

    const cfg = getConfig();
    const t = cfg.tables;
    const uid = currentUser.id;
    notifyStatus('syncing', '');

    try {
      const results = await Promise.all([
        sb.from(t.books).delete().eq('user_id', uid),
        sb.from(t.authors).delete().eq('user_id', uid),
        sb.from(t.loans).delete().eq('user_id', uid),
        sb.from(t.goals).delete().eq('user_id', uid),
        sb.from(t.challenges).delete().eq('user_id', uid),
        sb.from(t.bingo).delete().eq('user_id', uid),
        sb.from(t.readingSessions).delete().eq('user_id', uid),
        sb.from(t.customShelves).delete().eq('user_id', uid),
        sb.from(t.extras).delete().eq('user_id', uid)
      ]);
      const firstErr = results.map(r => r.error).find(err => err && !isMissingTableError(err));
      if (firstErr) {
        notifyStatus('error', firstErr.message);
        return { ok: false, error: firstErr.message };
      }
      saveCloudMeta({ lastCloudSyncAt: new Date().toISOString() });
      notifyStatus('synced', '');
      return { ok: true };
    } catch (err) {
      const msg = translateAuthError(err && err.message ? err.message : err);
      notifyStatus('error', msg);
      return { ok: false, error: msg };
    }
  }

  function scheduleAutoSync(getSnapshotFn) {
    if (!currentUser || !getClient()) return;
    if (autoSyncTimer) clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(() => {
      autoSyncTimer = null;
      if (!currentUser) return;
      const snap = typeof getSnapshotFn === 'function' ? getSnapshotFn() : null;
      if (snap) pushSnapshot(snap);
    }, 1500);
  }

  // ---- Integração Automática com o App Estante (Tokens SHA-256 + Realtime) ----
  async function sha256Hex(text) {
    const bytes = new TextEncoder().encode(String(text || ''));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function createRandomEstanteToken() {
    const arr = new Uint8Array(32);
    crypto.getRandomValues(arr);
    const hex = Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
    return `est_${hex}`;
  }

  async function listEstanteSyncTokens() {
    const sb = getClient();
    if (!sb || !currentUser) return { ok: false, tokens: [], error: 'Entre na sua conta Supabase primeiro.' };
    const table = getConfig().tables.syncTokens || 'sync_tokens';
    try {
      const { data, error } = await sb
        .from(table)
        .select('id, label, token_preview, last_used_at, created_at')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });
      if (error) return { ok: false, tokens: [], error: error.message };
      return { ok: true, tokens: Array.isArray(data) ? data : [] };
    } catch (err) {
      return { ok: false, tokens: [], error: err && err.message ? err.message : 'Erro ao listar tokens.' };
    }
  }

  async function generateEstanteSyncToken(label) {
    const sb = getClient();
    if (!sb || !currentUser) return { ok: false, error: 'Entre na sua conta Supabase para gerar um token.' };
    if (!window.crypto || !window.crypto.subtle || !window.crypto.getRandomValues) {
      return { ok: false, error: 'Seu navegador não suporta Web Crypto para gerar tokens seguros.' };
    }
    const table = getConfig().tables.syncTokens || 'sync_tokens';
    try {
      const rawToken = createRandomEstanteToken();
      const tokenHash = await sha256Hex(rawToken);
      const preview = `${rawToken.slice(0, 8)}...${rawToken.slice(-4)}`;
      const { data, error } = await sb
        .from(table)
        .insert({
          user_id: currentUser.id,
          label: String(label || 'App Estante').trim().slice(0, 60) || 'App Estante',
          token_hash: tokenHash,
          token_preview: preview
        })
        .select('id, label, token_preview, last_used_at, created_at')
        .single();
      if (error) return { ok: false, error: error.message };
      return { ok: true, token: rawToken, record: data };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Não foi possível gerar o token.' };
    }
  }

  async function revokeEstanteSyncToken(tokenId) {
    const sb = getClient();
    if (!sb || !currentUser) return { ok: false, error: 'Entre na sua conta Supabase primeiro.' };
    const table = getConfig().tables.syncTokens || 'sync_tokens';
    try {
      const { error } = await sb
        .from(table)
        .delete()
        .eq('id', tokenId)
        .eq('user_id', currentUser.id);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Não foi possível revogar o token.' };
    }
  }

  function unsubscribeFromRemoteBooks() {
    if (realtimeChannel && client && typeof client.removeChannel === 'function') {
      try { client.removeChannel(realtimeChannel); } catch { /* ignore */ }
    }
    realtimeChannel = null;
  }

  function subscribeToRemoteBooks(onRemoteBookEvent) {
    unsubscribeFromRemoteBooks();
    const sb = getClient();
    if (!sb || !currentUser || typeof sb.channel !== 'function' || typeof onRemoteBookEvent !== 'function') {
      return false;
    }
    const uid = currentUser.id;
    const booksTable = getConfig().tables.books || 'books';
    try {
      realtimeChannel = sb
        .channel(`bibliontheca-books-${uid}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: booksTable, filter: `user_id=eq.${uid}` },
          payload => {
            if (!payload) return;
            // Ignora eventos causados pelo nosso próprio push local recente
            if (pushInFlight || (Date.now() - lastLocalPushAt) < 5000) return;
            if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
              if (payload.new && payload.new.id) {
                onRemoteBookEvent({
                  eventType: payload.eventType,
                  book: rowToBook(payload.new)
                });
              }
            }
          }
        )
        .subscribe();
      return true;
    } catch {
      realtimeChannel = null;
      return false;
    }
  }

  async function pullRemoteBooksOnly() {
    const sb = getClient();
    if (!sb || !currentUser || pushInFlight) return { ok: false, books: [] };
    if ((Date.now() - lastLocalPushAt) < 5000) return { ok: false, books: [] };
    const booksTable = getConfig().tables.books || 'books';
    try {
      const { data, error } = await fetchAllUserRows(sb, booksTable, '*', currentUser.id);
      if (error) return { ok: false, books: [], error: error.message };
      return { ok: true, books: (data || []).map(rowToBook) };
    } catch {
      return { ok: false, books: [] };
    }
  }

  return {
    SCHEMA_SQL,
    getConfig,
    getEstanteWebhookUrl,
    isConfigured,
    getClient,
    initSession,
    getUser,
    getSyncStatus,
    onStatusChange,
    loadCloudMeta,
    signIn,
    signUp,
    resetPassword,
    signOut,
    buildRelationalRows,
    assembleSnapshotFromTables,
    pushSnapshot,
    pullSnapshot,
    pullRemoteBooksOnly,
    wipeCloudData,
    cancelPendingSync,
    syncAfterLogin,
    scheduleAutoSync,
    listEstanteSyncTokens,
    generateEstanteSyncToken,
    revokeEstanteSyncToken,
    subscribeToRemoteBooks,
    unsubscribeFromRemoteBooks
  };
})();
