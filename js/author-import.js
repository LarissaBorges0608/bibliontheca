/* ============================================================
   BIBLIOTHECA — Importação Automática de Autor (Wikipedia & Open Library)
   Suporta links da Wikipedia (PT/EN), links do Open Library, busca por nome,
   inferência de país/nacionalidade e aviso limpo para links bloqueados
   (Amazon, Goodreads, Skoob).
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.AuthorImport = (function () {
  // Mapa de gentílicos (PT/EN) -> Nome de país compatível com o Mapa-Múndi
  const DEMONYM_RULES = [
    [/\b(brasileir[oa]s?|brazilian)\b/i, 'Brasil'],
    [/\b(estadunidenses?|norte-?american[oa]s?|american[oa]s?|american)\b/i, 'Estados Unidos'],
    [/\b(britânic[oa]s?|british|ingles[ae]?s?|english|escoces[ae]?s?|scottish|gal[eê]s|galesa|welsh)\b/i, 'Reino Unido'],
    [/\b(irlandes[ae]?s?|irish)\b/i, 'Irlanda'],
    [/\b(portugues[ae]?s?|portuguese)\b/i, 'Portugal'],
    [/\b(frances[ae]?s?|french)\b/i, 'França'],
    [/\b(alem[ãa][oe]?s?|german)\b/i, 'Alemanha'],
    [/\b(italian[oa]s?|italian)\b/i, 'Itália'],
    [/\b(espanh[oó]i?s?|espanhol[ae]?s?|spanish)\b/i, 'Espanha'],
    [/\b(japones[ae]?s?|japanese)\b/i, 'Japão'],
    [/\b(sul-?corean[oa]s?|corean[oa]s?|south korean|korean)\b/i, 'Coreia do Sul'],
    [/\b(chines[ae]?s?|chinese)\b/i, 'China'],
    [/\b(russ[oa]s?|russian|soviétic[oa]s?)\b/i, 'Rússia'],
    [/\b(ucranian[oa]s?|ukrainian)\b/i, 'Ucrânia'],
    [/\b(argentin[oa]s?|argentine|argentinian)\b/i, 'Argentina'],
    [/\b(colombian[oa]s?|colombian)\b/i, 'Colômbia'],
    [/\b(chilen[oa]s?|chilean)\b/i, 'Chile'],
    [/\b(mexican[oa]s?|mexican)\b/i, 'México'],
    [/\b(uruguai[oa]s?|uruguayan)\b/i, 'Uruguai'],
    [/\b(peruan[oa]s?|peruvian)\b/i, 'Peru'],
    [/\b(canadenses?|canadian)\b/i, 'Canadá'],
    [/\b(australian[oa]s?|australian)\b/i, 'Austrália'],
    [/\b(neozelandes[ae]?s?|new zealander)\b/i, 'Nova Zelândia'],
    [/\b(polones[ae]?s?|polac[oa]s?|polish)\b/i, 'Polônia'],
    [/\b(suec[oa]s?|swedish)\b/i, 'Suécia'],
    [/\b(noruegues[ae]?s?|norwegian)\b/i, 'Noruega'],
    [/\b(dinamarques[ae]?s?|danish)\b/i, 'Dinamarca'],
    [/\b(finlandes[ae]?s?|finnish)\b/i, 'Finlândia'],
    [/\b(islandes[ae]?s?|icelandic)\b/i, 'Islândia'],
    [/\b(holandes[ae]?s?|neerlandes[ae]?s?|dutch)\b/i, 'Países Baixos'],
    [/\b(belgas?|belgian)\b/i, 'Bélgica'],
    [/\b(suíç[oa]s?|swiss)\b/i, 'Suíça'],
    [/\b(austríac[oa]s?|austrian)\b/i, 'Áustria'],
    [/\b(tchec[oa]s?|checos?|czech)\b/i, 'República Tcheca'],
    [/\b(húngar[oa]s?|hungarian)\b/i, 'Hungria'],
    [/\b(greg[oa]s?|greek)\b/i, 'Grécia'],
    [/\b(turc[oa]s?|turkish)\b/i, 'Turquia'],
    [/\b(indian[oa]s?|indian)\b/i, 'Índia'],
    [/\b(nigerian[oa]s?|nigerian)\b/i, 'Nigéria'],
    [/\b(sul-?african[oa]s?|south african)\b/i, 'África do Sul'],
    [/\b(angolan[oa]s?|angolan)\b/i, 'Angola'],
    [/\b(moçambican[oa]s?|mozambican)\b/i, 'Moçambique'],
    [/\b(egípci[oa]s?|egyptian)\b/i, 'Egito'],
    [/\b(marroquin[oa]s?|moroccan)\b/i, 'Marrocos'],
    [/\b(israelenses?|israeli)\b/i, 'Israel'],
    [/\b(iranian[oa]s?|iranian)\b/i, 'Irã'],
    [/\b(cuban[oa]s?|cuban)\b/i, 'Cuba'],
    [/\b(venezuelan[oa]s?|venezuelan)\b/i, 'Venezuela'],
    [/\b(equatorian[oa]s?|ecuadorian)\b/i, 'Equador']
  ];

  function inferCountryFromText(text) {
    if (!text) return '';
    // Analisa prioritariamente as primeiras 2 frases (onde fica a nacionalidade na Wikipedia)
    const lead = String(text).slice(0, 420);
    for (let i = 0; i < DEMONYM_RULES.length; i++) {
      const [regex, country] = DEMONYM_RULES[i];
      if (regex.test(lead)) return country;
    }
    // Fallback: menção explícita de país conhecido no texto inicial
    const mapMod = window.LibApp.WorldMap;
    if (mapMod && typeof mapMod.getAllCountryNames === 'function') {
      const lower = lead.toLowerCase();
      const countries = mapMod.getAllCountryNames();
      for (let i = 0; i < countries.length; i++) {
        const c = countries[i];
        if (c.length >= 4 && lower.includes(c.toLowerCase())) {
          return c;
        }
      }
    }
    return '';
  }

  function cleanBio(text) {
    const raw = String(text || '').replace(/\s+/g, ' ').trim();
    if (raw.length <= 520) return raw;
    const cut = raw.slice(0, 520);
    const lastPeriod = cut.lastIndexOf('.');
    return (lastPeriod > 200 ? cut.slice(0, lastPeriod + 1) : cut + '...').trim();
  }

  function parseInput(rawInput) {
    const raw = String(rawInput || '').trim();
    if (!raw) return { kind: 'empty' };

    const isUrl = /^https?:\/\//i.test(raw) || /^(www\.)?[a-z0-9-]+\.[a-z]{2,}\//i.test(raw);
    if (!isUrl) {
      return { kind: 'name', query: raw };
    }

    let urlObj;
    try {
      urlObj = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
    } catch {
      return { kind: 'name', query: raw };
    }

    const host = urlObj.hostname.toLowerCase();
    const path = urlObj.pathname || '';

    // 1. Wikipedia (pt.wikipedia.org, en.wikipedia.org, pt.m.wikipedia.org, etc.)
    const wikiMatch = host.match(/^([a-z]{2,3})(?:\.m)?\.wikipedia\.org$/i);
    if (wikiMatch) {
      const lang = wikiMatch[1].toLowerCase();
      const titleMatch = path.match(/\/wiki\/([^#?]+)/i);
      if (titleMatch && titleMatch[1]) {
        return {
          kind: 'wikipedia_url',
          lang,
          title: decodeURIComponent(titleMatch[1]).replace(/_/g, ' '),
          originalUrl: urlObj.href
        };
      }
    }

    // 2. Open Library (openlibrary.org/authors/OL1234A/...)
    if (host.includes('openlibrary.org')) {
      const olMatch = path.match(/\/authors\/(OL\d+A)/i);
      if (olMatch) {
        return {
          kind: 'openlibrary_url',
          olid: olMatch[1].toUpperCase(),
          originalUrl: urlObj.href
        };
      }
    }

    // 3. Links bloqueados por CORS (Amazon, Goodreads, Skoob, etc.)
    let blockedSite = null;
    let extractedName = '';

    if (host.includes('amazon.')) {
      blockedSite = 'Amazon';
      // Ex: /Clarice-Lispector/e/B000APP27C ou /stores/author/...
      const m1 = path.match(/^\/([^/]+)\/e\/[A-Z0-9]+/i);
      const m2 = path.match(/\/stores\/([^/]+)\/author\//i);
      const slug = (m1 && m1[1]) || (m2 && m2[1]) || '';
      if (slug && slug.toLowerCase() !== 'stores') {
        extractedName = decodeURIComponent(slug).replace(/[-_+]+/g, ' ').trim();
      }
    } else if (host.includes('goodreads.com')) {
      blockedSite = 'Goodreads';
      // Ex: /author/show/38550.Brandon_Sanderson
      const m = path.match(/\/author\/show\/\d+[.-]([^/?#]+)/i);
      if (m && m[1]) {
        extractedName = decodeURIComponent(m[1]).replace(/[_-]+/g, ' ').trim();
      }
    } else if (host.includes('skoob.com.br')) {
      blockedSite = 'Skoob';
      // Ex: /autor/123-clarice-lispector
      const m = path.match(/\/autor\/\d+[-_]([^/?#]+)/i);
      if (m && m[1]) {
        extractedName = decodeURIComponent(m[1]).replace(/[-_]+/g, ' ').trim();
      }
    } else {
      blockedSite = host.replace(/^www\./, '');
    }

    return {
      kind: 'blocked_url',
      site: blockedSite,
      extractedName,
      originalUrl: urlObj.href
    };
  }

  async function fetchWikiSummary(lang, title) {
    const encoded = encodeURIComponent(String(title).replace(/\s+/g, '_'));
    const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encoded}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.type === 'disambiguation' || !data.title) return null;

    const extract = data.extract || '';
    const desc = data.description || '';
    const country = inferCountryFromText(`${desc}. ${extract}`);
    const photoUrl = (data.thumbnail && data.thumbnail.source)
      || (data.originalimage && data.originalimage.source)
      || '';
    const wikiLink = (data.content_urls && data.content_urls.desktop && data.content_urls.desktop.page)
      || `https://${lang}.wikipedia.org/wiki/${encoded}`;

    return {
      name: data.title,
      photoUrl,
      bio: cleanBio(extract),
      country,
      links: wikiLink,
      description: desc,
      source: `Wikipedia (${lang.toUpperCase()})`
    };
  }

  async function searchWikipedia(lang, query, limit) {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=${limit || 4}&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const hits = (data && data.query && data.query.search) || [];
    const results = [];
    for (let i = 0; i < hits.length; i++) {
      const summary = await fetchWikiSummary(lang, hits[i].title);
      if (summary) results.push(summary);
      if (results.length >= (limit || 3)) break;
    }
    return results;
  }

  async function fetchOpenLibraryAuthorByKey(olid) {
    const cleanKey = olid.replace(/^\/authors\//i, '').replace(/\.json$/i, '');
    const res = await fetch(`https://openlibrary.org/authors/${encodeURIComponent(cleanKey)}.json`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.name) return null;

    const rawBio = typeof data.bio === 'string' ? data.bio : (data.bio && data.bio.value) || '';
    const photoId = Array.isArray(data.photos) ? data.photos.find(id => Number(id) > 0) : null;
    const photoUrl = photoId ? `https://covers.openlibrary.org/a/id/${photoId}-L.jpg` : '';
    const wikiUrl = data.wikipedia || '';
    const country = inferCountryFromText(rawBio);

    const result = {
      name: data.name,
      photoUrl,
      bio: cleanBio(rawBio),
      country,
      links: wikiUrl || `https://openlibrary.org/authors/${cleanKey}`,
      description: data.birth_date ? `Open Library (${data.birth_date})` : 'Open Library',
      source: 'Open Library'
    };

    // Enriquecimento opcional com Wikipedia se faltar bio ou foto
    if ((!result.bio || !result.photoUrl || !result.country) && result.name) {
      try {
        const wiki = await fetchWikiSummary('pt', result.name) || await fetchWikiSummary('en', result.name);
        if (wiki) {
          if (!result.bio && wiki.bio) result.bio = wiki.bio;
          if (!result.photoUrl && wiki.photoUrl) result.photoUrl = wiki.photoUrl;
          if (!result.country && wiki.country) result.country = wiki.country;
        }
      } catch { /* mantém dados do Open Library */ }
    }

    return result;
  }

  async function searchOpenLibraryAuthors(query, limit) {
    const res = await fetch(`https://openlibrary.org/search/authors.json?q=${encodeURIComponent(query)}&limit=${limit || 4}`);
    if (!res.ok) return [];
    const data = await res.json();
    const docs = (data && data.docs) || [];
    const out = [];
    for (let i = 0; i < Math.min(docs.length, 2); i++) {
      const doc = docs[i];
      if (!doc || !doc.key) continue;
      const full = await fetchOpenLibraryAuthorByKey(doc.key);
      if (full) out.push(full);
    }
    return out;
  }

  async function lookupAuthorByName(nameQuery) {
    const q = String(nameQuery || '').trim();
    if (!q) return { ok: false, error: 'Digite o nome do autor ou cole um link.' };

    const results = [];
    const seen = new Set();
    const pushUnique = item => {
      if (!item || !item.name) return;
      const k = `${item.name.toLowerCase()}|${item.source}`;
      if (seen.has(k)) return;
      seen.add(k);
      results.push(item);
    };

    // 1. Tenta resumo direto na Wikipedia PT, depois busca Wikipedia PT
    try {
      const directPt = await fetchWikiSummary('pt', q);
      if (directPt) pushUnique(directPt);
      if (results.length === 0) {
        const ptHits = await searchWikipedia('pt', q, 3);
        ptHits.forEach(pushUnique);
      }
    } catch { /* segue para próximas fontes */ }

    // 2. Se ainda não achou foto/bio completa, consulta Wikipedia EN
    if (results.length === 0 || (!results[0].photoUrl && !results[0].country)) {
      try {
        const directEn = await fetchWikiSummary('en', q);
        if (directEn) {
          if (results.length > 0 && results[0].name.toLowerCase() === directEn.name.toLowerCase()) {
            if (!results[0].photoUrl && directEn.photoUrl) results[0].photoUrl = directEn.photoUrl;
            if (!results[0].country && directEn.country) results[0].country = directEn.country;
          } else {
            pushUnique(directEn);
          }
        } else if (results.length === 0) {
          const enHits = await searchWikipedia('en', q, 2);
          enHits.forEach(pushUnique);
        }
      } catch { /* segue */ }
    }

    // 3. Fallback / complemento no Open Library
    if (results.length === 0) {
      try {
        const olHits = await searchOpenLibraryAuthors(q, 3);
        olHits.forEach(pushUnique);
      } catch { /* segue */ }
    }

    if (results.length === 0) {
      return {
        ok: false,
        error: `Nenhum perfil encontrado para "${q}". Tente variar a grafia ou preencher manualmente.`
      };
    }

    return { ok: true, results: results.slice(0, 5) };
  }

  async function lookupAuthor(rawInput) {
    const parsed = parseInput(rawInput);

    if (parsed.kind === 'empty') {
      return { ok: false, error: 'Cole um link da Wikipedia / Open Library ou digite o nome do autor.' };
    }

    if (parsed.kind === 'blocked_url') {
      return {
        ok: false,
        blocked: true,
        site: parsed.site,
        extractedName: parsed.extractedName,
        originalUrl: parsed.originalUrl,
        error: `O site ${parsed.site} bloqueia leitura direta pelo navegador.`
      };
    }

    if (parsed.kind === 'wikipedia_url') {
      try {
        const item = await fetchWikiSummary(parsed.lang, parsed.title);
        if (item) return { ok: true, results: [item] };
        const fallback = await searchWikipedia(parsed.lang, parsed.title, 3);
        if (fallback.length > 0) return { ok: true, results: fallback };
        return { ok: false, error: 'Não foi possível ler essa página da Wikipedia. Tente buscar pelo nome.' };
      } catch {
        return { ok: false, error: 'Erro de conexão ao consultar a Wikipedia.' };
      }
    }

    if (parsed.kind === 'openlibrary_url') {
      try {
        const item = await fetchOpenLibraryAuthorByKey(parsed.olid);
        if (item) return { ok: true, results: [item] };
        return { ok: false, error: 'Autor não encontrado no Open Library.' };
      } catch {
        return { ok: false, error: 'Erro de conexão ao consultar o Open Library.' };
      }
    }

    return lookupAuthorByName(parsed.query);
  }

  return {
    parseInput,
    inferCountryFromText,
    lookupAuthor,
    lookupAuthorByName
  };
})();
