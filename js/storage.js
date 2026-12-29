/* ============================================================
   BIBLIOTHECA — Camada de Persistência (LocalStorage Repository v2)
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
    PARTNERS: 'bibliotheca_v5_reading_partners',
    MIGRATED_V2: 'bibliotheca_v2_seeded'
  };

  const DEFAULT_PREFS = {
    theme: 'light',            // 'light' | 'dark'
    shelfViewMode: 'spine',    // 'spine' | 'cover'
    realSpineProportion: true, // Proporção real por quantidade de páginas
    shelfSort: 'rainbow',      // 'rainbow' | 'author' | 'title' | 'genre' | 'series' | 'pages' | 'manual'
    shelfFormatFilter: 'all',  // 'all' | 'physical' | 'digital' | 'audio'
    shelfOnlyFavorites: false, // Filtro independente de Favoritados na estante
    catalogViewMode: 'table',  // 'table' | 'grid'
    staleMonths: 12,           // 6 | 12 | 24
    mapColors: {}              // { read, unread, neutral }
  };

  function seedFreshBooks() {
    const seeded = window.LibApp.MockData.map((b, idx) =>
      window.LibApp.Models.normalizeBook({ ...b, manualOrder: idx })
    );
    saveBooks(seeded);
    localStorage.setItem(KEYS.MIGRATED_V2, '1');
    return seeded;
  }

  function loadBooks() {
    try {
      const raw = localStorage.getItem(KEYS.BOOKS);
      if (!raw) return seedFreshBooks();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('Invalid books array');

      // Gentle v2 enrichment for existing mock books if user hasn't migrated yet
      let books = parsed.map((b, idx) =>
        window.LibApp.Models.normalizeBook({
          ...b,
          manualOrder: typeof b.manualOrder === 'number' ? b.manualOrder : idx
        })
      );

      if (!localStorage.getItem(KEYS.MIGRATED_V2)) {
        const mockById = new Map(window.LibApp.MockData.map(m => [m.id, m]));
        books = books.map(b => {
          const mock = mockById.get(b.id);
          if (!mock) return b;
          return window.LibApp.Models.normalizeBook({
            ...mock,
            ...b,
            acquisitionSource: b.acquisitionSource || mock.acquisitionSource,
            giftFrom: b.giftFrom || mock.giftFrom || '',
            universe: b.universe || mock.universe || '',
            collections: (b.collections && b.collections.length > 0) ? b.collections : (mock.collections || []),
            forDeclutter: b.forDeclutter || mock.forDeclutter || false,
            declutterType: b.declutterType || mock.declutterType || 'sale',
            declutterPrice: b.declutterPrice ?? mock.declutterPrice ?? null,
            declutterReservedTrade: b.declutterReservedTrade || mock.declutterReservedTrade || false
          });
        });
        // Add new showcase mock entries (novela 0.5 and former books) if absent
        ['bk_07b', 'bk_17', 'bk_18'].forEach(id => {
          if (!books.some(b => b.id === id) && mockById.has(id)) {
            books.push(window.LibApp.Models.normalizeBook({ ...mockById.get(id), manualOrder: books.length }));
          }
        });
        saveBooks(books);
        localStorage.setItem(KEYS.MIGRATED_V2, '1');
      }

      return books;
    } catch (err) {
      console.warn('Erro ao ler acervo do localStorage, carregando dados iniciais:', err);
      return seedFreshBooks();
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
      if (!raw) return { ...DEFAULT_PREFS };
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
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
    try {
      const raw = localStorage.getItem(KEYS.SERIES_META);
      if (!raw) {
        const seeded = { ...(window.LibApp.MockSeriesMeta || {}) };
        saveSeriesMeta(seeded);
        return seeded;
      }
      return JSON.parse(raw) || {};
    } catch {
      return { ...(window.LibApp.MockSeriesMeta || {}) };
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
    try {
      const raw = localStorage.getItem(KEYS.COLLECTIONS);
      if (!raw) {
        const seeded = [...(window.LibApp.MockCollections || [])];
        saveCollections(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [...(window.LibApp.MockCollections || [])];
    } catch {
      return [...(window.LibApp.MockCollections || [])];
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
    try {
      const raw = localStorage.getItem(KEYS.UPCOMING);
      if (!raw) {
        const seeded = [...(window.LibApp.MockUpcomingReleases || [])];
        saveUpcoming(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [...(window.LibApp.MockUpcomingReleases || [])];
    } catch {
      return [...(window.LibApp.MockUpcomingReleases || [])];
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
    try {
      const raw = localStorage.getItem(KEYS.AUTHORS_META);
      if (!raw) {
        const seeded = { ...(window.LibApp.MockAuthorsMeta || {}) };
        saveAuthorsMeta(seeded);
        return seeded;
      }
      return JSON.parse(raw) || {};
    } catch {
      return { ...(window.LibApp.MockAuthorsMeta || {}) };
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
    try {
      const raw = localStorage.getItem(KEYS.GOALS);
      if (!raw) {
        const seeded = [...(window.LibApp.MockGoals || [])];
        saveGoals(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [...(window.LibApp.MockGoals || [])];
    } catch {
      return [...(window.LibApp.MockGoals || [])];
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
    try {
      const raw = localStorage.getItem(KEYS.CHALLENGES);
      if (!raw) {
        const seeded = JSON.parse(JSON.stringify(window.LibApp.MockChallengesState || { presetLinks: {}, custom: [] }));
        saveChallenges(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return {
        presetLinks: (parsed && parsed.presetLinks) || {},
        presetConfig: (parsed && parsed.presetConfig) || {},
        custom: Array.isArray(parsed && parsed.custom) ? parsed.custom : []
      };
    } catch {
      return JSON.parse(JSON.stringify(window.LibApp.MockChallengesState || { presetLinks: {}, presetConfig: {}, custom: [] }));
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

  function loadReadingPartners() {
    try {
      const raw = localStorage.getItem(KEYS.PARTNERS);
      if (!raw) {
        const seeded = (window.LibApp.MockReadingPartners || []).map(window.LibApp.Models.normalizePartnerEntry);
        saveReadingPartners(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('Invalid partners');
      return parsed.map(window.LibApp.Models.normalizePartnerEntry).filter(p => p.name);
    } catch {
      return (window.LibApp.MockReadingPartners || []).map(window.LibApp.Models.normalizePartnerEntry);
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

  function resetToMockData() {
    const books = seedFreshBooks();
    const seriesMeta = { ...(window.LibApp.MockSeriesMeta || {}) };
    const collections = [...(window.LibApp.MockCollections || [])];
    const upcoming = [...(window.LibApp.MockUpcomingReleases || [])];
    const authorsMeta = { ...(window.LibApp.MockAuthorsMeta || {}) };
    const goals = [...(window.LibApp.MockGoals || [])];
    const challenges = JSON.parse(JSON.stringify(window.LibApp.MockChallengesState || { presetLinks: {}, presetConfig: {}, custom: [] }));
    const readingPartners = [...(window.LibApp.MockReadingPartners || [])];
    saveSeriesMeta(seriesMeta);
    saveCollections(collections);
    saveUpcoming(upcoming);
    saveAuthorsMeta(authorsMeta);
    saveGoals(goals);
    saveChallenges(challenges);
    saveReadingPartners(readingPartners);
    return { books, seriesMeta, collections, upcoming, authorsMeta, goals, challenges, readingPartners };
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
    loadReadingPartners,
    saveReadingPartners,
    resetToMockData
  };
})();
