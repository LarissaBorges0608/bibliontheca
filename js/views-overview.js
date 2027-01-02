/* ============================================================
   BIBLIONTHECA — Aba Principal (Visão Geral + Meta do Ano + Leituras Obrigatórias)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewOverview = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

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

    // Meta Principal do Ano + Leituras Obrigatórias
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

    // Recentes concluídos no ano (usando data da leitura individual mais recente)
    const recentReads = [...readThisYear]
      .sort((a, b) => String(b._latestReadDate || b.readDate || '').localeCompare(String(a._latestReadDate || a.readDate || '')))
      .slice(0, 6);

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
                      ${isDone ? `<span class="annual-mandatory-seal" title="Concluído">${icon('check', 11)}</span>` : ''}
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

      <!-- 1. Destaque: Meta do Ano + Leituras Obrigatórias -->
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

      <!-- 3. Resumo Rápido por Acervo (Atalhos para cada aba dedicada) -->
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

      <!-- 4. Últimas Leituras do Ano -->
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
                      ${(b._latestReadDate || b.readDate) ? `<span class="table-meta" style="font-size:0.72rem">${M.escapeHtml(formatReadDateShort(b._latestReadDate || b.readDate))}</span>` : ''}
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
    if (btnRaffle) btnRaffle.addEventListener('click', () => actions.openRaffleJarModal());

    const openGoalSetup = focusMandatory => actions.openAnnualGoalModal({ focusMandatory });
    ['#btn-overview-setup-goal', '#btn-overview-edit-goal'].forEach(sel => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener('click', () => openGoalSetup(false));
    });
    ['#btn-overview-manage-mandatory', '#btn-overview-add-mandatory', '#btn-overview-pick-mandatory', '#btn-overview-add-mandatory-slot'].forEach(sel => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener('click', () => openGoalSetup(true));
    });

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
        if (e.target.closest('[data-quick-read-mandatory]')) return;
        actions.openBookDetail(el.dataset.openBook);
      });
    });
  }

  return { render };
})();
