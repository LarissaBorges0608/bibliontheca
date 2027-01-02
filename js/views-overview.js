/* ============================================================
   BIBLIONTHECA — Aba Principal
   Visão Geral + Meta do Ano (com Projeção) + Fila Imediata (TBR) + Favoritos
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewOverview = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  let tbrPickerOpen = false;
  let tbrPickerQuery = '';
  let tbrPickerLimit = 40;
  let favShuffledIds = null;
  let overviewTowerMode = 'read_year'; // 'read_year' | 'unread'

  function calcBookThicknessCm(pages) {
    const p = Number(pages) > 0 ? Number(pages) : 260;
    return Number((p * 0.006 + 0.3).toFixed(2));
  }

  function formatTowerHeight(cm) {
    const val = Number(cm) || 0;
    if (val >= 100) {
      const mStr = (val / 100).toFixed(2).replace('.', ',');
      return `${val.toFixed(1).replace('.', ',')} cm (${mStr} m)`;
    }
    return `${val.toFixed(1).replace('.', ',')} cm`;
  }

  function getTowerHeightComparison(cm, isUnread) {
    if (cm <= 0) return isUnread ? 'Sua fila de leitura está em dia!' : 'Conclua livros neste ano para começar a empilhar sua torre.';
    if (cm < 12) return 'Uma charmosa pilha de cabeceira.';
    if (cm < 30) return 'Já alcança a altura de uma garrafa de vinho.';
    if (cm < 55) return 'Quase a altura de um banquinho de biblioteca.';
    if (cm < 90) return 'Equivalente à altura de uma escrivaninha de leitura!';
    if (cm < 150) return 'Uma torre digna de biblioteca particular!';
    return 'Uma coluna monumental maior que uma estante inteira!';
  }

  function matchesYear(dateStr, yearNum) {
    const s = String(dateStr || '').trim();
    const y = String(yearNum);
    return s === y || s.startsWith(`${y}-`);
  }

  function formatReadDateShort(dateStr) {
    if (!dateStr) return '';
    const s = String(dateStr).trim();
    if (/^\d{4}$/.test(s)) return s;
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return M.formatDateBR(s);
    const mo = months[parseInt(m[2], 10) - 1] || m[2];
    return `${parseInt(m[3], 10)} ${mo} ${m[1]}`;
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

  function computeAnnualProjection(goalEval, activeBooks, mandatoryBooks, curYear, nowDate) {
    const now = nowDate instanceof Date ? nowDate : new Date();
    const year = Number(curYear) || now.getFullYear();
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    const totalDays = isLeap ? 366 : 365;
    const startOfYear = new Date(year, 0, 1);
    const todayMid = new Date(year, now.getMonth(), now.getDate());
    const dayOfYear = Math.max(1, Math.min(totalDays, Math.floor((todayMid - startOfYear) / 86400000) + 1));
    const daysRemaining = Math.max(1, totalDays - dayOfYear + 1);

    const targetBooks = Math.max(1, Number(goalEval.targetBooks) || 1);
    const booksCount = Number(goalEval.booksCount) || 0;
    const booksRemaining = Math.max(0, targetBooks - booksCount);
    const expectedByToday = (targetBooks * dayOfYear) / totalDays;
    const diffRounded = Math.round(booksCount - expectedByToday);

    let paceTone = 'ontrack';
    let paceText = `No ritmo ideal para ${year}`;
    if (booksCount >= targetBooks) {
      paceTone = 'ahead';
      paceText = `Meta de ${year} alcançada!`;
    } else if (diffRounded >= 1) {
      paceTone = 'ahead';
      paceText = `Você está ${diffRounded} ${diffRounded === 1 ? 'livro adiantada' : 'livros adiantada'}`;
    } else if (diffRounded <= -1) {
      paceTone = 'behind';
      const behind = Math.abs(diffRounded);
      paceText = `${behind} ${behind === 1 ? 'livro atrás' : 'livros atrás'} do ritmo ideal`;
    }

    const booksWithPages = (activeBooks || []).filter(b => Number(b.pages) > 0);
    const avgPagesPerBook = booksWithPages.length > 0
      ? Math.round(booksWithPages.reduce((sum, b) => sum + Number(b.pages), 0) / booksWithPages.length)
      : 300;

    let pagesPerDay = 0;
    let dailyText = '';
    let dailyHint = '';

    if (booksRemaining <= 0 && !(Number(goalEval.targetPages) > 0 && (Number(goalEval.pagesCount) || 0) < Number(goalEval.targetPages))) {
      pagesPerDay = Math.max(1, Math.round((Number(goalEval.pagesCount) || 0) / dayOfYear));
      dailyText = `Ritmo atual: ~${pagesPerDay} ${pagesPerDay === 1 ? 'página/dia' : 'páginas/dia'}`;
      dailyHint = `${dayOfYear} de ${totalDays} dias de ${year}`;
    } else {
      let remainingPages = 0;
      if (Number(goalEval.targetPages) > 0) {
        remainingPages = Math.max(0, Number(goalEval.targetPages) - (Number(goalEval.pagesCount) || 0));
      } else {
        const pendingMand = (mandatoryBooks || []).filter(b => b.status !== 'read').slice(0, booksRemaining);
        const mandPages = pendingMand.reduce((s, b) => s + (Number(b.pages) > 0 ? Number(b.pages) : avgPagesPerBook), 0);
        const otherRemaining = Math.max(0, booksRemaining - pendingMand.length);
        remainingPages = mandPages + otherRemaining * avgPagesPerBook;
      }
      pagesPerDay = Math.max(1, Math.ceil(remainingPages / daysRemaining));
      dailyText = `Para bater a meta, leia ~${pagesPerDay} ${pagesPerDay === 1 ? 'página/dia' : 'páginas/dia'}`;
      dailyHint = `Base: ~${avgPagesPerBook} págs./livro até 31 Dez (${daysRemaining} ${daysRemaining === 1 ? 'dia restante' : 'dias restantes'})`;
    }

    return {
      dayOfYear,
      totalDays,
      daysRemaining,
      avgPagesPerBook,
      pagesPerDay,
      paceTone,
      paceText,
      dailyText,
      dailyHint
    };
  }

  function buildTbrQueue(activeBooks, prefs, mandatoryBooks) {
    const bookById = new Map(activeBooks.map(b => [b.id, b]));
    const seen = new Set();
    const items = [];

    const pinnedIds = Array.isArray(prefs && prefs.tbrQueueIds) ? prefs.tbrQueueIds : [];
    pinnedIds.forEach(id => {
      const b = bookById.get(id);
      if (b && !seen.has(b.id)) {
        seen.add(b.id);
        items.push({ book: b, source: 'pinned' });
      }
    });

    // Livros "Quero Ler" marcados como "O quanto antes" e "No próximo semestre" entram automaticamente na Fila Imediata
    const somedayAsap = activeBooks
      .filter(b => b.status === 'someday' && b.somedayPriority === 'asap' && !seen.has(b.id))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    somedayAsap.forEach(b => {
      seen.add(b.id);
      items.push({ book: b, source: 'someday_asap' });
    });

    const somedaySemester = activeBooks
      .filter(b => b.status === 'someday' && b.somedayPriority === 'next_semester' && !seen.has(b.id))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    somedaySemester.forEach(b => {
      seen.add(b.id);
      items.push({ book: b, source: 'someday_semester' });
    });

    const raffledIds = Array.isArray(prefs && prefs.recentRaffleIds) ? prefs.recentRaffleIds : [];
    raffledIds.forEach(id => {
      const b = bookById.get(id);
      if (b && b.status !== 'read' && !seen.has(b.id)) {
        seen.add(b.id);
        items.push({ book: b, source: 'raffled' });
      }
    });

    // Se houver menos de 3 livros na fila, completa discretamente (até 4) com obrigatórios/não lidos do acervo
    if (items.length < 3) {
      const pendingMand = (mandatoryBooks || []).filter(b => b.status !== 'read' && !seen.has(b.id));
      pendingMand.forEach(b => {
        if (items.length < 4 && !seen.has(b.id)) {
          seen.add(b.id);
          items.push({ book: b, source: 'suggested' });
        }
      });
    }

    if (items.length < 3) {
      const unreadOwned = activeBooks
        .filter(b => M.isOwned(b) && b.status === 'unread' && !seen.has(b.id))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      unreadOwned.forEach(b => {
        if (items.length < 4 && !seen.has(b.id)) {
          seen.add(b.id);
          items.push({ book: b, source: 'suggested' });
        }
      });
    }

    return items.slice(0, 5);
  }

  function buildFavoritesStrip(activeBooks, prefs) {
    const favBooks = activeBooks.filter(b => b.favorite);
    const totalFavs = favBooks.length;
    if (totalFavs === 0) return { totalFavs: 0, items: [] };

    const recentIds = Array.isArray(prefs && prefs.recentFavoriteIds) ? prefs.recentFavoriteIds : [];
    const recentPos = new Map(recentIds.map((id, idx) => [id, idx]));

    const sortedDefault = [...favBooks].sort((a, b) => {
      const pa = recentPos.has(a.id) ? recentPos.get(a.id) : 99999;
      const pb = recentPos.has(b.id) ? recentPos.get(b.id) : 99999;
      if (pa !== pb) return pa - pb;
      const da = a.readDate || a.createdAt || '';
      const db = b.readDate || b.createdAt || '';
      if (da !== db) return String(db).localeCompare(String(da));
      return (a.title || '').localeCompare(b.title || '', 'pt-BR');
    });

    if (Array.isArray(favShuffledIds) && favShuffledIds.length > 0) {
      const favMap = new Map(favBooks.map(b => [b.id, b]));
      const ordered = favShuffledIds.map(id => favMap.get(id)).filter(Boolean);
      const inSet = new Set(ordered.map(b => b.id));
      sortedDefault.forEach(b => {
        if (!inSet.has(b.id)) ordered.push(b);
      });
      return { totalFavs, items: ordered.slice(0, 6) };
    }

    return { totalFavs, items: sortedDefault.slice(0, 6) };
  }

  function shuffleFavorites(favBooks) {
    const ids = favBooks.map(b => b.id);
    if (ids.length <= 1) {
      favShuffledIds = ids;
      return;
    }
    const prevFirst = Array.isArray(favShuffledIds) && favShuffledIds.length > 0
      ? favShuffledIds[0]
      : ids[0];
    const arr = [...ids];
    for (let attempt = 0; attempt < 4; attempt++) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      if (arr[0] !== prevFirst) break;
    }
    favShuffledIds = arr;
  }

  function render(container, state, actions) {
    const curYear = new Date().getFullYear();
    const activeBooks = (state.books || []).filter(b => !M.isFormer(b));
    const owned = activeBooks.filter(M.isOwned);
    const physBooks = owned.filter(M.isPhysicalBook);
    const digBooks = owned.filter(M.isDigitalAudioBook);

    // Todos os livros lidos (únicos) + sessões individuais de leitura (incluindo releituras por data de término)
    const allRead = activeBooks.filter(b => b.status === 'read');
    const ownedRead = owned.filter(b => b.status === 'read');
    const ownedUnread = owned.filter(b => b.status === 'unread' || b.status === 'loaned');
    const readPct = owned.length > 0 ? Math.round((ownedRead.length / owned.length) * 100) : 0;
    const unreadPct = owned.length > 0 ? Math.round((ownedUnread.length / owned.length) * 100) : 0;

    const allReadingEntries = activeBooks.flatMap(b => M.getBookReadingEntries(b));
    const readingsThisYear = allReadingEntries.filter(e => matchesYear(e.endDate, curYear));
    const readThisYearCount = readingsThisYear.length;
    const readThisYear = [...new Map(
      readingsThisYear
        .sort((a, b) => String(b.endDate || '').localeCompare(String(a.endDate || '')))
        .map(e => [e.book.id, { ...e.book, _latestReadDate: e.endDate, _latestRating: e.rating || e.book.rating }])
    ).values()];
    const totalPagesRead = allReadingEntries.reduce((sum, e) => sum + (Number(e.book.pages) || 0), 0);
    const totalFavs = activeBooks.filter(b => b.favorite).length;
    const ratedRead = allRead.filter(b => (Number(b.rating) || 0) > 0);
    const avgRating = ratedRead.length > 0
      ? (ratedRead.reduce((s, b) => s + Number(b.rating), 0) / ratedRead.length).toFixed(1).replace('.', ',')
      : '—';

    // Índices por acervo (para os 3 cards de atalho)
    const physRead = physBooks.filter(b => b.status === 'read').length;
    const physUnread = physBooks.filter(b => b.status === 'unread' || b.status === 'loaned').length;
    const physPct = physBooks.length > 0 ? Math.round((physRead / physBooks.length) * 100) : 0;

    const digRead = digBooks.filter(b => b.status === 'read').length;
    const digUnread = digBooks.filter(b => b.status === 'unread' || b.status === 'loaned').length;
    const digPct = digBooks.length > 0 ? Math.round((digRead / digBooks.length) * 100) : 0;
    const digEbooks = digBooks.filter(b => M.hasFormatGroup(b, 'digital')).length;
    const digAudio = digBooks.filter(b => M.hasFormatGroup(b, 'audio')).length;

    const wishCount = activeBooks.filter(b => b.status === 'wishlist').length;
    const somedayCount = activeBooks.filter(b => b.status === 'someday').length;

    // Meta Principal do Ano + Projeção + Leituras Obrigatórias
    const ModalAG = window.LibApp.ModalAnnualGoal;
    const VC = window.LibApp.ViewChallenges;
    const primaryGoal = ModalAG ? ModalAG.resolvePrimaryAnnualGoal(state.goals) : null;
    const goalEval = primaryGoal && VC && VC.evaluateGoal
      ? VC.evaluateGoal(primaryGoal, state.books)
      : null;

    const bookById = new Map(activeBooks.map(b => [b.id, b]));
    const mandatoryIds = primaryGoal && Array.isArray(primaryGoal.mandatoryBookIds)
      ? primaryGoal.mandatoryBookIds
      : [];
    const mandatoryBooks = mandatoryIds.map(id => bookById.get(id)).filter(Boolean);
    const mandatoryDoneCount = mandatoryBooks.filter(b => b.status === 'read').length;
    const mandatoryPct = mandatoryBooks.length > 0
      ? Math.round((mandatoryDoneCount / mandatoryBooks.length) * 100)
      : 0;

    const projection = primaryGoal && goalEval
      ? computeAnnualProjection(goalEval, activeBooks, mandatoryBooks, curYear)
      : null;

    // Fila Imediata (TBR) + Favoritos + Recentes + Pilha de Leitura (Torre de Livros)
    const pinnedSet = new Set(Array.isArray(state.prefs && state.prefs.tbrQueueIds) ? state.prefs.tbrQueueIds : []);
    const tbrItems = buildTbrQueue(activeBooks, state.prefs, mandatoryBooks);
    const favStrip = buildFavoritesStrip(activeBooks, state.prefs);

    const towerReadYearItems = [...readingsThisYear]
      .sort((a, b) => String(b.endDate || '').localeCompare(String(a.endDate || '')))
      .map(entry => ({
        book: entry.book,
        pages: Number(entry.book.pages) || 0,
        cm: calcBookThicknessCm(entry.book.pages)
      }));
    const towerUnreadItems = [...ownedUnread]
      .sort((a, b) => (Number(b.pages) || 0) - (Number(a.pages) || 0))
      .map(b => ({
        book: b,
        pages: Number(b.pages) || 0,
        cm: calcBookThicknessCm(b.pages)
      }));
    const towerItems = overviewTowerMode === 'unread' ? towerUnreadItems : towerReadYearItems;
    const towerTotalCm = Number(towerItems.reduce((sum, it) => sum + it.cm, 0).toFixed(1));
    const towerTotalPages = towerItems.reduce((sum, it) => sum + it.pages, 0);
    const towerCmShort = `${towerTotalCm.toFixed(1).replace('.', ',')} cm`;
    const towerPhrase = overviewTowerMode === 'unread'
      ? `Você tem <strong>${towerCmShort}</strong> de livros aguardando leitura`
      : `Você leu <strong>${towerCmShort}</strong> de livros em ${curYear}`;
    const towerDisplayItems = towerItems.slice(0, 32);
    const towerHiddenCount = Math.max(0, towerItems.length - towerDisplayItems.length);

    const recentReads = [...readThisYear]
      .sort((a, b) => String(b._latestReadDate || b.readDate || '').localeCompare(String(a._latestReadDate || a.readDate || '')))
      .slice(0, 6);

    const tbrMatches = activeBooks
      .filter(b => {
        if (!tbrPickerQuery.trim()) return true;
        const q = tbrPickerQuery.trim().toLowerCase();
        return (b.title || '').toLowerCase().includes(q) || (b.author || '').toLowerCase().includes(q) || (b.seriesName || '').toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const pa = pinnedSet.has(a.id) ? 0 : (a.status !== 'read' ? 1 : 2);
        const pb = pinnedSet.has(b.id) ? 0 : (b.status !== 'read' ? 1 : 2);
        if (pa !== pb) return pa - pb;
        return (a.title || '').localeCompare(b.title || '', 'pt-BR');
      });
    const tbrCandidates = tbrMatches.slice(0, tbrPickerLimit);
    const tbrHasMore = tbrMatches.length > tbrCandidates.length;

    const annualGoalHtml = primaryGoal && goalEval ? `
      <section class="annual-goal-hero" id="annual-goal-hero" aria-label="Meta de leitura de ${curYear}">
        <div class="annual-goal-hero-top">
          <div class="annual-goal-title-block">
            <span class="annual-goal-emblem">${icon('trophy', 20)}</span>
            <div>
              <div class="annual-goal-eyebrow">Meta do Ano • ${curYear}</div>
              <h2 class="annual-goal-heading">${M.escapeHtml(primaryGoal.title || `Meta de Leitura ${curYear}`)}</h2>
            </div>
          </div>

          <div class="annual-goal-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-overview-manage-mandatory">
              ${icon('bookmark', 14)} Leituras obrigatórias${mandatoryBooks.length > 0 ? ` (${mandatoryBooks.length})` : ''}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-overview-edit-goal">
              ${icon('edit', 14)} Editar meta
            </button>
          </div>
        </div>

        <!-- Barra de progresso principal -->
        <div class="annual-goal-progress-block">
          <div class="annual-goal-stats-row">
            <div class="annual-goal-big-count">
              <span class="annual-goal-num tabular">${goalEval.booksCount}</span>
              <span class="annual-goal-slash">/ ${goalEval.targetBooks} ${goalEval.targetBooks === 1 ? 'livro' : 'livros'}</span>
              ${goalEval.booksCount >= goalEval.targetBooks
                ? `<span class="badge annual-goal-done-badge">${icon('checkCircle', 12)} Meta alcançada</span>`
                : `<span class="annual-goal-remaining">Faltam ${goalEval.booksRemaining} ${goalEval.booksRemaining === 1 ? 'livro' : 'livros'}</span>`}
            </div>
            <div class="annual-goal-pct tabular">${goalEval.booksPct}%</div>
          </div>

          <div class="annual-goal-bar-track" role="progressbar" aria-valuenow="${goalEval.booksPct}" aria-valuemin="0" aria-valuemax="100">
            <div class="annual-goal-bar-fill" style="width:${goalEval.booksPct}%"></div>
          </div>

          <div class="annual-goal-meta-foot">
            <span>${goalEval.pagesCount.toLocaleString('pt-BR')} páginas lidas em ${curYear}</span>
            <span>${M.escapeHtml(goalEval.daysLabel)}</span>
          </div>
        </div>

        <!-- Projeção Automática da Meta Anual -->
        ${projection ? `
          <div class="annual-goal-projection" id="annual-goal-projection" aria-label="Projeção do ritmo anual">
            <div class="projection-item projection-pace is-${projection.paceTone}">
              <span class="projection-icon">${icon('trendingUp', 14)}</span>
              <span>${M.escapeHtml(projection.paceText)}</span>
            </div>
            <div class="projection-divider" aria-hidden="true"></div>
            <div class="projection-item projection-daily" title="${M.escapeHtml(projection.dailyHint)}">
              <span class="projection-icon">${icon('bookOpen', 14)}</span>
              <span>${M.escapeHtml(projection.dailyText)}</span>
            </div>
          </div>
        ` : ''}

        <!-- Leituras Obrigatórias do Ano -->
        <div class="annual-mandatory-section">
          <div class="annual-mandatory-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span class="annual-mandatory-title">${icon('bookmark', 14)} Leituras Obrigatórias de ${curYear}</span>
              ${mandatoryBooks.length > 0 ? `
                <span class="split-pill tabular"><strong>${mandatoryDoneCount}</strong> / ${mandatoryBooks.length} concluídas (${mandatoryPct}%)</span>
              ` : ''}
            </div>
            ${mandatoryBooks.length > 0 ? `
              <button type="button" class="btn btn-ghost btn-xs" id="btn-overview-add-mandatory">
                ${icon('plus', 13)} Gerenciar lista
              </button>
            ` : ''}
          </div>

          ${mandatoryBooks.length === 0 ? `
            <div class="annual-mandatory-empty">
              <span>Quer escolher livros específicos que você faz questão de ler este ano?</span>
              <button type="button" class="btn btn-secondary btn-xs" id="btn-overview-pick-mandatory">
                ${icon('plus', 13)} Escolher leituras obrigatórias
              </button>
            </div>
          ` : `
            <div class="annual-mandatory-bar-track">
              <div class="annual-mandatory-bar-fill" style="width:${mandatoryPct}%"></div>
            </div>
            <div class="annual-mandatory-grid" aria-label="Livros obrigatórios de ${curYear}">
              ${mandatoryBooks.map(b => {
                const isDone = b.status === 'read';
                const bg = b.spineColor || '#2a211b';
                const fg = M.getContrastText(bg);
                return `
                  <article class="annual-mandatory-card ${isDone ? 'is-done' : ''}" data-open-book="${b.id}">
                    <div class="annual-mandatory-cover" style="background:${bg};color:${fg}">
                      ${b.coverUrl
                        ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="Capa de ${M.escapeHtml(b.title)}" loading="lazy" />`
                        : `<span class="read-placeholder-icon" aria-hidden="true">${icon('bookOpen', 18)}</span>`}
                    </div>
                    <div class="annual-mandatory-info">
                      <div class="annual-mandatory-book-title" title="${M.escapeHtml(b.title)}">${M.escapeHtml(b.title)}</div>
                      <div class="annual-mandatory-book-author" title="${M.escapeHtml(b.author)}">${M.escapeHtml(b.author || '')}</div>
                      <button type="button" class="annual-mandatory-check-btn ${isDone ? 'is-done' : ''}" data-quick-read-mandatory="${b.id}" title="${isDone ? 'Concluído' : 'Marcar como lido hoje'}">
                        ${icon(isDone ? 'checkCircle' : 'check', 12)} ${isDone ? 'Lido' : 'Marcar lido'}
                      </button>
                    </div>
                  </article>
                `;
              }).join('')}
              <button type="button" class="annual-mandatory-add-slot" id="btn-overview-add-mandatory-slot" title="Adicionar ou editar leituras obrigatórias">
                ${icon('plus', 18)}
                <span>Adicionar</span>
              </button>
            </div>
          `}
        </div>
      </section>
    ` : `
      <section class="annual-goal-hero is-empty" id="annual-goal-hero" aria-label="Definir meta de leitura de ${curYear}">
        <div class="annual-goal-empty-inner">
          <div class="annual-goal-title-block">
            <span class="annual-goal-emblem">${icon('trophy', 22)}</span>
            <div>
              <div class="annual-goal-eyebrow">Meta do Ano • ${curYear}</div>
              <h2 class="annual-goal-heading">Defina sua Meta de Leitura de ${curYear}</h2>
              <p class="table-meta" style="margin:4px 0 0;font-size:0.84rem">
                Escolha quantos livros deseja ler este ano e selecione suas leituras obrigatórias para acompanhar o progresso aqui na frente.
              </p>
            </div>
          </div>
          <button type="button" class="btn btn-primary" id="btn-overview-setup-goal">
            ${icon('trophy', 15)} Definir Meta de ${curYear}
          </button>
        </div>
      </section>
    `;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Principal</h1>
          <p class="page-subtitle">Visão geral do seu acervo e da sua jornada literária em ${curYear}.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="overview-go-raffle">
            ${icon('shuffle', 16)} Sortear Leitura
          </button>
          <button type="button" class="btn btn-primary" id="overview-add-book">
            ${icon('plus', 16)} Adicionar Livro
          </button>
        </div>
      </div>

      <!-- 1. Destaque: Meta do Ano + Projeção + Leituras Obrigatórias -->
      ${annualGoalHtml}

      <!-- 2. Índices Gerais do Acervo Completo -->
      <section class="kpi-grid" aria-label="Índices gerais do acervo completo">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Acervo Total</span>
            <span class="kpi-icon">${icon('library', 17)}</span>
          </div>
          <div class="kpi-value">${owned.length}</div>
          <div class="kpi-detail">${physBooks.length} físicos • ${digBooks.length} digitais</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Livros Lidos</span>
            <span class="kpi-icon green">${icon('checkCircle', 17)}</span>
          </div>
          <div class="kpi-value">${allRead.length}</div>
          <div class="kpi-detail">${readPct}% do acervo • <strong>${readThisYearCount} em ${curYear}</strong></div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Não Lidos</span>
            <span class="kpi-icon amber">${icon('bookmark', 17)}</span>
          </div>
          <div class="kpi-value">${ownedUnread.length}</div>
          <div class="kpi-detail">${unreadPct}% pendente${wishCount + somedayCount > 0 ? ` • ${wishCount + somedayCount} desejos` : ''}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Páginas Lidas</span>
            <span class="kpi-icon blue">${icon('bookOpen', 17)}</span>
          </div>
          <div class="kpi-value">${totalPagesRead.toLocaleString('pt-BR')}</div>
          <div class="kpi-detail">Média ${avgRating} ★ • ${totalFavs} favoritado${totalFavs === 1 ? '' : 's'}</div>
        </div>
      </section>

      <!-- 3. Próximas Leituras / Fila Imediata (TBR) -->
      <section class="overview-strip-section" id="overview-tbr-section" aria-label="Próximas leituras e fila imediata">
        <div class="overview-recent-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h2 class="overview-section-title">Próximas Leituras</h2>
            <span class="split-pill">Fila Imediata • TBR</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-secondary btn-xs" id="btn-overview-toggle-tbr-picker">
              ${icon('pin', 12)} ${tbrPickerOpen ? 'Fechar seleção' : 'Fixar livro'}
            </button>
            <button type="button" class="btn btn-ghost btn-xs" id="btn-overview-tbr-raffle">
              ${icon('shuffle', 12)} Sortear
            </button>
          </div>
        </div>

        ${tbrPickerOpen ? `
          <div class="book-picker-panel" id="overview-tbr-picker" style="margin-bottom:14px">
            <div class="book-picker-toolbar">
              <div class="search-input-wrap" style="flex:1">
                <span class="search-icon">${icon('search', 14)}</span>
                <input type="search" class="form-input" id="tbr-picker-search" placeholder="Buscar livro por título, autor ou saga para fixar na Fila Imediata..." value="${M.escapeHtml(tbrPickerQuery)}" />
              </div>
            </div>
            ${tbrCandidates.length === 0 ? `
              <div class="book-picker-empty">Nenhum livro encontrado.</div>
            ` : `
              <div class="book-picker-grid" id="tbr-picker-scroll-box">
                ${tbrCandidates.map(b => {
                  const isPinned = pinnedSet.has(b.id);
                  const st = M.getStatusMeta(b.status);
                  const bg = b.spineColor || '#4a3a2c';
                  const fg = M.getContrastText(bg);
                  return `
                    <button type="button" class="book-picker-item ${isPinned ? 'is-selected' : ''}" data-tbr-toggle="${b.id}" title="${isPinned ? 'Desafixar da Fila Imediata' : 'Fixar na Fila Imediata'}">
                      <span class="book-picker-check ${isPinned ? 'is-checked' : ''}" aria-hidden="true">
                        ${isPinned ? icon('check', 12) : ''}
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
                <span class="table-meta tabular">Mostrando <strong>${tbrCandidates.length}</strong> de ${tbrMatches.length} ${tbrMatches.length === 1 ? 'livro' : 'livros'}</span>
                ${tbrHasMore ? `
                  <button type="button" class="btn btn-secondary btn-xs" id="btn-tbr-picker-more">
                    ${icon('plus', 12)} Mostrar mais (${Math.min(40, tbrMatches.length - tbrCandidates.length)})
                  </button>
                ` : ''}
              </div>
            `}
          </div>
        ` : ''}

        ${tbrItems.length === 0 ? `
          <div class="overview-strip-empty">
            <span>Nenhum livro na Fila Imediata ainda. Fixe suas próximas leituras ou use <strong>Sortear Leitura</strong>.</span>
          </div>
        ` : `
          <div class="overview-tbr-grid">
            ${tbrItems.map(({ book: b, source }) => {
              const bg = b.spineColor || '#2a211b';
              const fg = M.getContrastText(bg);
              const sourceLabel = source === 'pinned'
                ? 'Fixado'
                : (source === 'someday_asap'
                  ? 'O quanto antes'
                  : (source === 'someday_semester'
                    ? 'Próx. semestre'
                    : (source === 'raffled' ? 'Sorteado' : 'Sugerido')));
              const sourceCls = (source === 'someday_asap' || source === 'someday_semester') ? 'pinned' : source;
              return `
                <article class="read-cover-card overview-tbr-card" data-open-book="${b.id}">
                  <div class="read-card-cover ${b.coverUrl ? 'has-cover-img' : 'is-placeholder-cover'}" style="background:${bg};color:${fg}">
                    ${b.coverUrl
                      ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="Capa de ${M.escapeHtml(b.title)}" loading="lazy" />`
                      : `<span class="read-placeholder-icon" aria-hidden="true">${icon('bookOpen', 22)}</span>`}
                  </div>
                  <div class="read-card-meta">
                    <h3 class="read-card-title" title="${M.escapeHtml(b.title)}">${M.escapeHtml(b.title)}</h3>
                    <div class="read-card-author" title="${M.escapeHtml(b.author)}">${M.escapeHtml(b.author)}</div>
                    <div class="overview-card-foot">
                      <span class="overview-source-tag is-${sourceCls}">${sourceLabel}</span>
                      <div style="display:flex;align-items:center;gap:2px">
                        <button type="button" class="overview-mini-icon-btn ${source === 'pinned' ? 'is-active' : ''}" data-tbr-toggle="${b.id}" title="${source === 'pinned' ? 'Desafixar da Fila Imediata' : 'Fixar na Fila Imediata'}" aria-label="${source === 'pinned' ? 'Desafixar da Fila Imediata' : 'Fixar na Fila Imediata'}">
                          ${icon(source === 'pinned' ? 'x' : 'pin', 12)}
                        </button>
                        ${source === 'raffled' ? `
                          <button type="button" class="overview-mini-icon-btn" data-tbr-dismiss="${b.id}" title="Remover dos sorteados recentes" aria-label="Remover dos sorteados recentes">
                            ${icon('x', 12)}
                          </button>
                        ` : ''}
                      </div>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <!-- 4. Visão Rápida de Favoritos -->
      <section class="overview-strip-section" id="overview-favorites-section" aria-label="Seus livros favoritos">
        <div class="overview-recent-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h2 class="overview-section-title">Seus Favoritos</h2>
            <span class="split-pill tabular">${favStrip.totalFavs} ${favStrip.totalFavs === 1 ? 'favoritado' : 'favoritados'}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            ${favStrip.totalFavs > 1 ? `
              <button type="button" class="btn btn-ghost btn-xs" id="btn-overview-shuffle-favs" title="Rotacionar os favoritos exibidos">
                ${icon('shuffle', 12)} Embaralhar
              </button>
            ` : ''}
            ${favStrip.totalFavs > 0 ? `
              <button type="button" class="btn btn-ghost btn-xs" id="btn-overview-all-favs">
                Ver todos ${icon('arrowRight', 13)}
              </button>
            ` : ''}
          </div>
        </div>

        ${favStrip.totalFavs === 0 ? `
          <div class="overview-strip-empty">
            <span>Nenhum favorito marcado ainda. Clique no coração na ficha de qualquer livro para destacá-lo aqui.</span>
          </div>
        ` : `
          <div class="overview-fav-grid">
            ${favStrip.items.map(b => {
              const bg = b.spineColor || '#2a211b';
              const fg = M.getContrastText(bg);
              return `
                <article class="read-cover-card overview-fav-card" data-open-book="${b.id}">
                  <div class="read-card-cover ${b.coverUrl ? 'has-cover-img' : 'is-placeholder-cover'}" style="background:${bg};color:${fg}">
                    ${b.coverUrl
                      ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="Capa de ${M.escapeHtml(b.title)}" loading="lazy" />`
                      : `<span class="read-placeholder-icon" aria-hidden="true">${icon('bookOpen', 22)}</span>`}
                  </div>
                  <div class="read-card-meta">
                    <h3 class="read-card-title" title="${M.escapeHtml(b.title)}">${M.escapeHtml(b.title)}</h3>
                    <div class="read-card-author" title="${M.escapeHtml(b.author)}">${M.escapeHtml(b.author)}</div>
                    <div class="overview-card-foot">
                      <span class="minimal-seals-group">
                        <span class="overview-fav-seal" title="Favoritado">${icon('heartFilled', 12)}</span>
                        ${b.autographed ? `<span class="minimal-seal-icon is-autograph" title="Exemplar autografado">${icon('feather', 11)}</span>` : ''}
                        ${Number(b.rating) >= 5 ? `<span class="minimal-seal-icon is-five-star" title="5 estrelas">${icon('starFilled', 10)}</span>` : ''}
                      </span>
                      ${renderGoldStarsMini(b.rating)}
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <!-- 4b. Pilha de Leitura (Torre de Livros) -->
      <section class="overview-strip-section" id="reading-tower-card" aria-label="Pilha de leitura em torre de livros">
        <div class="overview-recent-head" style="margin-bottom:12px">
          <div>
            <h2 class="overview-section-title">Pilha de Leitura (Torre de Livros)</h2>
            <p class="table-meta" style="margin:2px 0 0">Altura estimada com base nas páginas (~0,006 cm/pág. + 0,3 cm de capa).</p>
          </div>
          <div class="segmented-group" role="group" aria-label="Alternar pilha de leitura">
            <button type="button" class="seg-btn ${overviewTowerMode === 'read_year' ? 'active' : ''}" data-tower-mode="read_year">
              Lidos em ${curYear} (${towerReadYearItems.length})
            </button>
            <button type="button" class="seg-btn ${overviewTowerMode === 'unread' ? 'active' : ''}" data-tower-mode="unread">
              Não Lidos (${towerUnreadItems.length})
            </button>
          </div>
        </div>

        <div class="reading-tower-layout">
          <div class="reading-tower-stage" aria-label="Torre visual de livros empilhados">
            ${towerItems.length === 0 ? `
              <div class="reading-tower-empty">
                ${icon('layers', 26)}
                <p>${overviewTowerMode === 'unread' ? 'Nenhum livro não lido no acervo.' : `Nenhum livro concluído com data de ${curYear} ainda.`}</p>
              </div>
            ` : `
              <div class="reading-tower-stack">
                ${towerHiddenCount > 0 ? `<div class="tower-more-pill">+ ${towerHiddenCount} livro${towerHiddenCount === 1 ? '' : 's'} na pilha</div>` : ''}
                ${towerDisplayItems.map((it, idx) => {
                  const b = it.book;
                  const bg = b.spineColor || '#4a3a2c';
                  const fg = M.getContrastText(bg);
                  const effPages = it.pages > 0 ? it.pages : 260;
                  const scaleFactor = towerDisplayItems.length > 16 ? 0.72 : 1;
                  const slabH = Math.max(16, Math.min(42, Math.round((12 + effPages * 0.042) * scaleFactor)));
                  const hash = (b.title || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
                  const widthPct = 78 + ((hash + idx * 7) % 21);
                  const shiftPx = ((hash + idx * 13) % 13) - 6;
                  const cmTxt = `${it.cm.toFixed(1).replace('.', ',')} cm`;
                  const tip = `<strong>${M.escapeHtml(b.title)}</strong><br>${M.escapeHtml(b.author || '')}<br>${it.pages ? `${it.pages} págs.` : 'Págs. não inf.'} • ~${cmTxt}`;
                  return `
                    <button type="button"
                            class="tower-book-slab"
                            data-open-book="${b.id}"
                            data-tip="${tip}"
                            style="background:${bg};color:${fg};height:${slabH}px;width:${widthPct}%;transform:translateX(${shiftPx}px)">
                      <span class="tower-slab-title">${M.escapeHtml(b.title)}</span>
                      <span class="tower-slab-meta tabular">${it.pages ? `${it.pages}p` : cmTxt}</span>
                    </button>
                  `;
                }).join('')}
              </div>
              <div class="reading-tower-base" aria-hidden="true"></div>
            `}
          </div>

          <div class="reading-tower-metrics">
            <div class="tower-eyebrow">${overviewTowerMode === 'unread' ? 'Pilha Pendente' : `Altura Lida em ${curYear}`}</div>
            <div class="tower-height-big tabular">${M.escapeHtml(formatTowerHeight(towerTotalCm))}</div>
            <p class="tower-fun-phrase">${towerPhrase}</p>
            <p class="tower-comparison">${M.escapeHtml(getTowerHeightComparison(towerTotalCm, overviewTowerMode === 'unread'))}</p>
            <div class="tower-stats-pills">
              <span class="tower-stat-pill tabular">${icon('book', 13)} ${towerItems.length} ${towerItems.length === 1 ? 'volume' : 'volumes'}</span>
              <span class="tower-stat-pill tabular">${icon('bookOpen', 13)} ${towerTotalPages.toLocaleString('pt-BR')} páginas</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 5. Resumo Rápido por Acervo (Atalhos para cada aba dedicada) -->
      <section class="overview-collections-grid" aria-label="Resumo por acervo">
        <button type="button" class="overview-collection-card" data-overview-go="home">
          <div class="overview-col-head">
            <span class="overview-col-icon">${icon('library', 18)}</span>
            <div style="flex:1;min-width:0">
              <div class="overview-col-title">Estante Física</div>
              <div class="table-meta">${physBooks.length} ${physBooks.length === 1 ? 'livro' : 'livros'} na estante</div>
            </div>
            <span class="overview-col-arrow">${icon('chevronRight', 16)}</span>
          </div>
          <div class="overview-col-bar"><div class="overview-col-bar-fill" style="width:${physPct}%"></div></div>
          <div class="overview-col-foot">
            <span><strong>${physRead}</strong> lidos (${physPct}%)</span>
            <span>${physUnread} não lidos</span>
          </div>
        </button>

        <button type="button" class="overview-collection-card" data-overview-go="digital">
          <div class="overview-col-head">
            <span class="overview-col-icon">${icon('tablet', 18)}</span>
            <div style="flex:1;min-width:0">
              <div class="overview-col-title">Acervo Digital</div>
              <div class="table-meta">${digEbooks} eBooks • ${digAudio} audiolivros</div>
            </div>
            <span class="overview-col-arrow">${icon('chevronRight', 16)}</span>
          </div>
          <div class="overview-col-bar"><div class="overview-col-bar-fill" style="width:${digPct}%"></div></div>
          <div class="overview-col-foot">
            <span><strong>${digRead}</strong> lidos (${digPct}%)</span>
            <span>${digUnread} não lidos</span>
          </div>
        </button>

        <button type="button" class="overview-collection-card" data-overview-go="read">
          <div class="overview-col-head">
            <span class="overview-col-icon">${icon('checkCircle', 18)}</span>
            <div style="flex:1;min-width:0">
              <div class="overview-col-title">Livros Lidos</div>
              <div class="table-meta">${allRead.length} concluídos no total</div>
            </div>
            <span class="overview-col-arrow">${icon('chevronRight', 16)}</span>
          </div>
          <div class="overview-col-bar"><div class="overview-col-bar-fill" style="width:${readPct}%"></div></div>
          <div class="overview-col-foot">
            <span><strong>${readThisYearCount}</strong> em ${curYear}</span>
            <span>Média ${avgRating} ★</span>
          </div>
        </button>
      </section>

      <!-- 6. Últimas Leituras do Ano -->
      ${recentReads.length > 0 ? `
        <section class="overview-recent-section" aria-label="Últimas leituras de ${curYear}">
          <div class="overview-recent-head">
            <div>
              <h2 class="overview-section-title">Últimas Leituras de ${curYear}</h2>
              <p class="table-meta" style="margin:2px 0 0">Concluídos recentemente na sua jornada do ano.</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-overview-go="read">
              Ver todos os lidos ${icon('arrowRight', 14)}
            </button>
          </div>
          <div class="overview-recent-grid">
            ${recentReads.map(b => {
              const bg = b.spineColor || '#2a211b';
              const fg = M.getContrastText(bg);
              return `
                <article class="read-cover-card" data-open-book="${b.id}">
                  <div class="read-card-cover ${b.coverUrl ? 'has-cover-img' : 'is-placeholder-cover'}" style="background:${bg};color:${fg}">
                    ${b.coverUrl
                      ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="Capa de ${M.escapeHtml(b.title)}" loading="lazy" />`
                      : `<span class="read-placeholder-icon" aria-hidden="true">${icon('bookOpen', 22)}</span>`}
                  </div>
                  <div class="read-card-meta">
                    <h3 class="read-card-title" title="${M.escapeHtml(b.title)}">${M.escapeHtml(b.title)}</h3>
                    <div class="read-card-author" title="${M.escapeHtml(b.author)}">${M.escapeHtml(b.author)}</div>
                    <div class="read-card-rating-row">
                      ${renderGoldStarsMini(b._latestRating || b.rating)}
                      <span class="minimal-seals-group">
                        ${b.favorite ? `<span class="minimal-seal-icon is-fav" title="Favoritado">${icon('heartFilled', 11)}</span>` : ''}
                        ${b.autographed ? `<span class="minimal-seal-icon is-autograph" title="Exemplar autografado">${icon('feather', 11)}</span>` : ''}
                        ${(b._latestReadDate || b.readDate) ? `<span class="table-meta" style="font-size:0.72rem">${M.escapeHtml(formatReadDateShort(b._latestReadDate || b.readDate))}</span>` : ''}
                      </span>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </section>
      ` : ''}
    `;

    // Bindings
    const btnAdd = container.querySelector('#overview-add-book');
    if (btnAdd) btnAdd.addEventListener('click', () => actions.openAddBook());
    const btnRaffle = container.querySelector('#overview-go-raffle');
    if (btnRaffle) btnRaffle.addEventListener('click', () => actions.openRaffleModal());
    const btnTbrRaffle = container.querySelector('#btn-overview-tbr-raffle');
    if (btnTbrRaffle) btnTbrRaffle.addEventListener('click', () => actions.openRaffleModal());

    const openGoalSetup = focusMandatory => actions.openAnnualGoalModal({ focusMandatory });
    ['#btn-overview-setup-goal', '#btn-overview-edit-goal'].forEach(sel => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener('click', () => openGoalSetup(false));
    });
    ['#btn-overview-manage-mandatory', '#btn-overview-add-mandatory', '#btn-overview-pick-mandatory', '#btn-overview-add-mandatory-slot'].forEach(sel => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener('click', () => openGoalSetup(true));
    });

    const toggleTbrPickerBtn = container.querySelector('#btn-overview-toggle-tbr-picker');
    if (toggleTbrPickerBtn) {
      toggleTbrPickerBtn.addEventListener('click', () => {
        tbrPickerOpen = !tbrPickerOpen;
        render(container, state, actions);
        if (tbrPickerOpen) {
          const inp = container.querySelector('#tbr-picker-search');
          if (inp) inp.focus();
        }
      });
    }

    const tbrSearchInp = container.querySelector('#tbr-picker-search');
    if (tbrSearchInp) {
      tbrSearchInp.addEventListener('input', () => {
        tbrPickerQuery = tbrSearchInp.value;
        tbrPickerLimit = 40;
        const pos = tbrSearchInp.selectionStart || tbrPickerQuery.length;
        render(container, state, actions);
        const nextInp = container.querySelector('#tbr-picker-search');
        if (nextInp) {
          nextInp.focus();
          try { nextInp.setSelectionRange(pos, pos); } catch { /* ignore */ }
        }
      });
    }

    const tbrMoreBtn = container.querySelector('#btn-tbr-picker-more');
    if (tbrMoreBtn) {
      tbrMoreBtn.addEventListener('click', () => {
        const prevScroll = (container.querySelector('#tbr-picker-scroll-box') || {}).scrollTop || 0;
        tbrPickerLimit += 40;
        render(container, state, actions);
        const box = container.querySelector('#tbr-picker-scroll-box');
        if (box) box.scrollTop = prevScroll;
      });
    }

    container.querySelectorAll('[data-tbr-toggle]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const prevScroll = (container.querySelector('#tbr-picker-scroll-box') || {}).scrollTop || 0;
        if (actions.toggleTbrBook) actions.toggleTbrBook(btn.dataset.tbrToggle, false);
        const box = container.querySelector('#tbr-picker-scroll-box');
        if (box) box.scrollTop = prevScroll;
      });
    });

    container.querySelectorAll('[data-tbr-dismiss]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        if (actions.dismissRaffledTbr) actions.dismissRaffledTbr(btn.dataset.tbrDismiss);
      });
    });

    const shuffleFavsBtn = container.querySelector('#btn-overview-shuffle-favs');
    if (shuffleFavsBtn) {
      shuffleFavsBtn.addEventListener('click', () => {
        shuffleFavorites(activeBooks.filter(b => b.favorite));
        render(container, state, actions);
      });
    }

    const allFavsBtn = container.querySelector('#btn-overview-all-favs');
    if (allFavsBtn) {
      allFavsBtn.addEventListener('click', () => {
        if (actions.openCatalogFavorites) actions.openCatalogFavorites();
        else actions.navigate('catalog');
      });
    }

    container.querySelectorAll('[data-tower-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        overviewTowerMode = btn.dataset.towerMode;
        render(container, state, actions);
      });
    });

    if (window.LibApp.Charts && window.LibApp.Charts.bindTooltips) {
      window.LibApp.Charts.bindTooltips(container);
    }

    container.querySelectorAll('[data-overview-go]').forEach(btn => {
      btn.addEventListener('click', () => actions.navigate(btn.dataset.overviewGo));
    });

    container.querySelectorAll('[data-quick-read-mandatory]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.quickToggleMandatoryBookRead(btn.dataset.quickReadMandatory);
      });
    });

    container.querySelectorAll('[data-open-book]').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('[data-quick-read-mandatory]') || e.target.closest('[data-tbr-toggle]') || e.target.closest('[data-tbr-dismiss]')) return;
        actions.openBookDetail(el.dataset.openBook);
      });
    });
  }

  return { render, computeAnnualProjection };
})();
