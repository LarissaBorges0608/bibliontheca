/* ============================================================
   BIBLIONTHECA — Importação em Massa de Sagas via Texto ou CSV
   Cadastra automaticamente sagas, livros, autor único por saga
   e ordem de leitura exata da lista (deixando apenas as capas).
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.SagaImport = (function () {
  const M = window.LibApp.Models;
  const { icon } = window.LibApp.Icons;

  const DA_SPINE_CYCLE = [
    '#5C2323', '#2B3A2E', '#233044', '#6E4C2B', '#3E2B4A',
    '#4A3222', '#263D3B', '#6B2D38', '#33302B', '#7A5928'
  ];

  function normalizeHeader(str) {
    return String(str || '')
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function normalizeTitleKey(str) {
    return String(str || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function detectDelimiter(headerLine) {
    const candidates = [';', ',', '\t'];
    let best = ',';
    let bestCount = 0;
    candidates.forEach(delim => {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < headerLine.length; i++) {
        const ch = headerLine[i];
        if (ch === '"') inQuotes = !inQuotes;
        else if (!inQuotes && ch === delim) count++;
      }
      if (count > bestCount) {
        bestCount = count;
        best = delim;
      }
    });
    return bestCount > 0 ? best : null;
  }

  function parseCsvRows(rawText, delimiter) {
    const text = String(rawText || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') i++;
        row.push(field.trim());
        if (row.some(c => c !== '')) rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field.trim());
        if (row.some(c => c !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    row.push(field.trim());
    if (row.some(c => c !== '')) rows.push(row);
    return rows;
  }

  function mapStatusValue(raw, fallbackStatus) {
    const v = normalizeHeader(raw);
    if (!v) return fallbackStatus || 'unread';
    if (v === 'read' || v === 'lido' || v === 'lida' || v === 'concluido' || v === 'concluida' || v === 'sim') return 'read';
    if (v === 'unread' || v === 'nao lido' || v === 'na estante' || v === 'pendente' || v === 'nao') return 'unread';
    if (v === 'wishlist' || v === 'lista de desejos' || v === 'desejos' || v === 'desejado') return 'wishlist';
    if (v === 'someday' || v === 'quero ler' || v === 'ler algum dia') return 'someday';
    if (v === 'abandoned' || v === 'abandonado' || v === 'abandonada') return 'abandoned';
    if (v === 'loaned' || v === 'emprestado') return 'loaned';
    return fallbackStatus || 'unread';
  }

  function mapFormatsValue(raw, fallbackFormats) {
    const v = normalizeHeader(raw);
    if (!v) return [...(fallbackFormats || ['physical'])];
    const parts = v.split(/[+/|,&]+/).map(s => s.trim()).filter(Boolean);
    const out = [];
    parts.forEach(p => {
      if (p.includes('fisic') || p.includes('capa') || p.includes('paperback') || p.includes('hardcover') || p.includes('box')) {
        out.push('physical');
      } else if (p.includes('ebook') || p.includes('kindle') || p.includes('epub') || p.includes('pdf') || p.includes('digital')) {
        out.push('ebook');
      } else if (p.includes('audio') || p.includes('mp3') || p.includes('audible')) {
        out.push('audiobook');
      } else if (p.includes('emprest') || p.includes('borrow') || p.includes('bibliotec')) {
        out.push('borrowed');
      }
    });
    return out.length > 0 ? [...new Set(out)] : [...(fallbackFormats || ['physical'])];
  }

  function parseNumberValue(raw) {
    if (raw === null || raw === undefined) return null;
    const cleaned = String(raw).trim().replace(',', '.');
    if (!cleaned) return null;
    const m = cleaned.match(/^\d+(?:\.\d+)?/);
    if (!m) return null;
    const n = Number(m[0]);
    return Number.isNaN(n) ? null : n;
  }

  function parseBookLine(rawLine) {
    let line = String(rawLine || '').trim();
    if (!line) return null;
    // Remove marcadores de lista (- , * , • , [ ] , [x])
    line = line.replace(/^[-*•●▪▫–—]\s+/, '').replace(/^\[[ xX]?\]\s*/, '').trim();
    if (!line) return null;

    let volumeNumber = null;
    let isExtra = false;
    let extraLabel = '';

    // Ex.: "Vol. 1 - Título", "Livro 2: Título", "#0.5 - Título", "1.5) Título", "1 - Título", "1. Título"
    const prefixMatch = line.match(/^(?:(?:vol(?:ume)?\.?|livro|book|parte|#)\s*)?(\d+(?:[.,]\d+)?)\s*(?:[.)\-–—:]|\s+[-–—]\s*|\s+)(.+)$/i);
    if (prefixMatch) {
      const candidateNum = Number(prefixMatch[1].replace(',', '.'));
      const rest = prefixMatch[2].trim();
      // Evita interpretar anos ou títulos que começam com número grande como volume (ex.: "1984")
      if (!Number.isNaN(candidateNum) && candidateNum >= 0 && candidateNum <= 200 && rest.length > 0) {
        volumeNumber = candidateNum;
        line = rest;
      }
    }

    // Detecta marcações de novela / conto / extra no título
    if (volumeNumber !== null && !Number.isInteger(volumeNumber)) {
      isExtra = true;
      extraLabel = 'Novela / Extra';
    } else if (/\((?:novela|conto|extra|spin-?off|prequel)\)\s*$/i.test(line)) {
      isExtra = true;
      const m = line.match(/\((novela|conto|extra|spin-?off|prequel)\)\s*$/i);
      extraLabel = m ? m[1] : 'Extra';
    }

    return {
      title: line.trim(),
      volumeNumber,
      isSeriesExtra: isExtra,
      extraLabel
    };
  }

  function matchHeaderColumns(headerRow) {
    const map = {};
    const norms = headerRow.map(normalizeHeader);
    let hits = 0;

    norms.forEach((h, idx) => {
      if (!h) return;
      if (map.saga === undefined && (h === 'saga' || h === 'serie' || h === 'series' || h === 'nome da saga' || h === 'nome da serie' || h === 'colecao')) {
        map.saga = idx; hits++;
      } else if (map.title === undefined && (h === 'titulo' || h === 'title' || h === 'livro' || h === 'book' || h === 'nome' || h === 'nome do livro')) {
        map.title = idx; hits++;
      } else if (map.author === undefined && (h === 'autor' || h === 'autora' || h === 'author' || h === 'autor a' || h === 'escritor' || h === 'escritora')) {
        map.author = idx; hits++;
      } else if (map.order === undefined && (h === 'ordem' || h === 'ordem de leitura' || h === 'leitura' || h === 'reading order' || h === 'pos' || h === 'posicao')) {
        map.order = idx; hits++;
      } else if (map.volume === undefined && (h === 'volume' || h === 'vol' || h === 'numero' || h === 'num' || h === 'volume number')) {
        map.volume = idx; hits++;
      } else if (map.status === undefined && (h === 'status' || h === 'situacao' || h === 'lido')) {
        map.status = idx; hits++;
      } else if (map.formats === undefined && (h === 'formato' || h === 'formatos' || h === 'format' || h === 'tipo')) {
        map.formats = idx; hits++;
      } else if (map.genre === undefined && (h === 'genero' || h === 'genre' || h === 'categoria')) {
        map.genre = idx; hits++;
      } else if (map.pages === undefined && (h === 'paginas' || h === 'pages' || h === 'pags')) {
        map.pages = idx; hits++;
      } else if (map.year === undefined && (h === 'ano' || h === 'year' || h === 'publicacao')) {
        map.year = idx; hits++;
      }
    });

    return { map, hits };
  }

  function finalizeSagas(sagaList, defaults) {
    const defStatus = (defaults && defaults.status) || 'unread';
    const defFormats = (defaults && Array.isArray(defaults.formats) && defaults.formats.length > 0)
      ? defaults.formats
      : ['physical'];
    const defAuthor = String((defaults && defaults.author) || '').trim();
    const defGenre = String((defaults && defaults.genre) || '').trim();

    return sagaList
      .filter(s => s && s.books && s.books.length > 0)
      .map(s => {
        const cleanSagaName = M.cleanSeriesDisplayName(s.name || (defaults && defaults.sagaName) || s.books[0].title);
        const unifiedAuthor = String(s.author || defAuthor || '').trim();
        const unifiedGenre = String(s.genre || defGenre || '').trim();

        let nextIntVol = 1;
        let maxIntVol = 0;
        let mainCount = 0;

        const books = s.books.map((bk, idx) => {
          let vol = bk.volumeNumber;
          if (vol === null || vol === undefined || Number.isNaN(vol)) {
            vol = nextIntVol;
            nextIntVol += 1;
          } else if (Number.isInteger(vol)) {
            if (vol >= nextIntVol) nextIntVol = vol + 1;
          }
          const isExtra = Boolean(bk.isSeriesExtra) || (vol !== null && !Number.isInteger(vol));
          if (!isExtra && Number.isInteger(vol)) {
            mainCount += 1;
            if (vol > maxIntVol) maxIntVol = vol;
          }
          const readingOrder = (bk.readingOrder !== null && bk.readingOrder !== undefined && !Number.isNaN(bk.readingOrder))
            ? bk.readingOrder
            : (idx + 1);
          const status = bk.status || defStatus;
          const formats = (status === 'wishlist' || status === 'someday')
            ? []
            : (bk.formats && bk.formats.length > 0 ? bk.formats : [...defFormats]);

          return {
            title: bk.title.trim(),
            author: unifiedAuthor,
            genre: bk.genre || unifiedGenre,
            status,
            formats,
            pages: bk.pages || null,
            year: bk.year || null,
            volumeNumber: vol,
            readingOrder,
            isSeriesExtra: isExtra,
            extraLabel: isExtra ? (bk.extraLabel || 'Novela / Extra') : ''
          };
        });

        // Garante ordenação consistente pela ordem de leitura
        books.sort((a, b) => a.readingOrder - b.readingOrder);

        const totalVolumes = Math.max(mainCount, maxIntVol, 1);
        const inferredType = s.type || (totalVolumes === 2 ? 'duology' : totalVolumes === 3 ? 'trilogy' : 'saga');

        return {
          name: cleanSagaName,
          key: M.normalizeSeriesKey(cleanSagaName),
          type: inferredType,
          author: unifiedAuthor,
          genre: unifiedGenre,
          totalVolumes,
          books
        };
      });
  }

  function parseFromCsv(rawText, defaults, forcedDelimiter) {
    const firstNonEmpty = String(rawText || '').replace(/^\uFEFF/, '').split(/\r?\n/).find(l => l.trim().length > 0) || '';
    const delim = forcedDelimiter || detectDelimiter(firstNonEmpty);
    if (!delim) return null;

    const rows = parseCsvRows(rawText, delim);
    if (rows.length === 0) return [];

    const { map, hits } = matchHeaderColumns(rows[0]);
    const hasHeader = hits >= 2 || (hits === 1 && rows[0].length === 1 && map.title !== undefined);
    const dataRows = hasHeader ? rows.slice(1) : rows;
    if (dataRows.length === 0) return [];

    // Fallback para CSV sem cabeçalho:
    // 2 cols: título, volume/ordem OU saga, título
    // 3+ cols: saga, autor, título [, volume [, ordem]]
    const colMap = hasHeader ? map : (() => {
      const colCount = rows[0].length;
      if (colCount >= 3) {
        return { saga: 0, author: 1, title: 2, volume: colCount >= 4 ? 3 : undefined, order: colCount >= 5 ? 4 : undefined };
      }
      if (colCount === 2) {
        const secondLooksNumeric = dataRows.every(r => !r[1] || /^\d+(?:[.,]\d+)?$/.test(r[1].trim()));
        return secondLooksNumeric ? { title: 0, volume: 1 } : { saga: 0, title: 1 };
      }
      return { title: 0 };
    })();

    const sagasByKey = new Map();
    let lastSagaName = String((defaults && defaults.sagaName) || '').trim();
    const defAuthor = String((defaults && defaults.author) || '').trim();
    const defGenre = String((defaults && defaults.genre) || '').trim();
    const defStatus = (defaults && defaults.status) || 'unread';
    const defFormats = (defaults && defaults.formats) || ['physical'];

    dataRows.forEach(r => {
      const rawTitle = colMap.title !== undefined ? (r[colMap.title] || '').trim() : '';
      if (!rawTitle) return;

      const parsedLine = parseBookLine(rawTitle) || { title: rawTitle, volumeNumber: null, isSeriesExtra: false, extraLabel: '' };
      const rowSaga = colMap.saga !== undefined ? (r[colMap.saga] || '').trim() : '';
      if (rowSaga) lastSagaName = rowSaga;
      const sagaName = rowSaga || lastSagaName || 'Nova Saga';
      const sagaKey = M.normalizeSeriesKey(sagaName) || sagaName.toLowerCase();

      const rowAuthor = colMap.author !== undefined ? (r[colMap.author] || '').trim() : '';
      const rowGenre = colMap.genre !== undefined ? (r[colMap.genre] || '').trim() : '';

      if (!sagasByKey.has(sagaKey)) {
        sagasByKey.set(sagaKey, {
          name: M.cleanSeriesDisplayName(sagaName),
          author: rowAuthor || defAuthor,
          genre: rowGenre || defGenre,
          books: []
        });
      }
      const bucket = sagasByKey.get(sagaKey);
      // Propaga o mesmo autor da primeira linha preenchida para toda a saga
      if (!bucket.author && rowAuthor) bucket.author = rowAuthor;
      if (!bucket.genre && rowGenre) bucket.genre = rowGenre;

      const explicitVol = colMap.volume !== undefined ? parseNumberValue(r[colMap.volume]) : null;
      const explicitOrder = colMap.order !== undefined ? parseNumberValue(r[colMap.order]) : null;
      const vol = explicitVol !== null ? explicitVol : parsedLine.volumeNumber;
      const status = colMap.status !== undefined ? mapStatusValue(r[colMap.status], defStatus) : defStatus;
      const formats = colMap.formats !== undefined ? mapFormatsValue(r[colMap.formats], defFormats) : [...defFormats];
      const pages = colMap.pages !== undefined ? parseNumberValue(r[colMap.pages]) : null;
      const year = colMap.year !== undefined ? parseNumberValue(r[colMap.year]) : null;

      bucket.books.push({
        title: parsedLine.title,
        volumeNumber: vol,
        readingOrder: explicitOrder !== null ? explicitOrder : (bucket.books.length + 1),
        isSeriesExtra: parsedLine.isSeriesExtra || (vol !== null && !Number.isInteger(vol)),
        extraLabel: parsedLine.extraLabel,
        status,
        formats,
        genre: rowGenre || bucket.genre,
        pages: pages && pages > 0 ? Math.round(pages) : null,
        year: year && year >= 1000 && year <= 2100 ? Math.round(year) : null
      });
    });

    return finalizeSagas([...sagasByKey.values()], defaults);
  }

  function splitHeaderSagaAndAuthor(rawHeader) {
    const clean = String(rawHeader || '').replace(/^#+\s*/, '').trim();
    // Ex.: "Corte de Espinhos e Rosas — Sarah J. Maas" ou "Trono de Vidro | Sarah J. Maas"
    const sepMatch = clean.match(/^(.+?)\s+(?:—|–|\||-)\s+([^—–|-]+)$/);
    if (sepMatch) {
      return { name: sepMatch[1].trim(), author: sepMatch[2].trim() };
    }
    // Ex.: "As Crônicas de Nárnia (C.S. Lewis)"
    const parenMatch = clean.match(/^(.+?)\s*\(([^()]{2,60})\)\s*$/);
    if (parenMatch && !/^(?:duologia|trilogia|saga|série|serie|\d+\s*livros?)$/i.test(parenMatch[2].trim())) {
      return { name: parenMatch[1].trim(), author: parenMatch[2].trim() };
    }
    return { name: clean, author: '' };
  }

  function parseFromText(rawText, defaults) {
    const lines = String(rawText || '').replace(/^\uFEFF/, '').split(/\r?\n/);
    const defSaga = String((defaults && defaults.sagaName) || '').trim();
    const defAuthor = String((defaults && defaults.author) || '').trim();
    const defGenre = String((defaults && defaults.genre) || '').trim();

    const sagas = [];
    let current = null;
    let pendingAuthor = '';
    let pendingGenre = '';

    function startSaga(name, author, genre) {
      if (current && current.books.length > 0) {
        sagas.push(current);
      }
      current = {
        name: M.cleanSeriesDisplayName(name || defSaga || 'Nova Saga'),
        author: (author || pendingAuthor || defAuthor || '').trim(),
        genre: (genre || pendingGenre || defGenre || '').trim(),
        books: []
      };
      pendingAuthor = '';
      pendingGenre = '';
    }

    function ensureCurrent() {
      if (!current) {
        startSaga(defSaga || 'Nova Saga', pendingAuthor || defAuthor, pendingGenre || defGenre);
      }
    }

    lines.forEach(raw => {
      const trimmed = raw.trim();
      if (!trimmed) {
        // Linha em branco separa blocos de sagas quando já há livros no bloco atual
        if (current && current.books.length > 0 && !defSaga) {
          sagas.push(current);
          current = null;
        }
        return;
      }

      // Cabeçalho explícito: "Saga: ..." / "Série: ..." / "Trilogia: ..." / "Duologia: ..."
      const sagaMatch = trimmed.match(/^(?:saga|s[eé]rie|trilogia|duologia|cole[cç][aã]o)\s*:\s*(.+)$/i);
      if (sagaMatch) {
        const parsed = splitHeaderSagaAndAuthor(sagaMatch[1]);
        startSaga(parsed.name, parsed.author, '');
        return;
      }

      // Cabeçalho explícito: "Autor: ..." / "Autora: ..."
      const authorMatch = trimmed.match(/^(?:autor(?:a|\(a\))?|author|escritor(?:a)?)\s*:\s*(.+)$/i);
      if (authorMatch) {
        const val = authorMatch[1].trim();
        if (current) {
          current.author = val;
        } else {
          pendingAuthor = val;
        }
        return;
      }

      // Cabeçalho explícito: "Gênero: ..."
      const genreMatch = trimmed.match(/^(?:g[eê]nero|genre)\s*:\s*(.+)$/i);
      if (genreMatch) {
        const val = genreMatch[1].trim();
        if (current) {
          current.genre = val;
        } else {
          pendingGenre = val;
        }
        return;
      }

      // Cabeçalho Markdown: "# Nome da Saga — Autor"
      if (/^#{1,3}\s+/.test(trimmed)) {
        const parsed = splitHeaderSagaAndAuthor(trimmed);
        startSaga(parsed.name, parsed.author, '');
        return;
      }

      // Se estamos sem saga aberta e sem defSaga e a linha tem formato "Nome da Saga — Autor" ou termina com ":"
      if (!current && !defSaga) {
        if (trimmed.endsWith(':') && !/^(?:vol|livro|\d)/i.test(trimmed)) {
          const parsed = splitHeaderSagaAndAuthor(trimmed.slice(0, -1));
          startSaga(parsed.name, parsed.author, '');
          return;
        }
        if (/^[^0-9\-*•].+?\s+(?:—|–|\|)\s+.+$/.test(trimmed)) {
          const parsed = splitHeaderSagaAndAuthor(trimmed);
          startSaga(parsed.name, parsed.author, '');
          return;
        }
      }

      ensureCurrent();
      const parsedBook = parseBookLine(trimmed);
      if (!parsedBook || !parsedBook.title) return;

      current.books.push({
        ...parsedBook,
        readingOrder: current.books.length + 1
      });
    });

    if (current && current.books.length > 0) {
      sagas.push(current);
    }

    return finalizeSagas(sagas, defaults);
  }

  function looksLikeCsv(rawText, forceCsv) {
    if (forceCsv) return true;
    const lines = String(rawText || '').replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return false;

    // Se usa cabeçalhos explícitos de texto ("Saga:", "Autor:", "# "), trata como texto estruturado
    if (lines.some(l => /^(?:saga|s[eé]rie|autor(?:a)?|g[eê]nero)\s*:/i.test(l) || /^#{1,3}\s+/.test(l))) {
      return false;
    }

    const delim = detectDelimiter(lines[0]);
    if (!delim) return false;

    const firstRow = parseCsvRows(lines[0], delim)[0] || [];
    const { hits } = matchHeaderColumns(firstRow);
    if (hits >= 2) return true;

    // CSV sem cabeçalho: pelo menos 2 linhas com o mesmo número de colunas (>= 2) e delimitador consistente
    if (lines.length >= 2 && (delim === ';' || delim === '\t')) {
      const parsed = parseCsvRows(lines.join('\n'), delim);
      if (parsed.length >= 2 && parsed.every(r => r.length >= 2)) return true;
    }
    return false;
  }

  function parseSagaImportText(rawText, defaults, opts) {
    const forceCsv = Boolean(opts && opts.forceCsv);
    const cleaned = String(rawText || '').trim();
    if (!cleaned) {
      return { format: 'text', sagas: [], totalBooks: 0 };
    }

    if (looksLikeCsv(cleaned, forceCsv)) {
      const csvSagas = parseFromCsv(cleaned, defaults);
      if (csvSagas && csvSagas.length > 0) {
        return {
          format: 'csv',
          sagas: csvSagas,
          totalBooks: csvSagas.reduce((sum, s) => sum + s.books.length, 0)
        };
      }
    }

    const textSagas = parseFromText(cleaned, defaults);
    return {
      format: 'text',
      sagas: textSagas,
      totalBooks: textSagas.reduce((sum, s) => sum + s.books.length, 0)
    };
  }

  function buildCsvTemplate() {
    const lines = [
      'saga;autor;titulo;volume;ordem;genero;status;formato',
      'Corte de Espinhos e Rosas;Sarah J. Maas;Corte de Espinhos e Rosas;1;1;Fantasia;nao lido;fisico',
      'Corte de Espinhos e Rosas;;Corte de Névoa e Fúria;2;2;;nao lido;fisico',
      'Corte de Espinhos e Rosas;;Corte de Asas e Ruína;3;3;;nao lido;fisico',
      'Corte de Espinhos e Rosas;;Corte de Gelo e Estrelas;3.5;4;;nao lido;fisico',
      'Corte de Espinhos e Rosas;;Corte de Chamas Prateadas;4;5;;nao lido;fisico',
      'Trono de Vidro;Sarah J. Maas;A Lâmina da Assassina;0.5;1;Fantasia;nao lido;ebook',
      'Trono de Vidro;;Trono de Vidro;1;2;;nao lido;ebook',
      'Trono de Vidro;;Coroa da Meia-Noite;2;3;;nao lido;ebook'
    ];
    return '\uFEFF' + lines.join('\r\n');
  }

  function pickSpineColor(sagaIdx, bookIdx) {
    return DA_SPINE_CYCLE[(sagaIdx * 3 + bookIdx) % DA_SPINE_CYCLE.length];
  }

  function renderModal(dialogEl, state, actions) {
    const registeredAuthors = M.getRegisteredAuthors(state.books, state.authorsMeta);
    const knownGenres = [...new Set([
      ...M.GENRE_SUGGESTIONS,
      ...((actions && actions.getCustomGenres) ? actions.getCustomGenres() : []),
      ...state.books.map(b => b.genre).filter(Boolean)
    ])].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    let uploadedFileIsCsv = false;
    let lastParsed = { format: 'text', sagas: [], totalBooks: 0 };

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div>
          <h2 class="modal-title" style="display:flex;align-items:center;gap:8px">
            ${icon('upload', 20)} Importar Sagas por Texto ou CSV
          </h2>
          <p class="table-meta" style="margin-top:2px">
            Cole uma lista de livros ou envie um CSV para criar sagas, livros, autor único e ordem de leitura automaticamente.
          </p>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <form class="modal-body" id="saga-import-form">
        <div class="form-section" style="margin-bottom:14px">
          <div class="form-section-title">${icon('layers', 15)} Padrões da Importação</div>
          <div class="form-grid form-grid-3">
            <div class="form-group">
              <label class="form-label" for="si-saga-name">Nome da saga (opcional se vier no texto/CSV)</label>
              <input class="form-input" id="si-saga-name" name="sagaName" placeholder="Ex.: Trono de Vidro" />
            </div>
            <div class="form-group">
              <label class="form-label" for="si-author">Autor(a) da saga (mesmo para todos os livros)</label>
              <input class="form-input" id="si-author" name="author" list="dl-si-authors" placeholder="Ex.: Sarah J. Maas" />
              <datalist id="dl-si-authors">${registeredAuthors.map(a => `<option value="${M.escapeHtml(a.name)}"></option>`).join('')}</datalist>
            </div>
            <div class="form-group">
              <label class="form-label" for="si-genre">Gênero (opcional)</label>
              <input class="form-input" id="si-genre" name="genre" list="dl-si-genres" placeholder="Ex.: Fantasia" />
              <datalist id="dl-si-genres">${knownGenres.map(g => `<option value="${M.escapeHtml(g)}"></option>`).join('')}</datalist>
            </div>
            <div class="form-group">
              <label class="form-label" for="si-status">Status padrão dos livros</label>
              <select class="form-select" id="si-status" name="status">
                <option value="someday" selected>Quero ler (ainda não tenho na estante)</option>
                <option value="wishlist">Lista de desejos (Wishlist)</option>
                <option value="unread">Já tenho — Não lido</option>
                <option value="read">Já tenho — Lido</option>
              </select>
            </div>
            <div class="form-group span-2" id="si-formats-group">
              <label class="form-label">Formato padrão dos livros</label>
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:2px">
                ${M.FORMAT_OPTIONS.map(f => `
                  <label class="format-check-pill" style="padding:5px 10px;font-size:0.8rem">
                    <input type="checkbox" name="formats" value="${f.id}" ${f.id === 'physical' ? 'checked' : ''} />
                    ${icon(f.icon, 13)} <span>${f.shortLabel}</span>
                  </label>
                `).join('')}
              </div>
            </div>
          </div>
        </div>

        <div class="form-section" style="margin-bottom:14px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <div class="form-section-title" style="margin:0">${icon('fileText', 15)} Lista em Texto ou Arquivo CSV</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <label class="btn btn-secondary btn-xs" style="cursor:pointer">
                ${icon('upload', 13)} Carregar .CSV / .TXT
                <input type="file" id="si-file-input" accept=".csv,.txt,text/csv,text/plain" style="display:none" />
              </label>
              <button type="button" class="btn btn-ghost btn-xs" id="btn-si-download-template">
                ${icon('download', 13)} Modelo CSV
              </button>
            </div>
          </div>

          <textarea class="form-textarea" id="si-raw-text" rows="8" placeholder="Cole os livros na ordem de leitura (um por linha) ou um CSV. Exemplos:&#10;&#10;1. Corte de Espinhos e Rosas&#10;2. Corte de Névoa e Fúria&#10;3. Corte de Asas e Ruína&#10;3.5 Corte de Gelo e Estrelas&#10;&#10;Ou várias sagas de uma vez:&#10;Saga: Trono de Vidro&#10;Autor: Sarah J. Maas&#10;0.5 A Lâmina da Assassina&#10;1. Trono de Vidro"></textarea>

          <div class="table-meta" style="margin-top:6px">
            Aceita lista simples (1 livro por linha), blocos com <code>Saga:</code> e <code>Autor:</code>, ou CSV separado por vírgula/ponto e vírgula. Depois da importação, basta abrir cada livro para adicionar a capa.
          </div>
        </div>

        <div id="si-preview-area"></div>

        <div class="modal-footer" style="margin-top:14px;padding:12px 0 0;border-top:1px solid var(--border)">
          <button type="button" class="btn btn-secondary" id="si-cancel-btn">Cancelar</button>
          <button type="submit" class="btn btn-primary" id="si-submit-btn" disabled>
            ${icon('check', 15)} Cadastrar Sagas e Livros
          </button>
        </div>
      </form>
    `;

    const formEl = dialogEl.querySelector('#saga-import-form');
    const sagaInp = dialogEl.querySelector('#si-saga-name');
    const authorInp = dialogEl.querySelector('#si-author');
    const genreInp = dialogEl.querySelector('#si-genre');
    const statusSel = dialogEl.querySelector('#si-status');
    const formatsGroup = dialogEl.querySelector('#si-formats-group');
    const fileInp = dialogEl.querySelector('#si-file-input');
    const textInp = dialogEl.querySelector('#si-raw-text');
    const previewArea = dialogEl.querySelector('#si-preview-area');
    const submitBtn = dialogEl.querySelector('#si-submit-btn');

    function getDefaults() {
      const checkedFmts = [...formEl.querySelectorAll('input[name="formats"]:checked')].map(cb => cb.value);
      return {
        sagaName: sagaInp.value.trim(),
        author: authorInp.value.trim(),
        genre: genreInp.value.trim(),
        status: statusSel.value,
        formats: checkedFmts.length > 0 ? checkedFmts : ['physical']
      };
    }

    function syncFormatsVisibility() {
      const isNonOwned = statusSel.value === 'wishlist' || statusSel.value === 'someday';
      formatsGroup.style.opacity = isNonOwned ? '0.45' : '1';
      formatsGroup.style.pointerEvents = isNonOwned ? 'none' : '';
    }

    function findExistingBook(title, author) {
      const tk = normalizeTitleKey(title);
      const ak = (author || '').trim().toLowerCase();
      return state.books.find(b => {
        if (M.isFormer(b)) return false;
        if (normalizeTitleKey(b.title) !== tk) return false;
        if (!ak || !b.author) return true;
        return b.author.trim().toLowerCase() === ak;
      });
    }

    function updatePreview() {
      const raw = textInp.value;
      lastParsed = parseSagaImportText(raw, getDefaults(), { forceCsv: uploadedFileIsCsv });
      const { sagas, totalBooks, format } = lastParsed;

      if (sagas.length === 0 || totalBooks === 0) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `${icon('check', 15)} Cadastrar Sagas e Livros`;
        previewArea.innerHTML = raw.trim()
          ? `<div class="table-meta" style="padding:10px 12px;border:1px dashed var(--border);border-radius:10px">Nenhum livro identificado ainda. Digite um título por linha ou confira o cabeçalho do CSV.</div>`
          : '';
        return;
      }

      const missingAuthor = sagas.some(s => !s.author);
      submitBtn.disabled = false;
      submitBtn.innerHTML = `${icon('check', 15)} Cadastrar ${sagas.length} saga${sagas.length === 1 ? '' : 's'} (${totalBooks} livro${totalBooks === 1 ? '' : 's'})`;

      previewArea.innerHTML = `
        <div class="form-section" style="border:1px solid rgba(197,160,89,0.4)">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <div class="form-section-title" style="margin:0">
              ${icon('checkCircle', 15)} Prévia (${sagas.length} saga${sagas.length === 1 ? '' : 's'} • ${totalBooks} livro${totalBooks === 1 ? '' : 's'})
            </div>
            <span class="badge" style="background:var(--accent-soft);color:var(--accent)">
              Formato detectado: ${format === 'csv' ? 'CSV' : 'Texto'}
            </span>
          </div>
          ${missingAuthor ? `
            <div class="table-meta" style="margin-bottom:10px;color:var(--warning);display:flex;align-items:center;gap:6px">
              ${icon('alertTriangle', 14)} Preencha o campo <strong>Autor(a)</strong> acima (ou inclua <code>Autor: Nome</code>) para vincular o mesmo autor a todos os livros.
            </div>
          ` : ''}
          <div class="saga-import-preview-list">
            ${sagas.map(s => {
              const typeLabel = (M.SERIES_TYPES.find(t => t.id === s.type) || { label: 'Saga' }).label;
              return `
                <div class="saga-import-preview-card">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px">
                    <div>
                      <strong style="font-family:var(--font-serif);font-size:1rem">${M.escapeHtml(s.name)}</strong>
                      <span class="badge" style="margin-left:6px;background:var(--accent-soft);color:var(--accent);font-size:0.7rem">${typeLabel} • ${s.totalVolumes} vol.</span>
                    </div>
                    <span class="table-meta">${icon('user', 12)} ${M.escapeHtml(s.author || 'Sem autor informado')}${s.genre ? ` • ${M.escapeHtml(s.genre)}` : ''}</span>
                  </div>
                  <ol class="saga-import-books-ol">
                    ${s.books.map(bk => {
                      const existing = findExistingBook(bk.title, s.author);
                      return `
                        <li>
                          <span class="saga-import-order-pill">#${bk.readingOrder}</span>
                          <span class="table-meta" style="min-width:46px">Vol. ${bk.volumeNumber}</span>
                          <span style="flex:1;font-weight:500">${M.escapeHtml(bk.title)}</span>
                          ${bk.isSeriesExtra ? `<span class="badge" style="background:var(--bg-hover);color:var(--text-secondary);font-size:0.66rem">Extra</span>` : ''}
                          ${existing ? `<span class="badge" style="background:rgba(197,160,89,0.16);color:var(--accent);font-size:0.66rem" title="Já cadastrado no acervo — será vinculado à saga sem duplicar">Já existe • vincular</span>` : ''}
                        </li>
                      `;
                    }).join('')}
                  </ol>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#si-cancel-btn').addEventListener('click', actions.closeModal);

    [sagaInp, authorInp, genreInp, textInp].forEach(el => {
      el.addEventListener('input', () => {
        if (el === textInp && !rawLooksLikeUploadedCsv(textInp.value)) uploadedFileIsCsv = false;
        updatePreview();
      });
    });
    function rawLooksLikeUploadedCsv(v) {
      return uploadedFileIsCsv && (v.includes(';') || v.includes(',') || v.includes('\t'));
    }

    statusSel.addEventListener('change', () => {
      syncFormatsVisibility();
      updatePreview();
    });
    formEl.querySelectorAll('input[name="formats"]').forEach(cb => {
      cb.addEventListener('change', updatePreview);
    });

    fileInp.addEventListener('change', () => {
      const file = fileInp.files && fileInp.files[0];
      if (!file) return;
      uploadedFileIsCsv = /\.csv$/i.test(file.name);
      const reader = new FileReader();
      reader.onload = () => {
        textInp.value = String(reader.result || '');
        updatePreview();
      };
      reader.readAsText(file, 'UTF-8');
    });

    dialogEl.querySelector('#btn-si-download-template').addEventListener('click', () => {
      const csv = buildCsvTemplate();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'modelo-sagas-bibliontheca.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 500);
    });

    formEl.addEventListener('submit', e => {
      e.preventDefault();
      updatePreview();
      if (!lastParsed.sagas || lastParsed.sagas.length === 0) {
        actions.showToast('Cole uma lista de livros ou carregue um arquivo CSV primeiro.');
        return;
      }
      const res = actions.importSagasBulk(lastParsed.sagas);
      if (res && res.ok) {
        actions.closeModal();
      }
    });

    syncFormatsVisibility();
    updatePreview();
  }

  return {
    parseSagaImportText,
    buildCsvTemplate,
    pickSpineColor,
    renderModal
  };
})();
