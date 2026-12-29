/* ============================================================
   BIBLIOTHECA — Modal de Perfil Personalizável do Autor + Ordem de Leitura do Universo
   (Sincronizado bidirecionalmente com Sagas, Universos e Mapa-Múndi)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ModalAuthor = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  let isEditingProfile = false;
  let draggedOrderBookId = null;

  function getInitials(name) {
    const parts = (name || '?').trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function compressPortraitFile(file, callback) {
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const size = 280;
        const scale = Math.min(size / img.width, size / img.height, 1);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function getReadingOrderValue(book) {
    if (book.readingOrder !== null && book.readingOrder !== undefined && book.readingOrder !== '') {
      return Number(book.readingOrder);
    }
    if (book.volumeNumber !== null && book.volumeNumber !== undefined && book.volumeNumber !== '') {
      return Number(book.volumeNumber);
    }
    return 999;
  }

  function renderAuthorBookList(list, emptyText) {
    if (list.length === 0) {
      return `<p class="text-muted" style="font-size:0.83rem;margin:4px 0 0">${emptyText}</p>`;
    }
    return `
      <div class="author-profile-books-grid">
        ${list.map(b => {
          const st = M.getStatusMeta(b.status);
          const fg = M.getContrastText(b.spineColor);
          return `
            <div class="author-mini-book-card" data-prof-open-book="${b.id}">
              <div class="mini-book-thumb" style="background:${b.spineColor};color:${fg}">
                ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" />` : M.escapeHtml((b.title || '?')[0].toUpperCase())}
              </div>
              <div style="flex:1;min-width:0">
                <div style="font-weight:700;font-size:0.88rem;line-height:1.2">${M.escapeHtml(b.title)}</div>
                <div class="table-meta" style="margin-top:2px">
                  ${b.seriesName ? `${M.escapeHtml(b.seriesName)}${b.volumeNumber !== null ? ` #${b.volumeNumber}` : ''} • ` : ''}
                  ${b.status === 'wishlist'
                    ? `Desejado (${M.getFormatMeta(b.wishlistDesiredFormat).shortLabel})`
                    : (b.formats || []).map(f => M.getFormatMeta(f).shortLabel).join(', ')}
                </div>
              </div>
              <span class="badge badge-${b.status}">${st.shortLabel}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderProfile(dialogEl, authorName, state, actions, opts) {
    const isNew = Boolean((opts && opts.isNew) || !authorName);
    if (opts && typeof opts.editMode === 'boolean') {
      isEditingProfile = opts.editMode;
    }
    if (isNew) isEditingProfile = true;

    const key = (authorName || '').trim().toLowerCase();
    const meta = key && state.authorsMeta ? (state.authorsMeta[key] || {}) : {};
    const authorBooksAll = key
      ? state.books.filter(b => !M.isFormer(b) && (b.author || '').trim().toLowerCase() === key)
      : [];

    const inferredCountry = meta.country
      || (authorBooksAll[0] && (authorBooksAll[0].country || (authorBooksAll[0].origin === 'national' ? 'Brasil' : '')))
      || '';

    const profile = {
      name: meta.name || (authorBooksAll[0] ? authorBooksAll[0].author : (authorName || '')),
      photoUrl: meta.photoUrl || '',
      country: inferredCountry,
      bio: meta.bio || '',
      links: meta.links || '',
      favorite: Boolean(meta.favorite)
    };

    const readBooks = authorBooksAll.filter(b => b.status === 'read');
    const unreadOwnedBooks = authorBooksAll.filter(b => M.isOwned(b) && b.status !== 'read');
    const wishlistBooks = authorBooksAll.filter(b => b.status === 'wishlist');

    // Ordem de Leitura do Universo (todos os livros ativos + wishlist do autor ordenados por readingOrder)
    const universeBooks = [...authorBooksAll].sort((a, b) =>
      getReadingOrderValue(a) - getReadingOrderValue(b) || (a.title || '').localeCompare(b.title || '', 'pt-BR')
    );

    const authorUniverses = [...new Set(authorBooksAll.map(b => b.universe).filter(Boolean))];
    const defaultUniverse = authorUniverses[0] || '';
    const defaultSeries = (authorBooksAll.find(b => b.seriesName) || {}).seriesName || '';
    const allCountries = window.LibApp.WorldMap ? window.LibApp.WorldMap.getAllCountryNames() : ['Brasil', 'Estados Unidos', 'Reino Unido', 'Japão'];

    const safeHref = profile.links && /^https?:\/\//i.test(profile.links.trim()) ? profile.links.trim() : '';

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('user', 12)} ${isNew ? 'Adicionar Autor' : 'Perfil do Autor'}</span>
          ${profile.country ? `<span class="badge" style="background:var(--bg-hover);color:var(--text-secondary)">${icon('globe', 12)} ${M.escapeHtml(profile.country)}</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          ${!isNew ? `
            <button type="button" class="icon-btn" id="author-toggle-fav" title="${profile.favorite ? 'Remover dos autores favoritos' : 'Favoritar autor'}" style="${profile.favorite ? 'color:#c9a227;border-color:#c9a227' : ''}">
              ${icon(profile.favorite ? 'starFilled' : 'star', 17)}
            </button>
            <button type="button" class="btn btn-secondary btn-xs" id="author-toggle-edit">
              ${icon(isEditingProfile ? 'x' : 'edit', 13)} ${isEditingProfile ? 'Fechar Edição' : 'Editar Perfil'}
            </button>
          ` : ''}
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
        </div>
      </div>

      <div class="modal-body">
        ${!isNew ? `
        <!-- Hero do Autor -->
        <div class="author-profile-hero">
          <div class="author-portrait-lg" id="author-hero-portrait">
            ${profile.photoUrl
              ? `<img src="${M.escapeHtml(profile.photoUrl)}" alt="Foto de ${M.escapeHtml(profile.name)}" />`
              : `<span>${M.escapeHtml(getInitials(profile.name))}</span>`}
          </div>
          <div style="flex:1;min-width:0">
            <h2 style="font-size:1.6rem;line-height:1.2">${M.escapeHtml(profile.name)}</h2>
            <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:5px 0 8px;font-size:0.86rem;color:var(--text-secondary)">
              <span>${icon('globe', 13)} ${M.escapeHtml(profile.country || 'País não informado')}</span>
              <span>• <strong>${readBooks.length}</strong> lido(s)</span>
              <span>• <strong>${unreadOwnedBooks.length}</strong> não lido(s)</span>
              <span>• <strong>${wishlistBooks.length}</strong> na wishlist</span>
            </div>
            ${profile.bio
              ? `<p style="margin:0 0 8px;font-size:0.9rem;color:var(--text-secondary);white-space:pre-wrap">${M.escapeHtml(profile.bio)}</p>`
              : `<p style="margin:0 0 8px;font-size:0.84rem;color:var(--text-muted);font-style:italic">Sem biografia cadastrada.</p>`}
            ${profile.links ? `
              <div style="font-size:0.82rem">
                ${safeHref
                  ? `<a href="${M.escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent);font-weight:600;display:inline-flex;align-items:center;gap:4px">${icon('externalLink', 13)} ${M.escapeHtml(profile.links)}</a>`
                  : `<span class="text-secondary">${icon('externalLink', 13)} ${M.escapeHtml(profile.links)}</span>`}
              </div>
            ` : ''}
          </div>
        </div>
        ` : ''}

        <!-- Formulário de Adição / Edição Personalizável do Autor -->
        ${isEditingProfile ? `
          <div class="amazon-import-box" style="margin-top:${isNew ? '0' : '16px'}">
            <div style="display:flex;align-items:center;gap:7px;margin-bottom:8px;font-family:var(--font-serif);font-size:0.98rem;font-weight:700">
              ${icon('wand', 15)} Preencher automaticamente
              <span class="info-tip-icon" title="Cole um link da Wikipedia ou Open Library, ou digite o nome do autor para buscar foto, biografia e nacionalidade.">${icon('info', 13)}</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <input type="text"
                     class="form-input"
                     style="flex:1;min-width:220px"
                     id="af-auto-input"
                     placeholder="Cole link da Wikipedia / Open Library ou digite o nome do autor..."
                     value="${M.escapeHtml(profile.name)}" />
              <button type="button" class="btn btn-primary btn-sm" id="btn-author-auto-fetch">
                ${icon('search', 14)} Buscar dados
              </button>
            </div>
            <div id="af-auto-status" class="table-meta" style="margin-top:6px"></div>
            <div id="af-auto-results" class="amazon-results-list hidden"></div>
          </div>

          <form class="form-section" id="author-profile-form" style="margin-top:12px">
            <div class="form-section-title">${icon('camera', 16)} ${isNew ? 'Dados do Autor' : 'Personalizar Perfil do Autor'}</div>
            <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px">
              <div class="author-portrait-sm" id="af-photo-preview">
                ${profile.photoUrl
                  ? `<img src="${M.escapeHtml(profile.photoUrl)}" alt="" />`
                  : `<span>${M.escapeHtml(getInitials(profile.name || '?'))}</span>`}
              </div>
              <div style="flex:1;min-width:0">
                <label class="form-label" for="af-photoUrl">Foto</label>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
                  <input class="form-input" style="flex:1;min-width:150px" id="af-photoUrl" name="photoUrl" placeholder="URL da imagem..." value="${M.escapeHtml(profile.photoUrl)}" />
                  <label class="btn btn-secondary btn-sm" style="margin:0;cursor:pointer">
                    ${icon('upload', 14)} Upload
                    <input type="file" id="af-photoFile" accept="image/*" class="hidden" />
                  </label>
                  <button type="button" class="btn btn-ghost btn-sm ${profile.photoUrl ? '' : 'hidden'}" id="af-clear-photo">Remover</button>
                </div>
              </div>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label" for="af-name">Nome *</label>
                <input class="form-input" id="af-name" name="name" required placeholder="Ex.: Clarice Lispector" value="${M.escapeHtml(profile.name)}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="af-country">País / Nacionalidade</label>
                <div class="author-combobox" id="af-country-combobox">
                  <div class="combobox-input-wrap">
                    <input type="text"
                           class="form-input"
                           id="af-country"
                           name="country"
                           placeholder="Selecionar ou buscar país..."
                           value="${M.escapeHtml(profile.country)}"
                           autocomplete="off" />
                    <button type="button" class="combobox-chevron" id="btn-toggle-af-country" aria-label="Abrir lista de países">
                      ${icon('chevronDown', 15)}
                    </button>
                  </div>
                  <div class="combobox-dropdown hidden" id="af-country-dropdown"></div>
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="af-links">Links / Redes</label>
                <input class="form-input" id="af-links" name="links" placeholder="Site oficial, Wikipedia ou rede social..." value="${M.escapeHtml(profile.links)}" />
              </div>
              <div class="form-group" style="justify-content:center">
                <label class="format-check-pill" style="margin-top:16px">
                  <input type="checkbox" name="favorite" ${profile.favorite ? 'checked' : ''} />
                  ${icon('star', 15)} Autor favorito
                </label>
              </div>
              <div class="form-group span-2">
                <label class="form-label" for="af-bio">Biografia e notas</label>
                <textarea class="form-textarea" id="af-bio" name="bio" rows="3" placeholder="Estilo literário, prêmios, memórias ou notas pessoais...">${M.escapeHtml(profile.bio)}</textarea>
              </div>
            </div>
            <div style="margin-top:12px;display:flex;justify-content:flex-end;gap:8px">
              <button type="button" class="btn btn-secondary btn-sm" id="af-cancel">Cancelar</button>
              <button type="submit" class="btn btn-primary btn-sm">${icon('check', 15)} ${isNew ? 'Cadastrar Autor' : 'Salvar Perfil'}</button>
            </div>
          </form>
        ` : ''}

        ${!isNew ? `
        <!-- Seção 2: Ordem de Leitura do Universo (Sincronização Bidirecional) -->
        <section class="form-section" style="margin-top:18px">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px">
            <div>
              <div class="form-section-title" style="margin-bottom:0">
                ${icon('layers', 16)} Ordem de Leitura do Universo
                ${authorUniverses.length > 0 ? `<span class="badge" style="background:var(--accent-soft);color:var(--accent);font-family:var(--font-sans)">${authorUniverses.map(M.escapeHtml).join(' • ')}</span>` : ''}
                <span class="info-tip-icon" title="Reordene por arraste, setas ou numeração decimal (0.5, 1.5). Sincronizado com Sagas e Universos.">${icon('info', 13)}</span>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn btn-secondary btn-xs" id="btn-add-universe-extra">
                ${icon('plus', 13)} + Novela / Extra (0.5)
              </button>
              <button type="button" class="btn btn-primary btn-xs" id="btn-add-author-book">
                ${icon('plus', 13)} + Livro do Autor
              </button>
            </div>
          </div>

          ${universeBooks.length === 0 ? `
            <p class="text-muted" style="font-size:0.84rem;margin:6px 0 0">Nenhum livro cadastrado para este autor ainda.</p>
          ` : `
            <div class="universe-order-list" id="universe-order-list">
              ${universeBooks.map((b, idx) => {
                const st = M.getStatusMeta(b.status);
                const ordVal = b.readingOrder !== null && b.readingOrder !== undefined
                  ? b.readingOrder
                  : (b.volumeNumber !== null && b.volumeNumber !== undefined ? b.volumeNumber : idx + 1);
                const fmtBadges = b.status === 'wishlist'
                  ? `<span class="format-pill">Wishlist (${M.getFormatMeta(b.wishlistDesiredFormat).shortLabel})</span>`
                  : (b.formats || []).map(f => `<span class="format-pill">${icon(M.getFormatMeta(f).icon, 10)} ${M.getFormatMeta(f).shortLabel}</span>`).join('');

                return `
                  <div class="universe-order-item" draggable="true" data-uorder-id="${b.id}">
                    <span class="uorder-grip" title="Arraste para reordenar">${icon('grip', 15)}</span>
                    <div class="uorder-arrows">
                      <button type="button" class="icon-btn uorder-arrow-btn" data-move-dir="${b.id}|up" ${idx === 0 ? 'disabled' : ''} title="Mover para cima">${icon('arrowUp', 13)}</button>
                      <button type="button" class="icon-btn uorder-arrow-btn" data-move-dir="${b.id}|down" ${idx === universeBooks.length - 1 ? 'disabled' : ''} title="Mover para baixo">${icon('arrowDown', 13)}</button>
                    </div>
                    <label class="uorder-num-wrap" title="Número na ordem de leitura (aceita decimais como 0.5, 1.5)">
                      <span>#</span>
                      <input type="number" step="0.1" min="0" class="uorder-num-input" data-uorder-num="${b.id}" value="${ordVal}" />
                    </label>
                    <div style="flex:1;min-width:0;cursor:pointer" data-prof-open-book="${b.id}">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                        <span class="color-dot" style="background:${b.spineColor}"></span>
                        <strong style="font-size:0.9rem">${M.escapeHtml(b.title)}</strong>
                        ${b.isSeriesExtra ? `<span class="badge" style="background:var(--accent-soft);color:var(--accent);font-size:0.66rem;padding:1px 6px">${M.escapeHtml(b.extraLabel || 'Extra / Novela')}</span>` : ''}
                      </div>
                      <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-top:4px">
                        ${b.seriesName ? `<span class="table-meta">${M.escapeHtml(b.seriesName)}${b.volumeNumber !== null ? ` Vol. ${b.volumeNumber}` : ''}</span>` : '<span class="table-meta">Volume único</span>'}
                        ${fmtBadges}
                      </div>
                    </div>
                    <span class="badge badge-${b.status}">${st.shortLabel}</span>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </section>

        <!-- Seção 3: Livros do Autor Separados por Status -->
        <section style="margin-top:18px;display:flex;flex-direction:column;gap:14px">
          <div>
            <h3 style="font-size:1rem;margin-bottom:8px;color:var(--success);display:flex;align-items:center;gap:6px">
              ${icon('checkCircle', 15)} Já Lidos (${readBooks.length})
            </h3>
            ${renderAuthorBookList(readBooks, 'Nenhum livro deste autor marcado como lido ainda.')}
          </div>

          <div>
            <h3 style="font-size:1rem;margin-bottom:8px;color:var(--warning);display:flex;align-items:center;gap:6px">
              ${icon('book', 15)} No Acervo — Não Lidos / Outros (${unreadOwnedBooks.length})
            </h3>
            ${renderAuthorBookList(unreadOwnedBooks, 'Todos os livros deste autor no acervo já foram lidos!')}
          </div>

          <div>
            <h3 style="font-size:1rem;margin-bottom:8px;color:#db2777;display:flex;align-items:center;gap:6px">
              ${icon('heart', 15)} Na Lista de Desejos (${wishlistBooks.length})
            </h3>
            ${renderAuthorBookList(wishlistBooks, 'Nenhum livro deste autor na sua Lista de Desejos.')}
          </div>
        </section>
        ` : ''}
      </div>

      ${!isNew ? `
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary btn-sm" id="author-go-series">
          ${icon('layers', 14)} Ver em Sagas & Universos
        </button>
        <button type="button" class="btn btn-primary" id="author-close-footer">
          ${isEditingProfile ? `${icon('check', 15)} Salvar e Fechar` : 'Concluir'}
        </button>
      </div>
      ` : ''}
    `;

    // Close handlers
    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    const closeFooterBtn = dialogEl.querySelector('#author-close-footer');
    if (closeFooterBtn) {
      closeFooterBtn.addEventListener('click', () => {
        const openForm = dialogEl.querySelector('#author-profile-form');
        if (isEditingProfile && openForm) {
          const fd = new FormData(openForm);
          const finalName = String(fd.get('name') || profile.name).trim();
          if (finalName) {
            const rawCountry = String(fd.get('country') || '').trim();
            const canonCountry = window.LibApp.WorldMap && window.LibApp.WorldMap.canonicalizeCountryName
              ? window.LibApp.WorldMap.canonicalizeCountryName(rawCountry)
              : rawCountry;
            isEditingProfile = false;
            actions.saveAuthorProfile(key, {
              name: finalName,
              country: canonCountry,
              photoUrl: String(fd.get('photoUrl') || '').trim(),
              links: String(fd.get('links') || '').trim(),
              bio: String(fd.get('bio') || '').trim(),
              favorite: fd.get('favorite') === 'on'
            }, profile.name || finalName, false);
          }
        }
        actions.closeModal();
      });
    }
    const goSeriesBtn = dialogEl.querySelector('#author-go-series');
    if (goSeriesBtn) {
      goSeriesBtn.addEventListener('click', () => {
        actions.closeModal();
        actions.navigate('series');
      });
    }

    // Toggle favorite
    const favBtn = dialogEl.querySelector('#author-toggle-fav');
    if (favBtn) {
      favBtn.addEventListener('click', () => {
        actions.saveAuthorProfile(key, { ...profile, favorite: !profile.favorite }, profile.name, true);
      });
    }

    // Toggle edit mode
    const editBtn = dialogEl.querySelector('#author-toggle-edit');
    if (editBtn) {
      editBtn.addEventListener('click', () => {
        isEditingProfile = !isEditingProfile;
        renderProfile(dialogEl, profile.name, state, actions);
      });
    }

    // Edit / Add form bindings + Auto-Import (Wikipedia / Open Library / Blocked Link fallback)
    const form = dialogEl.querySelector('#author-profile-form');
    if (form) {
      const nameInp = form.querySelector('#af-name');
      const countryInp = form.querySelector('#af-country');
      const countryDd = form.querySelector('#af-country-dropdown');
      const countryToggle = form.querySelector('#btn-toggle-af-country');
      if (window.LibApp.WorldMap && window.LibApp.WorldMap.bindCountryCombobox) {
        window.LibApp.WorldMap.bindCountryCombobox(countryInp, countryDd, countryToggle);
      }
      const photoUrlInp = form.querySelector('#af-photoUrl');
      const photoFileInp = form.querySelector('#af-photoFile');
      const clearPhotoBtn = form.querySelector('#af-clear-photo');
      const linksInp = form.querySelector('#af-links');
      const bioInp = form.querySelector('#af-bio');
      const previewEl = form.querySelector('#af-photo-preview');

      function refreshPhotoPreview() {
        const url = (photoUrlInp.value || '').trim();
        if (previewEl) {
          previewEl.innerHTML = url
            ? `<img src="${M.escapeHtml(url)}" alt="" />`
            : `<span>${M.escapeHtml(getInitials(nameInp.value || profile.name || '?'))}</span>`;
        }
        if (clearPhotoBtn) clearPhotoBtn.classList.toggle('hidden', !url);
      }

      photoUrlInp.addEventListener('input', refreshPhotoPreview);
      nameInp.addEventListener('input', () => {
        if (!photoUrlInp.value.trim()) refreshPhotoPreview();
      });

      form.querySelector('#af-cancel').addEventListener('click', () => {
        if (isNew) {
          actions.closeModal();
        } else {
          isEditingProfile = false;
          renderProfile(dialogEl, profile.name, state, actions);
        }
      });

      photoFileInp.addEventListener('change', () => {
        const file = photoFileInp.files && photoFileInp.files[0];
        if (!file) return;
        compressPortraitFile(file, dataUrl => {
          photoUrlInp.value = dataUrl;
          refreshPhotoPreview();
          actions.showToast('Foto do autor carregada! Revise e salve para confirmar.');
        });
      });

      if (clearPhotoBtn) {
        clearPhotoBtn.addEventListener('click', () => {
          photoUrlInp.value = '';
          refreshPhotoPreview();
        });
      }

      // ---- Preenchimento Automático (Wikipedia / Open Library / Fallback para Links Bloqueados) ----
      const autoInput = dialogEl.querySelector('#af-auto-input');
      const autoBtn = dialogEl.querySelector('#btn-author-auto-fetch');
      const autoStatus = dialogEl.querySelector('#af-auto-status');
      const autoResults = dialogEl.querySelector('#af-auto-results');

      function applyImportedAuthor(item) {
        if (item.name) nameInp.value = item.name;
        if (item.country) countryInp.value = item.country;
        if (item.photoUrl) photoUrlInp.value = item.photoUrl;
        if (item.bio) bioInp.value = item.bio;
        if (item.links && !linksInp.value.trim()) linksInp.value = item.links;
        refreshPhotoPreview();
        autoResults.classList.add('hidden');
        autoResults.innerHTML = '';
        autoStatus.innerHTML = `<span style="color:var(--success);font-weight:600">Dados preenchidos via ${M.escapeHtml(item.source)}. Revise antes de salvar.</span>`;
        actions.showToast('Dados do autor preenchidos! Revise e clique em Salvar.');
      }

      function renderAutoResults(list) {
        autoStatus.innerHTML = `<strong>${list.length} perfis encontrados</strong> — selecione o autor correspondente:`;
        autoResults.classList.remove('hidden');
        autoResults.innerHTML = list.map((r, idx) => `
          <div class="amazon-result-item" data-pick-author-res="${idx}">
            <div class="mini-book-thumb" style="border-radius:50%;background:var(--bg-hover)">
              ${r.photoUrl ? `<img src="${M.escapeHtml(r.photoUrl)}" alt="" />` : M.escapeHtml(getInitials(r.name))}
            </div>
            <div style="flex:1;min-width:0">
              <div style="font-weight:700;font-size:0.86rem;line-height:1.2">${M.escapeHtml(r.name)}</div>
              <div class="table-meta">
                ${r.country ? `${M.escapeHtml(r.country)} • ` : ''}${M.escapeHtml(r.source)}${r.description ? ` — ${M.escapeHtml(r.description)}` : ''}
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-xs">Usar</button>
          </div>
        `).join('');

        autoResults.querySelectorAll('[data-pick-author-res]').forEach(el => {
          el.addEventListener('click', () => applyImportedAuthor(list[Number(el.dataset.pickAuthorRes)]));
        });
      }

      async function runAuthorAutoFetch(overrideName) {
        const raw = overrideName !== undefined ? overrideName : (autoInput.value.trim() || nameInp.value.trim());
        if (!raw) {
          autoStatus.innerHTML = '<span style="color:var(--warning)">Cole um link da Wikipedia / Open Library ou digite o nome do autor.</span>';
          autoInput.focus();
          return;
        }
        autoBtn.disabled = true;
        autoBtn.textContent = 'Buscando...';
        autoStatus.textContent = 'Consultando Wikipedia e Open Library...';
        autoResults.classList.add('hidden');
        autoResults.innerHTML = '';

        try {
          const res = overrideName !== undefined
            ? await window.LibApp.AuthorImport.lookupAuthorByName(raw)
            : await window.LibApp.AuthorImport.lookupAuthor(raw);

          if (res.blocked) {
            const suggested = res.extractedName || nameInp.value.trim();
            if (res.originalUrl && !linksInp.value.trim()) linksInp.value = res.originalUrl;
            autoStatus.innerHTML = `
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:4px;color:var(--text-secondary)">
                <span>${icon('alertTriangle', 14)} ${M.escapeHtml(res.error)}</span>
                ${suggested
                  ? `<button type="button" class="btn btn-secondary btn-xs" id="btn-fallback-wiki-search">${icon('search', 12)} Buscar "${M.escapeHtml(suggested)}" na Wikipedia / Open Library</button>`
                  : `<span>Digite o nome do autor acima para buscar na Wikipedia / Open Library, ou preencha manualmente abaixo.</span>`}
              </div>
            `;
            const fbBtn = autoStatus.querySelector('#btn-fallback-wiki-search');
            if (fbBtn) {
              fbBtn.addEventListener('click', () => {
                autoInput.value = suggested;
                runAuthorAutoFetch(suggested);
              });
            }
            return;
          }

          if (!res.ok) {
            autoStatus.innerHTML = `<span style="color:var(--danger)">${M.escapeHtml(res.error)}</span>`;
            return;
          }

          if (res.results.length === 1) {
            applyImportedAuthor(res.results[0]);
          } else {
            renderAutoResults(res.results);
          }
        } catch (err) {
          autoStatus.innerHTML = `<span style="color:var(--danger)">Erro ao buscar dados: ${M.escapeHtml(err.message || 'tente preencher manualmente')}</span>`;
        } finally {
          autoBtn.disabled = false;
          autoBtn.innerHTML = `${icon('search', 14)} Buscar dados`;
        }
      }

      if (autoBtn && autoInput) {
        autoBtn.addEventListener('click', () => runAuthorAutoFetch());
        autoInput.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            runAuthorAutoFetch();
          }
        });
      }

      form.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(form);
        const finalName = String(fd.get('name') || profile.name).trim();
        if (!finalName) {
          actions.showToast('Informe o nome do(a) autor(a).');
          nameInp.focus();
          return;
        }
        const rawCountry = String(fd.get('country') || '').trim();
        const canonCountry = window.LibApp.WorldMap && window.LibApp.WorldMap.canonicalizeCountryName
          ? window.LibApp.WorldMap.canonicalizeCountryName(rawCountry)
          : rawCountry;
        const updated = {
          name: finalName,
          country: canonCountry,
          photoUrl: String(fd.get('photoUrl') || '').trim(),
          links: String(fd.get('links') || '').trim(),
          bio: String(fd.get('bio') || '').trim(),
          favorite: fd.get('favorite') === 'on'
        };
        isEditingProfile = false;
        actions.saveAuthorProfile(key, updated, profile.name || finalName, true);
      });
    }

    if (isNew) return;

    // Add book / extra in universe
    const nextOrder = universeBooks.length > 0
      ? Math.floor(Math.max(...universeBooks.map(b => getReadingOrderValue(b)).filter(v => v < 900), 0)) + 1
      : 1;

    dialogEl.querySelector('#btn-add-author-book').addEventListener('click', () => {
      actions.openAddBook({
        author: profile.name,
        country: profile.country,
        origin: (profile.country || '').toLowerCase() === 'brasil' ? 'national' : 'international',
        universe: defaultUniverse,
        seriesType: defaultSeries ? 'saga' : 'standalone',
        seriesName: defaultSeries,
        volumeNumber: defaultSeries ? nextOrder : null,
        readingOrder: nextOrder
      });
    });

    dialogEl.querySelector('#btn-add-universe-extra').addEventListener('click', () => {
      actions.openAddBook({
        author: profile.name,
        country: profile.country,
        origin: (profile.country || '').toLowerCase() === 'brasil' ? 'national' : 'international',
        universe: defaultUniverse || `Universo de ${profile.name}`,
        seriesType: 'saga',
        seriesName: defaultSeries || `Universo de ${profile.name}`,
        volumeNumber: 0.5,
        readingOrder: 0.5,
        isSeriesExtra: true,
        extraLabel: 'Novela / Conto'
      });
    });

    // Open book detail
    dialogEl.querySelectorAll('[data-prof-open-book]').forEach(el => {
      el.addEventListener('click', () => actions.openBookDetail(el.dataset.profOpenBook));
    });

    // Bidirectional Universe Reordering: Arrow buttons
    dialogEl.querySelectorAll('[data-move-dir]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [bookId, dir] = btn.dataset.moveDir.split('|');
        const ids = universeBooks.map(b => b.id);
        const idx = ids.indexOf(bookId);
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (idx < 0 || swapIdx < 0 || swapIdx >= ids.length) return;
        const copy = [...ids];
        [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
        actions.reorderUniverseBooks(copy, profile.name);
      });
    });

    // Bidirectional Universe Reordering: Decimal number direct edit
    dialogEl.querySelectorAll('[data-uorder-num]').forEach(inp => {
      inp.addEventListener('change', () => {
        const bookId = inp.dataset.uorderNum;
        const val = Number(inp.value);
        if (Number.isNaN(val)) return;
        actions.setBookReadingOrder(bookId, val, profile.name);
      });
    });

    // Bidirectional Universe Reordering: Drag & Drop
    dialogEl.querySelectorAll('.universe-order-item').forEach(item => {
      const id = item.dataset.uorderId;
      item.addEventListener('dragstart', e => {
        draggedOrderBookId = id;
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
      });
      item.addEventListener('dragend', () => {
        draggedOrderBookId = null;
        item.classList.remove('dragging');
        dialogEl.querySelectorAll('.universe-order-item.drag-over').forEach(x => x.classList.remove('drag-over'));
      });
      item.addEventListener('dragover', e => {
        e.preventDefault();
        if (draggedOrderBookId && draggedOrderBookId !== id) item.classList.add('drag-over');
      });
      item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
      item.addEventListener('drop', e => {
        e.preventDefault();
        item.classList.remove('drag-over');
        const srcId = draggedOrderBookId || e.dataTransfer.getData('text/plain');
        if (!srcId || srcId === id) return;
        const ids = universeBooks.map(b => b.id).filter(x => x !== srcId);
        const targetIdx = ids.indexOf(id);
        ids.splice(targetIdx, 0, srcId);
        actions.reorderUniverseBooks(ids, profile.name);
      });
    });
  }

  return { renderProfile };
})();
