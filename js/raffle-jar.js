/* ============================================================
   BIBLIOTHECA — "O Pote das Leituras" (Animação Interativa de Sorteio)
   Etapas:
     1. idle      — Pote de vidro vintage com tampa de cortiça e papéis dobrados
     2. shaking   — Pote sacode suavemente enquanto os papéis se misturam
     3. emerging  — Tampa levanta e um papelzinho dobrado flutua para o centro
     4. unfolded  — Papel se desdobra em pergaminho revelando Título e Autor
     5. cover     — Flip/Fade elegante revelando a capa completa e detalhes
   Respeita prefers-reduced-motion e funciona no Modo Claro e Escuro.
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.RaffleJar = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  // Posições dos papéis dobrados dentro do pote
  const PAPER_SLIPS = [
    { x: 64,  y: 186, w: 34, h: 15, rot: -18, fill: '#f3e7cf', fold: '#d7c39c', anim: 'a' },
    { x: 102, y: 192, w: 36, h: 16, rot: 12,  fill: '#e6d3ad', fold: '#c5a059', anim: 'b' },
    { x: 132, y: 182, w: 32, h: 15, rot: -26, fill: '#efe1c4', fold: '#ccb383', anim: 'c' },
    { x: 74,  y: 168, w: 35, h: 15, rot: 22,  fill: '#dfC58c', fold: '#b89045', anim: 'b' },
    { x: 112, y: 170, w: 34, h: 15, rot: -9,  fill: '#f7eedc', fold: '#d6c19b', anim: 'a' },
    { x: 56,  y: 156, w: 32, h: 14, rot: 14,  fill: '#ead9b8', fold: '#c5a059', anim: 'c' },
    { x: 92,  y: 152, w: 36, h: 15, rot: -15, fill: '#f2e5cb', fold: '#cdb68a', anim: 'a' },
    { x: 128, y: 155, w: 33, h: 14, rot: 20,  fill: '#e4cea2', fold: '#bd964c', anim: 'b' },
    { x: 70,  y: 136, w: 34, h: 14, rot: -22, fill: '#f6ecda', fold: '#d4be96', anim: 'c' },
    { x: 108, y: 138, w: 34, h: 14, rot: 11,  fill: '#e8d6b2', fold: '#c5a059', anim: 'a' },
    { x: 136, y: 138, w: 28, h: 13, rot: -14, fill: '#efe0c0', fold: '#c4a874', anim: 'b' },
    { x: 84,  y: 122, w: 32, h: 13, rot: 8,   fill: '#f4e8d1', fold: '#d1bb92', anim: 'c' }
  ];

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function renderJarSvg(poolCount, phase) {
    const visibleSlips = poolCount <= 0
      ? 0
      : Math.min(PAPER_SLIPS.length, Math.max(3, Math.ceil(poolCount * 1.4)));
    const slips = PAPER_SLIPS.slice(0, visibleSlips);
    const uid = 'jar_' + Math.random().toString(36).slice(2, 6);

    return `
      <div class="jar-scene phase-${phase}" aria-hidden="true">
        ${phase === 'emerging' ? `
          <div class="jar-floating-slip">
            <svg viewBox="0 0 84 44" width="84" height="44">
              <rect x="2" y="4" width="80" height="36" rx="4" fill="#f5ead4" stroke="#C5A059" stroke-width="1.6"/>
              <path d="M2 8 L42 24 L82 8" fill="none" stroke="#C5A059" stroke-width="1.2" opacity="0.8"/>
              <line x1="20" y1="29" x2="64" y2="29" stroke="#C5A059" stroke-width="1" opacity="0.5"/>
              <circle cx="42" cy="23" r="4.5" fill="#881337" stroke="#C5A059" stroke-width="1"/>
            </svg>
          </div>
        ` : ''}

        <svg class="jar-svg" viewBox="0 0 220 245" width="210" height="234" role="img" aria-label="Pote de vidro vintage com papéis de leitura">
          <defs>
            <linearGradient id="${uid}Glass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#C5A059" stop-opacity="0.16"/>
              <stop offset="22%" stop-color="#fff8ea" stop-opacity="0.22"/>
              <stop offset="50%" stop-color="#C5A059" stop-opacity="0.04"/>
              <stop offset="85%" stop-color="#C5A059" stop-opacity="0.10"/>
              <stop offset="100%" stop-color="#C5A059" stop-opacity="0.20"/>
            </linearGradient>
            <linearGradient id="${uid}Cork" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#b58a57"/>
              <stop offset="55%" stop-color="#8d653c"/>
              <stop offset="100%" stop-color="#6b4928"/>
            </linearGradient>
            <clipPath id="${uid}Inner">
              <path d="M52 88 C44 96 42 110 42 126 V196 C42 214 54 222 72 222 H148 C166 222 178 214 178 196 V126 C178 110 176 96 168 88 Z"/>
            </clipPath>
          </defs>

          <!-- Sombra suave na mesa -->
          <ellipse cx="110" cy="232" rx="70" ry="7" fill="currentColor" opacity="0.12"/>

          <!-- Grupo do Pote (sacode na fase shaking) -->
          <g class="jar-body-group">
            <!-- Tampa de cortiça envelhecida (sobe na fase emerging) -->
            <g class="jar-cork-group">
              <path d="M74 28 C74 23 79 20 86 20 H134 C141 20 146 23 146 28 L142 54 H78 Z"
                    fill="url(#${uid}Cork)" stroke="#C5A059" stroke-width="1.35"/>
              <line x1="84" y1="27" x2="136" y2="27" stroke="#e5c887" stroke-opacity="0.35" stroke-width="1"/>
              <line x1="88" y1="36" x2="112" y2="36" stroke="#3b2614" stroke-opacity="0.3" stroke-width="1" stroke-linecap="round"/>
              <line x1="118" y1="42" x2="134" y2="42" stroke="#3b2614" stroke-opacity="0.3" stroke-width="1" stroke-linecap="round"/>
              <circle cx="96" cy="44" r="1.1" fill="#3b2614" opacity="0.32"/>
              <circle cx="126" cy="33" r="1" fill="#3b2614" opacity="0.28"/>
            </g>

            <!-- Fundo do vidro -->
            <path d="M72 52 H148 V64 C148 72 162 78 170 88 C178 97 180 112 180 128 V197 C180 216 166 225 148 225 H72 C54 225 40 216 40 197 V128 C40 112 42 97 50 88 C58 78 72 72 72 64 Z"
                  fill="url(#${uid}Glass)"/>

            <!-- Papéis dobrados dentro do vidro -->
            <g clip-path="url(#${uid}Inner)">
              ${slips.map((s, idx) => `
                <g class="jar-slip jar-slip-${s.anim}" style="--slip-delay:${(idx % 5) * 45}ms; transform-origin:${s.x + s.w / 2}px ${s.y + s.h / 2}px">
                  <g transform="translate(${s.x}, ${s.y}) rotate(${s.rot})">
                    <rect x="0" y="0" width="${s.w}" height="${s.h}" rx="2.5" fill="${s.fill}" stroke="#C5A059" stroke-width="1.1"/>
                    <path d="M1 2 L${(s.w / 2).toFixed(1)} ${(s.h * 0.62).toFixed(1)} L${s.w - 1} 2" fill="none" stroke="${s.fold}" stroke-width="1"/>
                  </g>
                </g>
              `).join('')}
            </g>

            <!-- Contorno fino do pote de vidro -->
            <path d="M72 52 H148 V64 C148 72 162 78 170 88 C178 97 180 112 180 128 V197 C180 216 166 225 148 225 H72 C54 225 40 216 40 197 V128 C40 112 42 97 50 88 C58 78 72 72 72 64 Z"
                  fill="none" stroke="#C5A059" stroke-width="1.8" stroke-linejoin="round"/>

            <!-- Gargalo com aro metálico/vidro duplo -->
            <rect x="65" y="49" width="90" height="8" rx="4" fill="none" stroke="#C5A059" stroke-width="1.6"/>
            <line x1="72" y1="64" x2="148" y2="64" stroke="#C5A059" stroke-opacity="0.55" stroke-width="1.1"/>

            <!-- Reflexos curvos do vidro -->
            <path d="M52 104 C49 116 49 144 50 176" fill="none" stroke="#fff7e6" stroke-opacity="0.45" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M53 186 V195" fill="none" stroke="#fff7e6" stroke-opacity="0.35" stroke-width="2" stroke-linecap="round"/>
            <path d="M168 108 C170 124 170 144 169 162" fill="none" stroke="#C5A059" stroke-opacity="0.28" stroke-width="1.5" stroke-linecap="round"/>

            <!-- Etiqueta vintage discreta no centro do vidro -->
            <g opacity="0.88">
              <rect x="67" y="92" width="86" height="26" rx="4" fill="#1b1511" fill-opacity="0.72" stroke="#C5A059" stroke-width="1"/>
              <rect x="70" y="95" width="80" height="20" rx="2.5" fill="none" stroke="#C5A059" stroke-opacity="0.45" stroke-width="0.7"/>
              <text x="110" y="108.5" text-anchor="middle" fill="#e8d6b2" font-family="Georgia, 'Playfair Display', serif" font-size="8.6" letter-spacing="1.2">LEITURAS</text>
            </g>
          </g>
        </svg>
      </div>
    `;
  }

  function formatSummaryPills(book) {
    return (book.formats || []).map(f => {
      const meta = M.getFormatMeta(f);
      return `<span class="format-pill">${icon(meta.icon, 12)} ${M.escapeHtml(meta.shortLabel)}</span>`;
    }).join('');
  }

  function applyFilters(eligibleBooks, filters, staleMonths, state) {
    const f = filters || {};
    const source = f.source || 'unread';
    const shelves = (state && Array.isArray(state.customShelves)) ? state.customShelves : [];
    let customShelfSet = null;
    if (f.customShelf && f.customShelf !== 'all') {
      const sh = shelves.find(s => s.id === f.customShelf);
      customShelfSet = new Set(sh ? (sh.bookIds || []) : []);
    } else if (source === 'custom_shelf') {
      customShelfSet = new Set(shelves.flatMap(s => s.bookIds || []));
    }

    return eligibleBooks.filter(b => {
      if (customShelfSet && !customShelfSet.has(b.id)) return false;
      if (f.somedayPriority && f.somedayPriority !== 'all') {
        if (source === 'someday') {
          if ((b.somedayPriority || 'someday') !== f.somedayPriority) return false;
        } else if (source === 'unread_and_someday' && b.status === 'someday') {
          if ((b.somedayPriority || 'someday') !== f.somedayPriority) return false;
        }
      }
      if (f.onlyStale && source !== 'someday' && !M.isBookStale(b, staleMonths)) return false;
      if (f.onlyTijolao && (Number(b.pages) || 0) < 500) return false;
      if (f.onlyShort && !((Number(b.pages) || 0) > 0 && (Number(b.pages) || 0) <= 250)) return false;
      if (f.format && f.format !== 'all' && source !== 'someday') {
        if (f.format === 'group_physical' && !M.hasFormatGroup(b, 'physical')) return false;
        else if (f.format === 'group_digital' && !(M.hasFormatGroup(b, 'digital') || M.hasFormatGroup(b, 'audio'))) return false;
        else if (f.format === 'group_audio' && !M.hasFormatGroup(b, 'audio')) return false;
        else if (!f.format.startsWith('group_') && !(b.formats || []).includes(f.format)) return false;
      }
      if (f.genre && f.genre !== 'all' && b.genre !== f.genre) return false;
      if (f.author && f.author !== 'all' && (b.author || '').trim().toLowerCase() !== f.author) return false;
      if (f.series && f.series !== 'all') {
        if (f.series === '__standalone__' && b.seriesName) return false;
        else if (f.series === '__in_series__' && !b.seriesName) return false;
        else if (f.series !== '__standalone__' && f.series !== '__in_series__' && b.seriesName !== f.series) return false;
      }
      if (f.color && f.color !== 'all' && M.getColorFamily(b.spineColor) !== f.color) return false;
      return true;
    });
  }

  /**
   * Monta a experiência completa de "O Pote das Leituras" em qualquer container
   * (usado tanto na aba Sorteio quanto no Modal/Overlay imersivo).
   */
  function mount(hostEl, config) {
    const {
      state,
      actions,
      filters,
      isOverlay,
      onCloseOverlay,
      onFiltersChange
    } = config;

    let phase = 'idle'; // 'idle' | 'shaking' | 'emerging' | 'unfolded' | 'cover'
    let winnerBook = null;
    let lastWinnerId = null;
    let timers = [];

    function clearTimers() {
      timers.forEach(t => clearTimeout(t));
      timers = [];
    }

    function getPoolData() {
      const staleMonths = (state.prefs && state.prefs.staleMonths) || 12;
      const source = filters.source || 'unread';
      const { unreadBooks, candidateBooks, eligible: baseEligible, excluded } = M.evaluateRaffleEligibility(state.books, { source });
      const pool = applyFilters(baseEligible, filters, staleMonths, state);
      const genres = [...new Set(baseEligible.map(b => b.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
      const customShelves = Array.isArray(state.customShelves) ? state.customShelves : [];
      return { unreadBooks, candidateBooks, baseEligible, excluded, pool, genres, customShelves, source };
    }

    function startDraw() {
      const { pool } = getPoolData();
      if (pool.length === 0 || phase === 'shaking' || phase === 'emerging') return;

      clearTimers();
      const candidates = pool.length > 1 && lastWinnerId
        ? pool.filter(b => b.id !== lastWinnerId)
        : pool;
      winnerBook = candidates[Math.floor(Math.random() * candidates.length)];
      lastWinnerId = winnerBook.id;
      if (actions && typeof actions.recordRaffledBook === 'function') {
        actions.recordRaffledBook(winnerBook.id);
      }

      if (prefersReducedMotion()) {
        phase = 'unfolded';
        draw();
        return;
      }

      phase = 'shaking';
      draw();

      timers.push(setTimeout(() => {
        phase = 'emerging';
        draw();
      }, 880));

      timers.push(setTimeout(() => {
        phase = 'unfolded';
        draw();
      }, 1580));
    }

    function resetToJar() {
      clearTimers();
      phase = 'idle';
      winnerBook = null;
      draw();
    }

    function revealCover() {
      if (!winnerBook) return;
      clearTimers();
      phase = 'cover';
      draw();
    }

    function draw() {
      const { candidateBooks, pool, genres, customShelves, source } = getPoolData();
      const bg = winnerBook ? (winnerBook.spineColor || '#881337') : '#881337';
      const fg = M.getContrastText(bg);
      const activeShelfObj = filters.customShelf && filters.customShelf !== 'all'
        ? customShelves.find(s => s.id === filters.customShelf)
        : null;
      const sourceDenominatorLabel = source === 'someday'
        ? `${candidateBooks.length} em Quero Ler`
        : source === 'unread_and_someday'
          ? `${candidateBooks.length} (Acervo + Quero Ler)`
          : source === 'custom_shelf'
            ? (activeShelfObj ? `estante "${activeShelfObj.name}"` : `${customShelves.length} estante(s)`)
            : `${candidateBooks.length} não lidos`;

      const overlayFiltersHtml = isOverlay ? `
        <div class="jar-quick-filters" aria-label="Filtros rápidos do sorteio">
          <div class="segmented-group" role="group" aria-label="Onde sortear">
            <button type="button" class="seg-btn ${source === 'unread' ? 'active' : ''}" data-jar-src="unread">Acervo</button>
            <button type="button" class="seg-btn ${source === 'someday' ? 'active' : ''}" data-jar-src="someday">${icon('bookmark', 12)} Quero Ler</button>
            <button type="button" class="seg-btn ${source === 'unread_and_someday' ? 'active' : ''}" data-jar-src="unread_and_someday">Ambos</button>
            ${customShelves.length > 0 ? `<button type="button" class="seg-btn ${source === 'custom_shelf' ? 'active' : ''}" data-jar-src="custom_shelf">${icon('folder', 12)} Estantes</button>` : ''}
          </div>
          ${(source === 'someday' || source === 'unread_and_someday') ? `
            <select class="form-select jar-genre-select" id="jar-flt-someday-prio" aria-label="Filtrar estante do Quero Ler">
              <option value="all">Quero Ler: Todas as estantes</option>
              ${M.SOMEDAY_PRIORITIES.map(p => `<option value="${p.id}" ${filters.somedayPriority === p.id ? 'selected' : ''}>${M.escapeHtml(p.label)}</option>`).join('')}
            </select>
          ` : ''}
          ${customShelves.length > 0 ? `
            <select class="form-select jar-genre-select" id="jar-flt-custom-shelf" aria-label="Filtrar por estante personalizada">
              <option value="all">${source === 'custom_shelf' ? 'Todas as estantes' : 'Estante: Qualquer'}</option>
              ${customShelves.map(sh => `<option value="${sh.id}" ${filters.customShelf === sh.id ? 'selected' : ''}>${M.escapeHtml(sh.name)}</option>`).join('')}
            </select>
          ` : ''}
          ${source !== 'someday' ? `
            <div class="segmented-group" role="group">
              <button type="button" class="seg-btn ${filters.format === 'all' ? 'active' : ''}" data-jar-fmt="all">Todos</button>
              <button type="button" class="seg-btn ${filters.format === 'group_physical' ? 'active' : ''}" data-jar-fmt="group_physical">${icon('book', 13)} Físicos</button>
              <button type="button" class="seg-btn ${filters.format === 'group_digital' ? 'active' : ''}" data-jar-fmt="group_digital">${icon('tablet', 13)} Digitais</button>
            </div>
          ` : ''}
          <button type="button" class="toggle-chip ${filters.onlyTijolao ? 'active' : ''}" id="jar-flt-tijolao">
            ${icon('bookOpen', 13)} Tijolões (500+ p.)
          </button>
          ${genres.length > 0 ? `
            <select class="form-select jar-genre-select" id="jar-flt-genre" aria-label="Filtrar por gênero">
              <option value="all">Qualquer gênero</option>
              ${genres.map(g => `<option value="${M.escapeHtml(g)}" ${filters.genre === g ? 'selected' : ''}>${M.escapeHtml(g)}</option>`).join('')}
            </select>
          ` : ''}
        </div>
      ` : '';

      let stageContent = '';

      if (phase === 'idle' || phase === 'shaking' || phase === 'emerging') {
        const statusMsg = phase === 'shaking'
          ? 'Sacudindo o pote...'
          : (phase === 'emerging' ? 'Retirando um papelzinho...' : '');

        stageContent = `
          ${overlayFiltersHtml}
          <div class="raffle-counter-pill tabular">
            ${icon('sparkles', 15)}
            <span><strong>${pool.length} elegíveis</strong> de ${M.escapeHtml(sourceDenominatorLabel)}</span>
          </div>

          ${renderJarSvg(pool.length, phase)}

          ${statusMsg ? `<div class="jar-status-whisper">${statusMsg}</div>` : ''}

          ${pool.length === 0 ? `
            <div class="jar-empty-note">
              Nenhum livro elegível com os filtros atuais.
            </div>
          ` : `
            <div class="jar-actions-row">
              <button type="button" class="btn btn-primary jar-cta-btn" id="btn-jar-shake" ${phase !== 'idle' ? 'disabled' : ''}>
                ${icon('sparkles', 16)} ${phase === 'idle' ? 'Sacudir o Pote' : 'Sorteando...'}
              </button>
            </div>
          `}
        `;
      } else if (phase === 'unfolded' && winnerBook) {
        stageContent = `
          <div class="parchment-stage">
            <div class="parchment-slip" id="parchment-reveal-card" role="button" tabindex="0" title="Clique para revelar a capa">
              <div class="parchment-crease"></div>
              <div class="parchment-inner">
                <span class="parchment-eyebrow">O Pote das Leituras</span>
                <h3 class="parchment-title">${M.escapeHtml(winnerBook.title)}</h3>
                <div class="parchment-ornament" aria-hidden="true">
                  <span></span>
                  <svg width="12" height="12" viewBox="0 0 12 12"><path d="M6 0 L7.6 4.4 L12 6 L7.6 7.6 L6 12 L4.4 7.6 L0 6 L4.4 4.4 Z" fill="currentColor"/></svg>
                  <span></span>
                </div>
                <div class="parchment-author">${M.escapeHtml(winnerBook.author)}</div>
                <div class="parchment-hint">Clique no pergaminho para revelar a capa</div>
              </div>
            </div>

            <div class="jar-actions-row">
              <button type="button" class="btn btn-primary" id="btn-jar-open-cover">
                ${icon('bookOpen', 16)} Abrir livro / Ver capa
              </button>
              <button type="button" class="btn btn-secondary" id="btn-jar-redraw">
                ${icon('rotateCcw', 15)} Sortear outro
              </button>
            </div>
          </div>
        `;
      } else if (phase === 'cover' && winnerBook) {
        stageContent = `
          <div class="cover-climax-stage">
            <div class="cover-climax-card">
              <div class="cover-climax-art" style="background:${bg};color:${fg}">
                ${winnerBook.coverUrl
                  ? `<img src="${M.escapeHtml(winnerBook.coverUrl)}" alt="Capa de ${M.escapeHtml(winnerBook.title)}" />`
                  : `<div class="cover-frame"></div>
                     <div class="climax-fallback-title">${M.escapeHtml(winnerBook.title)}</div>
                     <div class="climax-fallback-author">${M.escapeHtml(winnerBook.author)}</div>`}
              </div>

              <div class="cover-climax-info">
                <span class="badge badge-read" style="align-self:flex-start">${icon('sparkles', 12)} Próxima Leitura</span>
                <h3 class="cover-climax-title">${M.escapeHtml(winnerBook.title)}</h3>
                <div class="cover-climax-author">${M.escapeHtml(winnerBook.author)}</div>

                <div class="cover-climax-meta">
                  ${winnerBook.status === 'someday'
                    ? `<span class="format-pill">${icon('bookmark', 12)} Quero Ler • ${M.escapeHtml(M.getSomedayPriorityMeta(winnerBook.somedayPriority).shortLabel)}</span>`
                    : formatSummaryPills(winnerBook)}
                  ${winnerBook.pages ? `<span class="format-pill">${winnerBook.pages} págs.</span>` : ''}
                  ${winnerBook.genre ? `<span class="format-pill">${M.escapeHtml(winnerBook.genre)}</span>` : ''}
                  ${customShelves.filter(sh => (sh.bookIds || []).includes(winnerBook.id)).slice(0, 2).map(sh => `<span class="format-pill">${icon('folder', 11)} ${M.escapeHtml(sh.name)}</span>`).join('')}
                </div>

                ${winnerBook.location ? `
                  <div class="table-meta" style="display:flex;align-items:center;gap:5px;color:var(--text-secondary)">
                    ${icon('mapPin', 13)} <span>${M.escapeHtml(winnerBook.location)}</span>
                  </div>
                ` : ''}

                <div class="jar-actions-row" style="justify-content:flex-start;margin-top:8px">
                  <button type="button" class="btn btn-primary btn-sm" id="btn-jar-detail">
                    ${icon('eye', 15)} Ver ficha completa
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-jar-another">
                    ${icon('rotateCcw', 14)} Sortear outro
                  </button>
                  ${isOverlay ? `
                    <button type="button" class="btn btn-ghost btn-sm" id="btn-jar-close-climax">
                      Fechar
                    </button>
                  ` : ''}
                </div>
              </div>
            </div>
          </div>
        `;
      }

      hostEl.innerHTML = `<div class="raffle-jar-wrap">${stageContent}</div>`;

      // Bindings da etapa atual
      if (isOverlay) {
        hostEl.querySelectorAll('[data-jar-src]').forEach(btn => {
          btn.addEventListener('click', () => {
            filters.source = btn.dataset.jarSrc;
            if (filters.source !== 'someday' && filters.source !== 'unread_and_someday') {
              filters.somedayPriority = 'all';
            }
            if (onFiltersChange) onFiltersChange();
            resetToJar();
          });
        });
        const sdPrioSel = hostEl.querySelector('#jar-flt-someday-prio');
        if (sdPrioSel) {
          sdPrioSel.addEventListener('change', () => {
            filters.somedayPriority = sdPrioSel.value;
            if (onFiltersChange) onFiltersChange();
            resetToJar();
          });
        }
        const csSel = hostEl.querySelector('#jar-flt-custom-shelf');
        if (csSel) {
          csSel.addEventListener('change', () => {
            filters.customShelf = csSel.value;
            if (onFiltersChange) onFiltersChange();
            resetToJar();
          });
        }
        hostEl.querySelectorAll('[data-jar-fmt]').forEach(btn => {
          btn.addEventListener('click', () => {
            filters.format = btn.dataset.jarFmt;
            if (onFiltersChange) onFiltersChange();
            resetToJar();
          });
        });
        const tijBtn = hostEl.querySelector('#jar-flt-tijolao');
        if (tijBtn) {
          tijBtn.addEventListener('click', () => {
            filters.onlyTijolao = !filters.onlyTijolao;
            if (onFiltersChange) onFiltersChange();
            resetToJar();
          });
        }
        const genSel = hostEl.querySelector('#jar-flt-genre');
        if (genSel) {
          genSel.addEventListener('change', () => {
            filters.genre = genSel.value;
            if (onFiltersChange) onFiltersChange();
            resetToJar();
          });
        }
      }

      const shakeBtn = hostEl.querySelector('#btn-jar-shake');
      if (shakeBtn) shakeBtn.addEventListener('click', startDraw);

      const jarScene = hostEl.querySelector('.jar-scene.phase-idle');
      if (jarScene && pool.length > 0) {
        jarScene.style.cursor = 'pointer';
        jarScene.title = 'Clique para sacudir o pote';
        jarScene.addEventListener('click', startDraw);
      }

      const parchmentCard = hostEl.querySelector('#parchment-reveal-card');
      if (parchmentCard) {
        parchmentCard.addEventListener('click', revealCover);
        parchmentCard.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            revealCover();
          }
        });
      }

      const openCoverBtn = hostEl.querySelector('#btn-jar-open-cover');
      if (openCoverBtn) openCoverBtn.addEventListener('click', revealCover);

      const redrawBtn = hostEl.querySelector('#btn-jar-redraw');
      if (redrawBtn) redrawBtn.addEventListener('click', resetToJar);

      const anotherBtn = hostEl.querySelector('#btn-jar-another');
      if (anotherBtn) anotherBtn.addEventListener('click', resetToJar);

      const detailBtn = hostEl.querySelector('#btn-jar-detail');
      if (detailBtn && winnerBook) {
        detailBtn.addEventListener('click', () => {
          clearTimers();
          actions.openBookDetail(winnerBook.id);
        });
      }

      const closeClimaxBtn = hostEl.querySelector('#btn-jar-close-climax');
      if (closeClimaxBtn && onCloseOverlay) {
        closeClimaxBtn.addEventListener('click', () => {
          clearTimers();
          onCloseOverlay();
        });
      }
    }

    draw();

    return {
      destroy: clearTimers,
      startDraw,
      revealCover,
      resetToJar,
      getState: () => ({ phase, winnerBook })
    };
  }

  function renderModal(dialogEl, state, actions, initialFilters) {
    const filters = {
      source: 'unread',
      somedayPriority: 'all',
      customShelf: 'all',
      onlyStale: false,
      onlyTijolao: false,
      onlyShort: false,
      format: 'all',
      genre: 'all',
      author: 'all',
      series: 'all',
      color: 'all',
      ...(initialFilters || {})
    };

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('sparkles', 12)} O Pote das Leituras</span>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>
      <div class="modal-body jar-modal-body" id="jar-modal-stage"></div>
    `;

    const stageEl = dialogEl.querySelector('#jar-modal-stage');
    const instance = mount(stageEl, {
      state,
      actions,
      filters,
      isOverlay: true,
      onCloseOverlay: () => actions.closeModal()
    });

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', () => {
      instance.destroy();
      actions.closeModal();
    });

    return instance;
  }

  return {
    applyFilters,
    mount,
    renderModal
  };
})();
