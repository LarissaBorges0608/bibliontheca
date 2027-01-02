/* ============================================================
   BIBLIOTHECA — Estatísticas da Biblioteca (Estilizadas em Dark Academia)
   Paleta exclusiva: Dourado (#c9a227), Bordô (#7f1d1d/#881337),
   Verde-Musgo (#3f6212/#4d7c0f), Bronze (#92400e/#b45309) e Marfim (#e7dcc8)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewStats = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;
  const C = window.LibApp.Charts;
  const DA = C.DARK_ACADEMIA_PALETTE;

  let timelineMode = 'year'; // 'year' | 'month'
  let towerMode = 'read_year'; // 'read_year' | 'unread'
  let statsMapCountryCode = null;

  function calcBookThicknessCm(pages) {
    const p = Number(pages) > 0 ? Number(pages) : 260;
    return Number((p * 0.006 + 0.3).toFixed(2));
  }

  function formatTowerHeight(cm) {
    const val = Number(cm) || 0;
    if (val >= 100) {
      const mStr = (val / 100).toFixed(2).replace('.', ',');
      return `${val.toFixed(1).replace('.', ',')} cm (${mStr} m)`;
    }
    return `${val.toFixed(1).replace('.', ',')} cm`;
  }

  function getTowerHeightComparison(cm, isUnread) {
    if (cm <= 0) return isUnread ? 'Sua fila de leitura está em dia!' : 'Conclua livros neste ano para começar a empilhar sua torre.';
    if (cm < 12) return 'Uma charmosa pilha de cabeceira.';
    if (cm < 30) return 'Já alcança a altura de uma garrafa de vinho.';
    if (cm < 55) return 'Quase a altura de um banquinho de biblioteca.';
    if (cm < 90) return 'Equivalente à altura de uma escrivaninha de leitura!';
    if (cm < 150) return 'Uma torre digna de biblioteca particular!';
    return 'Uma coluna monumental maior que uma estante inteira!';
  }

  function countBy(list, getter) {
    const map = new Map();
    list.forEach(item => {
      const k = getter(item);
      if (!k) return;
      map.set(k, (map.get(k) || 0) + 1);
    });
    return [...map.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, 'pt-BR'));
  }

  function buildTimeline(ownedBooks, mode) {
    const dated = ownedBooks.filter(b => b.acquisitionDate && /^\d{4}-\d{2}/.test(b.acquisitionDate));
    if (dated.length === 0) return [];

    const map = new Map();
    dated.forEach(b => {
      const key = mode === 'year' ? b.acquisitionDate.slice(0, 4) : b.acquisitionDate.slice(0, 7);
      map.set(key, (map.get(key) || 0) + 1);
    });

    const sortedKeys = [...map.keys()].sort();
    let acc = 0;
    const monthsPT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    return sortedKeys.map(k => {
      const value = map.get(k);
      acc += value;
      let label = k;
      let shortLabel = k;
      if (mode === 'month') {
        const [y, m] = k.split('-');
        const mName = monthsPT[Number(m) - 1] || m;
        label = `${mName}/${y}`;
        shortLabel = `${mName}/${y.slice(2)}`;
      }
      return { label, shortLabel, value, cumulative: acc, color: '#7f1d1d' };
    });
  }

  function render(container, state, actions) {
    // Exclui Wishlist e Quero Ler das métricas do acervo atual!
    const allOwned = state.books.filter(M.isOwned);
    const physicalOwned = allOwned.filter(M.isPhysicalBook);
    const digitalOwned = allOwned.filter(M.isDigitalAudioBook);
    const digitalOnlyCount = allOwned.filter(M.isDigitalOnlyBook).length;

    const physReadCount = physicalOwned.filter(b => b.status === 'read').length;
    const physUnreadCount = physicalOwned.filter(b => b.status === 'unread').length;
    const physUnreadPct = physicalOwned.length > 0 ? Math.round((physUnreadCount / physicalOwned.length) * 100) : 0;

    const digReadCount = digitalOwned.filter(b => b.status === 'read').length;
    const digUnreadCount = digitalOwned.filter(b => b.status === 'unread').length;

    const statsSpace = ['physical', 'digital', 'both'].includes(state.prefs.statsSpace) ? state.prefs.statsSpace : 'both';
    const owned = statsSpace === 'physical'
      ? physicalOwned
      : (statsSpace === 'digital' ? digitalOwned : allOwned);

    const totalTitles = owned.length;
    const totalCopies = owned.reduce((sum, b) => sum + ((b.formats || []).length || 1), 0);
    const readBooks = owned.filter(b => b.status === 'read');
    const unreadBooks = owned.filter(b => b.status === 'unread');
    const totalPages = owned.reduce((sum, b) => sum + (Number(b.pages) || 0), 0);
    const nationalCount = owned.filter(b => b.origin === 'national').length;
    const internationalCount = owned.filter(b => b.origin === 'international').length;
    const totalInvested = owned.reduce((sum, b) => sum + (Number(b.price) || 0), 0);
    const favCount = owned.filter(b => b.favorite).length;

    const readPct = totalTitles > 0 ? Math.round((readBooks.length / totalTitles) * 100) : 0;
    const natPct = totalTitles > 0 ? Math.round((nationalCount / totalTitles) * 100) : 0;

    const spaceLabelMap = {
      physical: 'Estante Física',
      digital: 'Acervo Digital / Kindle',
      both: 'Acervo Completo'
    };

    // 1. Status distribution (Dark Academia colors)
    const statusColors = { read: '#3f6212', unread: '#c9a227', abandoned: '#7f1d1d', loaned: '#92400e' };
    const statusData = M.STATUS_OPTIONS.filter(s => s.owned).map(s => ({
      label: s.shortLabel,
      value: owned.filter(b => b.status === s.id).length,
      color: statusColors[s.id] || '#b45309'
    }));

    // 2. Detailed format / file type distribution
    const formatCounts = M.FORMAT_OPTIONS.map((f, idx) => ({
      label: f.label,
      value: owned.filter(b => (b.formats || []).includes(f.id)).length,
      color: DA[idx % DA.length]
    })).filter(f => f.value > 0).sort((a, b) => b.value - a.value);

    // 3. Genres
    const genreData = countBy(owned, b => b.genre || 'Sem gênero').map((g, idx) => ({
      ...g,
      color: DA[idx % DA.length]
    }));

    // 4. Shelf Color Palette (rainbow strip + family distribution in DA bars with swatch dot)
    const rainbowOrdered = [...owned].sort((a, b) => M.getRainbowSortScore(a.spineColor) - M.getRainbowSortScore(b.spineColor));
    const colorFamilyData = M.COLOR_FAMILIES.map((fam, idx) => ({
      label: fam.label,
      value: owned.filter(b => M.getColorFamily(b.spineColor) === fam.id).length,
      color: DA[idx % DA.length],
      swatch: fam.swatch
    })).filter(c => c.value > 0).sort((a, b) => b.value - a.value);

    // 5. Publishers
    const publisherData = countBy(owned, b => b.publisher || 'Não informada')
      .slice(0, 10)
      .map((p, idx) => ({ ...p, color: DA[(idx + 1) % DA.length] }));

    // 6. Ranking de Autores com mais livros no escopo selecionado
    const authorRanking = M.groupAuthors(owned).slice(0, 8).map((a, idx) => ({
      label: a.name,
      value: a.total,
      color: DA[(idx + 2) % DA.length],
      rightLabel: `${a.total} livro${a.total === 1 ? '' : 's'} <span style="opacity:0.75;font-weight:500">(${a.read} lido${a.read === 1 ? '' : 's'})</span>`,
      tooltip: `<strong>${M.escapeHtml(a.name)}</strong><br>${a.total} livro(s) na estante • ${a.read} lido(s) • ${a.unread} pendente(s)`
    }));

    // 7. Origin (National vs International) + Countries
    const originData = [
      { label: 'Nacional (Brasil)', value: nationalCount, color: '#3f6212' },
      { label: 'Internacional', value: internationalCount, color: '#7f1d1d' }
    ];
    const countryData = countBy(owned, b => b.country || (b.origin === 'national' ? 'Brasil' : 'Não informado'))
      .map((c, idx) => ({ ...c, color: DA[idx % DA.length] }));

    // 8. Languages
    const languageData = countBy(owned, b => b.language || 'Não informado').map((item, idx) => ({
      ...item,
      color: [DA[0], DA[1], DA[2], DA[3], DA[4]][idx % 5]
    }));

    // 9. Ratings of read books (suporta notas decimais como 4,5 ★)
    const ratedRead = readBooks.filter(b => Number(b.rating) > 0);
    const avgRating = ratedRead.length > 0
      ? (ratedRead.reduce((s, b) => s + Number(b.rating), 0) / ratedRead.length).toFixed(1).replace('.', ',')
      : '—';
    const presentHalfStars = [...new Set(ratedRead.map(b => Number(b.rating)).filter(r => !Number.isInteger(r)))];
    const ratingSteps = [...new Set([1, 2, 3, 4, 5, ...presentHalfStars])].sort((a, b) => a - b);
    const ratingCols = ratingSteps.map(val => ({
      label: `${M.formatRating(val)} ${val === 1 ? 'Estrela' : 'Estrelas'}`,
      shortLabel: `${M.formatRating(val)}★`,
      value: ratedRead.filter(b => Number(b.rating) === val).length,
      color: val >= 4.5 ? '#c9a227' : (val >= 4 ? '#4d7c0f' : (val >= 3 ? '#b45309' : (val >= 2 ? '#92400e' : '#7f1d1d')))
    }));

    // 10. Acquisitions timeline + Leituras & Releituras por ano (considerando cada leitura individual)
    const timelineData = buildTimeline(owned, timelineMode);
    const allReadingEntries = owned.flatMap(b => M.getBookReadingEntries(b));
    const totalRereads = owned.reduce((sum, b) => {
      const cnt = M.getBookReadingEntries(b).length;
      return sum + (cnt > 1 ? cnt - 1 : 0);
    }, 0);
    const readingsYearMap = new Map();
    allReadingEntries.forEach(entry => {
      const end = String(entry.endDate || '').trim();
      const ym = end.match(/^(\d{4})/);
      if (!ym) return;
      const yr = ym[1];
      readingsYearMap.set(yr, (readingsYearMap.get(yr) || 0) + 1);
    });
    const readingsByYearCols = [...readingsYearMap.keys()].sort().map((yr, idx) => ({
      label: `Ano ${yr}`,
      shortLabel: yr,
      value: readingsYearMap.get(yr),
      color: idx % 2 === 0 ? '#c9a227' : '#3f6212'
    }));

    // 10b. Pilha de Leitura (Torre de Livros) — Lidos no ano atual vs Não Lidos
    const curYear = new Date().getFullYear();
    const curYearStr = String(curYear);
    const towerReadYearItems = allReadingEntries
      .filter(entry => {
        const end = String(entry.endDate || '').trim();
        return end === curYearStr || end.startsWith(`${curYearStr}-`);
      })
      .sort((a, b) => String(b.endDate || '').localeCompare(String(a.endDate || '')))
      .map(entry => ({
        book: entry.book,
        endDate: entry.endDate,
        pages: Number(entry.book.pages) || 0,
        cm: calcBookThicknessCm(entry.book.pages)
      }));
    const towerUnreadItems = [...unreadBooks]
      .sort((a, b) => (Number(b.pages) || 0) - (Number(a.pages) || 0))
      .map(b => ({
        book: b,
        endDate: '',
        pages: Number(b.pages) || 0,
        cm: calcBookThicknessCm(b.pages)
      }));
    const towerItems = towerMode === 'unread' ? towerUnreadItems : towerReadYearItems;
    const towerTotalCm = Number(towerItems.reduce((sum, it) => sum + it.cm, 0).toFixed(1));
    const towerTotalPages = towerItems.reduce((sum, it) => sum + it.pages, 0);
    const towerCmShort = `${towerTotalCm.toFixed(1).replace('.', ',')} cm`;
    const towerPhrase = towerMode === 'unread'
      ? `Você tem <strong>${towerCmShort}</strong> de livros aguardando leitura`
      : `Você leu <strong>${towerCmShort}</strong> de livros em ${curYear}`;
    const towerDisplayItems = towerItems.slice(0, 36);
    const towerHiddenCount = Math.max(0, towerItems.length - towerDisplayItems.length);

    // 11. Progresso de completude das sagas no escopo selecionado
    const seriesGroups = M.groupSeries(owned, state.seriesMeta, 'reading');
    const seriesCompleteness = seriesGroups.map((s, idx) => ({
      label: s.name,
      value: s.ownedPct,
      color: s.ownedPct >= 100 ? '#3f6212' : DA[(idx + 0) % DA.length],
      rightLabel: `${s.ownedMainCount}/${s.expectedTotal} vols. <span style="opacity:0.75">(${s.ownedPct}%)</span>`,
      tooltip: `<strong>${M.escapeHtml(s.name)}</strong><br>${s.ownedMainCount} de ${s.expectedTotal} volumes principais no acervo (${s.ownedPct}%) • ${s.readCount} lido(s)`
    }));

    // 12. Origem da Aquisição & Condição na Chegada
    const acquisitionSourceData = M.ACQUISITION_SOURCES.map((src, idx) => ({
      label: src.label,
      value: owned.filter(b => b.acquisitionSource === src.id).length,
      color: DA[idx % DA.length]
    })).filter(x => x.value > 0).sort((a, b) => b.value - a.value);

    const conditionData = M.ARRIVAL_CONDITIONS.map((cond, idx) => ({
      label: cond.label,
      value: owned.filter(b => b.arrivalCondition === cond.id).length,
      color: [DA[2], DA[0], DA[3], DA[1]][idx % 4]
    })).filter(x => x.value > 0);

    container.innerHTML = `
      <div class="da-stats-shell">
        <div class="page-header da-header">
          <div>
            <span class="da-eyebrow">${icon('barChart', 13)} ${spaceLabelMap[statsSpace]}</span>
            <h1 class="page-title" style="color:#f5ede0">Estatísticas</h1>
            <p class="page-subtitle" style="color:#c7bba8;display:flex;align-items:center;gap:7px">
              <span>${totalTitles} ${totalTitles === 1 ? 'título neste recorte' : 'títulos neste recorte'}</span>
            </p>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px">
            <div class="segmented-group da-seg" role="group" aria-label="Filtrar estatísticas por acervo">
              <button type="button" class="seg-btn ${statsSpace === 'physical' ? 'active' : ''}" data-stats-space="physical">
                Apenas Físicos (${physicalOwned.length})
              </button>
              <button type="button" class="seg-btn ${statsSpace === 'digital' ? 'active' : ''}" data-stats-space="digital">
                Apenas Digitais / Kindle (${digitalOwned.length})
              </button>
              <button type="button" class="seg-btn ${statsSpace === 'both' ? 'active' : ''}" data-stats-space="both">
                Ambos (${allOwned.length})
              </button>
            </div>
            <div class="da-palette-legend" aria-hidden="true">
              <span style="background:#c9a227" title="Dourado"></span>
              <span style="background:#7f1d1d" title="Bordô"></span>
              <span style="background:#3f6212" title="Verde-Musgo"></span>
              <span style="background:#92400e" title="Bronze"></span>
              <span style="background:#e7dcc8" title="Marfim"></span>
            </div>
          </div>
        </div>

        <!-- Separação Clara: Estante Física vs. Acervo Digital -->
        <section class="da-space-summary-grid" aria-label="Resumo separado por espaço">
          <div class="da-space-card ${statsSpace === 'physical' ? 'active' : ''}" data-stats-space="physical">
            <div class="da-space-head">
              <span class="da-space-title">${icon('book', 16)} Estante Física</span>
              <strong class="da-space-num">${physicalOwned.length}</strong>
            </div>
            <div class="da-detail">
              ${physReadCount} lidos • <strong>${physUnreadCount} não lidos</strong> (${physUnreadPct}% da estante física)
            </div>
          </div>
          <div class="da-space-card ${statsSpace === 'digital' ? 'active' : ''}" data-stats-space="digital">
            <div class="da-space-head">
              <span class="da-space-title">${icon('tablet', 16)} Acervo Digital (Kindle / eBooks / Áudio)</span>
              <strong class="da-space-num">${digitalOwned.length}</strong>
            </div>
            <div class="da-detail">
              ${digReadCount} lidos • ${digUnreadCount} não lidos${digitalOnlyCount !== digitalOwned.length ? ` • ${digitalOnlyCount} exclusivos digitais` : ''}
            </div>
          </div>
        </section>

        <!-- KPIs Dark Academia -->
        <section class="kpi-grid kpi-grid-5" aria-label="Resumo estatístico">
          <div class="kpi-card da-card">
            <div class="kpi-top">
              <span class="kpi-label da-label">Títulos no Acervo</span>
              <span class="kpi-icon da-icon">${icon('library', 16)}</span>
            </div>
            <div class="kpi-value da-val">${totalTitles}</div>
            <div class="kpi-detail da-detail">${totalCopies} exemplares / arquivos</div>
          </div>

          <div class="kpi-card da-card">
            <div class="kpi-top">
              <span class="kpi-label da-label">Lidos vs. Não Lidos</span>
              <span class="kpi-icon da-icon">${icon('checkCircle', 16)}</span>
            </div>
            <div class="kpi-value da-val">${readBooks.length} <span style="font-size:1rem;opacity:0.6;font-family:var(--font-sans)">/ ${unreadBooks.length}</span></div>
            <div class="kpi-detail da-detail">${readPct}% do acervo já lido${totalRereads > 0 ? ` • +${totalRereads} releitura${totalRereads === 1 ? '' : 's'}` : ''}</div>
          </div>

          <div class="kpi-card da-card">
            <div class="kpi-top">
              <span class="kpi-label da-label">Total de Páginas</span>
              <span class="kpi-icon da-icon">${icon('bookOpen', 16)}</span>
            </div>
            <div class="kpi-value da-val">${totalPages.toLocaleString('pt-BR')}</div>
            <div class="kpi-detail da-detail">Média de ${totalTitles ? Math.round(totalPages / totalTitles) : 0} págs./livro</div>
          </div>

          <div class="kpi-card da-card">
            <div class="kpi-top">
              <span class="kpi-label da-label">Nacional vs. Inter.</span>
              <span class="kpi-icon da-icon">${icon('globe', 16)}</span>
            </div>
            <div class="kpi-value da-val">${nationalCount} <span style="font-size:1rem;opacity:0.6;font-family:var(--font-sans)">/ ${internationalCount}</span></div>
            <div class="kpi-detail da-detail">${natPct}% autores brasileiros</div>
          </div>

          <div class="kpi-card da-card">
            <div class="kpi-top">
              <span class="kpi-label da-label">Investido & Favoritados</span>
              <span class="kpi-icon da-icon">${icon('heartFilled', 16)}</span>
            </div>
            <div class="kpi-value da-val" style="font-size:1.45rem">${totalInvested > 0 ? M.formatCurrencyBRL(totalInvested) : '—'}</div>
            <div class="kpi-detail da-detail">${favCount} favoritado${favCount === 1 ? '' : 's'} ♥</div>
          </div>
        </section>

        <!-- Gráficos -->
        <section class="charts-grid">
          <!-- Pilha de Leitura (Torre Física de Livros) -->
          <article class="chart-card da-card full-span" id="reading-tower-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">Pilha de Leitura (Torre de Livros)</h2>
                <div class="chart-subtitle da-detail">Espessura realista proporcional às páginas (~0,006 cm/pág. + 0,3 cm de capa)</div>
              </div>
              <div class="segmented-group da-seg" role="group" aria-label="Alternar pilha de leitura">
                <button type="button" class="seg-btn ${towerMode === 'read_year' ? 'active' : ''}" data-tower-mode="read_year">
                  Lidos em ${curYear} (${towerReadYearItems.length})
                </button>
                <button type="button" class="seg-btn ${towerMode === 'unread' ? 'active' : ''}" data-tower-mode="unread">
                  Não Lidos (${towerUnreadItems.length})
                </button>
              </div>
            </div>

            <div class="reading-tower-layout">
              <div class="reading-tower-stage" aria-label="Torre visual de livros empilhados">
                ${towerItems.length === 0 ? `
                  <div class="reading-tower-empty">
                    ${icon('layers', 28)}
                    <p>${towerMode === 'unread' ? 'Nenhum livro não lido neste recorte.' : `Nenhum livro concluído com data de ${curYear} ainda.`}</p>
                  </div>
                ` : `
                  <div class="reading-tower-stack">
                    ${towerHiddenCount > 0 ? `<div class="tower-more-pill">+ ${towerHiddenCount} livro${towerHiddenCount === 1 ? '' : 's'} na pilha</div>` : ''}
                    ${towerDisplayItems.map((it, idx) => {
                      const b = it.book;
                      const bg = b.spineColor || '#4a3a2c';
                      const fg = M.getContrastText(bg);
                      const effPages = it.pages > 0 ? it.pages : 260;
                      const scaleFactor = towerDisplayItems.length > 18 ? 0.72 : 1;
                      const slabH = Math.max(16, Math.min(44, Math.round((12 + effPages * 0.042) * scaleFactor)));
                      const hash = (b.title || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
                      const widthPct = 78 + ((hash + idx * 7) % 21);
                      const shiftPx = ((hash + idx * 13) % 13) - 6;
                      const cmTxt = `${it.cm.toFixed(1).replace('.', ',')} cm`;
                      const tip = `<strong>${M.escapeHtml(b.title)}</strong><br>${M.escapeHtml(b.author || '')}<br>${it.pages ? `${it.pages} págs.` : 'Págs. não inf.'} • ~${cmTxt}`;
                      return `
                        <button type="button"
                                class="tower-book-slab"
                                data-open-book="${b.id}"
                                data-tip="${tip}"
                                style="background:${bg};color:${fg};height:${slabH}px;width:${widthPct}%;transform:translateX(${shiftPx}px)">
                          <span class="tower-slab-title">${M.escapeHtml(b.title)}</span>
                          <span class="tower-slab-meta tabular">${it.pages ? `${it.pages}p` : cmTxt}</span>
                        </button>
                      `;
                    }).join('')}
                  </div>
                  <div class="reading-tower-base" aria-hidden="true"></div>
                `}
              </div>

              <div class="reading-tower-metrics">
                <div class="tower-eyebrow">${towerMode === 'unread' ? 'Pilha Pendente' : `Altura Lida em ${curYear}`}</div>
                <div class="tower-height-big tabular">${M.escapeHtml(formatTowerHeight(towerTotalCm))}</div>
                <p class="tower-fun-phrase">${towerPhrase}</p>
                <p class="tower-comparison">${M.escapeHtml(getTowerHeightComparison(towerTotalCm, towerMode === 'unread'))}</p>
                <div class="tower-stats-pills">
                  <span class="tower-stat-pill tabular">${icon('book', 13)} ${towerItems.length} ${towerItems.length === 1 ? 'volume' : 'volumes'}</span>
                  <span class="tower-stat-pill tabular">${icon('bookOpen', 13)} ${towerTotalPages.toLocaleString('pt-BR')} páginas</span>
                </div>
              </div>
            </div>
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <h2 class="chart-title da-title">Status do Acervo</h2>
            </div>
            ${C.renderDonut(statusData, 'no acervo', totalTitles)}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">Formatos e Arquivos</h2>
                <div class="chart-subtitle da-detail">${totalCopies} exemplares</div>
              </div>
            </div>
            ${C.renderHorizontalBars(formatCounts, 'exemplar(es)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <h2 class="chart-title da-title">Gêneros Literários</h2>
            </div>
            ${C.renderHorizontalBars(genreData, 'livro(s)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <h2 class="chart-title da-title">Paleta da Estante</h2>
            </div>
            ${rainbowOrdered.length > 0 ? `
              <div class="rainbow-strip" aria-label="Espectro de cores da estante">
                ${rainbowOrdered.map(b => `
                  <div class="rainbow-strip-item"
                       style="background:${b.spineColor}"
                       data-open-book="${b.id}"
                       data-tip="<strong>${M.escapeHtml(b.title)}</strong><br>${M.getColorFamilyMeta(M.getColorFamily(b.spineColor)).label}"></div>
                `).join('')}
              </div>
            ` : ''}
            ${C.renderHorizontalBars(colorFamilyData, 'livro(s)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <h2 class="chart-title da-title">Editoras</h2>
            </div>
            ${C.renderHorizontalBars(publisherData, 'livro(s)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <h2 class="chart-title da-title">Autores na Estante</h2>
              <button type="button" class="btn btn-xs da-btn" id="stats-go-authors">Galeria →</button>
            </div>
            ${C.renderHorizontalBars(authorRanking, 'livro(s)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <h2 class="chart-title da-title">Origem e Países</h2>
            </div>
            ${C.renderDonut(originData, 'títulos', totalTitles)}
            <div style="border-top:1px solid rgba(201,162,39,0.2);padding-top:12px">
              <div style="font-size:0.75rem;font-weight:700;color:#c9a227;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px">Países</div>
              ${C.renderHorizontalBars(countryData, 'livro(s)')}
            </div>
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <h2 class="chart-title da-title">Idiomas</h2>
            </div>
            ${C.renderDonut(languageData, 'idiomas', languageData.length)}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">Avaliações</h2>
                <div class="chart-subtitle da-detail">Média: <strong style="color:#c9a227">${avgRating} ★</strong></div>
              </div>
            </div>
            ${C.renderColumnChart(ratingCols, { height: 185, minColWidth: 56 })}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <h2 class="chart-title da-title">Completude das Sagas</h2>
              <button type="button" class="btn btn-xs da-btn" id="stats-go-series">Ver sagas →</button>
            </div>
            ${seriesCompleteness.length > 0
              ? C.renderHorizontalBars(seriesCompleteness, '%', { isPercent: true, allowZero: true })
              : '<p class="da-detail" style="text-align:center;padding:24px 0">Nenhuma saga cadastrada.</p>'}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <h2 class="chart-title da-title">Origem da Aquisição</h2>
            </div>
            ${C.renderHorizontalBars(acquisitionSourceData, 'livro(s)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <h2 class="chart-title da-title">Condição na Chegada</h2>
            </div>
            ${C.renderDonut(conditionData, 'registrados', conditionData.reduce((s, i) => s + i.value, 0))}
          </article>

          <article class="chart-card da-card full-span" id="stats-world-map-slot" style="padding:0;border:none;background:transparent !important;box-shadow:none !important"></article>

          <article class="chart-card da-card full-span">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">Leituras & Releituras por Ano</h2>
                <div class="chart-subtitle da-detail">
                  ${allReadingEntries.length} ${allReadingEntries.length === 1 ? 'leitura concluída' : 'leituras concluídas'}${totalRereads > 0 ? ` (inclui ${totalRereads} releitura${totalRereads === 1 ? '' : 's'})` : ''}
                </div>
              </div>
            </div>
            ${readingsByYearCols.length > 0
              ? C.renderColumnChart(readingsByYearCols, { height: 195, minColWidth: 62 })
              : '<p class="da-detail" style="text-align:center;padding:24px 0">Registre a data de término nas suas leituras ou releituras para visualizar a evolução anual.</p>'}
          </article>

          <article class="chart-card da-card full-span">
            <div class="chart-header">
              <h2 class="chart-title da-title">Evolução das Aquisições</h2>
              <div class="segmented-group da-seg">
                <button type="button" class="seg-btn ${timelineMode === 'year' ? 'active' : ''}" data-tl-mode="year">Por Ano</button>
                <button type="button" class="seg-btn ${timelineMode === 'month' ? 'active' : ''}" data-tl-mode="month">Por Mês</button>
              </div>
            </div>
            ${C.renderColumnChart(timelineData, { height: 215, minColWidth: 58, showCumulative: true })}
          </article>
        </section>
      </div>
    `;

    C.bindTooltips(container);

    container.querySelectorAll('[data-stats-space]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.updatePrefs({ statsSpace: btn.dataset.statsSpace });
      });
    });

    container.querySelectorAll('[data-tl-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        timelineMode = btn.dataset.tlMode;
        render(container, state, actions);
      });
    });

    container.querySelectorAll('[data-tower-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        towerMode = btn.dataset.towerMode;
        render(container, state, actions);
      });
    });

    container.querySelectorAll('[data-open-book]').forEach(el => {
      el.addEventListener('click', () => actions.openBookDetail(el.dataset.openBook));
    });

    const goAuth = container.querySelector('#stats-go-authors');
    if (goAuth) goAuth.addEventListener('click', () => actions.navigate('authors'));
    const goSer = container.querySelector('#stats-go-series');
    if (goSer) goSer.addEventListener('click', () => actions.navigate('series'));

    const statsMapSlot = container.querySelector('#stats-world-map-slot');
    if (statsMapSlot && window.LibApp.WorldMap) {
      window.LibApp.WorldMap.renderWidget(statsMapSlot, state, actions, {
        darkAcademia: true,
        books: owned,
        selectedCountryCode: statsMapCountryCode,
        onSelectCountry: code => {
          statsMapCountryCode = code;
          render(container, state, actions);
        }
      });
    }
  }

  return { render, calcBookThicknessCm };
})();
