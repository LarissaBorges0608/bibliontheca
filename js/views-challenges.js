/* ============================================================
   BIBLIOTHECA — Desafios & Metas (Estética Dark Academia, sem emojis)
   Metas por Período, Desafios Prontos Interativos e Desafios Personalizados
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewChallenges = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  let activeSubTab = 'checklist'; // 'checklist' | 'longterm'
  let checklistStatusFilter = 'all'; // 'all' | 'pending' | 'completed'
  let checklistCategoryFilter = 'all';
  let checklistSearch = '';

  function isBookInDateRange(book, startDate, endDate) {
    const ref = book.readDate || book.acquisitionDate || '';
    if (!ref) return false;
    if (startDate && ref < startDate) return false;
    if (endDate && ref > endDate) return false;
    return true;
  }

  function resolveGoalCycle(goal) {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth(); // 0..11
    const monthsPT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    // Backward compatibility with legacy periodType
    let dtype = goal.durationType;
    if (!dtype) {
      if (goal.periodType === 'current_year') dtype = 'recurring_annual';
      else if (goal.periodType === 'next_year' || goal.periodType === 'custom_date') dtype = 'specific_dates';
      else dtype = 'specific_dates';
    }

    if (dtype === 'recurring_annual') {
      return {
        durationType: dtype,
        isRecurring: true,
        cycleKey: String(y),
        startDate: `${y}-01-01`,
        deadlineDate: `${y}-12-31`,
        typeBadge: `Recorrente anual • ${y}`
      };
    }

    if (dtype === 'recurring_monthly') {
      const mm = String(m + 1).padStart(2, '0');
      const lastDay = new Date(y, m + 1, 0).getDate();
      return {
        durationType: dtype,
        isRecurring: true,
        cycleKey: `${y}-${mm}`,
        startDate: `${y}-${mm}-01`,
        deadlineDate: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
        typeBadge: `Recorrente mensal • ${monthsPT[m]}/${y}`
      };
    }

    if (dtype === 'recurring_semestral') {
      const isFirst = m < 6;
      return {
        durationType: dtype,
        isRecurring: true,
        cycleKey: `${y}-${isFirst ? 'S1' : 'S2'}`,
        startDate: isFirst ? `${y}-01-01` : `${y}-07-01`,
        deadlineDate: isFirst ? `${y}-06-30` : `${y}-12-31`,
        typeBadge: `Recorrente semestral • ${isFirst ? '1º' : '2º'} Sem/${y}`
      };
    }

    if (dtype === 'duration_count') {
      const val = Math.max(1, Number(goal.durationValue) || 30);
      const unit = goal.durationUnit === 'months' ? 'months' : 'days';
      const start = goal.startDate || now.toISOString().slice(0, 10);
      const end = goal.deadlineDate || M.addDurationToDate(start, val, unit);
      const unitLabel = unit === 'months' ? (val === 1 ? 'mês' : 'meses') : (val === 1 ? 'dia' : 'dias');
      return {
        durationType: dtype,
        isRecurring: false,
        cycleKey: 'duration',
        startDate: start,
        deadlineDate: end,
        typeBadge: `${val} ${unitLabel} • Até ${M.formatDateBR(end)}`
      };
    }

    if (dtype === 'continuous') {
      return {
        durationType: dtype,
        isRecurring: false,
        cycleKey: 'continuous',
        startDate: '',
        deadlineDate: '',
        typeBadge: 'Sem prazo (Contínua)'
      };
    }

    // specific_dates
    const end = goal.deadlineDate || '';
    const start = goal.startDate || '';
    return {
      durationType: 'specific_dates',
      isRecurring: false,
      cycleKey: 'specific',
      startDate: start,
      deadlineDate: end,
      typeBadge: end ? `Até ${M.formatDateBR(end)}` : 'Prazo específico'
    };
  }

  function evaluateGoal(goal, allBooks) {
    const cycle = resolveGoalCycle(goal);
    const linkedSet = new Set(goal.linkedBookIds || []);
    const matched = [];
    const seen = new Set();

    allBooks.filter(b => !M.isFormer(b)).forEach(b => {
      const isLinked = linkedSet.has(b.id);
      const inRange = cycle.durationType === 'continuous'
        ? true
        : isBookInDateRange(b, cycle.startDate, cycle.deadlineDate);
      const autoMatch = goal.autoCountPeriod && b.status === 'read' && inRange;
      if (isLinked || autoMatch) {
        if (!seen.has(b.id)) {
          seen.add(b.id);
          matched.push(b);
        }
      }
    });

    const booksCount = matched.length;
    const targetBooks = Math.max(1, Number(goal.targetBooks) || 1);
    const booksPct = Math.min(100, Math.round((booksCount / targetBooks) * 100));
    const booksRemaining = Math.max(0, targetBooks - booksCount);

    const pagesCount = matched.reduce((s, b) => s + (Number(b.pages) || 0), 0);
    const targetPages = Number(goal.targetPages) || 0;
    const pagesPct = targetPages > 0 ? Math.min(100, Math.round((pagesCount / targetPages) * 100)) : 0;

    const daysLeft = cycle.deadlineDate ? M.getDaysUntil(cycle.deadlineDate) : null;
    let daysLabel = cycle.durationType === 'continuous' ? 'Contínua (sem prazo)' : 'Sem prazo definido';
    if (daysLeft !== null) {
      if (daysLeft > 1) daysLabel = `Restam ${daysLeft} dias`;
      else if (daysLeft === 1) daysLabel = 'Resta 1 dia';
      else if (daysLeft === 0) daysLabel = 'Último dia do prazo';
      else daysLabel = `Encerrado há ${Math.abs(daysLeft)} dias`;
    }

    const history = Array.isArray(goal.cycleHistory) ? goal.cycleHistory : [];

    return {
      goal,
      cycle,
      isRecurring: cycle.isRecurring,
      history,
      matchedBooks: matched,
      booksCount,
      targetBooks,
      booksPct,
      booksRemaining,
      pagesCount,
      targetPages,
      pagesPct,
      daysLeft,
      daysLabel,
      periodLabel: cycle.typeBadge
    };
  }

  function evaluatePresets(state) {
    const allBooks = state.books.filter(b => !M.isFormer(b));
    const readBooks = allBooks.filter(b => b.status === 'read');
    const cfg = (state.challenges && state.challenges.presetConfig) || {};
    const links = (state.challenges && state.challenges.presetLinks) || {};

    function mergeManual(autoList, presetId) {
      const manualIds = new Set(links[presetId] || []);
      const map = new Map();
      autoList.forEach(b => map.set(b.id, b));
      allBooks.forEach(b => {
        if (manualIds.has(b.id) && !map.has(b.id)) map.set(b.id, b);
      });
      return [...map.values()];
    }

    // 1. Desafio de A a Z (Título ignorando artigos ou Autor)
    const azMode = cfg.azMode === 'author' ? 'author' : 'title';
    const azBooks = mergeManual(readBooks, 'az');
    const azMap = {};
    ALPHABET.forEach(l => { azMap[l] = []; });
    azBooks.forEach(b => {
      const sourceText = azMode === 'author' ? b.author : M.stripLeadingArticle(b.title);
      const letter = M.getAlphabetLetter(sourceText);
      if (letter && azMap[letter]) azMap[letter].push(b);
    });
    const azFilled = ALPHABET.filter(l => azMap[l].length > 0).length;

    // 2. Volta ao Mundo (integrado com WorldMap)
    const worldTarget = Number(cfg.worldTarget) || 8;
    const worldBooks = mergeManual(readBooks, 'world');
    const countryStats = window.LibApp.WorldMap
      ? window.LibApp.WorldMap.computeCountryData(state.books, state.authorsMeta)
      : new Map();
    const conqueredCountries = [];
    countryStats.forEach(entry => {
      if (entry.readBooks.length > 0) conqueredCountries.push(entry);
    });
    conqueredCountries.sort((a, b) => b.readBooks.length - a.readBooks.length || a.name.localeCompare(b.name, 'pt-BR'));

    // 3. Arco-íris da Estante
    const rainbowBooks = mergeManual(readBooks, 'rainbow');
    const rainbowFamilies = M.COLOR_FAMILIES.map(fam => ({
      ...fam,
      books: rainbowBooks.filter(b => M.getColorFamily(b.spineColor) === fam.id)
    }));
    const rainbowDone = rainbowFamilies.filter(f => f.books.length > 0).length;

    // 4. Desencalha Estante
    const desencalhaTarget = Number(cfg.desencalhaTarget) || 5;
    const autoDesencalha = readBooks.filter(b => b.acquisitionDate && M.getMonthsSince(b.acquisitionDate) >= 12);
    const desencalhaBooks = mergeManual(autoDesencalha, 'desencalha');

    // 5. Maratona de Sagas
    const sagasTarget = Number(cfg.sagasTarget) || 3;
    const allSeries = M.groupSeries(state.books, state.seriesMeta, 'reading');
    const completedSeries = allSeries.filter(s => s.expectedTotal > 0 && s.readCount >= s.expectedTotal);
    const sagaReadBooks = mergeManual(readBooks.filter(b => b.seriesName && b.seriesType !== 'standalone'), 'sagas');

    // 6. Tijolão (+500 páginas)
    const tijolaoPages = Number(cfg.tijolaoPages) || 500;
    const tijolaoTarget = Number(cfg.tijolaoTarget) || 3;
    const tijolaoBooks = mergeManual(readBooks.filter(b => Number(b.pages) >= tijolaoPages), 'tijolao');

    // 7. Autores Nacionais
    const nacionaisTarget = Number(cfg.nacionaisTarget) || 5;
    const nacionaisBooks = mergeManual(readBooks.filter(b => b.origin === 'national'), 'nacionais');

    // 8. Variedade: Clássicos, Gêneros & Formatos
    const varietyBooks = mergeManual(readBooks, 'variedade');
    const distinctGenres = [...new Set(varietyBooks.map(b => b.genre).filter(Boolean))];
    const formatGroupsRead = [
      { id: 'physical', label: 'Físico', done: varietyBooks.some(b => M.hasFormatGroup(b, 'physical')) },
      { id: 'digital', label: 'Digital (PDF/EPUB/Kindle)', done: varietyBooks.some(b => M.hasFormatGroup(b, 'digital')) },
      { id: 'audio', label: 'Audiolivro', done: varietyBooks.some(b => M.hasFormatGroup(b, 'audio')) }
    ];
    const classicsCount = varietyBooks.filter(b =>
      (b.genre || '').toLowerCase().includes('clássic') || (b.tags || []).some(t => t.toLowerCase().includes('clássic'))
    ).length;

    return [
      {
        id: 'az',
        kind: 'preset',
        iconName: 'bookOpen',
        title: 'Desafio de A a Z',
        subtitle: azMode === 'title' ? 'Inicial do título (ignorando artigos)' : 'Inicial do nome do(a) autor(a)',
        current: azFilled,
        target: 26,
        unit: 'letras',
        pct: Math.round((azFilled / 26) * 100),
        books: azBooks,
        extra: { azMode, azMap }
      },
      {
        id: 'world',
        kind: 'preset',
        iconName: 'compass',
        title: 'Volta ao Mundo',
        subtitle: 'Países diferentes lidos (integrado ao Mapa-Múndi)',
        current: conqueredCountries.length,
        target: worldTarget,
        unit: 'países',
        pct: Math.min(100, Math.round((conqueredCountries.length / worldTarget) * 100)),
        books: worldBooks,
        extra: { conqueredCountries }
      },
      {
        id: 'rainbow',
        kind: 'preset',
        iconName: 'palette',
        title: 'Arco-íris da Estante',
        subtitle: 'Um livro lido de cada família de cor de lombada',
        current: rainbowDone,
        target: M.COLOR_FAMILIES.length,
        unit: 'cores',
        pct: Math.round((rainbowDone / M.COLOR_FAMILIES.length) * 100),
        books: rainbowBooks,
        extra: { rainbowFamilies }
      },
      {
        id: 'desencalha',
        kind: 'preset',
        iconName: 'clock',
        title: 'Desencalha Estante',
        subtitle: 'Ler livros que estavam parados no acervo há mais tempo',
        current: desencalhaBooks.length,
        target: desencalhaTarget,
        unit: 'livros',
        pct: Math.min(100, Math.round((desencalhaBooks.length / desencalhaTarget) * 100)),
        books: desencalhaBooks,
        extra: {}
      },
      {
        id: 'sagas',
        kind: 'preset',
        iconName: 'layers',
        title: 'Maratona de Sagas',
        subtitle: 'Séries, duologias e trilogias concluídas no acervo',
        current: completedSeries.length,
        target: sagasTarget,
        unit: 'sagas concluídas',
        pct: Math.min(100, Math.round((completedSeries.length / sagasTarget) * 100)),
        books: sagaReadBooks,
        extra: { allSeries, completedSeries }
      },
      {
        id: 'tijolao',
        kind: 'preset',
        iconName: 'book',
        title: `Tijolão (+${tijolaoPages} págs.)`,
        subtitle: `Concluir obras longas com ${tijolaoPages} páginas ou mais`,
        current: tijolaoBooks.length,
        target: tijolaoTarget,
        unit: 'tijolões',
        pct: Math.min(100, Math.round((tijolaoBooks.length / tijolaoTarget) * 100)),
        books: tijolaoBooks,
        extra: { tijolaoPages }
      },
      {
        id: 'nacionais',
        kind: 'preset',
        iconName: 'flag',
        title: 'Literatura Nacional',
        subtitle: 'Prestigiando autores brasileiros presentes na estante',
        current: nacionaisBooks.length,
        target: nacionaisTarget,
        unit: 'nacionais',
        pct: Math.min(100, Math.round((nacionaisBooks.length / nacionaisTarget) * 100)),
        books: nacionaisBooks,
        extra: {}
      },
      {
        id: 'variedade',
        kind: 'preset',
        iconName: 'sparkles',
        title: 'Clássicos, Gêneros & Formatos',
        subtitle: 'Variedade de gêneros literários, clássicos e formatos',
        current: distinctGenres.length,
        target: 6,
        unit: 'gêneros lidos',
        pct: Math.min(100, Math.round((distinctGenres.length / 6) * 100)),
        books: varietyBooks,
        extra: { distinctGenres, formatGroupsRead, classicsCount }
      }
    ];
  }

  function evaluateCustomChallenge(ch, state) {
    const allBooks = state.books.filter(b => !M.isFormer(b));
    const linkedSet = new Set(ch.linkedBookIds || []);
    const matchedMap = new Map();

    // Sempre inclui livros vinculados manualmente
    allBooks.forEach(b => {
      if (linkedSet.has(b.id)) matchedMap.set(b.id, b);
    });

    const chCycle = resolveGoalCycle({
      durationType: ch.durationType || (ch.periodType === 'year' ? 'recurring_annual' : (ch.periodType === 'range' ? 'specific_dates' : 'continuous')),
      startDate: ch.startDate,
      deadlineDate: ch.endDate || ch.deadlineDate,
      durationValue: ch.durationValue,
      durationUnit: ch.durationUnit
    });

    if (ch.ruleType === 'auto_filter') {
      const f = ch.filter || {};
      allBooks.filter(b => b.status === 'read').forEach(b => {
        if (chCycle.durationType !== 'continuous' && (chCycle.startDate || chCycle.deadlineDate)) {
          if (!isBookInDateRange(b, chCycle.startDate, chCycle.deadlineDate)) return;
        }
        if (f.genre && b.genre !== f.genre) return;
        if (f.author && (b.author || '').trim().toLowerCase() !== f.author.trim().toLowerCase()) return;
        if (f.series && b.seriesName !== f.series) return;
        if (f.origin && b.origin !== f.origin) return;
        if (f.minPages && Number(b.pages) < Number(f.minPages)) return;
        if (f.format) {
          if (f.format === 'group_physical' && !M.hasFormatGroup(b, 'physical')) return;
          else if (f.format === 'group_digital' && !M.hasFormatGroup(b, 'digital')) return;
          else if (f.format === 'group_audio' && !M.hasFormatGroup(b, 'audio')) return;
          else if (!f.format.startsWith('group_') && !(b.formats || []).includes(f.format)) return;
        }
        matchedMap.set(b.id, b);
      });
    }

    const books = [...matchedMap.values()];
    let current = books.length;
    let target = Math.max(1, Number(ch.targetCount) || 1);
    let unit = 'livros';

    if (ch.ruleType === 'checklist') {
      const items = Array.isArray(ch.checklist) ? ch.checklist : [];
      current = items.filter(i => i.done).length;
      target = Math.max(1, items.length);
      unit = 'itens';
      items.forEach(it => {
        if (it.bookId) {
          const found = allBooks.find(b => b.id === it.bookId);
          if (found) matchedMap.set(found.id, found);
        }
      });
    }

    return {
      challenge: ch,
      cycle: chCycle,
      books: [...matchedMap.values()],
      current,
      target,
      unit,
      pct: Math.min(100, Math.round((current / target) * 100)),
      periodText: chCycle.typeBadge
    };
  }

  function render(container, state, actions) {
    const goals = (state.goals || []).map(g => evaluateGoal(g, state.books));
    const presets = evaluatePresets(state);
    const customList = ((state.challenges && state.challenges.custom) || []).map(ch => evaluateCustomChallenge(ch, state));
    const azMode = (state.challenges && state.challenges.presetConfig && state.challenges.presetConfig.azMode) || 'title';

    const totalCompletedPresets = presets.filter(p => p.pct >= 100).length;
    const totalCompletedCustom = customList.filter(c => c.pct >= 100).length;
    const Bank = window.LibApp.ChallengesBank;
    const bankNorm = Bank ? Bank.normalizeState(state.challengeBank) : { customItems: [], progress: {}, pinnedIds: [] };
    const allChecklistItems = Bank ? Bank.getAllItems(bankNorm) : [];
    const allCategories = Bank ? Bank.getAllCategories(bankNorm) : [];
    const booksById = new Map(state.books.map(b => [b.id, b]));

    const completedChecklistCount = allChecklistItems.filter(it => (bankNorm.progress[it.id] || {}).completed).length;
    const pendingChecklistCount = allChecklistItems.length - completedChecklistCount;
    const checklistPct = allChecklistItems.length > 0 ? Math.round((completedChecklistCount / allChecklistItems.length) * 100) : 0;

    const pinnedItems = (bankNorm.pinnedIds || [])
      .map(id => allChecklistItems.find(it => it.id === id))
      .filter(Boolean);

    const q = checklistSearch.trim().toLowerCase();
    const filteredChecklist = allChecklistItems.filter(it => {
      const p = bankNorm.progress[it.id] || { completed: false };
      if (checklistStatusFilter === 'pending' && p.completed) return false;
      if (checklistStatusFilter === 'completed' && !p.completed) return false;
      if (checklistCategoryFilter !== 'all' && it.category !== checklistCategoryFilter) return false;
      if (q && !`${it.title} ${it.category}`.toLowerCase().includes(q)) return false;
      return true;
    });

    function renderChecklistRow(it, isPinnedCard) {
      const p = bankNorm.progress[it.id] || { completed: false, linkedBookId: '' };
      const linkedBook = p.linkedBookId ? booksById.get(p.linkedBookId) : null;
      const isPinned = (bankNorm.pinnedIds || []).includes(it.id);
      const fg = linkedBook ? M.getContrastText(linkedBook.spineColor) : '#fff';

      return `
        <div class="checklist-item-row ${p.completed ? 'is-completed' : ''} ${isPinnedCard ? 'is-pinned-row' : ''}">
          <label class="chk-box-wrap" title="${p.completed ? 'Desmarcar conclusão' : 'Marcar como concluído'}">
            <input type="checkbox" class="chk-native-input" data-chk-toggle="${it.id}" ${p.completed ? 'checked' : ''} />
            <span class="chk-custom-box">${p.completed ? icon('check', 12) : ''}</span>
          </label>

          <div class="chk-main-col">
            <div class="chk-title-text">${M.escapeHtml(it.title)}</div>
            <div class="chk-meta-row">
              <span class="da-mini-chip">${M.escapeHtml(it.category)}</span>
              ${it.isCustom ? `<span class="badge" style="background:var(--accent-soft);color:var(--accent);font-size:0.68rem">Personalizado</span>` : ''}
            </div>
          </div>

          <div class="chk-right-col">
            ${linkedBook ? `
              <div class="chk-linked-book-pill" data-chk-open-book="${linkedBook.id}" title="Abrir ficha de ${M.escapeHtml(linkedBook.title)}">
                <div class="chk-book-mini-thumb" style="background:${linkedBook.spineColor};color:${fg}">
                  ${linkedBook.coverUrl ? `<img src="${M.escapeHtml(linkedBook.coverUrl)}" alt="" />` : M.escapeHtml((linkedBook.title || '?')[0].toUpperCase())}
                </div>
                <span class="chk-book-mini-title">${M.escapeHtml(linkedBook.title)}</span>
                <button type="button" class="chk-unlink-btn" data-chk-unlink="${it.id}" title="Desvincular livro">${icon('x', 11)}</button>
              </div>
            ` : `
              <button type="button" class="btn btn-secondary btn-xs" data-chk-pick-book="${it.id}">
                ${icon('book', 12)} Vincular livro
              </button>
            `}

            <button type="button" class="icon-btn chk-action-icon ${isPinned ? 'active' : ''}" data-chk-pin="${it.id}" title="${isPinned ? 'Desafixar do topo' : 'Destacar no topo'}">
              ${icon('bookmark', 13)}
            </button>

            ${it.isCustom ? `
              <button type="button" class="icon-btn chk-action-icon" data-chk-edit="${it.id}" title="Editar desafio">${icon('edit', 13)}</button>
              <button type="button" class="icon-btn chk-action-icon" style="color:var(--danger)" data-chk-del="${it.id}" title="Excluir desafio">${icon('trash', 13)}</button>
            ` : ''}
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="challenges-view">
        <div class="page-header">
          <div>
            <h1 class="page-title">Desafios & Metas</h1>
            <p class="page-subtitle">
              Checklist de desafios de 1 livro, sorteio por categorias e desafios de longo prazo.
            </p>
          </div>
          <div class="page-actions">
            <button type="button" class="btn btn-primary" id="btn-raffle-challenge">
              ${icon('shuffle', 15)} Sortear Desafio
            </button>
            ${activeSubTab === 'checklist' ? `
              <button type="button" class="btn btn-secondary" id="btn-add-checklist-item">
                ${icon('plus', 15)} Adicionar desafio
              </button>
            ` : `
              <button type="button" class="btn btn-secondary" id="btn-new-challenge-goal">
                ${icon('plus', 15)} Novo Desafio / Meta
              </button>
            `}
          </div>
        </div>

        <!-- Separação Clara: Desafios de 1 Livro vs. Longo Prazo / Coleção -->
        <div class="subtab-bar" role="tablist" aria-label="Tipo de desafios">
          <button type="button" role="tab" aria-selected="${activeSubTab === 'checklist'}" class="subtab-btn ${activeSubTab === 'checklist' ? 'active' : ''}" data-ch-subtab="checklist">
            ${icon('checkSquare', 15)} Desafios de 1 Livro (${completedChecklistCount}/${allChecklistItems.length})
          </button>
          <button type="button" role="tab" aria-selected="${activeSubTab === 'longterm'}" class="subtab-btn ${activeSubTab === 'longterm' ? 'active' : ''}" data-ch-subtab="longterm">
            ${icon('trophy', 15)} Longo Prazo & Metas (${goals.length + presets.length + customList.length})
          </button>
        </div>

        ${activeSubTab === 'checklist' ? `
          <!-- Barra de Progresso Geral do Checklist -->
          <section class="panel" style="margin-bottom:18px;padding:16px 20px">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px">
              <div style="display:flex;align-items:center;gap:8px">
                <strong style="font-family:var(--font-serif);font-size:1.05rem">Progresso do Checklist</strong>
                <span class="table-meta tabular">${completedChecklistCount} / ${allChecklistItems.length} concluídos (${checklistPct}%)</span>
              </div>
              <span class="table-meta tabular">${pendingChecklistCount} pendentes no sorteio</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${checklistPct >= 100 ? 'green' : ''}" style="width:${checklistPct}%"></div>
            </div>
          </section>

          <!-- Desafios Destacados / Fixados no Topo -->
          ${pinnedItems.length > 0 ? `
            <section class="pinned-checklist-section" style="margin-bottom:20px">
              <div class="da-section-head" style="margin-bottom:10px">
                <h2 class="da-section-title" style="font-size:1.12rem">
                  ${icon('sparkles', 16)} Desafio em Destaque
                </h2>
              </div>
              <div class="checklist-rows-stack">
                ${pinnedItems.map(it => renderChecklistRow(it, true)).join('')}
              </div>
            </section>
          ` : ''}

          <!-- Filtros do Checklist -->
          <section class="shelf-toolbar" style="margin-bottom:14px" aria-label="Filtros do checklist">
            <div class="segmented-group" role="group" aria-label="Filtrar por conclusão">
              <button type="button" class="seg-btn ${checklistStatusFilter === 'all' ? 'active' : ''}" data-chk-status="all">
                Todos (${allChecklistItems.length})
              </button>
              <button type="button" class="seg-btn ${checklistStatusFilter === 'pending' ? 'active' : ''}" data-chk-status="pending">
                Pendentes (${pendingChecklistCount})
              </button>
              <button type="button" class="seg-btn ${checklistStatusFilter === 'completed' ? 'active' : ''}" data-chk-status="completed">
                Concluídos (${completedChecklistCount})
              </button>
            </div>

            <div class="shelf-controls-right" style="flex:1;justify-content:flex-end">
              <div class="search-input-wrap" style="max-width:250px">
                <span class="search-icon">${icon('search', 14)}</span>
                <input type="search" class="form-input" id="chk-search-inp" placeholder="Buscar desafio..." value="${M.escapeHtml(checklistSearch)}" />
              </div>

              <select class="form-select" id="chk-cat-select" style="width:auto;max-width:260px" aria-label="Filtrar por categoria">
                <option value="all">Categoria: Todas</option>
                ${allCategories.map(c => {
                  const cnt = allChecklistItems.filter(x => x.category === c).length;
                  return `<option value="${M.escapeHtml(c)}" ${checklistCategoryFilter === c ? 'selected' : ''}>${M.escapeHtml(c)} (${cnt})</option>`;
                }).join('')}
              </select>
            </div>
          </section>

          <!-- Lista Interativa de Checklist -->
          ${filteredChecklist.length === 0 ? `
            <div class="da-empty-box">
              <p>Nenhum desafio encontrado com esses filtros.</p>
            </div>
          ` : `
            <div class="checklist-rows-stack">
              ${filteredChecklist.map(it => renderChecklistRow(it, false)).join('')}
            </div>
          `}
        ` : `
        <!-- 1. METAS POR PERÍODO (Aba Longo Prazo & Metas) -->
        <section style="margin-bottom:28px">
          <div class="da-section-head">
            <div>
              <h2 class="da-section-title">${icon('target', 18)} Metas</h2>
            </div>
            <button type="button" class="btn btn-secondary btn-xs" id="btn-quick-new-goal">
              ${icon('plus', 13)} Nova Meta
            </button>
          </div>

          ${goals.length === 0 ? `
            <div class="da-empty-box">
              <p>Nenhuma meta por período criada ainda. Clique em "Nova Meta" para planejar este ano, o próximo ano ou uma data específica.</p>
            </div>
          ` : `
            <div class="da-goals-grid">
              ${goals.map(ev => `
                <article class="da-goal-card" data-open-goal="${ev.goal.id}">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                    <span class="da-pill">${icon('calendar', 12)} ${M.escapeHtml(ev.periodLabel)}</span>
                    <span class="da-days-pill">${icon('clock', 12)} ${M.escapeHtml(ev.daysLabel)}</span>
                  </div>

                  <div>
                    <h3 class="ch-card-title" style="font-size:1.15rem;line-height:1.25">${M.escapeHtml(ev.goal.title)}</h3>
                    <div class="ch-card-sub" style="font-size:0.82rem;margin-top:3px">
                      ${ev.booksRemaining === 0
                        ? '<strong style="color:var(--success)">Meta de livros concluída!</strong>'
                        : `Faltam <strong style="color:var(--accent)">${ev.booksRemaining}</strong> ${ev.booksRemaining === 1 ? 'livro' : 'livros'} para completar`}
                    </div>
                  </div>

                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:0.82rem;font-weight:700;margin-bottom:4px">
                      <span>Livros</span>
                      <span class="tabular">${ev.booksCount} / ${ev.targetBooks} <span style="color:var(--accent)">(${ev.booksPct}%)</span></span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill ${ev.booksPct >= 100 ? 'green' : ''}" style="width:${ev.booksPct}%"></div>
                    </div>
                  </div>

                  ${ev.targetPages > 0 ? `
                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:0.78rem;font-weight:600;color:var(--text-secondary);margin-bottom:4px">
                        <span>Páginas</span>
                        <span class="tabular">${ev.pagesCount.toLocaleString('pt-BR')} / ${ev.targetPages.toLocaleString('pt-BR')} (${ev.pagesPct}%)</span>
                      </div>
                      <div class="progress-track" style="height:6px">
                        <div class="progress-fill" style="width:${ev.pagesPct}%;background:#92400e"></div>
                      </div>
                    </div>
                  ` : ''}

                  <div class="da-card-footer">
                    ${ev.isRecurring ? `
                      <button type="button" class="btn btn-secondary btn-xs" data-open-goal-history="${ev.goal.id}">
                        ${icon('archive', 12)} Histórico (${ev.history.length})
                      </button>
                    ` : `<span class="ch-card-sub" style="font-size:0.76rem">${ev.booksCount} livro(s) vinculado(s)</span>`}
                    <span style="color:var(--accent);font-size:0.78rem;font-weight:700">Gerenciar livros →</span>
                  </div>
                </article>
              `).join('')}
            </div>
          `}
        </section>

        <!-- 2. DESAFIOS LITERÁRIOS PRONTOS -->
        <section style="margin-bottom:28px">
          <div class="da-section-head">
            <div>
              <h2 class="da-section-title">
                ${icon('trophy', 18)} Desafios Literários
                <span class="da-pill" style="font-family:var(--font-sans)">${totalCompletedPresets}/${presets.length}</span>
                <span class="info-tip-icon" title="Atualizados automaticamente pelos livros marcados como Lido. Clique em qualquer card para ver detalhes ou vincular livros.">${icon('info', 14)}</span>
              </h2>
            </div>
          </div>

          <div class="da-challenges-grid">
            ${presets.map(p => {
              let previewHtml = '';
              if (p.id === 'az') {
                previewHtml = `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px">
                    <span class="ch-card-sub" style="font-size:0.73rem">Critério:</span>
                    <div class="segmented-group" style="padding:2px">
                      <button type="button" class="seg-btn ${azMode === 'title' ? 'active' : ''}" style="padding:2px 8px;font-size:0.7rem" data-az-mode="title">Título</button>
                      <button type="button" class="seg-btn ${azMode === 'author' ? 'active' : ''}" style="padding:2px 8px;font-size:0.7rem" data-az-mode="author">Autor</button>
                    </div>
                  </div>
                  <div class="az-mini-grid">
                    ${ALPHABET.map(l => `<span class="az-cell ${p.extra.azMap[l].length > 0 ? 'done' : ''}">${l}</span>`).join('')}
                  </div>
                `;
              } else if (p.id === 'world') {
                const list = p.extra.conqueredCountries || [];
                previewHtml = `
                  <div class="da-mini-chips">
                    ${list.length > 0
                      ? list.slice(0, 6).map(c => `<span class="da-mini-chip">${M.escapeHtml(c.name)} (${c.readBooks.length})</span>`).join('')
                      : '<span class="ch-card-sub" style="font-size:0.76rem">Nenhum país lido ainda</span>'}
                  </div>
                `;
              } else if (p.id === 'rainbow') {
                previewHtml = `
                  <div class="da-rainbow-dots">
                    ${p.extra.rainbowFamilies.map(f => `
                      <span class="da-color-dot ${f.books.length > 0 ? 'done' : ''}" style="background:${f.swatch}" title="${f.label}: ${f.books.length} lido(s)"></span>
                    `).join('')}
                  </div>
                `;
              } else if (p.id === 'variedade') {
                previewHtml = `
                  <div class="da-mini-chips">
                    ${p.extra.formatGroupsRead.map(fg => `<span class="da-mini-chip ${fg.done ? 'done' : ''}">${fg.label}</span>`).join('')}
                    <span class="da-mini-chip ${p.extra.classicsCount > 0 ? 'done' : ''}">Clássicos (${p.extra.classicsCount})</span>
                  </div>
                `;
              }

              return `
                <article class="da-challenge-card" data-open-preset="${p.id}">
                  <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px">
                    <div style="display:flex;align-items:center;gap:10px">
                      <span class="kpi-icon">${icon(p.iconName, 17)}</span>
                      <div>
                        <h3 class="ch-card-title" style="font-size:1.05rem;line-height:1.2">${M.escapeHtml(p.title)}</h3>
                        <div class="ch-card-sub" style="font-size:0.76rem;margin-top:2px">${M.escapeHtml(p.subtitle)}</div>
                      </div>
                    </div>
                    <span class="tabular" style="font-family:var(--font-serif);font-size:1.15rem;font-weight:700;color:${p.pct >= 100 ? 'var(--success)' : 'var(--accent)'}">${p.pct}%</span>
                  </div>

                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--text-secondary);margin-bottom:4px">
                      <span>Progresso</span>
                      <span class="tabular"><strong>${p.current}</strong> / ${p.target} ${p.unit}</span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill ${p.pct >= 100 ? 'green' : ''}" style="width:${p.pct}%"></div>
                    </div>
                  </div>

                  ${previewHtml}

                  <div class="da-card-footer">
                    <span class="ch-card-sub" style="font-size:0.75rem">${p.books.length} livro(s) contabilizado(s)</span>
                    <span style="color:var(--accent);font-size:0.76rem;font-weight:700">Detalhes →</span>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </section>

        <!-- 3. DESAFIOS PERSONALIZADOS -->
        <section>
          <div class="da-section-head">
            <div>
              <h2 class="da-section-title">
                ${icon('checkSquare', 18)} Desafios Personalizados
                <span class="da-pill" style="font-family:var(--font-sans)">${totalCompletedCustom}/${customList.length}</span>
              </h2>
            </div>
            <button type="button" class="btn btn-secondary btn-xs" id="btn-quick-new-custom">
              ${icon('plus', 13)} Novo Desafio
            </button>
          </div>

          ${customList.length === 0 ? `
            <div class="da-empty-box">
              <p>Você ainda não criou desafios personalizados. Clique em "Novo Desafio" para montar uma checklist ou meta automática por gênero, autor ou formato.</p>
            </div>
          ` : `
            <div class="da-challenges-grid">
              ${customList.map(ev => {
                const ch = ev.challenge;
                const ruleLabels = { count: 'Quantidade livre', checklist: 'Checklist customizada', auto_filter: 'Filtro automático' };
                return `
                  <article class="da-challenge-card" data-open-custom="${ch.id}">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                      <span class="da-pill">${ruleLabels[ch.ruleType] || 'Personalizado'}</span>
                      <span class="ch-card-sub" style="font-size:0.74rem">${M.escapeHtml(ev.periodText)}</span>
                    </div>
                    <div>
                      <h3 class="ch-card-title" style="font-size:1.1rem;line-height:1.25">${M.escapeHtml(ch.title)}</h3>
                      ${ch.description ? `<p class="ch-card-sub" style="margin:4px 0 0;font-size:0.8rem">${M.escapeHtml(ch.description)}</p>` : ''}
                    </div>
                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:4px">
                        <span>Progresso</span>
                        <span class="tabular"><strong>${ev.current}</strong> / ${ev.target} ${ev.unit} <span style="color:var(--accent)">(${ev.pct}%)</span></span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill ${ev.pct >= 100 ? 'green' : ''}" style="width:${ev.pct}%"></div>
                      </div>
                    </div>
                    <div class="da-card-footer">
                      <span class="ch-card-sub" style="font-size:0.75rem">${ev.books.length} livro(s) vinculado(s)</span>
                      <span style="color:var(--accent);font-size:0.76rem;font-weight:700">Abrir desafio →</span>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          `}
        </section>
        `}
      </div>
    `;

    // Bindings comuns
    container.querySelector('#btn-raffle-challenge').addEventListener('click', () => actions.openChallengeRaffle());
    container.querySelectorAll('[data-ch-subtab]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSubTab = btn.dataset.chSubtab;
        render(container, state, actions);
      });
    });

    const addChkBtn = container.querySelector('#btn-add-checklist-item');
    if (addChkBtn) addChkBtn.addEventListener('click', () => actions.openChecklistItemForm(null));

    const newGoalHeaderBtn = container.querySelector('#btn-new-challenge-goal');
    if (newGoalHeaderBtn) newGoalHeaderBtn.addEventListener('click', () => actions.openChallengeCreator('goal'));

    // Bindings do Checklist de 1 Livro
    container.querySelectorAll('[data-chk-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        checklistStatusFilter = btn.dataset.chkStatus;
        render(container, state, actions);
      });
    });

    const chkCatSel = container.querySelector('#chk-cat-select');
    if (chkCatSel) {
      chkCatSel.addEventListener('change', () => {
        checklistCategoryFilter = chkCatSel.value;
        render(container, state, actions);
      });
    }

    const chkSearchInp = container.querySelector('#chk-search-inp');
    if (chkSearchInp) {
      chkSearchInp.addEventListener('input', () => {
        checklistSearch = chkSearchInp.value;
        render(container, state, actions);
        const refocused = container.querySelector('#chk-search-inp');
        if (refocused) {
          refocused.focus();
          refocused.setSelectionRange(refocused.value.length, refocused.value.length);
        }
      });
    }

    container.querySelectorAll('[data-chk-toggle]').forEach(cb => {
      cb.addEventListener('change', () => {
        actions.toggleChecklistItem(cb.dataset.chkToggle, cb.checked);
      });
    });

    container.querySelectorAll('[data-chk-pick-book]').forEach(btn => {
      btn.addEventListener('click', () => actions.openChecklistBookPicker(btn.dataset.chkPickBook));
    });

    container.querySelectorAll('[data-chk-unlink]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.linkBookToChecklistItem(btn.dataset.chkUnlink, '');
      });
    });

    container.querySelectorAll('[data-chk-open-book]').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('[data-chk-unlink]')) return;
        actions.openBookDetail(el.dataset.chkOpenBook);
      });
    });

    container.querySelectorAll('[data-chk-pin]').forEach(btn => {
      btn.addEventListener('click', () => actions.togglePinChecklistItem(btn.dataset.chkPin));
    });

    container.querySelectorAll('[data-chk-edit]').forEach(btn => {
      btn.addEventListener('click', () => actions.openChecklistItemForm(btn.dataset.chkEdit));
    });

    container.querySelectorAll('[data-chk-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.confirm('Deseja excluir este desafio personalizado do checklist e do sorteio?')) {
          actions.deleteBankCustomItem(btn.dataset.chkDel);
        }
      });
    });

    // Bindings da aba Longo Prazo & Metas
    const quickGoalBtn = container.querySelector('#btn-quick-new-goal');
    if (quickGoalBtn) quickGoalBtn.addEventListener('click', () => actions.openChallengeCreator('goal'));
    const quickCustomBtn = container.querySelector('#btn-quick-new-custom');
    if (quickCustomBtn) quickCustomBtn.addEventListener('click', () => actions.openChallengeCreator('custom'));

    container.querySelectorAll('[data-az-mode]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.updatePresetConfig({ azMode: btn.dataset.azMode });
      });
    });

    container.querySelectorAll('[data-open-goal-history]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.openGoalDetail(btn.dataset.openGoalHistory, true);
      });
    });

    container.querySelectorAll('[data-open-goal]').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('[data-open-goal-history]')) return;
        actions.openGoalDetail(card.dataset.openGoal, false);
      });
    });

    container.querySelectorAll('[data-open-preset]').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('[data-az-mode]')) return;
        actions.openPresetChallengeDetail(card.dataset.openPreset);
      });
    });

    container.querySelectorAll('[data-open-custom]').forEach(card => {
      card.addEventListener('click', () => actions.openCustomChallengeDetail(card.dataset.openCustom));
    });
  }

  return {
    ALPHABET,
    resolveGoalCycle,
    evaluateGoal,
    evaluatePresets,
    evaluateCustomChallenge,
    render
  };
})();
