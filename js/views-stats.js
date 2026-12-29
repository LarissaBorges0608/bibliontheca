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
  let statsMapCountryCode = null;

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
    // Exclui Wishlist e Histórico ("Já foram meus") das métricas do acervo atual!
    const owned = state.books.filter(M.isOwned);
    const formerCount = state.books.filter(M.isFormer).length;
    const totalTitles = owned.length;
    const totalCopies = owned.reduce((sum, b) => sum + ((b.formats || []).length || 1), 0);
    const readBooks = owned.filter(b => b.status === 'read');
    const unreadBooks = owned.filter(b => b.status === 'unread');
    const totalPages = owned.reduce((sum, b) => sum + (Number(b.pages) || 0), 0);
    const nationalCount = owned.filter(b => b.origin === 'national').length;
    const internationalCount = totalTitles - nationalCount;
    const totalInvested = owned.reduce((sum, b) => sum + (Number(b.price) || 0), 0);
    const favCount = owned.filter(b => b.favorite).length;

    const readPct = totalTitles > 0 ? Math.round((readBooks.length / totalTitles) * 100) : 0;
    const natPct = totalTitles > 0 ? Math.round((nationalCount / totalTitles) * 100) : 0;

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

    // 6. Ranking de Autores com mais livros no acervo
    const authorRanking = M.groupAuthors(state.books).slice(0, 8).map((a, idx) => ({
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

    // 10. Acquisitions timeline
    const timelineData = buildTimeline(owned, timelineMode);

    // 11. Progresso de completude das sagas
    const seriesGroups = M.groupSeries(state.books, state.seriesMeta, 'reading');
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
            <span class="da-eyebrow">${icon('sparkles', 13)} Estudo do Acervo • Dark Academia</span>
            <h1 class="page-title" style="color:#f5ede0">Estatísticas da Biblioteca</h1>
            <p class="page-subtitle" style="color:#c7bba8">
              Análise completa do seu acervo atual (${totalTitles} títulos ativos${formerCount > 0 ? ` • ${formerCount} no arquivo histórico excluídos dos cálculos` : ''}).
            </p>
          </div>
          <div class="da-palette-legend" title="Paleta Dark Academia">
            <span style="background:#c9a227" title="Dourado"></span>
            <span style="background:#7f1d1d" title="Bordô"></span>
            <span style="background:#3f6212" title="Verde-Musgo"></span>
            <span style="background:#92400e" title="Bronze"></span>
            <span style="background:#e7dcc8" title="Marfim"></span>
          </div>
        </div>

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
            <div class="kpi-detail da-detail">${readPct}% do acervo já lido</div>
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
            <div class="kpi-detail da-detail">${favCount} favoritado${favCount === 1 ? '' : 's'} ♥ (independente das estrelas)</div>
          </div>
        </section>

        <!-- Pacote Completo de Gráficos Dark Academia -->
        <section class="charts-grid">
          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">1. Proporção por Status</h2>
                <div class="chart-subtitle da-detail">Lido, Não lido, Abandonado e Emprestado</div>
              </div>
            </div>
            ${C.renderDonut(statusData, 'no acervo', totalTitles)}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">2. Formatos e Tipos de Arquivo</h2>
                <div class="chart-subtitle da-detail">Físico, PDF, EPUB, Kindle e Audiolivro (${totalCopies} no total)</div>
              </div>
            </div>
            ${C.renderHorizontalBars(formatCounts, 'exemplar(es)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">3. Gêneros Literários</h2>
                <div class="chart-subtitle da-detail">Gêneros mais presentes na estante</div>
              </div>
            </div>
            ${C.renderHorizontalBars(genreData, 'livro(s)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">4. Paleta de Cores da Estante</h2>
                <div class="chart-subtitle da-detail">Espectro real das lombadas (clique em uma faixa para abrir)</div>
              </div>
            </div>
            ${rainbowOrdered.length > 0 ? `
              <div class="rainbow-strip" aria-label="Espectro de cores da estante">
                ${rainbowOrdered.map(b => `
                  <div class="rainbow-strip-item"
                       style="background:${b.spineColor}"
                       data-open-book="${b.id}"
                       data-tip="<strong>${M.escapeHtml(b.title)}</strong><br>${M.getColorFamilyMeta(M.getColorFamily(b.spineColor)).label} (${b.spineColor})"></div>
                `).join('')}
              </div>
            ` : ''}
            ${C.renderHorizontalBars(colorFamilyData, 'livro(s)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">5. Ranking de Editoras</h2>
                <div class="chart-subtitle da-detail">Editoras com mais livros no acervo</div>
              </div>
            </div>
            ${C.renderHorizontalBars(publisherData, 'livro(s)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">6. Ranking de Autores na Estante</h2>
                <div class="chart-subtitle da-detail">Autores com mais títulos cadastrados no acervo</div>
              </div>
              <button type="button" class="btn btn-xs da-btn" id="stats-go-authors">Galeria completa →</button>
            </div>
            ${C.renderHorizontalBars(authorRanking, 'livro(s)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">7. Origem e Ranking de Países</h2>
                <div class="chart-subtitle da-detail">Nacional vs. Internacional e países de origem</div>
              </div>
            </div>
            ${C.renderDonut(originData, 'títulos', totalTitles)}
            <div style="border-top:1px solid rgba(201,162,39,0.2);padding-top:12px">
              <div style="font-size:0.75rem;font-weight:700;color:#c9a227;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px">Países</div>
              ${C.renderHorizontalBars(countryData, 'livro(s)')}
            </div>
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">8. Idiomas na Biblioteca</h2>
                <div class="chart-subtitle da-detail">Idiomas presentes nas suas edições</div>
              </div>
            </div>
            ${C.renderDonut(languageData, 'idiomas', languageData.length)}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">9. Avaliações dos Livros Lidos</h2>
                <div class="chart-subtitle da-detail">${ratedRead.length} avaliado(s) • Média geral: <strong style="color:#c9a227">${avgRating} ★</strong></div>
              </div>
            </div>
            ${C.renderColumnChart(ratingCols, { height: 185, minColWidth: 56 })}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">10. Completude das Sagas</h2>
                <div class="chart-subtitle da-detail">Progresso de volumes adquiridos por série</div>
              </div>
              <button type="button" class="btn btn-xs da-btn" id="stats-go-series">Ver sagas →</button>
            </div>
            ${seriesCompleteness.length > 0
              ? C.renderHorizontalBars(seriesCompleteness, '%', { isPercent: true, allowZero: true })
              : '<p class="da-detail" style="text-align:center;padding:24px 0">Nenhuma saga cadastrada ainda.</p>'}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">11. Origem da Aquisição</h2>
                <div class="chart-subtitle da-detail">Lojas, sebos, seminovos, presentes, trocas e clubes</div>
              </div>
            </div>
            ${C.renderHorizontalBars(acquisitionSourceData, 'livro(s)')}
          </article>

          <article class="chart-card da-card">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">12. Condição na Chegada</h2>
                <div class="chart-subtitle da-detail">Estado físico dos exemplares ao entrar no acervo</div>
              </div>
            </div>
            ${C.renderDonut(conditionData, 'registrados', conditionData.reduce((s, i) => s + i.value, 0))}
          </article>

          <article class="chart-card da-card full-span" id="stats-world-map-slot" style="padding:0;border:none;background:transparent !important;box-shadow:none !important"></article>

          <article class="chart-card da-card full-span">
            <div class="chart-header">
              <div>
                <h2 class="chart-title da-title">13. Evolução das Aquisições</h2>
                <div class="chart-subtitle da-detail">Barras em bordô = aquisições no período • Linha dourada = crescimento acumulado do acervo</div>
              </div>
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

    container.querySelectorAll('[data-tl-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        timelineMode = btn.dataset.tlMode;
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
        selectedCountryCode: statsMapCountryCode,
        onSelectCountry: code => {
          statsMapCountryCode = code;
          render(container, state, actions);
        }
      });
    }
  }

  return { render };
})();
