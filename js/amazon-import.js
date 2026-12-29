/* ============================================================
   BIBLIOTHECA — Importador Inteligente via Link da Amazon, Skoob ou ISBN
   Extrai ASIN/ISBN-10, slug de título/saga (Amazon e Skoob) e consulta
   APIs públicas compatíveis com CORS (Google Books + Open Library) para
   preencher capa, autor, idioma, sinopse, editora, páginas, gênero e saga.
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.AmazonImport = (function () {
  const LANG_MAP = {
    pt: 'Português',
    'pt-br': 'Português',
    en: 'Inglês',
    es: 'Espanhol',
    fr: 'Francês',
    it: 'Italiano',
    de: 'Alemão',
    ja: 'Japonês',
    ko: 'Coreano',
    ru: 'Russo'
  };

  function isbn10To13(isbn10) {
    const clean = (isbn10 || '').replace(/[^0-9X]/gi, '').toUpperCase();
    if (clean.length !== 10 || !/^\d{9}[\dX]$/.test(clean)) return '';
    const core = '978' + clean.slice(0, 9);
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      sum += Number(core[i]) * (i % 2 === 0 ? 1 : 3);
    }
    const check = (10 - (sum % 10)) % 10;
    return core + String(check);
  }

  function isIsbn10(code) {
    return /^\d{9}[\dX]$/i.test((code || '').trim());
  }

  function isIsbn13(code) {
    return /^97[89]\d{10}$/.test((code || '').trim());
  }

  function mapGenre(categories) {
    if (!Array.isArray(categories) || categories.length === 0) return '';
    const joined = categories.join(' ').toLowerCase();
    if (/fantasy|fantasia/.test(joined)) return 'Fantasia';
    if (/science fiction|sci-fi|ficção científica|ficcao cientifica/.test(joined)) return 'Ficção Científica';
    if (/horror|terror/.test(joined)) return 'Terror / Horror';
    if (/thriller|suspense|mystery|crime|detective/.test(joined)) return 'Suspense / Thriller';
    if (/romance/.test(joined)) return 'Romance';
    if (/historical|históric|historic/.test(joined)) return 'Ficção Histórica';
    if (/biography|autobiography|memoir|biografia|memórias/.test(joined)) return 'Biografia / Memórias';
    if (/poetry|poesia/.test(joined)) return 'Poesia';
    if (/comic|graphic novel|manga|mangá|hq/.test(joined)) return 'HQ / Mangá';
    if (/philosophy|sociology|filosofia|sociologia/.test(joined)) return 'Filosofia / Sociologia';
    if (/classic|clássic/.test(joined)) return 'Clássicos';
    if (/magical realism|realismo mágico/.test(joined)) return 'Realismo Mágico';
    if (/short stories|contos|crônicas/.test(joined)) return 'Contos / Crônicas';
    if (/nonfiction|não ficção|self-help|psychology|history|science/.test(joined)) return 'Não Ficção';
    if (/fiction|ficção|literature|literatura/.test(joined)) return 'Ficção Literária';
    return '';
  }

  function mapLanguage(code) {
    if (!code) return '';
    const c = String(code).toLowerCase().trim();
    return LANG_MAP[c] || LANG_MAP[c.slice(0, 2)] || '';
  }

  // Extrai informações de Saga/Série e Volume de títulos/subtítulos (ex.: "A Quinta Estação (Trilogia A Terra Partida — Livro 1)")
  function extractSeriesHint(title, subtitle) {
    const combined = `${title || ''} ${subtitle || ''}`.trim();
    const res = { cleanTitle: (title || '').trim(), seriesName: '', volumeNumber: null, seriesType: 'standalone' };

    // Padrão entre parênteses: "(Trilogia X - Livro 1)" ou "(Série Y Vol. 2)" ou "(Saga Z #3)"
    const parenMatch = combined.match(/\(([^)]*(?:livro|vol\.?|volume|book|trilogia|duologia|saga|série|serie|#)[^)]*)\)/i);
    if (parenMatch) {
      const inner = parenMatch[1].trim();
      const volM = inner.match(/(?:livro|vol\.?|volume|book|#)\s*(\d+(?:[.,]\d+)?)/i);
      if (volM) {
        res.volumeNumber = Number(volM[1].replace(',', '.'));
      }
      let sName = inner
        .replace(/[-–—,:]?\s*(?:livro|vol\.?|volume|book|#)\s*\d+(?:[.,]\d+)?/gi, '')
        .replace(/^(?:trilogia|duologia|saga|série|serie)\s+/i, '')
        .replace(/[-–—,:]+$/, '')
        .trim();

      if (/trilogia|trilogy/i.test(inner)) res.seriesType = 'trilogy';
      else if (/duologia|duology/i.test(inner)) res.seriesType = 'duology';
      else if (sName || res.volumeNumber !== null) res.seriesType = 'saga';

      if (sName) res.seriesName = sName;
      // Remove o trecho de série dos parênteses no título limpo
      res.cleanTitle = res.cleanTitle.replace(parenMatch[0], '').replace(/\s{2,}/g, ' ').trim();
    } else {
      // Padrão direto no título/subtítulo: "Vol. 2", "Livro 1"
      const volDirect = combined.match(/(?:livro|vol\.?|volume|book)\s*(\d+(?:[.,]\d+)?)/i);
      if (volDirect) {
        res.volumeNumber = Number(volDirect[1].replace(',', '.'));
        res.seriesType = 'saga';
      }
    }
    return res;
  }

  function titleCaseSlug(str) {
    const minor = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'para', 'por', 'com', 'um', 'uma']);
    return String(str || '')
      .trim()
      .split(/\s+/)
      .map((w, idx) => {
        const lower = w.toLowerCase();
        if (idx > 0 && minor.has(lower)) return lower;
        return lower.charAt(0).toUpperCase() + lower.slice(1);
      })
      .join(' ');
  }

  // Analisa um link do Skoob (ex.: skoob.com.br/torto-arado-11021459ed11030656.html)
  function parseSkoobUrl(input) {
    let pathname = '';
    try {
      const u = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input);
      pathname = decodeURIComponent(u.pathname || '');
    } catch {
      pathname = input.replace(/^https?:\/\/[^/]+/i, '').split(/[?#]/)[0];
    }

    // Remove barras iniciais/finais e extensão .html
    let cleanPath = pathname.replace(/^\/+|\/+$/g, '').replace(/\.html?$/i, '');
    // Remove prefixos de rota comuns do Skoob (/pt/, /livro/, /livros/, /book/, /edicao/)
    const segments = cleanPath
      .split('/')
      .filter(Boolean)
      .filter(seg => !/^(pt|br|livro|livros|book|books|edicao|edicoes|resenhas|sinopse)$/i.test(seg));

    // Pega o segmento mais descritivo (não puramente numérico / id)
    let rawSlug = '';
    for (let i = segments.length - 1; i >= 0; i--) {
      const s = segments[i];
      if (!/^(\d+(?:ed\d+)?|ed\d+)$/i.test(s)) {
        rawSlug = s;
        break;
      }
    }

    let formatHint = '';
    if (rawSlug) {
      if (/ebook|kindle/i.test(rawSlug)) formatHint = 'ebook';
      else if (/audiolivro|audiobook/i.test(rawSlug)) formatHint = 'audiobook';

      // Remove sufixo de IDs do Skoob: -11021459ed11030656, -12345, -ed12345, ou prefixo 11021459-
      rawSlug = rawSlug
        .replace(/-(?:\d+ed\d+|\d+|ed\d+)$/i, '')
        .replace(/^(?:\d+ed\d+|\d+|ed\d+)-/i, '')
        .replace(/-(ebook|kindle|capa-dura|capa-comum|edicao-especial|brochura)\b/gi, ' ')
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    if (!rawSlug || rawSlug.length < 2) {
      return {
        error: 'Este link do Skoob não contém o título do livro no endereço (e o Skoob bloqueia leitura direta pelo navegador). Copie a URL completa da página do livro no Skoob ou digite o título/ISBN aqui.'
      };
    }

    return {
      amazonUrl: '',
      skoobUrl: /^https?:\/\//i.test(input) ? input : 'https://' + input,
      isSkoob: true,
      isAmazonBr: true,
      asin: '',
      isbn10: '',
      isbn13: '',
      slugQuery: rawSlug,
      formatHint
    };
  }

  // Analisa um link da Amazon, do Skoob (ou ISBN / título direto)
  function parseAmazonInput(rawInput) {
    const input = (rawInput || '').trim();
    if (!input) return { error: 'Cole um link da Amazon, do Skoob ou digite um ISBN/título.' };

    // Links do Skoob
    if (/(?:^https?:\/\/)?(?:www\.|m\.)?skoob\.com\.br\b/i.test(input)) {
      return parseSkoobUrl(input);
    }

    // Links encurtados da Amazon não trazem o ISBN/slug na URL e sofrem bloqueio CORS no navegador
    if (/^https?:\/\/(a\.co|amzn\.to|amzn\.eu)\//i.test(input)) {
      return {
        isShortLink: true,
        error: 'Links encurtados (a.co / amzn.to) não mostram o código do livro no endereço. Abra esse link no navegador, copie a URL completa da página da Amazon (ex.: amazon.com.br/.../dp/...) e cole aqui.'
      };
    }

    const strippedDigits = input.replace(/[-\s]/g, '');
    if (isIsbn13(strippedDigits) || isIsbn10(strippedDigits)) {
      return {
        amazonUrl: '',
        asin: strippedDigits,
        isbn10: isIsbn10(strippedDigits) ? strippedDigits.toUpperCase() : '',
        isbn13: isIsbn13(strippedDigits) ? strippedDigits : isbn10To13(strippedDigits),
        slugQuery: '',
        formatHint: ''
      };
    }

    // Extrai ASIN de URLs da Amazon (/dp/..., /gp/product/..., /product/..., /ASIN/...)
    const asinMatch = input.match(/(?:\/dp\/|\/gp\/product\/|\/product\/|\/ASIN\/)([A-Z0-9]{10})(?:[/?#]|$)/i);
    const asin = asinMatch ? asinMatch[1].toUpperCase() : '';

    // Extrai slug legível antes de /dp/ (ex.: /Torto-Arado-Itamar-Vieira-Junior/dp/...)
    let slugQuery = '';
    let formatHint = '';
    const slugMatch = input.match(/amazon\.[^/]+\/([^/?#]+)\/(?:dp|gp\/product)\//i);
    if (slugMatch && slugMatch[1] && !/^(dp|gp|product|s)$/i.test(slugMatch[1])) {
      const rawSlug = decodeURIComponent(slugMatch[1]);
      if (/ebook|kindle/i.test(rawSlug)) formatHint = 'ebook';
      else if (/audible|audiolivro|audiobook/i.test(rawSlug)) formatHint = 'audiobook';
      else if (/capa-dura|hardcover|box|colecao|capa-comum|brochura|paperback/i.test(rawSlug)) formatHint = 'physical';

      slugQuery = rawSlug
        .replace(/-(ebook|kindle|capa-dura|capa-comum|edicao-especial|edicao-de-colecionador|brochura|paperback|hardcover)\b/gi, ' ')
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    if (!formatHint && /kindle|ebook/i.test(input)) formatHint = 'ebook';

    const isbn10 = isIsbn10(asin) ? asin : '';
    const isbn13 = isbn10 ? isbn10To13(isbn10) : '';
    const isAmazon = /amazon\./i.test(input);

    if (!asin && !slugQuery) {
      // Usuário pode ter digitado título/autor direto para busca rápida
      if (!/^https?:\/\//i.test(input) && input.length >= 3) {
        return { amazonUrl: '', asin: '', isbn10: '', isbn13: '', slugQuery: input, formatHint: '' };
      }
      return { error: 'Não foi possível identificar o código ASIN/ISBN ou título nesse link da Amazon.' };
    }

    return {
      amazonUrl: isAmazon ? input : '',
      asin,
      isbn10,
      isbn13,
      slugQuery,
      formatHint,
      isAmazonBr: /amazon\.com\.br/i.test(input)
    };
  }

  function normalizeGoogleVolume(item, parsed) {
    const v = item.volumeInfo || {};
    const ids = v.industryIdentifiers || [];
    const isbn13Obj = ids.find(i => i.type === 'ISBN_13');
    const isbn10Obj = ids.find(i => i.type === 'ISBN_10');
    const isbn = (isbn13Obj && isbn13Obj.identifier) || parsed.isbn13 || (isbn10Obj && isbn10Obj.identifier) || parsed.isbn10 || '';

    let coverUrl = '';
    if (v.imageLinks) {
      coverUrl = v.imageLinks.large || v.imageLinks.medium || v.imageLinks.thumbnail || v.imageLinks.smallThumbnail || '';
      coverUrl = coverUrl.replace(/^http:\/\//i, 'https://').replace('&edge=curl', '');
    }
    if (!coverUrl && parsed.isbn10) {
      coverUrl = `https://images-na.ssl-images-amazon.com/images/P/${parsed.isbn10}.01.LZZZZZZZ.jpg`;
    }

    const seriesHint = extractSeriesHint(v.title || '', v.subtitle || '');
    const yearMatch = String(v.publishedDate || '').match(/(\d{4})/);

    return {
      source: 'Google Books',
      title: seriesHint.cleanTitle || v.title || '',
      subtitle: v.subtitle || '',
      author: Array.isArray(v.authors) && v.authors.length > 0 ? v.authors[0] : '',
      publisher: v.publisher || '',
      year: yearMatch ? Number(yearMatch[1]) : null,
      isbn,
      pages: v.pageCount ? Number(v.pageCount) : 0,
      language: mapLanguage(v.language) || (parsed.isAmazonBr ? 'Português' : ''),
      genre: mapGenre(v.categories),
      synopsis: (v.description || '').replace(/<[^>]+>/g, '').trim(),
      coverUrl,
      seriesName: seriesHint.seriesName,
      volumeNumber: seriesHint.volumeNumber,
      seriesType: seriesHint.seriesType,
      formatHint: parsed.formatHint || '',
      amazonUrl: parsed.amazonUrl || ''
    };
  }

  async function fetchGoogleBooks(query, langRestrict) {
    const langParam = langRestrict ? `&langRestrict=${encodeURIComponent(langRestrict)}` : '';
    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=5${langParam}`;
    const resp = await fetch(url);
    if (!resp.ok) return [];
    const data = await resp.json();
    return Array.isArray(data.items) ? data.items : [];
  }

  async function fetchOpenLibraryByQuery(query) {
    if (!query) return [];
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=4`;
    const resp = await fetch(url);
    if (!resp.ok) return [];
    const data = await resp.json();
    return Array.isArray(data.docs) ? data.docs : [];
  }

  function normalizeOpenLibraryDoc(doc, parsed) {
    if (!doc || !doc.title) return null;
    const seriesHint = extractSeriesHint(doc.title || '', doc.subtitle || '');
    const isbnList = Array.isArray(doc.isbn) ? doc.isbn : [];
    const isbn13 = isbnList.find(c => /^97[89]\d{10}$/.test(c)) || '';
    const isbn10 = isbnList.find(c => /^\d{9}[\dX]$/i.test(c)) || '';
    const coverUrl = doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
      : '';
    const langs = Array.isArray(doc.language) ? doc.language : [];
    const lang = langs.includes('por') ? 'Português' : (mapLanguage(langs[0]) || (parsed.isAmazonBr ? 'Português' : ''));
    return {
      source: parsed.isSkoob ? 'Skoob → Open Library' : 'Open Library',
      title: seriesHint.cleanTitle || doc.title || '',
      subtitle: doc.subtitle || '',
      author: Array.isArray(doc.author_name) && doc.author_name.length > 0 ? doc.author_name[0] : '',
      publisher: Array.isArray(doc.publisher) && doc.publisher.length > 0 ? doc.publisher[0] : '',
      year: doc.first_publish_year ? Number(doc.first_publish_year) : null,
      isbn: isbn13 || isbn10 || '',
      pages: doc.number_of_pages_median ? Number(doc.number_of_pages_median) : 0,
      language: lang,
      genre: mapGenre(Array.isArray(doc.subject) ? doc.subject.slice(0, 8) : []),
      synopsis: '',
      coverUrl,
      seriesName: seriesHint.seriesName,
      volumeNumber: seriesHint.volumeNumber,
      seriesType: seriesHint.seriesType,
      formatHint: parsed.formatHint || '',
      amazonUrl: parsed.amazonUrl || ''
    };
  }

  async function fetchOpenLibraryByIsbn(isbn) {
    if (!isbn) return null;
    const key = `ISBN:${isbn}`;
    const url = `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(key)}&format=json&jscmd=data`;
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const data = await resp.json();
    return data[key] || null;
  }

  function normalizeOpenLibrary(ol, parsed) {
    if (!ol) return null;
    const seriesHint = extractSeriesHint(ol.title || '', ol.subtitle || '');
    const yearMatch = String(ol.publish_date || '').match(/(\d{4})/);
    const coverUrl = (ol.cover && (ol.cover.large || ol.cover.medium || ol.cover.small))
      || (parsed.isbn10 ? `https://images-na.ssl-images-amazon.com/images/P/${parsed.isbn10}.01.LZZZZZZZ.jpg` : '');

    return {
      source: 'Open Library',
      title: seriesHint.cleanTitle || ol.title || '',
      subtitle: ol.subtitle || '',
      author: Array.isArray(ol.authors) && ol.authors.length > 0 ? ol.authors[0].name : '',
      publisher: Array.isArray(ol.publishers) && ol.publishers.length > 0 ? ol.publishers[0].name : '',
      year: yearMatch ? Number(yearMatch[1]) : null,
      isbn: parsed.isbn13 || parsed.isbn10 || '',
      pages: ol.number_of_pages ? Number(ol.number_of_pages) : 0,
      language: parsed.isAmazonBr ? 'Português' : '',
      genre: mapGenre((ol.subjects || []).map(s => s.name || '')),
      synopsis: typeof ol.notes === 'string' ? ol.notes : (ol.excerpts && ol.excerpts[0] ? ol.excerpts[0].text : ''),
      coverUrl,
      seriesName: seriesHint.seriesName,
      volumeNumber: seriesHint.volumeNumber,
      seriesType: seriesHint.seriesType,
      formatHint: parsed.formatHint || '',
      amazonUrl: parsed.amazonUrl || ''
    };
  }

  async function lookupFromAmazon(rawInput) {
    const parsed = parseAmazonInput(rawInput);
    if (parsed.error) {
      return { ok: false, error: parsed.error, results: [] };
    }

    const candidates = [];

    // 1. Busca exata por ISBN-13 / ISBN-10 no Google Books
    if (parsed.isbn13 || parsed.isbn10) {
      const isbnQuery = parsed.isbn13 || parsed.isbn10;
      try {
        const items = await fetchGoogleBooks(`isbn:${isbnQuery}`);
        items.forEach(it => candidates.push(normalizeGoogleVolume(it, parsed)));
      } catch { /* fallback abaixo */ }

      // Se ISBN-13 não trouxe, tenta ISBN-10
      if (candidates.length === 0 && parsed.isbn10 && parsed.isbn13) {
        try {
          const items10 = await fetchGoogleBooks(`isbn:${parsed.isbn10}`);
          items10.forEach(it => candidates.push(normalizeGoogleVolume(it, parsed)));
        } catch { /* fallback abaixo */ }
      }

      // Enriquecimento / Fallback via Open Library
      try {
        const ol = await fetchOpenLibraryByIsbn(parsed.isbn13 || parsed.isbn10);
        const normOl = normalizeOpenLibrary(ol, parsed);
        if (normOl) {
          if (candidates.length === 0) {
            candidates.push(normOl);
          } else {
            // Preenche campos faltantes no primeiro resultado do Google Books
            const first = candidates[0];
            if (!first.pages && normOl.pages) first.pages = normOl.pages;
            if (!first.publisher && normOl.publisher) first.publisher = normOl.publisher;
            if (!first.coverUrl && normOl.coverUrl) first.coverUrl = normOl.coverUrl;
            if (!first.synopsis && normOl.synopsis) first.synopsis = normOl.synopsis;
          }
        }
      } catch { /* ignora erro de rede secundário */ }
    }

    // 2. Busca pelo título extraído do link da Amazon ou Skoob (essencial para Skoob, Kindle B0... ou quando ISBN não está indexado)
    if (candidates.length === 0 && parsed.slugQuery) {
      // Para links do Skoob / Amazon Brasil, prioriza edições em português primeiro
      if (parsed.isSkoob || parsed.isAmazonBr) {
        try {
          const ptItems = await fetchGoogleBooks(parsed.slugQuery, 'pt');
          ptItems.forEach(it => {
            const norm = normalizeGoogleVolume(it, parsed);
            if (parsed.isSkoob) norm.source = 'Skoob → Google Books';
            candidates.push(norm);
          });
        } catch { /* fallback abaixo */ }
      }

      if (candidates.length === 0) {
        try {
          const items = await fetchGoogleBooks(parsed.slugQuery);
          items.forEach(it => {
            const norm = normalizeGoogleVolume(it, parsed);
            if (parsed.isSkoob) norm.source = 'Skoob → Google Books';
            candidates.push(norm);
          });
        } catch { /* fallback abaixo */ }
      }

      // Fallback secundário via busca textual na Open Library
      if (candidates.length === 0) {
        try {
          const docs = await fetchOpenLibraryByQuery(parsed.slugQuery);
          docs.forEach(d => {
            const norm = normalizeOpenLibraryDoc(d, parsed);
            if (norm) candidates.push(norm);
          });
        } catch { /* fallback offline abaixo */ }
      }
    }

    // 3. Fallback offline parcial usando os próprios dados extraídos da URL (título, ISBN, capa)
    if (candidates.length === 0 && (parsed.slugQuery || parsed.isbn10)) {
      const cleanSlugTitle = parsed.isSkoob ? titleCaseSlug(parsed.slugQuery) : parsed.slugQuery;
      const hint = extractSeriesHint(cleanSlugTitle, '');
      candidates.push({
        source: parsed.isSkoob ? 'Link do Skoob (parcial)' : 'Link da Amazon (parcial)',
        title: hint.cleanTitle || cleanSlugTitle || '',
        subtitle: '',
        author: '',
        publisher: '',
        year: null,
        isbn: parsed.isbn13 || parsed.isbn10 || '',
        pages: 0,
        language: (parsed.isSkoob || parsed.isAmazonBr) ? 'Português' : '',
        genre: '',
        synopsis: '',
        coverUrl: parsed.isbn10 ? `https://images-na.ssl-images-amazon.com/images/P/${parsed.isbn10}.01.LZZZZZZZ.jpg` : '',
        seriesName: hint.seriesName,
        volumeNumber: hint.volumeNumber,
        seriesType: hint.seriesType,
        formatHint: parsed.formatHint || '',
        amazonUrl: parsed.amazonUrl || ''
      });
    }

    if (candidates.length === 0) {
      return {
        ok: false,
        error: 'Nenhum livro encontrado para este link/ISBN. Tente colar o ISBN de 13 dígitos ou o título do livro.',
        results: []
      };
    }

    return { ok: true, parsed, results: candidates.slice(0, 4) };
  }

  return {
    isbn10To13,
    extractSeriesHint,
    parseSkoobUrl,
    parseAmazonInput,
    lookupFromAmazon
  };
})();
