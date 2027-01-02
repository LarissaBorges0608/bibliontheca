/* ============================================================
   BIBLIOTHECA — Catálogo Completo (Busca, Filtros Retráteis,
   Classificação & Filtros por Coluna da Planilha e Backup CSV/JSON)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewCatalog = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  const filters = {
    query: '',
    status: 'all',
    author: 'all',
    format: 'all',
    genre: 'all',
    color: 'all',
    language: 'all',
    origin: 'all',
    series: 'all',
    acqSource: 'all',
    condition: 'all',
    collection: 'all',
    customShelf: 'all',
    readingMode: 'all',
    partner: 'all',
    readYear: 'all',      // 'all' | 'none' | '2026' ...
    pageRange: 'all',     // 'all' | 'short' | 'medium' | 'long'
    ratingFilter: 'all',  // 'all' | '5' | '4plus' | '3plus' | 'under3' | 'unrated'
    favoriteMode: 'all',  // 'all' | 'only' | 'not'
    onlySpecial: false,
    onlyFavorites: false,
    onlyDeclutter: false,
    onlyNoCover: false,
    sortBy: 'default'
  };

  let filtersExpanded = false;
  let openColMenu = null; // null | 'book' | 'status' | 'formats' | 'genre_series' | 'read_date' | 'color_pages' | 'rating' | 'favorite'
  let activePopoverCleanup = null;

  const selectedIds = new Set();

  function cleanupPopoverListeners() {
    if (typeof activePopoverCleanup === 'function') {
      activePopoverCleanup();
      activePopoverCleanup = null;
    }
    const existing = document.getElementById('cat-col-popover');
    if (existing) existing.remove();
  }

  function resetFilters() {
    filters.query = '';
    filters.status = 'all';
    filters.author = 'all';
    filters.format = 'all';
    filters.genre = 'all';
    filters.color = 'all';
    filters.language = 'all';
    filters.origin = 'all';
    filters.series = 'all';
    filters.acqSource = 'all';
    filters.condition = 'all';
    filters.collection = 'all';
    filters.customShelf = 'all';
    filters.readingMode = 'all';
    filters.partner = 'all';
    filters.readYear = 'all';
    filters.pageRange = 'all';
    filters.ratingFilter = 'all';
    filters.favoriteMode = 'all';
    filters.onlySpecial = false;
    filters.onlyFavorites = false;
    filters.onlyDeclutter = false;
    filters.onlyNoCover = false;
    filters.sortBy = 'default';
  }

  function extractReadYear(readDate) {
    const m = String(readDate || '').trim().match(/^(\d{4})/);
    return m ? m[1] : '';
  }

  function sortCatalogBooks(list, sortBy) {
    const arr = [...list];
    const cmpText = (a, b) => (a || '').localeCompare(b || '', 'pt-BR');
    switch (sortBy) {
      case 'read_date_desc':
        return arr.sort((a, b) => {
          const da = a.readDate || '';
          const db = b.readDate || '';
          if (da && db) return db.localeCompare(da) || cmpText(a.title, b.title);
          if (da) return -1;
          if (db) return 1;
          return cmpText(a.title, b.title);
        });
      case 'read_date_asc':
        return arr.sort((a, b) => {
          const da = a.readDate || '';
          const db = b.readDate || '';
          if (da && db) return da.localeCompare(db) || cmpText(a.title, b.title);
          if (da) return -1;
          if (db) return 1;
          return cmpText(a.title, b.title);
        });
      case 'title':
        return arr.sort((a, b) => cmpText(a.title, b.title));
      case 'title_desc':
        return arr.sort((a, b) => cmpText(b.title, a.title));
      case 'author':
        return arr.sort((a, b) => cmpText(a.author, b.author) || cmpText(a.title, b.title));
      case 'author_desc':
        return arr.sort((a, b) => cmpText(b.author, a.author) || cmpText(a.title, b.title));
      case 'status_asc':
        return arr.sort((a, b) => cmpText(M.getStatusMeta(a.status).shortLabel, M.getStatusMeta(b.status).shortLabel) || cmpText(a.title, b.title));
      case 'status_desc':
        return arr.sort((a, b) => cmpText(M.getStatusMeta(b.status).shortLabel, M.getStatusMeta(a.status).shortLabel) || cmpText(a.title, b.title));
      case 'format_asc': {
        const fmtStr = b => (b.formats || []).map(f => M.getFormatMeta(f).shortLabel).join(', ');
        return arr.sort((a, b) => cmpText(fmtStr(a), fmtStr(b)) || cmpText(a.title, b.title));
      }
      case 'format_desc': {
        const fmtStr = b => (b.formats || []).map(f => M.getFormatMeta(f).shortLabel).join(', ');
        return arr.sort((a, b) => cmpText(fmtStr(b), fmtStr(a)) || cmpText(a.title, b.title));
      }
      case 'genre_asc':
        return arr.sort((a, b) => {
          const ga = a.genre || '';
          const gb = b.genre || '';
          if (ga && gb) return cmpText(ga, gb) || cmpText(a.title, b.title);
          if (ga) return -1;
          if (gb) return 1;
          return cmpText(a.title, b.title);
        });
      case 'genre_desc':
        return arr.sort((a, b) => {
          const ga = a.genre || '';
          const gb = b.genre || '';
          if (ga && gb) return cmpText(gb, ga) || cmpText(a.title, b.title);
          if (ga) return -1;
          if (gb) return 1;
          return cmpText(a.title, b.title);
        });
      case 'series_asc':
        return arr.sort((a, b) => {
          const sa = a.seriesName || '';
          const sb = b.seriesName || '';
          if (sa && sb) return cmpText(sa, sb) || ((Number(a.volumeNumber) || 999) - (Number(b.volumeNumber) || 999)) || cmpText(a.title, b.title);
          if (sa) return -1;
          if (sb) return 1;
          return cmpText(a.title, b.title);
        });
      case 'rating':
        return arr.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || cmpText(a.title, b.title));
      case 'rating_asc':
        return arr.sort((a, b) => {
          const ra = Number(a.rating) || 0;
          const rb = Number(b.rating) || 0;
          if (ra > 0 && rb > 0) return ra - rb || cmpText(a.title, b.title);
          if (ra > 0) return -1;
          if (rb > 0) return 1;
          return cmpText(a.title, b.title);
        });
      case 'pages':
        return arr.sort((a, b) => (Number(b.pages) || 0) - (Number(a.pages) || 0) || cmpText(a.title, b.title));
      case 'pages_asc':
        return arr.sort((a, b) => {
          const pa = Number(a.pages) || 0;
          const pb = Number(b.pages) || 0;
          if (pa > 0 && pb > 0) return pa - pb || cmpText(a.title, b.title);
          if (pa > 0) return -1;
          if (pb > 0) return 1;
          return cmpText(a.title, b.title);
        });
      case 'rainbow':
        return arr.sort((a, b) => M.getRainbowSortScore(a.spineColor) - M.getRainbowSortScore(b.spineColor) || cmpText(a.title, b.title));
      case 'favorite_desc':
        return arr.sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || cmpText(a.title, b.title));
      case 'favorite_asc':
        return arr.sort((a, b) => (a.favorite ? 1 : 0) - (b.favorite ? 1 : 0) || cmpText(a.title, b.title));
      default:
        return arr;
    }
  }

  function setCustomShelfFilter(shelfId) {
    filters.customShelf = shelfId || 'all';
  }

  function setOnlyFavoritesFilter(enabled) {
    resetFilters();
    filters.onlyFavorites = Boolean(enabled);
    filters.favoriteMode = enabled ? 'only' : 'all';
  }

  function applyFilters(books, catalogSpace, customShelves) {
    const q = filters.query.trim().toLowerCase();
    const activeShelf = filters.customShelf !== 'all'
      ? (Array.isArray(customShelves) ? customShelves.find(s => s.id === filters.customShelf) : null)
      : null;
    const activeShelfSet = activeShelf ? new Set(activeShelf.bookIds || []) : null;
    return books.filter(b => {
      if (catalogSpace === 'physical' && !M.isPhysicalBook(b)) return false;
      if (catalogSpace === 'digital' && !M.isDigitalAudioBook(b)) return false;
      if (activeShelfSet && !activeShelfSet.has(b.id)) return false;
      if (q) {
        const hay = [
          b.title, b.author, b.publisher, b.location, b.isbn,
          b.seriesName, b.genre, ...(b.tags || [])
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.status !== 'all' && b.status !== filters.status) return false;
      if (filters.author !== 'all' && (b.author || '').trim().toLowerCase() !== filters.author) return false;
      if (filters.format !== 'all') {
        if (filters.format === 'group_physical' && !M.hasFormatGroup(b, 'physical')) return false;
        else if (filters.format === 'group_digital' && !M.hasFormatGroup(b, 'digital')) return false;
        else if (filters.format === 'group_audio' && !M.hasFormatGroup(b, 'audio')) return false;
        else if (!filters.format.startsWith('group_') && !(b.formats || []).includes(filters.format)) return false;
      }
      if (filters.genre !== 'all' && b.genre !== filters.genre) return false;
      if (filters.color !== 'all' && M.getColorFamily(b.spineColor) !== filters.color) return false;
      if (filters.language !== 'all' && b.language !== filters.language) return false;
      if (filters.origin !== 'all' && b.origin !== filters.origin) return false;
      if (filters.series !== 'all') {
        if (filters.series === '__standalone__' && b.seriesName) return false;
        if (filters.series !== '__standalone__' && b.seriesName !== filters.series) return false;
      }
      if (filters.acqSource !== 'all' && b.acquisitionSource !== filters.acqSource) return false;
      if (filters.condition !== 'all' && (b.arrivalCondition || '') !== filters.condition) return false;
      if (filters.collection !== 'all' && !(b.collections || []).includes(filters.collection)) return false;
      if (filters.readingMode !== 'all' && (b.readingMode || 'individual') !== filters.readingMode) return false;
      if (filters.partner !== 'all' && !(b.readingPartners || []).includes(filters.partner)) return false;
      if (filters.readYear !== 'all') {
        const ry = extractReadYear(b.readDate);
        if (filters.readYear === 'none' && ry) return false;
        if (filters.readYear !== 'none' && ry !== filters.readYear) return false;
      }
      if (filters.pageRange !== 'all') {
        const pgs = Number(b.pages) || 0;
        if (filters.pageRange === 'short' && !(pgs > 0 && pgs <= 200)) return false;
        if (filters.pageRange === 'medium' && !(pgs > 200 && pgs <= 450)) return false;
        if (filters.pageRange === 'long' && !(pgs > 450)) return false;
      }
      if (filters.ratingFilter !== 'all') {
        const rt = Number(b.rating) || 0;
        if (filters.ratingFilter === '5' && rt !== 5) return false;
        if (filters.ratingFilter === '4plus' && rt < 4) return false;
        if (filters.ratingFilter === '3plus' && rt < 3) return false;
        if (filters.ratingFilter === 'under3' && !(rt > 0 && rt < 3)) return false;
        if (filters.ratingFilter === 'unrated' && rt > 0) return false;
      }
      if (filters.onlySpecial && !b.specialEdition) return false;
      if ((filters.onlyFavorites || filters.favoriteMode === 'only') && !b.favorite) return false;
      if (filters.favoriteMode === 'not' && b.favorite) return false;
      if (filters.onlyDeclutter && !(b.forDeclutter && M.isOwned(b))) return false;
      if (filters.onlyNoCover && b.coverUrl && b.coverUrl.trim()) return false;
      return true;
    });
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function renderBookFormats(book) {
    return (book.formats || []).map(fId => {
      const meta = M.getFormatMeta(fId);
      const label = fId === 'other' && book.customFormat ? book.customFormat : meta.badge;
      return `<span class="format-pill">${icon(meta.icon, 11)} ${M.escapeHtml(label)}</span>`;
    }).join('');
  }

  function getColumnState(colId) {
    const s = filters.sortBy;
    switch (colId) {
      case 'book':
        return {
          sortDir: (s === 'title' || s === 'author') ? 'asc' : ((s === 'title_desc' || s === 'author_desc') ? 'desc' : ''),
          isFiltered: filters.author !== 'all' || filters.onlyNoCover || filters.onlySpecial
        };
      case 'status':
        return {
          sortDir: s === 'status_asc' ? 'asc' : (s === 'status_desc' ? 'desc' : ''),
          isFiltered: filters.status !== 'all'
        };
      case 'formats':
        return {
          sortDir: s === 'format_asc' ? 'asc' : (s === 'format_desc' ? 'desc' : ''),
          isFiltered: filters.format !== 'all'
        };
      case 'genre_series':
        return {
          sortDir: (s === 'genre_asc' || s === 'series_asc') ? 'asc' : (s === 'genre_desc' ? 'desc' : ''),
          isFiltered: filters.genre !== 'all' || filters.series !== 'all' || filters.origin !== 'all'
        };
      case 'read_date':
        return {
          sortDir: s === 'read_date_asc' ? 'asc' : (s === 'read_date_desc' ? 'desc' : ''),
          isFiltered: filters.readYear !== 'all'
        };
      case 'color_pages':
        return {
          sortDir: (s === 'pages_asc' || s === 'rainbow') ? 'asc' : (s === 'pages' ? 'desc' : ''),
          isFiltered: filters.color !== 'all' || filters.pageRange !== 'all'
        };
      case 'rating':
        return {
          sortDir: s === 'rating_asc' ? 'asc' : (s === 'rating' ? 'desc' : ''),
          isFiltered: filters.ratingFilter !== 'all'
        };
      case 'favorite':
        return {
          sortDir: s === 'favorite_asc' ? 'asc' : (s === 'favorite_desc' ? 'desc' : ''),
          isFiltered: filters.onlyFavorites || filters.favoriteMode !== 'all'
        };
      default:
        return { sortDir: '', isFiltered: false };
    }
  }

  function clearColumn(colId) {
    const st = getColumnState(colId);
    if (st.sortDir) filters.sortBy = 'default';
    switch (colId) {
      case 'book':
        filters.author = 'all';
        filters.onlyNoCover = false;
        filters.onlySpecial = false;
        break;
      case 'status':
        filters.status = 'all';
        break;
      case 'formats':
        filters.format = 'all';
        break;
      case 'genre_series':
        filters.genre = 'all';
        filters.series = 'all';
        filters.origin = 'all';
        break;
      case 'read_date':
        filters.readYear = 'all';
        break;
      case 'color_pages':
        filters.color = 'all';
        filters.pageRange = 'all';
        break;
      case 'rating':
        filters.ratingFilter = 'all';
        break;
      case 'favorite':
        filters.onlyFavorites = false;
        filters.favoriteMode = 'all';
        break;
    }
  }

  function buildActiveFilterChips(registeredAuthors, customShelves) {
    const chips = [];
    if (filters.status !== 'all') {
      chips.push({ key: 'status', label: `Status: ${M.getStatusMeta(filters.status).shortLabel}` });
    }
    if (filters.author !== 'all') {
      const a = registeredAuthors.find(x => x.key === filters.author);
      chips.push({ key: 'author', label: `Autor: ${a ? a.name : filters.author}` });
    }
    if (filters.format !== 'all') {
      chips.push({ key: 'format', label: `Formato: ${M.getFormatMeta(filters.format).shortLabel}` });
    }
    if (filters.genre !== 'all') {
      chips.push({ key: 'genre', label: `Gênero: ${filters.genre}` });
    }
    if (filters.series !== 'all') {
      chips.push({ key: 'series', label: `Saga: ${filters.series === '__standalone__' ? 'Volume único' : filters.series}` });
    }
    if (filters.origin !== 'all') {
      chips.push({ key: 'origin', label: `Origem: ${filters.origin === 'national' ? 'Nacional' : 'Internacional'}` });
    }
    if (filters.readYear !== 'all') {
      chips.push({ key: 'readYear', label: `Conclusão: ${filters.readYear === 'none' ? 'Sem data' : filters.readYear}` });
    }
    if (filters.color !== 'all') {
      chips.push({ key: 'color', label: `Cor: ${M.getColorFamilyMeta(filters.color).label}` });
    }
    if (filters.pageRange !== 'all') {
      const lbls = { short: 'Até 200 p.', medium: '201–450 p.', long: '451+ p.' };
      chips.push({ key: 'pageRange', label: `Páginas: ${lbls[filters.pageRange] || filters.pageRange}` });
    }
    if (filters.ratingFilter !== 'all') {
      const lbls = { '5': '5 ★', '4plus': '4+ ★', '3plus': '3+ ★', 'under3': '< 3 ★', 'unrated': 'Sem nota' };
      chips.push({ key: 'ratingFilter', label: `Nota: ${lbls[filters.ratingFilter] || filters.ratingFilter}` });
    }
    if (filters.language !== 'all') chips.push({ key: 'language', label: `Idioma: ${filters.language}` });
    if (filters.acqSource !== 'all') {
      const acq = M.getAcquisitionSourceMeta(filters.acqSource);
      chips.push({ key: 'acqSource', label: `Aquisição: ${acq ? acq.shortLabel : filters.acqSource}` });
    }
    if (filters.condition !== 'all') {
      const c = M.getArrivalConditionMeta(filters.condition);
      chips.push({ key: 'condition', label: `Condição: ${c ? c.label : filters.condition}` });
    }
    if (filters.collection !== 'all') chips.push({ key: 'collection', label: `Coleção: ${filters.collection}` });
    if (filters.customShelf !== 'all') {
      const sh = (customShelves || []).find(s => s.id === filters.customShelf);
      chips.push({ key: 'customShelf', label: `Prateleira: ${sh ? sh.name : filters.customShelf}` });
    }
    if (filters.readingMode !== 'all') {
      chips.push({ key: 'readingMode', label: `Leitura: ${filters.readingMode === 'shared' ? 'Conjunta' : 'Individual'}` });
    }
    if (filters.partner !== 'all') chips.push({ key: 'partner', label: `Com ${filters.partner}` });
    if (filters.onlyFavorites || filters.favoriteMode === 'only') chips.push({ key: 'favorite', label: 'Apenas Favoritados' });
    else if (filters.favoriteMode === 'not') chips.push({ key: 'favorite', label: 'Não favoritados' });
    if (filters.onlySpecial) chips.push({ key: 'onlySpecial', label: 'Edição Especial' });
    if (filters.onlyDeclutter) chips.push({ key: 'onlyDeclutter', label: 'Desapego' });
    if (filters.onlyNoCover) chips.push({ key: 'onlyNoCover', label: 'Sem capa' });
    return chips;
  }

  function clearSingleChip(key) {
    if (key === 'favorite') {
      filters.onlyFavorites = false;
      filters.favoriteMode = 'all';
    } else if (key === 'onlySpecial' || key === 'onlyDeclutter' || key === 'onlyNoCover') {
      filters[key] = false;
    } else if (Object.prototype.hasOwnProperty.call(filters, key)) {
      filters[key] = 'all';
    }
  }

  function render(container, state, actions) {
    cleanupPopoverListeners();
    openColMenu = null;

    const books = state.books;
    const registeredAuthors = M.getRegisteredAuthors(books, state.authorsMeta);
    const genres = [...new Set(books.map(b => b.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const languages = [...new Set(books.map(b => b.language).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const seriesNames = [...new Set(books.map(b => b.seriesName).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const collectionNames = [...new Set([...(state.collections || []), ...books.flatMap(b => b.collections || [])])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const customShelves = Array.isArray(state.customShelves) ? state.customShelves : [];
    if (filters.customShelf !== 'all' && !customShelves.some(s => s.id === filters.customShelf)) {
      filters.customShelf = 'all';
    }
    const partnerNames = M.getPartnerNames(state.readingPartners, books, state.seriesMeta);
    const viewMode = state.prefs.catalogViewMode || 'table';
    const catalogSpace = ['physical', 'digital', 'all'].includes(state.prefs.catalogSpace) ? state.prefs.catalogSpace : 'all';
    const physCount = books.filter(M.isPhysicalBook).length;
    const digCount = books.filter(M.isDigitalAudioBook).length;
    const spaceBooks = books.filter(b => {
      if (catalogSpace === 'physical') return M.isPhysicalBook(b);
      if (catalogSpace === 'digital') return M.isDigitalAudioBook(b);
      return true;
    });
    const readYears = [...new Set(spaceBooks.map(b => extractReadYear(b.readDate)).filter(Boolean))].sort((a, b) => b.localeCompare(a));
    const filtered = sortCatalogBooks(applyFilters(books, catalogSpace, customShelves), filters.sortBy);

    const validIdSet = new Set(books.map(b => b.id));
    [...selectedIds].forEach(id => { if (!validIdSet.has(id)) selectedIds.delete(id); });

    const activeChips = buildActiveFilterChips(registeredAuthors, customShelves);
    const activeFilterCount = activeChips.length + (filters.query.trim() ? 1 : 0);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Catálogo</h1>
          <p class="page-subtitle">${books.length} ${books.length === 1 ? 'livro registrado' : 'livros registrados'}.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary btn-sm" id="btn-import-goodreads-skoob">${icon('bookOpen', 15)} Goodreads / Skoob</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-manage-partners-cat">${icon('users', 15)} Clubes & Parceiros</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-export-csv">${icon('download', 15)} Exportar CSV</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-export-json">${icon('download', 15)} Exportar JSON</button>
          <label class="btn btn-secondary btn-sm" style="margin:0;cursor:pointer">
            ${icon('upload', 15)} Importar
            <input type="file" id="inp-import-file" accept=".json,.csv" class="hidden" />
          </label>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-reset-demo" title="Limpar todos os dados salvos neste navegador">
            ${icon('trash', 14)} Limpar Acervo
          </button>
        </div>
      </div>

      <!-- Seletor de Espaço no Catálogo -->
      <div class="space-switcher" role="tablist" aria-label="Filtrar catálogo por espaço">
        <button type="button" role="tab" aria-selected="${catalogSpace === 'physical'}" class="space-tab ${catalogSpace === 'physical' ? 'active' : ''}" data-cat-space="physical">
          ${icon('book', 15)}
          <span>Estante Física</span>
          <span class="space-tab-count">${physCount}</span>
        </button>
        <button type="button" role="tab" aria-selected="${catalogSpace === 'digital'}" class="space-tab ${catalogSpace === 'digital' ? 'active' : ''}" data-cat-space="digital">
          ${icon('tablet', 15)}
          <span>Acervo Digital</span>
          <span class="space-tab-sub">Kindle • eBooks • Áudio</span>
          <span class="space-tab-count">${digCount}</span>
        </button>
        <button type="button" role="tab" aria-selected="${catalogSpace === 'all'}" class="space-tab ${catalogSpace === 'all' ? 'active' : ''}" data-cat-space="all">
          ${icon('layers', 15)}
          <span>Todos</span>
          <span class="space-tab-count">${books.length}</span>
        </button>
      </div>

      <!-- Prateleiras Personalizadas (agrupamentos livres independentes das Sagas) -->
      <section class="catalog-shelves-strip" aria-label="Prateleiras personalizadas">
        <span class="catalog-shelves-label">${icon('bookmark', 13)} Prateleiras:</span>
        <div class="catalog-shelves-pills">
          <button type="button" class="toggle-chip ${filters.customShelf === 'all' ? 'active' : ''}" data-cat-shelf="all">Todas</button>
          ${customShelves.map(sh => {
            const cnt = (sh.bookIds || []).filter(id => validIdSet.has(id)).length;
            return `
              <button type="button" class="toggle-chip ${filters.customShelf === sh.id ? 'active' : ''}" data-cat-shelf="${sh.id}" title="${M.escapeHtml(sh.description || sh.name)}">
                ${M.escapeHtml(sh.name)} <span class="tabular" style="opacity:0.75">(${cnt})</span>
              </button>
            `;
          }).join('')}
          ${customShelves.length === 0 ? `<span class="table-meta" style="align-self:center">Crie agrupamentos livres (ex.: Férias, Clássicos para reler)</span>` : ''}
        </div>
        <button type="button" class="btn btn-ghost btn-xs" id="btn-cat-manage-shelves" style="flex-shrink:0">
          ${icon('plus', 12)} ${customShelves.length === 0 ? 'Criar prateleira' : 'Gerenciar'}
        </button>
      </section>

      <!-- Barra de Busca e Filtros Retráteis -->
      <section class="filter-bar catalog-filter-bar">
        <div class="search-row">
          <div class="search-input-wrap">
            <span class="search-icon">${icon('search', 16)}</span>
            <input type="search" class="form-input" id="cat-search" placeholder="Buscar título, autor, editora ou saga..." value="${M.escapeHtml(filters.query)}" />
          </div>

          <button type="button"
                  class="btn btn-secondary btn-sm cat-filters-toggle-btn ${filtersExpanded ? 'is-open' : ''} ${activeChips.length > 0 ? 'has-active' : ''}"
                  id="btn-cat-toggle-filters"
                  aria-expanded="${filtersExpanded}"
                  aria-controls="cat-filters-drawer">
            ${icon('filter', 14)}
            <span>Filtros</span>
            ${activeChips.length > 0 ? `<span class="cat-filters-count-pill tabular">${activeChips.length}</span>` : ''}
            <span class="cat-filters-chevron" aria-hidden="true">${filtersExpanded ? '▴' : '▾'}</span>
          </button>

          <label class="select-inline" style="flex-shrink:0">
            <span>Ordenar:</span>
            <select class="form-select" id="cat-sort-select" aria-label="Ordenar catálogo">
              <option value="default" ${filters.sortBy === 'default' ? 'selected' : ''}>Padrão</option>
              <option value="read_date_desc" ${filters.sortBy === 'read_date_desc' ? 'selected' : ''}>Data de conclusão (mais recentes)</option>
              <option value="read_date_asc" ${filters.sortBy === 'read_date_asc' ? 'selected' : ''}>Data de conclusão (mais antigos)</option>
              <option value="title" ${filters.sortBy === 'title' ? 'selected' : ''}>Título (A–Z)</option>
              <option value="title_desc" ${filters.sortBy === 'title_desc' ? 'selected' : ''}>Título (Z–A)</option>
              <option value="author" ${filters.sortBy === 'author' ? 'selected' : ''}>Autor(a) (A–Z)</option>
              <option value="author_desc" ${filters.sortBy === 'author_desc' ? 'selected' : ''}>Autor(a) (Z–A)</option>
              <option value="status_asc" ${filters.sortBy === 'status_asc' ? 'selected' : ''}>Status (A–Z)</option>
              <option value="status_desc" ${filters.sortBy === 'status_desc' ? 'selected' : ''}>Status (Z–A)</option>
              <option value="format_asc" ${filters.sortBy === 'format_asc' ? 'selected' : ''}>Formato (A–Z)</option>
              <option value="format_desc" ${filters.sortBy === 'format_desc' ? 'selected' : ''}>Formato (Z–A)</option>
              <option value="genre_asc" ${filters.sortBy === 'genre_asc' ? 'selected' : ''}>Gênero (A–Z)</option>
              <option value="genre_desc" ${filters.sortBy === 'genre_desc' ? 'selected' : ''}>Gênero (Z–A)</option>
              <option value="series_asc" ${filters.sortBy === 'series_asc' ? 'selected' : ''}>Saga (A–Z)</option>
              <option value="rating" ${filters.sortBy === 'rating' ? 'selected' : ''}>Maior nota</option>
              <option value="rating_asc" ${filters.sortBy === 'rating_asc' ? 'selected' : ''}>Menor nota</option>
              <option value="pages" ${filters.sortBy === 'pages' ? 'selected' : ''}>Mais páginas</option>
              <option value="pages_asc" ${filters.sortBy === 'pages_asc' ? 'selected' : ''}>Menos páginas</option>
              <option value="rainbow" ${filters.sortBy === 'rainbow' ? 'selected' : ''}>Cor (Arco-íris)</option>
              <option value="favorite_desc" ${filters.sortBy === 'favorite_desc' ? 'selected' : ''}>Favoritos primeiro</option>
              <option value="favorite_asc" ${filters.sortBy === 'favorite_asc' ? 'selected' : ''}>Não favoritos primeiro</option>
            </select>
          </label>
          <div class="segmented-group" role="group" aria-label="Visualização do catálogo">
            <button type="button" class="seg-btn ${viewMode === 'table' ? 'active' : ''}" data-cat-view="table">
              ${icon('table', 15)} Tabela
            </button>
            <button type="button" class="seg-btn ${viewMode === 'grid' ? 'active' : ''}" data-cat-view="grid">
              ${icon('grid', 15)} Grade
            </button>
          </div>
        </div>

        <!-- Painel Retrátil de Filtros Avançados (fechado por padrão, abre ao clicar em "Filtros") -->
        <div class="cat-filters-drawer ${filtersExpanded ? '' : 'hidden'}" id="cat-filters-drawer">
          <div class="filters-grid">
            <select class="form-select" id="flt-status" aria-label="Filtrar por status">
              <option value="all">Status: Todos</option>
              ${M.STATUS_OPTIONS.map(s => `<option value="${s.id}" ${filters.status === s.id ? 'selected' : ''}>${s.shortLabel}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-author" aria-label="Filtrar por autor">
              <option value="all">Autor(a): Todos</option>
              ${registeredAuthors.map(a => `<option value="${M.escapeHtml(a.key)}" ${filters.author === a.key ? 'selected' : ''}>${M.escapeHtml(a.name)}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-format" aria-label="Filtrar por formato">
              <option value="all">Formato: Todos</option>
              ${M.FORMAT_OPTIONS.map(f => `<option value="${f.id}" ${filters.format === f.id ? 'selected' : ''}>${f.label}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-genre" aria-label="Filtrar por gênero">
              <option value="all">Gênero: Todos</option>
              ${genres.map(g => `<option value="${M.escapeHtml(g)}" ${filters.genre === g ? 'selected' : ''}>${M.escapeHtml(g)}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-color" aria-label="Filtrar por cor">
              <option value="all">Cor: Todas</option>
              ${M.COLOR_FAMILIES.map(c => `<option value="${c.id}" ${filters.color === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-language" aria-label="Filtrar por idioma">
              <option value="all">Idioma: Todos</option>
              ${languages.map(l => `<option value="${M.escapeHtml(l)}" ${filters.language === l ? 'selected' : ''}>${M.escapeHtml(l)}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-origin" aria-label="Filtrar por origem">
              <option value="all">Origem: Todas</option>
              <option value="national" ${filters.origin === 'national' ? 'selected' : ''}>Nacional (Brasil)</option>
              <option value="international" ${filters.origin === 'international' ? 'selected' : ''}>Internacional</option>
            </select>

            <select class="form-select" id="flt-series" aria-label="Filtrar por saga">
              <option value="all">Saga: Todas</option>
              <option value="__standalone__" ${filters.series === '__standalone__' ? 'selected' : ''}>Volume único</option>
              ${seriesNames.map(s => `<option value="${M.escapeHtml(s)}" ${filters.series === s ? 'selected' : ''}>${M.escapeHtml(s)}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-acq" aria-label="Filtrar por origem da aquisição">
              <option value="all">Aquisição: Todas</option>
              ${M.ACQUISITION_SOURCES.map(a => `<option value="${a.id}" ${filters.acqSource === a.id ? 'selected' : ''}>${a.shortLabel}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-condition" aria-label="Filtrar por condição na chegada">
              <option value="all">Condição: Todas</option>
              ${M.ARRIVAL_CONDITIONS.map(c => `<option value="${c.id}" ${filters.condition === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-collection" aria-label="Filtrar por coleção personalizada">
              <option value="all">Coleção: Todas</option>
              ${collectionNames.map(c => `<option value="${M.escapeHtml(c)}" ${filters.collection === c ? 'selected' : ''}>${M.escapeHtml(c)}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-custom-shelf" aria-label="Filtrar por prateleira personalizada">
              <option value="all">Prateleira: Todas</option>
              ${customShelves.map(sh => `<option value="${sh.id}" ${filters.customShelf === sh.id ? 'selected' : ''}>${M.escapeHtml(sh.name)}</option>`).join('')}
            </select>

            <select class="form-select" id="flt-reading-mode" aria-label="Filtrar por tipo de leitura">
              <option value="all">Leitura: Todas</option>
              <option value="individual" ${filters.readingMode === 'individual' ? 'selected' : ''}>Individual</option>
              <option value="shared" ${filters.readingMode === 'shared' ? 'selected' : ''}>Leitura Conjunta</option>
            </select>

            <select class="form-select" id="flt-partner" aria-label="Filtrar por parceiro de leitura">
              <option value="all">Parceiro(a): Todos</option>
              ${partnerNames.map(p => `<option value="${M.escapeHtml(p)}" ${filters.partner === p ? 'selected' : ''}>Com ${M.escapeHtml(p)}</option>`).join('')}
            </select>
          </div>

          <div class="cat-drawer-chips">
            <button type="button" class="toggle-chip fav-filter-chip ${filters.onlyFavorites || filters.favoriteMode === 'only' ? 'active' : ''}" id="flt-fav">
              ${icon(filters.onlyFavorites || filters.favoriteMode === 'only' ? 'heartFilled' : 'heart', 13)} Apenas Favoritados
            </button>
            <button type="button" class="toggle-chip ${filters.onlySpecial ? 'active' : ''}" id="flt-special">
              ${icon('sparkles', 13)} Edição Especial
            </button>
            <button type="button" class="toggle-chip ${filters.onlyDeclutter ? 'active' : ''}" id="flt-declutter">
              ${icon('tag', 13)} Desapego / Venda / Troca
            </button>
            <button type="button" class="toggle-chip ${filters.onlyNoCover ? 'active' : ''}" id="flt-no-cover">
              ${icon('camera', 13)} Sem capa
            </button>
          </div>
        </div>

        <!-- Linha de resumo, chips de filtros ativos e contagem -->
        <div class="filter-toggles cat-summary-bar">
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
            ${activeChips.map(ch => `
              <button type="button" class="cat-active-chip" data-clear-chip="${ch.key}" title="Remover filtro">
                <span>${M.escapeHtml(ch.label)}</span>
                <span class="cat-active-chip-x" aria-hidden="true">×</span>
              </button>
            `).join('')}
            ${activeFilterCount > 0 ? `<button type="button" class="btn btn-ghost btn-xs" id="flt-clear">${icon('x', 13)} Limpar filtros (${activeFilterCount})</button>` : ''}
            ${activeFilterCount === 0 && viewMode === 'table' ? `<span class="table-meta">Clique no nome de qualquer coluna abaixo para classificar ou filtrar</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            ${filtered.length > 0 ? `
              <button type="button" class="btn btn-ghost btn-xs" id="btn-cat-select-all-filtered">
                ${icon('checkSquare', 13)} ${filtered.every(b => selectedIds.has(b.id)) ? 'Desmarcar visíveis' : `Selecionar todos (${filtered.length})`}
              </button>
            ` : ''}
            <span class="text-muted" id="cat-result-count" style="font-size:0.83rem">
              Mostrando <strong>${filtered.length}</strong> de ${books.length} ${books.length === 1 ? 'livro' : 'livros'}
            </span>
          </div>
        </div>
      </section>

      <div id="catalog-bulk-bar-slot">${renderBulkBar()}</div>

      <!-- Resultados -->
      <div id="catalog-results">
        ${renderResults(filtered, viewMode)}
      </div>
    `;

    const colContext = {
      spaceBooks,
      registeredAuthors,
      genres,
      seriesNames,
      readYears
    };

    // Toggle collapsible filters drawer
    const toggleFiltersBtn = container.querySelector('#btn-cat-toggle-filters');
    if (toggleFiltersBtn) {
      toggleFiltersBtn.addEventListener('click', () => {
        filtersExpanded = !filtersExpanded;
        const drawer = container.querySelector('#cat-filters-drawer');
        if (drawer) drawer.classList.toggle('hidden', !filtersExpanded);
        toggleFiltersBtn.classList.toggle('is-open', filtersExpanded);
        toggleFiltersBtn.setAttribute('aria-expanded', String(filtersExpanded));
        const chev = toggleFiltersBtn.querySelector('.cat-filters-chevron');
        if (chev) chev.textContent = filtersExpanded ? '▴' : '▾';
      });
    }

    // Remove individual active filter chips
    container.querySelectorAll('[data-clear-chip]').forEach(btn => {
      btn.addEventListener('click', () => {
        clearSingleChip(btn.dataset.clearChip);
        render(container, state, actions);
      });
    });

    // Bind Space Switcher
    container.querySelectorAll('[data-cat-space]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.updatePrefs({ catalogSpace: btn.dataset.catSpace });
      });
    });

    // Bind Custom Shelves strip
    container.querySelectorAll('[data-cat-shelf]').forEach(btn => {
      btn.addEventListener('click', () => {
        filters.customShelf = btn.dataset.catShelf;
        render(container, state, actions);
      });
    });
    const manageShelvesBtn = container.querySelector('#btn-cat-manage-shelves');
    if (manageShelvesBtn && actions.openCustomShelvesModal) {
      manageShelvesBtn.addEventListener('click', () => actions.openCustomShelvesModal());
    }

    // Bind Search (without losing focus!)
    const searchInp = container.querySelector('#cat-search');
    searchInp.addEventListener('input', () => {
      cleanupPopoverListeners();
      openColMenu = null;
      filters.query = searchInp.value;
      const res = sortCatalogBooks(applyFilters(state.books, state.prefs.catalogSpace || 'all', state.customShelves), filters.sortBy);
      container.querySelector('#catalog-results').innerHTML = renderResults(res, state.prefs.catalogViewMode || 'table');
      const countEl = container.querySelector('#cat-result-count');
      if (countEl) {
        countEl.innerHTML = `Mostrando <strong>${res.length}</strong> de ${state.books.length} ${state.books.length === 1 ? 'livro' : 'livros'}`;
      }
      bindRowClicks(container, state, actions, colContext);
    });

    // Bind Selects & Toggles
    const bindSelect = (id, key) => {
      const el = container.querySelector(id);
      if (el) {
        el.addEventListener('change', e => {
          filters[key] = e.target.value;
          render(container, state, actions);
        });
      }
    };
    bindSelect('#flt-status', 'status');
    bindSelect('#cat-sort-select', 'sortBy');
    bindSelect('#flt-author', 'author');
    bindSelect('#flt-format', 'format');
    bindSelect('#flt-genre', 'genre');
    bindSelect('#flt-color', 'color');
    bindSelect('#flt-language', 'language');
    bindSelect('#flt-origin', 'origin');
    bindSelect('#flt-series', 'series');
    bindSelect('#flt-acq', 'acqSource');
    bindSelect('#flt-condition', 'condition');
    bindSelect('#flt-collection', 'collection');
    bindSelect('#flt-custom-shelf', 'customShelf');
    bindSelect('#flt-reading-mode', 'readingMode');
    bindSelect('#flt-partner', 'partner');

    container.querySelector('#flt-fav').addEventListener('click', () => {
      const next = !(filters.onlyFavorites || filters.favoriteMode === 'only');
      filters.onlyFavorites = next;
      filters.favoriteMode = next ? 'only' : 'all';
      render(container, state, actions);
    });
    container.querySelector('#flt-special').addEventListener('click', () => {
      filters.onlySpecial = !filters.onlySpecial;
      render(container, state, actions);
    });
    container.querySelector('#flt-declutter').addEventListener('click', () => {
      filters.onlyDeclutter = !filters.onlyDeclutter;
      render(container, state, actions);
    });
    container.querySelector('#flt-no-cover').addEventListener('click', () => {
      filters.onlyNoCover = !filters.onlyNoCover;
      render(container, state, actions);
    });
    const selAllBtn = container.querySelector('#btn-cat-select-all-filtered');
    if (selAllBtn) {
      selAllBtn.addEventListener('click', () => {
        const allVisSelected = filtered.every(b => selectedIds.has(b.id));
        if (allVisSelected) {
          filtered.forEach(b => selectedIds.delete(b.id));
        } else {
          filtered.forEach(b => selectedIds.add(b.id));
        }
        render(container, state, actions);
      });
    }
    const clearBtn = container.querySelector('#flt-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        resetFilters();
        render(container, state, actions);
      });
    }

    container.querySelectorAll('[data-cat-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.updatePrefs({ catalogViewMode: btn.dataset.catView });
      });
    });

    const extImportBtn = container.querySelector('#btn-import-goodreads-skoob');
    if (extImportBtn) extImportBtn.addEventListener('click', () => actions.openExternalImportModal('auto'));

    const catPartnersBtn = container.querySelector('#btn-manage-partners-cat');
    if (catPartnersBtn) catPartnersBtn.addEventListener('click', () => actions.openPartnersManager());

    // Export / Import / Reset Seguro
    container.querySelector('#btn-export-json').addEventListener('click', () => {
      actions.exportFullBackup();
    });

    container.querySelector('#btn-export-csv').addEventListener('click', () => {
      const csv = M.exportToCSV(state.books);
      downloadFile(csv, `bibliontheca-acervo-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
      actions.showToast('Planilha CSV exportada!');
    });

    container.querySelector('#inp-import-file').addEventListener('change', e => {
      const inputEl = e.target;
      const file = inputEl.files && inputEl.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const text = String(ev.target.result || '');
          let imported = [];
          if (file.name.toLowerCase().endsWith('.json')) {
            const parsedRes = window.LibApp.Storage.parseBackupPayload(text);
            if (!parsedRes.ok) throw new Error(parsedRes.error || 'JSON não contém uma lista de livros.');
            imported = parsedRes.payload.data.books || [];
          } else {
            imported = M.importFromCSV(text);
          }
          if (imported.length === 0) throw new Error('Nenhum livro válido encontrado no arquivo.');
          const replace = window.confirm(
            `Encontrados ${imported.length} livros em "${file.name}".\n\nClique OK para SUBSTITUIR o acervo atual, ou Cancelar para MESCLAR (adicionar aos livros existentes).`
          );
          actions.importBooks(imported, replace);
        } catch (err) {
          actions.showToast(`Erro na importação: ${err.message}`);
        } finally {
          inputEl.value = '';
        }
      };
      reader.readAsText(file, 'utf-8');
    });

    container.querySelector('#btn-reset-demo').addEventListener('click', () => {
      actions.openBackupModal();
      setTimeout(() => {
        const card = document.getElementById('reset-account-card');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const openBtn = document.getElementById('btn-open-reset-confirm');
        if (openBtn && !openBtn.classList.contains('hidden')) openBtn.click();
      }, 60);
    });

    bindRowClicks(container, state, actions, colContext);
    bindBulkBar(container, state, actions);
  }

  function renderBulkBar() {
    if (selectedIds.size === 0) return '';
    const n = selectedIds.size;
    return `
      <div class="bulk-actions-bar" role="region" aria-label="Ações em massa para livros selecionados">
        <div class="bulk-actions-count">
          ${icon('checkSquare', 16)}
          <strong>${n} ${n === 1 ? 'livro selecionado' : 'livros selecionados'}</strong>
          <button type="button" class="btn btn-ghost btn-xs" id="btn-bulk-clear">Limpar</button>
        </div>
        <div class="bulk-actions-btns">
          <button type="button" class="btn btn-secondary btn-xs" data-bulk-status="someday" title="Remove da Estante Física e move para Quero Ler (mantendo na saga)">
            ${icon('bookmark', 13)} Mover p/ Quero Ler
          </button>
          <button type="button" class="btn btn-secondary btn-xs" data-bulk-status="wishlist" title="Remove da Estante Física e move para Lista de Desejos">
            ${icon('heart', 13)} Mover p/ Wishlist
          </button>
          <button type="button" class="btn btn-secondary btn-xs" data-bulk-format="ebook">
            ${icon('tablet', 13)} Mudar p/ eBook
          </button>
          <button type="button" class="btn btn-secondary btn-xs" data-bulk-format="physical">
            ${icon('book', 13)} Mudar p/ Físico
          </button>
          <button type="button" class="btn btn-secondary btn-xs" data-bulk-format="borrowed">
            ${icon('bookOpen', 13)} Emprestado
          </button>
          <button type="button" class="btn btn-secondary btn-xs" data-bulk-status="read">
            ${icon('check', 13)} Marcar Lido
          </button>
          <button type="button" class="btn btn-danger btn-xs" id="btn-bulk-delete">
            ${icon('trash', 13)} Excluir (${n})
          </button>
        </div>
      </div>
    `;
  }

  function bindBulkBar(container, state, actions) {
    const clearBtn = container.querySelector('#btn-bulk-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        selectedIds.clear();
        render(container, state, actions);
      });
    }
    container.querySelectorAll('[data-bulk-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ids = [...selectedIds];
        selectedIds.clear();
        actions.bulkUpdateBooks(ids, { status: btn.dataset.bulkStatus });
      });
    });
    container.querySelectorAll('[data-bulk-format]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ids = [...selectedIds];
        selectedIds.clear();
        actions.bulkUpdateBooks(ids, { formats: [btn.dataset.bulkFormat] });
      });
    });
    const delBtn = container.querySelector('#btn-bulk-delete');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        const ids = [...selectedIds];
        if (window.confirm(`Excluir permanentemente ${ids.length} livro${ids.length === 1 ? '' : 's'} selecionado${ids.length === 1 ? '' : 's'}?`)) {
          selectedIds.clear();
          actions.bulkDeleteBooks(ids);
        }
      });
    }
  }

  function renderColumnHeader(colId, label, extraStyle) {
    const st = getColumnState(colId);
    return `
      <th class="col-interactive ${st.sortDir ? 'is-sorted' : ''} ${st.isFiltered ? 'is-filtered' : ''}" ${extraStyle ? `style="${extraStyle}"` : ''}>
        <button type="button"
                class="th-col-btn ${openColMenu === colId ? 'is-open' : ''}"
                data-col-menu="${colId}"
                aria-haspopup="true"
                aria-expanded="${openColMenu === colId}"
                title="Clique para classificar ou filtrar por ${label}">
          <span class="th-col-label">${label}</span>
          <span class="th-col-indicators">
            ${st.sortDir ? `<span class="th-sort-arrow" aria-hidden="true">${st.sortDir === 'asc' ? '↑' : '↓'}</span>` : ''}
            ${st.isFiltered ? `<span class="th-filter-dot" aria-hidden="true"></span>` : ''}
            <span class="th-caret" aria-hidden="true">▾</span>
          </span>
        </button>
      </th>
    `;
  }

  function openColumnPopover(colId, anchorBtn, container, state, actions, colContext) {
    const wasSame = openColMenu === colId;
    cleanupPopoverListeners();
    if (wasSame) {
      openColMenu = null;
      container.querySelectorAll('.th-col-btn').forEach(b => {
        b.classList.remove('is-open');
        b.setAttribute('aria-expanded', 'false');
      });
      return;
    }

    openColMenu = colId;
    container.querySelectorAll('.th-col-btn').forEach(b => {
      const match = b.dataset.colMenu === colId;
      b.classList.toggle('is-open', match);
      b.setAttribute('aria-expanded', String(match));
    });

    const { spaceBooks, registeredAuthors, genres, seriesNames, readYears } = colContext;
    const colTitles = {
      book: 'Livro',
      status: 'Status',
      formats: 'Formatos / Arquivos',
      genre_series: 'Gênero & Saga',
      read_date: 'Data de conclusão',
      color_pages: 'Cor / Páginas',
      rating: 'Nota',
      favorite: 'Favoritos'
    };

    const sortOptionsByCol = {
      book: [
        { id: 'title', label: 'Título (A → Z)' },
        { id: 'title_desc', label: 'Título (Z → A)' },
        { id: 'author', label: 'Autor(a) (A → Z)' },
        { id: 'author_desc', label: 'Autor(a) (Z → A)' }
      ],
      status: [
        { id: 'status_asc', label: 'Status (A → Z)' },
        { id: 'status_desc', label: 'Status (Z → A)' }
      ],
      formats: [
        { id: 'format_asc', label: 'Formato (A → Z)' },
        { id: 'format_desc', label: 'Formato (Z → A)' }
      ],
      genre_series: [
        { id: 'genre_asc', label: 'Gênero (A → Z)' },
        { id: 'genre_desc', label: 'Gênero (Z → A)' },
        { id: 'series_asc', label: 'Saga (A → Z)' }
      ],
      read_date: [
        { id: 'read_date_desc', label: 'Mais recentes primeiro' },
        { id: 'read_date_asc', label: 'Mais antigos primeiro' }
      ],
      color_pages: [
        { id: 'pages', label: 'Mais páginas primeiro' },
        { id: 'pages_asc', label: 'Menos páginas primeiro' },
        { id: 'rainbow', label: 'Cor (Ordem arco-íris)' }
      ],
      rating: [
        { id: 'rating', label: 'Maior nota primeiro' },
        { id: 'rating_asc', label: 'Menor nota primeiro' }
      ],
      favorite: [
        { id: 'favorite_desc', label: 'Favoritos primeiro' },
        { id: 'favorite_asc', label: 'Não favoritos primeiro' }
      ]
    };

    function buildFilterBody() {
      if (colId === 'book') {
        return `
          <div class="col-pop-field">
            <label class="col-pop-label" for="col-pop-author">Filtrar por autor(a)</label>
            <select class="form-select col-pop-select" id="col-pop-author" data-pop-select="author">
              <option value="all">Todos os autores</option>
              ${registeredAuthors.map(a => `<option value="${M.escapeHtml(a.key)}" ${filters.author === a.key ? 'selected' : ''}>${M.escapeHtml(a.name)}</option>`).join('')}
            </select>
          </div>
          <div class="col-pop-toggles">
            <button type="button" class="col-pop-opt ${filters.onlyNoCover ? 'active' : ''}" data-pop-toggle="onlyNoCover">
              <span>${icon('camera', 13)} Apenas sem capa</span>
              ${filters.onlyNoCover ? `<span class="col-pop-check">✓</span>` : ''}
            </button>
            <button type="button" class="col-pop-opt ${filters.onlySpecial ? 'active' : ''}" data-pop-toggle="onlySpecial">
              <span>${icon('sparkles', 13)} Edição Especial</span>
              ${filters.onlySpecial ? `<span class="col-pop-check">✓</span>` : ''}
            </button>
          </div>
        `;
      }
      if (colId === 'status') {
        return `
          <div class="col-pop-list">
            <button type="button" class="col-pop-opt ${filters.status === 'all' ? 'active' : ''}" data-pop-filter="status|all">
              <span>Todos</span>
              <span class="col-pop-cnt tabular">${spaceBooks.length}</span>
            </button>
            ${M.STATUS_OPTIONS.map(st => {
              const cnt = spaceBooks.filter(b => b.status === st.id).length;
              return `
                <button type="button" class="col-pop-opt ${filters.status === st.id ? 'active' : ''}" data-pop-filter="status|${st.id}">
                  <span>${M.escapeHtml(st.shortLabel)}</span>
                  <span class="col-pop-cnt tabular">${cnt}</span>
                </button>
              `;
            }).join('')}
          </div>
        `;
      }
      if (colId === 'formats') {
        return `
          <div class="col-pop-list">
            <button type="button" class="col-pop-opt ${filters.format === 'all' ? 'active' : ''}" data-pop-filter="format|all">
              <span>Todos os formatos</span>
              <span class="col-pop-cnt tabular">${spaceBooks.length}</span>
            </button>
            ${M.FORMAT_OPTIONS.map(f => {
              const cnt = spaceBooks.filter(b => (b.formats || []).includes(f.id)).length;
              return `
                <button type="button" class="col-pop-opt ${filters.format === f.id ? 'active' : ''}" data-pop-filter="format|${f.id}">
                  <span>${icon(f.icon, 13)} ${M.escapeHtml(f.label)}</span>
                  <span class="col-pop-cnt tabular">${cnt}</span>
                </button>
              `;
            }).join('')}
          </div>
        `;
      }
      if (colId === 'genre_series') {
        return `
          <div class="col-pop-field">
            <label class="col-pop-label" for="col-pop-genre">Gênero</label>
            <select class="form-select col-pop-select" id="col-pop-genre" data-pop-select="genre">
              <option value="all">Todos os gêneros</option>
              ${genres.map(g => `<option value="${M.escapeHtml(g)}" ${filters.genre === g ? 'selected' : ''}>${M.escapeHtml(g)}</option>`).join('')}
            </select>
          </div>
          <div class="col-pop-field">
            <label class="col-pop-label" for="col-pop-series">Saga / Série</label>
            <select class="form-select col-pop-select" id="col-pop-series" data-pop-select="series">
              <option value="all">Todas as sagas</option>
              <option value="__standalone__" ${filters.series === '__standalone__' ? 'selected' : ''}>Volume único</option>
              ${seriesNames.map(s => `<option value="${M.escapeHtml(s)}" ${filters.series === s ? 'selected' : ''}>${M.escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div class="col-pop-field">
            <span class="col-pop-label">Origem</span>
            <div class="col-pop-pills">
              <button type="button" class="col-pop-pill ${filters.origin === 'all' ? 'active' : ''}" data-pop-filter="origin|all">Todas</button>
              <button type="button" class="col-pop-pill ${filters.origin === 'national' ? 'active' : ''}" data-pop-filter="origin|national">Nacional</button>
              <button type="button" class="col-pop-pill ${filters.origin === 'international' ? 'active' : ''}" data-pop-filter="origin|international">Internacional</button>
            </div>
          </div>
        `;
      }
      if (colId === 'read_date') {
        const noDateCount = spaceBooks.filter(b => !extractReadYear(b.readDate)).length;
        return `
          <div class="col-pop-list">
            <button type="button" class="col-pop-opt ${filters.readYear === 'all' ? 'active' : ''}" data-pop-filter="readYear|all">
              <span>Todas as datas</span>
              <span class="col-pop-cnt tabular">${spaceBooks.length}</span>
            </button>
            ${readYears.map(yr => {
              const cnt = spaceBooks.filter(b => extractReadYear(b.readDate) === yr).length;
              return `
                <button type="button" class="col-pop-opt ${filters.readYear === yr ? 'active' : ''}" data-pop-filter="readYear|${yr}">
                  <span>Concluídos em ${yr}</span>
                  <span class="col-pop-cnt tabular">${cnt}</span>
                </button>
              `;
            }).join('')}
            <button type="button" class="col-pop-opt ${filters.readYear === 'none' ? 'active' : ''}" data-pop-filter="readYear|none">
              <span>Sem data de conclusão</span>
              <span class="col-pop-cnt tabular">${noDateCount}</span>
            </button>
          </div>
        `;
      }
      if (colId === 'color_pages') {
        return `
          <div class="col-pop-field">
            <span class="col-pop-label">Cor da lombada</span>
            <div class="col-pop-pills">
              <button type="button" class="col-pop-pill ${filters.color === 'all' ? 'active' : ''}" data-pop-filter="color|all">Todas</button>
              ${M.COLOR_FAMILIES.map(c => `
                <button type="button" class="col-pop-pill ${filters.color === c.id ? 'active' : ''}" data-pop-filter="color|${c.id}" title="${M.escapeHtml(c.label)}">
                  <span class="color-dot" style="background:${c.swatch};width:10px;height:10px"></span>
                  <span>${M.escapeHtml(c.label.split(' / ')[0])}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="col-pop-field">
            <span class="col-pop-label">Quantidade de páginas</span>
            <div class="col-pop-list">
              <button type="button" class="col-pop-opt ${filters.pageRange === 'all' ? 'active' : ''}" data-pop-filter="pageRange|all"><span>Qualquer tamanho</span></button>
              <button type="button" class="col-pop-opt ${filters.pageRange === 'short' ? 'active' : ''}" data-pop-filter="pageRange|short"><span>Curtos (até 200 p.)</span></button>
              <button type="button" class="col-pop-opt ${filters.pageRange === 'medium' ? 'active' : ''}" data-pop-filter="pageRange|medium"><span>Médios (201 a 450 p.)</span></button>
              <button type="button" class="col-pop-opt ${filters.pageRange === 'long' ? 'active' : ''}" data-pop-filter="pageRange|long"><span>Tijolões (451+ p.)</span></button>
            </div>
          </div>
        `;
      }
      if (colId === 'rating') {
        const opts = [
          { id: 'all', label: 'Todas as notas', cnt: spaceBooks.length },
          { id: '5', label: '5 ★ (Nota máxima)', cnt: spaceBooks.filter(b => Number(b.rating) === 5).length },
          { id: '4plus', label: '4 ★ ou mais', cnt: spaceBooks.filter(b => Number(b.rating) >= 4).length },
          { id: '3plus', label: '3 ★ ou mais', cnt: spaceBooks.filter(b => Number(b.rating) >= 3).length },
          { id: 'under3', label: 'Abaixo de 3 ★', cnt: spaceBooks.filter(b => Number(b.rating) > 0 && Number(b.rating) < 3).length },
          { id: 'unrated', label: 'Sem avaliação', cnt: spaceBooks.filter(b => !(Number(b.rating) > 0)).length }
        ];
        return `
          <div class="col-pop-list">
            ${opts.map(o => `
              <button type="button" class="col-pop-opt ${filters.ratingFilter === o.id ? 'active' : ''}" data-pop-filter="ratingFilter|${o.id}">
                <span>${o.label}</span>
                <span class="col-pop-cnt tabular">${o.cnt}</span>
              </button>
            `).join('')}
          </div>
        `;
      }
      if (colId === 'favorite') {
        const favOnly = filters.onlyFavorites || filters.favoriteMode === 'only';
        const favNot = filters.favoriteMode === 'not';
        const favAll = !favOnly && !favNot;
        const favCnt = spaceBooks.filter(b => b.favorite).length;
        return `
          <div class="col-pop-list">
            <button type="button" class="col-pop-opt ${favAll ? 'active' : ''}" data-pop-fav="all">
              <span>Todos</span>
              <span class="col-pop-cnt tabular">${spaceBooks.length}</span>
            </button>
            <button type="button" class="col-pop-opt ${favOnly ? 'active' : ''}" data-pop-fav="only">
              <span>${icon('heartFilled', 13)} Apenas favoritados</span>
              <span class="col-pop-cnt tabular">${favCnt}</span>
            </button>
            <button type="button" class="col-pop-opt ${favNot ? 'active' : ''}" data-pop-fav="not">
              <span>${icon('heart', 13)} Não favoritados</span>
              <span class="col-pop-cnt tabular">${spaceBooks.length - favCnt}</span>
            </button>
          </div>
        `;
      }
      return '';
    }

    const colState = getColumnState(colId);
    const sortOpts = sortOptionsByCol[colId] || [];

    const pop = document.createElement('div');
    pop.id = 'cat-col-popover';
    pop.className = 'cat-col-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', `Classificar e filtrar por ${colTitles[colId] || colId}`);
    pop.innerHTML = `
      <div class="col-pop-head">
        <strong>${M.escapeHtml(colTitles[colId] || colId)}</strong>
        <div style="display:flex;align-items:center;gap:4px">
          ${(colState.sortDir || colState.isFiltered) ? `<button type="button" class="btn btn-ghost btn-xs" id="col-pop-clear">Limpar</button>` : ''}
          <button type="button" class="icon-btn col-pop-close" id="col-pop-close" aria-label="Fechar">${icon('x', 13)}</button>
        </div>
      </div>

      <div class="col-pop-section">
        <div class="col-pop-section-title">Classificar</div>
        <div class="col-pop-list">
          ${sortOpts.map(so => `
            <button type="button" class="col-pop-opt ${filters.sortBy === so.id ? 'active' : ''}" data-pop-sort="${so.id}">
              <span>${M.escapeHtml(so.label)}</span>
              ${filters.sortBy === so.id ? `<span class="col-pop-check">✓</span>` : ''}
            </button>
          `).join('')}
          ${colState.sortDir ? `
            <button type="button" class="col-pop-opt" data-pop-sort="default">
              <span style="color:var(--text-muted)">Voltar à ordem padrão</span>
            </button>
          ` : ''}
        </div>
      </div>

      <div class="col-pop-section">
        <div class="col-pop-section-title">Filtrar</div>
        ${buildFilterBody()}
      </div>
    `;

    document.body.appendChild(pop);

    // Position fixed popover right below header button, clamped inside viewport
    const rect = anchorBtn.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    const pad = 10;
    let left = rect.left;
    if (left + popRect.width > window.innerWidth - pad) {
      left = Math.max(pad, rect.right - popRect.width);
    }
    if (left < pad) left = pad;
    let top = rect.bottom + 6;
    if (top + popRect.height > window.innerHeight - pad) {
      const above = rect.top - popRect.height - 6;
      top = above >= pad ? above : Math.max(pad, window.innerHeight - popRect.height - pad);
    }
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;

    // Bind popover actions
    const closeNow = () => {
      cleanupPopoverListeners();
      openColMenu = null;
      container.querySelectorAll('.th-col-btn').forEach(b => {
        b.classList.remove('is-open');
        b.setAttribute('aria-expanded', 'false');
      });
    };

    const closeBtn = pop.querySelector('#col-pop-close');
    if (closeBtn) closeBtn.addEventListener('click', closeNow);

    const clearColBtn = pop.querySelector('#col-pop-clear');
    if (clearColBtn) {
      clearColBtn.addEventListener('click', () => {
        clearColumn(colId);
        render(container, state, actions);
      });
    }

    pop.querySelectorAll('[data-pop-sort]').forEach(btn => {
      btn.addEventListener('click', () => {
        filters.sortBy = btn.dataset.popSort;
        render(container, state, actions);
      });
    });

    pop.querySelectorAll('[data-pop-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [field, val] = btn.dataset.popFilter.split('|');
        filters[field] = val;
        render(container, state, actions);
      });
    });

    pop.querySelectorAll('[data-pop-select]').forEach(sel => {
      sel.addEventListener('change', () => {
        filters[sel.dataset.popSelect] = sel.value;
        render(container, state, actions);
      });
    });

    pop.querySelectorAll('[data-pop-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.popToggle;
        filters[key] = !filters[key];
        render(container, state, actions);
      });
    });

    pop.querySelectorAll('[data-pop-fav]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.popFav;
        filters.favoriteMode = mode;
        filters.onlyFavorites = mode === 'only';
        render(container, state, actions);
      });
    });

    const onDocMouseDown = e => {
      if (pop.contains(e.target) || anchorBtn.contains(e.target)) return;
      closeNow();
    };
    const onDocKeyDown = e => {
      if (e.key === 'Escape') closeNow();
    };
    const onWindowResize = () => closeNow();

    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onDocKeyDown);
    window.addEventListener('resize', onWindowResize);
    activePopoverCleanup = () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onDocKeyDown);
      window.removeEventListener('resize', onWindowResize);
    };
  }

  function renderResults(filtered, viewMode) {
    if (filtered.length === 0) {
      return `
        <div class="empty-state">
          ${icon('search', 34)}
          <h3>Nenhum livro encontrado</h3>
          <p>Tente ajustar os termos da busca ou limpar os filtros ativos.</p>
        </div>
      `;
    }

    if (viewMode === 'grid') {
      return `
        <div class="catalog-grid">
          ${filtered.map(b => {
            const st = M.getStatusMeta(b.status);
            const fg = M.getContrastText(b.spineColor);
            const isSel = selectedIds.has(b.id);
            return `
              <article class="book-card ${isSel ? 'book-card-selected' : ''}" data-open-book="${b.id}">
                <div class="card-cover-thumb" style="background:${b.spineColor};color:${fg}">
                  ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" loading="lazy" />` : M.escapeHtml(b.title.slice(0, 26))}
                </div>
                <div class="card-body">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                    <div style="display:flex;align-items:center;gap:6px">
                      <input type="checkbox" class="cat-bulk-cb" data-cat-select="${b.id}" ${isSel ? 'checked' : ''} aria-label="Selecionar ${M.escapeHtml(b.title)}" />
                      <span class="badge badge-${b.status}">${st.shortLabel}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:5px">
                      ${b.specialEdition ? `<span style="color:var(--accent)" title="Edição Especial">${icon('sparkles', 13)}</span>` : ''}
                      <button type="button" class="fav-heart-btn ${b.favorite ? 'active' : ''}" data-cat-toggle-fav="${b.id}" title="${b.favorite ? 'Remover dos favoritados' : 'Marcar como favoritado'}">
                        ${icon(b.favorite ? 'heartFilled' : 'heart', 15)}
                      </button>
                    </div>
                  </div>
                  <div class="card-title">${M.escapeHtml(b.title)}</div>
                  <div class="card-author">${M.escapeHtml(b.author)}</div>
                  <div class="table-meta">
                    ${M.escapeHtml(b.genre)}${b.pages ? ` • ${b.pages} págs.` : ''}${b.rating ? ` • <span style="color:#c9a227;font-weight:700">${M.formatRating(b.rating)} ★</span>` : ''}
                  </div>
                  ${b.readDate ? `<div class="table-meta" style="display:flex;align-items:center;gap:4px">${icon('calendar', 11)} ${M.formatDateBR(b.readDate)}</div>` : ''}
                  <div class="card-formats">
                    ${M.formatReadingBadgeText(b.readingMode, b.readingPartners, b.status === 'read') ? `<span class="badge badge-shared" style="font-size:0.68rem;padding:2px 6px">${icon('users', 10)} ${M.escapeHtml(M.formatReadingBadgeText(b.readingMode, b.readingPartners, b.status === 'read'))}</span>` : ''}
                    ${renderBookFormats(b)}
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }

    // Table view with interactive column headers (Sort + Filter per column)
    const allVisSel = filtered.length > 0 && filtered.every(b => selectedIds.has(b.id));
    return `
      <div class="table-wrap">
        <table class="catalog-table">
          <thead>
            <tr>
              <th style="width:34px;text-align:center">
                <input type="checkbox" class="cat-bulk-cb" id="cat-select-all-th" ${allVisSel ? 'checked' : ''} aria-label="Selecionar todos os livros visíveis" />
              </th>
              ${renderColumnHeader('book', 'Livro')}
              ${renderColumnHeader('status', 'Status')}
              ${renderColumnHeader('formats', 'Formatos / Arquivos')}
              ${renderColumnHeader('genre_series', 'Gênero & Saga')}
              ${renderColumnHeader('read_date', 'Data de conclusão')}
              ${renderColumnHeader('color_pages', 'Cor / Págs.')}
              ${renderColumnHeader('rating', 'Nota')}
              ${renderColumnHeader('favorite', 'Fav.', 'text-align:center')}
            </tr>
          </thead>
          <tbody>
            ${filtered.map(b => {
              const st = M.getStatusMeta(b.status);
              const fg = M.getContrastText(b.spineColor);
              const isSel = selectedIds.has(b.id);
              return `
                <tr data-open-book="${b.id}" class="${isSel ? 'cat-row-selected' : ''}">
                  <td style="text-align:center">
                    <input type="checkbox" class="cat-bulk-cb" data-cat-select="${b.id}" ${isSel ? 'checked' : ''} aria-label="Selecionar ${M.escapeHtml(b.title)}" />
                  </td>
                  <td>
                    <div class="table-book-cell">
                      <div class="mini-book-thumb" style="background:${b.spineColor};color:${fg}">
                        ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" loading="lazy" />` : M.escapeHtml((b.title || '?')[0].toUpperCase())}
                      </div>
                      <div>
                        <div class="table-title">
                          ${M.escapeHtml(b.title)}
                          ${b.specialEdition ? `<span style="color:var(--accent);margin-left:3px" title="Edição Especial">${icon('sparkles', 12)}</span>` : ''}
                          ${M.formatReadingBadgeText(b.readingMode, b.readingPartners, b.status === 'read') ? `<span class="badge badge-shared" style="margin-left:4px;font-size:0.68rem;padding:1px 6px" title="${M.escapeHtml((b.readingPartners || []).join(', '))}">${icon('users', 10)} ${M.escapeHtml(M.formatReadingBadgeText(b.readingMode, b.readingPartners, b.status === 'read'))}</span>` : ''}
                        </div>
                        <div class="table-meta">${M.escapeHtml(b.author)} • ${M.escapeHtml(b.publisher || 'Editora não inf.')} ${b.year ? `(${b.year})` : ''}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span class="badge badge-${b.status}">${st.shortLabel}</span>
                    ${b.status === 'loaned' && b.loanedTo ? `<div class="table-meta" style="margin-top:3px">p/ ${M.escapeHtml(b.loanedTo)}</div>` : ''}
                  </td>
                  <td>
                    <div style="display:flex;flex-wrap:wrap;gap:4px">${renderBookFormats(b)}</div>
                  </td>
                  <td>
                    <div>${M.escapeHtml(b.genre || '—')}</div>
                    <div class="table-meta">
                      ${b.seriesName ? `${M.escapeHtml(b.seriesName)} #${b.volumeNumber || '?'}` : 'Volume único'}${b.country || b.origin ? ` • ${b.origin === 'national' ? 'Nacional' : M.escapeHtml(b.country || 'Internacional')}` : ''}
                    </div>
                  </td>
                  <td class="tabular">
                    <div class="table-meta" style="color:var(--text-secondary);white-space:nowrap">${b.readDate ? M.formatDateBR(b.readDate) : '—'}</div>
                  </td>
                  <td class="tabular">
                    <div style="display:flex;align-items:center;gap:6px">
                      <span class="color-dot" style="background:${b.spineColor}" title="${M.getColorFamilyMeta(M.getColorFamily(b.spineColor)).label}"></span>
                      <span>${b.pages ? `${b.pages} p.` : '—'}</span>
                    </div>
                  </td>
                  <td class="tabular">
                    ${b.rating ? `<span style="color:#c9a227;font-weight:700;white-space:nowrap">${M.formatRating(b.rating)} ★</span>` : '<span class="text-muted">—</span>'}
                  </td>
                  <td style="text-align:center">
                    <button type="button" class="fav-heart-btn ${b.favorite ? 'active' : ''}" data-cat-toggle-fav="${b.id}" title="${b.favorite ? 'Remover dos favoritados' : 'Marcar como favoritado'}">
                      ${icon(b.favorite ? 'heartFilled' : 'heart', 16)}
                    </button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function bindRowClicks(container, state, actions, colContext) {
    const thCb = container.querySelector('#cat-select-all-th');
    if (thCb) {
      thCb.addEventListener('change', () => {
        const vis = applyFilters(state.books, state.prefs.catalogSpace || 'all', state.customShelves);
        if (thCb.checked) vis.forEach(b => selectedIds.add(b.id));
        else vis.forEach(b => selectedIds.delete(b.id));
        render(container, state, actions);
      });
    }

    container.querySelectorAll('[data-col-menu]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        if (colContext) {
          openColumnPopover(btn.dataset.colMenu, btn, container, state, actions, colContext);
        }
      });
    });

    container.querySelectorAll('[data-cat-select]').forEach(cb => {
      cb.addEventListener('click', e => e.stopPropagation());
      cb.addEventListener('change', () => {
        const id = cb.dataset.catSelect;
        if (cb.checked) selectedIds.add(id);
        else selectedIds.delete(id);
        const slot = container.querySelector('#catalog-bulk-bar-slot');
        if (slot) {
          slot.innerHTML = renderBulkBar();
          bindBulkBar(container, state, actions);
        }
        const row = cb.closest('tr');
        if (row) row.classList.toggle('cat-row-selected', cb.checked);
        const card = cb.closest('.book-card');
        if (card) card.classList.toggle('book-card-selected', cb.checked);
      });
    });

    container.querySelectorAll('[data-cat-toggle-fav]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = btn.dataset.catToggleFav;
        const target = state.books.find(b => b.id === id);
        if (target) actions.updateBook(id, { favorite: !target.favorite }, false);
      });
    });

    container.querySelectorAll('[data-open-book]').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('[data-cat-toggle-fav]') || e.target.closest('[data-cat-select]') || e.target.closest('input[type="checkbox"]')) return;
        actions.openBookDetail(el.dataset.openBook);
      });
    });
  }

  return { render, setCustomShelfFilter, setOnlyFavoritesFilter };
})();
