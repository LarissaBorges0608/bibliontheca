/* ============================================================
   BIBLIOTHECA — Catálogo Completo (Busca, Filtros Avançados & Backup CSV/JSON)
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
    onlySpecial: false,
    onlyFavorites: false,
    onlyDeclutter: false,
    onlyNoCover: false,
    sortBy: 'default'
  };

  const selectedIds = new Set();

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
    filters.onlySpecial = false;
    filters.onlyFavorites = false;
    filters.onlyDeclutter = false;
    filters.onlyNoCover = false;
    filters.sortBy = 'default';
  }

  function sortCatalogBooks(list, sortBy) {
    const arr = [...list];
    switch (sortBy) {
      case 'read_date_desc':
        return arr.sort((a, b) => {
          const da = a.readDate || '';
          const db = b.readDate || '';
          if (da && db) return db.localeCompare(da) || (a.title || '').localeCompare(b.title || '', 'pt-BR');
          if (da) return -1;
          if (db) return 1;
          return (a.title || '').localeCompare(b.title || '', 'pt-BR');
        });
      case 'read_date_asc':
        return arr.sort((a, b) => {
          const da = a.readDate || '';
          const db = b.readDate || '';
          if (da && db) return da.localeCompare(db) || (a.title || '').localeCompare(b.title || '', 'pt-BR');
          if (da) return -1;
          if (db) return 1;
          return (a.title || '').localeCompare(b.title || '', 'pt-BR');
        });
      case 'title':
        return arr.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
      case 'author':
        return arr.sort((a, b) => (a.author || '').localeCompare(b.author || '', 'pt-BR'));
      case 'rating':
        return arr.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || (a.title || '').localeCompare(b.title || '', 'pt-BR'));
      case 'pages':
        return arr.sort((a, b) => (Number(b.pages) || 0) - (Number(a.pages) || 0));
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
      if (filters.onlySpecial && !b.specialEdition) return false;
      if (filters.onlyFavorites && !b.favorite) return false;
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

  function render(container, state, actions) {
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
    const filtered = sortCatalogBooks(applyFilters(books, catalogSpace, customShelves), filters.sortBy);

    const validIdSet = new Set(books.map(b => b.id));
    [...selectedIds].forEach(id => { if (!validIdSet.has(id)) selectedIds.delete(id); });

    const activeFilterCount = [
      filters.query, filters.status !== 'all', filters.author !== 'all', filters.format !== 'all', filters.genre !== 'all',
      filters.color !== 'all', filters.language !== 'all', filters.origin !== 'all',
      filters.series !== 'all', filters.acqSource !== 'all', filters.condition !== 'all', filters.collection !== 'all',
      filters.customShelf !== 'all', filters.readingMode !== 'all', filters.partner !== 'all',
      filters.onlySpecial, filters.onlyFavorites, filters.onlyDeclutter, filters.onlyNoCover
    ].filter(Boolean).length;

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

      <!-- Barra de Busca e Filtros -->
      <section class="filter-bar">
        <div class="search-row">
          <div class="search-input-wrap">
            <span class="search-icon">${icon('search', 16)}</span>
            <input type="search" class="form-input" id="cat-search" placeholder="Buscar título, autor, editora ou saga..." value="${M.escapeHtml(filters.query)}" />
          </div>
          <label class="select-inline" style="flex-shrink:0">
            <span>Ordenar:</span>
            <select class="form-select" id="cat-sort-select" aria-label="Ordenar catálogo">
              <option value="default" ${filters.sortBy === 'default' ? 'selected' : ''}>Padrão</option>
              <option value="read_date_desc" ${filters.sortBy === 'read_date_desc' ? 'selected' : ''}>Data de conclusão (mais recentes)</option>
              <option value="read_date_asc" ${filters.sortBy === 'read_date_asc' ? 'selected' : ''}>Data de conclusão (mais antigos)</option>
              <option value="title" ${filters.sortBy === 'title' ? 'selected' : ''}>Título (A–Z)</option>
              <option value="author" ${filters.sortBy === 'author' ? 'selected' : ''}>Autor(a) (A–Z)</option>
              <option value="rating" ${filters.sortBy === 'rating' ? 'selected' : ''}>Avaliação</option>
              <option value="pages" ${filters.sortBy === 'pages' ? 'selected' : ''}>Tamanho / Páginas</option>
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

        <div class="filter-toggles">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
            <button type="button" class="toggle-chip fav-filter-chip ${filters.onlyFavorites ? 'active' : ''}" id="flt-fav">
              ${icon(filters.onlyFavorites ? 'heartFilled' : 'heart', 13)} Apenas Favoritados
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
            ${activeFilterCount > 0 ? `<button type="button" class="btn btn-ghost btn-xs" id="flt-clear">${icon('x', 13)} Limpar filtros (${activeFilterCount})</button>` : ''}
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
      filters.query = searchInp.value;
      const res = sortCatalogBooks(applyFilters(state.books, state.prefs.catalogSpace || 'all', state.customShelves), filters.sortBy);
      container.querySelector('#catalog-results').innerHTML = renderResults(res, state.prefs.catalogViewMode || 'table');
      const countEl = container.querySelector('#cat-result-count');
      if (countEl) {
        countEl.innerHTML = `Mostrando <strong>${res.length}</strong> de ${state.books.length} ${state.books.length === 1 ? 'livro' : 'livros'}`;
      }
      bindRowClicks(container, state, actions);
    });

    // Bind Selects & Toggles
    const bindSelect = (id, key) => {
      container.querySelector(id).addEventListener('change', e => {
        filters[key] = e.target.value;
        render(container, state, actions);
      });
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
      filters.onlyFavorites = !filters.onlyFavorites;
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

    bindRowClicks(container, state, actions);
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

    // Table view
    const allVisSel = filtered.length > 0 && filtered.every(b => selectedIds.has(b.id));
    return `
      <div class="table-wrap">
        <table class="catalog-table">
          <thead>
            <tr>
              <th style="width:34px;text-align:center">
                <input type="checkbox" class="cat-bulk-cb" id="cat-select-all-th" ${allVisSel ? 'checked' : ''} aria-label="Selecionar todos os livros visíveis" />
              </th>
              <th>Livro</th>
              <th>Status</th>
              <th>Formatos / Arquivos</th>
              <th>Gênero & Saga</th>
              <th>Data de conclusão</th>
              <th>Cor / Págs.</th>
              <th>Nota</th>
              <th style="text-align:center">Fav.</th>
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

  function bindRowClicks(container, state, actions) {
    const thCb = container.querySelector('#cat-select-all-th');
    if (thCb) {
      thCb.addEventListener('change', () => {
        const vis = applyFilters(state.books, state.prefs.catalogSpace || 'all', state.customShelves);
        if (thCb.checked) vis.forEach(b => selectedIds.add(b.id));
        else vis.forEach(b => selectedIds.delete(b.id));
        render(container, state, actions);
      });
    }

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
