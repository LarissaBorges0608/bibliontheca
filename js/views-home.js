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
      case 'read_date_desc':
        return list.sort((a, b) => {
          const da = a.readDate || '';
          const db = b.readDate || '';
          if (da && db) return db.localeCompare(da) || (a.title || '').localeCompare(b.title || '', 'pt-BR');
          if (da) return -1;
          if (db) return 1;
          return (a.title || '').localeCompare(b.title || '', 'pt-BR');
        });
      case 'read_date_asc':
        return list.sort((a, b) => {
          const da = a.readDate || '';
          const db = b.readDate || '';
          if (da && db) return da.localeCompare(db) || (a.title || '').localeCompare(b.title || '', 'pt-BR');
          if (da) return -1;
          if (db) return 1;
          return (a.title || '').localeCompare(b.title || '', 'pt-BR');
        });
      case 'manual':
      default:
        return list.sort((a, b) => (a.manualOrder ?? 9999) - (b.manualOrder ?? 9999));
    }
  }

  function filterByShelfSubFormat(books, space, subFilter) {
    if (space === 'digital') {
      if (subFilter === 'ebook') return books.filter(b => M.hasFormatGroup(b, 'digital'));
      if (subFilter === 'audiobook') return books.filter(b => M.hasFormatGroup(b, 'audio'));
      return books;
    }
    return books;
  }

  function getFormatMicroBadges(book, isSpine) {
    const hasPhys = M.hasFormatGroup(book, 'physical');
    const hasEbook = M.hasFormatGroup(book, 'digital');
    const hasAudio = M.hasFormatGroup(book, 'audio');
    const items = [];

    if (isSpine) {
      if (hasPhys) items.push(`<span class="spine-fmt-dot" title="Físico">${icon('book', 10)}</span>`);
      if (hasEbook) items.push(`<span class="spine-fmt-dot" title="eBook">${icon('tablet', 10)}</span>`);
      if (hasAudio) items.push(`<span class="spine-fmt-dot" title="Audiolivro">${icon('headphones', 10)}</span>`);
    } else {
      if (hasPhys) items.push(`<span class="cover-fmt-chip">${icon('book', 10)} Físico</span>`);
      if (hasEbook) items.push(`<span class="cover-fmt-chip">${icon('tablet', 10)} eBook</span>`);
      if (hasAudio) items.push(`<span class="cover-fmt-chip">${icon('headphones', 10)} Audiolivro</span>`);
    }
    return items.join('');
  }

  function getSpineWidth(book, realProportion) {
    if (!realProportion) return 44;
    const pages = Number(book.pages) || 280;
    return Math.max(28, Math.min(74, Math.round(20 + pages * 0.072)));
  }

  function renderMinimalSeals(book, opts) {
    const o = opts || {};
    const seals = [];
    if (o.includeFavToggle) {
      const attr = o.favAttr || 'data-toggle-fav-id';
      seals.push(`
        <button type="button" class="read-meta-fav-btn ${book.favorite ? 'active' : ''}" ${attr}="${book.id}" title="${book.favorite ? 'Remover dos favoritados' : 'Marcar como favoritado'}" aria-label="${book.favorite ? 'Remover dos favoritados' : 'Marcar como favoritado'}">
          ${icon(book.favorite ? 'heartFilled' : 'heart', 13)}
        </button>
      `);
    } else if (book.favorite) {
      seals.push(`<span class="minimal-seal-icon is-fav" title="Favoritado">${icon('heartFilled', 12)}</span>`);
    }
    if (book.autographed) {
      seals.push(`<span class="minimal-seal-icon is-autograph" title="Exemplar autografado">${icon('feather', 12)}</span>`);
    }
    if (Number(book.rating) >= 5) {
      seals.push(`<span class="minimal-seal-icon is-five-star" title="Avaliação 5 estrelas">${icon('starFilled', 11)}</span>`);
    }
    return seals.length > 0 ? `<span class="minimal-seals-group">${seals.join('')}</span>` : '';
  }

  function renderSpineBook(book, realProportion) {
    const bg = book.spineColor || '#92400e';
    const fg = M.getContrastText(bg);
    const pages = Number(book.pages) || 280;
    const width = getSpineWidth(book, realProportion);
    let height = 192;
    if (realProportion) {
      const hash = (book.title || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
      height = 176 + ((hash + Math.round(pages / 14)) % 36);
    }
    const statusMeta = M.getStatusMeta(book.status);

    return `
      <div class="book-spine book-draggable ${realProportion ? 'spine-real-prop' : ''}"
           draggable="true"
           data-book-id="${book.id}"
           style="background:${bg}; color:${fg}; width:${width}px; height:${height}px;"
           title="${M.escapeHtml(book.title)} — ${M.escapeHtml(book.author)} (${statusMeta.shortLabel}${book.pages ? ` • ${book.pages} págs.` : ''}${book.autographed ? ' • Autografado' : ''})">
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
        <div class="spine-format-icons">
          ${getFormatMicroBadges(book, true)}
        </div>
      </div>
    `;
  }

  function renderCoverBook(book) {
    const bg = book.spineColor || '#2a211b';
    const fg = M.getContrastText(bg);
    const statusMeta = M.getStatusMeta(book.status);
    const hasImg = Boolean(book.coverUrl);

    return `
      <article class="book-cover-card book-draggable"
               draggable="true"
               data-book-id="${book.id}"
               title="${M.escapeHtml(book.title)} — ${M.escapeHtml(book.author)}">
        <div class="shelf-cover-frame ${hasImg ? 'has-cover-img' : 'is-placeholder-cover'}" style="background:${bg}; color:${fg};">
          ${hasImg
            ? `<img src="${M.escapeHtml(book.coverUrl)}" alt="Capa de ${M.escapeHtml(book.title)}" loading="lazy" />`
            : `<span class="read-placeholder-icon" aria-hidden="true">${icon('bookOpen', 24)}</span>`}
        </div>
        <div class="shelf-cover-meta">
          <div class="shelf-cover-title" title="${M.escapeHtml(book.title)}">${M.escapeHtml(book.title)}</div>
          <div class="shelf-cover-author" title="${M.escapeHtml(book.author)}">${M.escapeHtml(book.author || '')}</div>
          <div class="shelf-cover-seals-row">
            <span class="shelf-status-indicator" title="${statusMeta.shortLabel}">
              <span class="spine-status-dot" style="background:${statusMeta.color}"></span>
            </span>
            ${renderMinimalSeals(book, { includeFavToggle: true, favAttr: 'data-toggle-fav-id' })}
          </div>
        </div>
      </article>
    `;
  }

  function getAvailableShelfWidth(container) {
    const isMobile = window.innerWidth <= 640;
    const horizontalChrome = isMobile ? (12 + 24 + 14) : (20 + 52 + 16);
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

  function packBooksIntoShelves(books, viewMode, realProportion, container) {
    if (!books || books.length === 0) return [];
    const availableW = getAvailableShelfWidth(container);
    const gap = viewMode === 'cover' ? 18 : 7;
    const rows = [];
    let currentRow = [];
    let usedW = 0;

    books.forEach(book => {
      const itemW = viewMode === 'cover' ? 132 : getSpineWidth(book, realProportion);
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

  function render(container, state, actions, forcedSpace) {
    const owned = state.books.filter(M.isOwned);
    const physicalBooks = owned.filter(M.isPhysicalBook);
    const digitalBooks = owned.filter(M.isDigitalAudioBook);
    const shelfSpace = forcedSpace === 'digital' ? 'digital' : 'physical';

    // Métricas da Estante Física (exclusivos digitais NÃO entram nesta contagem)
    const physTotal = physicalBooks.length;
    const physUnread = physicalBooks.filter(b => b.status === 'unread').length;
    const physUnreadPct = physTotal > 0 ? Math.round((physUnread / physTotal) * 100) : 0;
    const physRead = physicalBooks.filter(b => b.status === 'read').length;
    const physFav = physicalBooks.filter(b => b.favorite).length;
    const physPagesTotal = physicalBooks.reduce((s, b) => s + (Number(b.pages) || 0), 0);
    const physAlsoDigitalCount = physicalBooks.filter(M.isDigitalAudioBook).length;

    // Métricas do Acervo Digital (eBooks & Audiolivros)
    const digTotal = digitalBooks.length;
    const digUnread = digitalBooks.filter(b => b.status === 'unread').length;
    const digUnreadPct = digTotal > 0 ? Math.round((digUnread / digTotal) * 100) : 0;
    const digRead = digitalBooks.filter(b => b.status === 'read').length;
    const digFav = digitalBooks.filter(b => b.favorite).length;
    const digEbookCount = digitalBooks.filter(b => M.hasFormatGroup(b, 'digital')).length;
    const digAudioCount = digitalBooks.filter(b => M.hasFormatGroup(b, 'audio')).length;

    const { shelfViewMode, shelfSort, shelfOnlyFavorites } = state.prefs;
    const digitalViewMode = state.prefs.digitalViewMode === 'normal' ? 'normal' : 'kindle';
    const rawDigSub = state.prefs.digitalFormatFilter || 'all';
    const activeSubFilter = shelfSpace === 'digital'
      ? (['all', 'ebook', 'audiobook'].includes(rawDigSub) ? rawDigSub : 'all')
      : 'all';
    const realProportion = state.prefs.realSpineProportion !== false;

    const activePool = shelfSpace === 'digital' ? digitalBooks : physicalBooks;
    const activeFavCount = activePool.filter(b => b.favorite).length;
    let filtered = filterByShelfSubFormat(activePool, shelfSpace, activeSubFilter);
    if (shelfOnlyFavorites) filtered = filtered.filter(b => b.favorite);
    const ordered = sortOwnedBooks(filtered, shelfSort);

    const rows = shelfSpace === 'physical'
      ? packBooksIntoShelves(ordered, shelfViewMode, realProportion, container)
      : [];

    function getDigitalStatusInfo(book) {
      if (book.status === 'read') {
        return { pct: 100, label: '100% • CONCLUÍDO', done: true };
      }
      if (book.status === 'abandoned') {
        return { pct: 0, label: 'ABANDONADO', done: false };
      }
      return { pct: 0, label: '0% lido', done: false };
    }

    function getAudioProgressInfo(book) {
      const totalMins = M.parseDurationToMinutes(book.audioDuration);
      const listenedMins = M.parseDurationToMinutes(book.audioListened);
      const isRead = book.status === 'read';

      let pct = 0;
      if (isRead) {
        pct = 100;
      } else if (totalMins > 0 && listenedMins > 0) {
        pct = Math.min(100, Math.round((listenedMins / totalMins) * 100));
      }

      let timeText = '';
      if (book.audioDuration) {
        const leftLabel = isRead ? book.audioDuration : (book.audioListened || '0h 00m');
        timeText = `${leftLabel} / ${book.audioDuration}`;
      } else if (book.audioListened) {
        timeText = `${book.audioListened} ouvidos`;
      } else {
        timeText = isRead ? '100% • Concluído' : 'Não iniciado';
      }

      const isPlaying = !isRead && listenedMins > 0;
      return { pct, timeText, isRead, isPlaying };
    }

    function renderAudiobookVinylCard(book) {
      const bg = book.spineColor || '#2a211b';
      const fg = M.getContrastText(bg);
      const audio = getAudioProgressInfo(book);
      const platformTag = book.audioPlatform ? `Audiolivro • ${book.audioPlatform}` : 'Audiolivro';

      return `
        <article class="audiobook-card" data-open-book="${book.id}">
          <div class="vinyl-stage">
            <div class="vinyl-disc" aria-hidden="true">
              <div class="vinyl-label">
                <span class="vinyl-spindle"></span>
              </div>
            </div>
            <div class="vinyl-cover-box ${book.coverUrl ? 'has-cover-img' : 'is-placeholder'}" style="background:${bg};color:${fg}">
              ${book.coverUrl
                ? `<img src="${M.escapeHtml(book.coverUrl)}" alt="Capa de ${M.escapeHtml(book.title)}" loading="lazy" />`
                : `<span class="vinyl-placeholder-icon" aria-hidden="true">${icon('headphones', 28)}</span>`}
              <span class="vinyl-audio-seal" title="Audiolivro">${icon('headphones', 12)}</span>
            </div>
          </div>

          <div class="audio-player-bar-box">
            <div class="audio-player-top-row">
              <span class="audio-play-icon" aria-hidden="true">${icon(audio.isPlaying ? 'pause' : 'play', 10)}</span>
              <div class="audio-progress-track" aria-hidden="true">
                <div class="audio-progress-fill" style="width:${audio.pct}%"></div>
              </div>
            </div>
            <div class="audio-time-row">
              <span class="audio-time-label tabular">${M.escapeHtml(audio.timeText)}</span>
              <span class="audio-pct-label tabular">${audio.pct}%</span>
            </div>
          </div>

          <div class="kindle-card-meta">
            <h3 class="kindle-card-title" title="${M.escapeHtml(book.title)}">${M.escapeHtml(book.title)}</h3>
            <div class="kindle-card-author" title="${M.escapeHtml(book.author)}">${M.escapeHtml(book.author)}</div>
            ${book.audioNarrator ? `<div class="audio-narrator-line" title="Narrador: ${M.escapeHtml(book.audioNarrator)}">Narração: ${M.escapeHtml(book.audioNarrator)}</div>` : ''}
            <div class="read-card-rating-row">
              ${renderCleanGoldStars(book.rating)}
              ${renderMinimalSeals(book, { includeFavToggle: true, favAttr: 'data-toggle-fav-id' })}
            </div>
            <div class="kindle-format-tag-row">
              <span class="kindle-format-tag">${M.escapeHtml(platformTag)}</span>
            </div>
          </div>
        </article>
      `;
    }

    function renderKindleCard(book) {
      const st = getDigitalStatusInfo(book);
      return `
        <article class="kindle-card" data-open-book="${book.id}">
          <div class="kindle-frame">
            <div class="kindle-screen">
              <div class="kindle-screen-cover ${book.coverUrl ? 'has-cover-img' : 'is-placeholder'}">
                ${book.coverUrl
                  ? `<img src="${M.escapeHtml(book.coverUrl)}" alt="Capa de ${M.escapeHtml(book.title)}" loading="lazy" />`
                  : `<span class="kindle-placeholder-icon" aria-hidden="true">${icon('bookOpen', 26)}</span>`}
              </div>
              <div class="kindle-status-bar ${st.done ? 'is-done' : ''}">
                <div class="kindle-progress-track" aria-hidden="true">
                  <div class="kindle-progress-fill" style="width:${st.pct}%"></div>
                </div>
                <span class="kindle-status-text">${M.escapeHtml(st.label)}</span>
              </div>
            </div>
            <div class="kindle-chin" aria-hidden="true">kindle</div>
          </div>

          <div class="kindle-card-meta">
            <h3 class="kindle-card-title" title="${M.escapeHtml(book.title)}">${M.escapeHtml(book.title)}</h3>
            <div class="kindle-card-author" title="${M.escapeHtml(book.author)}">${M.escapeHtml(book.author)}</div>
            <div class="read-card-rating-row">
              ${renderCleanGoldStars(book.rating)}
              ${renderMinimalSeals(book, { includeFavToggle: true, favAttr: 'data-toggle-fav-id' })}
            </div>
            <div class="kindle-format-tag-row">
              <span class="kindle-format-tag">Digital • Kindle</span>
            </div>
          </div>
        </article>
      `;
    }

    function renderDigitalNormalCard(book) {
      const bg = book.spineColor || '#2a211b';
      const fg = M.getContrastText(bg);
      return `
        <article class="read-cover-card" data-open-book="${book.id}">
          <div class="read-card-cover ${book.coverUrl ? 'has-cover-img' : 'is-placeholder-cover'}" style="background:${bg};color:${fg}">
            ${book.coverUrl
              ? `<img src="${M.escapeHtml(book.coverUrl)}" alt="Capa de ${M.escapeHtml(book.title)}" loading="lazy" />`
              : `<span class="read-placeholder-icon" aria-hidden="true">${icon('bookOpen', 24)}</span>`}
          </div>
          <div class="read-card-meta">
            <h3 class="read-card-title" title="${M.escapeHtml(book.title)}">${M.escapeHtml(book.title)}</h3>
            <div class="read-card-author" title="${M.escapeHtml(book.author)}">${M.escapeHtml(book.author)}</div>
            <div class="read-card-rating-row">
              ${renderCleanGoldStars(book.rating)}
              ${renderMinimalSeals(book, { includeFavToggle: true, favAttr: 'data-toggle-fav-id' })}
            </div>
            <div class="kindle-format-tag-row">
              <span class="kindle-format-tag">Digital • eBook</span>
            </div>
          </div>
        </article>
      `;
    }

    function renderDigitalItem(book) {
      const hasAudio = M.hasFormatGroup(book, 'audio');
      const hasEbook = M.hasFormatGroup(book, 'digital');
      // Na visão geral ("Todos"): Audiolivros usam Player Clássico & Vinil; eBooks usam Modo Kindle (ou Capas Normais)
      const useVinyl = activeSubFilter === 'audiobook' || (hasAudio && !hasEbook);
      if (useVinyl) return renderAudiobookVinylCard(book);
      return digitalViewMode === 'kindle' ? renderKindleCard(book) : renderDigitalNormalCard(book);
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">${shelfSpace === 'digital' ? 'Acervo Digital' : 'Estante Física'}</h1>
          <p class="page-subtitle">${shelfSpace === 'digital' ? 'eBooks (Kindle) e Audiolivros.' : 'Sua estante física em exibição visual.'}</p>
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

      <!-- Cards de Resumo (Focados exclusivamente no acervo selecionado) -->
      ${shelfSpace === 'physical' ? `
        <section class="kpi-grid" aria-label="Resumo da estante física">
          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Estante Física</span>
              <span class="kpi-icon">${icon('library', 17)}</span>
            </div>
            <div class="kpi-value">${physTotal}</div>
            <div class="kpi-detail">${physTotal === 1 ? 'livro físico' : 'livros físicos'}</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Não Lidos</span>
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
            <div class="kpi-detail">${physRead} lidos • ${physFav} favoritado${physFav === 1 ? '' : 's'}</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Páginas na Estante</span>
              <span class="kpi-icon blue">${icon('book', 17)}</span>
            </div>
            <div class="kpi-value">${physPagesTotal.toLocaleString('pt-BR')}</div>
            <div class="kpi-detail">${physAlsoDigitalCount > 0 ? `${physAlsoDigitalCount} também em digital` : 'somente exemplares físicos'}</div>
          </div>
        </section>
      ` : `
        <section class="kpi-grid" aria-label="Resumo do acervo digital">
          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Acervo Digital</span>
              <span class="kpi-icon blue">${icon('tablet', 17)}</span>
            </div>
            <div class="kpi-value">${digTotal}</div>
            <div class="kpi-detail">${digTotal === 1 ? 'título digital' : 'títulos digitais'}</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Não Lidos</span>
              <span class="kpi-icon amber">${icon('bookmark', 17)}</span>
            </div>
            <div class="kpi-value">${digUnread}</div>
            <div class="kpi-detail"><strong>${digUnread} não lidos</strong> — ${digUnreadPct}% do acervo digital</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Lidos & Favoritados</span>
              <span class="kpi-icon green">${icon('heartFilled', 17)}</span>
            </div>
            <div class="kpi-value">${digRead} <span style="font-size:1.1rem;color:#c9a227;font-family:var(--font-sans);font-weight:700">/ ${digFav} ♥</span></div>
            <div class="kpi-detail">${digRead} lidos • ${digFav} favoritado${digFav === 1 ? '' : 's'}</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Formatos Digitais</span>
              <span class="kpi-icon">${icon('layers', 17)}</span>
            </div>
            <div class="format-split-pills">
              <span class="split-pill">${icon('tablet', 12)} ${digEbookCount} eBook${digEbookCount === 1 ? '' : 's'}</span>
              <span class="split-pill">${icon('headphones', 12)} ${digAudioCount} Audiolivro${digAudioCount === 1 ? '' : 's'}</span>
            </div>
          </div>
        </section>
      `}

      <!-- Barra de Controles da Estante -->
      <section class="shelf-toolbar" aria-label="Controles da estante">
        ${shelfSpace === 'digital' ? `
          <div class="segmented-group" role="group" aria-label="Filtrar acervo digital">
            <button type="button" class="seg-btn ${activeSubFilter === 'all' ? 'active' : ''}" data-shelf-fmt="all">
              Todos (${digTotal})
            </button>
            <button type="button" class="seg-btn ${activeSubFilter === 'ebook' ? 'active' : ''}" data-shelf-fmt="ebook">
              ${icon('tablet', 14)} eBook (${digEbookCount})
            </button>
            <button type="button" class="seg-btn ${activeSubFilter === 'audiobook' ? 'active' : ''}" data-shelf-fmt="audiobook">
              ${icon('headphones', 14)} Audiolivro (${digAudioCount})
            </button>
          </div>
        ` : '<div></div>'}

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
              <option value="read_date_desc" ${shelfSort === 'read_date_desc' ? 'selected' : ''}>Data de conclusão (mais recentes)</option>
              <option value="read_date_asc" ${shelfSort === 'read_date_asc' ? 'selected' : ''}>Data de conclusão (mais antigos)</option>
              <option value="manual" ${shelfSort === 'manual' ? 'selected' : ''}>Manual (Arrastar e soltar)</option>
            </select>
          </label>

          ${shelfSpace === 'digital' ? `
            <div class="segmented-group kindle-mode-toggle" role="group" aria-label="Modo de visualização dos livros digitais">
              <button type="button" class="seg-btn ${digitalViewMode === 'normal' ? 'active' : ''}" data-digital-view="normal" title="Grade limpa com capas coloridas">
                ${icon('grid', 14)} Capas Normais
              </button>
              <button type="button" class="seg-btn ${digitalViewMode === 'kindle' ? 'active' : ''}" data-digital-view="kindle" title="Moldura Kindle E-ink Dark">
                ${icon('tablet', 14)} Modo Kindle
              </button>
            </div>
          ` : `
            <div class="segmented-group" role="group" aria-label="Modo de visualização">
              <button type="button" class="seg-btn ${shelfViewMode === 'spine' ? 'active' : ''}" data-shelf-mode="spine" title="Lombada colorida minimalista">
                ${icon('spineMode', 15)} Lombadas
              </button>
              <button type="button" class="seg-btn ${shelfViewMode === 'cover' ? 'active' : ''}" data-shelf-mode="cover" title="Mostrar capas dos livros">
                ${icon('coverMode', 15)} Capas
              </button>
            </div>
          `}

          <button type="button" class="toggle-chip fav-filter-chip ${shelfOnlyFavorites ? 'active' : ''}" id="btn-shelf-only-fav">
            ${icon(shelfOnlyFavorites ? 'heartFilled' : 'heart', 13)} Favoritados (${activeFavCount})
          </button>

          ${shelfSpace === 'physical' && shelfViewMode === 'spine' ? `
            <button type="button" class="toggle-chip ${realProportion ? 'active' : ''}" id="btn-real-proportion" title="Ajusta a largura da lombada conforme o número de páginas">
              ${icon('sliders', 14)} Proporção real
            </button>
          ` : ''}
        </div>
      </section>

      <div class="shelf-hint-bar">
        <span><strong>${ordered.length}</strong> ${ordered.length === 1 ? (shelfSpace === 'digital' ? 'título digital' : 'livro físico') : (shelfSpace === 'digital' ? 'títulos digitais' : 'livros físicos')}</span>
        ${shelfSpace === 'physical' ? `
          <span class="shelf-hint-chip">
            ${icon('grip', 13)} Arraste para reordenar
          </span>
        ` : `
          <span class="shelf-hint-chip">
            ${icon('tablet', 13)} ${digitalViewMode === 'kindle' ? 'Modo Kindle (E-ink Dark)' : 'Capas Normais'}
          </span>
        `}
      </div>

      <!-- Estante Visual Interativa / Acervo Digital (Kindle + Vinil) -->
      ${ordered.length === 0 ? `
        <div class="empty-state">
          ${icon(shelfSpace === 'digital' ? 'tablet' : 'library', 36)}
          <h3>${shelfSpace === 'digital' ? 'Nenhum título no Acervo Digital' : 'Nenhum livro na Estante Física'}</h3>
          <p>${shelfSpace === 'digital' ? 'Adicione um eBook ou audiolivro à sua biblioteca.' : 'Adicione seu primeiro livro físico ao seu acervo.'}</p>
          <button type="button" class="btn btn-primary" id="empty-add-book">${icon('plus', 15)} ${shelfSpace === 'digital' ? 'Adicionar Digital' : 'Adicionar Livro'}</button>
        </div>
      ` : (shelfSpace === 'digital' ? `
        <section class="digital-mixed-grid ${digitalViewMode === 'kindle' ? 'is-kindle-mode' : 'is-normal-mode'}" aria-label="Acervo digital">
          ${ordered.map(b => renderDigitalItem(b)).join('')}
        </section>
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
      `)}
    `;

    const addDefaults = shelfSpace === 'digital'
      ? { formats: [activeSubFilter === 'audiobook' ? 'audiobook' : 'ebook'] }
      : { formats: ['physical'] };

    // Bind Header Buttons
    const btnAdd = container.querySelector('#home-add-book');
    if (btnAdd) btnAdd.addEventListener('click', () => actions.openAddBook(addDefaults));
    const btnEmptyAdd = container.querySelector('#empty-add-book');
    if (btnEmptyAdd) btnEmptyAdd.addEventListener('click', () => actions.openAddBook(addDefaults));
    const btnRaffle = container.querySelector('#home-go-raffle');
    if (btnRaffle) {
      btnRaffle.addEventListener('click', () => {
        actions.openRaffleModal({ format: shelfSpace === 'digital' ? 'group_digital' : 'group_physical' });
      });
    }

    // Bind Format Filter Buttons
    container.querySelectorAll('[data-shelf-fmt]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (shelfSpace === 'digital') {
          actions.updatePrefs({ digitalFormatFilter: btn.dataset.shelfFmt });
        } else {
          actions.updatePrefs({ shelfFormatFilter: btn.dataset.shelfFmt });
        }
      });
    });

    // Bind Sort Select
    const sortSel = container.querySelector('#shelf-sort-select');
    if (sortSel) {
      sortSel.addEventListener('change', () => {
        actions.updatePrefs({ shelfSort: sortSel.value });
      });
    }

    // Bind Mode Toggle (Physical & Digital)
    container.querySelectorAll('[data-shelf-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.updatePrefs({ shelfViewMode: btn.dataset.shelfMode });
      });
    });

    container.querySelectorAll('[data-digital-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.updatePrefs({ digitalViewMode: btn.dataset.digitalView });
      });
    });

    // Bind Digital cards click (Modo Kindle & Capas Normais)
    container.querySelectorAll('[data-open-book]').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('[data-toggle-fav-id]')) return;
        actions.openBookDetail(card.dataset.openBook);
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

  // ---- Visão Dedicada: Livros Lidos (títulos únicos sem duplicar múltiplos formatos) ----
  function sortReadBooks(books, sortBy) {
    const list = [...books];
    switch (sortBy) {
      case 'rating':
        return list.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || (a.title || '').localeCompare(b.title || '', 'pt-BR'));
      case 'read_date_desc':
      case 'recent':
        return list.sort((a, b) => {
          const da = a.readDate || '';
          const db = b.readDate || '';
          if (da && db) return db.localeCompare(da) || (a.title || '').localeCompare(b.title || '', 'pt-BR');
          if (da) return -1;
          if (db) return 1;
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        });
      case 'read_date_asc':
        return list.sort((a, b) => {
          const da = a.readDate || '';
          const db = b.readDate || '';
          if (da && db) return da.localeCompare(db) || (a.title || '').localeCompare(b.title || '', 'pt-BR');
          if (da) return -1;
          if (db) return 1;
          return (a.createdAt || '').localeCompare(b.createdAt || '');
        });
      case 'rainbow':
        return list.sort((a, b) => M.getRainbowSortScore(a.spineColor) - M.getRainbowSortScore(b.spineColor));
      case 'author':
        return list.sort((a, b) => (a.author || '').localeCompare(b.author || '', 'pt-BR'));
      case 'title':
        return list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
      case 'pages':
        return list.sort((a, b) => (Number(b.pages) || 0) - (Number(a.pages) || 0));
      default:
        return list;
    }
  }

  function formatReadDateElegant(dateStr) {
    if (!dateStr) return '';
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return `Lido em: ${dateStr}`;
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const mIdx = Number(parts[1]) - 1;
    const mLabel = months[mIdx] || parts[1];
    return `Lido em: ${Number(parts[2])} ${mLabel} ${parts[0]}`;
  }

  function renderCleanGoldStars(rating) {
    const r = Number(rating) || 0;
    if (!r) return '<span class="read-unrated">Sem avaliação</span>';
    let html = '<span class="read-gold-stars" aria-label="Avaliação ' + M.formatRating(r) + ' de 5">';
    for (let i = 1; i <= 5; i++) {
      if (r >= i) html += icon('starFilled', 13);
      else if (r >= i - 0.5) html += icon('starHalf', 13);
      else html += `<span class="read-star-empty">${icon('star', 13)}</span>`;
    }
    html += '</span>';
    return html;
  }

  function renderRead(container, state, actions) {
    // Títulos únicos do acervo marcados como Lido (sem duplicar quem tem Físico + Digital)
    const allRead = state.books.filter(b => M.isOwned(b) && b.status === 'read');
    const physReadCount = allRead.filter(M.isPhysicalBook).length;
    const digReadCount = allRead.filter(M.isDigitalAudioBook).length;
    const borrowedReadCount = allRead.filter(M.isBorrowedOnlyBook).length;
    const favReadCount = allRead.filter(b => b.favorite).length;
    const rated = allRead.filter(b => Number(b.rating) > 0);
    const avgRating = rated.length > 0
      ? (rated.reduce((s, b) => s + Number(b.rating), 0) / rated.length).toFixed(1).replace('.', ',')
      : '—';
    const totalPagesRead = allRead.reduce((s, b) => s + (Number(b.pages) || 0), 0);

    const readFormatFilter = ['all', 'physical', 'digital', 'borrowed'].includes(state.prefs.readFormatFilter) ? state.prefs.readFormatFilter : 'all';
    const readViewMode = state.prefs.readViewMode === 'spine' ? 'spine' : 'grid';
    const realProportion = state.prefs.realSpineProportion !== false;
    const readSort = state.prefs.readSort || 'rating';
    const readOnlyFavorites = Boolean(state.prefs.readOnlyFavorites);

    let filtered = allRead;
    if (readFormatFilter === 'physical') filtered = filtered.filter(M.isPhysicalBook);
    else if (readFormatFilter === 'digital') filtered = filtered.filter(M.isDigitalAudioBook);
    else if (readFormatFilter === 'borrowed') filtered = filtered.filter(M.isBorrowedOnlyBook);
    if (readOnlyFavorites) filtered = filtered.filter(b => b.favorite);

    const ordered = sortReadBooks(filtered, readSort);
    const spineRows = readViewMode === 'spine'
      ? packBooksIntoShelves(ordered, 'spine', realProportion, container)
      : [];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Livros Lidos</h1>
          <p class="page-subtitle">Todas as obras concluídas da sua biblioteca.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="read-add-book">
            ${icon('plus', 16)} Adicionar Livro Lido
          </button>
        </div>
      </div>

      <section class="kpi-grid" aria-label="Resumo de livros lidos">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Total Lidos</span>
            <span class="kpi-icon green">${icon('checkCircle', 17)}</span>
          </div>
          <div class="kpi-value">${allRead.length}</div>
          <div class="kpi-detail">${allRead.length === 1 ? 'título concluído' : 'títulos concluídos'}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Favoritados</span>
            <span class="kpi-icon">${icon('heartFilled', 17)}</span>
          </div>
          <div class="kpi-value">${favReadCount}</div>
          <div class="kpi-detail">${favReadCount === 1 ? 'favorito entre os lidos' : 'favoritos entre os lidos'}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Avaliação Média</span>
            <span class="kpi-icon amber">${icon('starFilled', 17)}</span>
          </div>
          <div class="kpi-value">${avgRating} <span style="font-size:1.1rem;color:#c9a227">★</span></div>
          <div class="kpi-detail">${rated.length} ${rated.length === 1 ? 'livro avaliado' : 'livros avaliados'}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Páginas Lidas</span>
            <span class="kpi-icon blue">${icon('bookOpen', 17)}</span>
          </div>
          <div class="kpi-value">${totalPagesRead.toLocaleString('pt-BR')}</div>
          <div class="kpi-detail">${physReadCount} físicos • ${digReadCount} digitais${borrowedReadCount > 0 ? ` • ${borrowedReadCount} emprestado${borrowedReadCount === 1 ? '' : 's'}` : ''}</div>
        </div>
      </section>

      <section class="shelf-toolbar" aria-label="Filtros de livros lidos">
        <div class="segmented-group" role="group" aria-label="Filtrar lidos por formato">
          <button type="button" class="seg-btn ${readFormatFilter === 'all' ? 'active' : ''}" data-read-fmt="all">
            Todos (${allRead.length})
          </button>
          <button type="button" class="seg-btn ${readFormatFilter === 'physical' ? 'active' : ''}" data-read-fmt="physical">
            ${icon('book', 14)} Físicos (${physReadCount})
          </button>
          <button type="button" class="seg-btn ${readFormatFilter === 'digital' ? 'active' : ''}" data-read-fmt="digital">
            ${icon('tablet', 14)} Digitais (${digReadCount})
          </button>
          <button type="button" class="seg-btn ${readFormatFilter === 'borrowed' ? 'active' : ''}" data-read-fmt="borrowed">
            ${icon('users', 14)} Emprestados (${borrowedReadCount})
          </button>
        </div>

        <div class="shelf-controls-right">
          <label class="select-inline">
            <span>Ordenar:</span>
            <select class="form-select" id="read-sort-select" aria-label="Ordenação de livros lidos">
              <option value="read_date_desc" ${readSort === 'read_date_desc' || readSort === 'recent' ? 'selected' : ''}>Data de conclusão (mais recentes)</option>
              <option value="read_date_asc" ${readSort === 'read_date_asc' ? 'selected' : ''}>Data de conclusão (mais antigos)</option>
              <option value="rating" ${readSort === 'rating' ? 'selected' : ''}>Avaliação</option>
              <option value="rainbow" ${readSort === 'rainbow' ? 'selected' : ''}>Arco-íris (Cor)</option>
              <option value="author" ${readSort === 'author' ? 'selected' : ''}>Autor(a)</option>
              <option value="title" ${readSort === 'title' ? 'selected' : ''}>Título</option>
              <option value="pages" ${readSort === 'pages' ? 'selected' : ''}>Tamanho / Páginas</option>
            </select>
          </label>

          <div class="segmented-group" role="group" aria-label="Modo de exibição dos livros lidos">
            <button type="button" class="seg-btn ${readViewMode === 'grid' ? 'active' : ''}" data-read-mode="grid" title="Grade de capas limpas">
              ${icon('grid', 15)} Grade
            </button>
            <button type="button" class="seg-btn ${readViewMode === 'spine' ? 'active' : ''}" data-read-mode="spine" title="Estante em lombadas coloridas">
              ${icon('spineMode', 15)} Lombadas
            </button>
          </div>

          <button type="button" class="toggle-chip fav-filter-chip ${readOnlyFavorites ? 'active' : ''}" id="btn-read-only-fav">
            ${icon(readOnlyFavorites ? 'heartFilled' : 'heart', 13)} Favoritados (${favReadCount})
          </button>

          ${readViewMode === 'spine' ? `
            <button type="button" class="toggle-chip ${realProportion ? 'active' : ''}" id="btn-read-real-proportion" title="Ajusta a largura da lombada conforme o número de páginas">
              ${icon('sliders', 14)} Proporção real
            </button>
          ` : ''}
        </div>
      </section>

      ${ordered.length === 0 ? `
        <div class="empty-state">
          ${icon('checkCircle', 36)}
          <h3>Nenhum livro lido neste filtro</h3>
          <p>Marque livros do seu acervo como lidos ou cadastre uma nova leitura concluída.</p>
          <button type="button" class="btn btn-primary" id="read-empty-add">${icon('plus', 15)} Adicionar Livro Lido</button>
        </div>
      ` : (readViewMode === 'spine' ? `
        <section class="bookshelf-cabinet" aria-label="Estante de lombadas dos livros lidos">
          ${spineRows.map((rowBooks, rIdx) => `
            <div class="bookshelf-row" data-shelf-row="${rIdx}">
              <div class="bookshelf-books mode-spine">
                ${rowBooks.map(b => renderSpineBook(b, realProportion)).join('')}
              </div>
              <div class="shelf-plank"></div>
            </div>
          `).join('')}
        </section>
      ` : `
        <section class="read-cover-grid" aria-label="Galeria limpa de livros lidos">
          ${ordered.map(b => {
            const bg = b.spineColor || '#2a211b';
            const fg = M.getContrastText(bg);
            const readDateLabel = formatReadDateElegant(b.readDate);
            return `
              <article class="read-cover-card" data-open-book="${b.id}">
                <div class="read-card-cover ${b.coverUrl ? 'has-cover-img' : 'is-placeholder-cover'}" style="background:${bg};color:${fg}">
                  ${b.coverUrl
                    ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="Capa de ${M.escapeHtml(b.title)}" loading="lazy" />`
                    : `<span class="read-placeholder-icon" aria-hidden="true">${icon('bookOpen', 24)}</span>`}
                </div>
                <div class="read-card-meta">
                  <h3 class="read-card-title" title="${M.escapeHtml(b.title)}">${M.escapeHtml(b.title)}</h3>
                  <div class="read-card-author" title="${M.escapeHtml(b.author)}">${M.escapeHtml(b.author)}</div>
                  <div class="read-card-rating-row">
                    ${renderCleanGoldStars(b.rating)}
                    ${renderMinimalSeals(b, { includeFavToggle: true, favAttr: 'data-read-toggle-fav' })}
                  </div>
                  ${readDateLabel ? `<div class="read-card-date">${M.escapeHtml(readDateLabel)}</div>` : ''}
                </div>
              </article>
            `;
          }).join('')}
        </section>
      `)}
    `;

    const btnAdd = container.querySelector('#read-add-book');
    if (btnAdd) btnAdd.addEventListener('click', () => actions.openAddBook({ status: 'read' }));
    const btnEmpty = container.querySelector('#read-empty-add');
    if (btnEmpty) btnEmpty.addEventListener('click', () => actions.openAddBook({ status: 'read' }));

    container.querySelectorAll('[data-read-fmt]').forEach(btn => {
      btn.addEventListener('click', () => actions.updatePrefs({ readFormatFilter: btn.dataset.readFmt }));
    });
    const sortSel = container.querySelector('#read-sort-select');
    if (sortSel) sortSel.addEventListener('change', () => actions.updatePrefs({ readSort: sortSel.value }));

    container.querySelectorAll('[data-read-mode]').forEach(btn => {
      btn.addEventListener('click', () => actions.updatePrefs({ readViewMode: btn.dataset.readMode }));
    });
    const readPropBtn = container.querySelector('#btn-read-real-proportion');
    if (readPropBtn) {
      readPropBtn.addEventListener('click', () => actions.updatePrefs({ realSpineProportion: !realProportion }));
    }

    const favChip = container.querySelector('#btn-read-only-fav');
    if (favChip) favChip.addEventListener('click', () => actions.updatePrefs({ readOnlyFavorites: !readOnlyFavorites }));

    container.querySelectorAll('[data-read-toggle-fav]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = btn.dataset.readToggleFav;
        const target = state.books.find(b => b.id === id);
        if (target) actions.updateBook(id, { favorite: !target.favorite }, false);
      });
    });

    container.querySelectorAll('[data-open-book], .book-spine').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('[data-read-toggle-fav]')) return;
        actions.openBookDetail(el.dataset.openBook || el.dataset.bookId);
      });
    });
  }

  return { render, renderRead };
})();
