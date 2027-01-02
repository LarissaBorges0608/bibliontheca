/* ============================================================
   BIBLIONTHECA — Aba "Estantes Personalizadas"
   Visualização dedicada de prateleiras livres (Modo Capas Limpas & Modo Lombadas)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewShelves = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  let activeShelfFilter = 'all'; // 'all' | shelfId
  let showCreateForm = false;
  let editingShelfId = null;
  let openPickerShelfId = null;
  let pickerSearchQuery = '';
  let pickerFilterMode = 'all'; // 'all' | 'selected' | 'unread' | 'read' | 'someday'
  let pickerVisibleLimit = 60;

  const QUICK_SUGGESTIONS = [
    { name: 'Para ler nas férias', description: 'Leituras leves e envolventes para descansar' },
    { name: 'Clássicos para reler', description: 'Obras marcantes que merecem uma nova leitura' },
    { name: 'Favoritos da vida', description: 'Os títulos mais especiais da minha jornada' },
    { name: 'Emprestáveis', description: 'Exemplares que indico e empresto sem medo' }
  ];

  function getSpineWidth(book, realProportion) {
    if (!realProportion) return 44;
    const pages = Number(book.pages) || 280;
    return Math.max(28, Math.min(74, Math.round(20 + pages * 0.072)));
  }

  function getAvailableShelfWidth(container) {
    const isMobile = window.innerWidth <= 640;
    const horizontalChrome = isMobile ? (12 + 24 + 44) : (20 + 52 + 52);
    let innerW = 0;
    if (container && container.clientWidth > 0) {
      let padX = 0;
      if (window.getComputedStyle) {
        const cs = window.getComputedStyle(container);
        padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      }
      innerW = container.clientWidth - padX;
    } else {
      const sidebarW = window.innerWidth > 900 ? 250 : 0;
      innerW = Math.max(300, window.innerWidth - sidebarW - (isMobile ? 24 : 64));
    }
    return Math.max(220, Math.floor(innerW - horizontalChrome));
  }

  function packSpinesIntoRows(books, realProportion, container) {
    if (!books || books.length === 0) return [];
    const availableW = getAvailableShelfWidth(container);
    const gap = 7;
    const rows = [];
    let currentRow = [];
    let usedW = 0;
    books.forEach(book => {
      const itemW = getSpineWidth(book, realProportion);
      const needed = currentRow.length === 0 ? itemW : (gap + itemW);
      if (currentRow.length > 0 && usedW + needed > availableW) {
        rows.push(currentRow);
        currentRow = [book];
        usedW = itemW;
      } else {
        currentRow.push(book);
        usedW += needed;
      }
    });
    if (currentRow.length > 0) rows.push(currentRow);
    return rows;
  }

  function renderSpineItem(book, realProportion) {
    const bg = book.spineColor || '#5c3b28';
    const fg = M.getContrastText(bg);
    const pages = Number(book.pages) || 280;
    const width = getSpineWidth(book, realProportion);
    let height = 188;
    if (realProportion) {
      const hash = (book.title || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
      height = 172 + ((hash + Math.round(pages / 14)) % 34);
    }
    const statusMeta = M.getStatusMeta(book.status);
    const fmtDots = [];
    if (M.hasFormatGroup(book, 'physical')) fmtDots.push(`<span class="spine-fmt-dot" title="Físico">${icon('book', 10)}</span>`);
    if (M.hasFormatGroup(book, 'digital')) fmtDots.push(`<span class="spine-fmt-dot" title="eBook">${icon('tablet', 10)}</span>`);
    if (M.hasFormatGroup(book, 'audio')) fmtDots.push(`<span class="spine-fmt-dot" title="Audiolivro">${icon('headphones', 10)}</span>`);

    return `
      <div class="book-spine ${realProportion ? 'spine-real-prop' : ''}"
           data-open-book="${book.id}"
           style="background:${bg}; color:${fg}; width:${width}px; height:${height}px;"
           title="${M.escapeHtml(book.title)} — ${M.escapeHtml(book.author)} (${statusMeta.shortLabel}${book.pages ? ` • ${book.pages} págs.` : ''})">
        <div class="spine-top-marks">
          ${book.favorite ? `<span class="spine-seal-gold" title="Favoritado">${icon('heartFilled', 11)}</span>` : ''}
          ${book.autographed ? `<span class="spine-seal-gold" title="Autografado">${icon('feather', 10)}</span>` : ''}
          ${Number(book.rating) >= 5 ? `<span class="spine-seal-gold" title="5 estrelas">${icon('starFilled', 9)}</span>` : ''}
          <span class="spine-status-dot" style="background:${statusMeta.color}" title="${statusMeta.shortLabel}"></span>
        </div>
        <div class="spine-title-wrap">
          <span class="spine-title">${M.escapeHtml(book.title)}</span>
          <span class="spine-author">${M.escapeHtml(book.author)}</span>
        </div>
        <div class="spine-format-icons">${fmtDots.join('')}</div>
      </div>
    `;
  }

  function renderGoldStarsMini(rating) {
    const r = Number(rating) || 0;
    if (r <= 0) return '';
    let html = '<span class="read-gold-stars" style="font-size:0.74rem">';
    for (let i = 1; i <= 5; i++) {
      if (r >= i) html += `<span class="star-on">${icon('starFilled', 11)}</span>`;
      else if (r >= i - 0.5) html += `<span class="star-on">${icon('starHalf', 11)}</span>`;
      else html += `<span class="star-off">${icon('star', 11)}</span>`;
    }
    html += '</span>';
    return html;
  }

  function render(container, state, actions) {
    const activeBooks = (state.books || []).filter(b => !M.isFormer(b));
    const bookById = new Map(activeBooks.map(b => [b.id, b]));
    const shelves = Array.isArray(state.customShelves) ? state.customShelves : [];
    const viewMode = state.prefs && state.prefs.customShelvesViewMode === 'spine' ? 'spine' : 'cover';
    const realProportion = !(state.prefs && state.prefs.realSpineProportion === false);

    if (activeShelfFilter !== 'all' && !shelves.some(s => s.id === activeShelfFilter)) {
      activeShelfFilter = 'all';
    }

    const visibleShelves = activeShelfFilter === 'all'
      ? shelves
      : shelves.filter(s => s.id === activeShelfFilter);

    const organizedIds = new Set();
    shelves.forEach(sh => {
      (sh.bookIds || []).forEach(id => {
        if (bookById.has(id)) organizedIds.add(id);
      });
    });

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Estantes Personalizadas</h1>
          <p class="page-subtitle">
            ${shelves.length} ${shelves.length === 1 ? 'estante criada' : 'estantes criadas'} • ${organizedIds.size} ${organizedIds.size === 1 ? 'livro organizado' : 'livros organizados'} em agrupamentos livres.
          </p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="btn-shelves-toggle-new">
            ${icon(showCreateForm ? 'x' : 'plus', 16)} ${showCreateForm ? 'Fechar' : 'Nova Estante'}
          </button>
        </div>
      </div>

      ${showCreateForm ? `
        <form class="panel custom-shelf-create-panel" id="shelves-create-form">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
            <h2 style="font-size:1.08rem;margin:0;display:inline-flex;align-items:center;gap:7px">
              ${icon('bookmark', 16)} Criar Nova Estante Personalizada
            </h2>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="cs-page-name">Nome da estante *</label>
              <input type="text" class="form-input" id="cs-page-name" name="name" placeholder="Ex.: Para ler nas férias, Clássicos para reler..." maxlength="60" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="cs-page-desc">Descrição curta (opcional)</label>
              <input type="text" class="form-input" id="cs-page-desc" name="description" placeholder="Ex.: Leituras leves e especiais" maxlength="120" />
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-shelves-cancel-new">Cancelar</button>
            <button type="submit" class="btn btn-primary btn-sm">${icon('check', 14)} Criar Estante</button>
          </div>
        </form>
      ` : ''}

      ${shelves.length === 0 ? `
        <section class="empty-state custom-shelves-empty">
          ${icon('bookmark', 36)}
          <h3>Crie suas Estantes Personalizadas</h3>
          <p>Organize livros em agrupamentos livres independentes das Sagas & Coleções — um mesmo livro pode aparecer em várias estantes.</p>
          <div class="custom-shelf-suggestions">
            ${QUICK_SUGGESTIONS.map((sug, idx) => `
              <button type="button" class="toggle-chip" data-quick-create-shelf="${idx}">
                ${icon('plus', 12)} ${M.escapeHtml(sug.name)}
              </button>
            `).join('')}
          </div>
          <div style="margin-top:14px">
            <button type="button" class="btn btn-primary" id="btn-shelves-empty-new">
              ${icon('plus', 15)} Criar Estante Personalizada
            </button>
          </div>
        </section>
      ` : `
        <section class="shelf-toolbar" aria-label="Filtros e visualização das estantes personalizadas">
          <div class="custom-shelves-filter-pills">
            <button type="button" class="toggle-chip ${activeShelfFilter === 'all' ? 'active' : ''}" data-shelf-filter="all">
              Todas (${shelves.length})
            </button>
            ${shelves.map(sh => {
              const cnt = (sh.bookIds || []).filter(id => bookById.has(id)).length;
              return `
                <button type="button" class="toggle-chip ${activeShelfFilter === sh.id ? 'active' : ''}" data-shelf-filter="${sh.id}">
                  ${M.escapeHtml(sh.name)} <span class="tabular" style="opacity:0.75">(${cnt})</span>
                </button>
              `;
            }).join('')}
          </div>

          <div class="shelf-controls-right">
            <div class="segmented-group" role="group" aria-label="Modo de visualização das estantes">
              <button type="button" class="seg-btn ${viewMode === 'cover' ? 'active' : ''}" data-shelves-view="cover" title="Exibir capas limpas">
                ${icon('grid', 15)} Capas
              </button>
              <button type="button" class="seg-btn ${viewMode === 'spine' ? 'active' : ''}" data-shelves-view="spine" title="Exibir estante em lombadas">
                ${icon('spineMode', 15)} Lombadas
              </button>
            </div>
            ${viewMode === 'spine' ? `
              <button type="button" class="toggle-chip ${realProportion ? 'active' : ''}" id="btn-shelves-real-prop" title="Ajustar largura das lombadas pelas páginas">
                ${icon('sliders', 14)} Proporção real
              </button>
            ` : ''}
          </div>
        </section>

        <div class="custom-shelves-list">
          ${visibleShelves.map(sh => {
            const shelfBooks = (sh.bookIds || []).map(id => bookById.get(id)).filter(Boolean);
            const shelfBookSet = new Set(shelfBooks.map(b => b.id));
            const isEditing = editingShelfId === sh.id;
            const isPickerOpen = openPickerShelfId === sh.id;

            const pickerMatches = isPickerOpen
              ? activeBooks
                .filter(b => {
                  if (pickerFilterMode === 'selected' && !shelfBookSet.has(b.id)) return false;
                  if (pickerFilterMode === 'unread' && b.status !== 'unread') return false;
                  if (pickerFilterMode === 'read' && b.status !== 'read') return false;
                  if (pickerFilterMode === 'someday' && b.status !== 'someday') return false;
                  if (!pickerSearchQuery.trim()) return true;
                  const q = pickerSearchQuery.trim().toLowerCase();
                  return (b.title || '').toLowerCase().includes(q) || (b.author || '').toLowerCase().includes(q) || (b.seriesName || '').toLowerCase().includes(q);
                })
                .sort((a, b) => {
                  const ia = shelfBookSet.has(a.id) ? 0 : 1;
                  const ib = shelfBookSet.has(b.id) ? 0 : 1;
                  if (ia !== ib) return ia - ib;
                  return (a.title || '').localeCompare(b.title || '', 'pt-BR');
                })
              : [];
            const pickerCandidates = pickerMatches.slice(0, pickerVisibleLimit);
            const pickerHasMore = pickerMatches.length > pickerCandidates.length;

            const spineRows = viewMode === 'spine' && shelfBooks.length > 0
              ? packSpinesIntoRows(shelfBooks, realProportion, container)
              : [];

            return `
              <section class="custom-shelf-panel" data-custom-shelf-id="${sh.id}">
                <div class="custom-shelf-panel-head">
                  ${isEditing ? `
                    <form class="custom-shelf-inline-edit" data-cs-edit-form="${sh.id}">
                      <input type="text" class="form-input" name="name" value="${M.escapeHtml(sh.name)}" maxlength="60" required />
                      <input type="text" class="form-input" name="description" value="${M.escapeHtml(sh.description || '')}" placeholder="Descrição curta (opcional)" maxlength="120" />
                      <div style="display:flex;gap:6px">
                        <button type="submit" class="btn btn-primary btn-xs">${icon('check', 12)} Salvar</button>
                        <button type="button" class="btn btn-ghost btn-xs" data-cs-edit-cancel>Cancelar</button>
                      </div>
                    </form>
                  ` : `
                    <div style="min-width:0;flex:1">
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                        <h2 class="custom-shelf-title">${M.escapeHtml(sh.name)}</h2>
                        <span class="split-pill tabular">${shelfBooks.length} ${shelfBooks.length === 1 ? 'livro' : 'livros'}</span>
                      </div>
                      ${sh.description ? `<p class="table-meta" style="margin:3px 0 0">${M.escapeHtml(sh.description)}</p>` : ''}
                    </div>

                    <div class="custom-shelf-head-actions">
                      ${shelfBooks.length > 0 ? `
                        <button type="button" class="btn btn-secondary btn-xs" data-cs-raffle="${sh.id}" title="Sortear um livro desta estante">
                          ${icon('shuffle', 12)} Sortear
                        </button>
                      ` : ''}
                      <button type="button" class="btn btn-secondary btn-xs" data-cs-picker-toggle="${sh.id}">
                        ${icon(isPickerOpen ? 'x' : 'plus', 12)} ${isPickerOpen ? 'Fechar lista' : 'Adicionar livros'}
                      </button>
                      <button type="button" class="btn btn-ghost btn-xs" data-cs-open-cat="${sh.id}" title="Ver esta estante no Catálogo">
                        ${icon('table', 13)} Catálogo
                      </button>
                      <button type="button" class="btn btn-ghost btn-xs" data-cs-inline-edit="${sh.id}" title="Renomear estante" aria-label="Renomear estante">
                        ${icon('edit', 13)}
                      </button>
                      <button type="button" class="btn btn-ghost btn-xs" data-cs-inline-del="${sh.id}" title="Excluir estante" aria-label="Excluir estante" style="color:var(--danger)">
                        ${icon('trash', 13)}
                      </button>
                    </div>
                  `}
                </div>

                ${isPickerOpen ? `
                  <div class="book-picker-panel" data-cs-picker-panel="${sh.id}">
                    <div class="book-picker-toolbar">
                      <div class="search-input-wrap" style="flex:1;min-width:200px">
                        <span class="search-icon">${icon('search', 14)}</span>
                        <input type="search" class="form-input" id="cs-picker-search" placeholder="Buscar por título, autor ou saga..." value="${M.escapeHtml(pickerSearchQuery)}" />
                      </div>
                      <div class="book-picker-filters" role="group" aria-label="Filtrar lista de livros">
                        <button type="button" class="toggle-chip ${pickerFilterMode === 'all' ? 'active' : ''}" data-cs-picker-flt="all">Todos (${activeBooks.length})</button>
                        <button type="button" class="toggle-chip ${pickerFilterMode === 'selected' ? 'active' : ''}" data-cs-picker-flt="selected">Nesta estante (${shelfBooks.length})</button>
                        <button type="button" class="toggle-chip ${pickerFilterMode === 'unread' ? 'active' : ''}" data-cs-picker-flt="unread">Não lidos</button>
                        <button type="button" class="toggle-chip ${pickerFilterMode === 'read' ? 'active' : ''}" data-cs-picker-flt="read">Lidos</button>
                        <button type="button" class="toggle-chip ${pickerFilterMode === 'someday' ? 'active' : ''}" data-cs-picker-flt="someday">Quero ler</button>
                      </div>
                    </div>

                    ${pickerCandidates.length === 0 ? `
                      <div class="book-picker-empty">Nenhum livro encontrado para este filtro.</div>
                    ` : `
                      <div class="book-picker-grid" id="cs-picker-scroll-box">
                        ${pickerCandidates.map(b => {
                          const inShelf = shelfBookSet.has(b.id);
                          const st = M.getStatusMeta(b.status);
                          const bg = b.spineColor || '#4a3a2c';
                          const fg = M.getContrastText(bg);
                          return `
                            <button type="button" class="book-picker-item ${inShelf ? 'is-selected' : ''}" data-cs-toggle-book="${sh.id}|${b.id}">
                              <span class="book-picker-check ${inShelf ? 'is-checked' : ''}" aria-hidden="true">
                                ${inShelf ? icon('check', 12) : ''}
                              </span>
                              <span class="book-picker-thumb" style="background:${bg};color:${fg}">
                                ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" loading="lazy" />` : icon('bookOpen', 13)}
                              </span>
                              <span class="book-picker-info">
                                <span class="book-picker-title" title="${M.escapeHtml(b.title)}">${M.escapeHtml(b.title)}</span>
                                <span class="book-picker-sub">${M.escapeHtml(b.author || 'Autor não inf.')} • ${M.escapeHtml(st.shortLabel)}</span>
                              </span>
                            </button>
                          `;
                        }).join('')}
                      </div>
                      <div class="book-picker-foot">
                        <span class="table-meta tabular">Mostrando <strong>${pickerCandidates.length}</strong> de ${pickerMatches.length} ${pickerMatches.length === 1 ? 'livro' : 'livros'}</span>
                        ${pickerHasMore ? `
                          <button type="button" class="btn btn-secondary btn-xs" id="btn-cs-picker-more">
                            ${icon('plus', 12)} Mostrar mais (${Math.min(60, pickerMatches.length - pickerCandidates.length)})
                          </button>
                        ` : ''}
                      </div>
                    `}
                  </div>
                ` : ''}

                ${shelfBooks.length === 0 ? `
                  <div class="overview-strip-empty">
                    <span>Esta estante ainda está vazia. Clique em <strong>Adicionar livros</strong> acima ou vincule livros diretamente pela ficha de cada título.</span>
                  </div>
                ` : (viewMode === 'spine' ? `
                  <div class="bookshelf-cabinet custom-shelf-cabinet" aria-label="Lombadas da estante ${M.escapeHtml(sh.name)}">
                    ${spineRows.map(rowBooks => `
                      <div class="bookshelf-row">
                        <div class="bookshelf-books mode-spine">
                          ${rowBooks.map(b => renderSpineItem(b, realProportion)).join('')}
                        </div>
                        <div class="shelf-plank"></div>
                      </div>
                    `).join('')}
                  </div>
                ` : `
                  <div class="read-cover-grid custom-shelf-cover-grid" aria-label="Capas da estante ${M.escapeHtml(sh.name)}">
                    ${shelfBooks.map(b => {
                      const bg = b.spineColor || '#2a211b';
                      const fg = M.getContrastText(bg);
                      return `
                        <article class="read-cover-card custom-shelf-book-card" data-open-book="${b.id}">
                          <div class="read-card-cover ${b.coverUrl ? 'has-cover-img' : 'is-placeholder-cover'}" style="background:${bg};color:${fg}">
                            ${b.coverUrl
                              ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="Capa de ${M.escapeHtml(b.title)}" loading="lazy" />`
                              : `<span class="read-placeholder-icon" aria-hidden="true">${icon('bookOpen', 24)}</span>`}
                          </div>
                          <div class="read-card-meta">
                            <h3 class="read-card-title" title="${M.escapeHtml(b.title)}">${M.escapeHtml(b.title)}</h3>
                            <div class="read-card-author" title="${M.escapeHtml(b.author)}">${M.escapeHtml(b.author || '')}</div>
                            <div class="overview-card-foot">
                              <span class="minimal-seals-group">
                                ${b.favorite ? `<span class="minimal-seal-icon is-fav" title="Favoritado">${icon('heartFilled', 12)}</span>` : ''}
                                ${b.autographed ? `<span class="minimal-seal-icon is-autograph" title="Autografado">${icon('feather', 11)}</span>` : ''}
                                ${Number(b.rating) >= 5 ? `<span class="minimal-seal-icon is-five-star" title="5 estrelas">${icon('starFilled', 10)}</span>` : ''}
                                ${renderGoldStarsMini(b.rating)}
                              </span>
                              <button type="button" class="overview-mini-icon-btn" data-cs-remove-book="${sh.id}|${b.id}" title="Remover desta estante" aria-label="Remover desta estante">
                                ${icon('x', 12)}
                              </button>
                            </div>
                          </div>
                        </article>
                      `;
                    }).join('')}
                  </div>
                `)}
              </section>
            `;
          }).join('')}
        </div>
      `}
    `;

    // Bindings
    const toggleNewBtn = container.querySelector('#btn-shelves-toggle-new');
    if (toggleNewBtn) {
      toggleNewBtn.addEventListener('click', () => {
        showCreateForm = !showCreateForm;
        render(container, state, actions);
        if (showCreateForm) {
          const inp = container.querySelector('#cs-page-name');
          if (inp) inp.focus();
        }
      });
    }

    const emptyNewBtn = container.querySelector('#btn-shelves-empty-new');
    if (emptyNewBtn) {
      emptyNewBtn.addEventListener('click', () => {
        showCreateForm = true;
        render(container, state, actions);
        const inp = container.querySelector('#cs-page-name');
        if (inp) inp.focus();
      });
    }

    const cancelNewBtn = container.querySelector('#btn-shelves-cancel-new');
    if (cancelNewBtn) {
      cancelNewBtn.addEventListener('click', () => {
        showCreateForm = false;
        render(container, state, actions);
      });
    }

    const createForm = container.querySelector('#shelves-create-form');
    if (createForm) {
      createForm.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(createForm);
        const name = String(fd.get('name') || '').trim();
        const desc = String(fd.get('description') || '').trim();
        if (!name) return;
        showCreateForm = false;
        actions.createCustomShelf(name, desc, null);
      });
    }

    container.querySelectorAll('[data-quick-create-shelf]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sug = QUICK_SUGGESTIONS[Number(btn.dataset.quickCreateShelf)];
        if (sug) actions.createCustomShelf(sug.name, sug.description, null);
      });
    });

    container.querySelectorAll('[data-shelf-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeShelfFilter = btn.dataset.shelfFilter;
        render(container, state, actions);
      });
    });

    container.querySelectorAll('[data-shelves-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.updatePrefs({ customShelvesViewMode: btn.dataset.shelvesView });
      });
    });

    const realPropBtn = container.querySelector('#btn-shelves-real-prop');
    if (realPropBtn) {
      realPropBtn.addEventListener('click', () => {
        actions.updatePrefs({ realSpineProportion: !realProportion });
      });
    }

    container.querySelectorAll('[data-cs-picker-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.csPickerToggle;
        openPickerShelfId = openPickerShelfId === sid ? null : sid;
        pickerSearchQuery = '';
        pickerFilterMode = 'all';
        pickerVisibleLimit = 60;
        render(container, state, actions);
        if (openPickerShelfId) {
          const inp = container.querySelector('#cs-picker-search');
          if (inp) inp.focus();
        }
      });
    });

    container.querySelectorAll('[data-cs-picker-flt]').forEach(btn => {
      btn.addEventListener('click', () => {
        pickerFilterMode = btn.dataset.csPickerFlt;
        pickerVisibleLimit = 60;
        render(container, state, actions);
      });
    });

    const moreBtn = container.querySelector('#btn-cs-picker-more');
    if (moreBtn) {
      moreBtn.addEventListener('click', () => {
        const prevScroll = (container.querySelector('#cs-picker-scroll-box') || {}).scrollTop || 0;
        pickerVisibleLimit += 60;
        render(container, state, actions);
        const box = container.querySelector('#cs-picker-scroll-box');
        if (box) box.scrollTop = prevScroll;
      });
    }

    const pickerInp = container.querySelector('#cs-picker-search');
    if (pickerInp) {
      pickerInp.addEventListener('input', () => {
        pickerSearchQuery = pickerInp.value;
        pickerVisibleLimit = 60;
        const pos = pickerInp.selectionStart || pickerSearchQuery.length;
        render(container, state, actions);
        const nextInp = container.querySelector('#cs-picker-search');
        if (nextInp) {
          nextInp.focus();
          try { nextInp.setSelectionRange(pos, pos); } catch { /* ignore */ }
        }
      });
    }

    container.querySelectorAll('[data-cs-toggle-book]').forEach(btn => {
      btn.addEventListener('click', () => {
        const prevScroll = (container.querySelector('#cs-picker-scroll-box') || {}).scrollTop || 0;
        const [sid, bid] = btn.dataset.csToggleBook.split('|');
        actions.toggleBookInCustomShelf(sid, bid, false);
        const box = container.querySelector('#cs-picker-scroll-box');
        if (box) box.scrollTop = prevScroll;
      });
    });

    container.querySelectorAll('[data-cs-remove-book]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const [sid, bid] = btn.dataset.csRemoveBook.split('|');
        actions.toggleBookInCustomShelf(sid, bid, false);
      });
    });

    container.querySelectorAll('[data-cs-inline-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        editingShelfId = btn.dataset.csInlineEdit;
        render(container, state, actions);
        const inp = container.querySelector('.custom-shelf-inline-edit input[name="name"]');
        if (inp) { inp.focus(); inp.select(); }
      });
    });

    container.querySelectorAll('[data-cs-edit-cancel]').forEach(btn => {
      btn.addEventListener('click', () => {
        editingShelfId = null;
        render(container, state, actions);
      });
    });

    container.querySelectorAll('[data-cs-edit-form]').forEach(form => {
      form.addEventListener('submit', e => {
        e.preventDefault();
        const sid = form.dataset.csEditForm;
        const fd = new FormData(form);
        const name = String(fd.get('name') || '').trim();
        const desc = String(fd.get('description') || '').trim();
        if (!name) return;
        editingShelfId = null;
        actions.renameCustomShelf(sid, name, desc);
      });
    });

    container.querySelectorAll('[data-cs-inline-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.csInlineDel;
        const sh = shelves.find(s => s.id === sid);
        if (!sh) return;
        if (!window.confirm(`Excluir a estante "${sh.name}"? Os livros continuam normalmente na sua biblioteca.`)) return;
        if (editingShelfId === sid) editingShelfId = null;
        if (openPickerShelfId === sid) openPickerShelfId = null;
        actions.deleteCustomShelf(sid);
      });
    });

    container.querySelectorAll('[data-cs-raffle]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.openRaffleModal({
          source: 'custom_shelf',
          customShelf: btn.dataset.csRaffle
        });
      });
    });

    container.querySelectorAll('[data-cs-open-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.openCatalogWithCustomShelf(btn.dataset.csOpenCat);
      });
    });

    container.querySelectorAll('[data-open-book]').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('[data-cs-remove-book]')) return;
        actions.openBookDetail(el.dataset.openBook);
      });
    });
  }

  return { render };
})();
