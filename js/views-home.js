/* ============================================================
   BIBLIOTHECA — Painel Inicial (Resumo do Acervo & Estante Visual Interativa)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewHome = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  let draggedBookId = null;

  function sortOwnedBooks(books, sortBy) {
    const list = [...books];
    switch (sortBy) {
      case 'rainbow':
        return list.sort((a, b) => M.getRainbowSortScore(a.spineColor) - M.getRainbowSortScore(b.spineColor));
      case 'author':
        return list.sort((a, b) => (a.author || '').localeCompare(b.author || '', 'pt-BR'));
      case 'title':
        return list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
      case 'genre':
        return list.sort((a, b) => (a.genre || '').localeCompare(b.genre || '', 'pt-BR') || a.title.localeCompare(b.title, 'pt-BR'));
      case 'series':
        return list.sort((a, b) => {
          const sa = a.seriesName || 'zzzz';
          const sb = b.seriesName || 'zzzz';
          const cmp = sa.localeCompare(sb, 'pt-BR');
          if (cmp !== 0) return cmp;
          return (Number(a.volumeNumber) || 999) - (Number(b.volumeNumber) || 999);
        });
      case 'pages':
        return list.sort((a, b) => (Number(b.pages) || 0) - (Number(a.pages) || 0));
      case 'manual':
      default:
        return list.sort((a, b) => (a.manualOrder ?? 9999) - (b.manualOrder ?? 9999));
    }
  }

  function filterByShelfSubFormat(books, space, subFilter) {
    if (space === 'digital') {
      if (subFilter === 'digital_kindle') return books.filter(b => (b.formats || []).includes('digital_kindle'));
      if (subFilter === 'digital_epub') return books.filter(b => (b.formats || []).includes('digital_epub'));
      if (subFilter === 'digital_pdf') return books.filter(b => (b.formats || []).includes('digital_pdf'));
      if (subFilter === 'audiobook') return books.filter(b => (b.formats || []).includes('audiobook'));
      return books;
    }
    if (subFilter === 'physical_paperback') return books.filter(b => (b.formats || []).includes('physical_paperback'));
    if (subFilter === 'physical_hardcover') return books.filter(b => (b.formats || []).includes('physical_hardcover'));
    if (subFilter === 'physical_box') return books.filter(b => (b.formats || []).includes('physical_box'));
    return books;
  }

  function getFormatMicroBadges(book, isSpine) {
    const fmts = book.formats || [];
    const items = [];
    const hasPhys = fmts.some(f => f.startsWith('physical_'));
    const hasPdf = fmts.includes('digital_pdf');
    const hasEpub = fmts.includes('digital_epub');
    const hasKindle = fmts.includes('digital_kindle');
    const hasAudio = fmts.includes('audiobook');
    const hasOther = fmts.includes('other');

    if (isSpine) {
      if (hasPhys) items.push(`<span class="spine-fmt-dot" title="Físico">${icon('book', 10)}</span>`);
      if (hasPdf) items.push(`<span class="spine-fmt-dot" title="PDF">PDF</span>`);
      if (hasEpub) items.push(`<span class="spine-fmt-dot" title="EPUB">EP</span>`);
      if (hasKindle) items.push(`<span class="spine-fmt-dot" title="Kindle/MOBI">KD</span>`);
      if (hasAudio) items.push(`<span class="spine-fmt-dot" title="Audiolivro">${icon('headphones', 10)}</span>`);
      if (hasOther) items.push(`<span class="spine-fmt-dot" title="${M.escapeHtml(book.customFormat || 'Outro')}">+</span>`);
    } else {
      if (hasPhys) items.push(`<span class="cover-fmt-chip">${icon('book', 10)} Físico</span>`);
      if (hasPdf) items.push(`<span class="cover-fmt-chip">PDF</span>`);
      if (hasEpub) items.push(`<span class="cover-fmt-chip">EPUB</span>`);
      if (hasKindle) items.push(`<span class="cover-fmt-chip">Kindle</span>`);
      if (hasAudio) items.push(`<span class="cover-fmt-chip">${icon('headphones', 10)} Áudio</span>`);
      if (hasOther) items.push(`<span class="cover-fmt-chip">${M.escapeHtml(book.customFormat || 'Outro')}</span>`);
    }
    return items.join('');
  }

  function renderSpineBook(book, realProportion) {
    const bg = book.spineColor || '#92400e';
    const fg = M.getContrastText(bg);
    const pages = Number(book.pages) || 280;
    let width = 44;
    let height = 192;
    if (realProportion) {
      // Proporção real física: livros curtos fininhos (~28px) e calhamaços gordinhos (~74px)
      width = Math.max(28, Math.min(74, Math.round(20 + pages * 0.072)));
      const hash = (book.title || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
      height = 176 + ((hash + Math.round(pages / 14)) % 36);
    }
    const statusMeta = M.getStatusMeta(book.status);

    return `
      <div class="book-spine book-draggable ${realProportion ? 'spine-real-prop' : ''}"
           draggable="true"
           data-book-id="${book.id}"
           style="background:${bg}; color:${fg}; width:${width}px; height:${height}px;"
           title="${M.escapeHtml(book.title)} — ${M.escapeHtml(book.author)} (${statusMeta.shortLabel}${book.pages ? ` • ${book.pages} págs.` : ''})">
        <div class="spine-top-marks">
          ${book.favorite ? `<span style="color:#e2bd4a;filter:drop-shadow(0 1px 1px rgba(0,0,0,0.45))" title="Favoritado da estante">${icon('heartFilled', 11)}</span>` : ''}
          <span class="spine-status-dot" style="background:${statusMeta.color}" title="${statusMeta.shortLabel}"></span>
        </div>
        <div class="spine-title-wrap">
          <span class="spine-title">${M.escapeHtml(book.title)}</span>
          <span class="spine-author">${M.escapeHtml(book.author)}</span>
        </div>
        <div class="spine-format-icons">
          ${getFormatMicroBadges(book, true)}
        </div>
      </div>
    `;
  }

  function renderCoverBook(book) {
    const bg = book.spineColor || '#4f46e5';
    const fg = M.getContrastText(bg);
    const statusMeta = M.getStatusMeta(book.status);
    const hasImg = Boolean(book.coverUrl);

    return `
      <div class="book-cover-item book-draggable"
           draggable="true"
           data-book-id="${book.id}"
           style="background:${bg}; color:${fg};"
           title="${M.escapeHtml(book.title)} — ${M.escapeHtml(book.author)}">
        ${hasImg ? `<img class="book-cover-img" src="${M.escapeHtml(book.coverUrl)}" alt="Capa de ${M.escapeHtml(book.title)}" loading="lazy" />` : '<div class="cover-frame"></div>'}
        <div class="book-cover-art ${hasImg ? 'has-img' : ''}">
          <div class="cover-top-row">
            <span class="cover-status-pill" style="border-left:3px solid ${statusMeta.color}">${statusMeta.shortLabel}</span>
            <button type="button" class="cover-fav-btn ${book.favorite ? 'active' : ''}" data-toggle-fav-id="${book.id}" title="${book.favorite ? 'Remover dos favoritados' : 'Marcar como favoritado'}">
              ${icon(book.favorite ? 'heartFilled' : 'heart', 13)}
            </button>
          </div>
          <div class="cover-title-block">
            ${book.seriesName ? `<div class="cover-series-tag">${M.escapeHtml(book.seriesName)}${book.volumeNumber ? ` #${book.volumeNumber}` : ''}</div>` : ''}
            <div class="cover-title">${M.escapeHtml(book.title)}</div>
            <div class="cover-author">${M.escapeHtml(book.author)}</div>
          </div>
          <div class="cover-bottom-formats">
            ${getFormatMicroBadges(book, false)}
          </div>
        </div>
      </div>
    `;
  }

  function computeShelfChunkSize(viewMode) {
    const w = window.innerWidth;
    if (viewMode === 'cover') {
      if (w >= 1280) return 6;
      if (w >= 960) return 5;
      if (w >= 640) return 4;
      return 2;
    }
    // Spine mode
    if (w >= 1280) return 15;
    if (w >= 960) return 12;
    if (w >= 640) return 9;
    return 6;
  }

  function render(container, state, actions) {
    const owned = state.books.filter(M.isOwned);
    const physicalBooks = owned.filter(M.isPhysicalBook);
    const digitalBooks = owned.filter(M.isDigitalAudioBook);
    const digitalOnlyCount = owned.filter(M.isDigitalOnlyBook).length;
    const dualFormatCount = physicalBooks.filter(M.isDigitalAudioBook).length;

    // Métricas da Estante Física (exclusivos digitais NÃO entram nesta contagem)
    const physTotal = physicalBooks.length;
    const physUnread = physicalBooks.filter(b => b.status === 'unread').length;
    const physUnreadPct = physTotal > 0 ? Math.round((physUnread / physTotal) * 100) : 0;
    const physRead = physicalBooks.filter(b => b.status === 'read').length;
    const physFav = physicalBooks.filter(b => b.favorite).length;

    // Métricas do Acervo Digital (Kindle / eBooks / PDF / Áudio)
    const digTotal = digitalBooks.length;
    const digRead = digitalBooks.filter(b => b.status === 'read').length;
    const digUnread = digitalBooks.filter(b => b.status === 'unread').length;
    const digKindleCount = digitalBooks.filter(b => (b.formats || []).includes('digital_kindle')).length;
    const digEpubCount = digitalBooks.filter(b => (b.formats || []).includes('digital_epub')).length;
    const digPdfCount = digitalBooks.filter(b => (b.formats || []).includes('digital_pdf')).length;
    const digAudioCount = digitalBooks.filter(b => (b.formats || []).includes('audiobook')).length;

    const physPaperbackCount = physicalBooks.filter(b => (b.formats || []).includes('physical_paperback')).length;
    const physHardcoverCount = physicalBooks.filter(b => (b.formats || []).includes('physical_hardcover')).length;
    const physBoxCount = physicalBooks.filter(b => (b.formats || []).includes('physical_box')).length;

    const shelfSpace = state.prefs.shelfSpace === 'digital' ? 'digital' : 'physical';
    const { shelfViewMode, shelfSort, shelfFormatFilter, shelfOnlyFavorites } = state.prefs;
    const realProportion = state.prefs.realSpineProportion !== false;

    const activePool = shelfSpace === 'digital' ? digitalBooks : physicalBooks;
    const activeFavCount = activePool.filter(b => b.favorite).length;
    let filtered = filterByShelfSubFormat(activePool, shelfSpace, shelfFormatFilter);
    if (shelfOnlyFavorites) filtered = filtered.filter(b => b.favorite);
    const ordered = sortOwnedBooks(filtered, shelfSort);

    const perShelf = computeShelfChunkSize(shelfViewMode);
    const rows = [];
    for (let i = 0; i < ordered.length; i += perShelf) {
      rows.push(ordered.slice(i, i + perShelf));
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">${shelfSpace === 'digital' ? 'Acervo Digital' : 'Minha Estante'}</h1>
          <p class="page-subtitle">${shelfSpace === 'digital' ? 'Kindle, eBooks, PDFs e audiolivros.' : 'Sua estante física em exibição visual.'}</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="home-go-raffle">
            ${icon('shuffle', 16)} Sortear Leitura
          </button>
          <button type="button" class="btn btn-primary" id="home-add-book">
            ${icon('plus', 16)} Adicionar Livro
          </button>
        </div>
      </div>

      <!-- Seletor Principal: Estante Física vs Acervo Digital -->
      <div class="space-switcher" role="tablist" aria-label="Espaço da biblioteca">
        <button type="button" role="tab" aria-selected="${shelfSpace === 'physical'}" class="space-tab ${shelfSpace === 'physical' ? 'active' : ''}" data-shelf-space="physical">
          ${icon('book', 16)}
          <span>Estante Física</span>
          <span class="space-tab-count">${physTotal}</span>
        </button>
        <button type="button" role="tab" aria-selected="${shelfSpace === 'digital'}" class="space-tab ${shelfSpace === 'digital' ? 'active' : ''}" data-shelf-space="digital">
          ${icon('tablet', 16)}
          <span>Acervo Digital</span>
          <span class="space-tab-sub">Kindle • eBooks • Áudio</span>
          <span class="space-tab-count">${digTotal}</span>
        </button>
      </div>

      <!-- Cards de Resumo (Estante Física separada do Acervo Digital) -->
      <section class="kpi-grid" aria-label="Resumo do acervo">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Estante Física</span>
            <span class="kpi-icon">${icon('library', 17)}</span>
          </div>
          <div class="kpi-value">${physTotal}</div>
          <div class="kpi-detail">${physTotal === 1 ? 'livro físico' : 'livros físicos'}${dualFormatCount > 0 ? ` • ${dualFormatCount} também digital` : ''}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Não Lidos (Físicos)</span>
            <span class="kpi-icon amber">${icon('bookmark', 17)}</span>
          </div>
          <div class="kpi-value">${physUnread}</div>
          <div class="kpi-detail"><strong>${physUnread} não lidos</strong> — ${physUnreadPct}% da estante física</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Lidos & Favoritados</span>
            <span class="kpi-icon green">${icon('heartFilled', 17)}</span>
          </div>
          <div class="kpi-value">${physRead} <span style="font-size:1.1rem;color:#c9a227;font-family:var(--font-sans);font-weight:700">/ ${physFav} ♥</span></div>
          <div class="kpi-detail">${physRead} lidos • ${physFav} favoritado${physFav === 1 ? '' : 's'} físicos</div>
        </div>

        <div class="kpi-card kpi-card-clickable ${shelfSpace === 'digital' ? 'kpi-card-highlight' : ''}" id="kpi-go-digital" title="Abrir Acervo Digital">
          <div class="kpi-top">
            <span class="kpi-label">Acervo Digital</span>
            <span class="kpi-icon blue">${icon('tablet', 17)}</span>
          </div>
          <div class="kpi-value">${digTotal}</div>
          <div class="kpi-detail">${digRead} lidos • ${digUnread} não lidos${digitalOnlyCount !== digTotal ? ` • ${digitalOnlyCount} só digitais` : ''}</div>
        </div>
      </section>

      <!-- Barra de Controles da Estante -->
      <section class="shelf-toolbar" aria-label="Controles da estante">
        <div class="segmented-group" role="group" aria-label="Filtrar por formato">
          ${shelfSpace === 'physical' ? `
            <button type="button" class="seg-btn ${shelfFormatFilter === 'all' ? 'active' : ''}" data-shelf-fmt="all">
              Todos (${physTotal})
            </button>
            <button type="button" class="seg-btn ${shelfFormatFilter === 'physical_paperback' ? 'active' : ''}" data-shelf-fmt="physical_paperback">
              Capa comum (${physPaperbackCount})
            </button>
            <button type="button" class="seg-btn ${shelfFormatFilter === 'physical_hardcover' ? 'active' : ''}" data-shelf-fmt="physical_hardcover">
              Capa dura (${physHardcoverCount})
            </button>
            <button type="button" class="seg-btn ${shelfFormatFilter === 'physical_box' ? 'active' : ''}" data-shelf-fmt="physical_box">
              Box (${physBoxCount})
            </button>
          ` : `
            <button type="button" class="seg-btn ${shelfFormatFilter === 'all' ? 'active' : ''}" data-shelf-fmt="all">
              Todos (${digTotal})
            </button>
            <button type="button" class="seg-btn ${shelfFormatFilter === 'digital_kindle' ? 'active' : ''}" data-shelf-fmt="digital_kindle">
              ${icon('tablet', 14)} Kindle (${digKindleCount})
            </button>
            <button type="button" class="seg-btn ${shelfFormatFilter === 'digital_epub' ? 'active' : ''}" data-shelf-fmt="digital_epub">
              EPUB (${digEpubCount})
            </button>
            <button type="button" class="seg-btn ${shelfFormatFilter === 'digital_pdf' ? 'active' : ''}" data-shelf-fmt="digital_pdf">
              PDF (${digPdfCount})
            </button>
            <button type="button" class="seg-btn ${shelfFormatFilter === 'audiobook' ? 'active' : ''}" data-shelf-fmt="audiobook">
              ${icon('headphones', 14)} Áudio (${digAudioCount})
            </button>
          `}
        </div>

        <div class="shelf-controls-right">
          <label class="select-inline">
            <span>Ordenar:</span>
            <select class="form-select" id="shelf-sort-select" aria-label="Ordenação da estante">
              <option value="rainbow" ${shelfSort === 'rainbow' ? 'selected' : ''}>Arco-íris (Cor)</option>
              <option value="author" ${shelfSort === 'author' ? 'selected' : ''}>Autor(a)</option>
              <option value="title" ${shelfSort === 'title' ? 'selected' : ''}>Título</option>
              <option value="genre" ${shelfSort === 'genre' ? 'selected' : ''}>Gênero</option>
              <option value="series" ${shelfSort === 'series' ? 'selected' : ''}>Saga / Volume</option>
              <option value="pages" ${shelfSort === 'pages' ? 'selected' : ''}>Tamanho / Páginas</option>
              <option value="manual" ${shelfSort === 'manual' ? 'selected' : ''}>Manual (Arrastar e soltar)</option>
            </select>
          </label>

          <div class="segmented-group" role="group" aria-label="Modo de visualização">
            <button type="button" class="seg-btn ${shelfViewMode === 'spine' ? 'active' : ''}" data-shelf-mode="spine" title="Lombada colorida minimalista">
              ${icon('spineMode', 15)} Lombadas
            </button>
            <button type="button" class="seg-btn ${shelfViewMode === 'cover' ? 'active' : ''}" data-shelf-mode="cover" title="Mostrar capas dos livros">
              ${icon('coverMode', 15)} Capas
            </button>
          </div>

          <button type="button" class="toggle-chip fav-filter-chip ${shelfOnlyFavorites ? 'active' : ''}" id="btn-shelf-only-fav">
            ${icon(shelfOnlyFavorites ? 'heartFilled' : 'heart', 13)} Favoritados (${activeFavCount})
          </button>

          ${shelfViewMode === 'spine' ? `
            <button type="button" class="toggle-chip ${realProportion ? 'active' : ''}" id="btn-real-proportion" title="Ajusta a largura da lombada conforme o número de páginas">
              ${icon('sliders', 14)} Proporção real
            </button>
          ` : ''}
        </div>
      </section>

      <div class="shelf-hint-bar">
        <span><strong>${ordered.length}</strong> ${ordered.length === 1 ? (shelfSpace === 'digital' ? 'título digital' : 'livro físico') : (shelfSpace === 'digital' ? 'títulos digitais' : 'livros físicos')}</span>
        <span class="shelf-hint-chip">
          ${icon('grip', 13)} Arraste para reordenar
        </span>
      </div>

      <!-- Estante Visual Interativa -->
      ${ordered.length === 0 ? `
        <div class="empty-state">
          ${icon(shelfSpace === 'digital' ? 'tablet' : 'library', 36)}
          <h3>${shelfSpace === 'digital' ? 'Nenhum título no Acervo Digital' : 'Nenhum livro na Estante Física'}</h3>
          <p>${shelfSpace === 'digital' ? 'Adicione um livro em Kindle, EPUB, PDF ou audiolivro.' : 'Adicione seu primeiro livro físico ou alterne para o Acervo Digital.'}</p>
          <button type="button" class="btn btn-primary" id="empty-add-book">${icon('plus', 15)} ${shelfSpace === 'digital' ? 'Adicionar Digital' : 'Adicionar Livro'}</button>
        </div>
      ` : `
        <section class="bookshelf-cabinet" aria-label="Estante visual de livros">
          ${rows.map((rowBooks, rIdx) => `
            <div class="bookshelf-row" data-shelf-row="${rIdx}">
              <div class="bookshelf-books ${shelfViewMode === 'cover' ? 'mode-cover' : 'mode-spine'}">
                ${rowBooks.map(b => shelfViewMode === 'cover' ? renderCoverBook(b) : renderSpineBook(b, realProportion)).join('')}
                <div class="shelf-drop-end" data-drop-end-after="${rowBooks[rowBooks.length - 1].id}"></div>
              </div>
              <div class="shelf-plank"></div>
            </div>
          `).join('')}
        </section>
      `}
    `;

    const addDefaults = shelfSpace === 'digital' ? { formats: ['digital_kindle'] } : null;

    // Bind Header Buttons
    const btnAdd = container.querySelector('#home-add-book');
    if (btnAdd) btnAdd.addEventListener('click', () => actions.openAddBook(addDefaults));
    const btnEmptyAdd = container.querySelector('#empty-add-book');
    if (btnEmptyAdd) btnEmptyAdd.addEventListener('click', () => actions.openAddBook(addDefaults));
    const btnRaffle = container.querySelector('#home-go-raffle');
    if (btnRaffle) btnRaffle.addEventListener('click', () => actions.navigate('raffle'));

    // Bind Space Switcher (Estante Física <-> Acervo Digital)
    container.querySelectorAll('[data-shelf-space]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.shelfSpace !== shelfSpace) {
          actions.updatePrefs({ shelfSpace: btn.dataset.shelfSpace, shelfFormatFilter: 'all' });
        }
      });
    });

    const kpiDig = container.querySelector('#kpi-go-digital');
    if (kpiDig) {
      kpiDig.addEventListener('click', () => {
        if (shelfSpace !== 'digital') {
          actions.updatePrefs({ shelfSpace: 'digital', shelfFormatFilter: 'all' });
        }
      });
    }

    // Bind Format Filter Buttons
    container.querySelectorAll('[data-shelf-fmt]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.updatePrefs({ shelfFormatFilter: btn.dataset.shelfFmt });
      });
    });

    // Bind Sort Select
    const sortSel = container.querySelector('#shelf-sort-select');
    if (sortSel) {
      sortSel.addEventListener('change', () => {
        actions.updatePrefs({ shelfSort: sortSel.value });
      });
    }

    // Bind Mode Toggle
    container.querySelectorAll('[data-shelf-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.updatePrefs({ shelfViewMode: btn.dataset.shelfMode });
      });
    });

    // Bind Real Spine Proportion Toggle
    const propBtn = container.querySelector('#btn-real-proportion');
    if (propBtn) {
      propBtn.addEventListener('click', () => {
        actions.updatePrefs({ realSpineProportion: !realProportion });
      });
    }

    // Bind Shelf Favorites Filter
    const shelfFavBtn = container.querySelector('#btn-shelf-only-fav');
    if (shelfFavBtn) {
      shelfFavBtn.addEventListener('click', () => {
        actions.updatePrefs({ shelfOnlyFavorites: !shelfOnlyFavorites });
      });
    }

    // Bind 1-click Favorite toggle on covers
    container.querySelectorAll('[data-toggle-fav-id]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = btn.dataset.toggleFavId;
        const target = state.books.find(b => b.id === id);
        if (target) actions.updateBook(id, { favorite: !target.favorite }, false);
      });
    });

    // Bind Book Click + Drag & Drop
    container.querySelectorAll('.book-draggable').forEach(el => {
      const bookId = el.dataset.bookId;

      el.addEventListener('click', e => {
        if (e.target.closest('[data-toggle-fav-id]')) return;
        actions.openBookDetail(bookId);
      });

      el.addEventListener('dragstart', e => {
        draggedBookId = bookId;
        el.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', bookId);
      });

      el.addEventListener('dragend', () => {
        draggedBookId = null;
        el.classList.remove('dragging');
        container.querySelectorAll('.drag-over').forEach(x => x.classList.remove('drag-over'));
      });

      el.addEventListener('dragover', e => {
        e.preventDefault();
        if (draggedBookId && draggedBookId !== bookId) {
          el.classList.add('drag-over');
        }
      });

      el.addEventListener('dragleave', () => {
        el.classList.remove('drag-over');
      });

      el.addEventListener('drop', e => {
        e.preventDefault();
        el.classList.remove('drag-over');
        const sourceId = draggedBookId || e.dataTransfer.getData('text/plain');
        if (!sourceId || sourceId === bookId) return;
        actions.reorderBooksManual(ordered.map(b => b.id), sourceId, bookId, false);
      });
    });

    // Drop on empty end of shelf
    container.querySelectorAll('.shelf-drop-end').forEach(zone => {
      zone.addEventListener('dragover', e => {
        e.preventDefault();
        if (draggedBookId) zone.classList.add('drag-over');
      });
      zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
      zone.addEventListener('drop', e => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        const sourceId = draggedBookId || e.dataTransfer.getData('text/plain');
        const afterId = zone.dataset.dropEndAfter;
        if (!sourceId || sourceId === afterId) return;
        actions.reorderBooksManual(ordered.map(b => b.id), sourceId, afterId, true);
      });
    });
  }

  return { render };
})();
