/* ============================================================
   BIBLIOTHECA — Desejos, Encalhados, Desapego,
   Próximos Lançamentos (Pré-venda/Radar), Sorteio Inteligente e Sagas/Coleções
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewTools = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  // Local view states
  let wishlistSubTab = 'wishlist'; // 'wishlist' | 'stale' | 'declutter'
  let wishlistQuery = '';
  let wishlistPriorityFilter = 'all';
  let wishlistAuthorFilter = 'all';
  let wishlistGenreFilter = 'all';
  let wishlistFormatFilter = 'all';
  let wishlistSeriesFilter = 'all';
  let wishlistSort = 'default';

  let somedayQuery = '';
  let somedayPriorityFilter = 'all';
  let somedayAuthorFilter = 'all';
  let somedayGenreFilter = 'all';
  let somedaySeriesFilter = 'all';
  let somedaySort = 'recent';

  let upcomingFilter = 'all'; // 'all' | 'preordered' | 'watching'
  let showUpcomingForm = false;

  let seriesSubTab = 'series'; // 'series' | 'collections' | 'partners' | 'authors'
  const seriesOrderMap = {}; // seriesKey -> 'reading' | 'publication' | 'recommended'
  let editingSeriesMetaKey = null;
  let showNewSagaForm = false;
  let editingPartnerName = null;
  let seriesQuery = '';
  let seriesAuthorFilter = 'all';
  let seriesGenreFilter = 'all';
  let seriesTypeFilter = 'all';
  let seriesReleaseFilter = 'all';
  let seriesProgressFilter = 'all';
  let seriesSort = 'name';
  let seriesReadingModeFilter = 'all'; // 'all' | 'individual' | 'shared'
  let seriesPartnerFilter = 'all';
  let seriesStatusFilter = 'all'; // 'all' | 'not_started' | 'in_progress' | 'completed' | 'abandoned'
  let seriesVisibleLimit = 24;

  function setSeriesSubTab(tab) {
    seriesSubTab = (tab && tab !== 'universes') ? tab : 'series';
  }

  const raffleFilters = {
    source: 'unread',        // 'unread' | 'someday' | 'unread_and_someday' | 'custom_shelf'
    somedayPriority: 'all',  // 'all' | 'asap' | 'next_semester' | 'this_year' | 'someday'
    customShelf: 'all',      // 'all' | shelfId
    onlyStale: false,
    onlyTijolao: false,
    onlyShort: false,
    format: 'all',
    genre: 'all',
    author: 'all',
    series: 'all',
    color: 'all'
  };
  let lastWinnerId = null;
  let isSpinning = false;

  // ==========================================================
  // 1. DESEJOS, ENCALHADOS E DESAPEGO
  // ==========================================================
  function renderWishlistAndStale(container, state, actions) {
    const staleMonths = state.prefs.staleMonths || 12;
    const wishlistBooks = state.books.filter(b => b.status === 'wishlist');
    const staleBooks = state.books
      .filter(b => M.isBookStale(b, staleMonths))
      .sort((a, b) => (a.acquisitionDate || '').localeCompare(b.acquisitionDate || ''));
    const declutterBooks = state.books.filter(b => M.isOwned(b) && b.forDeclutter);

    const activeTabPool = wishlistSubTab === 'wishlist'
      ? wishlistBooks
      : (wishlistSubTab === 'stale' ? staleBooks : declutterBooks);

    const wlAuthors = [...new Set(activeTabPool.map(b => (b.author || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const wlGenres = [...new Set(activeTabPool.map(b => (b.genre || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const wlSeriesList = [...new Set(activeTabPool.map(b => (b.seriesName || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    function filterAndSortWishlistPool(list, mode) {
      const q = wishlistQuery.trim().toLowerCase();
      let res = list.filter(b => {
        if (mode === 'wishlist' && wishlistPriorityFilter !== 'all' && b.wishlistPriority !== wishlistPriorityFilter) return false;
        if (wishlistAuthorFilter !== 'all' && (b.author || '').trim().toLowerCase() !== wishlistAuthorFilter) return false;
        if (wishlistGenreFilter !== 'all' && (b.genre || '').trim() !== wishlistGenreFilter) return false;
        if (wishlistFormatFilter !== 'all') {
          if (mode === 'wishlist') {
            if (M.normalizeFormatId(b.wishlistDesiredFormat) !== wishlistFormatFilter) return false;
          } else {
            if (!(b.formats || []).includes(wishlistFormatFilter)) return false;
          }
        }
        if (wishlistSeriesFilter !== 'all') {
          if (wishlistSeriesFilter === '__standalone__' && b.seriesName) return false;
          if (wishlistSeriesFilter !== '__standalone__' && (b.seriesName || '').trim() !== wishlistSeriesFilter) return false;
        }
        if (q) {
          const hay = [b.title, b.author, b.genre, b.seriesName, b.publisher, b.purchaseLocation, b.notes].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      if (wishlistSort === 'title') {
        res = [...res].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
      } else if (wishlistSort === 'author') {
        res = [...res].sort((a, b) => (a.author || '').localeCompare(b.author || '', 'pt-BR') || (a.title || '').localeCompare(b.title || '', 'pt-BR'));
      } else if (wishlistSort === 'price_asc') {
        res = [...res].sort((a, b) => (Number(a.price || a.declutterPrice) || 999999) - (Number(b.price || b.declutterPrice) || 999999));
      } else if (wishlistSort === 'price_desc') {
        res = [...res].sort((a, b) => (Number(b.price || b.declutterPrice) || 0) - (Number(a.price || a.declutterPrice) || 0));
      }
      return res;
    }

    function renderWishlistResultsHtml() {
      const fWish = filterAndSortWishlistPool(wishlistBooks, 'wishlist');
      const fStale = filterAndSortWishlistPool(staleBooks, 'stale');
      const fDeclutter = filterAndSortWishlistPool(declutterBooks, 'declutter');
      if (wishlistSubTab === 'wishlist') {
        if (fWish.length === 0) {
          return `
            <div class="empty-state">
              ${icon('heart', 36)}
              <h3>${wishlistBooks.length === 0 ? 'Nenhum livro nesta lista de desejos' : 'Nenhum livro encontrado nesse filtro'}</h3>
              <p>${wishlistBooks.length === 0
                ? 'Adicione livros que você planeja comprar para acompanhar prioridade, formato desejado e orçamento.'
                : 'Tente limpar a busca ou ajustar os filtros acima.'}</p>
              <button type="button" class="btn btn-primary" id="wl-empty-add">${icon('plus', 15)} Novo Livro Desejado</button>
            </div>
          `;
        }
        return `
          <div class="wishlist-grid">
            ${fWish.map(b => {
              const prio = M.getPriorityMeta(b.wishlistPriority);
              const fmt = M.getFormatMeta(b.wishlistDesiredFormat);
              const fg = M.getContrastText(b.spineColor);
              return `
                <article class="wish-card">
                  <div class="wish-card-top">
                    <div class="card-cover-thumb" style="background:${b.spineColor};color:${fg};cursor:pointer" data-open-book="${b.id}">
                      ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" loading="lazy" />` : M.escapeHtml(b.title.slice(0, 22))}
                    </div>
                    <div style="flex:1;min-width:0">
                      <span class="badge" style="background:${prio.color}1a;color:${prio.color};margin-bottom:6px">${prio.label}</span>
                      <div class="card-title" style="cursor:pointer" data-open-book="${b.id}">${M.escapeHtml(b.title)}</div>
                      <div class="card-author">${M.escapeHtml(b.author)}</div>
                      <div class="table-meta" style="margin-top:5px">Desejado em: <strong>${fmt.label}</strong></div>
                      ${b.seriesName ? `<div class="table-meta">${icon('layers', 11)} ${M.escapeHtml(b.seriesName)} #${b.volumeNumber || '?'}</div>` : ''}
                      ${b.price ? `<div class="table-meta">Ref.: ${M.formatCurrencyBRL(b.price)} ${b.purchaseLocation ? `(${M.escapeHtml(b.purchaseLocation)})` : ''}</div>` : ''}
                    </div>
                  </div>
                  ${b.notes ? `<p style="margin:0;font-size:0.83rem;color:var(--text-secondary)">${M.escapeHtml(b.notes)}</p>` : ''}
                  <div class="wish-card-footer">
                    <button type="button" class="btn btn-ghost btn-sm" data-open-book="${b.id}">Ver ficha</button>
                    <button type="button" class="btn btn-success btn-sm" data-acquire-id="${b.id}">
                      ${icon('check', 15)} Já adquiri!
                    </button>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        `;
      }
      if (wishlistSubTab === 'stale') {
        return `
          <div class="shelf-toolbar" style="margin-bottom:18px">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px">
              <span style="font-weight:600;font-size:0.88rem">${icon('clock', 15)} Considerar encalhado se não lido após:</span>
              <div class="segmented-group">
                <button type="button" class="seg-btn ${staleMonths === 6 ? 'active' : ''}" data-stale-m="6">6 meses</button>
                <button type="button" class="seg-btn ${staleMonths === 12 ? 'active' : ''}" data-stale-m="12">1 ano</button>
                <button type="button" class="seg-btn ${staleMonths === 24 ? 'active' : ''}" data-stale-m="24">2 anos</button>
              </div>
            </div>
            ${staleBooks.length > 0 ? `
              <button type="button" class="btn btn-primary btn-sm" id="btn-raffle-stale">
                ${icon('shuffle', 15)} Sortear entre encalhados
              </button>
            ` : ''}
          </div>
          ${fStale.length === 0 ? `
            <div class="empty-state">
              ${icon('checkCircle', 36)}
              <h3>${staleBooks.length === 0 ? 'Nenhum livro encalhado neste prazo!' : 'Nenhum encalhado encontrado nesse filtro'}</h3>
              <p>${staleBooks.length === 0
                ? `Não há livros não lidos no seu acervo adquiridos há mais de ${staleMonths >= 12 ? `${staleMonths / 12} ano(s)` : `${staleMonths} meses`}.`
                : 'Tente limpar a busca ou os filtros acima.'}</p>
            </div>
          ` : `
            <div class="stale-grid">
              ${fStale.map(b => {
                const fg = M.getContrastText(b.spineColor);
                return `
                  <article class="stale-card">
                    <div class="wish-card-top">
                      <div class="card-cover-thumb" style="background:${b.spineColor};color:${fg};cursor:pointer" data-open-book="${b.id}">
                        ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" loading="lazy" />` : M.escapeHtml(b.title.slice(0, 22))}
                      </div>
                      <div style="flex:1;min-width:0">
                        <span class="badge badge-stale" style="margin-bottom:6px">${icon('clock', 12)} Parado há ${M.formatTimeStale(b.acquisitionDate)}</span>
                        <div class="card-title" style="cursor:pointer" data-open-book="${b.id}">${M.escapeHtml(b.title)}</div>
                        <div class="card-author">${M.escapeHtml(b.author)}</div>
                        <div class="table-meta" style="margin-top:5px">Adquirido em ${M.formatDateBR(b.acquisitionDate)}</div>
                        <div class="table-meta">${icon('mapPin', 11)} ${M.escapeHtml(b.location || 'Localização não inf.')}</div>
                      </div>
                    </div>
                    <div class="wish-card-footer">
                      <div style="display:flex;flex-wrap:wrap;gap:4px">
                        ${(b.formats || []).map(f => `<span class="format-pill">${M.getFormatMeta(f).badge}</span>`).join('')}
                      </div>
                      <button type="button" class="btn btn-secondary btn-sm" data-open-book="${b.id}">Abrir ficha</button>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          `}
        `;
      }
      return `
        <section class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-bottom:18px">
          <div class="kpi-card">
            <span class="kpi-label">Separados p/ Desapego</span>
            <div class="kpi-value">${declutterBooks.length}</div>
            <div class="kpi-detail">títulos marcados para venda ou troca</div>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Valor Estimado de Venda</span>
            <div class="kpi-value" style="font-size:1.55rem">${totalDeclutterValue > 0 ? M.formatCurrencyBRL(totalDeclutterValue) : '—'}</div>
            <div class="kpi-detail">soma dos valores desejados</div>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Reservados p/ Troca</span>
            <div class="kpi-value">${totalReservedTrade}</div>
            <div class="kpi-detail">prontos para escambo / sebo</div>
          </div>
        </section>
        ${fDeclutter.length === 0 ? `
          <div class="empty-state">
            ${icon('tag', 36)}
            <h3>${declutterBooks.length === 0 ? 'Nenhum livro na lista de desapego' : 'Nenhum livro encontrado nesse filtro'}</h3>
            <p>${declutterBooks.length === 0
              ? 'Abra a ficha de qualquer livro do seu acervo e clique em <strong>Desapegar</strong> (ou edite a ficha) para definir preço de venda ou reserva para troca.'
              : 'Tente limpar a busca ou os filtros acima.'}</p>
          </div>
        ` : `
          <div class="wishlist-grid">
            ${fDeclutter.map(b => {
              const fg = M.getContrastText(b.spineColor);
              const typeMap = { sale: 'À venda', trade: 'Para troca', both: 'Venda ou troca' };
              return `
                <article class="wish-card" style="border-left:4px solid #b45309">
                  <div class="wish-card-top">
                    <div class="card-cover-thumb" style="background:${b.spineColor};color:${fg};cursor:pointer" data-open-book="${b.id}">
                      ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" loading="lazy" />` : M.escapeHtml(b.title.slice(0, 22))}
                    </div>
                    <div style="flex:1;min-width:0">
                      <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px">
                        <span class="badge badge-declutter">${icon('tag', 11)} ${typeMap[b.declutterType] || 'Desapego'}</span>
                        ${b.declutterReservedTrade ? `<span class="badge badge-loaned">Reservado p/ Troca</span>` : ''}
                      </div>
                      <div class="card-title" style="cursor:pointer" data-open-book="${b.id}">${M.escapeHtml(b.title)}</div>
                      <div class="card-author">${M.escapeHtml(b.author)}</div>
                      <div style="margin-top:6px;font-weight:700;color:var(--accent);font-size:0.95rem">
                        ${b.declutterPrice ? `Valor desejado: ${M.formatCurrencyBRL(b.declutterPrice)}` : 'Sem valor de venda definido'}
                      </div>
                      <div class="table-meta">${(b.formats || []).map(f => M.getFormatMeta(f).shortLabel).join(' • ')}</div>
                    </div>
                  </div>
                  <div class="wish-card-footer">
                    <div style="display:flex;flex-wrap:wrap;gap:6px">
                      <button type="button" class="btn btn-secondary btn-xs" data-toggle-trade="${b.id}">
                        ${b.declutterReservedTrade ? 'Desmarcar reserva' : 'Reservar p/ troca'}
                      </button>
                      <button type="button" class="btn btn-ghost btn-xs" data-remove-declutter="${b.id}">Manter na estante</button>
                    </div>
                    <div style="display:flex;gap:5px">
                      <button type="button" class="btn btn-ghost btn-xs" data-open-book="${b.id}">Ver ficha</button>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        `}
      `;
    }

    const getWlActiveCount = () => [
      wishlistQuery.trim(),
      wishlistSubTab === 'wishlist' && wishlistPriorityFilter !== 'all',
      wishlistAuthorFilter !== 'all',
      wishlistGenreFilter !== 'all',
      wishlistFormatFilter !== 'all',
      wishlistSeriesFilter !== 'all',
      wishlistSort !== 'default'
    ].filter(Boolean).length;

    const getWlCurrentFilteredCount = () => filterAndSortWishlistPool(activeTabPool, wishlistSubTab).length;
    const activeFilteredCount = getWlCurrentFilteredCount();
    const wlActiveFilterCount = getWlActiveCount();

    const totalDeclutterValue = declutterBooks.reduce((s, b) => s + (Number(b.declutterPrice) || 0), 0);
    const totalReservedTrade = declutterBooks.filter(b => b.declutterReservedTrade).length;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Wishlist & Desapego</h1>
          <p class="page-subtitle">Lista de desejos para comprar, encalhados e desapegos.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="wl-add-wish">
            ${icon('plus', 16)} Adicionar à Wishlist
          </button>
        </div>
      </div>

      <div class="subtabs" role="tablist" style="flex-wrap:wrap">
        <button type="button" class="subtab-btn ${wishlistSubTab === 'wishlist' ? 'active' : ''}" data-wl-tab="wishlist">
          ${icon('heart', 15)} Lista de Desejos (${wishlistBooks.length})
        </button>
        <button type="button" class="subtab-btn ${wishlistSubTab === 'stale' ? 'active' : ''}" data-wl-tab="stale">
          ${icon('clock', 15)} Encalhados (${staleBooks.length})
        </button>
        <button type="button" class="subtab-btn ${wishlistSubTab === 'declutter' ? 'active' : ''}" data-wl-tab="declutter">
          ${icon('tag', 15)} Desapego / Venda / Troca (${declutterBooks.length})
        </button>
      </div>

      ${activeTabPool.length > 0 ? `
        <section class="filter-bar" style="margin-bottom:18px">
          <div class="search-row">
            <div class="search-input-wrap">
              <span class="search-icon">${icon('search', 16)}</span>
              <input type="search" class="form-input" id="wl-search-input" placeholder="Buscar por título, autor, saga, gênero ou observação..." value="${M.escapeHtml(wishlistQuery)}" />
            </div>
            <label class="select-inline" style="flex-shrink:0">
              <span>Ordenar:</span>
              <select class="form-select" id="wl-sort-select" aria-label="Ordenar lista">
                <option value="default" ${wishlistSort === 'default' ? 'selected' : ''}>Padrão</option>
                <option value="title" ${wishlistSort === 'title' ? 'selected' : ''}>Título (A–Z)</option>
                <option value="author" ${wishlistSort === 'author' ? 'selected' : ''}>Autor(a) (A–Z)</option>
                <option value="price_asc" ${wishlistSort === 'price_asc' ? 'selected' : ''}>Menor preço</option>
                <option value="price_desc" ${wishlistSort === 'price_desc' ? 'selected' : ''}>Maior preço</option>
              </select>
            </label>
          </div>
          <div class="filters-grid">
            <select class="form-select" id="wl-flt-author" aria-label="Filtrar por autor">
              <option value="all">Autor(a): Todos</option>
              ${wlAuthors.map(a => `<option value="${M.escapeHtml(a.toLowerCase())}" ${wishlistAuthorFilter === a.toLowerCase() ? 'selected' : ''}>${M.escapeHtml(a)}</option>`).join('')}
            </select>
            <select class="form-select" id="wl-flt-genre" aria-label="Filtrar por gênero">
              <option value="all">Gênero: Todos</option>
              ${wlGenres.map(g => `<option value="${M.escapeHtml(g)}" ${wishlistGenreFilter === g ? 'selected' : ''}>${M.escapeHtml(g)}</option>`).join('')}
            </select>
            <select class="form-select" id="wl-flt-format" aria-label="Filtrar por formato">
              <option value="all">Formato: Todos</option>
              ${M.FORMAT_OPTIONS.map(f => `<option value="${f.id}" ${wishlistFormatFilter === f.id ? 'selected' : ''}>${f.label}</option>`).join('')}
            </select>
            <select class="form-select" id="wl-flt-series" aria-label="Filtrar por saga">
              <option value="all">Saga: Todas</option>
              <option value="__standalone__" ${wishlistSeriesFilter === '__standalone__' ? 'selected' : ''}>Volume único</option>
              ${wlSeriesList.map(s => `<option value="${M.escapeHtml(s)}" ${wishlistSeriesFilter === s ? 'selected' : ''}>${M.escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div class="filter-toggles">
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
              ${wishlistSubTab === 'wishlist' ? `
                <div class="segmented-group">
                  <button type="button" class="seg-btn ${wishlistPriorityFilter === 'all' ? 'active' : ''}" data-wl-prio="all">
                    Todos (${wishlistBooks.length})
                  </button>
                  ${M.WISHLIST_PRIORITIES.map(p => {
                    const count = wishlistBooks.filter(b => b.wishlistPriority === p.id).length;
                    return `<button type="button" class="seg-btn ${wishlistPriorityFilter === p.id ? 'active' : ''}" data-wl-prio="${p.id}">${p.label} (${count})</button>`;
                  }).join('')}
                </div>
              ` : ''}
              <span id="wl-clear-slot">${wlActiveFilterCount > 0 ? `<button type="button" class="btn btn-ghost btn-xs" id="wl-flt-clear">${icon('x', 13)} Limpar filtros (${wlActiveFilterCount})</button>` : ''}</span>
            </div>
            <span class="text-muted" id="wl-count-slot" style="font-size:0.83rem">
              Mostrando <strong>${activeFilteredCount}</strong> de ${activeTabPool.length} ${activeTabPool.length === 1 ? 'livro' : 'livros'}
            </span>
          </div>
        </section>
      ` : ''}

      <div id="wl-results-slot">${renderWishlistResultsHtml()}</div>
    `;

    const bindWlCards = scopeEl => {
      if (!scopeEl) return;
      const emptyAdd = scopeEl.querySelector('#wl-empty-add');
      if (emptyAdd) emptyAdd.addEventListener('click', () => actions.openAddBook({ status: 'wishlist', acquisitionDate: '' }));
      scopeEl.querySelectorAll('[data-stale-m]').forEach(btn => {
        btn.addEventListener('click', () => actions.updatePrefs({ staleMonths: Number(btn.dataset.staleM) }));
      });
      scopeEl.querySelectorAll('[data-acquire-id]').forEach(btn => {
        btn.addEventListener('click', () => actions.acquireWishlistBook(btn.dataset.acquireId));
      });
      scopeEl.querySelectorAll('[data-toggle-trade]').forEach(btn => {
        btn.addEventListener('click', () => {
          const b = state.books.find(x => x.id === btn.dataset.toggleTrade);
          if (b) actions.updateBook(b.id, { declutterReservedTrade: !b.declutterReservedTrade }, false);
        });
      });
      scopeEl.querySelectorAll('[data-remove-declutter]').forEach(btn => {
        btn.addEventListener('click', () => actions.updateBook(btn.dataset.removeDeclutter, { forDeclutter: false, declutterReservedTrade: false }, false));
      });
      scopeEl.querySelectorAll('[data-open-book]').forEach(el => {
        el.addEventListener('click', () => actions.openBookDetail(el.dataset.openBook));
      });
      const raffleStaleBtn = scopeEl.querySelector('#btn-raffle-stale');
      if (raffleStaleBtn) {
        raffleStaleBtn.addEventListener('click', () => {
          raffleFilters.source = 'unread';
          raffleFilters.somedayPriority = 'all';
          raffleFilters.customShelf = 'all';
          raffleFilters.onlyStale = true;
          raffleFilters.onlyTijolao = false;
          raffleFilters.onlyShort = false;
          raffleFilters.format = 'all';
          raffleFilters.genre = 'all';
          raffleFilters.author = 'all';
          raffleFilters.series = 'all';
          raffleFilters.color = 'all';
          lastWinnerId = null;
          actions.navigate('raffle');
        });
      }
    };

    const bindWlClear = () => {
      const wlClearBtn = container.querySelector('#wl-flt-clear');
      if (wlClearBtn) {
        wlClearBtn.addEventListener('click', () => {
          wishlistQuery = '';
          wishlistPriorityFilter = 'all';
          wishlistAuthorFilter = 'all';
          wishlistGenreFilter = 'all';
          wishlistFormatFilter = 'all';
          wishlistSeriesFilter = 'all';
          wishlistSort = 'default';
          renderWishlistAndStale(container, state, actions);
        });
      }
    };

    const refreshWlOnly = () => {
      const slot = container.querySelector('#wl-results-slot');
      if (!slot) return;
      slot.innerHTML = renderWishlistResultsHtml();
      bindWlCards(slot);
      const cntEl = container.querySelector('#wl-count-slot');
      if (cntEl) cntEl.innerHTML = `Mostrando <strong>${getWlCurrentFilteredCount()}</strong> de ${activeTabPool.length} ${activeTabPool.length === 1 ? 'livro' : 'livros'}`;
      const clrEl = container.querySelector('#wl-clear-slot');
      const nextCnt = getWlActiveCount();
      if (clrEl) {
        clrEl.innerHTML = nextCnt > 0 ? `<button type="button" class="btn btn-ghost btn-xs" id="wl-flt-clear">${icon('x', 13)} Limpar filtros (${nextCnt})</button>` : '';
        bindWlClear();
      }
    };

    // Bindings
    container.querySelector('#wl-add-wish').addEventListener('click', () => {
      actions.openAddBook({ status: 'wishlist', acquisitionDate: '' });
    });

    container.querySelectorAll('[data-wl-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        wishlistSubTab = btn.dataset.wlTab;
        renderWishlistAndStale(container, state, actions);
      });
    });

    container.querySelectorAll('[data-wl-prio]').forEach(btn => {
      btn.addEventListener('click', () => {
        wishlistPriorityFilter = btn.dataset.wlPrio;
        renderWishlistAndStale(container, state, actions);
      });
    });

    const wlSearchInp = container.querySelector('#wl-search-input');
    if (wlSearchInp) {
      wlSearchInp.addEventListener('input', () => {
        wishlistQuery = wlSearchInp.value;
        refreshWlOnly();
      });
    }
    const wlBindSel = (id, setter) => {
      const el = container.querySelector(id);
      if (el) el.addEventListener('change', () => { setter(el.value); refreshWlOnly(); });
    };
    wlBindSel('#wl-sort-select', v => { wishlistSort = v; });
    wlBindSel('#wl-flt-author', v => { wishlistAuthorFilter = v; });
    wlBindSel('#wl-flt-genre', v => { wishlistGenreFilter = v; });
    wlBindSel('#wl-flt-format', v => { wishlistFormatFilter = v; });
    wlBindSel('#wl-flt-series', v => { wishlistSeriesFilter = v; });

    bindWlClear();
    bindWlCards(container.querySelector('#wl-results-slot'));
  }

  // ==========================================================
  // 2. CONTROLE DE PRÓXIMOS LANÇAMENTOS (PRÉ-VENDA / RADAR)
  // ==========================================================
  function renderUpcoming(container, state, actions) {
    const all = [...(state.upcomingReleases || [])].sort((a, b) => (a.expectedDate || '9999').localeCompare(b.expectedDate || '9999'));
    const preOrderedCount = all.filter(r => r.preOrdered).length;
    const filtered = upcomingFilter === 'preordered'
      ? all.filter(r => r.preOrdered)
      : (upcomingFilter === 'watching' ? all.filter(r => !r.preOrdered) : all);
    const registeredAuthors = M.getRegisteredAuthors(state.books, state.authorsMeta);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Próximos Lançamentos</h1>
          <p class="page-subtitle">Radar de lançamentos e pré-vendas.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="btn-toggle-upcoming-form">
            ${icon(showUpcomingForm ? 'x' : 'plus', 16)} ${showUpcomingForm ? 'Fechar' : 'Novo Lançamento'}
          </button>
        </div>
      </div>

      ${showUpcomingForm ? `
        <form class="panel" id="upcoming-form" style="margin-bottom:20px">
          <h2 class="panel-title" style="margin-bottom:14px">${icon('bell', 17)} Cadastrar Próximo Lançamento</h2>
          <div class="form-grid form-grid-3">
            <div class="form-group">
              <label class="form-label" for="up-title">Título anunciado *</label>
              <input class="form-input" id="up-title" name="title" required placeholder="Ex.: Continuação da Saga" />
            </div>
            <div class="form-group">
              <label class="form-label" for="up-author">Autor(a) *</label>
              <select class="form-select" id="up-author" name="author" required>
                <option value="">Selecione um autor cadastrado...</option>
                ${registeredAuthors.map(a => `<option value="${M.escapeHtml(a.name)}">${M.escapeHtml(a.name)}</option>`).join('')}
                <option value="__new__">+ Cadastrar novo autor...</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="up-date">Data prevista de lançamento *</label>
              <input class="form-input" type="date" id="up-date" name="expectedDate" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="up-publisher">Editora</label>
              <input class="form-input" id="up-publisher" name="publisher" placeholder="Ex.: Morro Branco" />
            </div>
            <div class="form-group">
              <label class="form-label" for="up-series">Saga / Série (opcional)</label>
              <input class="form-input" id="up-series" name="seriesName" placeholder="Ex.: A Terra Partida" />
            </div>
            <div class="form-group">
              <label class="form-label" for="up-format">Formato pretendido</label>
              <select class="form-select" id="up-format" name="desiredFormat">
                ${M.FORMAT_OPTIONS.map(f => `<option value="${f.id}">${f.label}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="up-store">Loja da pré-venda (se houver)</label>
              <input class="form-input" id="up-store" name="store" placeholder="Ex.: Amazon, Livraria da Travessa" />
            </div>
            <div class="form-group" style="justify-content:center">
              <label class="format-check-pill" style="margin-top:16px">
                <input type="checkbox" name="preOrdered" />
                ${icon('checkCircle', 15)} Já comprado na pré-venda!
              </label>
            </div>
            <div class="form-group" style="grid-column:1 / -1">
              <label class="form-label" for="up-notes">Observações</label>
              <input class="form-input" id="up-notes" name="notes" placeholder="Brindes, edição limitada, previsão de entrega..." />
            </div>
          </div>
          <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-upcoming">Cancelar</button>
            <button type="submit" class="btn btn-primary btn-sm">${icon('check', 15)} Salvar no Radar</button>
          </div>
        </form>
      ` : ''}

      <div class="shelf-toolbar" style="margin-bottom:18px">
        <div class="segmented-group">
          <button type="button" class="seg-btn ${upcomingFilter === 'all' ? 'active' : ''}" data-up-flt="all">Todos (${all.length})</button>
          <button type="button" class="seg-btn ${upcomingFilter === 'preordered' ? 'active' : ''}" data-up-flt="preordered">
            ${icon('checkCircle', 14)} Comprados na Pré-venda (${preOrderedCount})
          </button>
          <button type="button" class="seg-btn ${upcomingFilter === 'watching' ? 'active' : ''}" data-up-flt="watching">
            ${icon('bell', 14)} No Radar (${all.length - preOrderedCount})
          </button>
        </div>
      </div>

      ${filtered.length === 0 ? `
        <div class="empty-state">
          ${icon('bell', 36)}
          <h3>Nenhum lançamento neste filtro</h3>
          <p>Cadastre livros anunciados de autores favoritos ou continuações de sagas para acompanhar datas e pré-vendas.</p>
        </div>
      ` : `
        <div class="wishlist-grid">
          ${filtered.map(rel => {
            const days = M.getDaysUntil(rel.expectedDate);
            let countdownLabel = 'Data a confirmar';
            if (days !== null) {
              if (days > 1) countdownLabel = `Lança em ${days} dias`;
              else if (days === 1) countdownLabel = 'Lança amanhã!';
              else if (days === 0) countdownLabel = 'Lançamento hoje!';
              else countdownLabel = `Lançado há ${Math.abs(days)} dias`;
            }
            const fmtMeta = M.getFormatMeta(rel.desiredFormat);
            return `
              <article class="wish-card ${rel.preOrdered ? 'preorder-card' : ''}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                  <span class="badge ${days !== null && days <= 0 ? 'badge-read' : 'badge-unread'}">${icon('calendar', 12)} ${M.formatDateBR(rel.expectedDate)} • ${countdownLabel}</span>
                  ${rel.preOrdered ? `<span class="badge badge-preorder">${icon('sparkles', 12)} Comprado na Pré-venda</span>` : `<span class="badge" style="background:var(--bg-hover);color:var(--text-secondary)">No Radar</span>`}
                </div>
                <div>
                  <h3 style="font-size:1.12rem;line-height:1.25">${M.escapeHtml(rel.title)}</h3>
                  <div class="card-author">${M.escapeHtml(rel.author)}${rel.publisher ? ` • ${M.escapeHtml(rel.publisher)}` : ''}</div>
                  ${rel.seriesName ? `<div class="table-meta" style="margin-top:4px">${icon('layers', 11)} ${M.escapeHtml(rel.seriesName)}${rel.volumeNumber ? ` #${rel.volumeNumber}` : ''}</div>` : ''}
                  <div class="table-meta" style="margin-top:4px">Formato: <strong>${fmtMeta.label}</strong>${rel.store ? ` • ${M.escapeHtml(rel.store)}` : ''}</div>
                </div>
                ${rel.notes ? `<p style="margin:0;font-size:0.83rem;color:var(--text-secondary)">${M.escapeHtml(rel.notes)}</p>` : ''}
                <div class="wish-card-footer">
                  <div style="display:flex;gap:6px;flex-wrap:wrap">
                    <button type="button" class="btn btn-secondary btn-xs" data-toggle-preorder="${rel.id}">
                      ${rel.preOrdered ? 'Desmarcar pré-venda' : 'Marcar Pré-venda'}
                    </button>
                    <button type="button" class="btn btn-danger btn-xs" data-delete-upcoming="${rel.id}" title="Remover do radar">${icon('trash', 13)}</button>
                  </div>
                  <button type="button" class="btn btn-success btn-xs" data-promote-upcoming="${rel.id}">
                    ${icon('check', 13)} Chegou! Mover ao Acervo
                  </button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    `;

    container.querySelector('#btn-toggle-upcoming-form').addEventListener('click', () => {
      showUpcomingForm = !showUpcomingForm;
      renderUpcoming(container, state, actions);
    });

    const cancelUp = container.querySelector('#btn-cancel-upcoming');
    if (cancelUp) {
      cancelUp.addEventListener('click', () => {
        showUpcomingForm = false;
        renderUpcoming(container, state, actions);
      });
    }

    const form = container.querySelector('#upcoming-form');
    if (form) {
      const upAuthSel = form.querySelector('#up-author');
      upAuthSel.addEventListener('change', () => {
        if (upAuthSel.value === '__new__') {
          const newName = window.prompt('Nome do(a) novo(a) autor(a):');
          if (newName && newName.trim()) {
            const created = actions.quickRegisterAuthor(newName.trim(), '');
            if (created) {
              const opt = document.createElement('option');
              opt.value = created.name;
              opt.textContent = created.name;
              upAuthSel.insertBefore(opt, upAuthSel.lastElementChild);
              upAuthSel.value = created.name;
            }
          } else {
            upAuthSel.value = '';
          }
        }
      });

      form.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(form);
        actions.addUpcomingRelease({
          id: M.generateId('rel_'),
          title: String(fd.get('title') || '').trim(),
          author: String(fd.get('author') || '').trim(),
          publisher: String(fd.get('publisher') || '').trim(),
          seriesName: String(fd.get('seriesName') || '').trim(),
          volumeNumber: null,
          expectedDate: String(fd.get('expectedDate') || ''),
          preOrdered: fd.get('preOrdered') === 'on',
          store: String(fd.get('store') || '').trim(),
          desiredFormat: String(fd.get('desiredFormat') || 'physical'),
          notes: String(fd.get('notes') || '').trim()
        });
        showUpcomingForm = false;
      });
    }

    container.querySelectorAll('[data-up-flt]').forEach(btn => {
      btn.addEventListener('click', () => {
        upcomingFilter = btn.dataset.upFlt;
        renderUpcoming(container, state, actions);
      });
    });

    container.querySelectorAll('[data-toggle-preorder]').forEach(btn => {
      btn.addEventListener('click', () => actions.toggleUpcomingPreorder(btn.dataset.togglePreorder));
    });

    container.querySelectorAll('[data-delete-upcoming]').forEach(btn => {
      btn.addEventListener('click', () => actions.deleteUpcomingRelease(btn.dataset.deleteUpcoming));
    });

    container.querySelectorAll('[data-promote-upcoming]').forEach(btn => {
      btn.addEventListener('click', () => actions.promoteUpcomingToLibrary(btn.dataset.promoteUpcoming));
    });
  }

  // ==========================================================
  // 3. SORTEIO INTELIGENTE — O POTE DAS LEITURAS
  // ==========================================================
  function renderRaffle(container, state, actions) {
    const staleMonths = state.prefs.staleMonths || 12;
    const customShelves = Array.isArray(state.customShelves) ? state.customShelves : [];
    if (raffleFilters.customShelf !== 'all' && !customShelves.some(s => s.id === raffleFilters.customShelf)) {
      raffleFilters.customShelf = 'all';
    }
    const source = raffleFilters.source || 'unread';
    const { eligible: baseEligible, excluded } = M.evaluateRaffleEligibility(state.books, { source });
    const genres = [...new Set(baseEligible.map(b => b.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const authors = [...new Set(baseEligible.map(b => (b.author || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const seriesList = [...new Set(baseEligible.map(b => (b.seriesName || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const unreadCount = state.books.filter(b => b.status === 'unread').length;
    const somedayCount = state.books.filter(b => b.status === 'someday').length;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">O Pote das Leituras</h1>
          <p class="page-subtitle">Sacuda o pote para sortear no acervo, em Quero Ler ou nas suas estantes personalizadas.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-open-jar-overlay">
            ${icon('sparkles', 15)} Modo Imersivo
          </button>
        </div>
      </div>

      <div class="raffle-layout">
        <aside class="panel">
          <div class="panel-header" style="margin-bottom:12px">
            <h2 class="panel-title">${icon('filter', 17)} Filtros do Sorteio</h2>
          </div>

          <div style="display:flex;flex-direction:column;gap:12px">
            <div class="form-group">
              <label class="form-label" for="raf-source">Onde sortear</label>
              <select class="form-select" id="raf-source">
                <option value="unread" ${source === 'unread' ? 'selected' : ''}>Não lidos do acervo (${unreadCount})</option>
                <option value="someday" ${source === 'someday' ? 'selected' : ''}>Quero Ler (${somedayCount})</option>
                <option value="unread_and_someday" ${source === 'unread_and_someday' ? 'selected' : ''}>Acervo + Quero Ler (${unreadCount + somedayCount})</option>
                <option value="custom_shelf" ${source === 'custom_shelf' ? 'selected' : ''}>Estantes Personalizadas (${customShelves.length})</option>
              </select>
            </div>

            ${(source === 'someday' || source === 'unread_and_someday') ? `
              <div class="form-group">
                <label class="form-label" for="raf-someday-prio">Estante do Quero Ler</label>
                <select class="form-select" id="raf-someday-prio">
                  <option value="all" ${raffleFilters.somedayPriority === 'all' ? 'selected' : ''}>Todas as estantes do Quero Ler</option>
                  ${M.SOMEDAY_PRIORITIES.map(p => {
                    const cnt = state.books.filter(b => b.status === 'someday' && (b.somedayPriority || 'someday') === p.id).length;
                    return `<option value="${p.id}" ${raffleFilters.somedayPriority === p.id ? 'selected' : ''}>${M.escapeHtml(p.label)} (${cnt})</option>`;
                  }).join('')}
                </select>
              </div>
            ` : ''}

            ${(customShelves.length > 0 || source === 'custom_shelf') ? `
              <div class="form-group">
                <label class="form-label" for="raf-custom-shelf">Estante Personalizada</label>
                <select class="form-select" id="raf-custom-shelf" ${customShelves.length === 0 ? 'disabled' : ''}>
                  <option value="all">${customShelves.length === 0 ? 'Nenhuma estante criada ainda' : (source === 'custom_shelf' ? 'Todas as estantes personalizadas' : 'Qualquer estante')}</option>
                  ${customShelves.map(sh => {
                    const cnt = (sh.bookIds || []).length;
                    return `<option value="${sh.id}" ${raffleFilters.customShelf === sh.id ? 'selected' : ''}>${M.escapeHtml(sh.name)} (${cnt})</option>`;
                  }).join('')}
                </select>
              </div>
            ` : ''}

            ${source !== 'someday' ? `
              <label class="format-check-pill">
                <input type="checkbox" id="raf-only-stale" ${raffleFilters.onlyStale ? 'checked' : ''} />
                ${icon('clock', 15)}
                <span>Apenas encalhados (+${staleMonths >= 12 ? `${staleMonths / 12} ano(s)` : `${staleMonths} meses`})</span>
              </label>
            ` : ''}

            <label class="format-check-pill">
              <input type="checkbox" id="raf-only-short" ${raffleFilters.onlyShort ? 'checked' : ''} />
              ${icon('book', 15)}
              <span>Apenas curtos (até 250 págs.)</span>
            </label>

            <label class="format-check-pill">
              <input type="checkbox" id="raf-only-tijolao" ${raffleFilters.onlyTijolao ? 'checked' : ''} />
              ${icon('bookOpen', 15)}
              <span>Apenas tijolões (500+ páginas)</span>
            </label>

            ${source !== 'someday' ? `
              <div class="form-group">
                <label class="form-label" for="raf-format">Formato</label>
                <select class="form-select" id="raf-format">
                  <option value="all">Qualquer formato</option>
                  <option value="group_physical" ${raffleFilters.format === 'group_physical' ? 'selected' : ''}>Apenas Físicos</option>
                  <option value="group_digital" ${raffleFilters.format === 'group_digital' ? 'selected' : ''}>Apenas Digitais / Áudio</option>
                  <option value="group_audio" ${raffleFilters.format === 'group_audio' ? 'selected' : ''}>Apenas Audiolivros</option>
                  ${M.FORMAT_OPTIONS.map(f => `<option value="${f.id}" ${raffleFilters.format === f.id ? 'selected' : ''}>${f.label}</option>`).join('')}
                </select>
              </div>
            ` : ''}

            <div class="form-group">
              <label class="form-label" for="raf-genre">Gênero</label>
              <select class="form-select" id="raf-genre">
                <option value="all">Qualquer gênero</option>
                ${genres.map(g => `<option value="${M.escapeHtml(g)}" ${raffleFilters.genre === g ? 'selected' : ''}>${M.escapeHtml(g)}</option>`).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="raf-author">Autor(a)</label>
              <select class="form-select" id="raf-author">
                <option value="all">Qualquer autor(a)</option>
                ${authors.map(a => `<option value="${M.escapeHtml(a.toLowerCase())}" ${raffleFilters.author === a.toLowerCase() ? 'selected' : ''}>${M.escapeHtml(a)}</option>`).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="raf-series">Saga / Volume único</label>
              <select class="form-select" id="raf-series">
                <option value="all">Qualquer livro</option>
                <option value="__standalone__" ${raffleFilters.series === '__standalone__' ? 'selected' : ''}>Apenas volumes únicos</option>
                <option value="__in_series__" ${raffleFilters.series === '__in_series__' ? 'selected' : ''}>Apenas livros de sagas</option>
                ${seriesList.map(s => `<option value="${M.escapeHtml(s)}" ${raffleFilters.series === s ? 'selected' : ''}>${M.escapeHtml(s)}</option>`).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="raf-color">Cor</label>
              <select class="form-select" id="raf-color">
                <option value="all">Qualquer cor</option>
                ${M.COLOR_FAMILIES.map(c => `<option value="${c.id}" ${raffleFilters.color === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}
              </select>
            </div>

            <button type="button" class="btn btn-ghost btn-sm" id="raf-reset-filters">
              ${icon('rotateCcw', 14)} Limpar filtros
            </button>
          </div>

          <div class="raffle-excluded-box">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:7px;font-weight:700;font-size:0.84rem">
              <span style="display:inline-flex;align-items:center;gap:7px">${icon('lock', 15)} Continuações protegidas (${excluded.length})</span>
              <span class="info-tip-icon" title="Continuações cujos volumes anteriores ainda não foram lidos ficam fora do sorteio">${icon('info', 14)}</span>
            </div>
            ${excluded.length > 0 ? `
              <ul class="excluded-list">
                ${excluded.map(ex => `
                  <li class="excluded-item">
                    <span style="color:var(--warning);flex-shrink:0;margin-top:2px">${icon('lock', 13)}</span>
                    <div>
                      <strong>${M.escapeHtml(ex.book.title)}</strong>
                      <div style="font-size:0.75rem;color:var(--text-muted)">Aguardando: ${M.escapeHtml(ex.reason)}</div>
                    </div>
                  </li>
                `).join('')}
              </ul>
            ` : ''}
          </div>
        </aside>

        <section class="raffle-stage jar-panel-stage" id="raffle-jar-stage"></section>
      </div>
    `;

    const stageEl = container.querySelector('#raffle-jar-stage');
    window.LibApp.RaffleJar.mount(stageEl, {
      state,
      actions,
      filters: raffleFilters,
      isOverlay: false
    });

    container.querySelector('#btn-open-jar-overlay').addEventListener('click', () => {
      actions.openRaffleModal({ ...raffleFilters });
    });

    container.querySelector('#raf-source').addEventListener('change', e => {
      raffleFilters.source = e.target.value;
      if (raffleFilters.source !== 'someday' && raffleFilters.source !== 'unread_and_someday') {
        raffleFilters.somedayPriority = 'all';
      }
      if (raffleFilters.source === 'someday') {
        raffleFilters.onlyStale = false;
        raffleFilters.format = 'all';
      }
      renderRaffle(container, state, actions);
    });

    const sdPrioEl = container.querySelector('#raf-someday-prio');
    if (sdPrioEl) sdPrioEl.addEventListener('change', e => { raffleFilters.somedayPriority = e.target.value; renderRaffle(container, state, actions); });

    const csEl = container.querySelector('#raf-custom-shelf');
    if (csEl) csEl.addEventListener('change', e => { raffleFilters.customShelf = e.target.value; renderRaffle(container, state, actions); });

    const staleEl = container.querySelector('#raf-only-stale');
    if (staleEl) staleEl.addEventListener('change', e => { raffleFilters.onlyStale = e.target.checked; renderRaffle(container, state, actions); });

    container.querySelector('#raf-only-short').addEventListener('change', e => {
      raffleFilters.onlyShort = e.target.checked;
      if (raffleFilters.onlyShort) raffleFilters.onlyTijolao = false;
      renderRaffle(container, state, actions);
    });
    container.querySelector('#raf-only-tijolao').addEventListener('change', e => {
      raffleFilters.onlyTijolao = e.target.checked;
      if (raffleFilters.onlyTijolao) raffleFilters.onlyShort = false;
      renderRaffle(container, state, actions);
    });

    const fmtEl = container.querySelector('#raf-format');
    if (fmtEl) fmtEl.addEventListener('change', e => { raffleFilters.format = e.target.value; renderRaffle(container, state, actions); });
    container.querySelector('#raf-genre').addEventListener('change', e => { raffleFilters.genre = e.target.value; renderRaffle(container, state, actions); });
    container.querySelector('#raf-author').addEventListener('change', e => { raffleFilters.author = e.target.value; renderRaffle(container, state, actions); });
    container.querySelector('#raf-series').addEventListener('change', e => { raffleFilters.series = e.target.value; renderRaffle(container, state, actions); });
    container.querySelector('#raf-color').addEventListener('change', e => { raffleFilters.color = e.target.value; renderRaffle(container, state, actions); });
    container.querySelector('#raf-reset-filters').addEventListener('click', () => {
      raffleFilters.source = 'unread';
      raffleFilters.somedayPriority = 'all';
      raffleFilters.customShelf = 'all';
      raffleFilters.onlyStale = false;
      raffleFilters.onlyTijolao = false;
      raffleFilters.onlyShort = false;
      raffleFilters.format = 'all';
      raffleFilters.genre = 'all';
      raffleFilters.author = 'all';
      raffleFilters.series = 'all';
      raffleFilters.color = 'all';
      renderRaffle(container, state, actions);
    });
  }

  // ==========================================================
  // 4. SAGAS E COLEÇÕES PERSONALIZADAS
  // ==========================================================
  function renderSeries(container, state, actions) {
    if (seriesSubTab === 'universes') seriesSubTab = 'series';
    const rawGroups = M.groupSeries(state.books, state.seriesMeta, 'reading');
    const partnerObjects = M.getPartnerObjects(state.readingPartners, state.books, state.seriesMeta);
    const allPartners = partnerObjects.map(p => p.name);

    function matchesReadingFilterForSeries(g) {
      const meta = M.getSeriesMetaForKey(state.seriesMeta, g.key);
      const seriesIsShared = meta.readingMode === 'shared' || g.books.some(b => b.readingMode === 'shared');
      const seriesPartners = new Set([...(meta.readingPartners || []), ...g.books.flatMap(b => b.readingPartners || [])]);
      if (seriesReadingModeFilter === 'shared' && !seriesIsShared) return false;
      if (seriesReadingModeFilter === 'individual' && seriesIsShared) return false;
      if (seriesPartnerFilter !== 'all' && !seriesPartners.has(seriesPartnerFilter)) return false;
      return true;
    }

    const seriesAuthorsList = [...new Set(rawGroups.map(g => (g.author || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const seriesGenresList = [...new Set(rawGroups.map(g => (g.genre || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const groupsByReading = rawGroups.filter(matchesReadingFilterForSeries);
    const statusCounts = {
      not_started: 0,
      in_progress: 0,
      completed: 0,
      abandoned: 0
    };
    groupsByReading.forEach(g => {
      if (statusCounts[g.readingStatus] !== undefined) statusCounts[g.readingStatus] += 1;
    });
      const getFilteredSeries = () => {
        const sq = seriesQuery.trim().toLowerCase();
        return groupsByReading.filter(g => {
          if (seriesStatusFilter !== 'all' && g.readingStatus !== seriesStatusFilter) return false;
          if (seriesAuthorFilter !== 'all' && (g.author || '').trim().toLowerCase() !== seriesAuthorFilter) return false;
          if (seriesGenreFilter !== 'all' && (g.genre || '').trim() !== seriesGenreFilter) return false;
          if (seriesTypeFilter !== 'all' && g.type !== seriesTypeFilter) return false;
          if (seriesReleaseFilter !== 'all' && (g.releaseStatus || 'completed') !== seriesReleaseFilter) return false;
          if (seriesProgressFilter === 'owned_complete' && g.missingCount !== 0) return false;
          if (seriesProgressFilter === 'owned_missing' && g.missingCount === 0) return false;
          if (seriesProgressFilter === 'read_complete' && g.readPct < 100) return false;
          if (seriesProgressFilter === 'read_pending' && g.readPct >= 100) return false;
          if (sq && !g._searchHay.includes(sq)) return false;
          return true;
        }).sort((a, b) => {
          if (seriesSort === 'author') return (a.author || 'zzz').localeCompare(b.author || 'zzz', 'pt-BR') || a.name.localeCompare(b.name, 'pt-BR');
          if (seriesSort === 'books_desc') return (b.books.length - a.books.length) || a.name.localeCompare(b.name, 'pt-BR');
          if (seriesSort === 'read_desc') return (b.readPct - a.readPct) || a.name.localeCompare(b.name, 'pt-BR');
          if (seriesSort === 'read_asc') return (a.readPct - b.readPct) || a.name.localeCompare(b.name, 'pt-BR');
          return a.name.localeCompare(b.name, 'pt-BR');
        });
      };

      const getSeriesActiveFilterCount = () => [
        seriesQuery.trim(),
        seriesStatusFilter !== 'all',
        seriesReadingModeFilter !== 'all',
        seriesPartnerFilter !== 'all',
        seriesAuthorFilter !== 'all',
        seriesGenreFilter !== 'all',
        seriesTypeFilter !== 'all',
        seriesReleaseFilter !== 'all',
        seriesProgressFilter !== 'all',
        seriesSort !== 'name'
      ].filter(Boolean).length;

      groupsByReading.forEach(g => {
        g._searchHay = [
          g.name, g.author, g.genre,
          ...(g.books || []).map(b => `${b.title} ${b.author || ''}`)
        ].join(' ').toLowerCase();
      });

      const groups = getFilteredSeries();
      const seriesActiveFilterCount = getSeriesActiveFilterCount();
      const authors = seriesSubTab === 'authors' ? M.groupAuthors(state.books) : [];
      const ownedAuthorsCount = seriesSubTab === 'authors'
        ? authors.length
        : new Set(state.books.filter(M.isOwned).map(b => (b.author || '').trim().toLowerCase()).filter(Boolean)).size;
      const registeredAuthors = showNewSagaForm ? M.getRegisteredAuthors(state.books, state.authorsMeta) : [];
      const knownGenres = showNewSagaForm
        ? [...new Set([...M.GENRE_SUGGESTIONS, ...((actions && actions.getCustomGenres) ? actions.getCustomGenres() : []), ...state.books.map(b => b.genre).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'pt-BR'))
        : [];
      const standaloneBooks = showNewSagaForm
        ? state.books
            .filter(b => !M.isFormer(b) && (b.seriesType === 'standalone' || !b.seriesName))
            .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'))
        : [];
      const collections = [...new Set([...(state.collections || []), ...state.books.flatMap(b => b.collections || [])])].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const lastSagaImport = actions.getLastSagaImport ? actions.getLastSagaImport() : null;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Sagas & Coleções</h1>
          <p class="page-subtitle">Séries, coleções e leituras conjuntas.</p>
        </div>
        <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-secondary" id="btn-import-saga-bulk">
            ${icon('upload', 15)} Importar Texto / CSV
          </button>
          <button type="button" class="btn btn-primary" id="btn-add-saga">
            ${icon(showNewSagaForm ? 'x' : 'plus', 16)} ${showNewSagaForm ? 'Fechar' : 'Adicionar Saga'}
          </button>
        </div>
      </div>

      ${lastSagaImport ? `
        <div class="bulk-actions-bar" style="margin-bottom:16px">
          <div class="bulk-actions-count">
            ${icon('rotateCcw', 15)}
            <span>Última importação de sagas: <strong>${lastSagaImport.activeCount} livro${lastSagaImport.activeCount === 1 ? '' : 's'}</strong> adicionado${lastSagaImport.activeCount === 1 ? '' : 's'}.</span>
          </div>
          <div class="bulk-actions-btns">
            <button type="button" class="btn btn-secondary btn-xs" id="btn-last-import-someday">
              ${icon('bookmark', 13)} Mover importados p/ Quero Ler
            </button>
            <button type="button" class="btn btn-secondary btn-xs" id="btn-last-import-wishlist">
              ${icon('heart', 13)} Mover importados p/ Wishlist
            </button>
            <button type="button" class="btn btn-danger btn-xs" id="btn-undo-last-saga-import">
              ${icon('rotateCcw', 13)} Desfazer importação
            </button>
          </div>
        </div>
      ` : ''}

      ${showNewSagaForm ? `
        <form class="form-section" id="new-saga-form" style="margin-bottom:20px;border:1px solid rgba(197,160,89,0.4)">
          <div class="form-section-title">${icon('layers', 16)} Nova Saga / Série</div>
          <div class="form-grid form-grid-3">
            <div class="form-group span-2">
              <label class="form-label" for="ns-name">Nome da saga *</label>
              <input class="form-input" id="ns-name" name="name" required placeholder="Ex.: As Crônicas de Nárnia, Corte de Espinhos e Rosas..." />
            </div>
            <div class="form-group">
              <label class="form-label" for="ns-type">Tipo</label>
              <select class="form-select" id="ns-type" name="type">
                ${M.SERIES_TYPES.filter(t => t.id !== 'standalone').map(t => `<option value="${t.id}" ${t.id === 'saga' ? 'selected' : ''}>${t.label}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="ns-total">Quantidade de livros</label>
              <input class="form-input" type="number" min="1" max="200" id="ns-total" name="totalVolumes" placeholder="Ex.: 3, 5, 7..." />
            </div>
            <div class="form-group">
              <label class="form-label" for="ns-author">Autor(a)</label>
              <input class="form-input" id="ns-author" name="author" list="dl-ns-authors" placeholder="Opcional..." />
              <datalist id="dl-ns-authors">${registeredAuthors.map(a => `<option value="${M.escapeHtml(a.name)}"></option>`).join('')}</datalist>
            </div>
            <div class="form-group">
              <label class="form-label" for="ns-genre">Gênero</label>
              <input class="form-input" id="ns-genre" name="genre" list="dl-ns-genres" placeholder="Opcional..." />
              <datalist id="dl-ns-genres">${knownGenres.map(g => `<option value="${M.escapeHtml(g)}"></option>`).join('')}</datalist>
            </div>
            <div class="form-group">
              <label class="form-label" for="ns-reading-status">Status da saga</label>
              <select class="form-select" id="ns-reading-status" name="readingStatus">
                ${M.SERIES_READING_STATUSES.map(st => `<option value="${st.id}" ${st.id === 'not_started' ? 'selected' : ''}>${M.escapeHtml(st.label)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="ns-release">Status de lançamento</label>
              <select class="form-select" id="ns-release" name="releaseStatus">
                ${M.SERIES_RELEASE_STATUSES.map(st => `<option value="${st.id}">${st.label}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="ns-nextYear">Ano previsto (se em andamento)</label>
              <input class="form-input" id="ns-nextYear" name="nextVolumeYear" placeholder="Ex.: 2027" />
            </div>
            ${standaloneBooks.length > 0 ? `
              <div class="form-group" style="grid-column:1 / -1">
                <label class="form-label">Vincular livros já cadastrados (opcional)</label>
                <div id="ns-books-picker-slot"></div>
              </div>
            ` : ''}
          </div>
          <div style="margin-top:12px;display:flex;justify-content:flex-end;gap:8px">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-new-saga">Cancelar</button>
            <button type="submit" class="btn btn-primary btn-sm">${icon('check', 14)} Salvar Saga</button>
          </div>
        </form>
      ` : ''}

      <div class="subtabs" role="tablist" style="flex-wrap:wrap">
        <button type="button" class="subtab-btn ${seriesSubTab === 'series' ? 'active' : ''}" data-ser-tab="series">
          ${icon('layers', 15)} Sagas e Séries (<span id="series-subtab-count">${groups.length}</span>)
        </button>
        <button type="button" class="subtab-btn ${seriesSubTab === 'collections' ? 'active' : ''}" data-ser-tab="collections">
          ${icon('folder', 15)} Coleções Personalizadas (${collections.length})
        </button>
        <button type="button" class="subtab-btn ${seriesSubTab === 'partners' ? 'active' : ''}" data-ser-tab="partners">
          ${icon('users', 15)} Clubes & Parceiros (${partnerObjects.length})
        </button>
        <button type="button" class="subtab-btn ${seriesSubTab === 'authors' ? 'active' : ''}" data-ser-tab="authors">
          ${icon('user', 15)} Por Autor (${ownedAuthorsCount})
        </button>
      </div>

      ${seriesSubTab === 'series' ? `
        <section class="filter-bar" style="margin-bottom:18px">
          <div class="search-row">
            <div class="search-input-wrap">
              <span class="search-icon">${icon('search', 16)}</span>
              <input type="search" class="form-input" id="series-search-input" placeholder="Buscar por nome da saga, título de livro, autor ou gênero..." value="${M.escapeHtml(seriesQuery)}" />
            </div>
            <label class="select-inline" style="flex-shrink:0">
              <span>Ordenar:</span>
              <select class="form-select" id="series-sort-select" aria-label="Ordenar sagas">
                <option value="name" ${seriesSort === 'name' ? 'selected' : ''}>Nome da saga (A–Z)</option>
                <option value="author" ${seriesSort === 'author' ? 'selected' : ''}>Autor(a) (A–Z)</option>
                <option value="books_desc" ${seriesSort === 'books_desc' ? 'selected' : ''}>Mais livros cadastrados</option>
                <option value="read_desc" ${seriesSort === 'read_desc' ? 'selected' : ''}>Maior % lido</option>
                <option value="read_asc" ${seriesSort === 'read_asc' ? 'selected' : ''}>Menor % lido</option>
              </select>
            </label>
          </div>

          <div class="filters-grid">
            <select class="form-select" id="flt-series-author" aria-label="Filtrar sagas por autor">
              <option value="all">Autor(a): Todos</option>
              ${seriesAuthorsList.map(a => `<option value="${M.escapeHtml(a.toLowerCase())}" ${seriesAuthorFilter === a.toLowerCase() ? 'selected' : ''}>${M.escapeHtml(a)}</option>`).join('')}
            </select>
            <select class="form-select" id="flt-series-genre" aria-label="Filtrar sagas por gênero">
              <option value="all">Gênero: Todos</option>
              ${seriesGenresList.map(g => `<option value="${M.escapeHtml(g)}" ${seriesGenreFilter === g ? 'selected' : ''}>${M.escapeHtml(g)}</option>`).join('')}
            </select>
            <select class="form-select" id="flt-series-type" aria-label="Filtrar por tipo de série">
              <option value="all">Tipo: Todos</option>
              ${M.SERIES_TYPES.filter(t => t.id !== 'standalone').map(t => `<option value="${t.id}" ${seriesTypeFilter === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
            </select>
            <select class="form-select" id="flt-series-release" aria-label="Filtrar por status de lançamento">
              <option value="all">Lançamento: Todos</option>
              ${M.SERIES_RELEASE_STATUSES.map(st => `<option value="${st.id}" ${seriesReleaseFilter === st.id ? 'selected' : ''}>${st.label}</option>`).join('')}
            </select>
            <select class="form-select" id="flt-series-progress" aria-label="Filtrar por progresso da saga">
              <option value="all">Progresso: Todos</option>
              <option value="owned_complete" ${seriesProgressFilter === 'owned_complete' ? 'selected' : ''}>Volumes completos na estante</option>
              <option value="owned_missing" ${seriesProgressFilter === 'owned_missing' ? 'selected' : ''}>Faltam volumes na estante</option>
              <option value="read_complete" ${seriesProgressFilter === 'read_complete' ? 'selected' : ''}>100% lidas</option>
              <option value="read_pending" ${seriesProgressFilter === 'read_pending' ? 'selected' : ''}>Falta terminar de ler</option>
            </select>
            <select class="form-select" id="flt-series-partner" aria-label="Filtrar por parceiro ou clube">
              <option value="all">Parceiro / Clube: Todos</option>
              ${partnerObjects.map(p => `<option value="${M.escapeHtml(p.name)}" ${seriesPartnerFilter === p.name ? 'selected' : ''}>${M.escapeHtml(p.name)} (${p.type === 'club' ? 'Clube' : 'Pessoa'})</option>`).join('')}
            </select>
          </div>

          <div class="filter-toggles">
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
              <div class="segmented-group series-status-filter-group" role="group" aria-label="Filtrar sagas por status">
                <button type="button" class="seg-btn ${seriesStatusFilter === 'all' ? 'active' : ''}" data-sst-flt="all">Todas (${groupsByReading.length})</button>
                ${M.SERIES_READING_STATUSES.map(st => `
                  <button type="button" class="seg-btn ${seriesStatusFilter === st.id ? 'active' : ''}" data-sst-flt="${st.id}">
                    ${M.escapeHtml(st.label)} (${statusCounts[st.id] || 0})
                  </button>
                `).join('')}
              </div>
              <div class="segmented-group">
                <button type="button" class="seg-btn ${seriesReadingModeFilter === 'all' ? 'active' : ''}" data-srm-flt="all">Todas as leituras</button>
                <button type="button" class="seg-btn ${seriesReadingModeFilter === 'individual' ? 'active' : ''}" data-srm-flt="individual">${icon('user', 13)} Individuais</button>
                <button type="button" class="seg-btn ${seriesReadingModeFilter === 'shared' ? 'active' : ''}" data-srm-flt="shared">${icon('users', 13)} Conjuntas</button>
              </div>
              <span id="series-clear-slot">${seriesActiveFilterCount > 0 ? `<button type="button" class="btn btn-ghost btn-xs" id="series-flt-clear">${icon('x', 13)} Limpar filtros (${seriesActiveFilterCount})</button>` : ''}</span>
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <span class="text-muted" id="series-count-slot" style="font-size:0.83rem">
                Mostrando <strong>${groups.length}</strong> de ${rawGroups.length} ${rawGroups.length === 1 ? 'saga' : 'sagas'}
              </span>
              <button type="button" class="btn btn-secondary btn-xs" id="btn-jump-partners-tab">
                ${icon('users', 13)} Clubes & Parceiros
              </button>
            </div>
          </div>
        </section>
      ` : ''}

      <div id="series-results-slot">
        ${seriesSubTab === 'series' ? renderSeriesTab(state, groups, allPartners, rawGroups) : ''}
        ${seriesSubTab === 'collections' ? renderCollectionsTab(state, collections) : ''}
        ${seriesSubTab === 'partners' ? renderPartnersTab(state, partnerObjects, rawGroups) : ''}
        ${seriesSubTab === 'authors' ? renderSeriesAuthorsTab(authors) : ''}
      </div>
    `;

    // Bind Subtabs & Reading Mode/Partner Filters
    container.querySelectorAll('[data-ser-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        seriesSubTab = btn.dataset.serTab;
        renderSeries(container, state, actions);
      });
    });

    container.querySelectorAll('[data-srm-flt]').forEach(btn => {
      btn.addEventListener('click', () => {
        seriesReadingModeFilter = btn.dataset.srmFlt;
        renderSeries(container, state, actions);
      });
    });

    container.querySelectorAll('[data-sst-flt]').forEach(btn => {
      btn.addEventListener('click', () => {
        seriesStatusFilter = btn.dataset.sstFlt;
        renderSeries(container, state, actions);
      });
    });

    const spSel = container.querySelector('#flt-series-partner');
    if (spSel) {
      spSel.addEventListener('change', () => {
        seriesPartnerFilter = spSel.value;
        renderSeries(container, state, actions);
      });
    }

    const resetSeriesFilters = () => {
      seriesQuery = '';
      seriesStatusFilter = 'all';
      seriesReadingModeFilter = 'all';
      seriesPartnerFilter = 'all';
      seriesAuthorFilter = 'all';
      seriesGenreFilter = 'all';
      seriesTypeFilter = 'all';
      seriesReleaseFilter = 'all';
      seriesProgressFilter = 'all';
      seriesSort = 'name';
      seriesVisibleLimit = 24;
      renderSeries(container, state, actions);
    };

    const bindSeriesClearBtn = () => {
      const btn = container.querySelector('#series-flt-clear');
      if (btn) btn.addEventListener('click', resetSeriesFilters);
    };
    bindSeriesClearBtn();

    const refreshSeriesResultsOnly = () => {
      const resultsSlot = container.querySelector('#series-results-slot');
      if (!resultsSlot || seriesSubTab !== 'series') return;
      const nextGroups = getFilteredSeries();
      const nextCnt = getSeriesActiveFilterCount();
      resultsSlot.innerHTML = renderSeriesTab(state, nextGroups, allPartners, rawGroups);
      const cntSlot = container.querySelector('#series-count-slot');
      if (cntSlot) cntSlot.innerHTML = `Mostrando <strong>${nextGroups.length}</strong> de ${rawGroups.length} ${rawGroups.length === 1 ? 'saga' : 'sagas'}`;
      const subCnt = container.querySelector('#series-subtab-count');
      if (subCnt) subCnt.textContent = String(nextGroups.length);
      const clrSlot = container.querySelector('#series-clear-slot');
      if (clrSlot) {
        clrSlot.innerHTML = nextCnt > 0 ? `<button type="button" class="btn btn-ghost btn-xs" id="series-flt-clear">${icon('x', 13)} Limpar filtros (${nextCnt})</button>` : '';
        bindSeriesClearBtn();
      }
      bindSeriesCardInteractions(resultsSlot, nextGroups);
    };

    const serSearchInp = container.querySelector('#series-search-input');
    if (serSearchInp) {
      serSearchInp.addEventListener('input', () => {
        seriesQuery = serSearchInp.value;
        seriesVisibleLimit = 24;
        refreshSeriesResultsOnly();
      });
    }
    const serBindSel = (id, setter) => {
      const el = container.querySelector(id);
      if (el) el.addEventListener('change', () => { seriesVisibleLimit = 24; setter(el.value); refreshSeriesResultsOnly(); });
    };
    serBindSel('#series-sort-select', v => { seriesSort = v; });
    serBindSel('#flt-series-author', v => { seriesAuthorFilter = v; });
    serBindSel('#flt-series-genre', v => { seriesGenreFilter = v; });
    serBindSel('#flt-series-type', v => { seriesTypeFilter = v; });
    serBindSel('#flt-series-release', v => { seriesReleaseFilter = v; });
    serBindSel('#flt-series-progress', v => { seriesProgressFilter = v; });

    const jumpPartnersBtn = container.querySelector('#btn-jump-partners-tab');
    if (jumpPartnersBtn) {
      jumpPartnersBtn.addEventListener('click', () => {
        seriesSubTab = 'partners';
        renderSeries(container, state, actions);
      });
    }

    // ---- Bindings da sub-aba Clubes & Parceiros ----
    const newPartnerForm = container.querySelector('#new-partner-form');
    if (newPartnerForm) {
      newPartnerForm.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(newPartnerForm);
        const name = String(fd.get('partnerName') || '').trim();
        if (!name) return;
        actions.saveReadingPartner({
          id: M.generateId('prt_'),
          name,
          type: fd.get('partnerType') === 'club' ? 'club' : 'person',
          notes: String(fd.get('partnerNotes') || '').trim()
        }, null);
      });
    }

    container.querySelectorAll('[data-edit-partner]').forEach(btn => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.editPartner;
        editingPartnerName = editingPartnerName === name ? null : name;
        renderSeries(container, state, actions);
      });
    });

    container.querySelectorAll('[data-save-partner-form]').forEach(form => {
      form.addEventListener('submit', e => {
        e.preventDefault();
        const oldName = form.dataset.savePartnerForm;
        const fd = new FormData(form);
        const newName = String(fd.get('partnerName') || oldName).trim();
        if (!newName) return;
        actions.saveReadingPartner({
          name: newName,
          type: fd.get('partnerType') === 'club' ? 'club' : 'person',
          notes: String(fd.get('partnerNotes') || '').trim()
        }, oldName);
        editingPartnerName = null;
      });
    });

    container.querySelectorAll('[data-del-partner]').forEach(btn => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.delPartner;
        if (window.confirm(`Remover "${name}" dos seus clubes/parceiros? Os livros e sagas continuam intactos no acervo.`)) {
          actions.deleteReadingPartner(name);
        }
      });
    });

    container.querySelectorAll('[data-link-partner-series]').forEach(sel => {
      sel.addEventListener('change', () => {
        if (!sel.value) return;
        actions.linkPartnerToSeries(sel.dataset.linkPartnerSeries, sel.value, true);
      });
    });

    container.querySelectorAll('[data-unlink-partner-series]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const [partnerName, seriesKey] = btn.dataset.unlinkPartnerSeries.split('||');
        actions.linkPartnerToSeries(partnerName, seriesKey, false);
      });
    });

    container.querySelectorAll('[data-open-partner-book-picker]').forEach(btn => {
      btn.addEventListener('click', () => {
        const partnerName = btn.dataset.openPartnerBookPicker;
        const available = state.books
          .filter(b => !M.isFormer(b) && !(b.readingPartners || []).includes(partnerName))
          .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
        actions.openBookPickerModal({
          badge: 'Leitura Conjunta',
          icon: 'users',
          title: `Vincular livro com ${partnerName}`,
          subtitle: 'Busque por título, autor ou saga e clique no livro para vincular.',
          books: available,
          multi: false,
          pickLabel: 'Vincular',
          onPick: book => actions.linkPartnerToBook(partnerName, book.id, true)
        });
      });
    });

    container.querySelectorAll('[data-unlink-partner-book]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const [partnerName, bookId] = btn.dataset.unlinkPartnerBook.split('||');
        actions.linkPartnerToBook(partnerName, bookId, false);
      });
    });

    const importSagaBulkBtn = container.querySelector('#btn-import-saga-bulk');
    if (importSagaBulkBtn) {
      importSagaBulkBtn.addEventListener('click', () => {
        seriesSubTab = 'series';
        actions.openSagaImportModal();
      });
    }

    const undoImportBtn = container.querySelector('#btn-undo-last-saga-import');
    if (undoImportBtn) {
      undoImportBtn.addEventListener('click', () => {
        if (window.confirm('Desfazer a última importação de sagas e remover os livros criados por ela?')) {
          actions.undoLastSagaImport();
        }
      });
    }
    const lastImpSomeday = container.querySelector('#btn-last-import-someday');
    if (lastImpSomeday && lastSagaImport) {
      lastImpSomeday.addEventListener('click', () => {
        actions.bulkUpdateBooks(lastSagaImport.activeIds, { status: 'someday' });
      });
    }
    const lastImpWish = container.querySelector('#btn-last-import-wishlist');
    if (lastImpWish && lastSagaImport) {
      lastImpWish.addEventListener('click', () => {
        actions.bulkUpdateBooks(lastSagaImport.activeIds, { status: 'wishlist' });
      });
    }

    container.querySelector('#btn-add-saga').addEventListener('click', () => {
      seriesSubTab = 'series';
      showNewSagaForm = !showNewSagaForm;
      renderSeries(container, state, actions);
      if (showNewSagaForm) {
        const inp = container.querySelector('#ns-name');
        if (inp) inp.focus();
      }
    });

    const newSagaForm = container.querySelector('#new-saga-form');
    if (newSagaForm) {
      const nsPickerSlot = newSagaForm.querySelector('#ns-books-picker-slot');
      if (nsPickerSlot && window.LibApp.BookPicker) {
        window.LibApp.BookPicker.mount(nsPickerSlot, {
          books: standaloneBooks,
          multi: true,
          hiddenInputName: 'linkBookIds',
          placeholder: 'Buscar livro já cadastrado para vincular à nova saga...',
          pageSize: 40,
          compact: true
        });
      }
      const nsType = newSagaForm.querySelector('#ns-type');
      const nsTotal = newSagaForm.querySelector('#ns-total');
      if (nsType && nsTotal) {
        nsType.addEventListener('change', () => {
          if (nsType.value === 'duology') nsTotal.value = 2;
          else if (nsType.value === 'trilogy') nsTotal.value = 3;
        });
      }
      const cancelBtn = newSagaForm.querySelector('#btn-cancel-new-saga');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          showNewSagaForm = false;
          renderSeries(container, state, actions);
        });
      }
      newSagaForm.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(newSagaForm);
        const linkedIds = fd.getAll('linkBookIds');
        showNewSagaForm = false;
        const ok = actions.createSeries({
          name: fd.get('name'),
          type: fd.get('type'),
          totalVolumes: fd.get('totalVolumes'),
          author: fd.get('author'),
          genre: fd.get('genre'),
          readingStatus: fd.get('readingStatus'),
          releaseStatus: fd.get('releaseStatus'),
          nextVolumeYear: fd.get('nextVolumeYear')
        }, linkedIds);
        if (!ok) {
          showNewSagaForm = true;
          renderSeries(container, state, actions);
        }
      });
    }

    function bindSeriesCardInteractions(scopeEl, activeGroupsList) {
      if (!scopeEl) return;

      const loadMoreBtn = scopeEl.querySelector('#btn-series-load-more');
      if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', () => {
          seriesVisibleLimit += 24;
          refreshSeriesResultsOnly();
        });
      }
      const showAllBtn = scopeEl.querySelector('#btn-series-show-all');
      if (showAllBtn) {
        showAllBtn.addEventListener('click', () => {
          seriesVisibleLimit = Math.max((activeGroupsList || groups).length, 9999);
          refreshSeriesResultsOnly();
        });
      }

      scopeEl.querySelectorAll('[data-series-status-select]').forEach(sel => {
        sel.addEventListener('change', () => {
          actions.setSeriesReadingStatus(sel.dataset.seriesStatusSelect, sel.value);
        });
      });

      scopeEl.querySelectorAll('[data-toggle-series-abandoned]').forEach(btn => {
        btn.addEventListener('click', () => {
          actions.toggleSeriesAbandoned(btn.dataset.toggleSeriesAbandoned);
        });
      });

      scopeEl.querySelectorAll('[data-saga-propagate-info]').forEach(btn => {
        btn.addEventListener('click', () => {
          actions.propagateSagaInfoFromFirstBook(btn.dataset.sagaPropagateInfo);
        });
      });

      scopeEl.querySelectorAll('[data-saga-bulk-status]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [sKey, nextStatus] = btn.dataset.sagaBulkStatus.split('||');
          const g = rawGroups.find(x => x.key === sKey);
          if (!g || g.books.length === 0) return;
          actions.bulkUpdateBooks(g.books.map(b => b.id), { status: nextStatus });
        });
      });

      scopeEl.querySelectorAll('[data-saga-bulk-format]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [sKey, nextFmt] = btn.dataset.sagaBulkFormat.split('||');
          const g = rawGroups.find(x => x.key === sKey);
          if (!g || g.books.length === 0) return;
          actions.bulkUpdateBooks(g.books.map(b => b.id), { formats: [nextFmt] });
        });
      });

      scopeEl.querySelectorAll('[data-saga-bulk-delete-books]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [sKey, sName] = btn.dataset.sagaBulkDeleteBooks.split('||');
          const g = rawGroups.find(x => x.key === sKey);
          if (!g || g.books.length === 0) return;
          if (window.confirm(`Excluir todos os ${g.books.length} livro(s) da saga "${sName}"?`)) {
            editingSeriesMetaKey = null;
            actions.bulkDeleteBooks(g.books.map(b => b.id));
          }
        });
      });

      scopeEl.querySelectorAll('[data-delete-series]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [sKey, sName] = btn.dataset.deleteSeries.split('||');
          if (window.confirm(`Remover a saga "${sName}"? Os livros cadastrados continuam intactos no seu acervo.`)) {
            editingSeriesMetaKey = null;
            actions.deleteSeries(sKey);
          }
        });
      });

      scopeEl.querySelectorAll('[data-order-series]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [key, mode] = btn.dataset.orderSeries.split('|');
          seriesOrderMap[key] = mode;
          refreshSeriesResultsOnly();
        });
      });

      scopeEl.querySelectorAll('[data-edit-smeta]').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.editSmeta;
          editingSeriesMetaKey = editingSeriesMetaKey === key ? null : key;
          refreshSeriesResultsOnly();
        });
      });

      scopeEl.querySelectorAll('[data-merge-series-btn]').forEach(btn => {
        btn.addEventListener('click', () => {
          const fromKey = btn.dataset.mergeSeriesBtn;
          const form = btn.closest('form');
          const sel = form && form.querySelector('[data-merge-series-select]');
          const intoKey = sel && sel.value;
          if (!intoKey) {
            actions.showToast('Selecione outra saga para unificar.');
            return;
          }
          editingSeriesMetaKey = null;
          actions.mergeSeries(fromKey, intoKey);
        });
      });

      scopeEl.querySelectorAll('[data-save-smeta-form]').forEach(form => {
        const modeSel = form.querySelector('select[name="readingMode"]');
        const partnerArea = form.querySelector('.smeta-partners-area');
        if (modeSel && partnerArea) {
          modeSel.addEventListener('change', () => {
            partnerArea.classList.toggle('hidden', modeSel.value !== 'shared');
          });
        }

        const typeSel = form.querySelector('select[name="seriesType"]');
        const totalInp = form.querySelector('input[name="totalVolumes"]');
        if (typeSel && totalInp) {
          typeSel.addEventListener('change', () => {
            if (typeSel.value === 'duology') totalInp.value = 2;
            else if (typeSel.value === 'trilogy') totalInp.value = 3;
          });
        }

        form.addEventListener('submit', e => {
          e.preventDefault();
          const key = form.dataset.saveSmetaForm;
          const fd = new FormData(form);
          const readingMode = fd.get('readingMode') === 'shared' ? 'shared' : 'individual';
          const checkedP = fd.getAll('smetaPartnersCheck');
          const newP = String(fd.get('smetaNewPartners') || '').split(',').map(s => s.trim()).filter(Boolean);
          const mergedP = readingMode === 'shared' ? [...new Set([...checkedP, ...newP])] : [];
          const applyToVolumes = fd.get('applyToVolumes') === 'on';
          const parseNum = v => {
            const s = String(v === null || v === undefined ? '' : v).trim().replace(',', '.');
            if (!s) return null;
            const n = Number(s);
            return Number.isNaN(n) ? null : n;
          };

          const bookEdits = [];
          form.querySelectorAll('[data-sedit-book-row]').forEach(row => {
            const bid = row.dataset.seditBookRow;
            const volVal = parseNum(row.querySelector('[data-sedit-field="volumeNumber"]').value);
            const readVal = parseNum(row.querySelector('[data-sedit-field="readingOrder"]').value);
            const editObj = {
              id: bid,
              volumeNumber: volVal,
              readingOrder: readVal,
              isSeriesExtra: volVal !== null && !Number.isInteger(volVal)
            };
            bookEdits.push(editObj);
          });

          const totalVal = parseNum(fd.get('totalVolumes'));
          const nextReadingStatus = fd.get('readingStatus') || 'not_started';
          actions.updateSeriesMeta(key, {
            newName: String(fd.get('seriesName') || '').trim(),
            type: fd.get('seriesType') || 'saga',
            totalVolumes: totalVal && totalVal >= 1 ? Math.round(totalVal) : null,
            readingStatus: nextReadingStatus,
            releaseStatus: fd.get('releaseStatus'),
            nextVolumeYear: String(fd.get('nextVolumeYear') || '').trim(),
            abandoned: nextReadingStatus === 'abandoned',
            readingMode,
            readingPartners: mergedP
          }, applyToVolumes, newP, bookEdits);
          editingSeriesMetaKey = null;
        });
      });

      scopeEl.querySelectorAll('[data-ser-move]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const [bookId, dir, groupIdsRaw, mode] = btn.dataset.serMove.split('||');
          const ids = groupIdsRaw.split(',').filter(Boolean);
          const idx = ids.indexOf(bookId);
          const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
          if (idx < 0 || swapIdx < 0 || swapIdx >= ids.length) return;
          const copy = [...ids];
          [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
          if (mode && mode !== 'reading' && actions.reorderSeriesBooks) {
            actions.reorderSeriesBooks(copy, mode);
          } else {
            actions.reorderUniverseBooks(copy, null);
          }
        });
      });

      scopeEl.querySelectorAll('[data-ser-open-author]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          actions.openAuthorProfile(btn.dataset.serOpenAuthor, false);
        });
      });

      scopeEl.querySelectorAll('[data-open-book]').forEach(el => {
        el.addEventListener('click', e => {
          if (e.target.closest('[data-series-acquire]') || e.target.closest('[data-remove-book-col]') || e.target.closest('[data-ser-move]') || e.target.closest('[data-unlink-partner-book]') || e.target.closest('[data-edit-book-direct]')) return;
          actions.openBookDetail(el.dataset.openBook);
        });
      });

      scopeEl.querySelectorAll('[data-edit-book-direct]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          actions.openEditBook(btn.dataset.editBookDirect);
        });
      });

      scopeEl.querySelectorAll('[data-series-acquire]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          actions.acquireWishlistBook(btn.dataset.seriesAcquire);
        });
      });

      scopeEl.querySelectorAll('[data-add-missing-series]').forEach(el => {
        el.addEventListener('click', e => {
          if (e.target.closest('[data-link-book-to-slot]')) return;
          const serName = el.dataset.addMissingSeries;
          const smeta = M.getSeriesMetaForKey(state.seriesMeta, serName);
          actions.openAddBook({
            seriesName: serName,
            seriesType: el.dataset.addMissingType,
            author: el.dataset.addMissingAuthor,
            genre: el.dataset.addMissingGenre,
            universe: el.dataset.addMissingUniverse || '',
            volumeNumber: Number(el.dataset.addMissingVol),
            seriesTotalVolumes: Number(el.dataset.addMissingTotal),
            readingMode: smeta.readingMode || 'individual',
            readingPartners: smeta.readingPartners || []
          });
        });
      });

      scopeEl.querySelectorAll('[data-link-book-to-slot]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const [sKey, volRaw] = btn.dataset.linkBookToSlot.split('||');
          const sagaAuthor = btn.dataset.sagaAuthor || '';
          const sagaName = btn.dataset.sagaName || 'esta saga';
          const linkableBooks = state.books.filter(b =>
            !M.isFormer(b) && (!b.seriesName || M.normalizeSeriesKey(b.seriesName) !== sKey)
          );
          actions.openBookPickerModal({
            badge: `Vol. ${volRaw}`,
            icon: 'layers',
            title: `Vincular livro existente — ${sagaName}`,
            subtitle: `Escolha qual livro já cadastrado corresponde ao Vol. ${volRaw}. Livros do mesmo autor aparecem primeiro.`,
            books: linkableBooks,
            multi: false,
            priorityAuthor: sagaAuthor,
            pickLabel: `Vincular Vol. ${volRaw}`,
            onPick: book => actions.linkExistingBookToSeries(book.id, sKey, Number(volRaw))
          });
        });
      });

      // Coleções personalizadas & botão da galeria de autores
      const newColForm = scopeEl.querySelector('#new-collection-form');
      if (newColForm) {
        newColForm.addEventListener('submit', e => {
          e.preventDefault();
          const inp = newColForm.querySelector('#inp-new-collection');
          const name = inp.value.trim();
          if (!name) return;
          actions.addCustomCollection(name);
          inp.value = '';
        });
      }
      scopeEl.querySelectorAll('[data-del-col]').forEach(btn => {
        btn.addEventListener('click', () => {
          const name = btn.dataset.delCol;
          if (window.confirm(`Remover a coleção "${name}"? Os livros continuam intactos no seu acervo.`)) {
            actions.deleteCustomCollection(name);
          }
        });
      });
      scopeEl.querySelectorAll('[data-open-col-picker]').forEach(btn => {
        btn.addEventListener('click', () => {
          const colName = btn.dataset.openColPicker;
          const ownedAll = state.books.filter(M.isOwned);
          const currentIds = ownedAll.filter(b => (b.collections || []).includes(colName)).map(b => b.id);
          actions.openBookPickerModal({
            badge: 'Coleção',
            icon: 'folder',
            title: `Livros em "${colName}"`,
            subtitle: 'Marque ou desmarque os livros que pertencem a esta coleção.',
            books: ownedAll,
            multi: true,
            selectedIds: currentIds,
            closeOnPick: false,
            onToggle: (book, willAdd) => actions.toggleBookInCollection(book.id, colName, willAdd)
          });
        });
      });
      scopeEl.querySelectorAll('[data-remove-book-col]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const [bookId, colName] = btn.dataset.removeBookCol.split('||');
          actions.toggleBookInCollection(bookId, colName, false);
        });
      });
      const goAuthorsGallery = scopeEl.querySelector('#btn-go-authors-gallery');
      if (goAuthorsGallery) goAuthorsGallery.addEventListener('click', () => actions.navigate('authors'));
    }

    bindSeriesCardInteractions(container.querySelector('#series-results-slot'), groups);
  }

  function getSlotsForOrderMode(group, orderMode) {
    if (orderMode !== 'publication') return group.slots;
    return [...group.slots].sort((a, b) => {
      const valA = a.book
        ? ((a.book.publicationOrder !== null && a.book.publicationOrder !== undefined && a.book.publicationOrder !== '')
            ? Number(a.book.publicationOrder)
            : (Number(a.book.year) || Number(a.book.volumeNumber) || 999))
        : (a.volume || 999);
      const valB = b.book
        ? ((b.book.publicationOrder !== null && b.book.publicationOrder !== undefined && b.book.publicationOrder !== '')
            ? Number(b.book.publicationOrder)
            : (Number(b.book.year) || Number(b.book.volumeNumber) || 999))
        : (b.volume || 999);
      return valA - valB || (a.volume || 999) - (b.volume || 999);
    });
  }

  function renderSeriesTab(state, baseGroups, allPartners, allRawGroups) {
    if (baseGroups.length === 0) {
      return `
        <div class="empty-state">
          ${icon('layers', 36)}
          <h3>Nenhuma saga ou série encontrada neste filtro</h3>
          <p>Ajuste o filtro de leitura acima ou cadastre um livro vinculado a uma Duologia, Trilogia ou Saga.</p>
        </div>
      `;
    }

    const visibleGroups = baseGroups.slice(0, seriesVisibleLimit);
    const hasMore = baseGroups.length > visibleGroups.length;
    const totalNonFormerBooks = state.books.filter(b => !M.isFormer(b)).length;

    return `
      <div class="series-list">
        ${visibleGroups.map(base => {
          const orderMode = seriesOrderMap[base.key] || 'reading';
          const slots = getSlotsForOrderMode(base, orderMode);
          const g = slots === base.slots ? base : { ...base, slots };
          const typeLabel = (M.SERIES_TYPES.find(t => t.id === g.type) || { label: 'Série' }).label;
          const readingStatusMeta = M.getSeriesReadingStatusMeta(g.readingStatus);
          const smeta = M.getSeriesMetaForKey(state.seriesMeta, g.key);
          const isEditingMeta = editingSeriesMetaKey === g.key;
          const otherSagas = isEditingMeta ? (allRawGroups || baseGroups).filter(o => o.key !== g.key) : [];
          const seriesReadingMode = smeta.readingMode || (g.books.some(b => b.readingMode === 'shared') ? 'shared' : 'individual');
          const seriesPartners = smeta.readingPartners && smeta.readingPartners.length > 0
            ? smeta.readingPartners
            : [...new Set(g.books.flatMap(b => b.readingPartners || []))];
          const seriesSharedBadge = M.formatReadingBadgeText(seriesReadingMode, seriesPartners, g.readCount > 0);
          const hasAnyLinkable = totalNonFormerBooks > g.books.length;

          return `
            <article class="series-card ${g.readingStatus === 'abandoned' ? 'series-card-abandoned' : ''}" data-series-key="${M.escapeHtml(g.key)}" data-series-status="${g.readingStatus}">
              <div class="series-header">
                <div>
                  <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:5px">
                    <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${typeLabel}</span>
                    <span class="badge badge-series-status status-${g.readingStatus}">
                      <span class="series-status-dot" aria-hidden="true"></span>${M.escapeHtml(readingStatusMeta.label)}
                    </span>
                    ${seriesSharedBadge ? `<span class="badge badge-shared" title="Participantes: ${M.escapeHtml(seriesPartners.join(', '))}">${icon('users', 11)} ${M.escapeHtml(seriesSharedBadge)}</span>` : ''}
                  </div>
                  <div class="series-title-row">
                    <h2 style="font-size:1.35rem;margin:0">${M.escapeHtml(g.name)}</h2>
                    <button type="button"
                            class="icon-btn series-edit-pencil ${isEditingMeta ? 'active' : ''}"
                            data-edit-smeta="${M.escapeHtml(g.key)}"
                            title="${isEditingMeta ? 'Fechar edição da saga' : 'Editar informações da saga (nome, status, total de livros, ordem...)'}"
                            aria-label="Editar informações da saga">
                      ${icon('edit', 15)}
                    </button>
                  </div>
                  <div class="text-secondary" style="font-size:0.88rem">
                    ${g.author ? `<button type="button" class="link-inline-btn" data-ser-open-author="${M.escapeHtml(g.author)}">${M.escapeHtml(g.author)}</button>` : ''}
                    ${g.genre ? ` • ${M.escapeHtml(g.genre)}` : ''}${g.extrasCount ? ` • +${g.extrasCount} extra(s)/novela(s)` : ''}${g.releaseStatus === 'ongoing' && g.nextVolumeYear ? ` • Próx. vol.: ${M.escapeHtml(g.nextVolumeYear)}` : ''}${g.releaseStatus === 'discontinued_br' ? ' • Interrompida no Brasil' : ''}
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px">
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end">
                    ${g.readingStatus !== 'abandoned'
                      ? (g.missingCount === 0
                        ? `<span class="badge badge-read">${icon('checkCircle', 13)} Volumes Principais Completos!</span>`
                        : `<span class="badge badge-unread">Falta${g.missingCount === 1 ? '' : 'm'} ${g.missingCount} vol. principal</span>`)
                      : ''}
                    <label class="series-status-select-wrap" title="Alterar status da saga">
                      <select class="form-select series-status-select status-${g.readingStatus}"
                              data-series-status-select="${M.escapeHtml(g.key)}"
                              aria-label="Status da saga ${M.escapeHtml(g.name)}">
                        ${M.SERIES_READING_STATUSES.map(st => `<option value="${st.id}" ${g.readingStatus === st.id ? 'selected' : ''}>${M.escapeHtml(st.label)}</option>`).join('')}
                      </select>
                    </label>
                  </div>
                  <div class="segmented-group" style="padding:2px">
                    <button type="button" class="seg-btn ${orderMode !== 'publication' ? 'active' : ''}" style="padding:4px 9px;font-size:0.74rem" data-order-series="${M.escapeHtml(g.key)}|reading">Ordem de leitura</button>
                    <button type="button" class="seg-btn ${orderMode === 'publication' ? 'active' : ''}" style="padding:4px 9px;font-size:0.74rem" data-order-series="${M.escapeHtml(g.key)}|publication">Por publicação</button>
                  </div>
                </div>
              </div>

              ${isEditingMeta ? `
                <form class="series-meta-editor" data-save-smeta-form="${M.escapeHtml(g.key)}" style="grid-template-columns:1fr 1fr">
                  <div class="form-group">
                    <label class="form-label">Nome da saga</label>
                    <input class="form-input" name="seriesName" required value="${M.escapeHtml(g.name)}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Status da saga</label>
                    <select class="form-select" name="readingStatus">
                      ${M.SERIES_READING_STATUSES.map(st => `<option value="${st.id}" ${g.readingStatus === st.id ? 'selected' : ''}>${M.escapeHtml(st.label)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Tipo da série</label>
                    <select class="form-select" name="seriesType">
                      ${M.SERIES_TYPES.filter(t => t.id !== 'standalone').map(t => `<option value="${t.id}" ${g.type === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Quantidade total de livros (volumes principais)</label>
                    <input class="form-input" type="number" min="1" max="200" name="totalVolumes" placeholder="Ex.: 3, 5, 7..." value="${g.expectedTotal || ''}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Status de lançamento da série</label>
                    <select class="form-select" name="releaseStatus">
                      ${M.SERIES_RELEASE_STATUSES.map(st => `<option value="${st.id}" ${g.releaseStatus === st.id ? 'selected' : ''}>${st.label}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Ano previsto do próximo vol. (se em andamento)</label>
                    <input class="form-input" name="nextVolumeYear" placeholder="Ex.: 2027" value="${M.escapeHtml(g.nextVolumeYear)}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Tipo de leitura da saga</label>
                    <select class="form-select" name="readingMode">
                      ${M.READING_MODES.map(rm => `<option value="${rm.id}" ${seriesReadingMode === rm.id ? 'selected' : ''}>${rm.label}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group" style="justify-content:center">
                    <label class="format-check-pill" style="margin-top:16px">
                      <input type="checkbox" name="applyToVolumes" checked />
                      <span>Aplicar tipo de leitura a todos os volumes</span>
                    </label>
                  </div>
                  <div class="form-group span-2 smeta-partners-area ${seriesReadingMode === 'shared' ? '' : 'hidden'}">
                    <label class="form-label">Participantes da Leitura Conjunta</label>
                    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px">
                      ${(allPartners || []).map(p => `
                        <label class="format-check-pill" style="padding:4px 9px;font-size:0.78rem">
                          <input type="checkbox" name="smetaPartnersCheck" value="${M.escapeHtml(p)}" ${seriesPartners.includes(p) ? 'checked' : ''} />
                          ${icon('user', 12)} <span>${M.escapeHtml(p)}</span>
                        </label>
                      `).join('')}
                    </div>
                    <input class="form-input" name="smetaNewPartners" placeholder="Ou adicione novos nomes separados por vírgula (ex.: José, Clube de Leitura)..." />
                  </div>
                  ${otherSagas.length > 0 ? `
                    <div class="form-group span-2">
                      <label class="form-label">Unificar com outra saga existente</label>
                      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
                        <select class="form-select" style="flex:1;min-width:200px" data-merge-series-select>
                          <option value="">Selecionar outra saga para juntar os volumes...</option>
                          ${otherSagas.map(o => `<option value="${M.escapeHtml(o.key)}">${M.escapeHtml(o.name)} (${o.books.length} livro${o.books.length === 1 ? '' : 's'})</option>`).join('')}
                        </select>
                        <button type="button" class="btn btn-secondary btn-sm" data-merge-series-btn="${M.escapeHtml(g.key)}">
                          ${icon('layers', 14)} Unificar sagas
                        </button>
                      </div>
                    </div>
                  ` : ''}
                  ${g.books.length > 0 ? `
                    <div class="form-group span-2">
                      <label class="form-label" style="margin-bottom:6px">Volumes e Ordem de Leitura</label>
                      <div class="series-volumes-editor">
                        <table class="series-volumes-table">
                          <thead>
                            <tr>
                              <th>Livro</th>
                              <th>Vol.</th>
                              <th>Ordem</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${g.slots.filter(s => s.book).map(s => {
                              const b = s.book;
                              return `
                                <tr data-sedit-book-row="${b.id}">
                                  <td class="svt-title">${M.escapeHtml(b.title)}</td>
                                  <td><input type="number" step="any" min="0" class="form-input svt-num" data-sedit-field="volumeNumber" value="${b.volumeNumber !== null && b.volumeNumber !== undefined ? b.volumeNumber : ''}" placeholder="1" /></td>
                                  <td><input type="number" step="any" min="0" class="form-input svt-num" data-sedit-field="readingOrder" value="${b.readingOrder !== null && b.readingOrder !== undefined ? b.readingOrder : ''}" placeholder="1" /></td>
                                </tr>
                              `;
                            }).join('')}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ` : ''}
                  ${g.books.length > 0 ? `
                    <div class="form-group span-2">
                      <label class="form-label">Ações em massa nos ${g.books.length} livros desta saga</label>
                      <div style="display:flex;flex-wrap:wrap;gap:6px">
                        <button type="button" class="btn btn-secondary btn-xs" data-saga-propagate-info="${M.escapeHtml(g.key)}" title="Copia autor, editora, gênero, narrador, idioma e país do 1º livro para os outros volumes">${icon('rotateCcw', 12)} Puxar dados do 1º livro p/ todos</button>
                        <button type="button" class="btn btn-secondary btn-xs" data-saga-bulk-status="${M.escapeHtml(g.key)}||someday">${icon('bookmark', 12)} Todos p/ Quero Ler</button>
                        <button type="button" class="btn btn-secondary btn-xs" data-saga-bulk-status="${M.escapeHtml(g.key)}||wishlist">${icon('heart', 12)} Todos p/ Wishlist</button>
                        <button type="button" class="btn btn-secondary btn-xs" data-saga-bulk-format="${M.escapeHtml(g.key)}||ebook">${icon('tablet', 12)} Todos p/ eBook</button>
                        <button type="button" class="btn btn-secondary btn-xs" data-saga-bulk-format="${M.escapeHtml(g.key)}||physical">${icon('book', 12)} Todos p/ Físico</button>
                        <button type="button" class="btn btn-danger btn-xs" data-saga-bulk-delete-books="${M.escapeHtml(g.key)}||${M.escapeHtml(g.name)}">${icon('trash', 12)} Excluir livros da saga</button>
                      </div>
                    </div>
                  ` : ''}
                  <div class="form-group span-2" style="display:flex;flex-direction:row;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                    <button type="button" class="btn btn-danger btn-xs" data-delete-series="${M.escapeHtml(g.key)}||${M.escapeHtml(g.name)}">
                      ${icon('trash', 13)} Excluir saga
                    </button>
                    <button type="submit" class="btn btn-primary btn-sm">${icon('check', 14)} Salvar Configurações da Saga</button>
                  </div>
                </form>
              ` : ''}

              <div class="series-progress-row">
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:0.82rem;font-weight:600">
                    <span>Volumes principais no acervo</span>
                    <span class="tabular">${g.ownedMainCount} de ${g.expectedTotal} (${g.ownedPct}%)</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill" style="width:${g.ownedPct}%"></div></div>
                </div>
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:0.82rem;font-weight:600">
                    <span>Total lido (incl. extras)</span>
                    <span class="tabular">${g.readCount} de ${g.totalDenominator} (${g.readPct}%)</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill green" style="width:${g.readPct}%"></div></div>
                </div>
              </div>

              <div class="series-slots">
                ${(() => {
                  const existingSlotIds = g.slots.filter(s => s.book).map(s => s.book.id);
                  return g.slots.map((slot, idx) => {
                  if (slot.state === 'missing') {
                    return `
                      <div class="volume-slot missing"
                           data-add-missing-series="${M.escapeHtml(g.name)}"
                           data-add-missing-type="${g.type}"
                           data-add-missing-author="${M.escapeHtml(g.author || '')}"
                           data-add-missing-genre="${M.escapeHtml(g.genre || '')}"
                           data-add-missing-universe="${M.escapeHtml(g.universe || '')}"
                           data-add-missing-vol="${slot.volume}"
                           data-add-missing-total="${g.expectedTotal}">
                        <div>
                          <span class="badge" style="background:var(--bg-hover);color:var(--text-muted)">Vol. ${slot.volume}</span>
                          <div style="font-weight:700;margin-top:6px;color:var(--text-secondary)">Faltando na coleção</div>
                          <div class="table-meta">Ainda não cadastrado no acervo</div>
                        </div>
                        <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
                          <button type="button" class="btn btn-secondary btn-xs">
                            ${icon('plus', 12)} Cadastrar Vol. ${slot.volume}
                          </button>
                          ${hasAnyLinkable ? `
                            <button type="button"
                                    class="btn btn-ghost btn-xs series-slot-link-btn"
                                    data-link-book-to-slot="${M.escapeHtml(g.key)}||${slot.volume}"
                                    data-saga-author="${M.escapeHtml(g.author || '')}"
                                    data-saga-name="${M.escapeHtml(g.name || '')}"
                                    aria-label="Vincular livro já cadastrado como Vol. ${slot.volume}">
                              ${icon('link', 12)} Vincular existente
                            </button>
                          ` : ''}
                        </div>
                      </div>
                    `;
                  }

                  const b = slot.book;
                  const st = M.getStatusMeta(b.status);
                  const isWish = slot.state === 'wishlist';
                  const isSomeday = slot.state === 'someday';
                  const isNotOwned = isWish || isSomeday;
                  const exIdx = existingSlotIds.indexOf(b.id);
                  return `
                    <div class="volume-slot ${isNotOwned ? 'wishlist-slot' : ''}" data-open-book="${b.id}" style="border-top:4px solid ${b.spineColor}">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap">
                        <span style="font-size:0.75rem;font-weight:700;color:var(--text-muted)">
                          #${idx + 1} • Vol. ${slot.volume !== null ? slot.volume : '?'}
                          ${slot.isExtra ? `<span class="badge" style="background:var(--accent-soft);color:var(--accent);font-size:0.65rem;padding:1px 6px;margin-left:3px">${M.escapeHtml(slot.extraLabel)}</span>` : ''}
                        </span>
                        <span class="badge badge-${b.status}">${st.shortLabel}</span>
                      </div>
                      <div style="font-family:var(--font-serif);font-weight:700;font-size:0.96rem;line-height:1.2">${M.escapeHtml(b.title)}</div>
                      <div class="table-meta" style="font-size:0.73rem">
                        ${b.year ? `Publ. ${b.year}` : ''}${orderMode === 'publication' && b.publicationOrder ? ` • Ordem #${b.publicationOrder}` : ''}${orderMode === 'reading' && b.readingOrder !== null ? ` • Leitura #${b.readingOrder}` : ''}
                      </div>
                      ${(() => {
                        const volShared = M.formatReadingBadgeText(b.readingMode, b.readingPartners, b.status === 'read');
                        if (volShared) return `<span class="badge badge-shared" style="align-self:flex-start;font-size:0.68rem;padding:2px 7px" title="${M.escapeHtml((b.readingPartners || []).join(', '))}">${icon('users', 10)} ${M.escapeHtml(volShared)}</span>`;
                        if (seriesReadingMode === 'shared') return `<span class="table-meta" style="font-size:0.7rem">${icon('user', 10)} Individual neste volume</span>`;
                        return '';
                      })()}
                      <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:auto">
                        ${isWish
                          ? `<span class="format-pill">Desejado: ${M.getFormatMeta(b.wishlistDesiredFormat).shortLabel}</span>`
                          : isSomeday
                            ? `<span class="format-pill">Quero ler (ainda não tenho)</span>`
                            : (b.formats || []).map(f => `<span class="format-pill">${icon(M.getFormatMeta(f).icon, 11)} ${M.getFormatMeta(f).shortLabel}</span>`).join('')}
                      </div>
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:6px">
                        ${isNotOwned ? `
                          <button type="button" class="btn btn-success btn-xs" data-series-acquire="${b.id}">
                            ${icon('check', 12)} Já adquiri!
                          </button>
                        ` : '<span></span>'}
                        <div style="display:inline-flex;gap:3px;align-items:center">
                          <button type="button" class="icon-btn uorder-arrow-btn" data-edit-book-direct="${b.id}" title="Editar livro, volume e ordem" aria-label="Editar livro">
                            ${icon('edit', 12)}
                          </button>
                          ${existingSlotIds.length > 1 ? `
                            <button type="button" class="icon-btn uorder-arrow-btn" data-ser-move="${b.id}||up||${existingSlotIds.join(',')}||${orderMode}" ${exIdx === 0 ? 'disabled' : ''} title="Mover para cima">${icon('arrowUp', 12)}</button>
                            <button type="button" class="icon-btn uorder-arrow-btn" data-ser-move="${b.id}||down||${existingSlotIds.join(',')}||${orderMode}" ${exIdx === existingSlotIds.length - 1 ? 'disabled' : ''} title="Mover para baixo">${icon('arrowDown', 12)}</button>
                          ` : ''}
                        </div>
                      </div>
                    </div>
                  `;
                }).join('');
                })()}
              </div>
            </article>
          `;
        }).join('')}
      </div>
      ${hasMore ? `
        <div style="display:flex;justify-content:center;align-items:center;gap:10px;margin-top:20px;flex-wrap:wrap">
          <button type="button" class="btn btn-secondary" id="btn-series-load-more">
            Mostrar mais sagas (exibindo ${visibleGroups.length} de ${baseGroups.length})
          </button>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-series-show-all">
            Mostrar todas (${baseGroups.length})
          </button>
        </div>
      ` : ''}
    `;
  }

  function renderCollectionsTab(state, collections) {
    const owned = state.books.filter(M.isOwned);
    return `
      <form class="shelf-toolbar" id="new-collection-form" style="margin-bottom:18px">
        <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:240px">
          ${icon('folder', 18)}
          <input class="form-input" style="flex:1" id="inp-new-collection" placeholder="Criar nova coleção personalizada (ex.: Livros de Outono, Clássicos para Reler)..." />
        </div>
        <button type="submit" class="btn btn-primary btn-sm">${icon('plus', 15)} Criar Coleção</button>
      </form>

      ${collections.length === 0 ? `
        <div class="empty-state">
          ${icon('folder', 36)}
          <h3>Nenhuma coleção personalizada ainda</h3>
          <p>Crie listas temáticas para agrupar livros por estação, edição de colecionador ou releitura.</p>
        </div>
      ` : `
        <div class="series-list">
          ${collections.map(colName => {
            const members = state.books.filter(b => !M.isFormer(b) && (b.collections || []).includes(colName));
            const availableToAdd = owned.filter(b => !(b.collections || []).includes(colName));
            return `
              <article class="series-card">
                <div class="series-header">
                  <div>
                    <h2 style="font-size:1.25rem;display:flex;align-items:center;gap:8px">${icon('folder', 18)} ${M.escapeHtml(colName)}</h2>
                    <div class="text-secondary" style="font-size:0.84rem">${members.length} ${members.length === 1 ? 'livro' : 'livros'} nesta coleção</div>
                  </div>
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                    ${owned.length > 0 ? `
                      <button type="button" class="btn btn-secondary btn-xs" data-open-col-picker="${M.escapeHtml(colName)}">
                        ${icon('plus', 13)} Adicionar / Gerenciar livros
                      </button>
                    ` : ''}
                    <button type="button" class="btn btn-danger btn-xs" data-del-col="${M.escapeHtml(colName)}" title="Excluir coleção">${icon('trash', 13)}</button>
                  </div>
                </div>
                ${members.length === 0 ? `<p class="text-muted" style="margin:0;font-size:0.85rem">Nenhum livro adicionado a esta coleção ainda. Use o seletor acima para incluir livros.</p>` : `
                  <div class="series-slots">
                    ${members.map(b => `
                      <div class="volume-slot" data-open-book="${b.id}" style="border-top:4px solid ${b.spineColor}">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                          <span class="badge badge-${b.status}">${M.getStatusMeta(b.status).shortLabel}</span>
                          <button type="button" class="icon-btn" style="width:24px;height:24px" title="Remover desta coleção" data-remove-book-col="${b.id}||${M.escapeHtml(colName)}">${icon('x', 12)}</button>
                        </div>
                        <div style="font-family:var(--font-serif);font-weight:700;font-size:0.95rem">${M.escapeHtml(b.title)}</div>
                        <div class="table-meta">${M.escapeHtml(b.author)}</div>
                      </div>
                    `).join('')}
                  </div>
                `}
              </article>
            `;
          }).join('')}
        </div>
      `}
    `;
  }

  function renderPartnersTab(state, partnerObjects, allSeriesGroups) {
    const activeBooks = state.books.filter(b => !M.isFormer(b)).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));

    return `
      <form class="panel" id="new-partner-form" style="margin-bottom:20px">
        <div class="panel-header" style="margin-bottom:12px">
          <h2 class="panel-title">${icon('users', 18)} Cadastrar Novo Parceiro ou Clube do Livro</h2>
        </div>
        <div class="form-grid form-grid-3">
          <div class="form-group">
            <label class="form-label" for="np-name">Nome da pessoa ou clube *</label>
            <input class="form-input" id="np-name" name="partnerName" required placeholder="Ex.: José, Clube de Fantasia..." />
          </div>
          <div class="form-group">
            <label class="form-label" for="np-type">Tipo</label>
            <select class="form-select" id="np-type" name="partnerType">
              <option value="person">Pessoa / Amigo(a)</option>
              <option value="club">Clube do Livro / Grupo</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="np-notes">Observação (opcional)</label>
            <input class="form-input" id="np-notes" name="partnerNotes" placeholder="Ex.: Encontros mensais, dupla de fantasia..." />
          </div>
        </div>
        <div style="margin-top:12px;display:flex;justify-content:flex-end">
          <button type="submit" class="btn btn-primary btn-sm">${icon('plus', 15)} Adicionar Parceiro / Clube</button>
        </div>
      </form>

      ${partnerObjects.length === 0 ? `
        <div class="empty-state">
          ${icon('users', 36)}
          <h3>Nenhum clube ou parceiro de leitura cadastrado</h3>
          <p>Cadastre amigos ou clubes do livro acima para vincular facilmente sagas inteiras e livros únicos lidos em conjunto.</p>
        </div>
      ` : `
        <div class="series-list">
          ${partnerObjects.map(p => {
            const isClub = p.type === 'club';
            const isEditing = editingPartnerName === p.name;

            // Sagas vinculadas a este parceiro/clube
            const linkedSeries = allSeriesGroups.filter(g => {
              const smeta = (state.seriesMeta && state.seriesMeta[g.key]) || {};
              const inMeta = smeta.readingMode === 'shared' && (smeta.readingPartners || []).includes(p.name);
              const inAnyVol = g.books.some(b => b.readingMode === 'shared' && (b.readingPartners || []).includes(p.name));
              return inMeta || inAnyVol;
            });
            const linkedSeriesKeys = new Set(linkedSeries.map(g => g.key));
            const availableSeries = allSeriesGroups.filter(g => !linkedSeriesKeys.has(g.key));

            // Todos os livros vinculados (separando livros únicos e volumes de saga)
            const linkedBooks = activeBooks.filter(b => b.readingMode === 'shared' && (b.readingPartners || []).includes(p.name));
            const standaloneLinked = linkedBooks.filter(b => !b.seriesName || b.seriesType === 'standalone');
            const seriesVolLinked = linkedBooks.filter(b => b.seriesName && b.seriesType !== 'standalone');
            const linkedBookIds = new Set(linkedBooks.map(b => b.id));
            const availableBooks = activeBooks.filter(b => !linkedBookIds.has(b.id));

            return `
              <article class="series-card">
                <div class="series-header">
                  <div>
                    <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:5px">
                      <span class="badge badge-shared">${icon(isClub ? 'users' : 'user', 12)} ${isClub ? 'Clube do Livro / Grupo' : 'Parceiro(a) de Leitura'}</span>
                      <span class="table-meta">${linkedSeries.length} saga(s) • ${linkedBooks.length} livro(s) no total</span>
                    </div>
                    <h2 style="font-size:1.35rem">${M.escapeHtml(p.name)}</h2>
                    ${p.notes ? `<div class="text-secondary" style="font-size:0.86rem;margin-top:3px">${M.escapeHtml(p.notes)}</div>` : ''}
                  </div>
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                    <button type="button" class="btn btn-secondary btn-xs" data-edit-partner="${M.escapeHtml(p.name)}">
                      ${icon('edit', 12)} Editar
                    </button>
                    <button type="button" class="btn btn-danger btn-xs" data-del-partner="${M.escapeHtml(p.name)}" title="Excluir parceiro/clube">
                      ${icon('trash', 13)}
                    </button>
                  </div>
                </div>

                ${isEditing ? `
                  <form class="series-meta-editor" data-save-partner-form="${M.escapeHtml(p.name)}" style="grid-template-columns:1fr 1fr 1fr auto">
                    <div class="form-group">
                      <label class="form-label">Nome</label>
                      <input class="form-input" name="partnerName" required value="${M.escapeHtml(p.name)}" />
                    </div>
                    <div class="form-group">
                      <label class="form-label">Tipo</label>
                      <select class="form-select" name="partnerType">
                        <option value="person" ${!isClub ? 'selected' : ''}>Pessoa / Amigo(a)</option>
                        <option value="club" ${isClub ? 'selected' : ''}>Clube do Livro / Grupo</option>
                      </select>
                    </div>
                    <div class="form-group">
                      <label class="form-label">Observação</label>
                      <input class="form-input" name="partnerNotes" value="${M.escapeHtml(p.notes)}" />
                    </div>
                    <div style="display:flex;align-items:flex-end">
                      <button type="submit" class="btn btn-primary btn-sm">${icon('check', 14)} Salvar</button>
                    </div>
                  </form>
                ` : ''}

                <!-- Ações rápidas: vincular saga inteira OU livro único/volume -->
                <div style="display:flex;flex-wrap:wrap;gap:10px;padding:12px;border-radius:10px;background:var(--bg-surface-alt);border:1px solid var(--border);margin-bottom:16px">
                  <div style="flex:1;min-width:210px">
                    <label class="form-label" style="display:block;margin-bottom:4px">Vincular saga inteira com ${M.escapeHtml(p.name)}</label>
                    <select class="form-select" style="width:100%;font-size:0.83rem" data-link-partner-series="${M.escapeHtml(p.name)}" ${availableSeries.length === 0 ? 'disabled' : ''}>
                      <option value="">${availableSeries.length === 0 ? 'Todas as sagas já estão vinculadas' : '+ Escolher saga inteira...'}</option>
                      ${availableSeries.map(g => `<option value="${M.escapeHtml(g.key)}">${M.escapeHtml(g.name)} (${g.author || ''})</option>`).join('')}
                    </select>
                  </div>
                  <div style="flex:1;min-width:210px">
                    <label class="form-label" style="display:block;margin-bottom:4px">Vincular livro único ou volume específico</label>
                    <button type="button" class="btn btn-secondary btn-sm" style="width:100%;justify-content:center" data-open-partner-book-picker="${M.escapeHtml(p.name)}" ${availableBooks.length === 0 ? 'disabled' : ''}>
                      ${icon('plus', 14)} ${availableBooks.length === 0 ? 'Todos os livros já estão vinculados' : 'Buscar e vincular livro...'}
                    </button>
                  </div>
                </div>

                <!-- Sagas Compartilhadas -->
                <div style="margin-bottom:14px">
                  <div class="detail-field-label" style="margin-bottom:8px">${icon('layers', 12)} Sagas em conjunto (${linkedSeries.length})</div>
                  ${linkedSeries.length === 0 ? `<p class="text-muted" style="font-size:0.83rem;margin:0">Nenhuma saga vinculada ainda.</p>` : `
                    <div style="display:flex;flex-wrap:wrap;gap:8px">
                      ${linkedSeries.map(g => `
                        <div class="partner-linked-pill">
                          <span><strong>${M.escapeHtml(g.name)}</strong> (${g.readCount}/${g.expectedTotal} lidos)</span>
                          <button type="button" class="icon-btn" style="width:22px;height:22px" title="Desvincular saga inteira" data-unlink-partner-series="${M.escapeHtml(p.name)}||${M.escapeHtml(g.key)}">${icon('x', 11)}</button>
                        </div>
                      `).join('')}
                    </div>
                  `}
                </div>

                <!-- Livros Únicos e Volumes Vinculados -->
                <div>
                  <div class="detail-field-label" style="margin-bottom:8px">${icon('book', 12)} Livros únicos (${standaloneLinked.length}) e volumes de saga (${seriesVolLinked.length})</div>
                  ${linkedBooks.length === 0 ? `<p class="text-muted" style="font-size:0.83rem;margin:0">Nenhum livro vinculado ainda.</p>` : `
                    <div class="series-slots">
                      ${linkedBooks.map(b => `
                        <div class="volume-slot" data-open-book="${b.id}" style="border-top:4px solid ${b.spineColor}">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                            <span class="badge badge-${b.status}">${M.getStatusMeta(b.status).shortLabel}</span>
                            <button type="button" class="icon-btn" style="width:24px;height:24px" title="Remover ${M.escapeHtml(p.name)} deste livro" data-unlink-partner-book="${M.escapeHtml(p.name)}||${b.id}">${icon('x', 12)}</button>
                          </div>
                          <div style="font-family:var(--font-serif);font-weight:700;font-size:0.94rem">${M.escapeHtml(b.title)}</div>
                          <div class="table-meta">${b.seriesName ? `${M.escapeHtml(b.seriesName)}${b.volumeNumber !== null ? ` #${b.volumeNumber}` : ''}` : 'Volume único'} • ${M.escapeHtml(b.author)}</div>
                        </div>
                      `).join('')}
                    </div>
                  `}
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    `;
  }

  function renderSeriesAuthorsTab(authors) {
    return `
      <div style="display:flex;justify-content:flex-end;margin-bottom:14px">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-go-authors-gallery">
          ${icon('users', 15)} Abrir Galeria Completa de Autores ${icon('arrowRight', 14)}
        </button>
      </div>
      <div class="series-list">
        ${authors.map(a => `
          <article class="series-card">
            <div class="series-header" style="margin-bottom:10px">
              <div>
                <h2 style="font-size:1.2rem">${M.escapeHtml(a.name)}</h2>
                <div class="text-secondary" style="font-size:0.84rem">${a.total} no acervo • ${a.read} lido(s) • ${a.unread} falta(m) ler</div>
              </div>
              <span class="badge badge-read">${a.readPct}% lido</span>
            </div>
            <div class="series-slots">
              ${a.books.map(b => `
                <div class="volume-slot" data-open-book="${b.id}" style="border-top:4px solid ${b.spineColor}">
                  <span class="badge badge-${b.status}" style="align-self:flex-start">${M.getStatusMeta(b.status).shortLabel}</span>
                  <div style="font-family:var(--font-serif);font-weight:700;font-size:0.95rem">${M.escapeHtml(b.title)}</div>
                  <div class="table-meta">${M.escapeHtml(b.genre)}</div>
                </div>
              `).join('')}
            </div>
          </article>
        `).join('')}
      </div>
    `;
  }

  // ==========================================================
  // 1B. QUERO LER EM ALGUM MOMENTO (Separado da Wishlist de Compras)
  // ==========================================================
  function renderSomeday(container, state, actions) {
    const somedayBooks = state.books
      .filter(b => b.status === 'someday')
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const authors = [...new Set(somedayBooks.map(b => (b.author || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const genres = [...new Set(somedayBooks.map(b => (b.genre || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const seriesList = [...new Set(somedayBooks.map(b => (b.seriesName || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const getFilteredSomeday = () => {
      const q = somedayQuery.trim().toLowerCase();
      let res = somedayBooks.filter(b => {
        const prio = b.somedayPriority || 'someday';
        if (somedayPriorityFilter !== 'all' && prio !== somedayPriorityFilter) return false;
        if (somedayAuthorFilter !== 'all' && (b.author || '').trim().toLowerCase() !== somedayAuthorFilter) return false;
        if (somedayGenreFilter !== 'all' && (b.genre || '').trim() !== somedayGenreFilter) return false;
        if (somedaySeriesFilter !== 'all') {
          if (somedaySeriesFilter === '__standalone__' && b.seriesName) return false;
          if (somedaySeriesFilter !== '__standalone__' && (b.seriesName || '').trim() !== somedaySeriesFilter) return false;
        }
        if (q) {
          const hay = [b.title, b.author, b.genre, b.seriesName, b.publisher, b.notes].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      if (somedaySort === 'title') {
        res = [...res].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
      } else if (somedaySort === 'author') {
        res = [...res].sort((a, b) => (a.author || '').localeCompare(b.author || '', 'pt-BR') || (a.title || '').localeCompare(b.title || '', 'pt-BR'));
      } else if (somedaySort === 'pages_asc') {
        res = [...res].sort((a, b) => (Number(a.pages) || 999999) - (Number(b.pages) || 999999));
      } else if (somedaySort === 'pages_desc') {
        res = [...res].sort((a, b) => (Number(b.pages) || 0) - (Number(a.pages) || 0));
      }
      return res;
    };

    const getSomedayActiveCount = () => [
      somedayQuery.trim(),
      somedayPriorityFilter !== 'all',
      somedayAuthorFilter !== 'all',
      somedayGenreFilter !== 'all',
      somedaySeriesFilter !== 'all',
      somedaySort !== 'recent'
    ].filter(Boolean).length;

    const renderSingleSomedayCard = b => {
      const fg = M.getContrastText(b.spineColor);
      const fmt = M.getFormatMeta(b.wishlistDesiredFormat || (b.formats && b.formats[0]) || 'physical');
      const curPrio = b.somedayPriority || 'someday';
      return `
        <article class="wish-card">
          <div class="wish-card-top">
            <div class="card-cover-thumb" style="background:${b.spineColor};color:${fg};cursor:pointer" data-open-book="${b.id}">
              ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" loading="lazy" />` : `<span class="read-placeholder-icon" aria-hidden="true">${icon('bookOpen', 20)}</span>`}
            </div>
            <div style="flex:1;min-width:0">
              <div class="card-title" style="cursor:pointer" data-open-book="${b.id}">${M.escapeHtml(b.title)}</div>
              <div class="card-author">${M.escapeHtml(b.author)}</div>
              <div class="table-meta" style="margin-top:5px">
                ${M.escapeHtml(b.genre || '—')}${b.pages ? ` • ${b.pages} págs.` : ''} • ${fmt.shortLabel}
              </div>
              ${b.seriesName ? `<div class="table-meta">${icon('layers', 11)} ${M.escapeHtml(b.seriesName)} #${b.volumeNumber || '?'}</div>` : ''}
            </div>
          </div>
          ${b.notes ? `<p style="margin:0;font-size:0.83rem;color:var(--text-secondary)">${M.escapeHtml(b.notes)}</p>` : ''}
          <div class="wish-card-footer" style="flex-wrap:wrap;gap:6px">
            <select class="form-select someday-card-prio-select" data-someday-change-prio="${b.id}" aria-label="Mover para outra estante de Quero Ler">
              ${M.SOMEDAY_PRIORITIES.map(p => `<option value="${p.id}" ${curPrio === p.id ? 'selected' : ''}>${M.escapeHtml(p.label)}</option>`).join('')}
            </select>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-left:auto">
              <button type="button" class="btn btn-secondary btn-xs" data-move-to-wishlist="${b.id}">
                ${icon('heart', 13)} Wishlist
              </button>
              <button type="button" class="btn btn-success btn-xs" data-acquire-id="${b.id}">
                ${icon('check', 13)} Já adquiri!
              </button>
            </div>
          </div>
        </article>
      `;
    };

    const renderSomedayCardsHtml = list => {
      if (somedayBooks.length === 0) {
        return `
          <div class="empty-state">
            ${icon('bookmark', 36)}
            <h3>Sua lista "Quero Ler" está vazia</h3>
            <p>Organize suas futuras leituras em estantes por prazo: o quanto antes, próximo semestre, nesse ano ou em algum momento.</p>
            <button type="button" class="btn btn-primary" id="someday-empty-add">${icon('plus', 15)} Adicionar Livro</button>
          </div>
        `;
      }
      if (list.length === 0) {
        return `
          <div class="empty-state">
            ${icon('search', 34)}
            <h3>Nenhum livro encontrado nesse filtro</h3>
            <p>Tente limpar a busca ou escolher outra estante de prioridade.</p>
          </div>
        `;
      }

      const hasSearchOrAttrFilter = Boolean(
        somedayQuery.trim() ||
        somedayAuthorFilter !== 'all' ||
        somedayGenreFilter !== 'all' ||
        somedaySeriesFilter !== 'all'
      );
      const targetShelves = somedayPriorityFilter === 'all'
        ? M.SOMEDAY_PRIORITIES
        : M.SOMEDAY_PRIORITIES.filter(p => p.id === somedayPriorityFilter);

      return `
        <div class="someday-shelves-stack">
          ${targetShelves.map(prio => {
            const shelfList = list.filter(b => (b.somedayPriority || 'someday') === prio.id);
            if (hasSearchOrAttrFilter && shelfList.length === 0) return '';
            return `
              <section class="someday-shelf-section" data-someday-shelf="${prio.id}" aria-label="Estante ${M.escapeHtml(prio.label)}">
                <div class="someday-shelf-head">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    <span class="someday-shelf-dot" style="background:${prio.color}"></span>
                    <h2 class="someday-shelf-title">${M.escapeHtml(prio.label)}</h2>
                    <span class="split-pill tabular">${shelfList.length} ${shelfList.length === 1 ? 'livro' : 'livros'}</span>
                    ${prio.sendsToTbr ? `<span class="badge badge-autographed">${icon('pin', 11)} Vai p/ Próximas Leituras</span>` : ''}
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                    ${shelfList.length > 0 ? `
                      <button type="button" class="btn btn-secondary btn-xs" data-someday-raffle-prio="${prio.id}" title="Sortear um livro desta estante">
                        ${icon('shuffle', 12)} Sortear
                      </button>
                    ` : ''}
                    <button type="button" class="btn btn-ghost btn-xs" data-someday-add-prio="${prio.id}">
                      ${icon('plus', 12)} Adicionar aqui
                    </button>
                  </div>
                </div>

                ${shelfList.length === 0 ? `
                  <div class="overview-strip-empty">
                    <span>Nenhum livro nesta estante ainda.</span>
                  </div>
                ` : `
                  <div class="wishlist-grid">
                    ${shelfList.map(renderSingleSomedayCard).join('')}
                  </div>
                `}
              </section>
            `;
          }).join('')}
        </div>
      `;
    };

    const filtered = getFilteredSomeday();
    const somedayActiveFilterCount = getSomedayActiveCount();

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Quero Ler</h1>
          <p class="page-subtitle">Livros que você tem interesse em ler em algum momento, sem precisar colocar na lista de compras.</p>
        </div>
        <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap">
          ${somedayBooks.length > 0 ? `
            <button type="button" class="btn btn-secondary" id="someday-raffle-btn">
              ${icon('shuffle', 15)} Sortear do Quero Ler
            </button>
          ` : ''}
          <button type="button" class="btn btn-primary" id="someday-add-btn">
            ${icon('plus', 16)} Adicionar ao Quero Ler
          </button>
        </div>
      </div>

      ${somedayBooks.length > 0 ? `
        <section class="filter-bar" style="margin-bottom:18px">
          <div class="search-row">
            <div class="search-input-wrap">
              <span class="search-icon">${icon('search', 16)}</span>
              <input type="search" class="form-input" id="someday-search-input" placeholder="Buscar por título, autor, saga, gênero ou nota..." value="${M.escapeHtml(somedayQuery)}" />
            </div>
            <label class="select-inline" style="flex-shrink:0">
              <span>Ordenar:</span>
              <select class="form-select" id="someday-sort-select" aria-label="Ordenar Quero Ler">
                <option value="recent" ${somedaySort === 'recent' ? 'selected' : ''}>Mais recentes</option>
                <option value="title" ${somedaySort === 'title' ? 'selected' : ''}>Título (A–Z)</option>
                <option value="author" ${somedaySort === 'author' ? 'selected' : ''}>Autor(a) (A–Z)</option>
                <option value="pages_asc" ${somedaySort === 'pages_asc' ? 'selected' : ''}>Mais curtos</option>
                <option value="pages_desc" ${somedaySort === 'pages_desc' ? 'selected' : ''}>Mais longos</option>
              </select>
            </label>
          </div>
          <div class="filters-grid">
            <select class="form-select" id="someday-flt-author" aria-label="Filtrar por autor">
              <option value="all">Autor(a): Todos</option>
              ${authors.map(a => `<option value="${M.escapeHtml(a.toLowerCase())}" ${somedayAuthorFilter === a.toLowerCase() ? 'selected' : ''}>${M.escapeHtml(a)}</option>`).join('')}
            </select>
            <select class="form-select" id="someday-flt-genre" aria-label="Filtrar por gênero">
              <option value="all">Gênero: Todos</option>
              ${genres.map(g => `<option value="${M.escapeHtml(g)}" ${somedayGenreFilter === g ? 'selected' : ''}>${M.escapeHtml(g)}</option>`).join('')}
            </select>
            <select class="form-select" id="someday-flt-series" aria-label="Filtrar por saga">
              <option value="all">Saga: Todas</option>
              <option value="__standalone__" ${somedaySeriesFilter === '__standalone__' ? 'selected' : ''}>Volume único</option>
              ${seriesList.map(s => `<option value="${M.escapeHtml(s)}" ${somedaySeriesFilter === s ? 'selected' : ''}>${M.escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div class="filter-toggles">
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
              <div class="segmented-group" role="group" aria-label="Filtrar estantes do Quero Ler">
                <button type="button" class="seg-btn ${somedayPriorityFilter === 'all' ? 'active' : ''}" data-someday-prio="all">
                  Todas (${somedayBooks.length})
                </button>
                ${M.SOMEDAY_PRIORITIES.map(p => {
                  const cnt = somedayBooks.filter(b => (b.somedayPriority || 'someday') === p.id).length;
                  return `<button type="button" class="seg-btn ${somedayPriorityFilter === p.id ? 'active' : ''}" data-someday-prio="${p.id}">${M.escapeHtml(p.shortLabel)} (${cnt})</button>`;
                }).join('')}
              </div>
              <span id="someday-clear-slot">
                ${somedayActiveFilterCount > 0 ? `<button type="button" class="btn btn-ghost btn-xs" id="someday-flt-clear">${icon('x', 13)} Limpar filtros (${somedayActiveFilterCount})</button>` : ''}
              </span>
            </div>
            <span class="text-muted" id="someday-count-slot" style="font-size:0.83rem">
              Mostrando <strong>${filtered.length}</strong> de ${somedayBooks.length} ${somedayBooks.length === 1 ? 'livro' : 'livros'}
            </span>
          </div>
        </section>
      ` : ''}

      <div id="someday-results-slot">${renderSomedayCardsHtml(filtered)}</div>
    `;

    const bindSomedayCards = scopeEl => {
      if (!scopeEl) return;
      const emptyAddBtn = scopeEl.querySelector('#someday-empty-add');
      if (emptyAddBtn) emptyAddBtn.addEventListener('click', () => actions.openAddBook({ status: 'someday' }));
      scopeEl.querySelectorAll('[data-open-book]').forEach(el => {
        el.addEventListener('click', () => actions.openBookDetail(el.dataset.openBook));
      });
      scopeEl.querySelectorAll('[data-move-to-wishlist]').forEach(btn => {
        btn.addEventListener('click', () => actions.moveSomedayToWishlist(btn.dataset.moveToWishlist));
      });
      scopeEl.querySelectorAll('[data-acquire-id]').forEach(btn => {
        btn.addEventListener('click', () => actions.acquireWishlistBook(btn.dataset.acquireId));
      });
      scopeEl.querySelectorAll('[data-someday-raffle-prio]').forEach(btn => {
        btn.addEventListener('click', () => {
          actions.openRaffleModal({
            source: 'someday',
            somedayPriority: btn.dataset.somedayRafflePrio
          });
        });
      });
      scopeEl.querySelectorAll('[data-someday-add-prio]').forEach(btn => {
        btn.addEventListener('click', () => actions.openAddBook({ status: 'someday', somedayPriority: btn.dataset.somedayAddPrio }));
      });
      scopeEl.querySelectorAll('[data-someday-change-prio]').forEach(sel => {
        sel.addEventListener('change', () => {
          actions.updateBook(sel.dataset.somedayChangePrio, { somedayPriority: sel.value }, false);
        });
      });
    };

    const bindSomedayClear = () => {
      const sdClearBtn = container.querySelector('#someday-flt-clear');
      if (sdClearBtn) {
        sdClearBtn.addEventListener('click', () => {
          somedayQuery = '';
          somedayPriorityFilter = 'all';
          somedayAuthorFilter = 'all';
          somedayGenreFilter = 'all';
          somedaySeriesFilter = 'all';
          somedaySort = 'recent';
          renderSomeday(container, state, actions);
        });
      }
    };

    const refreshSomedayOnly = () => {
      const slot = container.querySelector('#someday-results-slot');
      if (!slot) return;
      const nextList = getFilteredSomeday();
      const nextCnt = getSomedayActiveCount();
      slot.innerHTML = renderSomedayCardsHtml(nextList);
      bindSomedayCards(slot);
      const cntEl = container.querySelector('#someday-count-slot');
      if (cntEl) cntEl.innerHTML = `Mostrando <strong>${nextList.length}</strong> de ${somedayBooks.length} ${somedayBooks.length === 1 ? 'livro' : 'livros'}`;
      const clrEl = container.querySelector('#someday-clear-slot');
      if (clrEl) {
        clrEl.innerHTML = nextCnt > 0 ? `<button type="button" class="btn btn-ghost btn-xs" id="someday-flt-clear">${icon('x', 13)} Limpar filtros (${nextCnt})</button>` : '<span></span>';
        bindSomedayClear();
      }
    };

    const addBtn = container.querySelector('#someday-add-btn');
    if (addBtn) addBtn.addEventListener('click', () => actions.openAddBook({ status: 'someday' }));

    const sdRaffleBtn = container.querySelector('#someday-raffle-btn');
    if (sdRaffleBtn) {
      sdRaffleBtn.addEventListener('click', () => {
        actions.openRaffleModal({
          source: 'someday',
          somedayPriority: somedayPriorityFilter !== 'all' ? somedayPriorityFilter : 'all',
          author: somedayAuthorFilter !== 'all' ? somedayAuthorFilter : 'all',
          genre: somedayGenreFilter !== 'all' ? somedayGenreFilter : 'all',
          series: somedaySeriesFilter !== 'all' ? somedaySeriesFilter : 'all'
        });
      });
    }

    container.querySelectorAll('[data-someday-prio]').forEach(btn => {
      btn.addEventListener('click', () => {
        somedayPriorityFilter = btn.dataset.somedayPrio;
        renderSomeday(container, state, actions);
      });
    });

    const searchInp = container.querySelector('#someday-search-input');
    if (searchInp) {
      searchInp.addEventListener('input', () => {
        somedayQuery = searchInp.value;
        refreshSomedayOnly();
      });
    }

    const sdBindSel = (id, setter) => {
      const el = container.querySelector(id);
      if (el) el.addEventListener('change', () => { setter(el.value); refreshSomedayOnly(); });
    };
    sdBindSel('#someday-sort-select', v => { somedaySort = v; });
    sdBindSel('#someday-flt-author', v => { somedayAuthorFilter = v; });
    sdBindSel('#someday-flt-genre', v => { somedayGenreFilter = v; });
    sdBindSel('#someday-flt-series', v => { somedaySeriesFilter = v; });

    bindSomedayClear();
    bindSomedayCards(container.querySelector('#someday-results-slot'));
  }

  return {
    setSeriesSubTab,
    renderWishlistAndStale,
    renderSomeday,
    renderUpcoming,
    renderRaffle,
    renderSeries
  };
})();
