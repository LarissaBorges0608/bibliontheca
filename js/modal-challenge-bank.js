/* ============================================================
   ÍNDICE — Modais do Checklist de 1 Livro:
   1. Sortear Desafio (seleção de categorias + Destacar + Vincular livro / Pote)
   2. Adicionar / Editar Desafio de 1 Livro (com categoria nova ou existente)
   3. Vincular Livro ao Desafio do Checklist
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ModalChallengeBank = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;
  const Bank = window.LibApp.ChallengesBank;

  let raffleSelectedCats = []; // [] = Todas as categorias
  let raffleDrawnItem = null;
  let showInlineBookPicker = false;

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // ==========================================================
  // 1. MODAL: SORTEAR DESAFIO DE 1 LIVRO (COM SELEÇÃO DE CATEGORIAS)
  // ==========================================================
  function renderRaffle(dialogEl, state, actions, opts) {
    if (opts && opts.resetDraw) {
      raffleDrawnItem = null;
      showInlineBookPicker = false;
    }

    const categories = Bank.getAllCategories(state.challengeBank);
    raffleSelectedCats = raffleSelectedCats.filter(c => categories.includes(c));
    const isAllSelected = raffleSelectedCats.length === 0;
    const available = Bank.getAvailableForRaffle(state.challengeBank, raffleSelectedCats);
    const animateReveal = Boolean(opts && opts.animate && !prefersReducedMotion());

    const libraryBooks = state.books
      .filter(b => !M.isFormer(b) && b.status !== 'wishlist')
      .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));

    const drawnProgress = raffleDrawnItem
      ? Bank.getItemProgress(state.challengeBank, raffleDrawnItem.id)
      : null;
    const linkedBook = drawnProgress && drawnProgress.linkedBookId
      ? state.books.find(b => b.id === drawnProgress.linkedBookId)
      : null;

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('sparkles', 12)} Sortear Desafio de 1 Livro</span>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <div class="bank-raffle-section">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px">
            <span class="form-label" style="margin:0">Categorias do sorteio</span>
            <span class="table-meta tabular" id="bank-raffle-count">
              <strong>${available.length}</strong> ${available.length === 1 ? 'desafio disponível' : 'desafios disponíveis'}
            </span>
          </div>

          <div class="bank-cat-chips" role="group" aria-label="Selecionar categorias para o sorteio">
            <button type="button" class="toggle-chip ${isAllSelected ? 'active' : ''}" data-raf-cat="__all__">
              Todas as categorias
            </button>
            ${categories.map(cat => {
              const active = !isAllSelected && raffleSelectedCats.includes(cat);
              return `
                <button type="button" class="toggle-chip ${active ? 'active' : ''}" data-raf-cat="${M.escapeHtml(cat)}">
                  ${M.escapeHtml(cat)}
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="bank-raffle-stage">
          ${available.length === 0 && !raffleDrawnItem ? `
            <div class="da-empty-box" style="width:100%">
              <p>Todos os desafios das categorias selecionadas já foram concluídos! Selecione outras categorias ou adicione novos desafios ao checklist.</p>
            </div>
          ` : (!raffleDrawnItem ? `
            <div class="bank-raffle-idle">
              <div class="bank-raffle-seal">${icon('trophy', 28)}</div>
              <p style="margin:0;color:var(--text-secondary);font-size:0.92rem;max-width:420px">
                Selecione uma, várias ou todas as categorias acima para sortear um desafio pendente de 1 livro.
              </p>
              <button type="button" class="btn btn-primary" id="btn-draw-challenge" ${available.length === 0 ? 'disabled' : ''} style="padding:11px 24px">
                ${icon('shuffle', 16)} Sortear Desafio
              </button>
            </div>
          ` : `
            <div class="challenge-parchment-card ${animateReveal ? 'animate-reveal' : ''}" id="drawn-challenge-card">
              <span class="challenge-cat-tag">${M.escapeHtml(raffleDrawnItem.category)}</span>
              <h3 class="challenge-parchment-title">${M.escapeHtml(raffleDrawnItem.title)}</h3>
              <div class="parchment-ornament" aria-hidden="true">
                <span></span>
                <svg width="11" height="11" viewBox="0 0 12 12"><path d="M6 0 L7.6 4.4 L12 6 L7.6 7.6 L6 12 L4.4 7.6 L0 6 L4.4 4.4 Z" fill="currentColor"/></svg>
                <span></span>
              </div>
              ${linkedBook ? `
                <div style="font-size:0.84rem;color:#4a3929;font-weight:600">
                  Livro vinculado: <strong>${M.escapeHtml(linkedBook.title)}</strong> (${M.escapeHtml(linkedBook.author)})
                </div>
              ` : ''}
            </div>

            ${showInlineBookPicker ? `
              <div class="form-section" style="width:100%;max-width:520px;text-align:left;margin-bottom:0">
                <div class="form-section-title" style="font-size:0.94rem">${icon('book', 15)} Vincular livro a este desafio</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <select class="form-select" id="raf-inline-book-sel" style="flex:1;min-width:200px">
                    <option value="">Escolher livro do acervo (Físico ou Digital)...</option>
                    ${libraryBooks.map(b => `<option value="${b.id}" ${linkedBook && linkedBook.id === b.id ? 'selected' : ''}>${M.escapeHtml(b.title)} — ${M.escapeHtml(b.author)}</option>`).join('')}
                  </select>
                  <button type="button" class="btn btn-primary btn-sm" id="btn-raf-confirm-book">${icon('check', 14)} Vincular</button>
                </div>
                <div style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
                  <span class="table-meta">Não sabe qual livro escolher?</span>
                  <button type="button" class="btn btn-secondary btn-xs" id="btn-raf-open-jar">
                    ${icon('sparkles', 13)} Abrir Pote de Sorteio
                  </button>
                </div>
              </div>
            ` : ''}

            <div class="jar-actions-row">
              <button type="button" class="btn btn-primary" id="btn-pin-drawn">
                ${icon('bookmark', 15)} Aceitar / Destacar desafio
              </button>
              <button type="button" class="btn btn-secondary" id="btn-link-drawn-now">
                ${icon('bookOpen', 15)} Vincular livro agora
              </button>
              <button type="button" class="btn btn-secondary" id="btn-redraw-challenge" ${available.length === 0 ? 'disabled' : ''}>
                ${icon('shuffle', 15)} Sortear outro
              </button>
              <button type="button" class="btn btn-ghost" id="btn-close-raffle">
                Fechar
              </button>
            </div>
          `)}
        </div>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    const closeBtn = dialogEl.querySelector('#btn-close-raffle');
    if (closeBtn) closeBtn.addEventListener('click', actions.closeModal);

    dialogEl.querySelectorAll('[data-raf-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.rafCat;
        if (val === '__all__') {
          raffleSelectedCats = [];
        } else if (raffleSelectedCats.includes(val)) {
          raffleSelectedCats = raffleSelectedCats.filter(c => c !== val);
        } else {
          raffleSelectedCats = [...raffleSelectedCats, val];
        }
        renderRaffle(dialogEl, state, actions, { animate: false });
      });
    });

    function pickRandom() {
      const pool = Bank.getAvailableForRaffle(state.challengeBank, raffleSelectedCats);
      if (pool.length === 0) return;
      const candidates = pool.length > 1 && raffleDrawnItem
        ? pool.filter(it => it.id !== raffleDrawnItem.id)
        : pool;
      raffleDrawnItem = candidates[Math.floor(Math.random() * candidates.length)];
      showInlineBookPicker = false;
      renderRaffle(dialogEl, state, actions, { animate: true });
    }

    const drawBtn = dialogEl.querySelector('#btn-draw-challenge');
    if (drawBtn) drawBtn.addEventListener('click', pickRandom);

    const redrawBtn = dialogEl.querySelector('#btn-redraw-challenge');
    if (redrawBtn) redrawBtn.addEventListener('click', pickRandom);

    const pinBtn = dialogEl.querySelector('#btn-pin-drawn');
    if (pinBtn && raffleDrawnItem) {
      pinBtn.addEventListener('click', () => {
        actions.pinChecklistItem(raffleDrawnItem.id, true);
        actions.closeModal();
      });
    }

    const linkNowBtn = dialogEl.querySelector('#btn-link-drawn-now');
    if (linkNowBtn && raffleDrawnItem) {
      linkNowBtn.addEventListener('click', () => {
        showInlineBookPicker = !showInlineBookPicker;
        renderRaffle(dialogEl, state, actions, { animate: false });
      });
    }

    const confirmBookBtn = dialogEl.querySelector('#btn-raf-confirm-book');
    const bookSel = dialogEl.querySelector('#raf-inline-book-sel');
    if (confirmBookBtn && bookSel && raffleDrawnItem) {
      confirmBookBtn.addEventListener('click', () => {
        if (!bookSel.value) {
          actions.showToast('Selecione um livro do acervo.');
          return;
        }
        actions.pinChecklistItem(raffleDrawnItem.id, true, true);
        actions.linkBookToChecklistItem(raffleDrawnItem.id, bookSel.value);
        actions.closeModal();
      });
    }

    const openJarBtn = dialogEl.querySelector('#btn-raf-open-jar');
    if (openJarBtn && raffleDrawnItem) {
      openJarBtn.addEventListener('click', () => {
        actions.pinChecklistItem(raffleDrawnItem.id, true, true);
        actions.openRaffleModal({});
      });
    }
  }

  // ==========================================================
  // 2. MODAL: ADICIONAR / EDITAR DESAFIO DE 1 LIVRO
  // ==========================================================
  function renderItemForm(dialogEl, editItemId, state, actions) {
    const categories = Bank.getAllCategories(state.challengeBank);
    const existing = editItemId
      ? Bank.getAllItems(state.challengeBank).find(it => it.id === editItemId && it.isCustom)
      : null;

    dialogEl.innerHTML = `
      <div class="modal-header">
        <h2 style="font-size:1.3rem">${existing ? 'Editar Desafio' : 'Adicionar Desafio ao Checklist'}</h2>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <form id="checklist-item-form">
        <div class="modal-body">
          <div class="form-grid">
            <div class="form-group span-2">
              <label class="form-label" for="ci-title">Título / Descrição do desafio *</label>
              <input class="form-input" id="ci-title" name="title" required placeholder="Ex.: Um livro ambientado em uma ilha isolada." value="${M.escapeHtml(existing ? existing.title : '')}" />
            </div>

            <div class="form-group span-2">
              <label class="form-label" for="ci-category">Categoria *</label>
              <select class="form-select" id="ci-category" name="category">
                ${categories.map(c => `<option value="${M.escapeHtml(c)}" ${existing && existing.category === c ? 'selected' : ''}>${M.escapeHtml(c)}</option>`).join('')}
                <option value="__new__">+ Criar nova categoria...</option>
              </select>
            </div>

            <div class="form-group span-2 hidden" id="ci-new-cat-group">
              <label class="form-label" for="ci-new-category">Nome da nova categoria *</label>
              <input class="form-input" id="ci-new-category" name="newCategory" placeholder="Ex.: Clube do Livro, Releituras, Outono..." />
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary btn-sm" id="ci-cancel">Cancelar</button>
          <button type="submit" class="btn btn-primary btn-sm">
            ${icon('check', 15)} ${existing ? 'Salvar Alterações' : 'Adicionar Desafio'}
          </button>
        </div>
      </form>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#ci-cancel').addEventListener('click', actions.closeModal);

    const catSel = dialogEl.querySelector('#ci-category');
    const newCatGrp = dialogEl.querySelector('#ci-new-cat-group');
    const newCatInp = dialogEl.querySelector('#ci-new-category');
    catSel.addEventListener('change', () => {
      const isNew = catSel.value === '__new__';
      newCatGrp.classList.toggle('hidden', !isNew);
      if (isNew) newCatInp.focus();
    });

    dialogEl.querySelector('#checklist-item-form').addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const title = String(fd.get('title') || '').trim();
      let category = String(fd.get('category') || '').trim();
      if (category === '__new__') category = String(fd.get('newCategory') || '').trim();
      if (!title || !category) {
        actions.showToast('Preencha o título e a categoria do desafio.');
        return;
      }
      actions.saveBankCustomItem({ id: existing ? existing.id : null, title, category });
      actions.closeModal();
    });
  }

  // ==========================================================
  // 3. MODAL: VINCULAR LIVRO AO ITEM DO CHECKLIST
  // ==========================================================
  function renderBookPicker(dialogEl, itemId, state, actions) {
    const item = Bank.getAllItems(state.challengeBank).find(it => it.id === itemId);
    if (!item) return actions.closeModal();

    const prog = Bank.getItemProgress(state.challengeBank, itemId);
    const books = state.books
      .filter(b => !M.isFormer(b) && b.status !== 'wishlist')
      .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));

    let search = '';

    function drawList() {
      const q = search.trim().toLowerCase();
      const filtered = q
        ? books.filter(b => `${b.title} ${b.author} ${b.genre}`.toLowerCase().includes(q))
        : books;

      const listEl = dialogEl.querySelector('#chk-picker-list');
      if (!listEl) return;

      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="da-empty-box"><p>${books.length === 0 ? 'Nenhum livro cadastrado no acervo ainda.' : 'Nenhum livro encontrado com essa busca.'}</p></div>`;
        return;
      }

      listEl.innerHTML = filtered.map(b => {
        const isPicked = prog.linkedBookId === b.id;
        const st = M.getStatusMeta(b.status);
        const fg = M.getContrastText(b.spineColor);
        return `
          <div class="bank-item-row ${isPicked ? 'accepted-done-card' : ''}" style="cursor:pointer" data-pick-chk-book="${b.id}">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1">
              <div class="mini-book-thumb" style="background:${b.spineColor};color:${fg}">
                ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" />` : M.escapeHtml((b.title || '?')[0].toUpperCase())}
              </div>
              <div style="min-width:0">
                <div style="font-weight:700;font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${M.escapeHtml(b.title)}</div>
                <div class="table-meta">${M.escapeHtml(b.author)} • ${(b.formats || []).map(f => M.getFormatMeta(f).shortLabel).join(', ')}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
              <span class="badge badge-${b.status}">${st.shortLabel}</span>
              <button type="button" class="btn btn-xs ${isPicked ? 'btn-secondary' : 'btn-primary'}">
                ${isPicked ? 'Vinculado' : 'Vincular'}
              </button>
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-pick-chk-book]').forEach(row => {
        row.addEventListener('click', () => {
          actions.linkBookToChecklistItem(itemId, row.dataset.pickChkBook);
          actions.closeModal();
        });
      });
    }

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${M.escapeHtml(item.category)}</span>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <h3 style="font-size:1.15rem;line-height:1.3;margin-bottom:14px">${M.escapeHtml(item.title)}</h3>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <div class="search-input-wrap" style="flex:1;min-width:200px">
            <span class="search-icon">${icon('search', 15)}</span>
            <input type="search" class="form-input" id="chk-picker-search" placeholder="Buscar livro por título ou autor..." />
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="chk-picker-open-jar">
            ${icon('sparkles', 14)} Pote de Sorteio
          </button>
        </div>

        <div class="bank-items-list" id="chk-picker-list"></div>
      </div>

      <div class="modal-footer">
        ${prog.linkedBookId ? `
          <button type="button" class="btn btn-danger btn-sm" id="chk-picker-unlink">
            ${icon('x', 14)} Desvincular livro
          </button>
        ` : '<span></span>'}
        <button type="button" class="btn btn-secondary btn-sm" id="chk-picker-close">Fechar</button>
      </div>
    `;

    drawList();

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#chk-picker-close').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#chk-picker-search').addEventListener('input', e => {
      search = e.target.value;
      drawList();
    });
    dialogEl.querySelector('#chk-picker-open-jar').addEventListener('click', () => {
      actions.pinChecklistItem(itemId, true, true);
      actions.openRaffleModal({});
    });
    const unlinkBtn = dialogEl.querySelector('#chk-picker-unlink');
    if (unlinkBtn) {
      unlinkBtn.addEventListener('click', () => {
        actions.linkBookToChecklistItem(itemId, '');
        actions.closeModal();
      });
    }
  }

  return {
    renderRaffle,
    renderItemForm,
    renderBookPicker
  };
})();
