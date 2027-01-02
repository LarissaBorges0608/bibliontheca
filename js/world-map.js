/* ============================================================
   BIBLIOTHECA — Mapa-Múndi Cartográfico Real (d3-geo + topojson-client + world-atlas)
   Projeção geoNaturalEarth1, dados reais countries-110m.json, zoom/pan suave,
   mapeamento completo PT/EN → ISO numérico e painel lateral interativo.
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.WorldMap = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  // Mapeamento completo ISO Numérico (world-atlas/countries-110m.json) -> ISO-2, PT-BR, EN e Aliases
  const ISO_TABLE = [
    ['004', 'AF', 'Afeganistão', 'Afghanistan', []],
    ['008', 'AL', 'Albânia', 'Albania', []],
    ['012', 'DZ', 'Argélia', 'Algeria', []],
    ['024', 'AO', 'Angola', 'Angola', []],
    ['031', 'AZ', 'Azerbaijão', 'Azerbaijan', []],
    ['032', 'AR', 'Argentina', 'Argentina', []],
    ['036', 'AU', 'Austrália', 'Australia', []],
    ['040', 'AT', 'Áustria', 'Austria', []],
    ['044', 'BS', 'Bahamas', 'Bahamas', []],
    ['050', 'BD', 'Bangladesh', 'Bangladesh', []],
    ['051', 'AM', 'Armênia', 'Armenia', []],
    ['056', 'BE', 'Bélgica', 'Belgium', []],
    ['064', 'BT', 'Butão', 'Bhutan', []],
    ['068', 'BO', 'Bolívia', 'Bolivia', []],
    ['070', 'BA', 'Bósnia e Herzegovina', 'Bosnia and Herz.', ['bosnia']],
    ['072', 'BW', 'Botsuana', 'Botswana', []],
    ['076', 'BR', 'Brasil', 'Brazil', ['br', 'brasileiro', 'brasileira', 'nacional']],
    ['084', 'BZ', 'Belize', 'Belize', []],
    ['090', 'SB', 'Ilhas Salomão', 'Solomon Is.', []],
    ['096', 'BN', 'Brunei', 'Brunei', []],
    ['100', 'BG', 'Bulgária', 'Bulgaria', []],
    ['104', 'MM', 'Mianmar', 'Myanmar', ['birmania']],
    ['108', 'BI', 'Burundi', 'Burundi', []],
    ['112', 'BY', 'Bielorrússia', 'Belarus', ['belarus']],
    ['116', 'KH', 'Camboja', 'Cambodia', []],
    ['120', 'CM', 'Camarões', 'Cameroon', []],
    ['124', 'CA', 'Canadá', 'Canada', ['canadense']],
    ['140', 'CF', 'República Centro-Africana', 'Central African Rep.', []],
    ['144', 'LK', 'Sri Lanka', 'Sri Lanka', []],
    ['148', 'TD', 'Chade', 'Chad', []],
    ['152', 'CL', 'Chile', 'Chile', ['chileno']],
    ['156', 'CN', 'China', 'China', ['chines']],
    ['158', 'TW', 'Taiwan', 'Taiwan', []],
    ['170', 'CO', 'Colômbia', 'Colombia', ['colombiano']],
    ['178', 'CG', 'Congo', 'Congo', []],
    ['180', 'CD', 'República Democrática do Congo', 'Dem. Rep. Congo', ['rd congo']],
    ['188', 'CR', 'Costa Rica', 'Costa Rica', []],
    ['191', 'HR', 'Croácia', 'Croatia', []],
    ['192', 'CU', 'Cuba', 'Cuba', []],
    ['196', 'CY', 'Chipre', 'Cyprus', []],
    ['203', 'CZ', 'República Tcheca', 'Czechia', ['tchequia', 'czech republic', 'chequia']],
    ['204', 'BJ', 'Benim', 'Benin', []],
    ['208', 'DK', 'Dinamarca', 'Denmark', []],
    ['214', 'DO', 'República Dominicana', 'Dominican Rep.', []],
    ['218', 'EC', 'Equador', 'Ecuador', []],
    ['222', 'SV', 'El Salvador', 'El Salvador', []],
    ['226', 'GQ', 'Guiné Equatorial', 'Eq. Guinea', []],
    ['231', 'ET', 'Etiópia', 'Ethiopia', []],
    ['232', 'ER', 'Eritreia', 'Eritrea', []],
    ['233', 'EE', 'Estônia', 'Estonia', []],
    ['238', 'FK', 'Ilhas Malvinas', 'Falkland Is.', []],
    ['242', 'FJ', 'Fiji', 'Fiji', []],
    ['246', 'FI', 'Finlândia', 'Finland', []],
    ['250', 'FR', 'França', 'France', ['frances', 'francesa']],
    ['262', 'DJ', 'Djibuti', 'Djibouti', []],
    ['266', 'GA', 'Gabão', 'Gabon', []],
    ['268', 'GE', 'Geórgia', 'Georgia', []],
    ['270', 'GM', 'Gâmbia', 'Gambia', []],
    ['275', 'PS', 'Palestina', 'Palestine', []],
    ['276', 'DE', 'Alemanha', 'Germany', ['alemao', 'alema']],
    ['288', 'GH', 'Gana', 'Ghana', []],
    ['300', 'GR', 'Grécia', 'Greece', ['grego']],
    ['304', 'GL', 'Groenlândia', 'Greenland', []],
    ['320', 'GT', 'Guatemala', 'Guatemala', []],
    ['324', 'GN', 'Guiné', 'Guinea', []],
    ['328', 'GY', 'Guiana', 'Guyana', []],
    ['332', 'HT', 'Haiti', 'Haiti', []],
    ['340', 'HN', 'Honduras', 'Honduras', []],
    ['348', 'HU', 'Hungria', 'Hungary', []],
    ['352', 'IS', 'Islândia', 'Iceland', []],
    ['356', 'IN', 'Índia', 'India', ['indiano']],
    ['360', 'ID', 'Indonésia', 'Indonesia', []],
    ['364', 'IR', 'Irã', 'Iran', ['persia']],
    ['368', 'IQ', 'Iraque', 'Iraq', []],
    ['372', 'IE', 'Irlanda', 'Ireland', ['irlandes']],
    ['376', 'IL', 'Israel', 'Israel', []],
    ['380', 'IT', 'Itália', 'Italy', ['italiano']],
    ['384', 'CI', 'Costa do Marfim', "Côte d'Ivoire", ['ivory coast']],
    ['388', 'JM', 'Jamaica', 'Jamaica', []],
    ['392', 'JP', 'Japão', 'Japan', ['japones', 'japonesa']],
    ['398', 'KZ', 'Cazaquistão', 'Kazakhstan', []],
    ['400', 'JO', 'Jordânia', 'Jordan', []],
    ['404', 'KE', 'Quênia', 'Kenya', []],
    ['408', 'KP', 'Coreia do Norte', 'North Korea', []],
    ['410', 'KR', 'Coreia do Sul', 'South Korea', ['coreia', 'coréia', 'coreia do sul', 'coreano', 'sul-coreano', 'korea']],
    ['414', 'KW', 'Kuwait', 'Kuwait', []],
    ['417', 'KG', 'Quirguistão', 'Kyrgyzstan', []],
    ['418', 'LA', 'Laos', 'Laos', []],
    ['422', 'LB', 'Líbano', 'Lebanon', []],
    ['426', 'LS', 'Lesoto', 'Lesotho', []],
    ['428', 'LV', 'Letônia', 'Latvia', []],
    ['430', 'LR', 'Libéria', 'Liberia', []],
    ['434', 'LY', 'Líbia', 'Libya', []],
    ['440', 'LT', 'Lituânia', 'Lithuania', []],
    ['442', 'LU', 'Luxemburgo', 'Luxembourg', []],
    ['450', 'MG', 'Madagascar', 'Madagascar', []],
    ['454', 'MW', 'Malaui', 'Malawi', []],
    ['458', 'MY', 'Malásia', 'Malaysia', []],
    ['466', 'ML', 'Mali', 'Mali', []],
    ['478', 'MR', 'Mauritânia', 'Mauritania', []],
    ['484', 'MX', 'México', 'Mexico', ['mexicano']],
    ['496', 'MN', 'Mongólia', 'Mongolia', []],
    ['498', 'MD', 'Moldávia', 'Moldova', []],
    ['499', 'ME', 'Montenegro', 'Montenegro', []],
    ['504', 'MA', 'Marrocos', 'Morocco', []],
    ['508', 'MZ', 'Moçambique', 'Mozambique', []],
    ['512', 'OM', 'Omã', 'Oman', []],
    ['516', 'NA', 'Namíbia', 'Namibia', []],
    ['524', 'NP', 'Nepal', 'Nepal', []],
    ['528', 'NL', 'Países Baixos', 'Netherlands', ['holanda', 'holland']],
    ['540', 'NC', 'Nova Caledônia', 'New Caledonia', []],
    ['548', 'VU', 'Vanuatu', 'Vanuatu', []],
    ['554', 'NZ', 'Nova Zelândia', 'New Zealand', []],
    ['558', 'NI', 'Nicarágua', 'Nicaragua', []],
    ['562', 'NE', 'Níger', 'Niger', []],
    ['566', 'NG', 'Nigéria', 'Nigeria', ['nigeriano', 'nigeriana']],
    ['578', 'NO', 'Noruega', 'Norway', ['noruegues']],
    ['586', 'PK', 'Paquistão', 'Pakistan', []],
    ['591', 'PA', 'Panamá', 'Panama', []],
    ['598', 'PG', 'Papua-Nova Guiné', 'Papua New Guinea', []],
    ['600', 'PY', 'Paraguai', 'Paraguay', []],
    ['604', 'PE', 'Peru', 'Peru', ['peruano']],
    ['608', 'PH', 'Filipinas', 'Philippines', []],
    ['616', 'PL', 'Polônia', 'Poland', ['polones']],
    ['620', 'PT', 'Portugal', 'Portugal', ['portugues']],
    ['624', 'GW', 'Guiné-Bissau', 'Guinea-Bissau', []],
    ['626', 'TL', 'Timor-Leste', 'Timor-Leste', []],
    ['630', 'PR', 'Porto Rico', 'Puerto Rico', []],
    ['634', 'QA', 'Catar', 'Qatar', []],
    ['642', 'RO', 'Romênia', 'Romania', []],
    ['643', 'RU', 'Rússia', 'Russia', ['russo', 'russa']],
    ['646', 'RW', 'Ruanda', 'Rwanda', []],
    ['682', 'SA', 'Arábia Saudita', 'Saudi Arabia', []],
    ['686', 'SN', 'Senegal', 'Senegal', []],
    ['688', 'RS', 'Sérvia', 'Serbia', []],
    ['694', 'SL', 'Serra Leoa', 'Sierra Leone', []],
    ['703', 'SK', 'Eslováquia', 'Slovakia', []],
    ['704', 'VN', 'Vietnã', 'Vietnam', []],
    ['705', 'SI', 'Eslovênia', 'Slovenia', []],
    ['706', 'SO', 'Somália', 'Somalia', []],
    ['710', 'ZA', 'África do Sul', 'South Africa', ['sul-africano']],
    ['716', 'ZW', 'Zimbábue', 'Zimbabwe', []],
    ['724', 'ES', 'Espanha', 'Spain', ['espanhol']],
    ['728', 'SS', 'Sudão do Sul', 'S. Sudan', []],
    ['729', 'SD', 'Sudão', 'Sudan', []],
    ['732', 'EH', 'Saara Ocidental', 'W. Sahara', []],
    ['740', 'SR', 'Suriname', 'Suriname', []],
    ['748', 'SZ', 'Essuatíni', 'eSwatini', ['suazilandia']],
    ['752', 'SE', 'Suécia', 'Sweden', ['sueco']],
    ['756', 'CH', 'Suíça', 'Switzerland', ['suico']],
    ['760', 'SY', 'Síria', 'Syria', []],
    ['762', 'TJ', 'Tajiquistão', 'Tajikistan', []],
    ['764', 'TH', 'Tailândia', 'Thailand', []],
    ['768', 'TG', 'Togo', 'Togo', []],
    ['780', 'TT', 'Trinidad e Tobago', 'Trinidad and Tobago', []],
    ['784', 'AE', 'Emirados Árabes Unidos', 'United Arab Emirates', ['emirados arabes']],
    ['788', 'TN', 'Tunísia', 'Tunisia', []],
    ['792', 'TR', 'Turquia', 'Turkey', ['turco']],
    ['795', 'TM', 'Turcomenistão', 'Turkmenistan', []],
    ['800', 'UG', 'Uganda', 'Uganda', []],
    ['804', 'UA', 'Ucrânia', 'Ukraine', []],
    ['807', 'MK', 'Macedônia do Norte', 'Macedonia', []],
    ['818', 'EG', 'Egito', 'Egypt', []],
    ['826', 'GB', 'Reino Unido', 'United Kingdom', ['inglaterra', 'england', 'uk', 'escocia', 'scotland', 'pais de gales', 'wales', 'gra-bretanha', 'britanico']],
    ['834', 'TZ', 'Tanzânia', 'Tanzania', []],
    ['840', 'US', 'Estados Unidos', 'United States of America', ['eua', 'usa', 'united states', 'estados unidos da america', 'americano', 'norte-americano']],
    ['854', 'BF', 'Burkina Faso', 'Burkina Faso', []],
    ['858', 'UY', 'Uruguai', 'Uruguay', ['uruguaio']],
    ['860', 'UZ', 'Uzbequistão', 'Uzbekistan', []],
    ['862', 'VE', 'Venezuela', 'Venezuela', []],
    ['887', 'YE', 'Iêmen', 'Yemen', []],
    ['894', 'ZM', 'Zâmbia', 'Zambia', []]
  ];

  const BY_ID = new Map();
  const BY_ISO2 = new Map();

  function normalizeStr(s) {
    return (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const NAME_LOOKUP = new Map();
  ISO_TABLE.forEach(([id, iso2, pt, en, aliases]) => {
    const rec = { id, code: id, iso2, name: pt, nameEn: en, aliases };
    BY_ID.set(id, rec);
    BY_ISO2.set(iso2, rec);
    NAME_LOOKUP.set(id, id);
    NAME_LOOKUP.set(iso2.toLowerCase(), id);
    NAME_LOOKUP.set(normalizeStr(pt), id);
    NAME_LOOKUP.set(normalizeStr(en), id);
    aliases.forEach(a => NAME_LOOKUP.set(normalizeStr(a), id));
  });

  const DEFAULT_COLORS = {
    read: '#c9a227',     // Dourado Antigo — países com pelo menos 1 livro/autor lido
    unread: '#881337',   // Bordô — países na estante, ainda não lidos
    neutral: '#352e27'   // Neutro escuro / fosco do tema
  };

  // Cache da geometria real convertida via topojson-client + projetada com d3-geo NaturalEarth1
  let cachedAtlas = null;
  // Estado persistente de transformação (scale, tx, ty) para não perder zoom/posição ao clicar em países
  const viewTransformByKey = {};

  function buildRealAtlas() {
    if (cachedAtlas) return cachedAtlas;
    const topology = window.WORLD_ATLAS_COUNTRIES_110M;
    if (!topology || !window.topojson || !window.d3 || !window.d3.geoNaturalEarth1) {
      return null;
    }

    const fullFc = window.topojson.feature(topology, topology.objects.countries);
    // Remove Antártida (010) para melhor aproveitamento visual dos continentes habitados
    const features = fullFc.features.filter(f => String(f.id) !== '010');
    const inhabitedFc = { type: 'FeatureCollection', features };

    const width = 960;
    const height = 485;
    const projection = window.d3.geoNaturalEarth1().fitExtent([[14, 14], [width - 14, height - 14]], inhabitedFc);
    const pathGen = window.d3.geoPath().projection(projection);

    const spherePath = pathGen({ type: 'Sphere' }) || '';
    const graticulePath = pathGen(window.d3.geoGraticule10()) || '';
    const bordersMesh = window.topojson.mesh(topology, topology.objects.countries, (a, b) => a !== b && String(a.id) !== '010' && String(b.id) !== '010');
    const bordersPath = pathGen(bordersMesh) || '';

    const renderedFeatures = features.map(f => {
      const numId = f.id !== undefined && f.id !== null ? String(f.id).padStart(3, '0') : '';
      const info = BY_ID.get(numId);
      const displayName = info ? info.name : ((f.properties && f.properties.name) || 'Território');
      const key = numId || normalizeStr(displayName);
      return {
        key,
        id: numId,
        iso2: info ? info.iso2 : '',
        name: displayName,
        nameEn: (f.properties && f.properties.name) || displayName,
        d: pathGen(f) || ''
      };
    }).filter(item => item.d);

    cachedAtlas = { width, height, spherePath, graticulePath, bordersPath, features: renderedFeatures };
    return cachedAtlas;
  }

  // Resolve nome PT/EN/alias/ISO2/ISO3-num -> ID numérico de 3 dígitos do world-atlas
  function resolveCountryCode(countryName) {
    const clean = normalizeStr(countryName);
    if (!clean) return null;

    if (NAME_LOOKUP.has(clean)) return NAME_LOOKUP.get(clean);
    if (/^\d{1,3}$/.test(clean)) {
      const padded = clean.padStart(3, '0');
      if (BY_ID.has(padded)) return padded;
    }

    // Suporte a strings compostas como "Coreia do Sul / EUA" ou "Reino Unido (Escócia)"
    const parts = clean.split(/[\/,;()]+/).map(s => s.trim()).filter(Boolean);
    for (let i = 0; i < parts.length; i++) {
      if (NAME_LOOKUP.has(parts[i])) return NAME_LOOKUP.get(parts[i]);
    }

    // Substring match seguro (ex: "estados unidos da america")
    for (const [alias, id] of NAME_LOOKUP.entries()) {
      if (alias.length >= 4 && clean.includes(alias)) return id;
    }
    return null;
  }

  function getCountryByCode(code) {
    if (!code) return null;
    const str = String(code);
    if (BY_ID.has(str)) return BY_ID.get(str);
    if (BY_ISO2.has(str.toUpperCase())) return BY_ISO2.get(str.toUpperCase());
    const atlas = buildRealAtlas();
    if (atlas) {
      const found = atlas.features.find(f => f.key === str || f.id === str);
      if (found) return { id: found.key, code: found.key, iso2: found.iso2, name: found.name, nameEn: found.nameEn };
    }
    return null;
  }

  function getAllCountryNames() {
    return ISO_TABLE.map(row => row[2]).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  function getTotalMapCountriesCount() {
    const atlas = buildRealAtlas();
    return atlas && Array.isArray(atlas.features) && atlas.features.length > 0
      ? atlas.features.length
      : ISO_TABLE.length;
  }

  function computeCountryData(books, authorsMeta) {
    const meta = authorsMeta || {};
    const byId = new Map();

    function ensure(id) {
      if (!byId.has(id)) {
        const info = getCountryByCode(id);
        byId.set(id, {
          code: id,
          iso2: info ? info.iso2 : '',
          name: info ? info.name : id,
          readBooks: [],
          unreadOwnedBooks: [],
          wishlistBooks: [],
          authorsSet: new Set()
        });
      }
      return byId.get(id);
    }

    books.filter(b => !M.isFormer(b)).forEach(b => {
      const authKey = (b.author || '').trim().toLowerCase();
      const authorProfile = meta[authKey];
      const countryStr = (authorProfile && authorProfile.country) || b.country || (b.origin === 'national' ? 'Brasil' : '');
      const id = resolveCountryCode(countryStr);
      if (!id) return;

      const entry = ensure(id);
      if (b.author) entry.authorsSet.add(b.author.trim());
      if (b.status === 'read') entry.readBooks.push(b);
      else if (M.isOwned(b)) entry.unreadOwnedBooks.push(b);
      else if (b.status === 'wishlist') entry.wishlistBooks.push(b);
    });

    return byId;
  }

  // Renderiza o Mapa-Múndi real com zoom/pan suave + legenda + personalizador de cores + painel lateral
  function renderWidget(container, state, actions, options) {
    const opts = options || {};
    const isDarkPanel = Boolean(opts.darkAcademia);
    const isHero = Boolean(opts.hero);
    const selectedRaw = opts.selectedCountryCode || null;
    const selectedCode = selectedRaw ? (resolveCountryCode(selectedRaw) || selectedRaw) : null;
    const onSelectCountry = opts.onSelectCountry || (() => {});

    const atlas = buildRealAtlas();
    if (!atlas) {
      container.innerHTML = `<div class="world-map-card ${isDarkPanel ? 'da-card' : ''}"><p class="text-muted">Carregando dados cartográficos (world-atlas / d3-geo)...</p></div>`;
      return;
    }

    const savedColors = (state.prefs && state.prefs.mapColors) || {};
    const defaultNeutral = isDarkPanel || state.prefs.theme === 'dark' ? '#352e27' : '#cfc5b6';
    const colors = {
      read: savedColors.read || DEFAULT_COLORS.read,
      unread: savedColors.unread || DEFAULT_COLORS.unread,
      neutral: savedColors.neutral || defaultNeutral
    };

    const sourceBooks = Array.isArray(opts.books) ? opts.books : state.books;
    const countryMap = computeCountryData(sourceBooks, Array.isArray(opts.books) ? {} : state.authorsMeta);
    let readCountriesCount = 0;
    let unreadOnlyCountriesCount = 0;
    countryMap.forEach(entry => {
      if (entry.readBooks.length > 0) readCountriesCount++;
      else if (entry.unreadOwnedBooks.length > 0) unreadOnlyCountriesCount++;
    });

    const totalWorldCountries = getTotalMapCountriesCount();
    const exploredCount = readCountriesCount + unreadOnlyCountriesCount;
    const readWorldPct = totalWorldCountries > 0 ? Math.min(100, Math.round((readCountriesCount / totalWorldCountries) * 100)) : 0;
    const topCountries = [...countryMap.values()]
      .filter(e => e.readBooks.length > 0 || e.unreadOwnedBooks.length > 0)
      .sort((a, b) => (b.readBooks.length + b.unreadOwnedBooks.length) - (a.readBooks.length + a.unreadOwnedBooks.length) || a.name.localeCompare(b.name, 'pt-BR'))
      .slice(0, 10);

    const selectedEntry = selectedCode ? countryMap.get(selectedCode) : null;
    const selectedInfo = selectedCode ? getCountryByCode(selectedCode) : null;

    container.innerHTML = `
      <div class="world-map-card ${isDarkPanel ? 'da-card' : ''} ${isHero ? 'world-map-hero' : ''}">
        <div class="world-map-header">
          <div>
            ${isHero ? `<div class="world-map-eyebrow">${icon('compass', 12)} Atlas Literário • ${readCountriesCount} de ${totalWorldCountries} países (${readWorldPct}%)</div>` : ''}
            <h2 class="chart-title ${isDarkPanel ? 'da-title' : ''} ${isHero ? 'world-map-hero-title' : ''}" style="display:flex;align-items:center;gap:8px">
              ${icon('globe', isHero ? 22 : 19)} Mapa-Múndi Literário
              <span class="info-tip-icon" title="Clique em qualquer país para ver autores e livros daquela origem. Use zoom ou arraste para explorar.">${icon('info', 13)}</span>
            </h2>
            <div class="chart-subtitle ${isDarkPanel ? 'da-detail' : ''}">
              <strong>${readCountriesCount}</strong> ${readCountriesCount === 1 ? 'país lido' : 'países lidos'} • <strong>${unreadOnlyCountriesCount}</strong> na estante${isHero ? ` • <strong>${exploredCount}</strong> no total` : ''}
            </div>
          </div>

          <div class="map-color-controls">
            <label class="map-legend-picker" title="Personalizar cor dos países já lidos">
              <input type="color" data-map-color="read" value="${colors.read}" />
              <span>Já li (${readCountriesCount})</span>
            </label>
            <label class="map-legend-picker" title="Personalizar cor dos países na estante (não lidos)">
              <input type="color" data-map-color="unread" value="${colors.unread}" />
              <span>Na estante (${unreadOnlyCountriesCount})</span>
            </label>
            <label class="map-legend-picker" title="Personalizar cor dos países sem livros">
              <input type="color" data-map-color="neutral" value="${colors.neutral}" />
              <span>Sem livros</span>
            </label>
            ${savedColors.read || savedColors.unread || savedColors.neutral ? `
              <button type="button" class="btn btn-ghost btn-xs" id="btn-reset-map-colors" title="Restaurar cores padrão">${icon('rotateCcw', 13)}</button>
            ` : ''}
          </div>
        </div>

        <div class="world-map-body ${selectedCode ? 'has-sidebar' : ''}">
          <div class="world-map-svg-wrap" style="position:relative">
            <svg viewBox="0 0 ${atlas.width} ${atlas.height}" class="world-map-svg" id="real-world-svg" role="img" aria-label="Mapa-múndi cartográfico real com nacionalidades dos autores">
              <!-- Camada transparente full-viewBox para capturar pan/arraste em qualquer ponto (terra ou mar) -->
              <rect x="0" y="0" width="${atlas.width}" height="${atlas.height}" fill="transparent" class="map-pan-surface"></rect>
              <g class="map-viewport-group" transform="translate(0, 0) scale(1)">
                <!-- Oceano / Esfera NaturalEarth1 -->
                <path d="${atlas.spherePath}" class="map-sphere" fill="${isDarkPanel || state.prefs.theme === 'dark' ? 'rgba(12,9,7,0.52)' : 'rgba(180,158,128,0.12)'}" stroke="${isDarkPanel || state.prefs.theme === 'dark' ? 'rgba(201,162,39,0.22)' : 'rgba(138,125,112,0.28)'}" stroke-width="1"></path>

                <!-- Meridianos e paralelos reais -->
                <path d="${atlas.graticulePath}" fill="none" stroke="${isDarkPanel || state.prefs.theme === 'dark' ? 'rgba(231,220,200,0.07)' : 'rgba(92,81,71,0.1)'}" stroke-width="0.6"></path>

                <!-- Países reais (world-atlas/countries-110m.json) -->
                <g class="map-countries-layer">
                  ${atlas.features.map(f => {
                    const data = countryMap.get(f.key);
                    const readCnt = data ? data.readBooks.length : 0;
                    const unreadCnt = data ? data.unreadOwnedBooks.length : 0;
                    const wishCnt = data ? data.wishlistBooks.length : 0;
                    const authCnt = data ? data.authorsSet.size : 0;

                    let fill = colors.neutral;
                    let statusLabel = 'Sem livros no acervo';
                    if (readCnt > 0) {
                      fill = colors.read;
                      statusLabel = `Já lido: ${readCnt} livro${readCnt === 1 ? '' : 's'}${unreadCnt ? ` • ${unreadCnt} na estante` : ''}`;
                    } else if (unreadCnt > 0) {
                      fill = colors.unread;
                      statusLabel = `Na estante (não lido): ${unreadCnt} título${unreadCnt === 1 ? '' : 's'}`;
                    } else if (wishCnt > 0) {
                      statusLabel = `Apenas na Wishlist (${wishCnt})`;
                    }

                    const isSelected = selectedCode === f.key;
                    const tip = `<strong>${M.escapeHtml(f.name)}</strong>${f.iso2 ? ` (${f.iso2})` : ''}<br>${statusLabel}${authCnt ? `<br>${authCnt} autor${authCnt === 1 ? '' : 'es'}` : ''}`;

                    return `<path d="${f.d}" class="map-country-path ${isSelected ? 'selected' : ''}" data-country-code="${f.key}" data-iso2="${f.iso2}" data-tip="${tip}" fill="${fill}" stroke="${isSelected ? '#ffffff' : 'rgba(20,16,12,0.42)'}" stroke-width="${isSelected ? '1.8' : '0.55'}" vector-effect="non-scaling-stroke"></path>`;
                  }).join('')}
                </g>

                <!-- Fronteiras internas nítidas via topojson.mesh -->
                <path d="${atlas.bordersPath}" fill="none" stroke="${isDarkPanel || state.prefs.theme === 'dark' ? 'rgba(18,14,10,0.55)' : 'rgba(255,255,255,0.45)'}" stroke-width="0.55" pointer-events="none" vector-effect="non-scaling-stroke"></path>
              </g>
            </svg>

            <!-- Controles de Zoom & Pan -->
            <div class="map-zoom-controls" aria-label="Controles de zoom do mapa">
              <button type="button" class="map-zoom-btn" data-map-zoom="in" title="Aproximar (+)">+</button>
              <button type="button" class="map-zoom-btn" data-map-zoom="out" title="Afastar (−)">−</button>
              <button type="button" class="map-zoom-btn" data-map-zoom="reset" title="Resetar zoom e posição">⟳</button>
            </div>
          </div>

          ${selectedCode && selectedInfo ? `
            <aside class="map-country-drawer">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
                <div>
                  <span style="font-size:0.7rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--accent)">${M.escapeHtml(selectedInfo.iso2 || selectedInfo.code)}</span>
                  <h3 style="font-size:1.18rem;line-height:1.15">${M.escapeHtml(selectedInfo.name)}</h3>
                </div>
                <button type="button" class="icon-btn" style="width:30px;height:30px" id="btn-close-map-drawer" aria-label="Fechar painel">${icon('x', 15)}</button>
              </div>

              ${!selectedEntry || (selectedEntry.readBooks.length === 0 && selectedEntry.unreadOwnedBooks.length === 0 && selectedEntry.wishlistBooks.length === 0) ? `
                <p style="font-size:0.84rem;opacity:0.8;margin:8px 0 14px">Você ainda não possui livros de autores deste país.</p>
                <button type="button" class="btn btn-primary btn-xs" id="btn-add-from-country">
                  ${icon('plus', 13)} Cadastrar livro de ${M.escapeHtml(selectedInfo.name)}
                </button>
              ` : `
                <div style="display:flex;flex-direction:column;gap:12px">
                  <div>
                    <div class="detail-field-label" style="margin-bottom:6px">Autores (${selectedEntry.authorsSet.size})</div>
                    <div style="display:flex;flex-wrap:wrap;gap:5px">
                      ${[...selectedEntry.authorsSet].sort().map(authorName => `
                        <button type="button" class="btn btn-secondary btn-xs" data-map-open-author="${M.escapeHtml(authorName)}">
                          ${icon('user', 12)} ${M.escapeHtml(authorName)}
                        </button>
                      `).join('')}
                    </div>
                  </div>

                  ${selectedEntry.readBooks.length > 0 ? `
                    <div>
                      <div class="detail-field-label" style="color:#4d7c0f;margin-bottom:5px">Já Lidos (${selectedEntry.readBooks.length})</div>
                      <div class="map-book-mini-list">
                        ${selectedEntry.readBooks.map(b => `
                          <button type="button" class="map-book-mini-item" data-map-open-book="${b.id}">
                            <span class="color-dot" style="background:${b.spineColor}"></span>
                            <span style="flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><strong>${M.escapeHtml(b.title)}</strong> — ${M.escapeHtml(b.author)}</span>
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  ` : ''}

                  ${selectedEntry.unreadOwnedBooks.length > 0 ? `
                    <div>
                      <div class="detail-field-label" style="color:#b45309;margin-bottom:5px">Na Estante — Não Lidos (${selectedEntry.unreadOwnedBooks.length})</div>
                      <div class="map-book-mini-list">
                        ${selectedEntry.unreadOwnedBooks.map(b => `
                          <button type="button" class="map-book-mini-item" data-map-open-book="${b.id}">
                            <span class="color-dot" style="background:${b.spineColor}"></span>
                            <span style="flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><strong>${M.escapeHtml(b.title)}</strong> — ${M.escapeHtml(b.author)}</span>
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  ` : ''}

                  ${selectedEntry.wishlistBooks.length > 0 ? `
                    <div>
                      <div class="detail-field-label" style="color:#be185d;margin-bottom:5px">Lista de Desejos (${selectedEntry.wishlistBooks.length})</div>
                      <div class="map-book-mini-list">
                        ${selectedEntry.wishlistBooks.map(b => `
                          <button type="button" class="map-book-mini-item" data-map-open-book="${b.id}">
                            <span class="color-dot" style="background:${b.spineColor}"></span>
                            <span style="flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${M.escapeHtml(b.title)} — ${M.escapeHtml(b.author)}</span>
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  ` : ''}

                  <button type="button" class="btn btn-secondary btn-xs" id="btn-add-from-country" style="align-self:flex-start">
                    ${icon('plus', 12)} Adicionar livro de ${M.escapeHtml(selectedInfo.name)}
                  </button>
                </div>
              `}
            </aside>
          ` : ''}
        </div>

        ${isHero && topCountries.length > 0 ? `
          <div class="world-map-quick-countries" aria-label="Países mais presentes na sua estante">
            <span class="world-map-quick-label">Destaques do mapa:</span>
            ${topCountries.map(entry => {
              const total = entry.readBooks.length + entry.unreadOwnedBooks.length;
              const isSel = selectedCode === entry.code;
              return `
                <button type="button" class="toggle-chip ${isSel ? 'active' : ''}" data-map-chip-code="${entry.code}">
                  <span>${M.escapeHtml(entry.name)}</span>
                  <span class="tabular" style="opacity:0.75">(${total})</span>
                </button>
              `;
            }).join('')}
          </div>
        ` : ''}
      </div>
    `;

    window.LibApp.Charts.bindTooltips(container);

    // ---- Zoom & Pan Livre no SVG inteiro (scale 1..8, pan 360° em todos os continentes) ----
    const svgWrapEl = container.querySelector('.world-map-svg-wrap');
    const svgEl = container.querySelector('.world-map-svg');
    const viewportG = container.querySelector('.map-viewport-group');
    const stateKey = isDarkPanel ? 'stats' : 'authors';
    const savedT = viewTransformByKey[stateKey] || { scale: 1, tx: 0, ty: 0 };

    const MIN_SCALE = 1;
    const MAX_SCALE = 8;
    let scale = savedT.scale;
    let tx = savedT.tx;
    let ty = savedT.ty;

    let activePointerId = null;
    let isPanning = false;
    let hasDragged = false;
    let downClientX = 0;
    let downClientY = 0;
    let lastClientX = 0;
    let lastClientY = 0;
    let suppressNextClick = false;

    function clampTransform() {
      scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
      // Permite navegar de ponta a ponta (Alasca -> Nova Zelândia, Groenlândia -> Patagônia) em qualquer zoom
      const padX = atlas.width * 0.22;
      const padY = atlas.height * 0.22;
      const minTx = atlas.width * (1 - scale) - padX;
      const maxTx = padX;
      const minTy = atlas.height * (1 - scale) - padY;
      const maxTy = padY;
      tx = Math.max(minTx, Math.min(maxTx, tx));
      ty = Math.max(minTy, Math.min(maxTy, ty));

      viewTransformByKey[stateKey] = { scale, tx, ty };
      viewportG.setAttribute('transform', `translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${scale.toFixed(3)})`);
    }

    function zoomAroundPoint(factor, pivotX, pivotY) {
      const prevScale = scale;
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale * factor));
      if (nextScale === prevScale) return;
      const ratio = nextScale / prevScale;
      scale = nextScale;
      tx = pivotX - (pivotX - tx) * ratio;
      ty = pivotY - (pivotY - ty) * ratio;
      clampTransform();
    }

    function zoomAtCenter(factor) {
      zoomAroundPoint(factor, atlas.width / 2, atlas.height / 2);
    }

    // Aplica o estado salvo (ou inicial 1, 0, 0)
    clampTransform();

    container.querySelectorAll('[data-map-zoom]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const act = btn.dataset.mapZoom;
        if (act === 'in') zoomAtCenter(1.45);
        else if (act === 'out') zoomAtCenter(1 / 1.45);
        else {
          scale = 1;
          tx = 0;
          ty = 0;
          clampTransform();
        }
      });
    });

    svgEl.addEventListener('wheel', e => {
      if (!e.ctrlKey && scale <= MIN_SCALE && e.deltaY > 0) return;
      e.preventDefault();
      const rect = svgEl.getBoundingClientRect();
      const px = rect.width ? ((e.clientX - rect.left) / rect.width) * atlas.width : atlas.width / 2;
      const py = rect.height ? ((e.clientY - rect.top) / rect.height) * atlas.height : atlas.height / 2;
      zoomAroundPoint(e.deltaY < 0 ? 1.25 : 1 / 1.25, px, py);
    }, { passive: false });

    svgEl.addEventListener('pointerdown', e => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isPanning = true;
      hasDragged = false;
      activePointerId = e.pointerId;
      downClientX = e.clientX;
      downClientY = e.clientY;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
    });

    svgEl.addEventListener('pointermove', e => {
      if (!isPanning || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      const totalDist = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
      if (!hasDragged && totalDist > 4) {
        hasDragged = true;
        if (svgWrapEl) svgWrapEl.classList.add('is-panning');
        try { svgEl.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      }
      if (!hasDragged) return;

      const dx = e.clientX - lastClientX;
      const dy = e.clientY - lastClientY;
      lastClientX = e.clientX;
      lastClientY = e.clientY;

      const rect = svgEl.getBoundingClientRect();
      const unitX = atlas.width / (rect.width || atlas.width);
      const unitY = atlas.height / (rect.height || atlas.height);
      tx += dx * unitX;
      ty += dy * unitY;
      clampTransform();
    });

    const endPan = e => {
      if (!isPanning) return;
      if (hasDragged) {
        suppressNextClick = true;
        setTimeout(() => { suppressNextClick = false; }, 60);
        try {
          if (e && e.pointerId !== undefined && svgEl.hasPointerCapture(e.pointerId)) {
            svgEl.releasePointerCapture(e.pointerId);
          }
        } catch { /* ignore */ }
      }
      isPanning = false;
      hasDragged = false;
      activePointerId = null;
      if (svgWrapEl) svgWrapEl.classList.remove('is-panning');
    };

    svgEl.addEventListener('pointerup', endPan);
    svgEl.addEventListener('pointercancel', endPan);
    svgEl.addEventListener('lostpointercapture', endPan);

    // Click country (ignora se foi movimento de arraste/pan)
    container.querySelectorAll('[data-country-code]').forEach(path => {
      path.addEventListener('click', () => {
        if (hasDragged || suppressNextClick) return;
        const code = path.dataset.countryCode;
        onSelectCountry(code === selectedCode ? null : code);
      });
    });

    const closeDrawer = container.querySelector('#btn-close-map-drawer');
    if (closeDrawer) closeDrawer.addEventListener('click', () => onSelectCountry(null));

    const addCountryBtn = container.querySelector('#btn-add-from-country');
    if (addCountryBtn && selectedInfo) {
      addCountryBtn.addEventListener('click', () => {
        actions.openAddBook({
          origin: selectedInfo.id === '076' ? 'national' : 'international',
          country: selectedInfo.name
        });
      });
    }

    container.querySelectorAll('[data-map-open-book]').forEach(btn => {
      btn.addEventListener('click', () => actions.openBookDetail(btn.dataset.mapOpenBook));
    });
    container.querySelectorAll('[data-map-chip-code]').forEach(btn => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.mapChipCode;
        onSelectCountry(selectedCode === code ? null : code);
      });
    });
    container.querySelectorAll('[data-map-open-author]').forEach(btn => {
      btn.addEventListener('click', () => actions.openAuthorProfile(btn.dataset.mapOpenAuthor));
    });

    container.querySelectorAll('[data-map-color]').forEach(inp => {
      inp.addEventListener('change', () => {
        const key = inp.dataset.mapColor;
        const next = { ...(state.prefs.mapColors || {}), [key]: inp.value };
        actions.updatePrefs({ mapColors: next });
      });
    });

    const resetColors = container.querySelector('#btn-reset-map-colors');
    if (resetColors) {
      resetColors.addEventListener('click', () => actions.updatePrefs({ mapColors: {} }));
    }
  }

  function canonicalizeCountryName(raw) {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    const code = resolveCountryCode(clean);
    if (code) {
      const info = getCountryByCode(code);
      if (info && info.name) return info.name;
    }
    return clean;
  }

  function bindCountryCombobox(inputEl, dropdownEl, toggleBtn, onSelect) {
    if (!inputEl || !dropdownEl) return;
    const allNames = getAllCountryNames();
    const searchIndex = allNames.map(name => {
      const code = resolveCountryCode(name);
      const info = code ? getCountryByCode(code) : null;
      const haystack = [
        name,
        info ? info.nameEn : '',
        info ? info.iso2 : '',
        ...(info && Array.isArray(info.aliases) ? info.aliases : [])
      ].map(normalizeStr).filter(Boolean).join(' ');
      return { name, norm: normalizeStr(name), haystack };
    });

    function getMatches(filterText) {
      const q = normalizeStr(filterText);
      if (!q) return searchIndex;
      const starts = [];
      const contains = [];
      searchIndex.forEach(item => {
        if (item.norm.startsWith(q)) starts.push(item);
        else if (item.haystack.includes(q)) contains.push(item);
      });
      return [...starts, ...contains];
    }

    function pick(name) {
      inputEl.value = name;
      dropdownEl.classList.add('hidden');
      if (typeof onSelect === 'function') onSelect(name);
    }

    function renderDropdown(filterText) {
      const currentNorm = normalizeStr(inputEl.value);
      const matches = getMatches(filterText);
      const listHtml = matches.length > 0
        ? matches.slice(0, 60).map(item => `
            <button type="button" class="combobox-option ${currentNorm === item.norm ? 'selected' : ''}" data-pick-country="${M.escapeHtml(item.name)}">
              <span style="font-weight:600">${M.escapeHtml(item.name)}</span>
            </button>
          `).join('')
        : '<div class="combobox-empty">Nenhum país encontrado na lista — você pode digitar livremente.</div>';

      dropdownEl.innerHTML = `<div class="combobox-options-scroll">${listHtml}</div>`;
      dropdownEl.querySelectorAll('[data-pick-country]').forEach(btn => {
        const handler = e => {
          e.preventDefault();
          e.stopPropagation();
          pick(btn.dataset.pickCountry);
        };
        btn.addEventListener('mousedown', handler);
        btn.addEventListener('click', handler);
      });
    }

    inputEl.addEventListener('focus', () => {
      const exactExisting = searchIndex.some(i => i.norm === normalizeStr(inputEl.value));
      renderDropdown(exactExisting ? '' : inputEl.value);
      dropdownEl.classList.remove('hidden');
    });

    inputEl.addEventListener('input', () => {
      renderDropdown(inputEl.value);
      dropdownEl.classList.remove('hidden');
    });

    inputEl.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !dropdownEl.classList.contains('hidden')) {
        const matches = getMatches(inputEl.value);
        if (matches.length > 0) {
          e.preventDefault();
          pick(matches[0].name);
        }
      } else if (e.key === 'Escape') {
        if (!dropdownEl.classList.contains('hidden')) {
          e.stopPropagation();
          dropdownEl.classList.add('hidden');
        }
      }
    });

    inputEl.addEventListener('blur', () => {
      setTimeout(() => {
        dropdownEl.classList.add('hidden');
        if (inputEl.value.trim()) {
          const canon = canonicalizeCountryName(inputEl.value);
          if (canon !== inputEl.value) {
            inputEl.value = canon;
            if (typeof onSelect === 'function') onSelect(canon);
          }
        }
      }, 180);
    });

    if (toggleBtn) {
      toggleBtn.addEventListener('mousedown', e => e.preventDefault());
      toggleBtn.addEventListener('click', () => {
        if (dropdownEl.classList.contains('hidden')) {
          renderDropdown('');
          dropdownEl.classList.remove('hidden');
          inputEl.focus();
        } else {
          dropdownEl.classList.add('hidden');
        }
      });
    }
  }

  return {
    DEFAULT_COLORS,
    buildRealAtlas,
    resolveCountryCode,
    getCountryByCode,
    getAllCountryNames,
    getTotalMapCountriesCount,
    canonicalizeCountryName,
    bindCountryCombobox,
    computeCountryData,
    renderWidget
  };
})();
