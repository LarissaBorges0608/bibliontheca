/* ============================================================
   ÍNDICE — Sincronização em Nuvem com Supabase (Auth + JSONB Snapshot)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.SupabaseSync = (function () {
  const CLOUD_META_KEY = 'bibliotheca_v1_cloud_meta';
  let client = null;
  let currentUser = null;
  let autoSyncTimer = null;

  const SCHEMA_SQL = `create table if not exists public.library_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.library_snapshots enable row level security;

drop policy if exists "Usuario le apenas sua propria biblioteca" on public.library_snapshots;
create policy "Usuario le apenas sua propria biblioteca"
  on public.library_snapshots for select using (auth.uid() = user_id);

drop policy if exists "Usuario insere apenas sua propria biblioteca" on public.library_snapshots;
create policy "Usuario insere apenas sua propria biblioteca"
  on public.library_snapshots for insert with check (auth.uid() = user_id);

drop policy if exists "Usuario atualiza apenas sua propria biblioteca" on public.library_snapshots;
create policy "Usuario atualiza apenas sua propria biblioteca"
  on public.library_snapshots for update using (auth.uid() = user_id) with check (auth.uid() = user_id);`;

  function getConfig() {
    const cfg = window.LibApp.SupabaseConfig || {};
    return {
      url: String(cfg.url || '').trim(),
      anonKey: String(cfg.anonKey || '').trim(),
      table: String(cfg.table || 'library_snapshots').trim()
    };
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
    if (!sb) return { ok: false, error: 'SDK do Supabase indisponível (verifique sua conexão com a internet).' };
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return { ok: false, error: error.message };
      currentUser = (data && data.user) || null;
      return { ok: true, user: currentUser };
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) };
    }
  }

  async function signUp(email, password) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'SDK do Supabase indisponível (verifique sua conexão com a internet).' };
    try {
      const { data, error } = await sb.auth.signUp({ email: email.trim(), password });
      if (error) return { ok: false, error: error.message };
      currentUser = (data && data.session && data.session.user) || null;
      const needsEmailConfirm = Boolean(data && data.user && !data.session);
      return { ok: true, user: currentUser, needsEmailConfirm };
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) };
    }
  }

  async function signOut() {
    const sb = getClient();
    if (!sb) return { ok: true };
    try {
      await sb.auth.signOut();
      currentUser = null;
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) };
    }
  }

  function isMissingTableError(error) {
    if (!error) return false;
    const msg = String(error.message || '') + ' ' + String(error.code || '');
    return msg.includes('42P01') || msg.includes('PGRST205') || msg.toLowerCase().includes('library_snapshots');
  }

  async function pushSnapshot(snapshot) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'SDK do Supabase indisponível.' };
    if (!currentUser) return { ok: false, error: 'Entre na sua conta para sincronizar na nuvem.' };
    const cfg = getConfig();
    try {
      const nowIso = new Date().toISOString();
      const { error } = await sb
        .from(cfg.table)
        .upsert({
          user_id: currentUser.id,
          payload: snapshot,
          updated_at: nowIso
        }, { onConflict: 'user_id' });
      if (error) {
        return {
          ok: false,
          missingTable: isMissingTableError(error),
          error: error.message
        };
      }
      saveCloudMeta({ lastCloudSyncAt: nowIso, lastEmail: currentUser.email || '' });
      return { ok: true, updatedAt: nowIso };
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) };
    }
  }

  async function pullSnapshot() {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'SDK do Supabase indisponível.' };
    if (!currentUser) return { ok: false, error: 'Entre na sua conta para baixar da nuvem.' };
    const cfg = getConfig();
    try {
      const { data, error } = await sb
        .from(cfg.table)
        .select('payload, updated_at')
        .eq('user_id', currentUser.id)
        .maybeSingle();
      if (error) {
        return {
          ok: false,
          missingTable: isMissingTableError(error),
          error: error.message
        };
      }
      if (!data || !data.payload) {
        return { ok: false, empty: true, error: 'Nenhum backup encontrado na nuvem para esta conta ainda.' };
      }
      saveCloudMeta({ lastCloudSyncAt: data.updated_at || new Date().toISOString(), lastEmail: currentUser.email || '' });
      return { ok: true, payload: data.payload, updatedAt: data.updated_at };
    } catch (err) {
      return { ok: false, error: String(err && err.message ? err.message : err) };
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
    }, 1800);
  }

  return {
    SCHEMA_SQL,
    getConfig,
    isConfigured,
    getClient,
    initSession,
    getUser,
    loadCloudMeta,
    signIn,
    signUp,
    signOut,
    pushSnapshot,
    pullSnapshot,
    scheduleAutoSync
  };
})();
