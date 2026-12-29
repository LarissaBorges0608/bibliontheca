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
    UPCOMING: 'bibliotheca_v2_upcoming',
    AUTHORS_META: 'bibliotheca_v3_authors_meta',
    GOALS: 'bibliotheca_v4_goals',
    CHALLENGES: 'bibliotheca_v4_challenges',
    CHALLENGE_BANK: 'bibliotheca_v6_challenge_bank',
    PARTNERS: 'bibliotheca_v5_reading_partners',
    CLEAN_SLATE_DONE: 'bibliotheca_clean_slate_v1',
    ICON_PALETTE_DONE: 'bibliotheca_icon_palette_v1'
  };

  const DEFAULT_PREFS = {
    theme: 'dark',             // 'dark' (paleta oficial do ícone #12100E + #C5A059) | 'light'
    shelfViewMode: 'spine',    // 'spine' | 'cover'
    realSpineProportion: true, // Proporção real por quantidade de páginas
    shelfSort: 'rainbow',      // 'rainbow' | 'author' | 'title' | 'genre' | 'series' | 'pages' | 'manual'
    shelfFormatFilter: 'all',  // subfiltro dentro da Estante Física
    digitalFormatFilter: 'all',// subfiltro dentro do Acervo Digital
    shelfOnlyFavorites: false,
    readViewMode: 'grid',      // 'grid' | 'shelf'
    readFormatFilter: 'all',   // 'all' | 'physical' | 'digital'
    readSort: 'rating',        // 'rating' | 'recent' | 'rainbow' | 'author' | 'title' | 'pages'
    readOnlyFavorites: false,
    catalogSpace: 'all',       // 'physical' | 'digital' | 'all'
    catalogViewMode: 'table',  // 'table' | 'grid'
    statsSpace: 'both',        // 'physical' | 'digital' | 'both'
    staleMonths: 12,           // 6 | 12 | 24
    mapColors: {}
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

  function defaultChallengesState() {
    return JSON.parse(JSON.stringify(window.LibApp.MockChallengesState || {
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
        nacionaisTarget: 5
      },
      custom: []
    }));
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

  function saveBooks(books) {
    try {
      localStorage.setItem(KEYS.BOOKS, JSON.stringify(books));
      return true;
    } catch (err) {
      console.error('Erro ao salvar no localStorage:', err);
      return false;
    }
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

  function saveAuthorsMeta(meta) {
    try {
      localStorage.setItem(KEYS.AUTHORS_META, JSON.stringify(meta));
      return true;
    } catch {
      return false;
    }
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
      return {
        presetLinks: (parsed && parsed.presetLinks) || {},
        slotLinks: (parsed && parsed.slotLinks) || {},
        bingo5x5: (parsed && Array.isArray(parsed.bingo5x5) && parsed.bingo5x5.length === 25) ? parsed.bingo5x5 : null,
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
      return true;
    } catch {
      return false;
    }
  }

  function clearAllData() {
    const empty = {
      books: [],
      seriesMeta: {},
      collections: [],
      upcoming: [],
      authorsMeta: {},
      goals: [],
      challenges: defaultChallengesState(),
      challengeBank: window.LibApp.ChallengesBank.defaultState(),
      readingPartners: []
    };
    saveBooks(empty.books);
    saveSeriesMeta(empty.seriesMeta);
    saveCollections(empty.collections);
    saveUpcoming(empty.upcoming);
    saveAuthorsMeta(empty.authorsMeta);
    saveGoals(empty.goals);
    saveChallenges(empty.challenges);
    saveChallengeBank(empty.challengeBank);
    saveReadingPartners(empty.readingPartners);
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
    clearAllData,
    resetToMockData: clearAllData
  };
})();
