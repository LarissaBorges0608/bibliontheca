/* ============================================================
   ÍNDICE — Importador de Biblioteca: Goodreads (CSV) & Skoob (CSV / JSON)
   100% client-side, suporta UTF-8 e ISO-8859-1, detecção automática e deduplicação.
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.GoodreadsSkoobImport = (function () {
  const M = window.LibApp.Models;

  const DA_SPINE_PALETTE = [
    '#3b2a22', '#4a2525', '#25382c', '#1f2d42', '#4d3a24',
    '#36253b', '#523426', '#28333a', '#443527', '#2f2925'
  ];

  function pickSpineColor(seedText) {
    const str = String(seedText || 'book');
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return DA_SPINE_PALETTE[Math.abs(hash) % DA_SPINE_PALETTE.length];
  }

  function stripAccents(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function cleanIsbn(raw) {
    if (!raw) return '';
    return String(raw)
      .replace(/^="/, '')
      .replace(/"$/, '')
      .replace(/[="'\s]/g, '')
      .trim();
  }

  function cleanHtmlToText(raw) {
    if (!raw) return '';
    return String(raw)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&#39;/g, "'")
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function parseDateISO(raw) {
    if (!raw) return '';
    const s = String(raw).trim();
    if (!s || s === '0000-00-00' || s === '00/00/0000') return '';
    // YYYY/MM/DD or YYYY-MM-DD
    const ymd = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (ymd) {
      return `${ymd[1]}-${String(ymd[2]).padStart(2, '0')}-${String(ymd[3]).padStart(2, '0')}`;
    }
    // DD/MM/YYYY or DD-MM-YYYY
    const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmy) {
      return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;
    }
    return '';
  }

  function parseNumber(raw) {
    if (raw === null || raw === undefined || raw === '') return 0;
    const cleaned = String(raw).replace(',', '.').replace(/[^\d.]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  function isTruthyFlag(val) {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val > 0;
    const s = stripAccents(val);
    return ['1', 'sim', 's', 'true', 'yes', 'y', 'x', 'favorito'].includes(s);
  }

  function extractSeriesFromTitle(rawTitle) {
    const title = String(rawTitle || '').trim();
    // Ex.: "The Name of the Wind (The Kingkiller Chronicle, #1)" ou "Corte de Espinhos (ACOTAR #1.5)"
    const m = title.match(/^(.+?)\s*\(([^()]+?)(?:,\s*|\s+)#(\d+(?:\.\d+)?)\)\s*$/);
    if (!m) return { title, seriesName: '', volumeNumber: '' };
    return {
      title: m[1].trim(),
      seriesName: m[2].replace(/,\s*$/, '').trim(),
      volumeNumber: Number(m[3])
    };
  }

  function mapFormatFromText(raw, fallbackFormat) {
    const s = stripAccents(raw);
    const fallback = M.normalizeFormatId(fallbackFormat) || 'physical';
    if (!s) return [fallback];
    if (s.includes('audiobook') || s.includes('audible') || s.includes('audiolivro') || s.includes('audio cd') || s.includes('mp3') || s.includes('m4b') || s === 'audio') {
      return ['audiobook'];
    }
    if (s.includes('kindle') || s.includes('mobi') || s.includes('azw') || s.includes('pdf') || s.includes('epub') || s.includes('ebook') || s.includes('e-book') || s.includes('digital')) {
      return ['ebook'];
    }
    if (s.includes('box') || s.includes('boxed') || s.includes('colecao') || s.includes('kit') || s.includes('hardcover') || s.includes('hardback') || s.includes('capa dura') || s.includes('board book') || s.includes('paperback') || s.includes('brochura') || s.includes('capa comum') || s.includes('fisico') || s.includes('pocket')) {
      return ['physical'];
    }
    return [fallback];
  }

  // ---- Parser CSV/TSV compatível com RFC-4180 (suporta quebras de linha dentro de aspas e ; / , / \t) ----
  function detectDelimiter(text) {
    const firstLine = [];
    let inQuotes = false;
    for (let i = 0; i < Math.min(text.length, 4000); i++) {
      const ch = text[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if ((ch === '\n' || ch === '\r') && !inQuotes) break;
      else if (!inQuotes) firstLine.push(ch);
    }
    const header = firstLine.join('');
    const counts = {
      ',': (header.match(/,/g) || []).length,
      ';': (header.match(/;/g) || []).length,
      '\t': (header.match(/\t/g) || []).length
    };
    if (counts[';'] > counts[','] && counts[';'] >= counts['\t']) return ';';
    if (counts['\t'] > counts[','] && counts['\t'] > counts[';']) return '\t';
    return ',';
  }

  function parseDelimited(rawText) {
    const text = String(rawText || '').replace(/^\uFEFF/, '');
    if (!text.trim()) return { headers: [], rows: [] };
    const delim = detectDelimiter(text);
    const matrix = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delim) {
          row.push(field);
          field = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(field);
          if (row.some(c => c.trim() !== '')) matrix.push(row);
          row = [];
          field = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(field);
          if (row.some(c => c.trim() !== '')) matrix.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      if (row.some(c => c.trim() !== '')) matrix.push(row);
    }

    if (matrix.length === 0) return { headers: [], rows: [] };
    const headers = matrix[0].map(h => h.trim());
    const rows = matrix.slice(1).map(cols => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = (cols[idx] !== undefined ? cols[idx] : '').trim();
      });
      return obj;
    });
    return { headers, rows };
  }

  function getField(row, candidates) {
    const keys = Object.keys(row);
    const normMap = new Map(keys.map(k => [stripAccents(k), k]));
    for (let i = 0; i < candidates.length; i++) {
      const target = stripAccents(candidates[i]);
      if (normMap.has(target)) {
        const val = row[normMap.get(target)];
        if (val !== undefined && val !== null && String(val).trim() !== '') return val;
      }
    }
    return '';
  }

  function isEstanteBookLike(obj) {
    if (!obj || typeof obj !== 'object') return false;
    const fmt = String(obj.format || '').toUpperCase();
    const st = String(obj.status || '').toUpperCase();
    if (['PHYSICAL', 'KINDLE', 'MOBILE', 'AUDIOBOOK'].includes(fmt)) return true;
    if (['WANT_TO_READ', 'READING', 'READ', 'ABANDONED'].includes(st)) return true;
    if ('halfStarRating' in obj || 'totalDurationMinutes' in obj || 'isOwned' in obj || ('authors' in obj && 'totalPages' in obj)) {
      return true;
    }
    return false;
  }

  function detectSource(rawText, filename) {
    const trimmed = String(rawText || '').replace(/^\uFEFF/, '').trim();
    const lowerName = String(filename || '').toLowerCase();

    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && Array.isArray(parsed.response)) return 'skoob_json';
        if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.books)) {
          const sample = parsed.books[0] || {};
          if (
            isEstanteBookLike(sample) ||
            'annualReadingGoal' in parsed ||
            'deletedBooks' in parsed ||
            ('schemaVersion' in parsed && !('data' in parsed))
          ) {
            return 'estante_json';
          }
        }
        if (parsed && !Array.isArray(parsed) && parsed.title && isEstanteBookLike(parsed)) {
          return 'estante_json';
        }
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sample = parsed[0] || {};
          if (isEstanteBookLike(sample)) return 'estante_json';
          if (sample.edicao || 'titulo' in sample || 'estante' in sample || 'ranking' in sample || 'paginas_lidas' in sample) {
            return 'skoob_json';
          }
          if ('Exclusive Shelf' in sample || 'Book Id' in sample || 'My Rating' in sample) {
            return 'goodreads_json';
          }
        }
      } catch {
        // segue para detecção CSV
      }
    }

    const { headers } = parseDelimited(trimmed.slice(0, 6000));
    const normHeaders = new Set(headers.map(stripAccents));

    const grScore = ['book id', 'exclusive shelf', 'my rating', 'bookshelves', 'date read', 'binding', 'number of pages']
      .filter(h => normHeaders.has(h)).length;
    const skoobScore = ['titulo', 'autor', 'editora', 'estante', 'paginas', 'nota', 'ranking', 'favorito', 'prateleira', 'capa', 'lido_em', 'data_leitura', 'resenha']
      .filter(h => normHeaders.has(h)).length;

    if (grScore >= 2 && grScore >= skoobScore) return 'goodreads';
    if (skoobScore >= 2) return 'skoob_csv';
    if (lowerName.includes('goodreads')) return 'goodreads';
    if (lowerName.includes('skoob')) return 'skoob_csv';
    if (normHeaders.has('title') && normHeaders.has('author')) return 'goodreads';
    return 'unknown';
  }

  // ---- Mapeador Goodreads ----
  function mapGoodreadsRow(row, options) {
    const rawTitle = getField(row, ['Title', 'Título']);
    if (!rawTitle) return null;

    const extracted = extractSeriesFromTitle(rawTitle);
    const author = getField(row, ['Author', 'Author l-f', 'Autor']) || 'Autor desconhecido';
    const isbn = cleanIsbn(getField(row, ['ISBN13', 'ISBN']));
    const publisher = getField(row, ['Publisher', 'Editora']);
    const pages = Math.round(parseNumber(getField(row, ['Number of Pages', 'Pages', 'Páginas'])));
    const year = Math.round(parseNumber(getField(row, ['Year Published', 'Original Publication Year', 'Year'])));
    const rating = Math.min(5, Math.max(0, parseNumber(getField(row, ['My Rating', 'Rating']))));
    const binding = getField(row, ['Binding', 'Format']);
    const dateRead = parseDateISO(getField(row, ['Date Read']));
    const dateAdded = parseDateISO(getField(row, ['Date Added']));
    const ownedCopies = parseNumber(getField(row, ['Owned Copies']));
    const exclusive = stripAccents(getField(row, ['Exclusive Shelf']));
    const rawShelves = String(getField(row, ['Bookshelves']) || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    const normShelves = rawShelves.map(stripAccents);

    const hasOwnedShelf = ownedCopies > 0 || normShelves.some(s =>
      s.includes('owned') || s.includes('possuo') || s.includes('estante') || s.includes('fisico') || s.includes('tenho')
    );

    let status = 'unread';
    if (exclusive === 'read' || dateRead) {
      status = 'read';
    } else if (exclusive === 'dnf' || exclusive === 'abandoned' || normShelves.some(s => s === 'dnf' || s.includes('abandon'))) {
      status = 'abandoned';
    } else if (exclusive === 'currently-reading') {
      status = 'unread';
    } else if (exclusive === 'to-read') {
      status = hasOwnedShelf ? 'unread' : (options.toReadStatus || 'wishlist');
    } else if (!exclusive) {
      status = options.toReadStatus || 'unread';
    }

    const favorite = normShelves.some(s => s === 'favorites' || s === 'favorite' || s === 'favoritos' || s === 'favorito');

    // Formato: checa Binding primeiro, depois prateleiras customizadas (kindle, audiobook, ebook, pdf)
    let formats = mapFormatFromText(binding, options.defaultFormat);
    if (!binding) {
      if (normShelves.some(s => s.includes('audiobook') || s.includes('audible') || s.includes('audio'))) formats = ['audiobook'];
      else if (normShelves.some(s => s.includes('kindle') || s.includes('pdf') || s.includes('epub') || s.includes('ebook'))) formats = ['ebook'];
    }

    const systemShelves = new Set(['read', 'to-read', 'currently-reading', 'favorites', 'favorite', 'favoritos', 'favorito', 'owned', 'dnf', 'abandoned']);
    const tags = rawShelves.filter(s => !systemShelves.has(stripAccents(s)));

    const review = cleanHtmlToText(getField(row, ['My Review']));
    const privNotes = cleanHtmlToText(getField(row, ['Private Notes']));
    const notes = [review, privNotes].filter(Boolean).join('\n\n');

    return M.normalizeBook({
      id: M.generateId('gr_'),
      title: extracted.title,
      author,
      publisher,
      year: year || '',
      isbn,
      pages,
      formats,
      status,
      favorite,
      rating,
      readDate: status === 'read' ? dateRead : '',
      acquisitionDate: dateAdded || '',
      seriesName: extracted.seriesName,
      seriesType: extracted.seriesName ? 'saga' : 'standalone',
      volumeNumber: extracted.volumeNumber,
      tags,
      spineColor: pickSpineColor(`${extracted.title}|${author}`),
      notes,
      language: 'Português'
    });
  }

  // ---- Mapeador Skoob (CSV & JSON) ----
  function mapSkoobStatus(rawShelf, flags, options) {
    const s = stripAccents(rawShelf);
    if (flags.loaned) return 'loaned';
    if (s === '1' || s === 'lido' || s === 'lidos' || s === '4' || s === 'relendo' || s === 'concluido') return 'read';
    if (s === '5' || s.includes('abandon') || s === 'dnf') return 'abandoned';
    if (s === '2' || s === 'lendo' || s === 'lendo agora') return 'unread';
    if (s === '3' || s.includes('quero') || s.includes('vou ler') || s.includes('desej') || s === 'wishlist' || s === 'to-read') {
      return flags.owned ? 'unread' : (options.toReadStatus || 'wishlist');
    }
    return flags.owned ? 'unread' : (options.toReadStatus || 'unread');
  }

  function mapSkoobRecord(rec, options) {
    const ed = (rec && rec.edicao && typeof rec.edicao === 'object') ? rec.edicao : rec;
    if (!ed || typeof ed !== 'object') return null;

    const rawTitle = getField(ed, ['titulo', 'título', 'nome_portugues', 'nome', 'livro', 'title'])
      || getField(rec, ['titulo', 'título', 'nome', 'livro', 'title']);
    if (!rawTitle) return null;

    const extracted = extractSeriesFromTitle(rawTitle);
    const author = getField(ed, ['autor', 'autora', 'autores', 'author'])
      || getField(rec, ['autor', 'autora', 'autores', 'author'])
      || 'Autor desconhecido';
    const publisher = getField(ed, ['editora', 'publisher']) || getField(rec, ['editora', 'publisher']);
    const pages = Math.round(parseNumber(getField(ed, ['paginas', 'páginas', 'n_paginas', 'num_paginas', 'pages']) || getField(rec, ['paginas', 'páginas'])));
    const year = Math.round(parseNumber(getField(ed, ['ano', 'ano_publicacao', 'ano de publicacao', 'year']) || getField(rec, ['ano', 'ano_publicacao'])));
    const isbn = cleanIsbn(getField(ed, ['isbn', 'isbn13', 'isbn10', 'codigo_isbn']) || getField(rec, ['isbn', 'isbn13']));
    const coverUrl = getField(ed, ['capa_grande', 'capa_media', 'capa_pequena', 'capa', 'cover_url', 'cover', 'imagem', 'url_capa'])
      || getField(rec, ['capa_grande', 'capa_media', 'capa', 'cover_url', 'cover']);

    const rating = Math.min(5, Math.max(0, parseNumber(getField(rec, ['ranking', 'nota', 'avaliacao', 'avaliação', 'estrelas', 'rating']))));
    const favorite = isTruthyFlag(getField(rec, ['favorito', 'favoritos', 'favorite']));
    const owned = isTruthyFlag(getField(rec, ['tenho', 'possuo', 'owned']));
    const loaned = isTruthyFlag(getField(rec, ['emprestei', 'emprestado', 'loaned']));
    const declutter = isTruthyFlag(getField(rec, ['troco', 'troca', 'desapego']));

    const shelfRaw = getField(rec, ['estante', 'status', 'prateleira', 'situacao', 'situação', 'tipo', 'shelf']);
    const readDate = parseDateISO(getField(rec, ['dt_leitura', 'data_leitura', 'lido_em', 'data_conclusao', 'date_read']));
    const acqDate = parseDateISO(getField(rec, ['data_aquisicao', 'data_cadastro', 'dt_cadastro', 'date_added']));

    let status = mapSkoobStatus(shelfRaw, { owned, loaned }, options);
    if (readDate && status === 'wishlist') status = 'read';

    const formatRaw = getField(rec, ['formato', 'tipo_edicao', 'edicao_tipo', 'midia', 'mídia', 'media', 'binding'])
      || getField(ed, ['formato', 'tipo_edicao', 'midia', 'media']);
    const formats = mapFormatFromText(formatRaw, options.defaultFormat);

    const seriesName = getField(rec, ['serie', 'série', 'saga']) || getField(ed, ['serie', 'série', 'saga']) || extracted.seriesName;
    const volRaw = getField(rec, ['volume', 'vol', 'numero_volume']) || getField(ed, ['volume']);
    const volumeNumber = volRaw ? parseNumber(volRaw) : extracted.volumeNumber;

    const genre = getField(rec, ['genero', 'gênero', 'categoria', 'genre']) || getField(ed, ['genero', 'gênero', 'categoria']);
    const tagsRaw = getField(rec, ['tags', 'prateleiras', 'etiquetas']);
    const tags = tagsRaw ? String(tagsRaw).split(/[;,]/).map(t => t.trim()).filter(Boolean) : [];

    const notes = cleanHtmlToText(
      getField(rec, ['resenha', 'comentario', 'comentário', 'observacoes', 'observações', 'notas', 'notes']) ||
      getField(ed, ['sinopse', 'descricao', 'descrição'])
    );
    const language = getField(ed, ['idioma', 'language']) || getField(rec, ['idioma', 'language']) || 'Português';

    return M.normalizeBook({
      id: M.generateId('skb_'),
      title: extracted.title,
      author,
      publisher,
      year: year || '',
      isbn,
      pages,
      coverUrl: String(coverUrl || '').trim(),
      formats,
      status,
      favorite,
      forDeclutter: declutter,
      rating,
      readDate: status === 'read' ? readDate : '',
      acquisitionDate: acqDate || '',
      seriesName,
      seriesType: seriesName ? 'saga' : 'standalone',
      volumeNumber: volumeNumber || '',
      genre,
      tags,
      language,
      spineColor: pickSpineColor(`${extracted.title}|${author}`),
      notes
    });
  }

  // ---- Mapeador Estante (jCarlos-netdev/Estante — MIT License, Copyright (c) 2026 José Carlos) ----
  function estanteDateToIso(val) {
    if (val === null || val === undefined || val === '') return '';
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      const ms = val <= 100000 ? Math.round(val) * 86400000 : val;
      const d = new Date(ms);
      if (Number.isNaN(d.getTime())) return '';
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
    return parseDateISO(val);
  }

  function formatEstanteDuration(totalMin) {
    const n = Math.round(Number(totalMin) || 0);
    if (n <= 0) return '';
    const h = Math.floor(n / 60);
    const m = n % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  }

  function mapEstanteRecord(rec, options) {
    if (!rec || typeof rec !== 'object') return null;
    const rawTitle = String(rec.title || '').trim();
    if (!rawTitle) return null;

    const extracted = extractSeriesFromTitle(rawTitle);
    const author = String(rec.authors || rec.author || '').trim() || 'Autor desconhecido';
    const isbn = cleanIsbn(rec.isbn);
    const publisher = String(rec.publisher || '').trim();
    const year = Math.round(parseNumber(rec.publishedYear || rec.year));
    const pages = Math.round(parseNumber(rec.totalPages || rec.pages));
    const coverUrl = String(rec.coverUrl || '').trim();

    const estFmt = String(rec.format || '').toUpperCase();
    const isOwnedFlag = rec.isOwned !== false;
    let formats;
    if (estFmt === 'AUDIOBOOK') {
      formats = ['audiobook'];
    } else if (estFmt === 'KINDLE' || estFmt === 'MOBILE') {
      formats = ['ebook'];
    } else if (estFmt === 'PHYSICAL') {
      formats = isOwnedFlag ? ['physical'] : ['borrowed'];
    } else {
      formats = mapFormatFromText(rec.format, options.defaultFormat);
    }

    const estStatus = String(rec.status || '').toUpperCase();
    const finishedIso = estanteDateToIso(rec.finishedAt);
    let status = 'unread';
    if (estStatus === 'READ') {
      status = 'read';
    } else if (estStatus === 'ABANDONED') {
      status = 'abandoned';
    } else if (estStatus === 'WANT_TO_READ') {
      status = isOwnedFlag ? 'unread' : (options.toReadStatus || 'wishlist');
    } else if (estStatus === 'READING') {
      status = 'unread';
    } else if (finishedIso) {
      status = 'read';
    }

    const halfStar = typeof rec.halfStarRating === 'number' && Number.isFinite(rec.halfStarRating) && rec.halfStarRating > 0
      ? rec.halfStarRating
      : parseNumber(rec.rating);
    const rating = Math.min(5, Math.max(0, Math.round(halfStar * 2) / 2));

    const tags = Array.isArray(rec.tags)
      ? rec.tags.map(t => String(t).trim()).filter(Boolean)
      : String(rec.tags || '').split(/[;,]/).map(t => t.trim()).filter(Boolean);

    const seriesName = String(rec.seriesName || '').trim() || extracted.seriesName;
    const seriesOrder = rec.seriesOrder !== null && rec.seriesOrder !== undefined && rec.seriesOrder !== ''
      ? parseNumber(rec.seriesOrder)
      : extracted.volumeNumber;

    const totalDurMin = Math.round(parseNumber(rec.totalDurationMinutes));
    const curDurMin = Math.round(parseNumber(rec.currentDurationMinutes));
    const loanedTo = String(rec.lentTo || '').trim();
    const loanedDate = estanteDateToIso(rec.lentAt);
    if (loanedTo && status === 'unread' && isOwnedFlag) {
      status = 'loaned';
    }

    return M.normalizeBook({
      id: M.generateId('est_'),
      title: extracted.title,
      author,
      publisher,
      year: year || '',
      isbn,
      pages,
      coverUrl,
      formats,
      status,
      favorite: Boolean(rec.isFavorite),
      rating,
      readDate: status === 'read' ? finishedIso : '',
      acquisitionDate: estanteDateToIso(rec.createdAt),
      seriesName,
      seriesType: seriesName ? 'saga' : 'standalone',
      volumeNumber: seriesOrder || '',
      tags,
      audioNarrator: String(rec.narrator || '').trim(),
      audioDuration: formatEstanteDuration(totalDurMin),
      audioDurationTotalMin: totalDurMin > 0 ? totalDurMin : 0,
      audioListenedMin: curDurMin > 0 ? curDurMin : 0,
      loanedTo,
      loanedDate,
      synopsis: cleanHtmlToText(rec.description),
      notes: cleanHtmlToText(rec.reviewComment),
      language: 'Português',
      spineColor: pickSpineColor(`${extracted.title}|${author}`)
    });
  }

  function parseFileContent(rawText, filename, userOptions) {
    const opts = {
      source: 'auto', // 'auto' | 'goodreads' | 'skoob' | 'estante'
      toReadStatus: 'wishlist', // 'wishlist' | 'unread'
      defaultFormat: 'physical',
      ...(userOptions || {})
    };

    const detected = opts.source === 'auto'
      ? detectSource(rawText, filename)
      : (opts.source === 'estante'
          ? 'estante_json'
          : (opts.source === 'skoob'
              ? (String(rawText || '').trim().startsWith('{') || String(rawText || '').trim().startsWith('[') ? 'skoob_json' : 'skoob_csv')
              : 'goodreads'));

    let books = [];
    let sourceLabel = 'Goodreads';

    if (detected === 'estante_json') {
      sourceLabel = 'Estante (JSON)';
      let parsed;
      try {
        parsed = JSON.parse(String(rawText || '').replace(/^\uFEFF/, ''));
      } catch {
        return { ok: false, error: 'O arquivo JSON do Estante parece inválido ou incompleto.' };
      }
      const list = Array.isArray(parsed)
        ? parsed
        : (Array.isArray(parsed.books) ? parsed.books : (parsed && parsed.title ? [parsed] : []));
      books = list.map(rec => mapEstanteRecord(rec, opts)).filter(Boolean);
    } else if (detected === 'skoob_json') {
      sourceLabel = 'Skoob (JSON)';
      let parsed;
      try {
        parsed = JSON.parse(String(rawText || '').replace(/^\uFEFF/, ''));
      } catch {
        return { ok: false, error: 'O arquivo JSON do Skoob parece inválido ou incompleto.' };
      }
      const list = Array.isArray(parsed)
        ? parsed
        : (Array.isArray(parsed.response) ? parsed.response : (Array.isArray(parsed.books) ? parsed.books : []));
      books = list.map(rec => mapSkoobRecord(rec, opts)).filter(Boolean);
    } else if (detected === 'goodreads_json') {
      sourceLabel = 'Goodreads (JSON)';
      try {
        const parsed = JSON.parse(String(rawText || '').replace(/^\uFEFF/, ''));
        const list = Array.isArray(parsed) ? parsed : [];
        books = list.map(row => mapGoodreadsRow(row, opts)).filter(Boolean);
      } catch {
        return { ok: false, error: 'Não foi possível ler o arquivo JSON.' };
      }
    } else if (detected === 'skoob_csv') {
      sourceLabel = 'Skoob (CSV)';
      const { rows } = parseDelimited(rawText);
      books = rows.map(row => mapSkoobRecord(row, opts)).filter(Boolean);
    } else if (detected === 'goodreads') {
      sourceLabel = 'Goodreads (CSV)';
      const { rows } = parseDelimited(rawText);
      books = rows.map(row => mapGoodreadsRow(row, opts)).filter(Boolean);
    } else {
      return {
        ok: false,
        error: 'Formato não reconhecido. Envie um arquivo CSV do Goodreads, CSV/JSON do Skoob ou backup JSON do app Estante.'
      };
    }

    if (books.length === 0) {
      return {
        ok: false,
        error: 'Nenhum livro foi encontrado neste arquivo. Verifique se o arquivo possui colunas como Título/Title e Autor/Author.'
      };
    }

    return {
      ok: true,
      detectedSource: detected,
      sourceLabel,
      books
    };
  }

  function makeBookMatchKey(b) {
    return `${stripAccents(b.title)}::${stripAccents(b.author)}`;
  }

  function classifyDuplicates(importedBooks, existingBooks) {
    const byIsbn = new Map();
    const byTitleAuthor = new Map();
    (existingBooks || []).forEach(b => {
      const isbn = cleanIsbn(b.isbn);
      if (isbn) byIsbn.set(isbn, b);
      byTitleAuthor.set(makeBookMatchKey(b), b);
    });

    const freshBooks = [];
    const duplicatePairs = [];
    const seenBatch = new Set();

    importedBooks.forEach(imp => {
      const isbn = cleanIsbn(imp.isbn);
      const key = makeBookMatchKey(imp);
      if (seenBatch.has(isbn || key)) return;
      seenBatch.add(isbn || key);

      const match = (isbn && byIsbn.get(isbn)) || byTitleAuthor.get(key) || null;
      if (match) {
        duplicatePairs.push({ imported: imp, existing: match });
      } else {
        freshBooks.push(imp);
      }
    });

    return { freshBooks, duplicatePairs };
  }

  function decodeFileBytes(arrayBuffer) {
    // Tenta UTF-8 primeiro; se detectar caracteres de substituição (U+FFFD), faz fallback para Windows-1252 (comum em CSVs do Skoob/Excel BR)
    const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(arrayBuffer);
    if (utf8.includes('\uFFFD')) {
      try {
        return new TextDecoder('windows-1252').decode(arrayBuffer);
      } catch {
        return utf8;
      }
    }
    return utf8;
  }

  return {
    detectSource,
    parseDelimited,
    parseFileContent,
    classifyDuplicates,
    decodeFileBytes,
    extractSeriesFromTitle
  };
})();
