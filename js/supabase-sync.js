/* ============================================================
   ÍNDICE — Sincronização em Nuvem com Supabase (Auth E-mail + JSONB)
   Usa exclusivamente a chave pública (publishable/anon) + RLS do Supabase.
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.SupabaseSync = (function () {
  const CLOUD_META_KEY = 'bibliotheca_v1_cloud_meta';
  let client = null;
  let currentUser = null;
  let autoSyncTimer = null;
  let syncStatus = 'idle'; // 'idle' | 'syncing' | 'synced' | 'error'
  let lastErrorMessage = '';
  const statusListeners = [];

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
  on public.library_snapshots for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Usuario deleta apenas sua propria biblioteca" on public.library_snapshots;
create policy "Usuario deleta apenas sua propria biblioteca"
  on public.library_snapshots for delete using (auth.uid() = user_id);`;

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

  async function signOut() {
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
    return msg.includes('42P01') || msg.includes('PGRST205') || msg.toLowerCase().includes('library_snapshots');
  }

  async function pushSnapshot(snapshot) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Cliente Supabase indisponível.' };
    if (!currentUser) return { ok: false, error: 'Entre na sua conta para salvar na nuvem.' };
    const cfg = getConfig();
    notifyStatus('syncing', '');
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
        const missing = isMissingTableError(error);
        notifyStatus('error', error.message);
        return { ok: false, missingTable: missing, error: error.message };
      }
      saveCloudMeta({ lastCloudSyncAt: nowIso, lastEmail: currentUser.email || '' });
      notifyStatus('synced', '');
      return { ok: true, updatedAt: nowIso };
    } catch (err) {
      const msg = translateAuthError(err && err.message ? err.message : err);
      notifyStatus('error', msg);
      return { ok: false, error: msg };
    }
  }

  async function pullSnapshot() {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Cliente Supabase indisponível.' };
    if (!currentUser) return { ok: false, error: 'Entre na sua conta para baixar da nuvem.' };
    const cfg = getConfig();
    notifyStatus('syncing', '');
    try {
      const { data, error } = await sb
        .from(cfg.table)
        .select('payload, updated_at')
        .eq('user_id', currentUser.id)
        .maybeSingle();
      if (error) {
        const missing = isMissingTableError(error);
        notifyStatus('error', error.message);
        return { ok: false, missingTable: missing, error: error.message };
      }
      if (!data || !data.payload) {
        notifyStatus('idle', '');
        return { ok: false, empty: true, error: 'Nenhum backup salvo na nuvem para esta conta ainda.' };
      }
      saveCloudMeta({ lastCloudSyncAt: data.updated_at || new Date().toISOString(), lastEmail: currentUser.email || '' });
      notifyStatus('synced', '');
      return { ok: true, payload: data.payload, updatedAt: data.updated_at };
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

  // Reconciliação inteligente ao entrar na conta: nunca sobrescreve dados locais sem perguntar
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

  return {
    SCHEMA_SQL,
    getConfig,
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
    pushSnapshot,
    pullSnapshot,
    syncAfterLogin,
    scheduleAutoSync
  };
})();
