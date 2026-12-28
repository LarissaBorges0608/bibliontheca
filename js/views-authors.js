/* ============================================================
   BIBLIOTHECA — Galeria de Autores (Perfis com Foto/Bio + Mapa-Múndi Interativo)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ViewAuthors = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  let sortBy = 'total'; // 'total' | 'read' | 'pct' | 'alpha'
  let searchQuery = '';
  let onlyFavorites = false;
  let selectedCountryCode = null;

  const AVATAR_TONES = ['#7f1d1d', '#92400e', '#3f6212', '#881337', '#a16207', '#365314', '#78350f'];

  function getInitials(name) {
    const parts = (name || '?').trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function buildEnrichedAuthors(books, authorsMeta) {
    const meta = authorsMeta || {};
    const baseOwned = M.groupAuthors(books);
    const byKey = new Map();

    baseOwned.forEach(a => {
      const prof = meta[a.key] || {};
      const wishBooks = books.filter(b => b.status === 'wishlist' && (b.author || '').trim().toLowerCase() === a.key);
      byKey.set(a.key, {
        ...a,
        name: prof.name || a.name,
        country: prof.country || a.country,
        photoUrl: prof.photoUrl || '',
        bio: prof.bio || '',
        links: prof.links || '',
        favorite: Boolean(prof.favorite),
        wishlistCount: wishBooks.length
      });
    });

    // Inclui autores que tenham apenas livros na Wishlist ou perfil salvo manualmente
    books.filter(b => b.status === 'wishlist' && b.author).forEach(b => {
      const key = b.author.trim().toLowerCase();
      if (byKey.has(key)) return;
      const prof = meta[key] || {};
      const wishBooks = books.filter(x => x.status === 'wishlist' && (x.author || '').trim().toLowerCase() === key);
      byKey.set(key, {
        key,
        name: prof.name || b.author.trim(),
        country: prof.country || b.country || (b.origin === 'national' ? 'Brasil' : ''),
        origin: b.origin,
        photoUrl: prof.photoUrl || '',
        bio: prof.bio || '',
        links: prof.links || '',
        favorite: Boolean(prof.favorite),
        books: [],
        total: 0,
        read: 0,
        unread: 0,
        readPct: 0,
        avgRating: 0,
        pages: 0,
        wishlistCount: wishBooks.length
      });
    });

    Object.entries(meta).forEach(([key, prof]) => {
      if (byKey.has(key) || !prof || !prof.name) return;
      byKey.set(key, {
        key,
        name: prof.name,
        country: prof.country || '',
        origin: (prof.country || '').toLowerCase() === 'brasil' ? 'national' : 'international',
        photoUrl: prof.photoUrl || '',
        bio: prof.bio || '',
        links: prof.links || '',
        favorite: Boolean(prof.favorite),
        books: [],
        total: 0,
        read: 0,
        unread: 0,
        readPct: 0,
        avgRating: 0,
        pages: 0,
        wishlistCount: 0
      });
    });

    return [...byKey.values()];
  }

  function sortAuthors(list) {
    const arr = [...list];
    if (sortBy === 'read') return arr.sort((a, b) => b.read - a.read || b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'));
    if (sortBy === 'pct') return arr.sort((a, b) => b.readPct - a.readPct || b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'));
    if (sortBy === 'alpha') return arr.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    return arr.sort((a, b) => b.total - a.total || b.read - a.read || a.name.localeCompare(b.name, 'pt-BR'));
  }

  function render(container, state, actions) {
    const allAuthors = buildEnrichedAuthors(state.books, state.authorsMeta);
    const ownedAuthors = allAuthors.filter(a => a.total > 0);
    const totalAuthors = ownedAuthors.length;
    const favAuthorsCount = allAuthors.filter(a => a.favorite).length;
    const completedAuthors = ownedAuthors.filter(a => a.read === a.total).length;
    const topAuthor = sortAuthors(ownedAuthors)[0];

    const q = searchQuery.trim().toLowerCase();
    const filtered = sortAuthors(
      allAuthors.filter(a => {
        if (onlyFavorites && !a.favorite) return false;
        if (q) {
          const hay = `${a.name} ${a.country || ''} ${a.bio || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
    );

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Galeria de Autores & Mapa-Múndi</h1>
          <p class="page-subtitle">Clique em qualquer autor para abrir seu perfil com foto, bio e ordem de leitura do universo — ou explore o mapa literário por país.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary btn-sm" id="btn-new-author-profile">
            ${icon('plus', 15)} Novo Perfil de Autor
          </button>
        </div>
      </div>

      <!-- KPIs -->
      <section class="kpi-grid" style="margin-bottom:20px">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Autores no Acervo</span>
            <span class="kpi-icon">${icon('users', 17)}</span>
          </div>
          <div class="kpi-value">${totalAuthors}</div>
          <div class="kpi-detail">${favAuthorsCount} autor(es) favorito(s) ★</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Mais Presente</span>
            <span class="kpi-icon amber">${icon('award', 17)}</span>
          </div>
          <div class="kpi-value" style="font-size:1.25rem;line-height:1.25">${topAuthor ? M.escapeHtml(topAuthor.name) : '—'}</div>
          <div class="kpi-detail">${topAuthor ? `${topAuthor.total} livros (${topAuthor.read} lido${topAuthor.read === 1 ? '' : 's'})` : 'Sem livros no acervo'}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">100% Lidos na Estante</span>
            <span class="kpi-icon green">${icon('checkCircle', 17)}</span>
          </div>
          <div class="kpi-value">${completedAuthors}</div>
          <div class="kpi-detail">autores sem pendências no acervo</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Pendentes de Leitura</span>
            <span class="kpi-icon blue">${icon('bookOpen', 17)}</span>
          </div>
          <div class="kpi-value">${ownedAuthors.filter(a => a.unread > 0).length}</div>
          <div class="kpi-detail">autores com livros aguardando leitura</div>
        </div>
      </section>

      <!-- Mapa-Múndi Vetorial Interativo -->
      <section id="authors-world-map-slot" style="margin-bottom:24px"></section>

      <!-- Barra de Busca e Ordenação da Galeria -->
      <div class="shelf-toolbar" style="margin-bottom:18px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;flex:1">
          <div class="search-input-wrap" style="max-width:320px">
            <span class="search-icon">${icon('search', 15)}</span>
            <input type="search" class="form-input" id="authors-search" placeholder="Buscar autor, país ou bio..." value="${M.escapeHtml(searchQuery)}" />
          </div>
          <button type="button" class="toggle-chip ${onlyFavorites ? 'active' : ''}" id="btn-auth-only-fav">
            ${icon(onlyFavorites ? 'starFilled' : 'star', 13)} Favoritos (${favAuthorsCount})
          </button>
        </div>

        <div class="segmented-group">
          <button type="button" class="seg-btn ${sortBy === 'total' ? 'active' : ''}" data-auth-sort="total">Mais livros</button>
          <button type="button" class="seg-btn ${sortBy === 'read' ? 'active' : ''}" data-auth-sort="read">Mais lidos</button>
          <button type="button" class="seg-btn ${sortBy === 'pct' ? 'active' : ''}" data-auth-sort="pct">Maior % lido</button>
          <button type="button" class="seg-btn ${sortBy === 'alpha' ? 'active' : ''}" data-auth-sort="alpha">A–Z</button>
        </div>
      </div>

      ${filtered.length === 0 ? `
        <div class="empty-state">
          ${icon('users', 36)}
          <h3>Nenhum autor encontrado</h3>
          <p>Ajuste a busca ou cadastre um novo perfil de autor acima.</p>
        </div>
      ` : `
        <div class="authors-grid">
          ${filtered.map((a, idx) => {
            const bg = AVATAR_TONES[idx % AVATAR_TONES.length];
            const rankBadge = idx < 3 && sortBy !== 'alpha' && !q && !onlyFavorites && a.total > 0
              ? `<span class="author-rank-badge rank-${idx + 1}">#${idx + 1}</span>`
              : (a.total > 0 ? `<span class="author-rank-badge">#${idx + 1}</span>` : '');
            return `
              <article class="author-card author-card-clickable" data-open-author="${M.escapeHtml(a.name)}">
                <div class="author-card-head">
                  <div class="author-avatar" style="background:${bg}">
                    ${a.photoUrl
                      ? `<img src="${M.escapeHtml(a.photoUrl)}" alt="${M.escapeHtml(a.name)}" />`
                      : M.escapeHtml(getInitials(a.name))}
                    ${rankBadge}
                  </div>
                  <div style="flex:1;min-width:0">
                    <div style="display:flex;align-items:center;gap:5px">
                      <h3 style="font-size:1.12rem;line-height:1.2">${M.escapeHtml(a.name)}</h3>
                      ${a.favorite ? `<span style="color:#c9a227" title="Autor favorito">${icon('starFilled', 14)}</span>` : ''}
                    </div>
                    <div class="table-meta">
                      ${M.escapeHtml(a.country || (a.origin === 'national' ? 'Brasil' : 'País não informado'))}
                      ${a.avgRating > 0 ? ` • <span style="color:#c9a227;font-weight:700">★ ${a.avgRating.toFixed(1)}</span>` : ''}
                    </div>
                  </div>
                  <div style="text-align:right">
                    <div class="tabular" style="font-family:var(--font-serif);font-size:1.45rem;font-weight:700;line-height:1">${a.total}</div>
                    <div class="table-meta" style="font-size:0.72rem">${a.total === 1 ? 'no acervo' : 'no acervo'}</div>
                  </div>
                </div>

                ${a.bio ? `<p class="author-bio-snippet">${M.escapeHtml(a.bio)}</p>` : ''}

                <div>
                  <div style="display:flex;justify-content:space-between;font-size:0.8rem;font-weight:600">
                    <span style="color:var(--success)">${a.read} lido${a.read === 1 ? '' : 's'}</span>
                    <span class="text-muted">${a.unread} falta${a.unread === 1 ? '' : 'm'} ler${a.wishlistCount ? ` • ${a.wishlistCount} wishlist` : ''} (${a.readPct}%)</span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill green" style="width:${a.readPct}%"></div>
                  </div>
                </div>

                ${a.books.length > 0 ? `
                  <div class="author-books-chips">
                    ${a.books.map(b => {
                      const st = M.getStatusMeta(b.status);
                      return `
                        <button type="button" class="author-book-chip" data-open-book="${b.id}" title="${M.escapeHtml(b.title)} (${st.shortLabel})">
                          <span class="color-dot" style="background:${b.spineColor};width:9px;height:9px"></span>
                          <span class="author-chip-title">${M.escapeHtml(b.title)}</span>
                          <span class="author-chip-st" style="color:${st.color}">• ${st.shortLabel}</span>
                        </button>
                      `;
                    }).join('')}
                  </div>
                ` : ''}

                <div class="author-card-footer">
                  <span class="table-meta">${icon('layers', 12)} Ver perfil & ordem do universo</span>
                  <span style="color:var(--accent);font-size:0.78rem;font-weight:700">Abrir perfil →</span>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    `;

    // Render Interactive World Map
    const mapSlot = container.querySelector('#authors-world-map-slot');
    if (mapSlot && window.LibApp.WorldMap) {
      window.LibApp.WorldMap.renderWidget(mapSlot, state, actions, {
        selectedCountryCode,
        onSelectCountry: code => {
          selectedCountryCode = code;
          render(container, state, actions);
        }
      });
    }

    // Bindings
    container.querySelector('#btn-new-author-profile').addEventListener('click', () => {
      const name = window.prompt('Nome do(a) autor(a) para criar o perfil:');
      if (!name || !name.trim()) return;
      actions.openAuthorProfile(name.trim(), true);
    });

    const searchInp = container.querySelector('#authors-search');
    searchInp.addEventListener('input', () => {
      searchQuery = searchInp.value;
      render(container, state, actions);
      const refocused = container.querySelector('#authors-search');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    });

    container.querySelector('#btn-auth-only-fav').addEventListener('click', () => {
      onlyFavorites = !onlyFavorites;
      render(container, state, actions);
    });

    container.querySelectorAll('[data-auth-sort]').forEach(btn => {
      btn.addEventListener('click', () => {
        sortBy = btn.dataset.authSort;
        render(container, state, actions);
      });
    });

    container.querySelectorAll('[data-open-author]').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('[data-open-book]')) return;
        actions.openAuthorProfile(card.dataset.openAuthor, false);
      });
    });

    container.querySelectorAll('[data-open-book]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.openBookDetail(btn.dataset.openBook);
      });
    });
  }

  return { render };
})();
