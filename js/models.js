/* ============================================================
   BIBLIOTHECA — Modelo de Dados, Constantes e Lógica de Domínio
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.Models = (function () {
  const STATUS_OPTIONS = [
    { id: 'unread', label: 'Não lido', shortLabel: 'Não lido', color: '#b45309', owned: true },
    { id: 'read', label: 'Lido', shortLabel: 'Lido', color: '#3f6212', owned: true },
    { id: 'abandoned', label: 'Abandonado', shortLabel: 'Abandonado', color: '#78716c', owned: true },
    { id: 'loaned', label: 'Emprestado', shortLabel: 'Emprestado', color: '#92400e', owned: true },
    { id: 'wishlist', label: 'Lista de desejos (Wishlist)', shortLabel: 'Wishlist', color: '#881337', owned: false },
    { id: 'someday', label: 'Quero ler em algum momento', shortLabel: 'Quero ler', color: '#8f7240', owned: false }
  ];

  const FORMAT_OPTIONS = [
    { id: 'physical', label: 'Físico', shortLabel: 'Físico', group: 'physical', badge: 'Físico', icon: 'book' },
    { id: 'ebook', label: 'eBook', shortLabel: 'eBook', group: 'digital', badge: 'eBook', icon: 'tablet' },
    { id: 'audiobook', label: 'Audiolivro', shortLabel: 'Audiolivro', group: 'audio', badge: 'Audiolivro', icon: 'headphones' },
    { id: 'borrowed', label: 'Emprestado', shortLabel: 'Emprestado', group: 'borrowed', badge: 'Emprestado', icon: 'users' }
  ];

  function normalizeFormatId(id) {
    const raw = String(id || '').trim().toLowerCase();
    if (!raw) return '';
    if (raw === 'physical' || raw.startsWith('physical_')) return 'physical';
    if (raw === 'ebook' || raw === 'digital' || raw.startsWith('digital_')) return 'ebook';
    if (raw === 'audiobook' || raw === 'audio') return 'audiobook';
    if (raw === 'borrowed' || raw === 'emprestado') return 'borrowed';
    return '';
  }

  function normalizeFormatsList(list) {
    const arr = Array.isArray(list) ? list : (list ? [list] : []);
    const out = [];
    arr.forEach(item => {
      const norm = normalizeFormatId(item);
      if (norm && !out.includes(norm)) out.push(norm);
    });
    return out.length > 0 ? out : ['physical'];
  }

  function parseDurationToMinutes(raw) {
    if (!raw) return 0;
    const s = String(raw).trim().toLowerCase();
    if (!s) return 0;
    // Formato HH:MM
    const colon = s.match(/^(\d+)\s*:\s*(\d{1,2})$/);
    if (colon) return (Number(colon[1]) * 60) + Number(colon[2]);
    let mins = 0;
    const hMatch = s.match(/(\d+(?:[.,]\d+)?)\s*h/);
    const mMatch = s.match(/(\d+)\s*m/);
    if (hMatch) mins += Math.round(Number(hMatch[1].replace(',', '.')) * 60);
    if (mMatch) mins += Number(mMatch[1]);
    if (!hMatch && !mMatch) {
      const pure = Number(s.replace(',', '.'));
      if (Number.isFinite(pure) && pure > 0) mins = Math.round(pure);
    }
    return mins;
  }

  const ACQUISITION_SOURCES = [
    { id: 'bought_store', label: 'Comprado — Loja / Livraria (novo)', shortLabel: 'Loja / Livraria', icon: 'shoppingBag', groups: ['physical'] },
    { id: 'bought_used_store', label: 'Comprado — Sebo / Livraria usada', shortLabel: 'Sebo / Usado', icon: 'book', groups: ['physical'] },
    { id: 'bought_person', label: 'Comprado — Seminovo de outra pessoa', shortLabel: 'Seminovo', icon: 'user', groups: ['physical'] },
    { id: 'bought_digital', label: 'Comprado — Loja digital / Plataforma', shortLabel: 'Loja digital', icon: 'shoppingBag', groups: ['digital'] },
    { id: 'subscription_digital', label: 'Assinatura / Serviço', shortLabel: 'Assinatura digital', icon: 'tablet', groups: ['digital'] },
    { id: 'free_digital', label: 'Gratuito / Domínio público / Promoção', shortLabel: 'Gratuito (Digital)', icon: 'sparkles', groups: ['digital'] },
    { id: 'bought_audio', label: 'Comprado — Plataforma de áudio', shortLabel: 'Plataforma de áudio', icon: 'headphones', groups: ['audio'] },
    { id: 'subscription_audio', label: 'Assinatura / Streaming', shortLabel: 'Streaming de áudio', icon: 'headphones', groups: ['audio'] },
    { id: 'free_audio', label: 'Gratuito / Domínio público', shortLabel: 'Gratuito (Áudio)', icon: 'sparkles', groups: ['audio'] },
    { id: 'gift', label: 'Ganhado de presente', shortLabel: 'Presente', icon: 'gift', groups: ['physical', 'digital', 'audio'] },
    { id: 'traded', label: 'Trocado', shortLabel: 'Trocado', icon: 'shuffle', groups: ['physical'] },
    { id: 'book_club_box', label: 'Recebido em box / Clube do livro', shortLabel: 'Clube / Box', icon: 'box', groups: ['physical'] },
    { id: 'borrowed_not_mine', label: 'Emprestado de alguém / Biblioteca', shortLabel: 'Emprestado', icon: 'users', groups: ['borrowed'] },
    { id: 'other', label: 'Outro', shortLabel: 'Outro', icon: 'bookmark', groups: ['physical', 'digital', 'audio', 'borrowed'] }
  ];

  const ARRIVAL_CONDITIONS = [
    { id: 'new', label: 'Novo' },
    { id: 'like_new', label: 'Seminovo' },
    { id: 'used_marks', label: 'Usado com marcas' },
    { id: 'damaged', label: 'Avariado' }
  ];

  const SERIES_TYPES = [
    { id: 'standalone', label: 'Volume único', defaultTotal: 1 },
    { id: 'duology', label: 'Duologia', defaultTotal: 2 },
    { id: 'trilogy', label: 'Trilogia', defaultTotal: 3 },
    { id: 'saga', label: 'Saga / Série', defaultTotal: null }
  ];

  const SERIES_RELEASE_STATUSES = [
    { id: 'completed', label: 'Finalizada pelo autor', color: '#3f6212' },
    { id: 'ongoing', label: 'Em andamento', color: '#b45309' },
    { id: 'discontinued_br', label: 'Interrompida pela editora no Brasil', color: '#881337' }
  ];

  const SERIES_READING_STATUSES = [
    { id: 'not_started', label: 'Não iniciada' },
    { id: 'in_progress', label: 'Em andamento' },
    { id: 'completed', label: 'Finalizada' },
    { id: 'abandoned', label: 'Abandonada' }
  ];

  const WISHLIST_PRIORITIES = [
    { id: 'this_month', label: 'Comprar neste mês', color: '#881337' },
    { id: 'this_semester', label: 'Neste semestre', color: '#b45309' },
    { id: 'this_year', label: 'Neste ano', color: '#92400e' },
    { id: 'no_rush', label: 'Sem pressa', color: '#64748b' }
  ];

  const SOMEDAY_PRIORITIES = [
    { id: 'asap', label: 'Quero ler o quanto antes', shortLabel: 'O quanto antes', sendsToTbr: true, color: '#881337' },
    { id: 'next_semester', label: 'No próximo semestre', shortLabel: 'Próx. semestre', sendsToTbr: true, color: '#b45309' },
    { id: 'this_year', label: 'Nesse ano', shortLabel: 'Nesse ano', sendsToTbr: false, color: '#92400e' },
    { id: 'someday', label: 'Em algum momento', shortLabel: 'Em algum momento', sendsToTbr: false, color: '#64748b' }
  ];

  const GENRE_SUGGESTIONS = [
    'Ficção Literária', 'Fantasia', 'Ficção Científica', 'Romance',
    'Suspense / Thriller', 'Clássicos', 'Realismo Mágico', 'Ficção Histórica',
    'Não Ficção', 'Biografia / Memórias', 'Poesia', 'Terror / Horror',
    'Contos / Crônicas', 'Filosofia / Sociologia', 'HQ / Mangá'
  ];

  const LANGUAGE_SUGGESTIONS = [
    'Português', 'Inglês', 'Espanhol', 'Francês', 'Italiano', 'Alemão', 'Japonês', 'Coreano'
  ];

  const COLOR_PRESETS = [
    { hex: '#7f1d1d', name: 'Bordô Escuro' },
    { hex: '#b91c1c', name: 'Vermelho Carmesim' },
    { hex: '#dc2626', name: 'Vermelho Vivo' },
    { hex: '#e11d48', name: 'Rosa Coral' },
    { hex: '#db2777', name: 'Magenta' },
    { hex: '#ea580c', name: 'Laranja Queimado' },
    { hex: '#b45309', name: 'Bronze' },
    { hex: '#c9a227', name: 'Dourado Antigo' },
    { hex: '#eab308', name: 'Amarelo' },
    { hex: '#ca8a04', name: 'Ocre' },
    { hex: '#4d7c0f', name: 'Verde Musgo' },
    { hex: '#15803d', name: 'Verde Floresta' },
    { hex: '#10b981', name: 'Verde Esmeralda' },
    { hex: '#0d9488', name: 'Verde Petróleo' },
    { hex: '#0284c7', name: 'Azul Turquesa' },
    { hex: '#1d4ed8', name: 'Azul Marinho' },
    { hex: '#4f46e5', name: 'Índigo' },
    { hex: '#7c3aed', name: 'Roxo Violeta' },
    { hex: '#78350f', name: 'Marrom Café' },
    { hex: '#1e293b', name: 'Preto / Grafite' },
    { hex: '#64748b', name: 'Cinza Ardósia' },
    { hex: '#e7dcc8', name: 'Marfim / Creme' }
  ];

  const COLOR_FAMILIES = [
    { id: 'red', label: 'Vermelho / Bordô', swatch: '#881337', order: 1 },
    { id: 'orange', label: 'Laranja / Bronze', swatch: '#b45309', order: 2 },
    { id: 'yellow', label: 'Amarelo / Dourado', swatch: '#c9a227', order: 3 },
    { id: 'green', label: 'Verde / Musgo', swatch: '#3f6212', order: 4 },
    { id: 'blue', label: 'Azul', swatch: '#1d4ed8', order: 5 },
    { id: 'purple', label: 'Roxo / Índigo', swatch: '#6d28d9', order: 6 },
    { id: 'pink', label: 'Rosa / Magenta', swatch: '#be185d', order: 7 },
    { id: 'brown', label: 'Marrom / Terra', swatch: '#78350f', order: 8 },
    { id: 'dark', label: 'Preto / Cinza', swatch: '#334155', order: 9 },
    { id: 'light', label: 'Marfim / Branco', swatch: '#e7dcc8', order: 10 }
  ];

  const GOAL_DURATION_TYPES = [
    { id: 'recurring_annual', label: 'Anual recorrente', shortLabel: 'Recorrente anual', recurring: true },
    { id: 'recurring_monthly', label: 'Mensal recorrente', shortLabel: 'Recorrente mensal', recurring: true },
    { id: 'recurring_semestral', label: 'Semestral recorrente', shortLabel: 'Recorrente semestral', recurring: true },
    { id: 'specific_dates', label: 'Prazo específico', shortLabel: 'Prazo específico', recurring: false },
    { id: 'duration_count', label: 'Duração em dias ou meses', shortLabel: 'Duração personalizada', recurring: false },
    { id: 'continuous', label: 'Sem prazo', shortLabel: 'Sem prazo', recurring: false }
  ];

  const READING_MODES = [
    { id: 'individual', label: 'Individual' },
    { id: 'shared', label: 'Leitura conjunta' }
  ];

  function normalizePartnerEntry(item) {
    if (typeof item === 'string') {
      const name = item.trim();
      const looksLikeClub = /clube|grupo|leitura|book\s*club/i.test(name);
      return {
        id: 'prt_' + name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
        name,
        type: looksLikeClub ? 'club' : 'person',
        notes: ''
      };
    }
    const name = String((item && item.name) || '').trim();
    return {
      id: (item && item.id) || ('prt_' + name.toLowerCase().replace(/[^a-z0-9]/g, '_')),
      name,
      type: item && item.type === 'club' ? 'club' : 'person',
      notes: String((item && item.notes) || '').trim()
    };
  }

  function getPartnerObjects(readingPartners, books, seriesMeta) {
    const map = new Map();
    (readingPartners || []).forEach(raw => {
      const p = normalizePartnerEntry(raw);
      if (!p.name) return;
      map.set(p.name.toLowerCase(), p);
    });
    const extraNames = [
      ...(books || []).flatMap(b => b.readingPartners || []),
      ...Object.values(seriesMeta || {}).flatMap(m => (m && m.readingPartners) || [])
    ];
    extraNames.forEach(n => {
      const clean = String(n || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, normalizePartnerEntry(clean));
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  function getPartnerNames(readingPartners, books, seriesMeta) {
    return getPartnerObjects(readingPartners, books, seriesMeta).map(p => p.name);
  }

  function formatReadingBadgeText(readingMode, partners, isRead) {
    if (readingMode !== 'shared') return '';
    const list = Array.isArray(partners) ? partners.filter(Boolean) : [];
    if (list.length === 0) return 'Leitura Conjunta';
    if (list.length === 1) return `${isRead ? 'Lida com' : 'Com'} ${list[0]}`;
    return `Conjunta • ${list.length} pessoas`;
  }

  function addDurationToDate(startStr, value, unit) {
    const base = startStr ? new Date(startStr + 'T12:00:00') : new Date();
    if (Number.isNaN(base.getTime())) return '';
    const n = Math.max(1, Number(value) || 1);
    const end = new Date(base.getTime());
    if (unit === 'months') {
      end.setMonth(end.getMonth() + n);
    } else {
      end.setDate(end.getDate() + n);
    }
    const y = end.getFullYear();
    const m = String(end.getMonth() + 1).padStart(2, '0');
    const d = String(end.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getStatusMeta(statusId) {
    return STATUS_OPTIONS.find(s => s.id === statusId) || STATUS_OPTIONS[0];
  }

  function getFormatMeta(formatId) {
    const norm = normalizeFormatId(formatId);
    return FORMAT_OPTIONS.find(f => f.id === norm) || FORMAT_OPTIONS[0];
  }

  function getPriorityMeta(priorityId) {
    return WISHLIST_PRIORITIES.find(p => p.id === priorityId) || WISHLIST_PRIORITIES[3];
  }

  function getSomedayPriorityMeta(priorityId) {
    return SOMEDAY_PRIORITIES.find(p => p.id === priorityId) || SOMEDAY_PRIORITIES[3];
  }

  function isSomedayImmediateTbr(book) {
    return Boolean(book && book.status === 'someday' && (book.somedayPriority === 'asap' || book.somedayPriority === 'next_semester'));
  }

  function getAcquisitionSourceMeta(sourceId) {
    if (!sourceId) return null;
    const normalized = sourceId === 'bought' ? 'bought_store' : sourceId;
    return ACQUISITION_SOURCES.find(s => s.id === normalized) || null;
  }

  function getValidAcquisitionSourcesForFormats(formats, currentValue) {
    const list = Array.isArray(formats) ? formats : [];
    const activeGroups = new Set();
    list.forEach(fId => {
      const norm = normalizeFormatId(fId);
      const meta = FORMAT_OPTIONS.find(f => f.id === norm);
      if (meta && (meta.group === 'physical' || meta.group === 'digital' || meta.group === 'audio' || meta.group === 'borrowed')) {
        activeGroups.add(meta.group);
      }
    });

    if (activeGroups.size === 0) {
      return ACQUISITION_SOURCES.filter(s => !s.legacy || s.id === currentValue);
    }

    return ACQUISITION_SOURCES.filter(s => {
      if (s.legacy && s.id !== currentValue) return false;
      return (s.groups || []).some(g => activeGroups.has(g));
    });
  }

  function getArrivalConditionMeta(condId) {
    return ARRIVAL_CONDITIONS.find(c => c.id === condId) || null;
  }

  function getSeriesReleaseMeta(statusId) {
    return SERIES_RELEASE_STATUSES.find(s => s.id === statusId) || SERIES_RELEASE_STATUSES[0];
  }

  function normalizeSeriesReadingStatus(statusId) {
    const clean = String(statusId || '').trim();
    return SERIES_READING_STATUSES.some(s => s.id === clean) ? clean : '';
  }

  function resolveSeriesReadingStatus(meta, readCount, totalDenominator) {
    const m = meta || {};
    const explicit = normalizeSeriesReadingStatus(m.readingStatus);
    if (explicit) return explicit;
    if (m.abandoned) return 'abandoned';
    const read = Number(readCount) || 0;
    const total = Number(totalDenominator) || 0;
    if (read <= 0) return 'not_started';
    if (total > 0 && read >= total) return 'completed';
    return 'in_progress';
  }

  function getSeriesReadingStatusMeta(statusId) {
    return SERIES_READING_STATUSES.find(s => s.id === statusId) || SERIES_READING_STATUSES[0];
  }

  function isFormer() {
    return false;
  }

  function isOwned(book) {
    return book.status !== 'wishlist' && book.status !== 'someday' && !isFormer(book);
  }

  function hasFormatGroup(book, group) {
    const formats = Array.isArray(book && book.formats ? book.formats : book)
      ? (book && book.formats ? book.formats : book)
      : [];
    return formats.some(fId => {
      const norm = normalizeFormatId(fId);
      const meta = FORMAT_OPTIONS.find(f => f.id === norm);
      return meta && meta.group === group;
    });
  }

  function isPhysicalBook(book) {
    return isOwned(book) && hasFormatGroup(book, 'physical');
  }

  function isDigitalAudioBook(book) {
    return isOwned(book) && (hasFormatGroup(book, 'digital') || hasFormatGroup(book, 'audio'));
  }

  function isDigitalOnlyBook(book) {
    return isOwned(book) && !hasFormatGroup(book, 'physical') && (hasFormatGroup(book, 'digital') || hasFormatGroup(book, 'audio'));
  }

  function isBorrowedBook(book) {
    return isOwned(book) && hasFormatGroup(book, 'borrowed');
  }

  function isBorrowedOnlyBook(book) {
    return isOwned(book) && hasFormatGroup(book, 'borrowed') && !hasFormatGroup(book, 'physical') && !hasFormatGroup(book, 'digital') && !hasFormatGroup(book, 'audio');
  }

  // ---- Color utilities (Hex -> RGB -> HSL -> Rainbow Sort & Dominant Color Extractor) ----
  function hexToRgb(hex) {
    const clean = (hex || '#64748b').replace('#', '').trim();
    const full = clean.length === 3
      ? clean.split('').map(c => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return { r: 100, g: 116, b: 139 };
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function rgbToHex(r, g, b) {
    const toHex = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return '#' + toHex(r) + toHex(g) + toHex(b);
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h *= 60;
    }
    return { h, s: s * 100, l: l * 100 };
  }

  function hexToHsl(hex) {
    const { r, g, b } = hexToRgb(hex);
    return rgbToHsl(r, g, b);
  }

  function getContrastText(hex) {
    const { r, g, b } = hexToRgb(hex);
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 158 ? '#1c1917' : '#fafaf9';
  }

  function getRainbowSortScore(hex) {
    const { h, s, l } = hexToHsl(hex);
    // 1. Brancos, cremes e tons muito claros agrupados no início
    if (l >= 80 && s < 42) return -100 + (100 - l);
    if (s < 14 && l > 60) return -80 + (100 - l);
    // 2. Apenas preto e cinzas puros no final
    if ((s < 14 && l <= 60) || (l < 12 && s < 18)) return 420 + (100 - l);
    // 3. Cores (incluindo tons escuros como verde-musgo, mogno e azul-marinho)
    //    integradas na própria família de cor em degradê suave claro → escuro
    const adjustedH = h >= 345 ? h - 345 : h + 15;
    const bucket = Math.floor(adjustedH / 22);
    return bucket * 25 + (100 - l) * 0.22;
  }

  function getColorFamily(hex) {
    const { h, s, l } = hexToHsl(hex);
    if (l >= 83 && s < 35) return 'light';
    if (l <= 20 && s < 30) return 'dark';
    if (s < 15) return l > 65 ? 'light' : 'dark';
    if (h >= 15 && h <= 42 && l < 36) return 'brown';
    if (h < 14 || h >= 350) return 'red';
    if (h >= 14 && h < 40) return 'orange';
    if (h >= 40 && h < 66) return 'yellow';
    if (h >= 66 && h < 168) return 'green';
    if (h >= 168 && h < 248) return 'blue';
    if (h >= 248 && h < 312) return 'purple';
    return 'pink';
  }

  function getColorFamilyMeta(familyId) {
    return COLOR_FAMILIES.find(c => c.id === familyId) || COLOR_FAMILIES[8];
  }

  // Extract dominant color from an Image element or URL/DataURL via Canvas API
  function extractDominantColorFromImage(imageSrc) {
    return new Promise((resolve, reject) => {
      if (!imageSrc) return reject(new Error('Sem imagem'));
      const img = new Image();
      if (!imageSrc.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        try {
          const size = 48;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, size, size);
          const pixels = ctx.getImageData(0, 0, size, size).data;

          // Quantize colors into 24-step buckets, favoring saturated non-extreme tones like Color Thief
          const buckets = new Map();
          const allBuckets = new Map();

          for (let i = 0; i < pixels.length; i += 4) {
            const a = pixels[i + 3];
            if (a < 180) continue;
            const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
            const qr = Math.round(r / 24) * 24;
            const qg = Math.round(g / 24) * 24;
            const qb = Math.round(b / 24) * 24;
            const key = `${qr},${qg},${qb}`;

            const curAll = allBuckets.get(key) || { r: 0, g: 0, b: 0, count: 0, score: 0 };
            curAll.r += r; curAll.g += g; curAll.b += b; curAll.count += 1; curAll.score += 1;
            allBuckets.set(key, curAll);

            const hsl = rgbToHsl(r, g, b);
            // Skip near-white and near-black washout when better chromatic colors exist
            if (hsl.l > 92 || hsl.l < 8) continue;
            const weight = 1 + (hsl.s / 100) * 1.8;
            const cur = buckets.get(key) || { r: 0, g: 0, b: 0, count: 0, score: 0 };
            cur.r += r; cur.g += g; cur.b += b; cur.count += 1; cur.score += weight;
            buckets.set(key, cur);
          }

          const source = buckets.size > 0 ? buckets : allBuckets;
          let best = null;
          source.forEach(entry => {
            if (!best || entry.score > best.score) best = entry;
          });
          if (!best || best.count === 0) return reject(new Error('Não foi possível analisar pixels'));
          resolve(rgbToHex(best.r / best.count, best.g / best.count, best.b / best.count));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Falha ao carregar imagem para extração de cor'));
      img.src = imageSrc;
    });
  }

  // ---- Duplicate Detection (Fuzzy title similarity) ----
  function normalizeForSearch(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stripEditionNoise(rawTitle) {
    return String(rawTitle || '')
      .replace(/\s*\((?:edi[cç][aã]o[^)]*|capa\s+(?:dura|comum)|box|colecionador|ilustrad[ao]|comentad[ao]|vers[aã]o[^)]*|kindle|ebook)\)/gi, '')
      .replace(/\s*[-–—:]\s*(?:edi[cç][aã]o\s+(?:especial|limitada|de\s+colecionador|ilustrada|comentada|definitiva|de\s+luxo)|capa\s+(?:dura|comum))$/gi, '')
      .trim();
  }

  function stripLeadingArticle(normStr) {
    return String(normStr || '').replace(/^(?:o|a|os|as|um|uma|uns|umas|the|an)\s+/i, '').trim();
  }

  function extractTitleNumerals(normStr) {
    const tokens = String(normStr || '').split(' ').filter(Boolean);
    return tokens.filter(t => /^\d+$/.test(t) || /^(?:ii|iii|iv|vi|vii|viii|ix|xi|xii)$/.test(t));
  }

  function levenshteinDistance(a, b) {
    if (a === b) return 0;
    const la = a.length;
    const lb = b.length;
    if (la === 0) return lb;
    if (lb === 0) return la;
    let prev = new Array(lb + 1);
    let curr = new Array(lb + 1);
    for (let j = 0; j <= lb; j++) prev[j] = j;
    for (let i = 1; i <= la; i++) {
      curr[0] = i;
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      const tmp = prev;
      prev = curr;
      curr = tmp;
    }
    return prev[lb];
  }

  function findPotentialDuplicates(title, allBooks, excludeBookId) {
    const clean = normalizeForSearch(title);
    if (clean.length < 3) return [];
    const core = normalizeForSearch(stripEditionNoise(title)) || clean;
    const coreNoArt = stripLeadingArticle(core);
    const nums = extractTitleNumerals(core).join('|');

    return allBooks.filter(b => {
      if (excludeBookId && b.id === excludeBookId) return false;
      if (isFormer(b)) return false;
      const other = normalizeForSearch(b.title);
      if (!other) return false;
      const otherCore = normalizeForSearch(stripEditionNoise(b.title)) || other;
      const otherNoArt = stripLeadingArticle(otherCore);

      // Se um título possui numeração/volume diferente (ex.: "Duna" vs "Duna 2"), nunca é duplicado
      const otherNums = extractTitleNumerals(otherCore).join('|');
      if (nums !== otherNums) return false;

      // 1. Correspondência exata (ou diferindo apenas por rótulo de edição como "(Edição Especial)")
      if (other === clean || otherCore === core) return true;

      // 2. Diferindo apenas por artigo inicial (ex.: "Hobbit" vs "O Hobbit", "Empregada" vs "A Empregada")
      if (coreNoArt.length >= 4 && coreNoArt === otherNoArt) return true;

      // 3. Pequeno erro de digitação (somente se tamanhos forem muito próximos, evitando falsos positivos em sequências de sagas)
      const maxLen = Math.max(coreNoArt.length, otherNoArt.length);
      const minLen = Math.min(coreNoArt.length, otherNoArt.length);
      if (minLen >= 6 && (minLen / maxLen) >= 0.85) {
        const maxEdits = Math.min(2, Math.floor(maxLen * 0.14));
        if (maxEdits >= 1 && levenshteinDistance(coreNoArt, otherNoArt) <= maxEdits) {
          return true;
        }
      }

      return false;
    });
  }

  // ---- Stale Books (Encalhados) ----
  function getMonthsSince(dateStr) {
    if (!dateStr) return 0;
    const d = new Date(dateStr + 'T12:00:00');
    if (Number.isNaN(d.getTime())) return 0;
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    if (diffMs <= 0) return 0;
    return diffMs / (1000 * 60 * 60 * 24 * 30.4375);
  }

  function isBookStale(book, thresholdMonths) {
    if (book.status !== 'unread') return false;
    if (!book.acquisitionDate) return false;
    return getMonthsSince(book.acquisitionDate) >= (thresholdMonths || 12);
  }

  function formatTimeStale(dateStr) {
    const months = Math.floor(getMonthsSince(dateStr));
    if (months < 1) return 'menos de 1 mês';
    const years = Math.floor(months / 12);
    const rem = months % 12;
    if (years === 0) return `${rem} ${rem === 1 ? 'mês' : 'meses'}`;
    if (rem === 0) return `${years} ${years === 1 ? 'ano' : 'anos'}`;
    return `${years} ${years === 1 ? 'ano' : 'anos'} e ${rem} ${rem === 1 ? 'mês' : 'meses'}`;
  }

  function getDaysUntil(dateStr) {
    if (!dateStr) return null;
    const target = new Date(dateStr + 'T12:00:00');
    if (Number.isNaN(target.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }

  // ---- Canonical Series Key (ignora acentos, maiúsculas, pontuação, espaços invisíveis e artigos/prefixos iniciais) ----
  function cleanSeriesDisplayName(name) {
    return String(name || '')
      .normalize('NFC')
      .replace(/[\u00A0\u200B-\u200D\uFEFF]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeSeriesKey(name) {
    let s = String(name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u00A0\u200B-\u200D\uFEFF]/g, ' ')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const withoutPrefix = s.replace(/^(?:serie|saga|trilogia|duologia|colecao)\s+/, '').trim();
    if (withoutPrefix.length >= 4) s = withoutPrefix;
    const withoutArt = s.replace(/^(?:o|a|os|as|the)\s+/, '').trim();
    if (withoutArt.length >= 4) s = withoutArt;
    return s;
  }

  function getSeriesMetaForKey(metaMap, keyOrName) {
    const map = metaMap || {};
    const canon = normalizeSeriesKey(keyOrName);
    if (!canon) return {};
    let merged = {};
    Object.keys(map).forEach(k => {
      if (k === canon || normalizeSeriesKey(k) === canon) {
        merged = { ...merged, ...(map[k] || {}) };
      }
    });
    if (map[canon]) merged = { ...merged, ...map[canon] };
    return merged;
  }

  function scoreSeriesDisplayName(name) {
    const clean = cleanSeriesDisplayName(name);
    const hasAccents = /[^\u0000-\u007f]/.test(clean) ? 20 : 0;
    const hasUpper = /[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(clean) ? 10 : 0;
    return hasAccents + hasUpper + Math.min(clean.length, 40) * 0.1;
  }

  // ---- Smart Raffle Eligibility (Mandatory Series Prerequisite Rule) ----
  function evaluateRaffleEligibility(allBooks, options) {
    const opts = options || {};
    const source = opts.source || 'unread'; // 'unread' | 'someday' | 'unread_and_someday' | 'custom_shelf'
    const unreadBooks = allBooks.filter(b => b.status === 'unread');
    const candidateBooks = allBooks.filter(b => {
      if (isFormer(b)) return false;
      if (source === 'someday') return b.status === 'someday';
      if (source === 'unread_and_someday') return b.status === 'unread' || b.status === 'someday';
      if (source === 'custom_shelf') return b.status !== 'read' && b.status !== 'abandoned';
      return b.status === 'unread';
    });
    const eligible = [];
    const excluded = [];

    const seriesMap = new Map();
    allBooks.filter(b => !isFormer(b)).forEach(b => {
      if (b.seriesName && b.seriesName.trim() && b.seriesType !== 'standalone') {
        const key = normalizeSeriesKey(b.seriesName);
        if (!key) return;
        if (!seriesMap.has(key)) seriesMap.set(key, []);
        seriesMap.get(key).push(b);
      }
    });

    candidateBooks.forEach(book => {
      const hasSeries = book.seriesName && book.seriesName.trim() && book.seriesType !== 'standalone';
      const vol = Number(book.volumeNumber) || 0;
      const isMainIntegerVol = vol > 1 && Number.isInteger(vol);

      if (hasSeries && vol > 1) {
        const key = normalizeSeriesKey(book.seriesName);
        const siblings = seriesMap.get(key) || [];
        const missingOrUnreadVols = [];

        const maxPrev = Math.min(200, isMainIntegerVol ? vol - 1 : Math.floor(vol));
        for (let prevVol = 1; prevVol <= maxPrev; prevVol++) {
          const prevBook = siblings.find(s => Number(s.volumeNumber) === prevVol);
          if (!prevBook || prevBook.status !== 'read') {
            missingOrUnreadVols.push({
              volume: prevVol,
              title: prevBook ? prevBook.title : `Vol. ${prevVol}`,
              status: prevBook ? getStatusMeta(prevBook.status).shortLabel : 'Não está na biblioteca'
            });
          }
        }

        if (missingOrUnreadVols.length > 0) {
          excluded.push({
            book,
            reason: missingOrUnreadVols
              .map(m => `Vol. ${m.volume} (${m.title}) — ${m.status}`)
              .join('; ')
          });
          return;
        }
      }

      eligible.push(book);
    });

    return { unreadBooks, candidateBooks, eligible, excluded };
  }

  // ---- Series, Universes & Authors Grouping ----
  function groupSeries(allBooks, seriesMetaMap, orderMode) {
    const metaMap = seriesMetaMap || {};
    const mode = orderMode || 'reading'; // 'reading' | 'publication' | 'recommended'
    const map = new Map();

    allBooks.filter(b => !isFormer(b)).forEach(b => {
      if (!b.seriesName || !b.seriesName.trim() || b.seriesType === 'standalone') return;
      const cleanName = cleanSeriesDisplayName(b.seriesName);
      const key = normalizeSeriesKey(cleanName);
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: cleanName,
          type: b.seriesType || 'saga',
          author: b.author,
          genre: b.genre,
          universe: b.universe || '',
          totalVolumes: Number(b.seriesTotalVolumes) || 0,
          books: []
        });
      }
      const entry = map.get(key);
      entry.books.push(b);
      if (scoreSeriesDisplayName(cleanName) > scoreSeriesDisplayName(entry.name)) {
        entry.name = cleanName;
      }
      if (Number(b.seriesTotalVolumes) > entry.totalVolumes) {
        entry.totalVolumes = Number(b.seriesTotalVolumes);
      }
      if (b.universe && !entry.universe) entry.universe = b.universe;
      if (b.seriesType && b.seriesType !== 'standalone') entry.type = b.seriesType;
    });

    // Inclui sagas criadas manualmente que ainda não têm volumes cadastrados
    Object.entries(metaMap).forEach(([rawKey, rawMeta]) => {
      if (!rawMeta || !rawMeta.createdManually || !rawMeta.displayName) return;
      const cleanName = cleanSeriesDisplayName(rawMeta.displayName);
      const key = normalizeSeriesKey(cleanName || rawKey);
      if (!key || map.has(key)) return;
      map.set(key, {
        key,
        name: cleanName,
        type: rawMeta.type && rawMeta.type !== 'standalone' ? rawMeta.type : 'saga',
        author: rawMeta.author || '',
        genre: rawMeta.genre || '',
        universe: rawMeta.universe || '',
        totalVolumes: Number(rawMeta.totalVolumes) || 0,
        books: []
      });
    });

    function getOrderValue(book, modeName) {
      if (modeName === 'publication') {
        if (book.publicationOrder !== null && book.publicationOrder !== undefined && book.publicationOrder !== '') {
          return Number(book.publicationOrder);
        }
        return Number(book.year) || Number(book.volumeNumber) || 999;
      }
      if (modeName === 'recommended') {
        if (book.recommendedOrder !== null && book.recommendedOrder !== undefined && book.recommendedOrder !== '') {
          return Number(book.recommendedOrder);
        }
      }
      if (book.readingOrder !== null && book.readingOrder !== undefined && book.readingOrder !== '') {
        return Number(book.readingOrder);
      }
      return Number(book.volumeNumber) || 999;
    }

    // Pré-indexa seriesMeta por chave canônica em O(M) em vez de varrer para cada saga
    const metaByCanon = new Map();
    Object.entries(metaMap).forEach(([rawKey, rawMeta]) => {
      if (!rawMeta || typeof rawMeta !== 'object') return;
      const ck = normalizeSeriesKey(rawKey);
      if (!ck) return;
      if (!metaByCanon.has(ck)) metaByCanon.set(ck, { ...rawMeta });
      else metaByCanon.set(ck, { ...metaByCanon.get(ck), ...rawMeta });
    });

    const result = [];
    map.forEach(entry => {
      const meta = { releaseStatus: 'completed', nextVolumeYear: '', abandoned: false, ...(metaByCanon.get(entry.key) || {}) };
      if (meta.displayName) entry.name = cleanSeriesDisplayName(meta.displayName);
      if (meta.type && meta.type !== 'standalone') entry.type = meta.type;
      if (meta.universe !== undefined && meta.universe !== '') entry.universe = meta.universe;

      const mainVols = entry.books.filter(b => {
        const v = Number(b.volumeNumber);
        return Number.isInteger(v) && v >= 1 && v <= 200;
      });
      const maxMainVol = mainVols.reduce((acc, b) => Math.max(acc, Number(b.volumeNumber) || 0), 0);
      const typeDefault = (SERIES_TYPES.find(t => t.id === entry.type) || {}).defaultTotal || 0;
      const metaTotalRaw = meta.totalVolumes !== undefined && meta.totalVolumes !== null && Number(meta.totalVolumes) > 0
        ? Number(meta.totalVolumes)
        : 0;
      const metaTotal = metaTotalRaw <= 200 ? metaTotalRaw : 0;
      const entryTotalRaw = Number(entry.totalVolumes) || 0;
      const entryTotal = entryTotalRaw <= 200 ? entryTotalRaw : 0;
      const expectedTotal = Math.min(
        200,
        metaTotal > 0
          ? Math.max(metaTotal, maxMainVol)
          : Math.max(entryTotal, typeDefault, maxMainVol, entry.books.length)
      );

      // Build combined slots: existing books (including decimal extras like 0.5 / 1.5) + missing integer main volumes
      const slots = [];
      const existingMainVolSet = new Set();
      entry.books.forEach(b => {
        const vol = b.volumeNumber !== null && b.volumeNumber !== undefined ? Number(b.volumeNumber) : null;
        if (vol !== null && Number.isInteger(vol) && vol >= 1) existingMainVolSet.add(vol);
        const isExtra = Boolean(b.isSeriesExtra) || (vol !== null && !Number.isInteger(vol));
        slots.push({
          volume: vol,
          orderVal: getOrderValue(b, mode),
          isExtra,
          extraLabel: b.extraLabel || (isExtra ? 'Extra / Novela' : ''),
          book: b,
          state: b.status === 'wishlist' ? 'wishlist' : (b.status === 'someday' ? 'someday' : 'owned')
        });
      });

      for (let v = 1; v <= expectedTotal; v++) {
        if (!existingMainVolSet.has(v)) {
          slots.push({
            volume: v,
            orderVal: v,
            isExtra: false,
            extraLabel: '',
            book: null,
            state: 'missing'
          });
        }
      }

      slots.sort((a, b) => a.orderVal - b.orderVal || (a.volume || 999) - (b.volume || 999));

      // Main counts & extras counts
      const ownedMainCount = mainVols.filter(isOwned).length;
      const ownedTotalCount = entry.books.filter(isOwned).length;
      const readTotalCount = entry.books.filter(b => b.status === 'read').length;
      const extrasCount = entry.books.filter(b => Boolean(b.isSeriesExtra) || (b.volumeNumber && !Number.isInteger(Number(b.volumeNumber)))).length;
      const totalDenominator = Math.max(expectedTotal, entry.books.length);
      const missingCount = Math.max(0, expectedTotal - ownedMainCount);
      const readingStatus = resolveSeriesReadingStatus(meta, readTotalCount, totalDenominator);
      const isAbandoned = readingStatus === 'abandoned';

      result.push({
        ...entry,
        expectedTotal,
        totalDenominator,
        ownedCount: ownedTotalCount,
        ownedMainCount,
        readCount: readTotalCount,
        extrasCount,
        missingCount,
        releaseStatus: meta.releaseStatus || 'completed',
        nextVolumeYear: meta.nextVolumeYear || '',
        readingStatus,
        abandoned: isAbandoned,
        ownedPct: expectedTotal > 0 ? Math.min(100, Math.round((ownedMainCount / expectedTotal) * 100)) : 0,
        readPct: totalDenominator > 0 ? Math.min(100, Math.round((readTotalCount / totalDenominator) * 100)) : 0,
        slots
      });
    });

    return result.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  function groupUniverses(allBooks) {
    const map = new Map();
    allBooks.filter(b => !isFormer(b) && b.universe && b.universe.trim()).forEach(b => {
      const key = b.universe.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, { key, name: b.universe.trim(), books: [], seriesSet: new Set() });
      }
      const entry = map.get(key);
      entry.books.push(b);
      if (b.seriesName) entry.seriesSet.add(b.seriesName);
    });
    return [...map.values()].map(u => ({
      ...u,
      series: [...u.seriesSet],
      ownedCount: u.books.filter(isOwned).length,
      readCount: u.books.filter(b => b.status === 'read').length
    })).sort((a, b) => b.books.length - a.books.length || a.name.localeCompare(b.name, 'pt-BR'));
  }

  function getRegisteredAuthors(allBooks, authorsMeta) {
    const meta = authorsMeta || {};
    const map = new Map();

    // Primeiro todos os autores cadastrados explicitamente na aba de Autores
    Object.entries(meta).forEach(([k, prof]) => {
      if (!prof || !prof.name) return;
      const key = prof.name.trim().toLowerCase();
      map.set(key, {
        key,
        name: prof.name.trim(),
        country: prof.country || '',
        origin: (prof.country || '').toLowerCase() === 'brasil' ? 'national' : 'international',
        favorite: Boolean(prof.favorite)
      });
    });

    // Depois autores presentes em livros já cadastrados
    (allBooks || []).forEach(b => {
      if (!b.author || !b.author.trim()) return;
      const name = b.author.trim();
      const key = name.toLowerCase();
      if (!map.has(key)) {
        const country = b.country || (b.origin === 'national' ? 'Brasil' : '');
        map.set(key, {
          key,
          name,
          country,
          origin: b.origin || (country.toLowerCase() === 'brasil' ? 'national' : 'international'),
          favorite: false
        });
      } else if (!map.get(key).country && b.country) {
        map.get(key).country = b.country;
      }
    });

    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  function stripLeadingArticle(title) {
    const cleaned = (title || '').trim();
    const stripped = cleaned.replace(/^(o|a|os|as|um|uma|uns|umas|the|an|el|la|los|las)\s+/i, '').trim();
    return stripped || cleaned;
  }

  function getAlphabetLetter(str) {
    const norm = (str || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
    const m = norm.match(/[A-Z]/);
    return m ? m[0] : null;
  }

  function groupAuthors(allBooks) {
    const owned = allBooks.filter(isOwned);
    const map = new Map();
    owned.forEach(b => {
      const name = (b.author || 'Autor desconhecido').trim();
      const key = name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          key,
          name,
          country: b.country || (b.origin === 'national' ? 'Brasil' : ''),
          origin: b.origin,
          books: []
        });
      }
      map.get(key).books.push(b);
    });

    return [...map.values()].map(a => {
      const total = a.books.length;
      const read = a.books.filter(b => b.status === 'read').length;
      const unread = total - read;
      const rated = a.books.filter(b => Number(b.rating) > 0);
      const avgRating = rated.length > 0
        ? rated.reduce((s, b) => s + Number(b.rating), 0) / rated.length
        : 0;
      const pages = a.books.reduce((s, b) => s + (Number(b.pages) || 0), 0);
      return {
        ...a,
        total,
        read,
        unread,
        readPct: total > 0 ? Math.round((read / total) * 100) : 0,
        avgRating,
        pages
      };
    }).sort((a, b) => b.total - a.total || b.read - a.read || a.name.localeCompare(b.name, 'pt-BR'));
  }

  // ---- Formatting Helpers ----
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatDateBR(dateStr) {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function formatCurrencyBRL(value) {
    const n = Number(value);
    if (!n || Number.isNaN(n)) return '—';
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function formatRating(rating) {
    const r = Number(rating) || 0;
    if (!r) return '—';
    return r.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(r) ? 0 : 1, maximumFractionDigits: 1 });
  }

  function renderStarsHtml(rating, size) {
    const r = Number(rating) || 0;
    const s = size || 14;
    const ic = window.LibApp.Icons.icon;
    if (!r) return '<span class="text-muted">Sem avaliação</span>';
    let html = '<span class="stars-display" style="color:#c9a227;display:inline-flex;align-items:center;gap:2px">';
    for (let i = 1; i <= 5; i++) {
      if (r >= i) html += ic('starFilled', s);
      else if (r >= i - 0.5) html += ic('starHalf', s);
      else html += ic('star', s);
    }
    html += ` <strong style="color:var(--text-primary);margin-left:4px">${formatRating(r)}/5</strong></span>`;
    return html;
  }

  function generateId(prefix) {
    return (prefix || 'bk_') + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  // ---- CSV & JSON Export/Import ----
  function exportToJSON(books, extras) {
    return JSON.stringify({
      app: 'Bibliontheca - Gerenciador de Biblioteca Pessoal',
      schemaVersion: 3,
      exportedAt: new Date().toISOString(),
      totalBooks: books.length,
      books,
      seriesMeta: (extras && extras.seriesMeta) || {},
      collections: (extras && extras.collections) || [],
      upcomingReleases: (extras && extras.upcomingReleases) || [],
      authorsMeta: (extras && extras.authorsMeta) || {},
      goals: (extras && extras.goals) || [],
      challenges: (extras && extras.challenges) || {},
      challengeBank: (extras && extras.challengeBank) || { customItems: [], accepted: [] },
      readingPartners: (extras && extras.readingPartners) || []
    }, null, 2);
  }

  const CSV_COLUMNS = [
    'id', 'title', 'author', 'publisher', 'year', 'isbn', 'amazonUrl', 'synopsis', 'status',
    'formats', 'customFormat', 'location', 'audioDuration', 'pages',
    'spineColor', 'coverUrl', 'genre', 'tags', 'language', 'origin', 'country',
    'seriesType', 'seriesName', 'volumeNumber', 'seriesTotalVolumes',
    'readingOrder', 'publicationOrder', 'recommendedOrder', 'isSeriesExtra', 'extraLabel',
    'universe', 'collections',
    'acquisitionDate', 'acquisitionSource', 'acquisitionSourceOther', 'giftFrom', 'tradeDetails',
    'arrivalCondition', 'price', 'purchaseLocation',
    'readDate', 'readingMode', 'readingPartners', 'specialEdition', 'favorite', 'rating',
    'loanedTo', 'loanedDate', 'borrowedFrom', 'wishlistPriority', 'wishlistDesiredFormat',
    'forDeclutter', 'declutterType', 'declutterPrice', 'declutterReservedTrade',
    'notes'
  ];

  function csvEscape(val) {
    const s = val === null || val === undefined ? '' : String(val);
    if (s.includes('"') || s.includes(',') || s.includes('\n') || s.includes(';')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function exportToCSV(books) {
    const header = CSV_COLUMNS.join(',');
    const rows = books.map(b => CSV_COLUMNS.map(col => {
      let val = b[col];
      if (Array.isArray(val)) val = val.join('|');
      if (typeof val === 'boolean') val = val ? 'true' : 'false';
      return csvEscape(val);
    }).join(','));
    return '\uFEFF' + [header, ...rows].join('\r\n');
  }

  function parseCSVRows(rawText) {
    const text = String(rawText || '').replace(/^\uFEFF/, '');
    if (!text.trim()) return [];
    // Detecta delimitador na primeira linha fora de aspas (vírgula ou ponto e vírgula)
    let firstHeader = '';
    let inQ = false;
    for (let i = 0; i < Math.min(text.length, 4000); i++) {
      const c = text[i];
      if (c === '"') inQ = !inQ;
      else if ((c === '\n' || c === '\r') && !inQ) break;
      else if (!inQ) firstHeader += c;
    }
    const delim = (firstHeader.match(/;/g) || []).length > (firstHeader.match(/,/g) || []).length ? ';' : ',';

    const rows = [];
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
          if (row.some(c => c.trim() !== '')) rows.push(row);
          row = [];
          field = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(field);
          if (row.some(c => c.trim() !== '')) rows.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      if (row.some(c => c.trim() !== '')) rows.push(row);
    }
    return rows;
  }

  function importFromCSV(csvText) {
    const matrix = parseCSVRows(csvText);
    if (matrix.length < 2) throw new Error('Arquivo CSV vazio ou inválido.');
    const headers = matrix[0].map(h => h.trim());
    const books = [];

    for (let i = 1; i < matrix.length; i++) {
      const cols = matrix[i];
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = cols[idx] !== undefined ? cols[idx] : ''; });
      if (!obj.title || !obj.title.trim()) continue;
      books.push(normalizeBook({
        ...obj,
        id: obj.id || generateId(),
        formats: obj.formats ? obj.formats.split('|').filter(Boolean) : ['physical'],
        tags: obj.tags ? obj.tags.split('|').filter(Boolean) : [],
        collections: obj.collections ? obj.collections.split('|').filter(Boolean) : [],
        readingPartners: obj.readingPartners ? obj.readingPartners.split('|').filter(Boolean) : [],
        year: obj.year ? Number(obj.year) : null,
        pages: obj.pages ? Number(obj.pages) : null,
        volumeNumber: obj.volumeNumber ? Number(obj.volumeNumber) : null,
        seriesTotalVolumes: obj.seriesTotalVolumes ? Number(obj.seriesTotalVolumes) : null,
        readingOrder: obj.readingOrder ? Number(obj.readingOrder) : null,
        publicationOrder: obj.publicationOrder ? Number(obj.publicationOrder) : null,
        recommendedOrder: obj.recommendedOrder ? Number(obj.recommendedOrder) : null,
        price: obj.price ? Number(obj.price) : null,
        declutterPrice: obj.declutterPrice ? Number(obj.declutterPrice) : null,
        rating: obj.rating ? Number(obj.rating) : 0,
        specialEdition: obj.specialEdition === 'true',
        favorite: obj.favorite === 'true',
        isSeriesExtra: obj.isSeriesExtra === 'true',
        forDeclutter: obj.forDeclutter === 'true',
        declutterReservedTrade: obj.declutterReservedTrade === 'true'
      }));
    }
    return books;
  }

  function parseOptionalNumber(val) {
    if (val === '' || val === null || val === undefined) return null;
    const n = Number(val);
    return Number.isNaN(n) ? null : n;
  }

  function normalizeReadingSession(raw, fallbackFormat) {
    const obj = (raw && typeof raw === 'object') ? raw : {};
    const rawFmt = normalizeFormatId(obj.format);
    const validFmt = ['physical', 'ebook', 'audiobook'].includes(rawFmt)
      ? rawFmt
      : (['physical', 'ebook', 'audiobook'].includes(normalizeFormatId(fallbackFormat)) ? normalizeFormatId(fallbackFormat) : 'physical');
    return {
      id: obj.id || generateId('rs_'),
      startDate: String(obj.startDate || obj.start_date || '').trim(),
      endDate: String(obj.endDate || obj.end_date || '').trim(),
      format: validFmt,
      rating: obj.rating ? Math.round(Math.min(5, Math.max(0, Number(obj.rating))) * 2) / 2 : 0,
      notes: String(obj.notes || '').trim(),
      createdAt: obj.createdAt || obj.created_at || ''
    };
  }

  function sortReadingSessions(list) {
    return [...(list || [])].sort((a, b) => {
      const da = a.endDate || a.startDate || a.createdAt || '';
      const db = b.endDate || b.startDate || b.createdAt || '';
      if (da && db && da !== db) return da.localeCompare(db);
      if (da && !db) return -1;
      if (!da && db) return 1;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });
  }

  function getBookReadingEntries(book) {
    if (!book || isFormer(book)) return [];
    const sessions = Array.isArray(book.readingSessions) ? book.readingSessions : [];
    if (sessions.length > 0) {
      return sortReadingSessions(sessions).map(s => ({
        ...s,
        book,
        isSynthetic: false
      }));
    }
    if (book.status === 'read') {
      const primaryFmt = (Array.isArray(book.formats) && book.formats.find(f => ['physical', 'ebook', 'audiobook'].includes(normalizeFormatId(f)))) || 'physical';
      return [{
        id: `legacy_${book.id}`,
        startDate: '',
        endDate: String(book.readDate || '').trim(),
        format: normalizeFormatId(primaryFmt) || 'physical',
        rating: Number(book.rating) || 0,
        notes: '',
        createdAt: book.createdAt || '',
        book,
        isSynthetic: true
      }];
    }
    return [];
  }

  function isDateStrInRange(dateStr, startDate, endDate) {
    const ref = String(dateStr || '').trim();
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

  function normalizeCustomShelf(raw, idx) {
    const obj = (raw && typeof raw === 'object') ? raw : {};
    return {
      id: obj.id || generateId('shf_'),
      name: String(obj.name || '').trim(),
      description: String(obj.description || '').trim(),
      bookIds: Array.isArray(obj.bookIds)
        ? [...new Set(obj.bookIds.map(String).filter(Boolean))]
        : (Array.isArray(obj.book_ids) ? [...new Set(obj.book_ids.map(String).filter(Boolean))] : []),
      sortOrder: typeof obj.sortOrder === 'number'
        ? obj.sortOrder
        : (typeof obj.sort_order === 'number' ? obj.sort_order : (typeof idx === 'number' ? idx : 0)),
      createdAt: obj.createdAt || obj.created_at || new Date().toISOString()
    };
  }

  function normalizeBook(raw) {
    const vol = parseOptionalNumber(raw.volumeNumber);
    return {
      id: raw.id || generateId(),
      title: (raw.title || '').trim(),
      author: (raw.author || '').trim(),
      publisher: (raw.publisher || '').trim(),
      year: parseOptionalNumber(raw.year),
      isbn: (raw.isbn || '').trim(),
      amazonUrl: (raw.amazonUrl || '').trim(),
      synopsis: (raw.synopsis || '').trim(),
      status: STATUS_OPTIONS.some(s => s.id === raw.status) ? raw.status : 'unread',
      formats: normalizeFormatsList(raw.formats),
      customFormat: (raw.customFormat || '').trim(),
      location: (raw.location || '').trim(),
      audioDuration: (raw.audioDuration || '').trim(),
      audioListened: (raw.audioListened || '').trim(),
      audioNarrator: (raw.audioNarrator || '').trim(),
      audioPlatform: (raw.audioPlatform || '').trim(),
      pages: raw.pages ? Number(raw.pages) : 0,
      coverUrl: (raw.coverUrl || '').trim(),
      spineColor: raw.spineColor || '#92400e',
      genre: (raw.genre || '').trim(),
      tags: Array.isArray(raw.tags)
        ? raw.tags.map(t => String(t).trim()).filter(Boolean)
        : (typeof raw.tags === 'string' ? raw.tags.split(',').map(t => t.trim()).filter(Boolean) : []),
      language: (raw.language || '').trim(),
      origin: (() => {
        if (raw.origin === 'national') return 'national';
        if (raw.origin === 'international') return 'international';
        const c = (raw.country || '').trim();
        if (!c) return '';
        return c.toLowerCase() === 'brasil' ? 'national' : 'international';
      })(),
      country: (raw.country || '').trim(),
      seriesType: SERIES_TYPES.some(t => t.id === raw.seriesType) ? raw.seriesType : 'standalone',
      seriesName: cleanSeriesDisplayName(raw.seriesName || ''),
      volumeNumber: vol,
      seriesTotalVolumes: parseOptionalNumber(raw.seriesTotalVolumes),
      readingOrder: parseOptionalNumber(raw.readingOrder),
      publicationOrder: parseOptionalNumber(raw.publicationOrder),
      recommendedOrder: parseOptionalNumber(raw.recommendedOrder),
      isSeriesExtra: Boolean(raw.isSeriesExtra) || (vol !== null && !Number.isInteger(vol)),
      extraLabel: (raw.extraLabel || '').trim(),
      universe: (raw.universe || '').trim(),
      collections: Array.isArray(raw.collections)
        ? raw.collections.map(c => String(c).trim()).filter(Boolean)
        : (typeof raw.collections === 'string' ? raw.collections.split(',').map(c => c.trim()).filter(Boolean) : []),
      acquisitionDate: raw.acquisitionDate || '',
      acquisitionSource: (() => {
        if (!raw.acquisitionSource) return '';
        const src = raw.acquisitionSource === 'bought' ? 'bought_store' : raw.acquisitionSource;
        return ACQUISITION_SOURCES.some(a => a.id === src) ? src : '';
      })(),
      acquisitionSourceOther: (raw.acquisitionSourceOther || '').trim(),
      giftFrom: (raw.giftFrom || '').trim(),
      tradeDetails: (raw.tradeDetails || '').trim(),
      arrivalCondition: (() => {
        const fmts = normalizeFormatsList(raw.formats);
        if (!hasFormatGroup(fmts, 'physical')) return '';
        return ARRIVAL_CONDITIONS.some(c => c.id === raw.arrivalCondition) ? raw.arrivalCondition : '';
      })(),
      price: parseOptionalNumber(raw.price),
      purchaseLocation: (raw.purchaseLocation || '').trim(),
      readDate: raw.readDate || '',
      readingSessions: Array.isArray(raw.readingSessions)
        ? sortReadingSessions(raw.readingSessions.map(s => normalizeReadingSession(s, (normalizeFormatsList(raw.formats)[0] || 'physical'))))
        : [],
      readingMode: raw.readingMode === 'shared' ? 'shared' : 'individual',
      readingPartners: Array.isArray(raw.readingPartners)
        ? raw.readingPartners.map(p => String(p).trim()).filter(Boolean)
        : (typeof raw.readingPartners === 'string' ? raw.readingPartners.split(',').map(p => p.trim()).filter(Boolean) : []),
      specialEdition: Boolean(raw.specialEdition),
      favorite: Boolean(raw.favorite),
      autographed: Boolean(raw.autographed),
      rating: raw.rating ? Math.round(Math.min(5, Math.max(0, Number(raw.rating))) * 2) / 2 : 0,
      loanedTo: (raw.loanedTo || '').trim(),
      loanedDate: raw.loanedDate || '',
      borrowedFrom: (raw.borrowedFrom || '').trim(),
      wishlistPriority: WISHLIST_PRIORITIES.some(p => p.id === raw.wishlistPriority) ? raw.wishlistPriority : 'no_rush',
      wishlistDesiredFormat: normalizeFormatId(raw.wishlistDesiredFormat) || 'physical',
      somedayPriority: SOMEDAY_PRIORITIES.some(p => p.id === raw.somedayPriority) ? raw.somedayPriority : 'someday',
      forDeclutter: Boolean(raw.forDeclutter),
      declutterType: ['sale', 'trade', 'both'].includes(raw.declutterType) ? raw.declutterType : 'sale',
      declutterPrice: parseOptionalNumber(raw.declutterPrice),
      declutterReservedTrade: Boolean(raw.declutterReservedTrade),
      notes: (raw.notes || '').trim(),
      manualOrder: typeof raw.manualOrder === 'number' ? raw.manualOrder : 9999,
      createdAt: raw.createdAt || new Date().toISOString()
    };
  }

  return {
    STATUS_OPTIONS,
    FORMAT_OPTIONS,
    ACQUISITION_SOURCES,
    ARRIVAL_CONDITIONS,
    SERIES_TYPES,
    SERIES_RELEASE_STATUSES,
    SERIES_READING_STATUSES,
    WISHLIST_PRIORITIES,
    SOMEDAY_PRIORITIES,
    GOAL_DURATION_TYPES,
    READING_MODES,
    GENRE_SUGGESTIONS,
    LANGUAGE_SUGGESTIONS,
    COLOR_PRESETS,
    COLOR_FAMILIES,
    normalizePartnerEntry,
    getPartnerObjects,
    getPartnerNames,
    formatReadingBadgeText,
    addDurationToDate,
    getStatusMeta,
    getFormatMeta,
    normalizeFormatId,
    normalizeFormatsList,
    parseDurationToMinutes,
    getPriorityMeta,
    getSomedayPriorityMeta,
    isSomedayImmediateTbr,
    getAcquisitionSourceMeta,
    getValidAcquisitionSourcesForFormats,
    getArrivalConditionMeta,
    getSeriesReleaseMeta,
    normalizeSeriesReadingStatus,
    resolveSeriesReadingStatus,
    getSeriesReadingStatusMeta,
    isFormer,
    isOwned,
    hasFormatGroup,
    isPhysicalBook,
    isDigitalAudioBook,
    isDigitalOnlyBook,
    isBorrowedBook,
    isBorrowedOnlyBook,
    hexToRgb,
    rgbToHex,
    hexToHsl,
    getContrastText,
    getRainbowSortScore,
    getColorFamily,
    getColorFamilyMeta,
    extractDominantColorFromImage,
    normalizeForSearch,
    findPotentialDuplicates,
    getMonthsSince,
    isBookStale,
    formatTimeStale,
    getDaysUntil,
    cleanSeriesDisplayName,
    normalizeSeriesKey,
    getSeriesMetaForKey,
    evaluateRaffleEligibility,
    groupSeries,
    groupUniverses,
    groupAuthors,
    getRegisteredAuthors,
    stripLeadingArticle,
    getAlphabetLetter,
    escapeHtml,
    formatDateBR,
    formatCurrencyBRL,
    formatRating,
    renderStarsHtml,
    generateId,
    exportToJSON,
    exportToCSV,
    importFromCSV,
    normalizeBook,
    normalizeReadingSession,
    sortReadingSessions,
    getBookReadingEntries,
    isDateStrInRange,
    normalizeCustomShelf
  };
})();
