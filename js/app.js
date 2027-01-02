/* ============================================================
   BIBLIOTHECA — Controlador Principal v2
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.App = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;
  const Storage = window.LibApp.Storage;

  const state = {
    activeTab: 'overview',
    books: [],
    prefs: {},
    seriesMeta: {},
    collections: [],
    customShelves: [],
    upcomingReleases: [],
    authorsMeta: {},
    goals: [],
    challenges: { presetLinks: {}, presetConfig: {}, custom: [] },
    challengeBank: { customItems: [], progress: {}, pinnedIds: [] },
    readingPartners: [],
    modalBookId: null,
    modalAuthorName: null
  };

  let resizeTimer = null;

  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `${icon('checkCircle', 16)} <span>${M.escapeHtml(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3000);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const deskIcon = document.getElementById('theme-icon-desktop');
    const deskLabel = document.getElementById('theme-label-desktop');
    const mobBtn = document.getElementById('btn-theme-toggle-mobile');

    const nextIsLight = theme === 'dark';
    const ic = icon(nextIsLight ? 'sun' : 'moon', 17);
    if (deskIcon) deskIcon.innerHTML = ic;
    if (deskLabel) deskLabel.textContent = nextIsLight ? 'Modo Claro' : 'Modo Escuro';
    if (mobBtn) mobBtn.innerHTML = ic;
  }

  function pruneOrphanAuthors() {
    const activeKeys = new Set(
      (state.books || [])
        .filter(b => !M.isFormer(b) && b.author && b.author.trim())
        .map(b => b.author.trim().toLowerCase())
    );
    const meta = state.authorsMeta || {};
    const nextMeta = {};
    let removed = 0;
    Object.entries(meta).forEach(([k, prof]) => {
      const kNorm = String(k || '').trim().toLowerCase();
      const nameNorm = prof && prof.name ? String(prof.name).trim().toLowerCase() : kNorm;
      if (activeKeys.has(kNorm) || activeKeys.has(nameNorm)) {
        nextMeta[k] = prof;
      } else {
        removed += 1;
      }
    });
    if (removed > 0) {
      state.authorsMeta = nextMeta;
      Storage.saveAuthorsMeta(state.authorsMeta);
    }
    return removed;
  }

  function updateSidebarBadges() {
    const owned = state.books.filter(M.isOwned);
    const physBadge = document.getElementById('badge-physical');
    const digBadge = document.getElementById('badge-digital');
    const readBadge = document.getElementById('badge-read');
    const catalogBadge = document.getElementById('badge-catalog');
    const wishBadge = document.getElementById('badge-wishlist');
    const somedayBadge = document.getElementById('badge-someday');
    const shelvesBadge = document.getElementById('badge-shelves');
    const seriesBadge = document.getElementById('badge-series');
    const authorsBadge = document.getElementById('badge-authors');
    const chgBadge = document.getElementById('badge-challenges');

    if (physBadge) physBadge.textContent = owned.filter(M.isPhysicalBook).length;
    if (digBadge) digBadge.textContent = owned.filter(M.isDigitalAudioBook).length;
    if (readBadge) readBadge.textContent = owned.filter(b => b.status === 'read').length;
    if (catalogBadge) catalogBadge.textContent = state.books.filter(b => !M.isFormer(b)).length;
    if (wishBadge) wishBadge.textContent = state.books.filter(b => b.status === 'wishlist').length;
    if (somedayBadge) somedayBadge.textContent = state.books.filter(b => b.status === 'someday').length;
    if (shelvesBadge) shelvesBadge.textContent = (state.customShelves || []).length;
    if (seriesBadge) seriesBadge.textContent = M.groupSeries(state.books, state.seriesMeta, 'reading').length;
    if (authorsBadge) authorsBadge.textContent = M.getRegisteredAuthors(state.books, state.authorsMeta).length;
    if (chgBadge) {
      const doneChk = Object.values((state.challengeBank && state.challengeBank.progress) || {}).filter(p => p && p.completed).length;
      chgBadge.textContent = doneChk;
    }
  }

  function syncNavActive() {
    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
    });
  }

  function updateBackupIndicator() {
    const status = Storage.getBackupStatus();
    const Supa = window.LibApp.SupabaseSync;
    const supaUser = Supa && Supa.getUser ? Supa.getUser() : null;
    const syncState = Supa && Supa.getSyncStatus ? Supa.getSyncStatus() : { status: 'idle' };

    const titleEl = document.getElementById('backup-sidebar-title');
    const subEl = document.getElementById('backup-sidebar-sub');
    const dotDesk = document.getElementById('backup-dot-desktop');
    const dotMob = document.getElementById('backup-dot-mobile');

    if (titleEl) {
      titleEl.textContent = supaUser ? 'Nuvem Ativa' : 'Conta & Backup';
    }
    if (subEl) {
      if (supaUser) {
        subEl.textContent = syncState.status === 'syncing'
          ? 'Sincronizando...'
          : (supaUser.email || 'Sincronizado');
      } else if (status.needsBackupReminder) {
        subEl.textContent = `${status.changesSinceBackup} alt. sem backup`;
      } else if (status.lastExportedAt) {
        const d = new Date(status.lastExportedAt);
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        subEl.textContent = `Backup: ${dd}/${mm}/${d.getFullYear()}`;
      } else {
        subEl.textContent = 'Entrar • Backup local';
      }
    }
    const showDot = !supaUser && status.needsBackupReminder;
    if (dotDesk) dotDesk.classList.toggle('hidden', !showDot);
    if (dotMob) dotMob.classList.toggle('hidden', !showDot);
  }

  function renderActiveView() {
    const main = document.getElementById('main-content');
    if (!main) return;
    const tip = document.getElementById('chart-tooltip');
    if (tip) tip.classList.add('hidden');

    syncNavActive();
    updateSidebarBadges();
    updateBackupIndicator();

    switch (state.activeTab) {
      case 'overview':
        window.LibApp.ViewOverview.render(main, state, actions);
        break;
      case 'home':
        window.LibApp.ViewHome.render(main, state, actions, 'physical');
        break;
      case 'digital':
        window.LibApp.ViewHome.render(main, state, actions, 'digital');
        break;
      case 'read':
        window.LibApp.ViewHome.renderRead(main, state, actions);
        break;
      case 'catalog':
        window.LibApp.ViewCatalog.render(main, state, actions);
        break;
      case 'wishlist':
        window.LibApp.ViewTools.renderWishlistAndStale(main, state, actions);
        break;
      case 'someday':
        window.LibApp.ViewTools.renderSomeday(main, state, actions);
        break;
      case 'shelves':
      case 'upcoming':
        window.LibApp.ViewShelves.render(main, state, actions);
        break;
      case 'raffle':
        window.LibApp.ViewTools.renderRaffle(main, state, actions);
        break;
      case 'series':
        window.LibApp.ViewTools.renderSeries(main, state, actions);
        break;
      case 'authors':
        window.LibApp.ViewAuthors.render(main, state, actions);
        break;
      case 'challenges':
        window.LibApp.ViewChallenges.render(main, state, actions);
        break;
      case 'stats':
        window.LibApp.ViewStats.render(main, state, actions);
        break;
      default:
        window.LibApp.ViewOverview.render(main, state, actions);
    }
  }

  let pendingSwReload = false;

  function openModal() {
    const backdrop = document.getElementById('modal-backdrop');
    backdrop.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    const backdrop = document.getElementById('modal-backdrop');
    backdrop.classList.add('hidden');
    document.body.style.overflow = '';
    state.modalBookId = null;
    state.modalAuthorName = null;
    if (pendingSwReload) {
      pendingSwReload = false;
      window.location.reload();
    }
  }

  const actions = {
    navigate(tab) {
      state.activeTab = tab;
      renderActiveView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    updatePrefs(patch) {
      state.prefs = { ...state.prefs, ...patch };
      Storage.savePrefs(state.prefs);
      if (patch.theme) applyTheme(state.prefs.theme);
      renderActiveView();
    },

    openBookDetail(bookId) {
      const book = state.books.find(b => b.id === bookId);
      if (!book) return;
      state.modalBookId = bookId;
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalBook.renderDetail(dialog, book, actions, state);
      openModal();
    },

    openAddBook(defaults) {
      state.modalBookId = null;
      let effectiveDefaults = defaults || null;
      if (!effectiveDefaults) {
        if (state.activeTab === 'digital') effectiveDefaults = { formats: ['ebook'] };
        else if (state.activeTab === 'read') effectiveDefaults = { status: 'read' };
        else if (state.activeTab === 'wishlist') effectiveDefaults = { status: 'wishlist' };
        else if (state.activeTab === 'someday') effectiveDefaults = { status: 'someday' };
      }
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalBook.renderForm(dialog, effectiveDefaults, state.books, state.collections, state.authorsMeta, state.readingPartners, actions);
      openModal();
    },

    openSagaImportModal() {
      state.modalBookId = null;
      state.modalAuthorName = null;
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.SagaImport.renderModal(dialog, state, actions);
      openModal();
    },

    openRaffleModal(initialFilters) {
      state.modalBookId = null;
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.RaffleJar.renderModal(dialog, state, actions, initialFilters || {});
      openModal();
    },

    openEditBook(bookId, overrides) {
      const book = state.books.find(b => b.id === bookId);
      if (!book) return;
      state.modalBookId = bookId;
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalBook.renderForm(dialog, { ...book, ...(overrides || {}) }, state.books, state.collections, state.authorsMeta, state.readingPartners, actions);
      openModal();
    },

    getCustomGenres() {
      return Array.isArray(state.prefs.customGenres) ? state.prefs.customGenres : [];
    },

    getKnownSeriesNames() {
      return M.groupSeries(state.books, state.seriesMeta, 'reading')
        .map(g => g.name)
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));
    },

    quickRegisterGenre(genreName) {
      const clean = String(genreName || '').trim();
      if (!clean) return '';
      const existing = [
        ...M.GENRE_SUGGESTIONS,
        ...(Array.isArray(state.prefs.customGenres) ? state.prefs.customGenres : [])
      ];
      const already = existing.find(g => g.toLowerCase() === clean.toLowerCase());
      if (already) return already;
      const nextCustom = [...(Array.isArray(state.prefs.customGenres) ? state.prefs.customGenres : []), clean];
      state.prefs = { ...state.prefs, customGenres: nextCustom };
      Storage.savePrefs(state.prefs);
      showToast(`Gênero "${clean}" adicionado!`);
      return clean;
    },

    quickRegisterAuthor(name, country) {
      const cleanName = (name || '').trim();
      if (!cleanName) return null;
      const key = cleanName.toLowerCase();
      const rawCountry = (country || '').trim();
      const cleanCountry = window.LibApp.WorldMap && window.LibApp.WorldMap.canonicalizeCountryName
        ? window.LibApp.WorldMap.canonicalizeCountryName(rawCountry)
        : rawCountry;
      const existing = state.authorsMeta[key] || {};
      const entry = {
        name: existing.name || cleanName,
        photoUrl: existing.photoUrl || '',
        country: cleanCountry || existing.country || '',
        bio: existing.bio || '',
        links: existing.links || '',
        favorite: Boolean(existing.favorite)
      };
      state.authorsMeta = { ...state.authorsMeta, [key]: entry };
      Storage.saveAuthorsMeta(state.authorsMeta);
      updateSidebarBadges();
      showToast(`Autor "${entry.name}" cadastrado na biblioteca!`);
      return {
        key,
        name: entry.name,
        country: entry.country,
        origin: entry.country.toLowerCase() === 'brasil' ? 'national' : 'international'
      };
    },

    openAuthorProfile(authorName, startInEditMode) {
      state.modalBookId = null;
      state.modalAuthorName = authorName || '';
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalAuthor.renderProfile(dialog, authorName || '', state, actions, { editMode: Boolean(startInEditMode), isNew: !authorName });
      openModal();
    },

    saveAuthorProfile(oldKey, profileData, oldAuthorName, keepModalOpen) {
      const newName = (profileData.name || oldAuthorName || '').trim();
      const newKey = newName.toLowerCase();
      const rawCountry = (profileData.country || '').trim();
      const newCountry = window.LibApp.WorldMap && window.LibApp.WorldMap.canonicalizeCountryName
        ? window.LibApp.WorldMap.canonicalizeCountryName(rawCountry)
        : rawCountry;
      const nextMeta = { ...state.authorsMeta };
      if (oldKey && oldKey !== newKey) delete nextMeta[oldKey];
      nextMeta[newKey] = {
        name: newName,
        photoUrl: profileData.photoUrl || '',
        country: newCountry,
        bio: profileData.bio || '',
        links: profileData.links || '',
        favorite: Boolean(profileData.favorite)
      };
      state.authorsMeta = nextMeta;
      Storage.saveAuthorsMeta(state.authorsMeta);

      // Sincroniza país/nacionalidade (e nome, se renomeado) nos livros deste autor para refletir no Mapa-Múndi e Estatísticas
      const matchKeys = new Set([oldKey, newKey].filter(Boolean));
      let booksChanged = false;
      state.books = state.books.map(b => {
        const bkKey = (b.author || '').trim().toLowerCase();
        if (!matchKeys.has(bkKey)) return b;
        booksChanged = true;
        const patch = { author: newName, country: newCountry };
        if (newCountry) {
          patch.origin = newCountry.toLowerCase() === 'brasil' ? 'national' : 'international';
        }
        return { ...b, ...patch };
      });
      if (booksChanged) Storage.saveBooks(state.books);

      renderActiveView();
      if (keepModalOpen) {
        state.modalAuthorName = newName;
        const dialog = document.getElementById('modal-dialog');
        window.LibApp.ModalAuthor.renderProfile(dialog, newName, state, actions, { editMode: false });
      }
      showToast(`Perfil de "${newName}" salvo e sincronizado!`);
    },

    reorderUniverseBooks(orderedIds, keepAuthorModalName) {
      // Preserva valores decimais existentes quando possível ou reatribui sequência limpa (1, 2, 3...)
      const existingMap = new Map(state.books.map(b => [b.id, b]));
      const assigned = new Map();
      let cursor = 0;
      orderedIds.forEach((id, idx) => {
        const b = existingMap.get(id);
        if (!b) return;
        const nextVal = idx + 1;
        // Se for novela/extra decimal, coloca .5 após o anterior quando conveniente, mas garante ordem estritamente crescente
        if (b.isSeriesExtra && idx === 0) {
          cursor = 0.5;
        } else if (b.isSeriesExtra) {
          cursor = Number((cursor + 0.5).toFixed(1));
        } else {
          cursor = Math.floor(cursor) + 1;
        }
        assigned.set(id, cursor > 0 ? cursor : nextVal);
      });

      state.books = state.books.map(b =>
        assigned.has(b.id) ? { ...b, readingOrder: assigned.get(b.id) } : b
      );
      Storage.saveBooks(state.books);
      renderActiveView();
      if (keepAuthorModalName) {
        const dialog = document.getElementById('modal-dialog');
        window.LibApp.ModalAuthor.renderProfile(dialog, keepAuthorModalName, state, actions);
      }
      showToast('Ordem de leitura do universo sincronizada!');
    },

    setBookReadingOrder(bookId, orderValue, keepAuthorModalName) {
      state.books = state.books.map(b =>
        b.id === bookId ? { ...b, readingOrder: orderValue } : b
      );
      Storage.saveBooks(state.books);
      renderActiveView();
      if (keepAuthorModalName) {
        const dialog = document.getElementById('modal-dialog');
        window.LibApp.ModalAuthor.renderProfile(dialog, keepAuthorModalName, state, actions);
      }
      showToast('Posição na ordem de leitura atualizada!');
    },

    closeModal,

    saveBook(bookPayload, isEdit, newlyCreatedCollections, newlyCreatedPartners) {
      if (Array.isArray(newlyCreatedCollections) && newlyCreatedCollections.length > 0) {
        const merged = [...new Set([...state.collections, ...newlyCreatedCollections])];
        state.collections = merged;
        Storage.saveCollections(merged);
      }
      if (bookPayload.genre && bookPayload.genre.trim()) {
        const gClean = bookPayload.genre.trim();
        const knownG = [...M.GENRE_SUGGESTIONS, ...(Array.isArray(state.prefs.customGenres) ? state.prefs.customGenres : [])];
        if (!knownG.some(g => g.toLowerCase() === gClean.toLowerCase())) {
          state.prefs = {
            ...state.prefs,
            customGenres: [...(Array.isArray(state.prefs.customGenres) ? state.prefs.customGenres : []), gClean]
          };
          Storage.savePrefs(state.prefs);
        }
      }
      const allPartnersInBook = [...(newlyCreatedPartners || []), ...(bookPayload.readingPartners || [])].filter(Boolean);
      if (allPartnersInBook.length > 0) {
        const existingMap = new Map(state.readingPartners.map(p => [M.normalizePartnerEntry(p).name.toLowerCase(), M.normalizePartnerEntry(p)]));
        allPartnersInBook.forEach(name => {
          const clean = String(name).trim();
          if (clean && !existingMap.has(clean.toLowerCase())) {
            existingMap.set(clean.toLowerCase(), M.normalizePartnerEntry(clean));
          }
        });
        state.readingPartners = [...existingMap.values()];
        Storage.saveReadingPartners(state.readingPartners);
      }
      if (isEdit) {
        state.books = state.books.map(b => (b.id === bookPayload.id ? bookPayload : b));
        showToast(`"${bookPayload.title}" atualizado!`);
      } else {
        state.books = [...state.books, bookPayload];
        if (M.isBorrowedOnlyBook(bookPayload)) {
          showToast(`"${bookPayload.title}" registrado como emprestado (fora da Estante Física)!`);
        } else if (M.isDigitalOnlyBook(bookPayload)) {
          if (state.activeTab === 'home') state.activeTab = 'digital';
          showToast(`"${bookPayload.title}" adicionado ao Acervo Digital!`);
        } else if (M.isPhysicalBook(bookPayload)) {
          if (state.activeTab === 'digital' && !M.isDigitalAudioBook(bookPayload)) state.activeTab = 'home';
          showToast(M.isDigitalAudioBook(bookPayload)
            ? `"${bookPayload.title}" adicionado à Estante Física e ao Acervo Digital!`
            : `"${bookPayload.title}" adicionado à Estante Física!`);
        } else {
          showToast(`"${bookPayload.title}" adicionado à biblioteca!`);
        }
      }
      // Sincroniza quantidade total de volumes da saga quando preenchida na ficha do livro
      if (bookPayload.seriesName && bookPayload.seriesType !== 'standalone' && bookPayload.seriesTotalVolumes) {
        const sKey = M.normalizeSeriesKey(bookPayload.seriesName);
        const nextTotal = Number(bookPayload.seriesTotalVolumes);
        if (sKey && nextTotal > 0) {
          const prevMeta = M.getSeriesMetaForKey(state.seriesMeta, sKey);
          const nextMetaMap = { ...state.seriesMeta };
          Object.keys(nextMetaMap).forEach(k => {
            if (k !== sKey && M.normalizeSeriesKey(k) === sKey) delete nextMetaMap[k];
          });
          nextMetaMap[sKey] = { ...prevMeta, totalVolumes: nextTotal, type: bookPayload.seriesType };
          state.seriesMeta = nextMetaMap;
          Storage.saveSeriesMeta(state.seriesMeta);
          state.books = state.books.map(b =>
            b.seriesName && M.normalizeSeriesKey(b.seriesName) === sKey
              ? { ...b, seriesTotalVolumes: nextTotal, seriesType: bookPayload.seriesType }
              : b
          );
        }
      }
      Storage.saveBooks(state.books);
      pruneOrphanAuthors();
      renderActiveView();
    },

    mergeFormatsIntoBook(existingBookId, newFormats, extraLocation, extraAudioDuration) {
      const target = state.books.find(b => b.id === existingBookId);
      if (!target) return;
      const mergedFormats = [...new Set([...(target.formats || []), ...(newFormats || [])])];
      let nextLoc = target.location || '';
      if (extraLocation && !nextLoc.toLowerCase().includes(extraLocation.toLowerCase())) {
        nextLoc = nextLoc ? `${nextLoc} / ${extraLocation}` : extraLocation;
      }
      const patch = {
        formats: mergedFormats,
        location: nextLoc,
        audioDuration: extraAudioDuration || target.audioDuration
      };
      if (target.status === 'wishlist') {
        patch.status = 'unread';
        patch.acquisitionDate = new Date().toISOString().slice(0, 10);
      }
      actions.updateBook(existingBookId, patch, false);
      actions.openBookDetail(existingBookId);
      showToast(`Novo formato adicionado a "${target.title}"!`);
    },

    updateBook(bookId, patch, keepDetailOpen) {
      let updated = null;
      let prevFavorite = false;
      state.books = state.books.map(b => {
        if (b.id === bookId) {
          prevFavorite = Boolean(b.favorite);
          updated = { ...b, ...patch };
          return updated;
        }
        return b;
      });
      Storage.saveBooks(state.books);
      if (updated && patch && typeof patch.favorite === 'boolean' && patch.favorite !== prevFavorite) {
        const prevFavIds = Array.isArray(state.prefs.recentFavoriteIds) ? state.prefs.recentFavoriteIds : [];
        const nextFavIds = patch.favorite
          ? [bookId, ...prevFavIds.filter(id => id !== bookId)].slice(0, 100)
          : prevFavIds.filter(id => id !== bookId);
        state.prefs = { ...state.prefs, recentFavoriteIds: nextFavIds };
        Storage.savePrefs(state.prefs);
      }
      if (patch && patch.author !== undefined) pruneOrphanAuthors();
      renderActiveView();
      if (keepDetailOpen && updated) {
        const dialog = document.getElementById('modal-dialog');
        window.LibApp.ModalBook.renderDetail(dialog, updated, actions, state);
      }
      if (updated) showToast(`"${updated.title}" atualizado!`);
    },

    toggleTbrBook(bookId, reopenDetail) {
      const book = state.books.find(b => b.id === bookId);
      if (!book) return false;
      const cur = Array.isArray(state.prefs.tbrQueueIds) ? state.prefs.tbrQueueIds : [];
      const exists = cur.includes(bookId);
      const next = exists ? cur.filter(id => id !== bookId) : [bookId, ...cur];
      const nextRaffles = exists
        ? (Array.isArray(state.prefs.recentRaffleIds) ? state.prefs.recentRaffleIds.filter(id => id !== bookId) : [])
        : (Array.isArray(state.prefs.recentRaffleIds) ? state.prefs.recentRaffleIds : []);
      state.prefs = { ...state.prefs, tbrQueueIds: next, recentRaffleIds: nextRaffles };
      Storage.savePrefs(state.prefs);
      renderActiveView();
      if (reopenDetail) {
        const dialog = document.getElementById('modal-dialog');
        window.LibApp.ModalBook.renderDetail(dialog, book, actions, state);
      }
      showToast(exists ? `"${book.title}" removido da Fila Imediata.` : `"${book.title}" fixado nas Próximas Leituras!`);
      return !exists;
    },

    dismissRaffledTbr(bookId) {
      const cur = Array.isArray(state.prefs.recentRaffleIds) ? state.prefs.recentRaffleIds : [];
      const next = cur.filter(id => id !== bookId);
      state.prefs = { ...state.prefs, recentRaffleIds: next };
      Storage.savePrefs(state.prefs);
      renderActiveView();
    },

    recordRaffledBook(bookId) {
      if (!bookId) return;
      const cur = Array.isArray(state.prefs.recentRaffleIds) ? state.prefs.recentRaffleIds : [];
      const next = [bookId, ...cur.filter(id => id !== bookId)].slice(0, 10);
      state.prefs = { ...state.prefs, recentRaffleIds: next };
      Storage.savePrefs(state.prefs);
      if (state.activeTab === 'overview') renderActiveView();
    },

    openCatalogFavorites() {
      if (window.LibApp.ViewCatalog && window.LibApp.ViewCatalog.setOnlyFavoritesFilter) {
        window.LibApp.ViewCatalog.setOnlyFavoritesFilter(true);
      }
      actions.navigate('catalog');
    },

    addReadingSession(bookId, sessionData) {
      const book = state.books.find(b => b.id === bookId);
      if (!book) return null;
      const existing = Array.isArray(book.readingSessions) ? [...book.readingSessions] : [];
      // Se o livro já foi lido anteriormente sem sessões explícitas, preserva a leitura original como #1
      if (existing.length === 0 && book.status === 'read') {
        const primaryFmt = M.hasFormatGroup(book, 'audio')
          ? 'audiobook'
          : (M.hasFormatGroup(book, 'digital') && !M.hasFormatGroup(book, 'physical') ? 'ebook' : 'physical');
        existing.push(M.normalizeReadingSession({
          startDate: '',
          endDate: book.readDate || '',
          format: primaryFmt,
          rating: Number(book.rating) || 0,
          notes: ''
        }));
      }
      const nextSession = M.normalizeReadingSession(sessionData);
      const merged = M.sortReadingSessions([...existing, nextSession]);
      const latest = merged[merged.length - 1] || nextSession;
      const nextReadDate = latest.endDate || book.readDate || '';
      const nextRating = nextSession.rating > 0 ? nextSession.rating : (Number(book.rating) || 0);

      let updated = null;
      state.books = state.books.map(b => {
        if (b.id !== bookId) return b;
        updated = {
          ...b,
          status: 'read',
          readingSessions: merged,
          readDate: nextReadDate,
          rating: nextRating
        };
        return updated;
      });
      Storage.saveBooks(state.books);
      renderActiveView();
      if (updated) {
        const dialog = document.getElementById('modal-dialog');
        window.LibApp.ModalBook.renderDetail(dialog, updated, actions, state);
      }
      showToast(existing.length > 0 ? 'Releitura registrada no histórico!' : 'Leitura registrada no histórico!');
      return nextSession;
    },

    deleteReadingSession(bookId, sessionId) {
      const book = state.books.find(b => b.id === bookId);
      if (!book) return;
      const prev = Array.isArray(book.readingSessions) ? book.readingSessions : [];
      const next = prev.filter(s => s.id !== sessionId);
      const latest = next.length > 0 ? next[next.length - 1] : null;
      let updated = null;
      state.books = state.books.map(b => {
        if (b.id !== bookId) return b;
        updated = {
          ...b,
          readingSessions: next,
          readDate: latest ? (latest.endDate || b.readDate) : b.readDate
        };
        return updated;
      });
      Storage.saveBooks(state.books);
      renderActiveView();
      if (updated) {
        const dialog = document.getElementById('modal-dialog');
        window.LibApp.ModalBook.renderDetail(dialog, updated, actions, state);
      }
      showToast('Registro de leitura removido.');
    },

    openCustomShelvesModal(opts) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalCustomShelves.render(dialog, state, actions, opts || {});
      openModal();
    },

    openBookPickerModal(config) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.BookPicker.renderModal(dialog, config, actions);
      openModal();
    },

    createCustomShelf(name, description, initialBookId) {
      const clean = String(name || '').trim();
      if (!clean) return null;
      const existing = (state.customShelves || []).find(s => s.name.toLowerCase() === clean.toLowerCase());
      if (existing) {
        if (initialBookId && !(existing.bookIds || []).includes(initialBookId)) {
          actions.toggleBookInCustomShelf(existing.id, initialBookId, false);
        } else {
          showToast(`A prateleira "${existing.name}" já existe.`);
        }
        return existing;
      }
      const created = M.normalizeCustomShelf({
        name: clean,
        description: String(description || '').trim(),
        bookIds: initialBookId ? [initialBookId] : [],
        sortOrder: (state.customShelves || []).length
      }, (state.customShelves || []).length);
      state.customShelves = [...(state.customShelves || []), created];
      Storage.saveCustomShelves(state.customShelves);
      renderActiveView();
      showToast(`Prateleira "${created.name}" criada!`);
      return created;
    },

    renameCustomShelf(shelfId, name, description) {
      const clean = String(name || '').trim();
      if (!clean) return;
      state.customShelves = (state.customShelves || []).map(s =>
        s.id === shelfId ? { ...s, name: clean, description: String(description || '').trim() } : s
      );
      Storage.saveCustomShelves(state.customShelves);
      renderActiveView();
      showToast(`Prateleira atualizada para "${clean}"!`);
    },

    deleteCustomShelf(shelfId) {
      const target = (state.customShelves || []).find(s => s.id === shelfId);
      state.customShelves = (state.customShelves || []).filter(s => s.id !== shelfId);
      Storage.saveCustomShelves(state.customShelves);
      renderActiveView();
      if (target) showToast(`Prateleira "${target.name}" excluída.`);
    },

    toggleBookInCustomShelf(shelfId, bookId, reopenDetail) {
      let added = false;
      let shelfName = '';
      state.customShelves = (state.customShelves || []).map(s => {
        if (s.id !== shelfId) return s;
        shelfName = s.name;
        const cur = Array.isArray(s.bookIds) ? s.bookIds : [];
        if (cur.includes(bookId)) {
          added = false;
          return { ...s, bookIds: cur.filter(id => id !== bookId) };
        }
        added = true;
        return { ...s, bookIds: [...cur, bookId] };
      });
      Storage.saveCustomShelves(state.customShelves);
      renderActiveView();
      if (reopenDetail) {
        const book = state.books.find(b => b.id === bookId);
        if (book) {
          const dialog = document.getElementById('modal-dialog');
          window.LibApp.ModalBook.renderDetail(dialog, book, actions, state);
        }
      }
      if (shelfName) {
        showToast(added ? `Adicionado à prateleira "${shelfName}"!` : `Removido da prateleira "${shelfName}".`);
      }
    },

    openCatalogWithCustomShelf(shelfId) {
      if (window.LibApp.ViewCatalog && window.LibApp.ViewCatalog.setCustomShelfFilter) {
        window.LibApp.ViewCatalog.setCustomShelfFilter(shelfId || 'all');
      }
      actions.navigate('catalog');
    },

    deleteBook(bookId) {
      const target = state.books.find(b => b.id === bookId);
      state.books = state.books.filter(b => b.id !== bookId);
      Storage.saveBooks(state.books);
      let shelvesChanged = false;
      state.customShelves = (state.customShelves || []).map(s => {
        if (!(s.bookIds || []).includes(bookId)) return s;
        shelvesChanged = true;
        return { ...s, bookIds: s.bookIds.filter(id => id !== bookId) };
      });
      if (shelvesChanged) Storage.saveCustomShelves(state.customShelves);
      const tbrCur = Array.isArray(state.prefs.tbrQueueIds) ? state.prefs.tbrQueueIds : [];
      const rafCur = Array.isArray(state.prefs.recentRaffleIds) ? state.prefs.recentRaffleIds : [];
      const favCur = Array.isArray(state.prefs.recentFavoriteIds) ? state.prefs.recentFavoriteIds : [];
      if (tbrCur.includes(bookId) || rafCur.includes(bookId) || favCur.includes(bookId)) {
        state.prefs = {
          ...state.prefs,
          tbrQueueIds: tbrCur.filter(id => id !== bookId),
          recentRaffleIds: rafCur.filter(id => id !== bookId),
          recentFavoriteIds: favCur.filter(id => id !== bookId)
        };
        Storage.savePrefs(state.prefs);
      }
      pruneOrphanAuthors();
      renderActiveView();
      if (target) showToast(`"${target.title}" removido da biblioteca.`);
    },

    bulkUpdateBooks(bookIds, patch) {
      const idSet = new Set(Array.isArray(bookIds) ? bookIds : []);
      if (idSet.size === 0 || !patch) return 0;
      let changed = 0;
      state.books = state.books.map(b => {
        if (!idSet.has(b.id)) return b;
        changed += 1;
        const next = { ...b };
        if (patch.status) {
          next.status = patch.status;
          if (patch.status === 'wishlist' || patch.status === 'someday') {
            next.formats = [];
          } else if (!next.formats || next.formats.length === 0) {
            next.formats = Array.isArray(patch.formats) && patch.formats.length > 0 ? [...patch.formats] : ['physical'];
          }
        }
        if (Array.isArray(patch.formats) && patch.formats.length > 0 && next.status !== 'wishlist' && next.status !== 'someday') {
          next.formats = [...patch.formats];
        } else if (Array.isArray(patch.formats) && patch.formats.length > 0 && !patch.status && (next.status === 'wishlist' || next.status === 'someday')) {
          next.status = 'unread';
          next.formats = [...patch.formats];
        }
        return next;
      });
      if (changed > 0) {
        Storage.saveBooks(state.books);
        renderActiveView();
        showToast(`${changed} livro${changed === 1 ? '' : 's'} atualizado${changed === 1 ? '' : 's'}!`);
      }
      return changed;
    },

    bulkDeleteBooks(bookIds) {
      const idSet = new Set(Array.isArray(bookIds) ? bookIds : []);
      if (idSet.size === 0) return 0;
      const before = state.books.length;
      state.books = state.books.filter(b => !idSet.has(b.id));
      const removed = before - state.books.length;
      if (removed > 0) {
        Storage.saveBooks(state.books);
        let shelvesChanged = false;
        state.customShelves = (state.customShelves || []).map(s => {
          const nextIds = (s.bookIds || []).filter(id => !idSet.has(id));
          if (nextIds.length === (s.bookIds || []).length) return s;
          shelvesChanged = true;
          return { ...s, bookIds: nextIds };
        });
        if (shelvesChanged) Storage.saveCustomShelves(state.customShelves);
        pruneOrphanAuthors();
        renderActiveView();
        showToast(`${removed} livro${removed === 1 ? '' : 's'} excluído${removed === 1 ? '' : 's'}.`);
      }
      return removed;
    },

    getLastSagaImport() {
      try {
        const raw = localStorage.getItem('biblio_last_saga_import');
        if (!raw) return null;
        const rec = JSON.parse(raw);
        if (!rec || !Array.isArray(rec.createdBookIds) || rec.createdBookIds.length === 0) return null;
        const existingSet = new Set(state.books.map(b => b.id));
        const activeIds = rec.createdBookIds.filter(id => existingSet.has(id));
        if (activeIds.length === 0) {
          localStorage.removeItem('biblio_last_saga_import');
          return null;
        }
        return { ...rec, activeCount: activeIds.length, activeIds };
      } catch {
        return null;
      }
    },

    undoLastSagaImport() {
      const rec = actions.getLastSagaImport();
      if (!rec) return 0;
      const idSet = new Set(rec.activeIds);
      const before = state.books.length;
      state.books = state.books.filter(b => !idSet.has(b.id));
      const removed = before - state.books.length;

      const createdKeys = new Set(Array.isArray(rec.createdSagaKeys) ? rec.createdSagaKeys : []);
      if (createdKeys.size > 0) {
        const usedKeys = new Set(
          state.books
            .filter(b => b.seriesName)
            .map(b => M.normalizeSeriesKey(b.seriesName))
        );
        const nextMeta = { ...state.seriesMeta };
        let metaChanged = false;
        createdKeys.forEach(k => {
          if (!usedKeys.has(k) && nextMeta[k]) {
            delete nextMeta[k];
            metaChanged = true;
          }
        });
        if (metaChanged) {
          state.seriesMeta = nextMeta;
          Storage.saveSeriesMeta(state.seriesMeta);
        }
      }

      try { localStorage.removeItem('biblio_last_saga_import'); } catch { /* ignore */ }
      Storage.saveBooks(state.books);
      pruneOrphanAuthors();
      renderActiveView();
      showToast(`Importação desfeita: ${removed} livro${removed === 1 ? '' : 's'} removido${removed === 1 ? '' : 's'}.`);
      return removed;
    },

    moveSomedayToWishlist(bookId) {
      const target = state.books.find(b => b.id === bookId);
      if (!target) return;
      state.books = state.books.map(b =>
        b.id === bookId ? { ...b, status: 'wishlist' } : b
      );
      Storage.saveBooks(state.books);
      renderActiveView();
      showToast(`"${target.title}" movido para a Wishlist!`);
    },

    acquireWishlistBook(bookId) {
      const target = state.books.find(b => b.id === bookId);
      if (!target) return;
      const desired = M.normalizeFormatId(target.wishlistDesiredFormat) || 'physical';
      const nextFormats = target.formats && target.formats.length > 0
        ? [...new Set([...target.formats, desired])]
        : [desired];
      actions.updateBook(bookId, {
        status: 'unread',
        formats: nextFormats,
        acquisitionDate: new Date().toISOString().slice(0, 10)
      }, false);
      showToast(`"${target.title}" movido para o seu acervo!`);
    },

    reorderBooksManual(visibleOrderedIds, sourceId, targetId, insertAfter) {
      const ids = visibleOrderedIds.filter(id => id !== sourceId);
      const targetIdx = ids.indexOf(targetId);
      if (targetIdx === -1) return;
      const insertIdx = insertAfter ? targetIdx + 1 : targetIdx;
      ids.splice(insertIdx, 0, sourceId);

      const remaining = state.books
        .filter(b => !ids.includes(b.id))
        .sort((a, b) => (a.manualOrder ?? 9999) - (b.manualOrder ?? 9999))
        .map(b => b.id);
      const fullOrder = [...ids, ...remaining];
      const orderMap = new Map(fullOrder.map((id, idx) => [id, idx]));

      state.books = state.books.map(b => ({
        ...b,
        manualOrder: orderMap.has(b.id) ? orderMap.get(b.id) : b.manualOrder
      }));
      state.prefs = { ...state.prefs, shelfSort: 'manual' };

      Storage.saveBooks(state.books);
      Storage.savePrefs(state.prefs);
      renderActiveView();
      showToast('Ordem manual da estante salva!');
    },

    // ---- Series Meta, Shared Reading Sync & Custom Collections ----
    createSeries(seriesData, linkedBookIds) {
      const cleanName = M.cleanSeriesDisplayName(seriesData && seriesData.name);
      if (!cleanName) {
        showToast('Informe o nome da saga.');
        return false;
      }
      const canonKey = M.normalizeSeriesKey(cleanName);
      const type = seriesData.type && seriesData.type !== 'standalone' ? seriesData.type : 'saga';
      const defaultTot = (M.SERIES_TYPES.find(t => t.id === type) || {}).defaultTotal || 0;
      const totalVolumes = seriesData.totalVolumes && Number(seriesData.totalVolumes) >= 1
        ? Math.round(Number(seriesData.totalVolumes))
        : (defaultTot || null);
      const prevMeta = M.getSeriesMetaForKey(state.seriesMeta, canonKey);
      const nextMetaMap = { ...state.seriesMeta };
      Object.keys(nextMetaMap).forEach(k => {
        if (k !== canonKey && M.normalizeSeriesKey(k) === canonKey) delete nextMetaMap[k];
      });
      const explicitReadingStatus = M.normalizeSeriesReadingStatus(seriesData.readingStatus)
        || M.normalizeSeriesReadingStatus(prevMeta.readingStatus)
        || (prevMeta.abandoned ? 'abandoned' : 'not_started');
      nextMetaMap[canonKey] = {
        ...prevMeta,
        displayName: cleanName,
        type,
        totalVolumes,
        author: String(seriesData.author || prevMeta.author || '').trim(),
        genre: String(seriesData.genre || prevMeta.genre || '').trim(),
        universe: String(seriesData.universe || prevMeta.universe || '').trim(),
        releaseStatus: seriesData.releaseStatus || prevMeta.releaseStatus || 'completed',
        nextVolumeYear: String(seriesData.nextVolumeYear || '').trim(),
        readingStatus: explicitReadingStatus,
        abandoned: explicitReadingStatus === 'abandoned',
        createdManually: true
      };
      state.seriesMeta = nextMetaMap;
      Storage.saveSeriesMeta(state.seriesMeta);

      const linkSet = new Set(Array.isArray(linkedBookIds) ? linkedBookIds : []);
      if (linkSet.size > 0) {
        let volCursor = 1;
        state.books = state.books.map(b => {
          if (!linkSet.has(b.id)) return b;
          const nextVol = b.volumeNumber !== null && b.volumeNumber !== undefined ? b.volumeNumber : volCursor++;
          return {
            ...b,
            seriesType: type,
            seriesName: cleanName,
            volumeNumber: nextVol,
            seriesTotalVolumes: totalVolumes || b.seriesTotalVolumes
          };
        });
        Storage.saveBooks(state.books);
      }

      renderActiveView();
      showToast(`Saga "${cleanName}" adicionada!`);
      return true;
    },

    importSagasBulk(parsedSagas) {
      const list = Array.isArray(parsedSagas) ? parsedSagas.filter(s => s && s.name && Array.isArray(s.books) && s.books.length > 0) : [];
      if (list.length === 0) return { ok: false, sagasCount: 0, createdCount: 0, linkedCount: 0 };

      const normTitle = str => String(str || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

      const nextSeriesMeta = { ...state.seriesMeta };
      const nextAuthorsMeta = { ...state.authorsMeta };
      const nextBooks = [...state.books];
      const nextCustomGenres = Array.isArray(state.prefs.customGenres) ? [...state.prefs.customGenres] : [];
      let prefsChanged = false;
      let authorsChanged = false;
      let createdCount = 0;
      let linkedCount = 0;
      const createdBookIds = [];
      const createdSagaKeys = [];

      const ensureGenre = g => {
        const clean = String(g || '').trim();
        if (!clean) return;
        const known = [...M.GENRE_SUGGESTIONS, ...nextCustomGenres];
        if (!known.some(x => x.toLowerCase() === clean.toLowerCase())) {
          nextCustomGenres.push(clean);
          prefsChanged = true;
        }
      };

      list.forEach((saga, sagaIdx) => {
        const cleanSagaName = M.cleanSeriesDisplayName(saga.name);
        const canonKey = M.normalizeSeriesKey(cleanSagaName);
        if (!canonKey) return;

        const prevMeta = M.getSeriesMetaForKey(nextSeriesMeta, canonKey);
        const sagaAlreadyExisted = Boolean(nextSeriesMeta[canonKey]) || nextBooks.some(b => b.seriesName && M.normalizeSeriesKey(b.seriesName) === canonKey);
        if (!sagaAlreadyExisted) createdSagaKeys.push(canonKey);
        Object.keys(nextSeriesMeta).forEach(k => {
          if (k !== canonKey && M.normalizeSeriesKey(k) === canonKey) delete nextSeriesMeta[k];
        });

        const unifiedAuthor = String(saga.author || prevMeta.author || '').trim();
        const unifiedGenre = String(saga.genre || prevMeta.genre || '').trim();
        const totalVolumes = Math.max(Number(saga.totalVolumes) || 0, Number(prevMeta.totalVolumes) || 0, 1);
        const seriesType = saga.type && saga.type !== 'standalone'
          ? saga.type
          : (totalVolumes === 2 ? 'duology' : totalVolumes === 3 ? 'trilogy' : 'saga');

        nextSeriesMeta[canonKey] = {
          ...prevMeta,
          displayName: cleanSagaName,
          type: seriesType,
          totalVolumes,
          author: unifiedAuthor,
          genre: unifiedGenre,
          releaseStatus: prevMeta.releaseStatus || 'completed',
          createdManually: true
        };

        let authorCountry = '';
        let authorOrigin = '';
        if (unifiedAuthor) {
          const aKey = unifiedAuthor.toLowerCase();
          if (!nextAuthorsMeta[aKey]) {
            nextAuthorsMeta[aKey] = {
              name: unifiedAuthor,
              photoUrl: '',
              country: '',
              bio: '',
              links: '',
              favorite: false
            };
            authorsChanged = true;
          } else {
            authorCountry = nextAuthorsMeta[aKey].country || '';
            if (authorCountry) {
              authorOrigin = authorCountry.toLowerCase() === 'brasil' ? 'national' : 'international';
            }
          }
        }
        if (unifiedGenre) ensureGenre(unifiedGenre);

        saga.books.forEach((bk, bookIdx) => {
          const cleanTitle = String(bk.title || '').trim();
          if (!cleanTitle) return;
          const tk = normTitle(cleanTitle);
          const bookAuthor = unifiedAuthor || String(bk.author || '').trim();
          const bookGenre = String(bk.genre || unifiedGenre || '').trim();
          if (bookGenre) ensureGenre(bookGenre);

          const existingIdx = nextBooks.findIndex(eb => {
            if (M.isFormer(eb)) return false;
            if (normTitle(eb.title) !== tk) return false;
            if (!bookAuthor || !eb.author) return true;
            return eb.author.trim().toLowerCase() === bookAuthor.toLowerCase();
          });

          if (existingIdx >= 0) {
            const eb = nextBooks[existingIdx];
            nextBooks[existingIdx] = {
              ...eb,
              author: eb.author || bookAuthor,
              genre: eb.genre || bookGenre,
              seriesType,
              seriesName: cleanSagaName,
              volumeNumber: bk.volumeNumber !== undefined && bk.volumeNumber !== null ? bk.volumeNumber : eb.volumeNumber,
              readingOrder: bk.readingOrder !== undefined && bk.readingOrder !== null ? bk.readingOrder : (bookIdx + 1),
              seriesTotalVolumes: totalVolumes,
              isSeriesExtra: Boolean(bk.isSeriesExtra),
              extraLabel: bk.isSeriesExtra ? (bk.extraLabel || eb.extraLabel || 'Novela / Extra') : eb.extraLabel
            };
            linkedCount += 1;
          } else {
            const st = bk.status || 'unread';
            const fmts = (st === 'wishlist' || st === 'someday')
              ? []
              : (Array.isArray(bk.formats) && bk.formats.length > 0 ? bk.formats : ['physical']);
            const spineColor = window.LibApp.SagaImport && window.LibApp.SagaImport.pickSpineColor
              ? window.LibApp.SagaImport.pickSpineColor(sagaIdx, bookIdx)
              : '#5C2323';

            const newBook = M.normalizeBook({
              title: cleanTitle,
              author: bookAuthor,
              genre: bookGenre,
              status: st,
              formats: fmts,
              pages: bk.pages || null,
              year: bk.year || null,
              country: authorCountry,
              origin: authorOrigin,
              coverUrl: '',
              spineColor,
              seriesType,
              seriesName: cleanSagaName,
              volumeNumber: bk.volumeNumber !== undefined && bk.volumeNumber !== null ? bk.volumeNumber : (bookIdx + 1),
              readingOrder: bk.readingOrder !== undefined && bk.readingOrder !== null ? bk.readingOrder : (bookIdx + 1),
              seriesTotalVolumes: totalVolumes,
              isSeriesExtra: Boolean(bk.isSeriesExtra),
              extraLabel: bk.isSeriesExtra ? (bk.extraLabel || 'Novela / Extra') : '',
              manualOrder: nextBooks.length
            });
            nextBooks.push(newBook);
            createdBookIds.push(newBook.id);
            createdCount += 1;
          }
        });
      });

      state.seriesMeta = nextSeriesMeta;
      state.books = nextBooks;
      Storage.saveSeriesMeta(state.seriesMeta);
      Storage.saveBooks(state.books);
      if (authorsChanged) {
        state.authorsMeta = nextAuthorsMeta;
        Storage.saveAuthorsMeta(state.authorsMeta);
      }
      if (prefsChanged) {
        state.prefs = { ...state.prefs, customGenres: nextCustomGenres };
        Storage.savePrefs(state.prefs);
      }
      if (createdBookIds.length > 0) {
        try {
          localStorage.setItem('biblio_last_saga_import', JSON.stringify({
            createdBookIds,
            createdSagaKeys,
            sagasCount: list.length,
            createdAt: new Date().toISOString()
          }));
        } catch { /* ignore */ }
      }
      pruneOrphanAuthors();
      renderActiveView();

      const parts = [];
      if (createdCount > 0) parts.push(`${createdCount} livro${createdCount === 1 ? '' : 's'} cadastrado${createdCount === 1 ? '' : 's'}`);
      if (linkedCount > 0) parts.push(`${linkedCount} vinculado${linkedCount === 1 ? '' : 's'}`);
      showToast(`${list.length} saga${list.length === 1 ? '' : 's'} importada${list.length === 1 ? '' : 's'}: ${parts.join(' e ')}!`);
      return { ok: true, sagasCount: list.length, createdCount, linkedCount };
    },

    deleteSeries(seriesKey) {
      const canonKey = M.normalizeSeriesKey(seriesKey);
      if (!canonKey) return;
      const nextMetaMap = { ...state.seriesMeta };
      Object.keys(nextMetaMap).forEach(k => {
        if (k === canonKey || M.normalizeSeriesKey(k) === canonKey) delete nextMetaMap[k];
      });
      state.seriesMeta = nextMetaMap;
      Storage.saveSeriesMeta(state.seriesMeta);

      let booksChanged = false;
      state.books = state.books.map(b => {
        if (!b.seriesName || M.normalizeSeriesKey(b.seriesName) !== canonKey) return b;
        booksChanged = true;
        return {
          ...b,
          seriesType: 'standalone',
          seriesName: '',
          volumeNumber: null,
          seriesTotalVolumes: null
        };
      });
      if (booksChanged) Storage.saveBooks(state.books);

      renderActiveView();
      showToast('Saga removida (os livros continuam no acervo).');
    },

    linkExistingBookToSeries(bookId, seriesKey, explicitVolume) {
      const canonKey = M.normalizeSeriesKey(seriesKey);
      if (!bookId || !canonKey) return;
      const allGroups = M.groupSeries(state.books, state.seriesMeta, 'reading');
      const g = allGroups.find(x => x.key === canonKey);
      if (!g) return;

      let vol = explicitVolume !== undefined && explicitVolume !== null && explicitVolume !== ''
        ? Number(explicitVolume)
        : null;
      if (vol === null || Number.isNaN(vol)) {
        const firstMissing = g.slots.find(s => s.state === 'missing');
        if (firstMissing) {
          vol = firstMissing.volume;
        } else {
          const maxVol = g.books.reduce((acc, b) => Math.max(acc, Math.floor(Number(b.volumeNumber) || 0)), 0);
          vol = maxVol + 1;
        }
      }

      const smeta = M.getSeriesMetaForKey(state.seriesMeta, canonKey);
      const firstSagaBook = [...g.books].sort((a, b) => {
        const ca = a.createdAt || '';
        const cb = b.createdAt || '';
        if (ca && cb && ca !== cb) return ca.localeCompare(cb);
        return (Number(a.volumeNumber) || 999) - (Number(b.volumeNumber) || 999);
      })[0] || null;
      let linkedTitle = '';
      state.books = state.books.map(b => {
        if (b.id !== bookId) return b;
        linkedTitle = b.title;
        return {
          ...b,
          author: b.author || (firstSagaBook && firstSagaBook.author) || g.author || '',
          genre: b.genre || (firstSagaBook && firstSagaBook.genre) || g.genre || '',
          publisher: b.publisher || (firstSagaBook && firstSagaBook.publisher) || '',
          language: b.language || (firstSagaBook && firstSagaBook.language) || '',
          country: b.country || (firstSagaBook && firstSagaBook.country) || '',
          origin: b.origin || (firstSagaBook && firstSagaBook.origin) || '',
          audioNarrator: b.audioNarrator || (firstSagaBook && firstSagaBook.audioNarrator) || '',
          audioPlatform: b.audioPlatform || (firstSagaBook && firstSagaBook.audioPlatform) || '',
          borrowedFrom: b.borrowedFrom || (firstSagaBook && firstSagaBook.borrowedFrom) || '',
          seriesType: g.type && g.type !== 'standalone' ? g.type : 'saga',
          seriesName: g.name,
          volumeNumber: vol,
          seriesTotalVolumes: Math.max(g.expectedTotal || 0, Math.ceil(vol)) || b.seriesTotalVolumes,
          universe: b.universe || g.universe || '',
          readingMode: b.readingMode === 'shared' ? 'shared' : (smeta.readingMode || 'individual'),
          readingPartners: (b.readingPartners && b.readingPartners.length > 0)
            ? b.readingPartners
            : (smeta.readingMode === 'shared' ? [...(smeta.readingPartners || [])] : [])
        };
      });
      Storage.saveBooks(state.books);
      renderActiveView();
      if (linkedTitle) {
        showToast(`"${linkedTitle}" vinculado à saga "${g.name}" (Vol. ${vol})!`);
      }
    },

    setSeriesReadingStatus(seriesKey, nextStatus) {
      const canonKey = M.normalizeSeriesKey(seriesKey);
      const validStatus = M.normalizeSeriesReadingStatus(nextStatus);
      if (!canonKey || !validStatus) return false;
      const current = M.getSeriesMetaForKey(state.seriesMeta, canonKey);
      const nextMetaMap = { ...state.seriesMeta };
      Object.keys(nextMetaMap).forEach(k => {
        if (k !== canonKey && M.normalizeSeriesKey(k) === canonKey) delete nextMetaMap[k];
      });
      nextMetaMap[canonKey] = {
        ...current,
        readingStatus: validStatus,
        abandoned: validStatus === 'abandoned'
      };
      state.seriesMeta = nextMetaMap;
      Storage.saveSeriesMeta(state.seriesMeta);
      renderActiveView();
      const label = M.getSeriesReadingStatusMeta(validStatus).label;
      showToast(`Status da saga atualizado para "${label}".`);
      return true;
    },

    toggleSeriesAbandoned(seriesKey) {
      const canonKey = M.normalizeSeriesKey(seriesKey);
      const current = M.getSeriesMetaForKey(state.seriesMeta, canonKey);
      const wasAbandoned = current.readingStatus === 'abandoned' || Boolean(current.abandoned);
      const nextAbandoned = !wasAbandoned;
      const nextStatus = nextAbandoned ? 'abandoned' : 'in_progress';
      const nextMetaMap = { ...state.seriesMeta };
      Object.keys(nextMetaMap).forEach(k => {
        if (k !== canonKey && M.normalizeSeriesKey(k) === canonKey) delete nextMetaMap[k];
      });
      nextMetaMap[canonKey] = { ...current, readingStatus: nextStatus, abandoned: nextAbandoned };
      state.seriesMeta = nextMetaMap;
      Storage.saveSeriesMeta(state.seriesMeta);
      renderActiveView();
      showToast(nextAbandoned ? 'Saga marcada como abandonada.' : 'Saga retomada!');
    },

    propagateSagaInfoFromFirstBook(seriesKey) {
      const canonKey = M.normalizeSeriesKey(seriesKey);
      if (!canonKey) return 0;
      const members = state.books.filter(b => !M.isFormer(b) && b.seriesName && M.normalizeSeriesKey(b.seriesName) === canonKey);
      if (members.length < 2) {
        showToast('É preciso ter pelo menos 2 livros na saga para sincronizar os dados.');
        return 0;
      }
      const sorted = [...members].sort((a, b) => {
        const ca = a.createdAt || '';
        const cb = b.createdAt || '';
        if (ca && cb && ca !== cb) return ca.localeCompare(cb);
        return (Number(a.volumeNumber) || 999) - (Number(b.volumeNumber) || 999);
      });
      const pick = field => {
        const firstVal = sorted[0][field];
        if (firstVal !== undefined && firstVal !== null && String(firstVal).trim() !== '') return firstVal;
        const alt = sorted.find(b => b[field] !== undefined && b[field] !== null && String(b[field]).trim() !== '');
        return alt ? alt[field] : '';
      };
      const seedAuthor = pick('author');
      const seedPublisher = pick('publisher');
      const seedGenre = pick('genre');
      const seedLanguage = pick('language');
      const seedCountry = pick('country');
      const seedOrigin = pick('origin');
      const seedNarrator = pick('audioNarrator');
      const seedPlatform = pick('audioPlatform');
      const seedBorrowedFrom = pick('borrowedFrom');

      let updatedCount = 0;
      state.books = state.books.map(b => {
        if (M.isFormer(b) || !b.seriesName || M.normalizeSeriesKey(b.seriesName) !== canonKey) return b;
        const patch = {};
        if (!b.author && seedAuthor) patch.author = seedAuthor;
        if (!b.publisher && seedPublisher) patch.publisher = seedPublisher;
        if (!b.genre && seedGenre) patch.genre = seedGenre;
        if (!b.language && seedLanguage) patch.language = seedLanguage;
        if (!b.country && seedCountry) patch.country = seedCountry;
        if (!b.origin && seedOrigin) patch.origin = seedOrigin;
        if (!b.audioNarrator && seedNarrator) patch.audioNarrator = seedNarrator;
        if (!b.audioPlatform && seedPlatform) patch.audioPlatform = seedPlatform;
        if (!b.borrowedFrom && seedBorrowedFrom) patch.borrowedFrom = seedBorrowedFrom;
        if (Object.keys(patch).length === 0) return b;
        updatedCount += 1;
        return { ...b, ...patch };
      });
      if (updatedCount > 0) {
        Storage.saveBooks(state.books);
        renderActiveView();
        showToast(`Dados gerais aplicados a ${updatedCount} livro${updatedCount === 1 ? '' : 's'} da saga!`);
      } else {
        showToast('Todos os livros desta saga já possuem os dados gerais preenchidos.');
      }
      return updatedCount;
    },

    mergeSeries(fromKey, intoKey) {
      const srcKey = M.normalizeSeriesKey(fromKey);
      const dstKey = M.normalizeSeriesKey(intoKey);
      if (!srcKey || !dstKey || srcKey === dstKey) return;
      const allGroups = M.groupSeries(state.books, state.seriesMeta, 'reading');
      const dstGroup = allGroups.find(g => g.key === dstKey);
      const srcGroup = allGroups.find(g => g.key === srcKey);
      if (!dstGroup || !srcGroup) return;

      const srcMeta = M.getSeriesMetaForKey(state.seriesMeta, srcKey);
      const dstMeta = M.getSeriesMetaForKey(state.seriesMeta, dstKey);
      const mergedPartners = [...new Set([...(dstMeta.readingPartners || []), ...(srcMeta.readingPartners || [])])];
      const nextMetaMap = { ...state.seriesMeta };
      Object.keys(nextMetaMap).forEach(k => {
        const nk = M.normalizeSeriesKey(k);
        if (nk === srcKey || (nk === dstKey && k !== dstKey)) delete nextMetaMap[k];
      });
      const mergedReadingStatus = M.normalizeSeriesReadingStatus(dstMeta.readingStatus)
        || M.normalizeSeriesReadingStatus(srcMeta.readingStatus)
        || '';
      nextMetaMap[dstKey] = {
        ...srcMeta,
        ...dstMeta,
        displayName: dstGroup.name,
        type: dstGroup.type,
        ...(mergedReadingStatus ? { readingStatus: mergedReadingStatus, abandoned: mergedReadingStatus === 'abandoned' } : {}),
        readingPartners: mergedPartners,
        readingMode: mergedPartners.length > 0 ? 'shared' : (dstMeta.readingMode || 'individual')
      };
      state.seriesMeta = nextMetaMap;
      Storage.saveSeriesMeta(state.seriesMeta);

      state.books = state.books.map(b => {
        if (!b.seriesName || M.normalizeSeriesKey(b.seriesName) !== srcKey) return b;
        return {
          ...b,
          seriesName: dstGroup.name,
          seriesType: dstGroup.type !== 'standalone' ? dstGroup.type : b.seriesType,
          seriesTotalVolumes: dstGroup.expectedTotal || b.seriesTotalVolumes,
          universe: dstGroup.universe || b.universe
        };
      });
      Storage.saveBooks(state.books);
      renderActiveView();
      showToast(`"${srcGroup.name}" unificada em "${dstGroup.name}"!`);
    },

    reorderSeriesBooks(orderedIds, orderMode) {
      const mode = orderMode || 'reading';
      if (mode === 'reading') {
        actions.reorderUniverseBooks(orderedIds, null);
        return;
      }
      const field = mode === 'publication' ? 'publicationOrder' : 'recommendedOrder';
      const existingMap = new Map(state.books.map(b => [b.id, b]));
      const assigned = new Map();
      let cursor = 0;
      orderedIds.forEach((id, idx) => {
        const b = existingMap.get(id);
        if (!b) return;
        if (b.isSeriesExtra && idx === 0) cursor = 0.5;
        else if (b.isSeriesExtra) cursor = Number((cursor + 0.5).toFixed(1));
        else cursor = Math.floor(cursor) + 1;
        assigned.set(id, cursor > 0 ? cursor : idx + 1);
      });
      state.books = state.books.map(b =>
        assigned.has(b.id) ? { ...b, [field]: assigned.get(b.id) } : b
      );
      Storage.saveBooks(state.books);
      renderActiveView();
      showToast(mode === 'publication' ? 'Ordem de publicação atualizada!' : 'Ordem recomendada atualizada!');
    },

    updateSeriesMeta(seriesKey, metaPatch, applyToVolumes, newlyCreatedPartners, bookEdits) {
      const oldKey = M.normalizeSeriesKey(seriesKey);
      const renamedName = metaPatch.newName ? M.cleanSeriesDisplayName(metaPatch.newName) : '';
      const targetKey = renamedName ? M.normalizeSeriesKey(renamedName) : oldKey;

      const prevOldMeta = M.getSeriesMetaForKey(state.seriesMeta, oldKey);
      const prevTargetMeta = targetKey !== oldKey ? M.getSeriesMetaForKey(state.seriesMeta, targetKey) : {};
      const nextMetaMap = { ...state.seriesMeta };
      Object.keys(nextMetaMap).forEach(k => {
        const nk = M.normalizeSeriesKey(k);
        if (nk === oldKey || (nk === targetKey && k !== targetKey)) delete nextMetaMap[k];
      });
      const mergedEntry = { ...prevOldMeta, ...prevTargetMeta, ...metaPatch };
      const validStatus = M.normalizeSeriesReadingStatus(metaPatch.readingStatus);
      if (validStatus) {
        mergedEntry.readingStatus = validStatus;
        mergedEntry.abandoned = validStatus === 'abandoned';
      } else if (metaPatch.abandoned !== undefined) {
        mergedEntry.abandoned = Boolean(metaPatch.abandoned);
        if (mergedEntry.abandoned) mergedEntry.readingStatus = 'abandoned';
      }
      if (renamedName) mergedEntry.displayName = renamedName;
      delete mergedEntry.newName;
      nextMetaMap[targetKey] = mergedEntry;
      state.seriesMeta = nextMetaMap;
      Storage.saveSeriesMeta(state.seriesMeta);

      const allNewPartners = [...(newlyCreatedPartners || []), ...(metaPatch.readingPartners || [])].filter(Boolean);
      if (allNewPartners.length > 0) {
        const existingMap = new Map(state.readingPartners.map(p => [M.normalizePartnerEntry(p).name.toLowerCase(), M.normalizePartnerEntry(p)]));
        allNewPartners.forEach(name => {
          const clean = String(name).trim();
          if (clean && !existingMap.has(clean.toLowerCase())) {
            existingMap.set(clean.toLowerCase(), M.normalizePartnerEntry(clean));
          }
        });
        state.readingPartners = [...existingMap.values()];
        Storage.saveReadingPartners(state.readingPartners);
      }

      const bookEditMap = new Map((Array.isArray(bookEdits) ? bookEdits : []).map(e => [e.id, e]));
      let booksChanged = false;
      state.books = state.books.map(b => {
        const bKey = b.seriesName ? M.normalizeSeriesKey(b.seriesName) : '';
        const belongsToSeries = Boolean(bKey && (bKey === oldKey || bKey === targetKey));
        const edit = bookEditMap.get(b.id);
        if (!belongsToSeries && !edit) return b;
        booksChanged = true;
        const updated = { ...b };
        if (belongsToSeries) {
          if (renamedName) updated.seriesName = renamedName;
          if (metaPatch.type && metaPatch.type !== 'standalone') updated.seriesType = metaPatch.type;
          if (metaPatch.totalVolumes !== undefined && metaPatch.totalVolumes !== null && Number(metaPatch.totalVolumes) > 0) {
            updated.seriesTotalVolumes = Number(metaPatch.totalVolumes);
          }
          if (metaPatch.universe !== undefined) {
            updated.universe = String(metaPatch.universe || '').trim();
          }
          if (applyToVolumes) {
            updated.readingMode = metaPatch.readingMode === 'shared' ? 'shared' : 'individual';
            updated.readingPartners = metaPatch.readingMode === 'shared' ? [...(metaPatch.readingPartners || [])] : [];
          }
        }
        if (edit) {
          if (edit.volumeNumber !== undefined) updated.volumeNumber = edit.volumeNumber;
          if (edit.readingOrder !== undefined) updated.readingOrder = edit.readingOrder;
          if (edit.publicationOrder !== undefined) updated.publicationOrder = edit.publicationOrder;
          if (edit.recommendedOrder !== undefined) updated.recommendedOrder = edit.recommendedOrder;
          if (edit.isSeriesExtra !== undefined) updated.isSeriesExtra = Boolean(edit.isSeriesExtra);
        }
        return updated;
      });
      if (booksChanged) Storage.saveBooks(state.books);

      renderActiveView();
      showToast('Configurações da saga salvas!');
    },

    // ---- Gerenciamento de Clubes & Parceiros de Leitura ----
    openPartnersManager() {
      window.LibApp.ViewTools.setSeriesSubTab('partners');
      actions.navigate('series');
    },

    saveReadingPartner(partnerObj, oldName) {
      const normalized = M.normalizePartnerEntry(partnerObj);
      if (!normalized.name) return;
      const oldKey = oldName ? oldName.trim().toLowerCase() : null;
      const newKey = normalized.name.toLowerCase();

      const map = new Map(state.readingPartners.map(p => {
        const np = M.normalizePartnerEntry(p);
        return [np.name.toLowerCase(), np];
      }));
      if (oldKey && oldKey !== newKey) map.delete(oldKey);
      map.set(newKey, normalized);
      state.readingPartners = [...map.values()];
      Storage.saveReadingPartners(state.readingPartners);

      // Se renomeou uma pessoa/clube, atualiza automaticamente em todos os livros e sagas
      if (oldName && oldName !== normalized.name) {
        state.books = state.books.map(b => {
          if (!(b.readingPartners || []).includes(oldName)) return b;
          return {
            ...b,
            readingPartners: [...new Set(b.readingPartners.map(x => (x === oldName ? normalized.name : x)))]
          };
        });
        Storage.saveBooks(state.books);

        const nextMeta = { ...state.seriesMeta };
        Object.keys(nextMeta).forEach(k => {
          if (nextMeta[k] && Array.isArray(nextMeta[k].readingPartners) && nextMeta[k].readingPartners.includes(oldName)) {
            nextMeta[k] = {
              ...nextMeta[k],
              readingPartners: [...new Set(nextMeta[k].readingPartners.map(x => (x === oldName ? normalized.name : x)))]
            };
          }
        });
        state.seriesMeta = nextMeta;
        Storage.saveSeriesMeta(state.seriesMeta);
      }

      renderActiveView();
      showToast(oldName ? `"${normalized.name}" atualizado!` : `"${normalized.name}" adicionado aos Clubes & Parceiros!`);
    },

    deleteReadingPartner(partnerName) {
      const key = (partnerName || '').trim().toLowerCase();
      state.readingPartners = state.readingPartners
        .map(M.normalizePartnerEntry)
        .filter(p => p.name.toLowerCase() !== key);
      Storage.saveReadingPartners(state.readingPartners);

      state.books = state.books.map(b => {
        if (!(b.readingPartners || []).some(x => x.toLowerCase() === key)) return b;
        const remaining = b.readingPartners.filter(x => x.toLowerCase() !== key);
        return {
          ...b,
          readingPartners: remaining,
          readingMode: remaining.length > 0 ? 'shared' : 'individual'
        };
      });
      Storage.saveBooks(state.books);

      const nextMeta = { ...state.seriesMeta };
      Object.keys(nextMeta).forEach(k => {
        if (nextMeta[k] && Array.isArray(nextMeta[k].readingPartners)) {
          const remaining = nextMeta[k].readingPartners.filter(x => x.toLowerCase() !== key);
          nextMeta[k] = {
            ...nextMeta[k],
            readingPartners: remaining,
            readingMode: remaining.length > 0 ? 'shared' : 'individual'
          };
        }
      });
      state.seriesMeta = nextMeta;
      Storage.saveSeriesMeta(state.seriesMeta);

      renderActiveView();
      showToast(`"${partnerName}" removido.`);
    },

    linkPartnerToSeries(partnerName, seriesKey, add) {
      const canonKey = M.normalizeSeriesKey(seriesKey);
      const curMeta = { releaseStatus: 'completed', nextVolumeYear: '', ...M.getSeriesMetaForKey(state.seriesMeta, canonKey) };
      const curPartners = curMeta.readingPartners || [];
      const nextPartners = add
        ? [...new Set([...curPartners, partnerName])]
        : curPartners.filter(x => x !== partnerName);

      const nextMetaMap = { ...state.seriesMeta };
      Object.keys(nextMetaMap).forEach(k => {
        if (k !== canonKey && M.normalizeSeriesKey(k) === canonKey) delete nextMetaMap[k];
      });
      nextMetaMap[canonKey] = {
        ...curMeta,
        readingPartners: nextPartners,
        readingMode: nextPartners.length > 0 ? 'shared' : 'individual'
      };
      state.seriesMeta = nextMetaMap;
      Storage.saveSeriesMeta(state.seriesMeta);

      state.books = state.books.map(b => {
        if (!b.seriesName || M.normalizeSeriesKey(b.seriesName) !== canonKey) return b;
        const bp = b.readingPartners || [];
        const nextBp = add ? [...new Set([...bp, partnerName])] : bp.filter(x => x !== partnerName);
        return {
          ...b,
          readingPartners: nextBp,
          readingMode: nextBp.length > 0 ? 'shared' : 'individual'
        };
      });
      Storage.saveBooks(state.books);

      renderActiveView();
      showToast(add ? `Saga vinculada a "${partnerName}"!` : `Saga desvinculada de "${partnerName}".`);
    },

    linkPartnerToBook(partnerName, bookId, add) {
      state.books = state.books.map(b => {
        if (b.id !== bookId) return b;
        const bp = b.readingPartners || [];
        const nextBp = add ? [...new Set([...bp, partnerName])] : bp.filter(x => x !== partnerName);
        return {
          ...b,
          readingPartners: nextBp,
          readingMode: nextBp.length > 0 ? 'shared' : 'individual'
        };
      });
      Storage.saveBooks(state.books);
      renderActiveView();
      showToast(add ? `Livro vinculado a "${partnerName}"!` : `Livro desvinculado de "${partnerName}".`);
    },

    addCustomCollection(name) {
      if (state.collections.includes(name)) {
        showToast('Essa coleção já existe.');
        return;
      }
      state.collections = [...state.collections, name];
      Storage.saveCollections(state.collections);
      renderActiveView();
      showToast(`Coleção "${name}" criada!`);
    },

    deleteCustomCollection(name) {
      state.collections = state.collections.filter(c => c !== name);
      state.books = state.books.map(b => ({
        ...b,
        collections: (b.collections || []).filter(c => c !== name)
      }));
      Storage.saveCollections(state.collections);
      Storage.saveBooks(state.books);
      renderActiveView();
      showToast(`Coleção "${name}" removida.`);
    },

    toggleBookInCollection(bookId, colName, add) {
      state.books = state.books.map(b => {
        if (b.id !== bookId) return b;
        const current = b.collections || [];
        const next = add ? [...new Set([...current, colName])] : current.filter(c => c !== colName);
        return { ...b, collections: next };
      });
      Storage.saveBooks(state.books);
      renderActiveView();
      showToast(add ? `Livro adicionado à coleção "${colName}"!` : `Livro removido de "${colName}".`);
    },

    // ---- Upcoming Releases (Radar / Pre-order) ----
    addUpcomingRelease(rel) {
      state.upcomingReleases = [...state.upcomingReleases, rel];
      Storage.saveUpcoming(state.upcomingReleases);
      renderActiveView();
      showToast(`"${rel.title}" adicionado ao Radar de Lançamentos!`);
    },

    toggleUpcomingPreorder(relId) {
      state.upcomingReleases = state.upcomingReleases.map(r =>
        r.id === relId ? { ...r, preOrdered: !r.preOrdered } : r
      );
      Storage.saveUpcoming(state.upcomingReleases);
      renderActiveView();
      showToast('Status de pré-venda atualizado!');
    },

    deleteUpcomingRelease(relId) {
      state.upcomingReleases = state.upcomingReleases.filter(r => r.id !== relId);
      Storage.saveUpcoming(state.upcomingReleases);
      renderActiveView();
      showToast('Lançamento removido do radar.');
    },

    promoteUpcomingToLibrary(relId) {
      const rel = state.upcomingReleases.find(r => r.id === relId);
      if (!rel) return;
      const newBook = M.normalizeBook({
        id: M.generateId(),
        title: rel.title,
        author: rel.author,
        publisher: rel.publisher,
        year: rel.expectedDate ? Number(rel.expectedDate.slice(0, 4)) : new Date().getFullYear(),
        status: 'unread',
        formats: [M.normalizeFormatId(rel.desiredFormat) || 'physical'],
        seriesType: rel.seriesName ? 'saga' : 'standalone',
        seriesName: rel.seriesName || '',
        volumeNumber: rel.volumeNumber || null,
        acquisitionDate: new Date().toISOString().slice(0, 10),
        acquisitionSource: M.hasFormatGroup([M.normalizeFormatId(rel.desiredFormat) || 'physical'], 'physical')
          ? 'bought_store'
          : (M.hasFormatGroup([rel.desiredFormat || ''], 'audio') ? 'bought_audio' : 'bought_digital'),
        purchaseLocation: rel.store || (rel.preOrdered ? 'Pré-venda' : ''),
        notes: rel.notes || '',
        manualOrder: state.books.length
      });
      state.books = [...state.books, newBook];
      state.upcomingReleases = state.upcomingReleases.filter(r => r.id !== relId);
      Storage.saveBooks(state.books);
      Storage.saveUpcoming(state.upcomingReleases);
      renderActiveView();
      showToast(`"${newBook.title}" chegou e foi movido para o seu acervo!`);
    },

    importBooks(importedBooks, replace) {
      if (replace) {
        state.books = importedBooks.map((b, idx) => ({ ...b, manualOrder: idx }));
      } else {
        const existingIds = new Set(state.books.map(b => b.id));
        const toAdd = importedBooks.map((b, idx) => ({
          ...b,
          id: existingIds.has(b.id) ? M.generateId() : b.id,
          manualOrder: state.books.length + idx
        }));
        state.books = [...state.books, ...toAdd];
      }
      Storage.saveBooks(state.books);
      if (replace) pruneOrphanAuthors();
      renderActiveView();
      showToast(`${importedBooks.length} livro(s) importado(s) com sucesso!`);
    },

    // ---- Desafios & Metas ----
    openChallengeCreator(mode, existingItem) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallenge.renderCreator(dialog, mode || 'goal', existingItem || null, state, actions);
      openModal();
    },

    openGoalDetail(goalId, focusHistory) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallenge.renderGoalDetail(dialog, goalId, state, actions, Boolean(focusHistory));
      openModal();
    },

    openPresetChallengeDetail(presetId) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallenge.renderPresetDetail(dialog, presetId, state, actions);
      openModal();
    },

    openCustomChallengeDetail(chId) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallenge.renderCustomDetail(dialog, chId, state, actions);
      openModal();
    },

    // ---- Checklist de Desafios de 1 Livro & Sorteio por Categorias ----
    openChallengeRaffle() {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallengeBank.renderRaffle(dialog, state, actions, { resetDraw: true });
      openModal();
    },

    openChecklistItemForm(editItemId) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallengeBank.renderItemForm(dialog, editItemId || null, state, actions);
      openModal();
    },

    openChecklistBookPicker(itemId) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallengeBank.renderBookPicker(dialog, itemId, state, actions);
      openModal();
    },

    openChallengeBankManager(openAddForm) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallengeBank.renderBankManager(dialog, state, actions, { openAddForm: Boolean(openAddForm) });
      openModal();
    },

    openChallengeSlotPicker(slotSpec) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallengeBank.renderSlotPicker(dialog, slotSpec, state, actions);
      openModal();
    },

    setChallengeSlotBook(slotKey, bookId, challengeId, year) {
      const ch = state.challenges || {};
      const chId = challengeId || (slotKey ? slotKey.split(':')[0] : '');
      const isAnnual = window.LibApp.ViewChallenges.isChallengeAnnual(state, chId);
      const yKey = String(year || new Date().getFullYear());

      if (isAnnual) {
        const yearly = { ...(ch.yearlyData || {}) };
        const yBucket = {
          slotLinks: { ...((yearly[yKey] && yearly[yKey].slotLinks) || {}) },
          presetLinks: { ...((yearly[yKey] && yearly[yKey].presetLinks) || {}) },
          bingo5x5: (yearly[yKey] && yearly[yKey].bingo5x5) || null
        };
        if (slotKey === 'tijolao:add') {
          if (bookId) {
            const cur = yBucket.presetLinks.tijolao || [];
            yBucket.presetLinks.tijolao = [...new Set([...cur, bookId])];
          }
        } else if (bookId) {
          yBucket.slotLinks[slotKey] = bookId;
        } else {
          delete yBucket.slotLinks[slotKey];
        }
        yearly[yKey] = yBucket;
        state.challenges = { ...ch, yearlyData: yearly };
      } else {
        const curSlotLinks = { ...(ch.slotLinks || {}) };
        if (slotKey === 'tijolao:add') {
          if (bookId) {
            const curLinks = (ch.presetLinks && ch.presetLinks.tijolao) || [];
            state.challenges = {
              ...ch,
              presetLinks: { ...(ch.presetLinks || {}), tijolao: [...new Set([...curLinks, bookId])] }
            };
          }
        } else if (bookId) {
          curSlotLinks[slotKey] = bookId;
          state.challenges = { ...ch, slotLinks: curSlotLinks };
        } else {
          delete curSlotLinks[slotKey];
          state.challenges = { ...ch, slotLinks: curSlotLinks };
        }
      }

      Storage.saveChallenges(state.challenges);
      renderActiveView();
      showToast(bookId ? 'Livro vinculado ao desafio!' : 'Vínculo removido do slot.');
    },

    toggleChallengeAnnualFlag(challengeId, isAnnual) {
      const ch = state.challenges || {};
      state.challenges = {
        ...ch,
        annualFlags: { ...(ch.annualFlags || {}), [challengeId]: Boolean(isAnnual) }
      };
      Storage.saveChallenges(state.challenges);
      renderActiveView();
      showToast(isAnnual ? 'Renovação anual ativada neste desafio.' : 'Desafio definido como contínuo.');
    },

    toggleGoalAnnualFlag(goalId, isAnnual) {
      state.goals = (state.goals || []).map(g => {
        if (g.id !== goalId) return g;
        return {
          ...g,
          durationType: isAnnual ? 'recurring_annual' : 'continuous',
          periodType: isAnnual ? 'current_year' : 'continuous'
        };
      });
      Storage.saveGoals(state.goals);
      renderActiveView();
      showToast(isAnnual ? 'Meta configurada com renovação anual.' : 'Meta alterada para contínua.');
    },

    openGenresPassportEditor(currentGenres) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallengeBank.renderGenresPassportEditor(dialog, currentGenres, state, actions);
      openModal();
    },

    // ---- Bingo Literário 5x5 (com suporte a Renovação Anual) ----
    openBingoFillModal(year) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallengeBank.renderBingoFillModal(dialog, state, actions, year);
      openModal();
    },

    openBingoCellModal(cellIndex, mode, year) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallengeBank.renderBingoCellModal(dialog, cellIndex, mode, state, actions, year);
      openModal();
    },

    saveBingoBoardForYear(board, year) {
      const ch = state.challenges || {};
      const isAnnual = window.LibApp.ViewChallenges.isChallengeAnnual(state, 'bingo');
      const yKey = String(year || new Date().getFullYear());
      if (isAnnual) {
        const yearly = { ...(ch.yearlyData || {}) };
        yearly[yKey] = {
          slotLinks: { ...((yearly[yKey] && yearly[yKey].slotLinks) || {}) },
          presetLinks: { ...((yearly[yKey] && yearly[yKey].presetLinks) || {}) },
          bingo5x5: board
        };
        state.challenges = { ...ch, yearlyData: yearly };
      } else {
        state.challenges = { ...ch, bingo5x5: board };
      }
      Storage.saveChallenges(state.challenges);
      renderActiveView();
    },

    updateBingoCell(cellIndex, patch, year) {
      const board = window.LibApp.ViewChallenges.getBingoBoardForYear(state, year);
      if (cellIndex < 0 || cellIndex >= 25) return;
      board[cellIndex] = { ...board[cellIndex], ...patch, index: cellIndex };
      actions.saveBingoBoardForYear(board, year);
      showToast('Cartela do Bingo atualizada!');
    },

    fillBingoBoardFromBank(selectedCategories, replaceAll, year) {
      const Bank = window.LibApp.ChallengesBank;
      const baseBoard = replaceAll
        ? window.LibApp.ViewChallenges.createDefaultBingo5x5()
        : window.LibApp.ViewChallenges.getBingoBoardForYear(state, year);

      const usedTitles = new Set(baseBoard.map(c => (c.title || '').toLowerCase()).filter(Boolean));
      const catSet = Array.isArray(selectedCategories) && selectedCategories.length > 0
        ? new Set(selectedCategories)
        : null;

      const pool = Bank.getAllItems(state.challengeBank).filter(it => {
        if (usedTitles.has(it.title.toLowerCase())) return false;
        if (catSet && !catSet.has(it.category)) return false;
        return true;
      });

      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }

      let cursor = 0;
      const filled = baseBoard.map(cell => {
        if (cell.title) return cell;
        if (cursor >= pool.length) return cell;
        const item = pool[cursor++];
        return {
          ...cell,
          title: item.title,
          category: item.category,
          bankId: item.id,
          isFreeSpace: false,
          stamped: false,
          bookId: ''
        };
      });

      actions.saveBingoBoardForYear(filled, year);
      showToast(cursor > 0 ? `${cursor} desafio(s) sorteado(s) na cartela 5×5!` : 'Nenhum espaço vazio para preencher.');
    },

    resetBingoBoard(year) {
      actions.saveBingoBoardForYear(window.LibApp.ViewChallenges.createDefaultBingo5x5(), year);
      showToast('Nova cartela 5×5 pronta!');
    },

    openWorldMap() {
      state.activeTab = 'authors';
      renderActiveView();
      setTimeout(() => {
        const mapEl = document.getElementById('authors-world-map-slot');
        if (mapEl) mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    },

    saveBankCustomItem(item) {
      const cur = window.LibApp.ChallengesBank.normalizeState(state.challengeBank);
      const list = [...cur.customItems];
      const isEdit = Boolean(item.id && list.some(x => x.id === item.id));
      const nextList = isEdit
        ? list.map(x => (x.id === item.id ? { ...x, title: item.title, category: item.category } : x))
        : [...list, {
            id: M.generateId('cbank_'),
            title: item.title,
            category: item.category,
            isCustom: true,
            createdAt: new Date().toISOString()
          }];
      state.challengeBank = { ...cur, customItems: nextList };
      Storage.saveChallengeBank(state.challengeBank);
      renderActiveView();
      showToast(isEdit ? 'Desafio atualizado!' : 'Novo desafio adicionado ao checklist e ao sorteio!');
    },

    deleteBankCustomItem(itemId) {
      const cur = window.LibApp.ChallengesBank.normalizeState(state.challengeBank);
      const nextProg = { ...cur.progress };
      delete nextProg[itemId];
      state.challengeBank = {
        ...cur,
        customItems: cur.customItems.filter(x => x.id !== itemId),
        progress: nextProg,
        pinnedIds: cur.pinnedIds.filter(id => id !== itemId)
      };
      Storage.saveChallengeBank(state.challengeBank);
      renderActiveView();
      showToast('Desafio removido do checklist.');
    },

    toggleChecklistItem(itemId, completed) {
      const cur = window.LibApp.ChallengesBank.normalizeState(state.challengeBank);
      const prev = cur.progress[itemId] || { completed: false, linkedBookId: '', completedAt: '' };
      state.challengeBank = {
        ...cur,
        progress: {
          ...cur.progress,
          [itemId]: {
            ...prev,
            completed: Boolean(completed),
            completedAt: completed ? new Date().toISOString() : ''
          }
        }
      };
      Storage.saveChallengeBank(state.challengeBank);
      renderActiveView();
    },

    linkBookToChecklistItem(itemId, bookId) {
      const cur = window.LibApp.ChallengesBank.normalizeState(state.challengeBank);
      const prev = cur.progress[itemId] || { completed: false, linkedBookId: '', completedAt: '' };
      state.challengeBank = {
        ...cur,
        progress: {
          ...cur.progress,
          [itemId]: {
            ...prev,
            linkedBookId: bookId || ''
          }
        }
      };
      Storage.saveChallengeBank(state.challengeBank);
      renderActiveView();
      showToast(bookId ? 'Livro vinculado ao desafio!' : 'Livro desvinculado.');
    },

    pinChecklistItem(itemId, pin, silent) {
      const cur = window.LibApp.ChallengesBank.normalizeState(state.challengeBank);
      const nextPinned = pin
        ? [itemId, ...cur.pinnedIds.filter(id => id !== itemId)]
        : cur.pinnedIds.filter(id => id !== itemId);
      state.challengeBank = { ...cur, pinnedIds: nextPinned };
      Storage.saveChallengeBank(state.challengeBank);
      renderActiveView();
      if (!silent) showToast(pin ? 'Desafio destacado no topo do checklist!' : 'Desafio desafixado.');
    },

    togglePinChecklistItem(itemId) {
      const cur = window.LibApp.ChallengesBank.normalizeState(state.challengeBank);
      const isPinned = cur.pinnedIds.includes(itemId);
      actions.pinChecklistItem(itemId, !isPinned, false);
    },

    openAnnualGoalModal(opts) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalAnnualGoal.render(dialog, state, actions, opts || {});
      openModal();
    },

    savePrimaryAnnualGoal({ existingGoalId, title, targetBooks, mandatoryBookIds }) {
      const curYear = new Date().getFullYear();
      const yKey = String(curYear);
      const cleanMandatory = Array.isArray(mandatoryBookIds) ? [...new Set(mandatoryBookIds)] : [];
      const existing = (state.goals || []).find(g => g.id === existingGoalId) || null;
      const baseCycle = {
        durationType: 'recurring_annual',
        periodType: 'current_year',
        lastCycleKey: yKey,
        startDate: `${yKey}-01-01`,
        deadlineDate: `${yKey}-12-31`
      };

      const nextGoal = existing
        ? {
            ...existing,
            ...baseCycle,
            title: title || existing.title || `Meta de Leitura ${curYear}`,
            targetBooks: Math.max(1, Number(targetBooks) || 1),
            autoCountPeriod: true,
            isPrimaryAnnual: true,
            mandatoryBookIds: cleanMandatory,
            mandatoryByYear: {
              ...(existing.mandatoryByYear || {}),
              [yKey]: cleanMandatory
            }
          }
        : {
            id: 'goal_annual_primary',
            ...baseCycle,
            title: title || `Meta de Leitura ${curYear}`,
            targetBooks: Math.max(1, Number(targetBooks) || 1),
            targetPages: 0,
            autoCountPeriod: true,
            linkedBookIds: [],
            cycleHistory: [],
            isPrimaryAnnual: true,
            mandatoryBookIds: cleanMandatory,
            mandatoryByYear: { [yKey]: cleanMandatory }
          };

      if (existing) {
        state.goals = (state.goals || []).map(g => (g.id === existing.id ? nextGoal : { ...g, isPrimaryAnnual: false }));
        showToast(`Meta de ${curYear} atualizada (${nextGoal.targetBooks} livros)!`);
      } else {
        state.goals = [
          nextGoal,
          ...(state.goals || []).map(g => ({ ...g, isPrimaryAnnual: false }))
        ];
        showToast(`Meta de ${curYear} definida: ${nextGoal.targetBooks} livros!`);
      }
      Storage.saveGoals(state.goals);
      renderActiveView();
    },

    quickToggleMandatoryBookRead(bookId) {
      const target = (state.books || []).find(b => b.id === bookId);
      if (!target) return;
      const todayIso = new Date().toISOString().slice(0, 10);
      if (target.status === 'read') {
        actions.updateBook(bookId, { status: 'unread', readDate: '' }, false);
        showToast(`"${target.title}" voltou para pendente.`);
      } else {
        actions.updateBook(bookId, { status: 'read', readDate: target.readDate || todayIso }, false);
        showToast(`"${target.title}" marcado como lido!`);
      }
    },

    saveGoal(goalObj, isEdit) {
      if (isEdit) {
        state.goals = state.goals.map(g => (g.id === goalObj.id ? goalObj : g));
        showToast(`Meta "${goalObj.title}" atualizada!`);
      } else {
        state.goals = [...state.goals, goalObj];
        showToast(`Meta "${goalObj.title}" criada!`);
      }
      Storage.saveGoals(state.goals);
      renderActiveView();
    },

    deleteGoal(goalId) {
      state.goals = state.goals.filter(g => g.id !== goalId);
      Storage.saveGoals(state.goals);
      renderActiveView();
      showToast('Meta excluída.');
    },

    toggleGoalBook(goalId, bookId, add) {
      state.goals = state.goals.map(g => {
        if (g.id !== goalId) return g;
        const cur = g.linkedBookIds || [];
        const next = add ? [...new Set([...cur, bookId])] : cur.filter(id => id !== bookId);
        return { ...g, linkedBookIds: next };
      });
      Storage.saveGoals(state.goals);
      renderActiveView();
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallenge.renderGoalDetail(dialog, goalId, state, actions);
    },

    updatePresetConfig(patch, reopenPresetId) {
      state.challenges = {
        ...state.challenges,
        presetConfig: { ...(state.challenges.presetConfig || {}), ...patch }
      };
      Storage.saveChallenges(state.challenges);
      renderActiveView();
      if (reopenPresetId) {
        const dialog = document.getElementById('modal-dialog');
        window.LibApp.ModalChallenge.renderPresetDetail(dialog, reopenPresetId, state, actions);
      }
    },

    togglePresetBook(presetId, bookId, add) {
      const curLinks = (state.challenges.presetLinks && state.challenges.presetLinks[presetId]) || [];
      const nextLinks = add ? [...new Set([...curLinks, bookId])] : curLinks.filter(id => id !== bookId);
      state.challenges = {
        ...state.challenges,
        presetLinks: { ...(state.challenges.presetLinks || {}), [presetId]: nextLinks }
      };
      Storage.saveChallenges(state.challenges);
      renderActiveView();
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallenge.renderPresetDetail(dialog, presetId, state, actions);
    },

    saveCustomChallenge(chObj, isEdit) {
      const list = (state.challenges && state.challenges.custom) || [];
      const next = isEdit ? list.map(c => (c.id === chObj.id ? chObj : c)) : [...list, chObj];
      state.challenges = { ...state.challenges, custom: next };
      Storage.saveChallenges(state.challenges);
      renderActiveView();
      showToast(isEdit ? `Desafio "${chObj.title}" atualizado!` : `Desafio "${chObj.title}" criado!`);
    },

    deleteCustomChallenge(chId) {
      const list = (state.challenges && state.challenges.custom) || [];
      state.challenges = { ...state.challenges, custom: list.filter(c => c.id !== chId) };
      Storage.saveChallenges(state.challenges);
      renderActiveView();
      showToast('Desafio personalizado excluído.');
    },

    toggleCustomChallengeBook(chId, bookId, add) {
      const list = (state.challenges && state.challenges.custom) || [];
      state.challenges = {
        ...state.challenges,
        custom: list.map(c => {
          if (c.id !== chId) return c;
          const cur = c.linkedBookIds || [];
          return { ...c, linkedBookIds: add ? [...new Set([...cur, bookId])] : cur.filter(id => id !== bookId) };
        })
      };
      Storage.saveChallenges(state.challenges);
      renderActiveView();
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallenge.renderCustomDetail(dialog, chId, state, actions);
    },

    updateCustomChecklistItem(chId, itemId, patch) {
      const list = (state.challenges && state.challenges.custom) || [];
      state.challenges = {
        ...state.challenges,
        custom: list.map(c => {
          if (c.id !== chId) return c;
          return {
            ...c,
            checklist: (c.checklist || []).map(it => (it.id === itemId ? { ...it, ...patch } : it))
          };
        })
      };
      Storage.saveChallenges(state.challenges);
      renderActiveView();
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalChallenge.renderCustomDetail(dialog, chId, state, actions);
    },

    openBackupModal() {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalBackup.render(dialog, state, actions);
      openModal();
    },

    openExternalImportModal(initialSource) {
      const dialog = document.getElementById('modal-dialog');
      window.LibApp.ModalImportExternal.render(dialog, state, actions, initialSource || 'auto');
      openModal();
    },

    applyExternalImport({ freshBooks, duplicatePairs, sourceLabel }) {
      const toAdd = Array.isArray(freshBooks) ? freshBooks : [];
      const toMerge = Array.isArray(duplicatePairs) ? duplicatePairs : [];
      let nextBooks = [...state.books];
      let mergedCount = 0;

      if (toMerge.length > 0) {
        const mergeById = new Map(toMerge.map(p => [p.existing.id, p.imported]));
        nextBooks = nextBooks.map(existing => {
          const imp = mergeById.get(existing.id);
          if (!imp) return existing;
          mergedCount++;
          return M.normalizeBook({
            ...existing,
            status: existing.status === 'read' ? 'read' : imp.status,
            rating: imp.rating > 0 ? imp.rating : existing.rating,
            readDate: existing.readDate || imp.readDate,
            coverUrl: existing.coverUrl || imp.coverUrl,
            pages: existing.pages || imp.pages,
            isbn: existing.isbn || imp.isbn,
            publisher: existing.publisher || imp.publisher,
            favorite: Boolean(existing.favorite || imp.favorite),
            synopsis: existing.synopsis || imp.synopsis,
            notes: existing.notes || imp.notes,
            seriesName: existing.seriesName || imp.seriesName,
            volumeNumber: existing.volumeNumber || imp.volumeNumber,
            audioNarrator: existing.audioNarrator || imp.audioNarrator,
            audioDuration: existing.audioDuration || imp.audioDuration,
            audioDurationTotalMin: existing.audioDurationTotalMin || imp.audioDurationTotalMin,
            audioListenedMin: existing.audioListenedMin || imp.audioListenedMin,
            formats: [...new Set([...(existing.formats || []), ...(imp.formats || [])])]
          });
        });
      }

      const startOrder = nextBooks.length;
      const stampedNew = toAdd.map((b, i) => M.normalizeBook({
        ...b,
        manualOrder: startOrder + i
      }));

      state.books = [...nextBooks, ...stampedNew];

      // Registra autores novos automaticamente para o seletor dinâmico
      const nextAuthors = { ...state.authorsMeta };
      let authorsAdded = false;
      [...stampedNew, ...toMerge.map(p => p.imported)].forEach(b => {
        const cleanAuthor = (b.author || '').trim();
        if (!cleanAuthor || cleanAuthor.toLowerCase() === 'autor desconhecido') return;
        const key = cleanAuthor.toLowerCase();
        if (!nextAuthors[key]) {
          nextAuthors[key] = {
            name: cleanAuthor,
            photoUrl: '',
            country: '',
            bio: '',
            links: '',
            favorite: false
          };
          authorsAdded = true;
        }
      });

      Storage.saveBooks(state.books);
      if (authorsAdded) {
        state.authorsMeta = nextAuthors;
        Storage.saveAuthorsMeta(state.authorsMeta);
      }
      renderActiveView();

      const parts = [];
      if (stampedNew.length > 0) parts.push(`${stampedNew.length} adicionado(s)`);
      if (mergedCount > 0) parts.push(`${mergedCount} atualizado(s)`);
      showToast(`${sourceLabel || 'Importação'}: ${parts.join(' e ') || 'nenhuma alteração'}.`);
    },

    exportFullBackup() {
      const res = Storage.exportBackupJSON();
      updateBackupIndicator();
      showToast(`Backup exportado: ${res.filename}`);
      return res;
    },

    importFullBackup(parsedPayload, silentToast) {
      const restored = Storage.importFullBackup(parsedPayload);
      if (!restored) {
        showToast('Erro ao restaurar o backup.');
        return;
      }
      state.books = restored.books;
      state.prefs = restored.prefs;
      state.seriesMeta = restored.seriesMeta;
      state.collections = restored.collections;
      state.customShelves = restored.customShelves || [];
      state.upcomingReleases = restored.upcoming;
      state.authorsMeta = restored.authorsMeta;
      state.goals = restored.goals;
      state.challenges = restored.challenges;
      state.challengeBank = restored.challengeBank;
      state.readingPartners = restored.readingPartners;
      pruneOrphanAuthors();
      applyTheme(state.prefs.theme || 'dark');
      renderActiveView();
      if (!silentToast) showToast(`Backup restaurado com sucesso (${state.books.length} livros)!`);
    },

    async resetAccountData(opts) {
      const alsoCloud = Boolean(opts && opts.alsoCloud);
      if (alsoCloud && window.LibApp.SupabaseSync && window.LibApp.SupabaseSync.getUser()) {
        const cloudRes = await window.LibApp.SupabaseSync.wipeCloudData();
        if (!cloudRes.ok) {
          showToast('Erro ao apagar dados na nuvem.');
          return { ok: false, error: cloudRes.error || 'Não foi possível apagar os dados da nuvem.' };
        }
      }
      const reset = Storage.clearAllData();
      state.books = reset.books;
      state.seriesMeta = reset.seriesMeta;
      state.collections = reset.collections;
      state.customShelves = reset.customShelves || [];
      state.upcomingReleases = reset.upcoming;
      state.authorsMeta = reset.authorsMeta;
      state.goals = reset.goals;
      state.challenges = reset.challenges;
      state.challengeBank = reset.challengeBank;
      state.readingPartners = reset.readingPartners;
      renderActiveView();
      showToast(alsoCloud
        ? 'Conta resetada: todos os dados locais e da nuvem foram apagados.'
        : 'Conta resetada: todos os dados locais foram apagados.');
      return { ok: true };
    },

    resetDemoData() {
      const reset = Storage.clearAllData();
      state.books = reset.books;
      state.seriesMeta = reset.seriesMeta;
      state.collections = reset.collections;
      state.customShelves = reset.customShelves || [];
      state.upcomingReleases = reset.upcoming;
      state.authorsMeta = reset.authorsMeta;
      state.goals = reset.goals;
      state.challenges = reset.challenges;
      state.challengeBank = reset.challengeBank;
      state.readingPartners = reset.readingPartners;
      renderActiveView();
      showToast('Acervo limpo! Sua biblioteca está pronta para começar.');
    },

    showToast
  };

  function hydrateStaticIcons() {
    const logoDesk = document.getElementById('brand-logo-icon');
    const logoMob = document.getElementById('brand-logo-mobile');
    if (logoDesk) logoDesk.innerHTML = window.LibApp.Icons.brandEmblem(42, 'desk');
    if (logoMob) logoMob.innerHTML = window.LibApp.Icons.brandEmblem(34, 'mob');

    document.querySelectorAll('[data-icon]').forEach(el => {
      const name = el.dataset.icon;
      const size = el.closest('.mobile-bottom-nav') ? 19 : 18;
      el.innerHTML = icon(name, size);
    });
  }

  function init() {
    hydrateStaticIcons();
    state.books = Storage.loadBooks();
    state.prefs = Storage.loadPrefs();
    state.seriesMeta = Storage.loadSeriesMeta();
    state.collections = Storage.loadCollections();
    state.customShelves = Storage.loadCustomShelves();
    state.upcomingReleases = Storage.loadUpcoming();
    state.authorsMeta = Storage.loadAuthorsMeta();
    pruneOrphanAuthors();
    state.goals = Storage.loadGoals();
    state.challenges = Storage.loadChallenges();
    state.challengeBank = Storage.loadChallengeBank();
    state.readingPartners = Storage.loadReadingPartners();

    // Verifica virada automática de ciclos em metas recorrentes (anual/mensal/semestral)
    let goalsRolled = false;
    state.goals = state.goals.map(g => {
      const cycle = window.LibApp.ViewChallenges.resolveGoalCycle(g);
      if (!cycle.isRecurring) return g;
      if (!g.lastCycleKey) {
        goalsRolled = true;
        return { ...g, lastCycleKey: cycle.cycleKey, startDate: cycle.startDate, deadlineDate: cycle.deadlineDate };
      }
      if (g.lastCycleKey !== cycle.cycleKey) {
        goalsRolled = true;
        const prevEval = window.LibApp.ViewChallenges.evaluateGoal(g, state.books);
        const history = Array.isArray(g.cycleHistory) ? [...g.cycleHistory] : [];
        if (!history.some(h => h.periodKey === g.lastCycleKey)) {
          history.unshift({
            periodKey: g.lastCycleKey,
            label: `Ciclo ${g.lastCycleKey}`,
            booksCount: prevEval.booksCount,
            targetBooks: prevEval.targetBooks,
            pagesCount: prevEval.pagesCount,
            targetPages: prevEval.targetPages,
            completed: prevEval.booksCount >= prevEval.targetBooks
          });
        }
        const prevMandatory = Array.isArray(g.mandatoryBookIds) ? [...g.mandatoryBookIds] : [];
        const nextMandatoryByYear = { ...(g.mandatoryByYear || {}) };
        if (prevMandatory.length > 0 && g.lastCycleKey) {
          nextMandatoryByYear[g.lastCycleKey] = prevMandatory;
        }
        return {
          ...g,
          title: g.isPrimaryAnnual ? `Meta de Leitura ${cycle.cycleKey}` : g.title,
          lastCycleKey: cycle.cycleKey,
          startDate: cycle.startDate,
          deadlineDate: cycle.deadlineDate,
          linkedBookIds: [],
          mandatoryBookIds: [],
          mandatoryByYear: nextMandatoryByYear,
          cycleHistory: history
        };
      }
      return g;
    });
    if (goalsRolled) Storage.saveGoals(state.goals);

    applyTheme(state.prefs.theme || 'light');

    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => actions.navigate(btn.dataset.tab));
    });

    document.getElementById('btn-add-book-sidebar').addEventListener('click', () => actions.openAddBook());
    document.getElementById('btn-add-book-mobile').addEventListener('click', () => actions.openAddBook());

    const toggleTheme = () => {
      const next = state.prefs.theme === 'dark' ? 'light' : 'dark';
      actions.updatePrefs({ theme: next });
    };
    document.getElementById('btn-theme-toggle').addEventListener('click', toggleTheme);
    document.getElementById('btn-theme-toggle-mobile').addEventListener('click', toggleTheme);

    const backupDeskBtn = document.getElementById('btn-backup-sidebar');
    if (backupDeskBtn) backupDeskBtn.addEventListener('click', () => actions.openBackupModal());
    const backupMobBtn = document.getElementById('btn-backup-mobile');
    if (backupMobBtn) backupMobBtn.addEventListener('click', () => actions.openBackupModal());

    // PWA + Instaladores Nativos (PC Windows .exe & Android .apk)
    const isNativeShell = Boolean(window.AndroidBridge || (window.IndiceDesktop && window.IndiceDesktop.isDesktop));
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      if (!isNativeShell) {
        let refreshingSw = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (refreshingSw) return;
          refreshingSw = true;
          const bd = document.getElementById('modal-backdrop');
          if (bd && !bd.classList.contains('hidden')) {
            pendingSwReload = true;
            return;
          }
          window.location.reload();
        });
        navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
          .then(reg => { try { reg.update(); } catch { /* ignore */ } })
          .catch(() => {});
      }
    }

    let deferredInstallPrompt = null;
    const pwaDeskBtn = document.getElementById('btn-install-pwa-sidebar');
    const pwaMobBtn = document.getElementById('btn-install-pwa-mobile');
    if (isNativeShell && pwaDeskBtn) pwaDeskBtn.classList.add('hidden');
    if (!isNativeShell && pwaMobBtn) pwaMobBtn.classList.remove('hidden');

    actions.canInstallPwa = () => Boolean(deferredInstallPrompt);
    actions.triggerPwaInstall = async () => {
      if (!deferredInstallPrompt) return false;
      deferredInstallPrompt.prompt();
      try { await deferredInstallPrompt.userChoice; } catch { /* ignore */ }
      deferredInstallPrompt = null;
      return true;
    };

    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferredInstallPrompt = e;
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      showToast('Bibliontheca instalado no dispositivo!');
    });

    const openDownloadApp = () => {
      actions.openBackupModal();
      setTimeout(() => {
        const card = document.getElementById('download-apps-card');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    };
    if (pwaDeskBtn) pwaDeskBtn.addEventListener('click', openDownloadApp);
    if (pwaMobBtn) pwaMobBtn.addEventListener('click', openDownloadApp);

    Storage.onStorageError(errInfo => {
      if (errInfo && errInfo.message) showToast(errInfo.message);
    });

    // Primeiro verifica recuperação via IndexedDB; só depois sincroniza com a nuvem para evitar corrida e pulls duplicados
    let cloudInitialPullPromise = null;
    let lastPulledUserId = null;
    let subscribedUserId = null;
    let lastFocusSyncAt = 0;

    function isAnyFormModalOpen() {
      const bd = document.getElementById('modal-backdrop');
      if (!bd || bd.classList.contains('hidden')) return false;
      return Boolean(bd.querySelector('#book-form, #author-profile-form, #challenge-form, #saga-import-form'));
    }

    function applyRemoteBookChange(remoteBook, silentToast) {
      if (!remoteBook || !remoteBook.id) return false;
      const normalized = M.normalizeBook(remoteBook);
      const idx = state.books.findIndex(b => b.id === normalized.id);
      let changed = false;

      if (idx >= 0) {
        const cur = state.books[idx];
        const diff = (
          cur.status !== normalized.status ||
          Number(cur.rating || 0) !== Number(normalized.rating || 0) ||
          (cur.readDate || '') !== (normalized.readDate || '') ||
          (cur.coverUrl || '') !== (normalized.coverUrl || '') ||
          Boolean(cur.favorite) !== Boolean(normalized.favorite) ||
          (cur.notes || '') !== (normalized.notes || '') ||
          JSON.stringify(cur.formats || []) !== JSON.stringify(normalized.formats || [])
        );
        if (!diff) return false;
        state.books[idx] = M.normalizeBook({ ...cur, ...normalized });
        changed = true;
      } else {
        state.books = [...state.books, M.normalizeBook({ ...normalized, manualOrder: state.books.length })];
        changed = true;
      }

      if (!changed) return false;

      // Registra autor novo se ainda não existir
      const cleanAuthor = String(normalized.author || '').trim();
      let authorsChanged = false;
      if (cleanAuthor && cleanAuthor.toLowerCase() !== 'autor desconhecido') {
        const aKey = cleanAuthor.toLowerCase();
        if (!state.authorsMeta[aKey]) {
          state.authorsMeta = {
            ...state.authorsMeta,
            [aKey]: { name: cleanAuthor, photoUrl: '', country: '', bio: '', links: '', favorite: false }
          };
          authorsChanged = true;
        }
      }

      // Salva localmente sem disparar eco de volta para a nuvem
      Storage.saveBooks(state.books, true);
      if (authorsChanged) Storage.saveAuthorsMeta(state.authorsMeta, true);

      if (!isAnyFormModalOpen()) {
        renderActiveView();
      }
      if (!silentToast) {
        showToast(`Sincronizado da nuvem: "${normalized.title}"`);
      }
      return true;
    }

    function ensureRemoteBooksSubscription(user) {
      const Supa = window.LibApp.SupabaseSync;
      if (!Supa) return;
      if (!user) {
        subscribedUserId = null;
        if (Supa.unsubscribeFromRemoteBooks) Supa.unsubscribeFromRemoteBooks();
        return;
      }
      if (subscribedUserId === user.id) return;
      subscribedUserId = user.id;
      if (Supa.subscribeToRemoteBooks) {
        Supa.subscribeToRemoteBooks(evt => {
          if (evt && evt.book) {
            applyRemoteBookChange(evt.book, false);
          }
        });
      }
    }

    function checkRemoteBooksOnFocus() {
      const Supa = window.LibApp.SupabaseSync;
      if (!Supa || !Supa.getUser || !Supa.getUser() || !Supa.pullRemoteBooksOnly) return;
      if (isAnyFormModalOpen()) return;
      const now = Date.now();
      if (now - lastFocusSyncAt < 45000) return;
      lastFocusSyncAt = now;
      Supa.pullRemoteBooksOnly().then(res => {
        if (!res || !res.ok || !Array.isArray(res.books) || res.books.length === 0) return;
        let updated = 0;
        let lastTitle = '';
        res.books.forEach(rb => {
          if (applyRemoteBookChange(rb, true)) {
            updated++;
            lastTitle = rb.title || lastTitle;
          }
        });
        if (updated === 1) {
          showToast(`Sincronizado da nuvem: "${lastTitle}"`);
        } else if (updated > 1) {
          showToast(`${updated} livros sincronizados automaticamente!`);
        }
      });
    }

    window.addEventListener('focus', checkRemoteBooksOnFocus);

    function pullCloudIfEmpty(user) {
      if (!user) {
        lastPulledUserId = null;
        return;
      }
      if (state.books.length > 0 || cloudInitialPullPromise || lastPulledUserId === user.id) return;
      lastPulledUserId = user.id;
      cloudInitialPullPromise = window.LibApp.SupabaseSync.pullSnapshot().then(res => {
        if (!res.ok || state.books.length > 0) return;
        const parsed = Storage.parseBackupPayload(res.payload);
        if (parsed.ok && parsed.summary.booksCount > 0) {
          actions.importFullBackup(parsed.payload, true);
          showToast(`Biblioteca sincronizada da nuvem (${parsed.summary.booksCount} livros)!`);
        }
      }).finally(() => {
        cloudInitialPullPromise = null;
      });
    }

    const idbRecoveryPromise = Storage.restoreFromIndexedDBIfNeeded().then(restored => {
      if (!restored) return false;
      state.books = Storage.loadBooks();
      state.prefs = Storage.loadPrefs();
      state.seriesMeta = Storage.loadSeriesMeta();
      state.collections = Storage.loadCollections();
      state.customShelves = Storage.loadCustomShelves();
      state.upcomingReleases = Storage.loadUpcoming();
      state.authorsMeta = Storage.loadAuthorsMeta();
      pruneOrphanAuthors();
      state.goals = Storage.loadGoals();
      state.challenges = Storage.loadChallenges();
      state.challengeBank = Storage.loadChallengeBank();
      state.readingPartners = Storage.loadReadingPartners();
      applyTheme(state.prefs.theme || 'dark');
      renderActiveView();
      showToast('Dados recuperados automaticamente do armazenamento local!');
      return true;
    });

    if (window.LibApp.SupabaseSync && window.LibApp.SupabaseSync.isConfigured()) {
      window.LibApp.SupabaseSync.onStatusChange(() => updateBackupIndicator());
      idbRecoveryPromise.then(() => {
        window.LibApp.SupabaseSync.initSession(user => {
          updateBackupIndicator();
          pullCloudIfEmpty(user);
          ensureRemoteBooksSubscription(user);
        }).then(user => {
          updateBackupIndicator();
          pullCloudIfEmpty(user);
          ensureRemoteBooksSubscription(user);
        });
      });
    }

    const backdrop = document.getElementById('modal-backdrop');
    let backdropMouseDownOnSelf = false;
    backdrop.addEventListener('mousedown', e => {
      backdropMouseDownOnSelf = e.target === backdrop;
    });
    backdrop.addEventListener('click', e => {
      const clickedOutsideCleanly = backdropMouseDownOnSelf && e.target === backdrop;
      backdropMouseDownOnSelf = false;
      if (!clickedOutsideCleanly) return;
      // Evita fechar formulários de cadastro/edição ao arrastar seleção (Ctrl+C/Ctrl+V) ou clicar fora por engano
      if (backdrop.querySelector('#book-form, #author-profile-form, #challenge-form, #saga-import-form')) return;
      closeModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || backdrop.classList.contains('hidden')) return;
      const openDd = backdrop.querySelector('.combobox-dropdown:not(.hidden)');
      if (openDd) {
        openDd.classList.add('hidden');
        return;
      }
      if (backdrop.querySelector('#book-form, #author-profile-form, #challenge-form, #saga-import-form')) return;
      closeModal();
    });

    window.addEventListener('resize', () => {
      const needsShelfRelayout = state.activeTab === 'home' ||
        (state.activeTab === 'read' && state.prefs.readViewMode === 'spine') ||
        (state.activeTab === 'shelves' && state.prefs.customShelvesViewMode === 'spine');
      if (!needsShelfRelayout) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => renderActiveView(), 160);
    });

    renderActiveView();
  }

  document.addEventListener('DOMContentLoaded', init);

  return { state, actions };
})();
