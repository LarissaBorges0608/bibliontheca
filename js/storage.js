/* ============================================================
   BIBLIOTHECA — Camada de Persistência (LocalStorage Repository — Início Limpo)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.Storage = (function () {
  const KEYS = {
    BOOKS: 'bibliotheca_v1_books',
    PREFS: 'bibliotheca_v1_prefs',
    SERIES_META: 'bibliotheca_v2_series_meta',
    COLLECTIONS: 'bibliotheca_v2_collections',
    CUSTOM_SHELVES: 'bibliotheca_v7_custom_shelves',
    UPCOMING: 'bibliotheca_v2_upcoming',
    AUTHORS_META: 'bibliotheca_v3_authors_meta',
    GOALS: 'bibliotheca_v4_goals',
    CHALLENGES: 'bibliotheca_v4_challenges',
    CHALLENGE_BANK: 'bibliotheca_v6_challenge_bank',
    PARTNERS: 'bibliotheca_v5_reading_partners',
    BACKUP_META: 'bibliotheca_v1_backup_meta',
    CLEAN_SLATE_DONE: 'bibliotheca_clean_slate_v1',
    ICON_PALETTE_DONE: 'bibliotheca_icon_palette_v1'
  };

  const IDB_NAME = 'indice_biblioteca_idb_v1';
  const IDB_STORE = 'snapshots';
  const IDB_KEY = 'latest';
  let idbTimer = null;
  const storageErrorListeners = [];

  function onStorageError(fn) {
    if (typeof fn === 'function') storageErrorListeners.push(fn);
  }

  function isQuotaError(err) {
    if (!err) return false;
    return err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014;
  }

  function safeSetItem(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (err) {
      console.error('Erro ao salvar no localStorage:', err);
      const isQuota = isQuotaError(err);
      const message = isQuota
        ? 'Armazenamento local cheio (limite do navegador atingido). Faça um backup JSON ou use URLs de capa em vez de uploads pesados.'
        : 'Não foi possível salvar os dados localmente neste navegador.';
      storageErrorListeners.forEach(fn => {
        try { fn({ isQuota, message, error: err, key }); } catch { /* ignore */ }
      });
      return false;
    }
  }

  function openIDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  function loadBackupMeta() {
    try {
      const raw = localStorage.getItem(KEYS.BACKUP_META);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        lastSavedAt: parsed.lastSavedAt || '',
        lastExportedAt: parsed.lastExportedAt || '',
        changesSinceBackup: Number(parsed.changesSinceBackup) || 0
      };
    } catch {
      return { lastSavedAt: '', lastExportedAt: '', changesSinceBackup: 0 };
    }
  }

  function saveBackupMeta(meta) {
    try {
      localStorage.setItem(KEYS.BACKUP_META, JSON.stringify({
        lastSavedAt: meta.lastSavedAt || '',
        lastExportedAt: meta.lastExportedAt || '',
        changesSinceBackup: Math.max(0, Number(meta.changesSinceBackup) || 0)
      }));
      return true;
    } catch {
      return false;
    }
  }

  function recordLocalSave(isDataMutation, skipCloudSync) {
    try { localStorage.setItem(KEYS.CLEAN_SLATE_DONE, '1'); } catch { /* ignore */ }
    const meta = loadBackupMeta();
    meta.lastSavedAt = new Date().toISOString();
    if (isDataMutation) {
      meta.changesSinceBackup = (Number(meta.changesSinceBackup) || 0) + 1;
    }
    saveBackupMeta(meta);
    scheduleMirrorToIndexedDB();
    if (isDataMutation && !skipCloudSync && window.LibApp.SupabaseSync) {
      window.LibApp.SupabaseSync.scheduleAutoSync(buildFullSnapshot);
    }
  }

  function scheduleMirrorToIndexedDB() {
    if (typeof indexedDB === 'undefined') return;
    if (idbTimer) clearTimeout(idbTimer);
    idbTimer = setTimeout(() => {
      idbTimer = null;
      mirrorToIndexedDB();
    }, 180);
  }

  function mirrorToIndexedDB() {
    return openIDB().then(db => {
      if (!db) return false;
      const snap = buildFullSnapshot();
      return new Promise(resolve => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(snap, IDB_KEY);
          tx.oncomplete = () => { db.close(); resolve(true); };
          tx.onerror = () => { db.close(); resolve(false); };
        } catch {
          db.close();
          resolve(false);
        }
      });
    }).catch(() => false);
  }

  function readSnapshotFromIndexedDB() {
    return openIDB().then(db => {
      if (!db) return null;
      return new Promise(resolve => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
          req.onsuccess = () => { db.close(); resolve(req.result || null); };
          req.onerror = () => { db.close(); resolve(null); };
        } catch {
          db.close();
          resolve(null);
        }
      });
    }).catch(() => null);
  }

  function hasAnyLocalData() {
    try {
      const books = JSON.parse(localStorage.getItem(KEYS.BOOKS) || '[]');
      const goals = JSON.parse(localStorage.getItem(KEYS.GOALS) || '[]');
      const authors = JSON.parse(localStorage.getItem(KEYS.AUTHORS_META) || '{}');
      const upcoming = JSON.parse(localStorage.getItem(KEYS.UPCOMING) || '[]');
      return (Array.isArray(books) && books.length > 0) ||
        (Array.isArray(goals) && goals.length > 0) ||
        Object.keys(authors || {}).length > 0 ||
        (Array.isArray(upcoming) && upcoming.length > 0);
    } catch {
      return false;
    }
  }

  function restoreFromIndexedDBIfNeeded() {
    if (hasAnyLocalData()) return Promise.resolve(false);
    return readSnapshotFromIndexedDB().then(snap => {
      if (!snap || !snap.data) return false;
      const d = snap.data;
      const hasData = (Array.isArray(d.books) && d.books.length > 0) ||
        (Array.isArray(d.goals) && d.goals.length > 0) ||
        Object.keys(d.authorsMeta || {}).length > 0;
      if (!hasData) return false;
      importFullBackup(snap, true);
      return true;
    }).catch(() => false);
  }

  const DEFAULT_PREFS = {
    theme: 'dark',             // 'dark' (paleta oficial do ícone #12100E + #C5A059) | 'light'
    shelfViewMode: 'spine',    // 'spine' | 'cover'
    realSpineProportion: true, // Proporção real por quantidade de páginas
    shelfSort: 'rainbow',      // 'rainbow' | 'author' | 'title' | 'genre' | 'series' | 'pages' | 'manual'
    shelfFormatFilter: 'all',  // subfiltro dentro da Estante Física
    digitalFormatFilter: 'all',// subfiltro dentro do Acervo Digital
    digitalViewMode: 'kindle', // 'kindle' (Modo Kindle E-ink Dark) | 'normal' (Capas Normais)
    shelfOnlyFavorites: false,
    readViewMode: 'grid',      // 'grid' | 'shelf'
    readFormatFilter: 'all',   // 'all' | 'physical' | 'digital'
    readSort: 'rating',        // 'rating' | 'recent' | 'rainbow' | 'author' | 'title' | 'pages'
    readOnlyFavorites: false,
    catalogSpace: 'all',       // 'physical' | 'digital' | 'all'
    catalogViewMode: 'table',  // 'table' | 'grid'
    customShelvesViewMode: 'cover', // 'cover' | 'spine'
    statsSpace: 'both',        // 'physical' | 'digital' | 'both'
    staleMonths: 12,           // 6 | 12 | 24
    mapColors: {},
    tbrQueueIds: [],           // Livros fixados na Fila Imediata (TBR)
    recentRaffleIds: [],       // Livros sorteados recentemente no Pote de Leitura
    recentFavoriteIds: []      // Ordem dos livros marcados como favoritos mais recentemente
  };

  // Migração única: remove automaticamente os dados de demonstração antigos que ficaram salvos no navegador
  function ensureCleanSlateOnce() {
    try {
      if (localStorage.getItem(KEYS.CLEAN_SLATE_DONE)) return;
      [
        KEYS.BOOKS,
        KEYS.SERIES_META,
        KEYS.COLLECTIONS,
        KEYS.UPCOMING,
        KEYS.AUTHORS_META,
        KEYS.GOALS,
        KEYS.CHALLENGES,
        KEYS.PARTNERS,
        'bibliotheca_v2_seeded'
      ].forEach(k => localStorage.removeItem(k));
      localStorage.setItem(KEYS.CLEAN_SLATE_DONE, '1');
    } catch (err) {
      console.warn('Aviso ao limpar dados de teste:', err);
    }
  }

  const DEFAULT_ANNUAL_FLAGS = {
    az: true,
    rainbow: true,
    months: true,
    decades: false,
    elements: true,
    seasons: true,
    pageScale: true,
    genresPassport: true,
    tijolao: true,
    world: false,
    bingo: true
  };

  function defaultChallengesState() {
    const base = JSON.parse(JSON.stringify(window.LibApp.MockChallengesState || {
      presetLinks: {},
      slotLinks: {},
      bingo5x5: null,
      presetConfig: {
        azMode: 'title',
        worldTarget: 10,
        desencalhaTarget: 5,
        sagasTarget: 3,
        tijolaoPages: 500,
        tijolaoTarget: 3,
        nacionaisTarget: 5,
        passportGenres: []
      },
      custom: []
    }));
    base.annualFlags = { ...DEFAULT_ANNUAL_FLAGS, ...(base.annualFlags || {}) };
    base.yearlyData = base.yearlyData || {};
    return base;
  }

  function loadBooks() {
    ensureCleanSlateOnce();
    try {
      const raw = localStorage.getItem(KEYS.BOOKS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((b, idx) =>
        window.LibApp.Models.normalizeBook({
          ...b,
          manualOrder: typeof b.manualOrder === 'number' ? b.manualOrder : idx
        })
      );
    } catch {
      return [];
    }
  }

  function saveBooks(books, skipCloudSync) {
    if (!safeSetItem(KEYS.BOOKS, JSON.stringify(books))) return false;
    recordLocalSave(true, Boolean(skipCloudSync));
    return true;
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(KEYS.PREFS);
      const merged = raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : { ...DEFAULT_PREFS };
      if (!localStorage.getItem(KEYS.ICON_PALETTE_DONE)) {
        merged.theme = 'dark';
        localStorage.setItem(KEYS.PREFS, JSON.stringify(merged));
        localStorage.setItem(KEYS.ICON_PALETTE_DONE, '1');
      }
      return merged;
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs(prefs) {
    try {
      localStorage.setItem(KEYS.PREFS, JSON.stringify(prefs));
      recordLocalSave(false);
      return true;
    } catch {
      return false;
    }
  }

  function loadSeriesMeta() {
    ensureCleanSlateOnce();
    try {
      const raw = localStorage.getItem(KEYS.SERIES_META);
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch {
      return {};
    }
  }

  function saveSeriesMeta(meta) {
    try {
      localStorage.setItem(KEYS.SERIES_META, JSON.stringify(meta));
      recordLocalSave(true);
      return true;
    } catch {
      return false;
    }
  }

  function loadCustomShelves() {
    ensureCleanSlateOnce();
    try {
      const raw = localStorage.getItem(KEYS.CUSTOM_SHELVES);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      const M = window.LibApp.Models;
      return parsed
        .map((s, idx) => (M && M.normalizeCustomShelf ? M.normalizeCustomShelf(s, idx) : s))
        .filter(s => s && s.name)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name, 'pt-BR'));
    } catch {
      return [];
    }
  }

  function saveCustomShelves(list) {
    try {
      const M = window.LibApp.Models;
      const clean = (Array.isArray(list) ? list : [])
        .map((s, idx) => (M && M.normalizeCustomShelf ? M.normalizeCustomShelf({ ...s, sortOrder: idx }, idx) : s))
        .filter(s => s && s.name);
      localStorage.setItem(KEYS.CUSTOM_SHELVES, JSON.stringify(clean));
      recordLocalSave(true);
      return true;
    } catch {
      return false;
    }
  }

  function loadCollections() {
    ensureCleanSlateOnce();
    try {
      const raw = localStorage.getItem(KEYS.COLLECTIONS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCollections(list) {
    try {
      localStorage.setItem(KEYS.COLLECTIONS, JSON.stringify(list));
      recordLocalSave(true);
      return true;
    } catch {
      return false;
    }
  }

  function loadUpcoming() {
    ensureCleanSlateOnce();
    try {
      const raw = localStorage.getItem(KEYS.UPCOMING);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveUpcoming(list) {
    try {
      localStorage.setItem(KEYS.UPCOMING, JSON.stringify(list));
      recordLocalSave(true);
      return true;
    } catch {
      return false;
    }
  }

  function loadAuthorsMeta() {
    ensureCleanSlateOnce();
    try {
      const raw = localStorage.getItem(KEYS.AUTHORS_META);
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch {
      return {};
    }
  }

  function saveAuthorsMeta(meta, skipCloudSync) {
    if (!safeSetItem(KEYS.AUTHORS_META, JSON.stringify(meta))) return false;
    recordLocalSave(true, Boolean(skipCloudSync));
    return true;
  }

  function loadGoals() {
    ensureCleanSlateOnce();
    try {
      const raw = localStorage.getItem(KEYS.GOALS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveGoals(list) {
    try {
      localStorage.setItem(KEYS.GOALS, JSON.stringify(list));
      recordLocalSave(true);
      return true;
    } catch {
      return false;
    }
  }

  function loadChallenges() {
    ensureCleanSlateOnce();
    try {
      const raw = localStorage.getItem(KEYS.CHALLENGES);
      if (!raw) return defaultChallengesState();
      const parsed = JSON.parse(raw);
      const curYearKey = String(new Date().getFullYear());
      const annualFlags = { ...DEFAULT_ANNUAL_FLAGS, ...((parsed && parsed.annualFlags) || {}) };
      const yearlyData = (parsed && parsed.yearlyData && typeof parsed.yearlyData === 'object')
        ? parsed.yearlyData
        : {};

      // Migração suave: copia dados legados preenchidos no ano atual para yearlyData[curYearKey] sem perder nada
      if (!yearlyData[curYearKey] && ((parsed && parsed.slotLinks && Object.keys(parsed.slotLinks).length > 0) || (parsed && Array.isArray(parsed.bingo5x5)))) {
        yearlyData[curYearKey] = {
          slotLinks: { ...((parsed && parsed.slotLinks) || {}) },
          presetLinks: { ...((parsed && parsed.presetLinks) || {}) },
          bingo5x5: Array.isArray(parsed && parsed.bingo5x5) && parsed.bingo5x5.length === 25 ? parsed.bingo5x5 : null
        };
      }

      return {
        presetLinks: (parsed && parsed.presetLinks) || {},
        slotLinks: (parsed && parsed.slotLinks) || {},
        bingo5x5: (parsed && Array.isArray(parsed.bingo5x5) && parsed.bingo5x5.length === 25) ? parsed.bingo5x5 : null,
        annualFlags,
        yearlyData,
        presetConfig: { ...defaultChallengesState().presetConfig, ...((parsed && parsed.presetConfig) || {}) },
        custom: Array.isArray(parsed && parsed.custom) ? parsed.custom : []
      };
    } catch {
      return defaultChallengesState();
    }
  }

  function saveChallenges(data) {
    try {
      localStorage.setItem(KEYS.CHALLENGES, JSON.stringify(data));
      recordLocalSave(true);
      return true;
    } catch {
      return false;
    }
  }

  function loadChallengeBank() {
    ensureCleanSlateOnce();
    try {
      const raw = localStorage.getItem(KEYS.CHALLENGE_BANK);
      if (!raw) return window.LibApp.ChallengesBank.defaultState();
      const parsed = JSON.parse(raw);
      const normalized = window.LibApp.ChallengesBank.normalizeState(parsed);
      // Persiste automaticamente caso tenha ocorrido migração de categoria antiga ou formato legado
      if (raw.includes('Vibe Dark Academia') || Array.isArray(parsed && parsed.accepted)) {
        saveChallengeBank(normalized);
      }
      return normalized;
    } catch {
      return window.LibApp.ChallengesBank.defaultState();
    }
  }

  function saveChallengeBank(data) {
    try {
      localStorage.setItem(KEYS.CHALLENGE_BANK, JSON.stringify(data));
      recordLocalSave(true);
      return true;
    } catch {
      return false;
    }
  }

  function loadReadingPartners() {
    ensureCleanSlateOnce();
    try {
      const raw = localStorage.getItem(KEYS.PARTNERS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(window.LibApp.Models.normalizePartnerEntry).filter(p => p.name);
    } catch {
      return [];
    }
  }

  function saveReadingPartners(list) {
    try {
      localStorage.setItem(KEYS.PARTNERS, JSON.stringify(list));
      recordLocalSave(true);
      return true;
    } catch {
      return false;
    }
  }

  function buildFullSnapshot() {
    return {
      schemaVersion: 2,
      app: 'Bibliontheca',
      exportedAt: new Date().toISOString(),
      data: {
        books: loadBooks(),
        prefs: loadPrefs(),
        seriesMeta: loadSeriesMeta(),
        collections: loadCollections(),
        customShelves: loadCustomShelves(),
        upcoming: loadUpcoming(),
        authorsMeta: loadAuthorsMeta(),
        goals: loadGoals(),
        challenges: loadChallenges(),
        challengeBank: loadChallengeBank(),
        readingPartners: loadReadingPartners()
      }
    };
  }

  function formatBackupFilename(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `bibliontheca-backup-${y}-${m}-${day}.json`;
  }

  function exportBackupJSON() {
    const snapshot = buildFullSnapshot();
    const filename = formatBackupFilename(new Date());
    const jsonStr = JSON.stringify(snapshot, null, 2);

    // Quando rodando dentro do APK nativo Android, salva direto na pasta Downloads do aparelho
    if (window.AndroidBridge && typeof window.AndroidBridge.saveJsonBackup === 'function') {
      try {
        window.AndroidBridge.saveJsonBackup(filename, jsonStr);
      } catch (err) {
        console.warn('AndroidBridge saveJsonBackup falhou, usando download web:', err);
      }
    } else {
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    const meta = loadBackupMeta();
    meta.lastExportedAt = snapshot.exportedAt;
    meta.changesSinceBackup = 0;
    saveBackupMeta(meta);
    mirrorToIndexedDB();

    return { filename, snapshot };
  }

  function parseBackupPayload(rawText) {
    try {
      const parsed = typeof rawText === 'string' ? JSON.parse(rawText) : rawText;
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Arquivo JSON inválido.' };
      }

      // Aceita: v2 { schemaVersion: 2, data: {...} }, v1 { books: [...] } ou array puro de livros
      let data = null;
      let exportedAt = '';
      if (parsed.data && typeof parsed.data === 'object' && Array.isArray(parsed.data.books)) {
        data = parsed.data;
        exportedAt = parsed.exportedAt || '';
      } else if (Array.isArray(parsed.books)) {
        data = parsed;
        exportedAt = parsed.exportedAt || '';
      } else if (Array.isArray(parsed)) {
        data = { books: parsed };
      } else {
        return { ok: false, error: 'Formato não reconhecido. Selecione um arquivo bibliontheca-backup-*.json exportado pelo Bibliontheca.' };
      }

      const books = (data.books || []).map((b, idx) =>
        window.LibApp.Models.normalizeBook({
          ...b,
          manualOrder: typeof b.manualOrder === 'number' ? b.manualOrder : idx
        })
      );
      const readCount = books.filter(b => b.status === 'read').length;
      const authorsCount = Object.keys(data.authorsMeta || {}).length;
      const goalsCount = Array.isArray(data.goals) ? data.goals.length : 0;
      const yearsCount = data.challenges && data.challenges.yearlyData
        ? Object.keys(data.challenges.yearlyData).length
        : 0;
      const customChallengesCount = data.challenges && Array.isArray(data.challenges.custom)
        ? data.challenges.custom.length
        : 0;

      return {
        ok: true,
        payload: { exportedAt, data: { ...data, books } },
        summary: {
          booksCount: books.length,
          readCount,
          authorsCount,
          goalsCount,
          yearsCount,
          customChallengesCount,
          exportedAt
        }
      };
    } catch {
      return { ok: false, error: 'Não foi possível ler o arquivo JSON. Verifique se o arquivo está íntegro.' };
    }
  }

  function importFullBackup(parsedPayload, silentMetaReset) {
    const src = (parsedPayload && parsedPayload.data) ? parsedPayload.data : parsedPayload;
    if (!src || typeof src !== 'object') return null;

    const writes = [[KEYS.CLEAN_SLATE_DONE, '1']];

    if (Array.isArray(src.books)) {
      const normalized = src.books.map((b, idx) =>
        window.LibApp.Models.normalizeBook({
          ...b,
          manualOrder: typeof b.manualOrder === 'number' ? b.manualOrder : idx
        })
      );
      writes.push([KEYS.BOOKS, JSON.stringify(normalized)]);
    }
    if (src.prefs && typeof src.prefs === 'object') {
      writes.push([KEYS.PREFS, JSON.stringify({ ...DEFAULT_PREFS, ...src.prefs })]);
    }
    if (src.seriesMeta && typeof src.seriesMeta === 'object') {
      writes.push([KEYS.SERIES_META, JSON.stringify(src.seriesMeta)]);
    }
    if (Array.isArray(src.collections)) {
      writes.push([KEYS.COLLECTIONS, JSON.stringify(src.collections)]);
    }
    if (Array.isArray(src.customShelves)) {
      const normShelves = src.customShelves
        .map((s, idx) => window.LibApp.Models.normalizeCustomShelf(s, idx))
        .filter(s => s && s.name);
      writes.push([KEYS.CUSTOM_SHELVES, JSON.stringify(normShelves)]);
    }
    if (Array.isArray(src.upcoming)) {
      writes.push([KEYS.UPCOMING, JSON.stringify(src.upcoming)]);
    } else if (Array.isArray(src.upcomingReleases)) {
      writes.push([KEYS.UPCOMING, JSON.stringify(src.upcomingReleases)]);
    }
    if (src.authorsMeta && typeof src.authorsMeta === 'object') {
      writes.push([KEYS.AUTHORS_META, JSON.stringify(src.authorsMeta)]);
    }
    if (Array.isArray(src.goals)) {
      writes.push([KEYS.GOALS, JSON.stringify(src.goals)]);
    }
    if (src.challenges && typeof src.challenges === 'object') {
      writes.push([KEYS.CHALLENGES, JSON.stringify(src.challenges)]);
    }
    if (src.challengeBank && typeof src.challengeBank === 'object') {
      const normBank = window.LibApp.ChallengesBank.normalizeState(src.challengeBank);
      writes.push([KEYS.CHALLENGE_BANK, JSON.stringify(normBank)]);
    }
    if (Array.isArray(src.readingPartners)) {
      const normPartners = src.readingPartners.map(window.LibApp.Models.normalizePartnerEntry).filter(p => p.name);
      writes.push([KEYS.PARTNERS, JSON.stringify(normPartners)]);
    }

    // Guarda estado anterior para rollback em caso de estouro de cota no meio da importação
    const previous = writes.map(([k]) => [k, localStorage.getItem(k)]);
    for (let i = 0; i < writes.length; i++) {
      const [k, v] = writes[i];
      if (!safeSetItem(k, v)) {
        previous.forEach(([pk, pv]) => {
          try {
            if (pv === null) localStorage.removeItem(pk);
            else localStorage.setItem(pk, pv);
          } catch { /* ignore */ }
        });
        return null;
      }
    }

    const nowIso = new Date().toISOString();
    if (!silentMetaReset) {
      saveBackupMeta({
        lastSavedAt: nowIso,
        lastExportedAt: (parsedPayload && parsedPayload.exportedAt) || nowIso,
        changesSinceBackup: 0
      });
      mirrorToIndexedDB();
    }

    return {
      books: loadBooks(),
      prefs: loadPrefs(),
      seriesMeta: loadSeriesMeta(),
      collections: loadCollections(),
      customShelves: loadCustomShelves(),
      upcoming: loadUpcoming(),
      authorsMeta: loadAuthorsMeta(),
      goals: loadGoals(),
      challenges: loadChallenges(),
      challengeBank: loadChallengeBank(),
      readingPartners: loadReadingPartners()
    };
  }

  function getBackupStatus() {
    const meta = loadBackupMeta();
    const hasData = hasAnyLocalData();
    let daysSinceExport = null;
    if (meta.lastExportedAt) {
      const diffMs = Date.now() - new Date(meta.lastExportedAt).getTime();
      if (Number.isFinite(diffMs) && diffMs >= 0) {
        daysSinceExport = Math.floor(diffMs / 86400000);
      }
    }
    const needsBackupReminder = hasData && (
      (!meta.lastExportedAt && meta.changesSinceBackup >= 5) ||
      meta.changesSinceBackup >= 10 ||
      (daysSinceExport !== null && daysSinceExport >= 14 && meta.changesSinceBackup >= 1)
    );
    return {
      ...meta,
      hasData,
      daysSinceExport,
      needsBackupReminder
    };
  }

  function clearIndexedDBSnapshot() {
    return openIDB().then(db => {
      if (!db) return false;
      return new Promise(resolve => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).clear();
          tx.oncomplete = () => { db.close(); resolve(true); };
          tx.onerror = () => { db.close(); resolve(false); };
        } catch {
          db.close();
          resolve(false);
        }
      });
    }).catch(() => false);
  }

  function clearAllData() {
    if (window.LibApp.SupabaseSync && typeof window.LibApp.SupabaseSync.cancelPendingSync === 'function') {
      window.LibApp.SupabaseSync.cancelPendingSync();
    }
    const empty = {
      books: [],
      seriesMeta: {},
      collections: [],
      customShelves: [],
      upcoming: [],
      authorsMeta: {},
      goals: [],
      challenges: defaultChallengesState(),
      challengeBank: window.LibApp.ChallengesBank.defaultState(),
      readingPartners: []
    };
    localStorage.setItem(KEYS.CLEAN_SLATE_DONE, '1');
    localStorage.setItem(KEYS.BOOKS, JSON.stringify(empty.books));
    localStorage.setItem(KEYS.SERIES_META, JSON.stringify(empty.seriesMeta));
    localStorage.setItem(KEYS.COLLECTIONS, JSON.stringify(empty.collections));
    localStorage.setItem(KEYS.CUSTOM_SHELVES, JSON.stringify(empty.customShelves));
    localStorage.setItem(KEYS.UPCOMING, JSON.stringify(empty.upcoming));
    localStorage.setItem(KEYS.AUTHORS_META, JSON.stringify(empty.authorsMeta));
    localStorage.setItem(KEYS.GOALS, JSON.stringify(empty.goals));
    localStorage.setItem(KEYS.CHALLENGES, JSON.stringify(empty.challenges));
    localStorage.setItem(KEYS.CHALLENGE_BANK, JSON.stringify(empty.challengeBank));
    localStorage.setItem(KEYS.PARTNERS, JSON.stringify(empty.readingPartners));
    saveBackupMeta({ lastSavedAt: new Date().toISOString(), lastExportedAt: '', changesSinceBackup: 0 });
    clearIndexedDBSnapshot();
    return empty;
  }

  return {
    KEYS,
    DEFAULT_PREFS,
    loadBooks,
    saveBooks,
    loadPrefs,
    savePrefs,
    loadSeriesMeta,
    saveSeriesMeta,
    loadCollections,
    saveCollections,
    loadCustomShelves,
    saveCustomShelves,
    loadUpcoming,
    saveUpcoming,
    loadAuthorsMeta,
    saveAuthorsMeta,
    loadGoals,
    saveGoals,
    loadChallenges,
    saveChallenges,
    loadChallengeBank,
    saveChallengeBank,
    loadReadingPartners,
    saveReadingPartners,
    loadBackupMeta,
    getBackupStatus,
    buildFullSnapshot,
    formatBackupFilename,
    exportBackupJSON,
    parseBackupPayload,
    importFullBackup,
    mirrorToIndexedDB,
    clearIndexedDBSnapshot,
    restoreFromIndexedDBIfNeeded,
    onStorageError,
    clearAllData,
    resetToMockData: clearAllData
  };
})();
