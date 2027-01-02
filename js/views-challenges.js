/* ============================================================
   BIBLIOTHECA — Desafios & Metas (Estética Dark Academia, sem emojis)
   Metas por Período, Desafios Prontos Interativos e Desafios Personalizados
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewChallenges = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  let drawnFilter = 'all'; // 'all' | 'active' | 'completed'
  let selectedYear = new Date().getFullYear();

  const DEFAULT_ANNUAL_FLAGS = {
    az: true,
    rainbow: true,
    months: true,
    decades: false,
    elements: true,
    seasons: true,
    pageScale: true,
    genresPassport: true,
    tijolao: true,
    world: false,
    bingo: true
  };

  function isChallengeAnnual(state, challengeId) {
    const flags = (state && state.challenges && state.challenges.annualFlags) || {};
    if (typeof flags[challengeId] === 'boolean') return flags[challengeId];
    return Boolean(DEFAULT_ANNUAL_FLAGS[challengeId]);
  }

  function getBingoBoardForYear(state, year) {
    const ch = (state && state.challenges) || {};
    const yKey = String(year || selectedYear || new Date().getFullYear());
    if (isChallengeAnnual(state, 'bingo')) {
      const yData = (ch.yearlyData && ch.yearlyData[yKey]) || null;
      return normalizeBingo5x5(yData && yData.bingo5x5);
    }
    return normalizeBingo5x5(ch.bingo5x5);
  }

  function setSelectedYear(y) {
    const num = Number(y);
    if (Number.isFinite(num) && num >= 2000 && num <= 2100) {
      selectedYear = num;
    }
  }

  function getSelectedYear() {
    return selectedYear;
  }

  function matchesReadYear(dateStr, yKey) {
    const s = String(dateStr || '').trim();
    if (!s) return false;
    return s === yKey || s.startsWith(`${yKey}-`);
  }

  function isBookInDateRange(book, startDate, endDate) {
    const ref = String(book.readDate || book.acquisitionDate || '').trim();
    if (!ref) return false;
    if (/^\d{4}$/.test(ref)) {
      const yrStart = `${ref}-01-01`;
      const yrEnd = `${ref}-12-31`;
      if (startDate && yrEnd < startDate) return false;
      if (endDate && yrStart > endDate) return false;
      return true;
    }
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
    const matchedUniqueBookIds = new Set();
    let totalReadingsCount = 0;
    let totalPagesRead = 0;

    allBooks.filter(b => !M.isFormer(b)).forEach(b => {
      const isLinked = linkedSet.has(b.id);
      let bookMatchedCount = 0;

      if (goal.autoCountPeriod) {
        const entries = M.getBookReadingEntries(b);
        entries.forEach(entry => {
          const refDate = entry.endDate || (entry.isSynthetic ? b.acquisitionDate : '');
          const inRange = cycle.durationType === 'continuous'
            ? true
            : M.isDateStrInRange(refDate, cycle.startDate, cycle.deadlineDate);
          if (inRange) {
            bookMatchedCount += 1;
          }
        });
      }

      if (bookMatchedCount === 0 && isLinked) {
        bookMatchedCount = 1;
      }

      if (bookMatchedCount > 0) {
        totalReadingsCount += bookMatchedCount;
        totalPagesRead += (Number(b.pages) || 0) * bookMatchedCount;
        if (!matchedUniqueBookIds.has(b.id)) {
          matchedUniqueBookIds.add(b.id);
          matched.push(b);
        }
      }
    });

    const booksCount = totalReadingsCount;
    const targetBooks = Math.max(1, Number(goal.targetBooks) || 1);
    const booksPct = Math.min(100, Math.round((booksCount / targetBooks) * 100));
    const booksRemaining = Math.max(0, targetBooks - booksCount);

    const pagesCount = totalPagesRead;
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

  const RAINBOW_8 = [
    { id: 'black',  label: 'Preto',    hex: '#1c1917', families: ['dark'] },
    { id: 'white',  label: 'Branco',   hex: '#f3ede0', families: ['light'] },
    { id: 'red',    label: 'Vermelho', hex: '#991b1b', families: ['red', 'pink'] },
    { id: 'orange', label: 'Laranja',  hex: '#c2410c', families: ['orange', 'brown'] },
    { id: 'yellow', label: 'Amarelo',  hex: '#ca8a04', families: ['yellow'] },
    { id: 'green',  label: 'Verde',    hex: '#3f6212', families: ['green'] },
    { id: 'blue',   label: 'Azul',     hex: '#1e40af', families: ['blue'] },
    { id: 'purple', label: 'Roxo',     hex: '#6b21a8', families: ['purple'] }
  ];

  const MONTHS_12 = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  const DECADES_9 = [
    { id: 'pre1900',   label: 'Antes 1900', short: '<1900',  test: y => y > 0 && y < 1900 },
    { id: '1900_1950', label: '1900–1950',  short: '00-50',  test: y => y >= 1900 && y <= 1959 },
    { id: '1960s',     label: 'Anos 60',    short: '60s',    test: y => y >= 1960 && y <= 1969 },
    { id: '1970s',     label: 'Anos 70',    short: '70s',    test: y => y >= 1970 && y <= 1979 },
    { id: '1980s',     label: 'Anos 80',    short: '80s',    test: y => y >= 1980 && y <= 1989 },
    { id: '1990s',     label: 'Anos 90',    short: '90s',    test: y => y >= 1990 && y <= 1999 },
    { id: '2000s',     label: 'Anos 2000',  short: '2000s',  test: y => y >= 2000 && y <= 2009 },
    { id: '2010s',     label: 'Anos 2010',  short: '2010s',  test: y => y >= 2010 && y <= 2019 },
    { id: '2020s',     label: 'Anos 2020',  short: '2020s',  test: y => y >= 2020 }
  ];

  const ELEMENTS_4 = [
    { id: 'earth', label: 'Terra', icon: 'leaf',    hint: 'Natureza, florestas, raízes ou cenários rurais' },
    { id: 'water', label: 'Água',  icon: 'droplet', hint: 'Mar, chuva, ilhas, viagens de navio ou melancolia' },
    { id: 'fire',  label: 'Fogo',  icon: 'flame',   hint: 'Paixão, dragões, guerras, vingança ou suspense intenso' },
    { id: 'air',   label: 'Ar',    icon: 'wind',    hint: 'Céu, magia, ficção científica, filosofia ou leveza' }
  ];

  const SEASONS_4 = [
    {
      id: 'spring',
      label: 'Primavera',
      short: 'Prim.',
      hint: 'Clima leve, flores, recomeços ou capa vibrante',
      path: 'M 8 70 A 62 62 0 0 1 70 8 L 70 48 A 22 22 0 0 0 48 70 Z',
      tx: 40,
      ty: 43
    },
    {
      id: 'summer',
      label: 'Verão',
      short: 'Verão',
      hint: 'Sol, praia, férias, viagens ou cores quentes',
      path: 'M 70 8 A 62 62 0 0 1 132 70 L 92 70 A 22 22 0 0 0 70 48 Z',
      tx: 100,
      ty: 43
    },
    {
      id: 'autumn',
      label: 'Outono',
      short: 'Outono',
      hint: 'Clima aconchegante, café, chá, mistério ou Dark Academia',
      path: 'M 132 70 A 62 62 0 0 1 70 132 L 70 92 A 22 22 0 0 0 92 70 Z',
      tx: 100,
      ty: 101
    },
    {
      id: 'winter',
      label: 'Inverno',
      short: 'Inv.',
      hint: 'Frio, neve, lareira, suspense ou atmosfera melancólica',
      path: 'M 70 132 A 62 62 0 0 1 8 70 L 48 70 A 22 22 0 0 0 70 92 Z',
      tx: 40,
      ty: 101
    }
  ];

  const PAGE_SCALE_5 = [
    { id: 'short',     label: 'Curto',       range: '<150p',  height: 54,  hint: 'Livro curto com menos de 150 páginas',    test: p => p > 0 && p < 150 },
    { id: 'med_short', label: 'Médio-Curto', range: '150–300', height: 70,  hint: 'Livro entre 150 e 299 páginas',          test: p => p >= 150 && p < 300 },
    { id: 'standard',  label: 'Padrão',      range: '300–450', height: 86,  hint: 'Livro entre 300 e 449 páginas',          test: p => p >= 300 && p < 450 },
    { id: 'long',      label: 'Longo',       range: '450–600', height: 102, hint: 'Livro entre 450 e 599 páginas',          test: p => p >= 450 && p < 600 },
    { id: 'epic',      label: 'Épico',       range: '600+p',   height: 118, hint: 'Livro épico com 600 ou mais páginas',    test: p => p >= 600 }
  ];

  const DEFAULT_PASSPORT_GENRES = [
    'Romance',
    'Fantasia',
    'Suspense / Thriller',
    'Ficção Científica',
    'Clássicos',
    'Não Ficção'
  ];

  function resolvePassportGenres(state, allBooks) {
    const saved = (state.challenges && state.challenges.presetConfig && state.challenges.presetConfig.passportGenres) || [];
    if (Array.isArray(saved) && saved.length > 0) {
      const cleaned = saved.map(g => String(g || '').trim()).filter(Boolean);
      const result = [];
      cleaned.forEach(g => {
        if (!result.some(x => x.toLowerCase() === g.toLowerCase())) result.push(g);
      });
      DEFAULT_PASSPORT_GENRES.forEach(g => {
        if (result.length < 6 && !result.some(x => x.toLowerCase() === g.toLowerCase())) result.push(g);
      });
      return result.slice(0, 6);
    }

    // Puxa automaticamente os gêneros mais frequentes do acervo, completando com os padrões até 6
    const counts = new Map();
    allBooks.forEach(b => {
      const g = (b.genre || '').trim();
      if (!g) return;
      counts.set(g, (counts.get(g) || 0) + 1);
    });
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);
    const result = [];
    ranked.forEach(g => {
      if (result.length < 6 && !result.some(x => x.toLowerCase() === g.toLowerCase())) result.push(g);
    });
    DEFAULT_PASSPORT_GENRES.forEach(g => {
      if (result.length < 6 && !result.some(x => x.toLowerCase() === g.toLowerCase())) result.push(g);
    });
    return result.slice(0, 6);
  }

  const BINGO_5X5_LINES = [
    [0, 1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [15, 16, 17, 18, 19], [20, 21, 22, 23, 24],
    [0, 5, 10, 15, 20], [1, 6, 11, 16, 21], [2, 7, 12, 17, 22], [3, 8, 13, 18, 23], [4, 9, 14, 19, 24],
    [0, 6, 12, 18, 24], [4, 8, 12, 16, 20]
  ];

  function createDefaultBingo5x5() {
    return Array.from({ length: 25 }, (_, i) => {
      if (i === 12) {
        return {
          index: 12,
          title: 'Espaço Livre / Leitura Favorita',
          category: 'Espaço Livre',
          bankId: null,
          isFreeSpace: true,
          stamped: true,
          bookId: ''
        };
      }
      return {
        index: i,
        title: '',
        category: '',
        bankId: null,
        isFreeSpace: false,
        stamped: false,
        bookId: ''
      };
    });
  }

  function normalizeBingo5x5(raw) {
    const base = createDefaultBingo5x5();
    if (!Array.isArray(raw) || raw.length !== 25) return base;
    return base.map((def, i) => {
      const cell = raw[i];
      if (!cell || typeof cell !== 'object') return def;
      return {
        index: i,
        title: String(cell.title || '').trim(),
        category: String(cell.category || '').trim(),
        bankId: cell.bankId ? String(cell.bankId) : null,
        isFreeSpace: Boolean(cell.isFreeSpace),
        stamped: Boolean(cell.stamped),
        bookId: cell.bookId ? String(cell.bookId) : ''
      };
    });
  }

  function evaluatePresets(state, yearOverride) {
    const year = Number(yearOverride) || selectedYear || new Date().getFullYear();
    const yKey = String(year);
    const allBooks = state.books.filter(b => !M.isFormer(b));
    const readBooksAll = allBooks.filter(b => b.status === 'read');
    const readBooksYear = readBooksAll.filter(b => matchesReadYear(b.readDate, yKey));
    const booksById = new Map(allBooks.map(b => [b.id, b]));
    const ch = state.challenges || {};
    const cfg = ch.presetConfig || {};
    const globalLinks = ch.presetLinks || {};
    const globalSlots = ch.slotLinks || {};
    const yBucket = (ch.yearlyData && ch.yearlyData[yKey]) || {};
    const yLinks = yBucket.presetLinks || {};
    const ySlots = yBucket.slotLinks || {};

    function scopeFor(presetId) {
      const annual = isChallengeAnnual(state, presetId);
      const activeSlots = annual ? ySlots : globalSlots;
      const activeLinks = annual ? (yLinks[presetId] || []) : (globalLinks[presetId] || []);
      const readPool = annual ? readBooksYear : readBooksAll;
      return {
        isAnnual: annual,
        readPool,
        getSlotBook(slotKey, fallbackBook) {
          if (activeSlots[slotKey] && booksById.has(activeSlots[slotKey])) {
            return booksById.get(activeSlots[slotKey]);
          }
          return fallbackBook || null;
        },
        mergeManual(autoList) {
          const manualIds = new Set(activeLinks);
          const map = new Map();
          autoList.forEach(b => map.set(b.id, b));
          allBooks.forEach(b => {
            if (manualIds.has(b.id) && !map.has(b.id)) map.set(b.id, b);
          });
          return [...map.values()];
        }
      };
    }

    // 1. Desafio de A a Z (26 selos clicáveis)
    const azScope = scopeFor('az');
    const azMode = cfg.azMode === 'author' ? 'author' : 'title';
    const azBooks = azScope.mergeManual(azScope.readPool);
    const azMap = {};
    ALPHABET.forEach(l => { azMap[l] = []; });
    azBooks.forEach(b => {
      const sourceText = azMode === 'author' ? b.author : M.stripLeadingArticle(b.title);
      const letter = M.getAlphabetLetter(sourceText);
      if (letter && azMap[letter]) azMap[letter].push(b);
    });
    const azSlots = ALPHABET.map(l => {
      const key = `az:${l}`;
      const chosen = azScope.getSlotBook(key, azMap[l][0] || null);
      if (chosen && !azMap[l].some(b => b.id === chosen.id)) azMap[l].unshift(chosen);
      return { key, letter: l, book: chosen };
    });
    const azFilled = azSlots.filter(s => s.book).length;

    // 2. Arco-íris Literário (8 cores de capa em lombadas clicáveis)
    const rainbowScope = scopeFor('rainbow');
    const rainbowBooks = rainbowScope.mergeManual(rainbowScope.readPool);
    const rainbowSlots = RAINBOW_8.map(col => {
      const auto = rainbowBooks.find(b => col.families.includes(M.getColorFamily(b.spineColor))) || null;
      const key = `rainbow:${col.id}`;
      const book = rainbowScope.getSlotBook(key, auto);
      return { ...col, key, book };
    });
    const rainbowDone = rainbowSlots.filter(s => s.book).length;

    // 3. 12 Meses, 12 Leituras / Gêneros (Calendário Jan-Dez)
    const monthsScope = scopeFor('months');
    const monthSlots = MONTHS_12.map((label, idx) => {
      const key = `months:${idx}`;
      const auto = monthsScope.readPool.find(b => {
        if (!b.readDate || !/^\d{4}-\d{2}/.test(b.readDate)) return false;
        return Number(b.readDate.slice(5, 7)) === idx + 1;
      }) || null;
      const book = monthsScope.getSlotBook(key, auto);
      return { key, idx, label, book };
    });
    const monthsDone = monthSlots.filter(s => s.book).length;

    // 4. Onda das Décadas (Linha do tempo 9 marcos)
    const decadesScope = scopeFor('decades');
    const decadeSlots = DECADES_9.map(dec => {
      const key = `decades:${dec.id}`;
      const auto = decadesScope.readPool.find(b => dec.test(Number(b.year) || 0)) || null;
      const book = decadesScope.getSlotBook(key, auto);
      return { ...dec, key, book };
    });
    const decadesDone = decadeSlots.filter(s => s.book).length;

    // 5. Os 4 Elementos (Terra, Água, Fogo, Ar)
    const elementsScope = scopeFor('elements');
    const elementSlots = ELEMENTS_4.map(el => {
      const key = `elements:${el.id}`;
      const book = elementsScope.getSlotBook(key, null);
      return { ...el, key, book };
    });
    const elementsDone = elementSlots.filter(s => s.book).length;

    // 6. Roda das Estações (4 Quadrantes — Primavera, Verão, Outono, Inverno)
    const seasonsScope = scopeFor('seasons');
    const seasonSlots = SEASONS_4.map(sea => {
      const key = `seasons:${sea.id}`;
      const book = seasonsScope.getSlotBook(key, null);
      return { ...sea, key, book };
    });
    const seasonsDone = seasonSlots.filter(s => s.book).length;

    // 7. Escala de Páginas (Escadinha de 5 Lombadas — auto-match + vínculo manual)
    const pageScaleScope = scopeFor('pageScale');
    const pageScaleBooks = pageScaleScope.mergeManual(pageScaleScope.readPool);
    const pageScaleSlots = PAGE_SCALE_5.map(step => {
      const key = `pageScale:${step.id}`;
      const auto = pageScaleBooks.find(b => step.test(Number(b.pages) || 0)) || null;
      const book = pageScaleScope.getSlotBook(key, auto);
      return { ...step, key, book };
    });
    const pageScaleDone = pageScaleSlots.filter(s => s.book).length;

    // 8. Passaporte de Gêneros (Grade de 6 Selos — auto-match + vínculo manual + personalizável)
    const genresScope = scopeFor('genresPassport');
    const passportGenres = resolvePassportGenres(state, allBooks);
    const genresBooks = genresScope.mergeManual(genresScope.readPool);
    const passportGenreSlots = passportGenres.map((genreName, idx) => {
      const key = `genresPassport:${idx}`;
      const norm = genreName.trim().toLowerCase();
      const auto = genresBooks.find(b => (b.genre || '').trim().toLowerCase() === norm) || null;
      const book = genresScope.getSlotBook(key, auto);
      return { idx, key, genre: genreName, book };
    });
    const genresPassportDone = passportGenreSlots.filter(s => s.book).length;

    // 9. Estante dos Tijolões (+500 págs.)
    const tijolaoScope = scopeFor('tijolao');
    const tijolaoPages = Number(cfg.tijolaoPages) || 500;
    const tijolaoBooks = tijolaoScope.mergeManual(tijolaoScope.readPool.filter(b => Number(b.pages) >= tijolaoPages));

    // 10. Volta ao Mundo (Mapa-Múndi com total real + selos de viagem)
    const worldScope = scopeFor('world');
    const worldTotalCountries = window.LibApp.WorldMap && typeof window.LibApp.WorldMap.getTotalMapCountriesCount === 'function'
      ? window.LibApp.WorldMap.getTotalMapCountriesCount()
      : 176;
    const worldBooks = worldScope.mergeManual(worldScope.readPool);
    const booksForWorldMap = worldScope.isAnnual
      ? state.books.filter(b => b.status !== 'read' || matchesReadYear(b.readDate, yKey))
      : state.books;
    const countryStats = window.LibApp.WorldMap
      ? window.LibApp.WorldMap.computeCountryData(booksForWorldMap, state.authorsMeta)
      : new Map();
    const conqueredCountries = [];
    countryStats.forEach(entry => {
      if (entry.readBooks.length > 0) conqueredCountries.push(entry);
    });
    conqueredCountries.sort((a, b) => b.readBooks.length - a.readBooks.length || a.name.localeCompare(b.name, 'pt-BR'));
    const worldMilestones = [
      { count: 10, label: '10', tag: 'Explorador' },
      { count: 25, label: '25', tag: 'Viajante' },
      { count: 50, label: '50', tag: 'Navegador' },
      { count: 100, label: '100', tag: 'Cartógrafo' },
      { count: worldTotalCountries, label: 'Todos', tag: 'Globo' }
    ];

    // 11. Bingo Literário (SEMPRE POR ÚLTIMO — Cartela Clássica 5x5 + 12 linhas vencedoras)
    const bingoAnnual = isChallengeAnnual(state, 'bingo');
    const bingoCells = getBingoBoardForYear(state, year).map(cell => {
      const book = cell.bookId && booksById.has(cell.bookId) ? booksById.get(cell.bookId) : null;
      const isStamped = Boolean(cell.stamped || book);
      return { ...cell, book, isStamped };
    });
    const winningIndices = new Set();
    let completedBingoLines = 0;
    BINGO_5X5_LINES.forEach(line => {
      if (line.every(i => bingoCells[i].isStamped)) {
        completedBingoLines++;
        line.forEach(i => winningIndices.add(i));
      }
    });
    const bingoDone = bingoCells.filter(c => c.isStamped).length;
    const bingoEmptyCount = bingoCells.filter(c => !c.title).length;

    return [
      {
        id: 'az',
        kind: 'preset',
        isAnnual: azScope.isAnnual,
        iconName: 'bookOpen',
        title: 'A a Z',
        subtitle: azMode === 'title' ? 'Títulos de A a Z' : 'Autores de A a Z',
        current: azFilled,
        target: 26,
        unit: 'letras',
        pct: Math.round((azFilled / 26) * 100),
        books: azSlots.map(s => s.book).filter(Boolean),
        extra: { azMode, azMap, azSlots }
      },
      {
        id: 'rainbow',
        kind: 'preset',
        isAnnual: rainbowScope.isAnnual,
        iconName: 'palette',
        title: 'Arco-íris Literário',
        subtitle: '8 cores de capa na estante',
        current: rainbowDone,
        target: 8,
        unit: 'cores',
        pct: Math.round((rainbowDone / 8) * 100),
        books: rainbowSlots.map(s => s.book).filter(Boolean),
        extra: { rainbowSlots, rainbowFamilies: rainbowSlots.map(s => ({ ...s, swatch: s.hex, books: s.book ? [s.book] : [] })) }
      },
      {
        id: 'months',
        kind: 'preset',
        isAnnual: monthsScope.isAnnual,
        iconName: 'calendar',
        title: '12 Meses, 12 Leituras',
        subtitle: 'Calendário de leituras e gêneros',
        current: monthsDone,
        target: 12,
        unit: 'meses',
        pct: Math.round((monthsDone / 12) * 100),
        books: monthSlots.map(s => s.book).filter(Boolean),
        extra: { monthSlots }
      },
      {
        id: 'decades',
        kind: 'preset',
        isAnnual: decadesScope.isAnnual,
        iconName: 'clock',
        title: 'Onda das Décadas',
        subtitle: 'Linha do tempo por ano de publicação',
        current: decadesDone,
        target: 9,
        unit: 'décadas',
        pct: Math.round((decadesDone / 9) * 100),
        books: decadeSlots.map(s => s.book).filter(Boolean),
        extra: { decadeSlots }
      },
      {
        id: 'elements',
        kind: 'preset',
        isAnnual: elementsScope.isAnnual,
        iconName: 'sparkles',
        title: 'Os 4 Elementos',
        subtitle: 'Terra, Água, Fogo e Ar',
        current: elementsDone,
        target: 4,
        unit: 'elementos',
        pct: Math.round((elementsDone / 4) * 100),
        books: elementSlots.map(s => s.book).filter(Boolean),
        extra: { elementSlots }
      },
      {
        id: 'seasons',
        kind: 'preset',
        isAnnual: seasonsScope.isAnnual,
        iconName: 'sun',
        title: 'Roda das Estações',
        subtitle: 'Primavera, Verão, Outono e Inverno',
        current: seasonsDone,
        target: 4,
        unit: 'estações',
        pct: Math.round((seasonsDone / 4) * 100),
        books: seasonSlots.map(s => s.book).filter(Boolean),
        extra: { seasonSlots }
      },
      {
        id: 'pageScale',
        kind: 'preset',
        isAnnual: pageScaleScope.isAnnual,
        iconName: 'barChart',
        title: 'Escala de Páginas',
        subtitle: 'Do livro curto ao épico (+600 págs.)',
        current: pageScaleDone,
        target: 5,
        unit: 'faixas',
        pct: Math.round((pageScaleDone / 5) * 100),
        books: pageScaleSlots.map(s => s.book).filter(Boolean),
        extra: { pageScaleSlots }
      },
      {
        id: 'genresPassport',
        kind: 'preset',
        isAnnual: genresScope.isAnnual,
        iconName: 'award',
        title: 'Passaporte de Gêneros',
        subtitle: '6 selos de gêneros literários',
        current: genresPassportDone,
        target: 6,
        unit: 'selos',
        pct: Math.round((genresPassportDone / 6) * 100),
        books: passportGenreSlots.map(s => s.book).filter(Boolean),
        extra: { passportGenres, passportGenreSlots }
      },
      {
        id: 'tijolao',
        kind: 'preset',
        isAnnual: tijolaoScope.isAnnual,
        iconName: 'book',
        title: 'Estante dos Tijolões',
        subtitle: `Obras com +${tijolaoPages} páginas`,
        current: tijolaoBooks.length,
        target: Math.max(5, tijolaoBooks.length),
        unit: 'tijolões',
        pct: Math.min(100, Math.round((tijolaoBooks.length / Math.max(5, tijolaoBooks.length)) * 100)),
        books: tijolaoBooks,
        extra: { tijolaoPages }
      },
      {
        id: 'world',
        kind: 'preset',
        isAnnual: worldScope.isAnnual,
        iconName: 'compass',
        title: 'Volta ao Mundo',
        subtitle: 'Selos de viagem do Mapa-Múndi',
        current: conqueredCountries.length,
        target: worldTotalCountries,
        unit: 'países',
        pct: worldTotalCountries > 0 ? Math.min(100, Math.round((conqueredCountries.length / worldTotalCountries) * 100)) : 0,
        books: worldBooks,
        extra: { conqueredCountries, milestones: worldMilestones }
      },
      {
        id: 'bingo',
        kind: 'preset',
        isAnnual: bingoAnnual,
        iconName: 'grid',
        title: 'Bingo Literário',
        subtitle: 'Cartela clássica 5×5 conectada ao banco de desafios',
        current: bingoDone,
        target: 25,
        unit: 'carimbados',
        pct: Math.round((bingoDone / 25) * 100),
        books: bingoCells.map(c => c.book).filter(Boolean),
        extra: { bingoCells, winningIndices, completedBingoLines, bingoEmptyCount }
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
    const currentYear = new Date().getFullYear();
    const isHistoryView = selectedYear < currentYear;
    const isFutureView = selectedYear > currentYear;
    const minYear = 2018;
    const maxYear = currentYear + 1;

    const goals = (state.goals || []).map(g => evaluateGoal(g, state.books));
    const presets = evaluatePresets(state, selectedYear);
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

    // Na página principal exibimos APENAS desafios sorteados/aceitos (ativos) e já concluídos
    const pinnedSet = new Set(bankNorm.pinnedIds || []);
    const activeDrawnItems = (bankNorm.pinnedIds || [])
      .map(id => allChecklistItems.find(it => it.id === id))
      .filter(it => it && !(bankNorm.progress[it.id] || {}).completed);
    const completedItems = allChecklistItems
      .filter(it => (bankNorm.progress[it.id] || {}).completed);

    const visibleDrawnItems = drawnFilter === 'active'
      ? activeDrawnItems
      : (drawnFilter === 'completed' ? completedItems : [...activeDrawnItems, ...completedItems]);

    function renderDrawnRow(it) {
      const p = bankNorm.progress[it.id] || { completed: false, linkedBookId: '' };
      const linkedBook = p.linkedBookId ? booksById.get(p.linkedBookId) : null;
      const isPinned = pinnedSet.has(it.id);
      const fg = linkedBook ? M.getContrastText(linkedBook.spineColor) : '#fff';

      return `
        <div class="checklist-item-row ${p.completed ? 'is-completed' : 'is-pinned-row'}">
          <label class="chk-box-wrap" title="${p.completed ? 'Desmarcar conclusão' : 'Marcar como concluído'}">
            <input type="checkbox" class="chk-native-input" data-chk-toggle="${it.id}" ${p.completed ? 'checked' : ''} />
            <span class="chk-custom-box">${p.completed ? icon('check', 12) : ''}</span>
          </label>

          <div class="chk-main-col">
            <div class="chk-title-text">${M.escapeHtml(it.title)}</div>
            <div class="chk-meta-row">
              <span class="da-mini-chip">${M.escapeHtml(it.category)}</span>
              ${p.completed
                ? `<span class="badge badge-read" style="font-size:0.68rem">Concluído</span>`
                : `<span class="badge" style="background:var(--accent-soft);color:var(--accent);font-size:0.68rem">Em andamento</span>`}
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

            ${isPinned ? `
              <button type="button" class="icon-btn chk-action-icon" data-chk-pin="${it.id}" title="Remover dos ativos">
                ${icon('x', 13)}
              </button>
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
              Metas por período, desafios literários e sorteio por categorias.
            </p>
          </div>
          <div class="page-actions">
            <div class="year-switcher-pill" role="group" aria-label="Selecionar ano dos desafios">
              <button type="button" class="year-nav-btn" id="btn-year-prev" ${selectedYear <= minYear ? 'disabled' : ''} title="Ano anterior">
                ${icon('chevronLeft', 15)}
              </button>
              <span class="year-switcher-label tabular" id="challenges-selected-year">${selectedYear}</span>
              <button type="button" class="year-nav-btn" id="btn-year-next" ${selectedYear >= maxYear ? 'disabled' : ''} title="Próximo ano">
                ${icon('chevronRight', 15)}
              </button>
            </div>
            <button type="button" class="btn btn-primary" id="btn-raffle-challenge">
              ${icon('shuffle', 15)} Sortear Desafio
            </button>
            <button type="button" class="btn btn-secondary" id="btn-new-challenge-goal">
              ${icon('plus', 15)} Novo Desafio / Meta
            </button>
          </div>
        </div>

        ${(isHistoryView || isFutureView) ? `
          <div class="history-mode-banner" role="status">
            <div style="display:flex;align-items:center;gap:8px">
              ${icon('calendar', 15)}
              <span>
                ${isHistoryView
                  ? `Consultando histórico de <strong>${selectedYear}</strong> (modo visualização).`
                  : `Visualizando ciclo futuro de <strong>${selectedYear}</strong>.`}
              </span>
            </div>
            <button type="button" class="btn btn-secondary btn-xs" id="btn-year-back-current">
              Voltar para ${currentYear}
            </button>
          </div>
        ` : ''}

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
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                      <label class="annual-toggle-label ${ev.cycle.durationType === 'recurring_annual' ? 'is-annual' : ''}" data-stop-card="1" title="Renova automaticamente todo dia 1º de janeiro">
                        <input type="checkbox" data-goal-annual="${ev.goal.id}" ${ev.cycle.durationType === 'recurring_annual' ? 'checked' : ''} />
                        ${icon('calendar', 11)} Meta Anual
                      </label>
                      ${ev.isRecurring ? `
                        <button type="button" class="btn btn-secondary btn-xs" data-open-goal-history="${ev.goal.id}">
                          ${icon('archive', 12)} Histórico (${ev.history.length})
                        </button>
                      ` : ''}
                    </div>
                    <span style="color:var(--accent);font-size:0.78rem;font-weight:700">Gerenciar livros →</span>
                  </div>
                </article>
              `).join('')}
            </div>
          `}
        </section>

        <!-- 2. DESAFIOS PRÉ-DETERMINADOS -->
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

          <div class="visual-challenges-grid">
            ${presets.map(p => {
              let bodyHtml = '';
              let rightBadge = `<span class="vch-counter tabular"><strong>${p.current}</strong> / ${p.target}</span>`;

              if (p.id === 'az') {
                bodyHtml = `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px">
                    <span class="ch-card-sub" style="font-size:0.74rem">${isHistoryView ? `Registro de ${selectedYear}` : 'Clique em qualquer letra para vincular'}</span>
                    <div class="segmented-group" style="padding:2px">
                      <button type="button" class="seg-btn ${azMode === 'title' ? 'active' : ''}" style="padding:2px 8px;font-size:0.7rem" data-az-mode="title">Título</button>
                      <button type="button" class="seg-btn ${azMode === 'author' ? 'active' : ''}" style="padding:2px 8px;font-size:0.7rem" data-az-mode="author">Autor</button>
                    </div>
                  </div>
                  <div class="az-seal-grid">
                    ${p.extra.azSlots.map(s => `
                      <button type="button"
                              class="az-seal ${s.book ? 'done' : ''}"
                              data-slot-key="${s.key}"
                              data-slot-challenge-id="az"
                              data-slot-challenge="A a Z"
                              data-slot-label="Letra ${s.letter}"
                              data-slot-hint="Escolha um livro com inicial ${s.letter} (${azMode === 'title' ? 'Título' : 'Autor'})"
                              data-slot-book-id="${s.book ? s.book.id : ''}"
                              title="${s.book ? `${s.letter}: ${M.escapeHtml(s.book.title)} — ${M.escapeHtml(s.book.author)}` : `Letra ${s.letter} — clique para vincular`}">
                        ${s.letter}
                      </button>
                    `).join('')}
                  </div>
                `;
              } else if (p.id === 'rainbow') {
                bodyHtml = `
                  <div class="rainbow-spines-row">
                    ${p.extra.rainbowSlots.map(s => {
                      const fg = M.getContrastText(s.hex);
                      return `
                        <button type="button"
                                class="rainbow-spine-slot ${s.book ? 'done' : ''}"
                                style="--slot-hex:${s.hex};--slot-fg:${fg}"
                                data-slot-key="${s.key}"
                                data-slot-challenge-id="rainbow"
                                data-slot-challenge="Arco-íris Literário"
                                data-slot-label="Capa ${s.label}"
                                data-slot-hint="Vincule um livro com capa predominante ${s.label.toLowerCase()}"
                                data-slot-book-id="${s.book ? s.book.id : ''}"
                                title="${s.book ? `${s.label}: ${M.escapeHtml(s.book.title)}` : `${s.label} — clique para vincular`}">
                          <span class="rainbow-spine-swatch" style="background:${s.hex}"></span>
                          <span class="rainbow-spine-name">${s.label}</span>
                          ${s.book ? `<span class="rainbow-spine-book">${M.escapeHtml(s.book.title)}</span>` : `<span class="rainbow-spine-empty">+</span>`}
                        </button>
                      `;
                    }).join('')}
                  </div>
                `;
              } else if (p.id === 'months') {
                bodyHtml = `
                  <div class="months-calendar-grid">
                    ${p.extra.monthSlots.map(s => `
                      <button type="button"
                              class="month-tile ${s.book ? 'done' : ''}"
                              data-slot-key="${s.key}"
                              data-slot-challenge-id="months"
                              data-slot-challenge="12 Meses, 12 Leituras"
                              data-slot-label="${s.label}"
                              data-slot-hint="Vincule o livro ou gênero lido em ${s.label}"
                              data-slot-book-id="${s.book ? s.book.id : ''}"
                              title="${s.book ? `${s.label}: ${M.escapeHtml(s.book.title)} (${M.escapeHtml(s.book.genre || '')})` : `${s.label} — clique para vincular`}">
                        <span class="month-tile-name">${s.label}</span>
                        <span class="month-tile-sub">${s.book ? M.escapeHtml(s.book.genre || s.book.title) : '+'}</span>
                      </button>
                    `).join('')}
                  </div>
                `;
              } else if (p.id === 'decades') {
                bodyHtml = `
                  <div class="decades-timeline">
                    <div class="decades-track-line" aria-hidden="true"></div>
                    <div class="decades-nodes-row">
                      ${p.extra.decadeSlots.map(s => `
                        <button type="button"
                                class="decade-node ${s.book ? 'done' : ''}"
                                data-slot-key="${s.key}"
                                data-slot-challenge-id="decades"
                                data-slot-challenge="Onda das Décadas"
                                data-slot-label="${s.label}"
                                data-slot-hint="Vincule um livro publicado em ${s.label}"
                                data-slot-book-id="${s.book ? s.book.id : ''}"
                                title="${s.book ? `${s.label}: ${M.escapeHtml(s.book.title)}${s.book.year ? ` (${s.book.year})` : ''}` : `${s.label} — clique para vincular`}">
                          <span class="decade-dot">${s.book ? icon('check', 10) : ''}</span>
                          <span class="decade-lbl">${s.short}</span>
                        </button>
                      `).join('')}
                    </div>
                  </div>
                `;
              } else if (p.id === 'elements') {
                bodyHtml = `
                  <div class="elements-medallions-grid">
                    ${p.extra.elementSlots.map(s => `
                      <button type="button"
                              class="element-medallion ${s.book ? 'done' : ''}"
                              data-slot-key="${s.key}"
                              data-slot-challenge-id="elements"
                              data-slot-challenge="Os 4 Elementos"
                              data-slot-label="Elemento ${s.label}"
                              data-slot-hint="${M.escapeHtml(s.hint)}"
                              data-slot-book-id="${s.book ? s.book.id : ''}"
                              title="${s.book ? `${s.label}: ${M.escapeHtml(s.book.title)}` : `${s.label} — clique para vincular`}">
                        <span class="element-medallion-ring">${icon(s.icon, 20)}</span>
                        <span class="element-medallion-name">${s.label}</span>
                        <span class="element-medallion-book">${s.book ? M.escapeHtml(s.book.title) : 'Vincular'}</span>
                      </button>
                    `).join('')}
                  </div>
                `;
              } else if (p.id === 'seasons') {
                bodyHtml = `
                  <div class="seasons-wheel-layout">
                    <svg class="seasons-wheel-svg" viewBox="0 0 140 140" role="img" aria-label="Roda das Estações">
                      <circle cx="70" cy="70" r="65" fill="none" stroke="rgba(197,160,89,0.28)" stroke-width="1" />
                      ${p.extra.seasonSlots.map(s => `
                        <g>
                          <path class="season-wedge ${s.book ? 'done' : ''}"
                                d="${s.path}"
                                role="button"
                                tabindex="0"
                                data-slot-key="${s.key}"
                                data-slot-challenge-id="seasons"
                                data-slot-challenge="Roda das Estações"
                                data-slot-label="${s.label}"
                                data-slot-hint="${M.escapeHtml(s.hint)}"
                                data-slot-book-id="${s.book ? s.book.id : ''}">
                            <title>${s.book ? `${s.label}: ${M.escapeHtml(s.book.title)}` : `${s.label} — clique para vincular`}</title>
                          </path>
                          <text x="${s.tx}" y="${s.ty}" class="season-wedge-text ${s.book ? 'done' : ''}">${s.short}</text>
                        </g>
                      `).join('')}
                      <circle cx="70" cy="70" r="20" fill="var(--bg-surface)" stroke="#c5a059" stroke-width="1.2" />
                      <text x="70" y="73.5" text-anchor="middle" style="font-family:var(--font-serif);font-size:11px;font-weight:700;fill:#c5a059">${p.current}/4</text>
                    </svg>

                    <div class="seasons-legend-col">
                      ${p.extra.seasonSlots.map(s => `
                        <button type="button"
                                class="season-chip-btn ${s.book ? 'done' : ''}"
                                data-slot-key="${s.key}"
                                data-slot-challenge-id="seasons"
                                data-slot-challenge="Roda das Estações"
                                data-slot-label="${s.label}"
                                data-slot-hint="${M.escapeHtml(s.hint)}"
                                data-slot-book-id="${s.book ? s.book.id : ''}"
                                title="${s.book ? `${s.label}: ${M.escapeHtml(s.book.title)}` : `${s.label} — clique para vincular`}">
                          <span class="season-chip-name">${s.label}</span>
                          <span class="season-chip-book">${s.book ? M.escapeHtml(s.book.title) : 'Vincular livro'}</span>
                        </button>
                      `).join('')}
                    </div>
                  </div>
                `;
              } else if (p.id === 'pageScale') {
                bodyHtml = `
                  <div class="page-scale-shelf">
                    <div class="page-scale-steps">
                      ${p.extra.pageScaleSlots.map(s => `
                        <button type="button"
                                class="page-scale-spine ${s.book ? 'done' : ''}"
                                style="height:${s.height}px"
                                data-slot-key="${s.key}"
                                data-slot-challenge-id="pageScale"
                                data-slot-challenge="Escala de Páginas"
                                data-slot-label="${s.label} (${s.range})"
                                data-slot-hint="${M.escapeHtml(s.hint)}"
                                data-slot-book-id="${s.book ? s.book.id : ''}"
                                title="${s.book ? `${s.label}: ${M.escapeHtml(s.book.title)} (${s.book.pages || '?'} págs.)` : `${s.label} (${s.range}) — clique para vincular`}">
                          <span class="page-scale-lbl">${s.label}</span>
                          <span class="page-scale-range">${s.range}</span>
                          <span class="page-scale-book">${s.book ? `${s.book.pages ? `${s.book.pages}p` : M.escapeHtml(s.book.title)}` : '+'}</span>
                        </button>
                      `).join('')}
                    </div>
                    <div class="tijolao-plank"></div>
                  </div>
                `;
              } else if (p.id === 'genresPassport') {
                bodyHtml = `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px">
                    <span class="ch-card-sub" style="font-size:0.74rem">${isHistoryView ? `Selos de ${selectedYear}` : 'Clique em um selo para vincular'}</span>
                    ${!isHistoryView ? `
                      <button type="button" class="btn btn-secondary btn-xs" id="btn-edit-passport-genres" style="padding:2px 8px;font-size:0.7rem">
                        ${icon('edit', 11)} Editar gêneros
                      </button>
                    ` : ''}
                  </div>
                  <div class="genres-passport-grid">
                    ${p.extra.passportGenreSlots.map(s => `
                      <button type="button"
                              class="genre-stamp-btn ${s.book ? 'done' : ''}"
                              data-slot-key="${s.key}"
                              data-slot-challenge-id="genresPassport"
                              data-slot-challenge="Passaporte de Gêneros"
                              data-slot-label="Gênero: ${M.escapeHtml(s.genre)}"
                              data-slot-hint="Vincule um livro do gênero ${M.escapeHtml(s.genre)}"
                              data-slot-book-id="${s.book ? s.book.id : ''}"
                              data-slot-raffle="${M.escapeHtml(JSON.stringify({ genre: s.genre }))}"
                              title="${s.book ? `${M.escapeHtml(s.genre)}: ${M.escapeHtml(s.book.title)}` : `${M.escapeHtml(s.genre)} — clique para vincular`}">
                        <span class="genre-stamp-seal">${icon(s.book ? 'check' : 'award', 12)}</span>
                        <span class="genre-stamp-name">${M.escapeHtml(s.genre)}</span>
                        <span class="genre-stamp-book">${s.book ? M.escapeHtml(s.book.title) : 'Pendente'}</span>
                      </button>
                    `).join('')}
                  </div>
                `;
              } else if (p.id === 'bingo') {
                const linesCount = p.extra.completedBingoLines;
                rightBadge = `
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end">
                    <span class="vch-counter tabular"><strong>${p.current}</strong> / 25 carimbados${linesCount > 0 ? ` • ${linesCount} ${linesCount === 1 ? 'linha' : 'linhas'}` : ''}</span>
                    ${linesCount > 0 ? `<span class="badge bingo-win-pill">${icon('sparkles', 11)} Linha Completa • BINGO</span>` : ''}
                  </div>
                `;
                bodyHtml = `
                  <div class="bingo-toolbar">
                    <div style="display:flex;flex-wrap:wrap;gap:8px">
                      ${!isHistoryView ? `
                        <button type="button" class="btn btn-primary btn-xs" id="btn-bingo-fill-board">
                          ${icon('shuffle', 13)} Sortear Cartela Completa
                        </button>
                        <button type="button" class="btn btn-secondary btn-xs" id="btn-bingo-reset-board">
                          ${icon('rotateCcw', 13)} Limpar / Nova Cartela
                        </button>
                      ` : `<span class="table-meta">Cartela arquivada de ${selectedYear}</span>`}
                    </div>
                    <span class="table-meta">${p.extra.bingoEmptyCount > 0 ? `${p.extra.bingoEmptyCount} espaço(s) vazio(s)` : 'Cartela preenchida'}</span>
                  </div>

                  <div class="bingo-grid-5x5-wrap">
                    <div class="bingo-grid-5x5" role="grid" aria-label="Cartela 5x5 do Bingo Literário">
                      ${p.extra.bingoCells.map(cell => {
                        const inWin = p.extra.winningIndices.has(cell.index);
                        const hasPrompt = Boolean(cell.title);
                        const fg = cell.book ? M.getContrastText(cell.book.spineColor) : '#12100e';
                        const tipText = hasPrompt
                          ? `${cell.title}${cell.book ? ` — Livro: ${cell.book.title} (${cell.book.author})` : (cell.isStamped ? ' — Carimbado' : ' — Clique para vincular livro')}`
                          : 'Espaço vazio — clique para sortear ou adicionar desafio';

                        return `
                          <div class="bingo5-cell ${hasPrompt ? 'has-prompt' : 'is-empty'} ${cell.isStamped ? 'stamped' : ''} ${inWin ? 'winning-line' : ''} ${cell.isFreeSpace ? 'is-free-space' : ''}"
                               role="gridcell"
                               tabindex="0"
                               data-bingo-cell="${cell.index}"
                               data-bingo-book-id="${cell.book ? cell.book.id : ''}"
                               title="${M.escapeHtml(tipText)}">
                            ${hasPrompt ? `
                              ${!isHistoryView ? `
                                <button type="button" class="bingo5-edit-btn" data-bingo-edit-cell="${cell.index}" title="Editar ou sortear outro desafio para este quadrado">
                                  ${icon('edit', 11)}
                                </button>
                              ` : ''}
                              ${cell.isStamped ? `<span class="bingo5-stamp-seal" aria-hidden="true">${icon(cell.isFreeSpace && !cell.book ? 'starFilled' : 'check', 11)}</span>` : ''}
                              <div class="bingo5-cell-title">${M.escapeHtml(cell.title)}</div>
                              ${cell.book ? `
                                <div class="bingo5-book-chip">
                                  <span class="bingo5-mini-cover" style="background:${cell.book.spineColor};color:${fg}">
                                    ${cell.book.coverUrl ? `<img src="${M.escapeHtml(cell.book.coverUrl)}" alt="" />` : M.escapeHtml((cell.book.title || '?')[0].toUpperCase())}
                                  </span>
                                  <span class="bingo5-book-name">${M.escapeHtml(cell.book.title)}</span>
                                </div>
                              ` : (cell.isStamped
                                ? `<span class="bingo5-stamped-tag">${cell.isFreeSpace ? 'Espaço Livre' : 'Carimbado'}</span>`
                                : `<span class="bingo5-empty-hint">${isHistoryView ? 'Pendente' : 'Vincular livro'}</span>`)}
                            ` : `
                              <span class="bingo5-plus">${icon('plus', 15)}</span>
                              <span class="bingo5-empty-hint">${isHistoryView ? 'Vazio' : 'Definir'}</span>
                            `}
                          </div>
                        `;
                      }).join('')}
                    </div>
                  </div>
                `;
              } else if (p.id === 'tijolao') {
                rightBadge = `<span class="vch-counter tabular"><strong>${p.current}</strong> lido${p.current === 1 ? '' : 's'}</span>`;
                bodyHtml = `
                  <div class="tijolao-mini-shelf">
                    <div class="tijolao-spines-row">
                      ${p.books.slice(0, 8).map(b => {
                        const bg = b.spineColor || '#5c4938';
                        const fg = M.getContrastText(bg);
                        const w = Math.max(30, Math.min(48, Math.round(24 + (Number(b.pages) || 500) * 0.025)));
                        return `
                          <button type="button"
                                  class="tijolao-spine-item"
                                  style="background:${bg};color:${fg};width:${w}px"
                                  data-tijolao-book="${b.id}"
                                  title="${M.escapeHtml(b.title)} (${b.pages || '?'} págs.)">
                            <span class="tijolao-spine-title">${M.escapeHtml(b.title)}</span>
                            <span class="tijolao-spine-pages">${b.pages || '500+'}p</span>
                          </button>
                        `;
                      }).join('')}
                      ${!isHistoryView ? `
                        <button type="button"
                                class="tijolao-add-spine"
                                data-slot-key="tijolao:add"
                                data-slot-challenge-id="tijolao"
                                data-slot-challenge="Estante dos Tijolões"
                                data-slot-label="Adicionar Tijolão (+${p.extra.tijolaoPages} págs.)"
                                data-slot-hint="Vincule um livro longo do acervo ou sorteie um tijolão no Pote"
                                data-slot-raffle="${M.escapeHtml(JSON.stringify({ onlyTijolao: true }))}"
                                title="Vincular tijolão ou sortear no Pote">
                          ${icon('plus', 15)}
                        </button>
                      ` : ''}
                    </div>
                    <div class="tijolao-plank"></div>
                  </div>
                `;
              } else if (p.id === 'world') {
                const list = p.extra.conqueredCountries || [];
                const milestones = p.extra.milestones || [];
                bodyHtml = `
                  <div class="progress-track" style="height:7px">
                    <div class="progress-fill ${p.pct >= 100 ? 'green' : ''}" style="width:${p.pct}%"></div>
                  </div>
                  <div class="passport-stamps-row" aria-label="Selos de viagem">
                    ${milestones.map(ms => `
                      <div class="passport-stamp ${p.current >= ms.count ? 'reached' : ''}" title="${ms.tag}: ${ms.count} países">
                        <span class="stamp-num">${M.escapeHtml(ms.label)}</span>
                        <span class="stamp-tag">${M.escapeHtml(ms.tag)}</span>
                      </div>
                    `).join('')}
                  </div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                    <div class="da-mini-chips">
                      ${list.length > 0
                        ? list.slice(0, 4).map(c => `<span class="da-mini-chip">${M.escapeHtml(c.name)}</span>`).join('')
                        : '<span class="ch-card-sub" style="font-size:0.75rem">Nenhum país lido ainda</span>'}
                    </div>
                    <button type="button" class="btn btn-secondary btn-xs" data-go-world-map="1">
                      ${icon('globe', 12)} Ver no Mapa
                    </button>
                  </div>
                `;
              }

              return `
                <article class="da-challenge-card vch-card vch-${p.id} ${p.id === 'bingo' ? 'vch-full-span' : ''}" data-open-preset="${p.id}">
                  <div class="vch-card-head">
                    <div style="display:flex;align-items:center;gap:10px;min-width:0">
                      <span class="kpi-icon">${icon(p.iconName, 17)}</span>
                      <div style="min-width:0">
                        <h3 class="ch-card-title" style="font-size:1.08rem;line-height:1.2">${M.escapeHtml(p.title)}</h3>
                        <div class="ch-card-sub" style="font-size:0.75rem;margin-top:2px">${M.escapeHtml(p.subtitle)}</div>
                      </div>
                    </div>
                    ${rightBadge}
                  </div>

                  <div class="vch-card-body">
                    ${bodyHtml}
                  </div>

                  <div class="vch-card-foot">
                    <label class="annual-toggle-label ${p.isAnnual ? 'is-annual' : ''}" data-stop-card="1" title="Quando ativo, reinicia automaticamente na virada do ano preservando o histórico anterior">
                      <input type="checkbox" data-ch-annual="${p.id}" ${p.isAnnual ? 'checked' : ''} ${isHistoryView ? 'disabled' : ''} />
                      ${icon('calendar', 11)} Meta Anual
                    </label>
                    <span class="table-meta" style="font-size:0.72rem">${p.isAnnual ? `Ciclo ${selectedYear}` : 'Contínuo'}</span>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </section>

        <!-- 3. SORTEADOR DE DESAFIOS (1 LIVRO) & DESAFIOS SORTEADOS/CONCLUÍDOS -->
        <section style="margin-bottom:28px">
          <div class="da-section-head">
            <div>
              <h2 class="da-section-title">
                ${icon('sparkles', 18)} Sorteio de Desafios
                <span class="da-pill" style="font-family:var(--font-sans)">${completedChecklistCount}/${allChecklistItems.length}</span>
              </h2>
            </div>
            <button type="button" class="btn btn-secondary btn-xs" id="btn-open-bank-manager">
              ${icon('layers', 13)} Gerenciar banco / + Adicionar desafio
            </button>
          </div>

          <!-- Card de Destaque do Sorteador -->
          <div class="raffle-spotlight-card">
            <div style="flex:1;min-width:220px">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                <strong style="font-family:var(--font-serif);font-size:1.12rem">Sortear um desafio de 1 livro</strong>
              </div>
              <p class="ch-card-sub" style="margin:0 0 10px;font-size:0.84rem">
                Escolha uma, várias ou todas as ${allCategories.length} categorias e sorteie entre <strong>${pendingChecklistCount} desafios pendentes</strong>.
              </p>
              <div class="progress-track" style="max-width:340px">
                <div class="progress-fill ${checklistPct >= 100 ? 'green' : ''}" style="width:${checklistPct}%"></div>
              </div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
              <button type="button" class="btn btn-primary" id="btn-inline-raffle-challenge">
                ${icon('shuffle', 15)} Sortear Desafio
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-quick-add-bank-item">
                ${icon('plus', 14)} Novo desafio
              </button>
            </div>
          </div>

          ${(activeDrawnItems.length > 0 || completedItems.length > 0) ? `
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin:14px 0 10px">
              <div class="segmented-group" role="group" aria-label="Filtrar desafios sorteados">
                <button type="button" class="seg-btn ${drawnFilter === 'all' ? 'active' : ''}" data-drawn-filter="all">
                  Todos (${activeDrawnItems.length + completedItems.length})
                </button>
                <button type="button" class="seg-btn ${drawnFilter === 'active' ? 'active' : ''}" data-drawn-filter="active">
                  Ativos (${activeDrawnItems.length})
                </button>
                <button type="button" class="seg-btn ${drawnFilter === 'completed' ? 'active' : ''}" data-drawn-filter="completed">
                  Concluídos (${completedItems.length})
                </button>
              </div>
            </div>

            ${visibleDrawnItems.length === 0 ? `
              <div class="da-empty-box"><p>Nenhum desafio neste filtro.</p></div>
            ` : `
              <div class="checklist-rows-stack">
                ${visibleDrawnItems.map(renderDrawnRow).join('')}
              </div>
            `}
          ` : ''}
        </section>

        <!-- 4. DESAFIOS PERSONALIZADOS -->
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

    // Bindings comuns e Seletor de Ano (◄ 2026 ►)
    const prevYearBtn = container.querySelector('#btn-year-prev');
    if (prevYearBtn) {
      prevYearBtn.addEventListener('click', () => {
        if (selectedYear > minYear) {
          selectedYear -= 1;
          render(container, state, actions);
        }
      });
    }
    const nextYearBtn = container.querySelector('#btn-year-next');
    if (nextYearBtn) {
      nextYearBtn.addEventListener('click', () => {
        if (selectedYear < maxYear) {
          selectedYear += 1;
          render(container, state, actions);
        }
      });
    }
    const backCurrentBtn = container.querySelector('#btn-year-back-current');
    if (backCurrentBtn) {
      backCurrentBtn.addEventListener('click', () => {
        selectedYear = currentYear;
        render(container, state, actions);
      });
    }

    container.querySelectorAll('[data-stop-card]').forEach(el => {
      el.addEventListener('click', e => e.stopPropagation());
    });

    container.querySelectorAll('[data-ch-annual]').forEach(cb => {
      cb.addEventListener('change', e => {
        e.stopPropagation();
        actions.toggleChallengeAnnualFlag(cb.dataset.chAnnual, cb.checked);
      });
    });

    container.querySelectorAll('[data-goal-annual]').forEach(cb => {
      cb.addEventListener('change', e => {
        e.stopPropagation();
        actions.toggleGoalAnnualFlag(cb.dataset.goalAnnual, cb.checked);
      });
    });

    const editGenresBtn = container.querySelector('#btn-edit-passport-genres');
    if (editGenresBtn) {
      editGenresBtn.addEventListener('click', e => {
        e.stopPropagation();
        const gp = presets.find(x => x.id === 'genresPassport');
        actions.openGenresPassportEditor((gp && gp.extra && gp.extra.passportGenres) || DEFAULT_PASSPORT_GENRES);
      });
    }

    container.querySelector('#btn-raffle-challenge').addEventListener('click', () => actions.openChallengeRaffle());
    const inlineRaffleBtn = container.querySelector('#btn-inline-raffle-challenge');
    if (inlineRaffleBtn) inlineRaffleBtn.addEventListener('click', () => actions.openChallengeRaffle());

    const openBankBtn = container.querySelector('#btn-open-bank-manager');
    if (openBankBtn) openBankBtn.addEventListener('click', () => actions.openChallengeBankManager(false));

    const quickAddBankBtn = container.querySelector('#btn-quick-add-bank-item');
    if (quickAddBankBtn) quickAddBankBtn.addEventListener('click', () => actions.openChallengeBankManager(true));

    const newGoalHeaderBtn = container.querySelector('#btn-new-challenge-goal');
    if (newGoalHeaderBtn) newGoalHeaderBtn.addEventListener('click', () => actions.openChallengeCreator('goal'));

    // Bindings dos Desafios Sorteados / Concluídos
    container.querySelectorAll('[data-drawn-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        drawnFilter = btn.dataset.drawnFilter;
        render(container, state, actions);
      });
    });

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

    container.querySelectorAll('[data-go-world-map]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.openWorldMap();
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
        if (e.target.closest('[data-open-goal-history]') || e.target.closest('[data-stop-card]')) return;
        actions.openGoalDetail(card.dataset.openGoal, false);
      });
    });

    container.querySelectorAll('[data-slot-key]').forEach(btn => {
      const handleSlot = e => {
        e.stopPropagation();
        const linkedBookId = btn.dataset.slotBookId || '';
        if (isHistoryView) {
          if (linkedBookId) actions.openBookDetail(linkedBookId);
          return;
        }
        let raffleFilters = {};
        if (btn.dataset.slotRaffle) {
          try { raffleFilters = JSON.parse(btn.dataset.slotRaffle); } catch { /* ignore */ }
        }
        actions.openChallengeSlotPicker({
          slotKey: btn.dataset.slotKey,
          challengeId: btn.dataset.slotChallengeId || (btn.dataset.slotKey || '').split(':')[0],
          challengeTitle: btn.dataset.slotChallenge,
          slotLabel: btn.dataset.slotLabel,
          slotHint: btn.dataset.slotHint,
          currentBookId: linkedBookId,
          year: selectedYear,
          raffleFilters
        });
      };
      btn.addEventListener('click', handleSlot);
      if (btn.tagName.toLowerCase() !== 'button') {
        btn.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleSlot(e);
          }
        });
      }
    });

    container.querySelectorAll('[data-tijolao-book]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.openBookDetail(btn.dataset.tijolaoBook);
      });
    });

    const bingoFillBtn = container.querySelector('#btn-bingo-fill-board');
    if (bingoFillBtn) {
      bingoFillBtn.addEventListener('click', e => {
        e.stopPropagation();
        actions.openBingoFillModal(selectedYear);
      });
    }

    const bingoResetBtn = container.querySelector('#btn-bingo-reset-board');
    if (bingoResetBtn) {
      bingoResetBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (window.confirm(`Limpar a cartela de ${selectedYear} do Bingo Literário e começar uma nova cartela 5×5?`)) {
          actions.resetBingoBoard(selectedYear);
        }
      });
    }

    container.querySelectorAll('[data-bingo-edit-cell]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.openBingoCellModal(Number(btn.dataset.bingoEditCell), 'edit', selectedYear);
      });
    });

    container.querySelectorAll('[data-bingo-cell]').forEach(cellEl => {
      const openCell = e => {
        if (e.target.closest('[data-bingo-edit-cell]')) return;
        e.stopPropagation();
        if (isHistoryView) {
          const bId = cellEl.dataset.bingoBookId;
          if (bId) actions.openBookDetail(bId);
          return;
        }
        const idx = Number(cellEl.dataset.bingoCell);
        const mode = cellEl.classList.contains('has-prompt') ? 'book' : 'edit';
        actions.openBingoCellModal(idx, mode, selectedYear);
      };
      cellEl.addEventListener('click', openCell);
      cellEl.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openCell(e);
        }
      });
    });

    container.querySelectorAll('[data-open-preset]').forEach(card => {
      card.addEventListener('click', e => {
        if (
          e.target.closest('[data-az-mode]') ||
          e.target.closest('[data-go-world-map]') ||
          e.target.closest('[data-slot-key]') ||
          e.target.closest('[data-tijolao-book]') ||
          e.target.closest('[data-bingo-cell]') ||
          e.target.closest('[data-bingo-edit-cell]') ||
          e.target.closest('[data-stop-card]') ||
          e.target.closest('#btn-edit-passport-genres') ||
          e.target.closest('#btn-bingo-fill-board') ||
          e.target.closest('#btn-bingo-reset-board')
        ) return;
        actions.openPresetChallengeDetail(card.dataset.openPreset);
      });
    });

    container.querySelectorAll('[data-open-custom]').forEach(card => {
      card.addEventListener('click', () => actions.openCustomChallengeDetail(card.dataset.openCustom));
    });
  }

  return {
    ALPHABET,
    BINGO_5X5_LINES,
    DEFAULT_ANNUAL_FLAGS,
    isChallengeAnnual,
    getBingoBoardForYear,
    setSelectedYear,
    getSelectedYear,
    createDefaultBingo5x5,
    normalizeBingo5x5,
    resolveGoalCycle,
    evaluateGoal,
    evaluatePresets,
    evaluateCustomChallenge,
    render
  };
})();
