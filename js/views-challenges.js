/* ============================================================
   BIBLIOTHECA — Desafios & Metas (Estética Dark Academia, sem emojis)
   Metas por Período, Desafios Prontos Interativos e Desafios Personalizados
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewChallenges = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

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
    const bankItemsTotal = Bank ? Bank.getAllItems(state.challengeBank).length : 150;
    const acceptedList = (state.challengeBank && state.challengeBank.accepted) || [];
    const acceptedCompleted = acceptedList.filter(a => a.status === 'completed').length;
    const booksById = new Map(state.books.map(b => [b.id, b]));

    container.innerHTML = `
      <div class="challenges-view">
        <div class="page-header">
          <div>
            <h1 class="page-title">Desafios & Metas</h1>
            <p class="page-subtitle">
              Metas por período, banco de desafios literários e sorteio por categorias.
            </p>
          </div>
          <div class="page-actions">
            <button type="button" class="btn btn-secondary" id="btn-explore-challenge-bank">
              ${icon('bookOpen', 15)} Explorar Banco (${bankItemsTotal})
            </button>
            <button type="button" class="btn btn-primary" id="btn-raffle-challenge">
              ${icon('shuffle', 15)} Sortear Desafio
            </button>
            <button type="button" class="btn btn-secondary" id="btn-new-challenge-goal">
              ${icon('plus', 15)} Novo Desafio / Meta
            </button>
          </div>
        </div>

        <!-- 0. DESAFIOS ACEITOS (BANCO & SORTEIO) -->
        <section style="margin-bottom:28px">
          <div class="da-section-head">
            <div>
              <h2 class="da-section-title">
                ${icon('sparkles', 18)} Meus Desafios do Banco
                <span class="da-pill" style="font-family:var(--font-sans)">${acceptedCompleted}/${acceptedList.length}</span>
              </h2>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn btn-secondary btn-xs" id="btn-quick-add-bank-idea">
                ${icon('plus', 13)} Adicionar ao banco de sorteio
              </button>
              <button type="button" class="btn btn-secondary btn-xs" id="btn-quick-raffle-bank">
                ${icon('shuffle', 13)} Sortear
              </button>
            </div>
          </div>

          ${acceptedList.length === 0 ? `
            <div class="da-empty-box">
              <p style="margin:0 0 10px">Nenhum desafio sorteado ou adicionado do banco ainda. Explore as ${bankItemsTotal} ideias ou sorteie um desafio por categoria.</p>
              <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
                <button type="button" class="btn btn-primary btn-xs" id="btn-empty-raffle-bank">${icon('shuffle', 13)} Sortear Desafio</button>
                <button type="button" class="btn btn-secondary btn-xs" id="btn-empty-explore-bank">${icon('bookOpen', 13)} Explorar Banco</button>
              </div>
            </div>
          ` : `
            <div class="da-challenges-grid">
              ${acceptedList.map(acc => {
                const isDone = acc.status === 'completed';
                const linkedBooks = (acc.linkedBookIds || []).map(id => booksById.get(id)).filter(Boolean);
                const deadlineText = Bank ? Bank.formatAcceptedDeadline(acc) : 'Sem prazo';
                return `
                  <article class="da-challenge-card ${isDone ? 'accepted-done-card' : ''}" data-open-accepted="${acc.id}">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                      <span class="da-pill">${M.escapeHtml(acc.category)}</span>
                      <span class="da-days-pill">${icon('calendar', 12)} ${M.escapeHtml(deadlineText)}</span>
                    </div>

                    <h3 class="ch-card-title" style="font-size:1.06rem;line-height:1.3">${M.escapeHtml(acc.title)}</h3>

                    ${linkedBooks.length > 0 ? `
                      <div class="da-mini-chips">
                        ${linkedBooks.slice(0, 3).map(b => `
                          <span class="da-mini-chip ${b.status === 'read' ? 'done' : ''}">${M.escapeHtml(b.title)}</span>
                        `).join('')}
                        ${linkedBooks.length > 3 ? `<span class="da-mini-chip">+${linkedBooks.length - 3}</span>` : ''}
                      </div>
                    ` : `<span class="ch-card-sub" style="font-size:0.78rem">Nenhum livro vinculado ainda</span>`}

                    <div class="da-card-footer">
                      <button type="button" class="btn btn-xs ${isDone ? 'btn-secondary' : 'btn-primary'}" data-toggle-accepted-done="${acc.id}">
                        ${icon(isDone ? 'checkCircle' : 'check', 12)} ${isDone ? 'Concluído' : 'Concluir'}
                      </button>
                      <span style="color:var(--accent);font-size:0.76rem;font-weight:700">Vincular livros →</span>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          `}
        </section>

        <!-- 1. METAS POR PERÍODO -->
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
      </div>
    `;

    // Bindings
    container.querySelector('#btn-new-challenge-goal').addEventListener('click', () => actions.openChallengeCreator('goal'));
    container.querySelector('#btn-raffle-challenge').addEventListener('click', () => actions.openChallengeRaffle());
    container.querySelector('#btn-explore-challenge-bank').addEventListener('click', () => actions.openChallengeBank(false));
    const quickAddIdea = container.querySelector('#btn-quick-add-bank-idea');
    if (quickAddIdea) quickAddIdea.addEventListener('click', () => actions.openChallengeBank(true));
    const quickRaffle = container.querySelector('#btn-quick-raffle-bank');
    if (quickRaffle) quickRaffle.addEventListener('click', () => actions.openChallengeRaffle());
    const emptyRaffle = container.querySelector('#btn-empty-raffle-bank');
    if (emptyRaffle) emptyRaffle.addEventListener('click', () => actions.openChallengeRaffle());
    const emptyExplore = container.querySelector('#btn-empty-explore-bank');
    if (emptyExplore) emptyExplore.addEventListener('click', () => actions.openChallengeBank(false));

    container.querySelectorAll('[data-toggle-accepted-done]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = btn.dataset.toggleAcceptedDone;
        const found = acceptedList.find(a => a.id === id);
        if (!found) return;
        const nextStatus = found.status === 'completed' ? 'active' : 'completed';
        actions.updateAcceptedChallenge(id, {
          status: nextStatus,
          completedAt: nextStatus === 'completed' ? new Date().toISOString() : ''
        }, false);
      });
    });

    container.querySelectorAll('[data-open-accepted]').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('[data-toggle-accepted-done]')) return;
        actions.openAcceptedChallengeDetail(card.dataset.openAccepted);
      });
    });

    container.querySelector('#btn-quick-new-goal').addEventListener('click', () => actions.openChallengeCreator('goal'));
    container.querySelector('#btn-quick-new-custom').addEventListener('click', () => actions.openChallengeCreator('custom'));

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
