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
  let bankModalSearch = '';
  let bankModalCategory = 'all';
  let bankModalStatus = 'all'; // 'all' | 'pending' | 'completed'
  let bankModalShowAddForm = false;
  let bankModalEditingId = null;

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

  // ==========================================================
  // 4. MODAL: GERENCIAR BANCO DE DESAFIOS / + ADICIONAR DESAFIO
  // ==========================================================
  function renderBankManager(dialogEl, state, actions, opts) {
    if (opts && typeof opts.openAddForm === 'boolean') {
      bankModalShowAddForm = opts.openAddForm;
      if (!bankModalShowAddForm) bankModalEditingId = null;
    }

    const bankNorm = Bank.normalizeState(state.challengeBank);
    const allItems = Bank.getAllItems(bankNorm);
    const categories = Bank.getAllCategories(bankNorm);
    const booksById = new Map(state.books.map(b => [b.id, b]));
    const completedCount = allItems.filter(it => (bankNorm.progress[it.id] || {}).completed).length;
    const pendingCount = allItems.length - completedCount;

    const editingItem = bankModalEditingId
      ? allItems.find(it => it.id === bankModalEditingId && it.isCustom)
      : null;

    const q = bankModalSearch.trim().toLowerCase();
    const filtered = allItems.filter(it => {
      const p = bankNorm.progress[it.id] || { completed: false };
      if (bankModalStatus === 'pending' && p.completed) return false;
      if (bankModalStatus === 'completed' && !p.completed) return false;
      if (bankModalCategory !== 'all' && it.category !== bankModalCategory) return false;
      if (q && !`${it.title} ${it.category}`.toLowerCase().includes(q)) return false;
      return true;
    });

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <h2 style="font-size:1.3rem">Banco de Desafios</h2>
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${completedCount}/${allItems.length} concluídos</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <button type="button" class="btn btn-primary btn-xs" id="btn-bm-toggle-add">
            ${icon(bankModalShowAddForm ? 'x' : 'plus', 13)} ${bankModalShowAddForm ? 'Fechar formulário' : 'Adicionar desafio'}
          </button>
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
        </div>
      </div>

      <div class="modal-body">
        ${bankModalShowAddForm ? `
          <form class="form-section" id="bm-custom-form" style="margin-bottom:16px">
            <div class="form-section-title">${icon('sparkles', 15)} ${editingItem ? 'Editar desafio' : 'Novo desafio para o banco de sorteio'}</div>
            <div class="form-grid">
              <div class="form-group span-2">
                <label class="form-label" for="bm-title">Título / Descrição do desafio *</label>
                <input class="form-input" id="bm-title" name="title" required placeholder="Ex.: Um livro ambientado em uma ilha isolada." value="${M.escapeHtml(editingItem ? editingItem.title : '')}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="bm-category">Categoria *</label>
                <select class="form-select" id="bm-category" name="category">
                  ${categories.map(c => `<option value="${M.escapeHtml(c)}" ${editingItem && editingItem.category === c ? 'selected' : ''}>${M.escapeHtml(c)}</option>`).join('')}
                  <option value="__new__">+ Criar nova categoria...</option>
                </select>
              </div>
              <div class="form-group hidden" id="bm-new-cat-group">
                <label class="form-label" for="bm-new-category">Nome da nova categoria *</label>
                <input class="form-input" id="bm-new-category" name="newCategory" placeholder="Ex.: Adaptações Recentes, Clube..." />
              </div>
            </div>
            <div style="margin-top:12px;display:flex;justify-content:flex-end;gap:8px">
              <button type="button" class="btn btn-secondary btn-xs" id="bm-cancel-add">Cancelar</button>
              <button type="submit" class="btn btn-primary btn-xs">${icon('check', 13)} ${editingItem ? 'Salvar' : 'Adicionar ao banco'}</button>
            </div>
          </form>
        ` : ''}

        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px">
          <div class="segmented-group">
            <button type="button" class="seg-btn ${bankModalStatus === 'all' ? 'active' : ''}" data-bm-status="all">Todos (${allItems.length})</button>
            <button type="button" class="seg-btn ${bankModalStatus === 'pending' ? 'active' : ''}" data-bm-status="pending">Pendentes (${pendingCount})</button>
            <button type="button" class="seg-btn ${bankModalStatus === 'completed' ? 'active' : ''}" data-bm-status="completed">Concluídos (${completedCount})</button>
          </div>
          <div class="search-input-wrap" style="flex:1;min-width:180px">
            <span class="search-icon">${icon('search', 14)}</span>
            <input type="search" class="form-input" id="bm-search" placeholder="Buscar no banco..." value="${M.escapeHtml(bankModalSearch)}" />
          </div>
          <select class="form-select" id="bm-cat-sel" style="width:auto;max-width:240px">
            <option value="all">Categoria: Todas</option>
            ${categories.map(c => {
              const cnt = allItems.filter(it => it.category === c).length;
              return `<option value="${M.escapeHtml(c)}" ${bankModalCategory === c ? 'selected' : ''}>${M.escapeHtml(c)} (${cnt})</option>`;
            }).join('')}
          </select>
        </div>

        <div class="checklist-rows-stack">
          ${filtered.length === 0 ? `
            <div class="da-empty-box"><p>Nenhum desafio encontrado com esses filtros.</p></div>
          ` : filtered.map(it => {
            const p = bankNorm.progress[it.id] || { completed: false, linkedBookId: '' };
            const isPinned = bankNorm.pinnedIds.includes(it.id);
            const linkedBook = p.linkedBookId ? booksById.get(p.linkedBookId) : null;
            return `
              <div class="checklist-item-row ${p.completed ? 'is-completed' : ''}">
                <label class="chk-box-wrap" title="${p.completed ? 'Desmarcar' : 'Concluir'}">
                  <input type="checkbox" class="chk-native-input" data-bm-toggle="${it.id}" ${p.completed ? 'checked' : ''} />
                  <span class="chk-custom-box">${p.completed ? icon('check', 12) : ''}</span>
                </label>
                <div class="chk-main-col">
                  <div class="chk-title-text">${M.escapeHtml(it.title)}</div>
                  <div class="chk-meta-row">
                    <span class="da-mini-chip">${M.escapeHtml(it.category)}</span>
                    ${it.isCustom ? `<span class="badge" style="background:var(--accent-soft);color:var(--accent);font-size:0.68rem">Personalizado</span>` : ''}
                    ${linkedBook ? `<span class="table-meta">• ${M.escapeHtml(linkedBook.title)}</span>` : ''}
                  </div>
                </div>
                <div class="chk-right-col">
                  <button type="button" class="btn btn-xs ${isPinned ? 'btn-primary' : 'btn-secondary'}" data-bm-pin="${it.id}">
                    ${icon('bookmark', 12)} ${isPinned ? 'Ativo' : 'Ativar'}
                  </button>
                  ${it.isCustom ? `
                    <button type="button" class="icon-btn chk-action-icon" data-bm-edit="${it.id}" title="Editar">${icon('edit', 13)}</button>
                    <button type="button" class="icon-btn chk-action-icon" style="color:var(--danger)" data-bm-del="${it.id}" title="Excluir">${icon('trash', 13)}</button>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-bm-go-raffle">
          ${icon('shuffle', 14)} Sortear Desafio
        </button>
        <button type="button" class="btn btn-primary btn-sm" id="btn-bm-close">Fechar</button>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-bm-close').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-bm-go-raffle').addEventListener('click', () => {
      renderRaffle(dialogEl, state, actions, { resetDraw: true });
    });

    dialogEl.querySelector('#btn-bm-toggle-add').addEventListener('click', () => {
      bankModalShowAddForm = !bankModalShowAddForm;
      bankModalEditingId = null;
      renderBankManager(dialogEl, state, actions);
    });

    const addForm = dialogEl.querySelector('#bm-custom-form');
    if (addForm) {
      const catSel = addForm.querySelector('#bm-category');
      const newCatGrp = addForm.querySelector('#bm-new-cat-group');
      const newCatInp = addForm.querySelector('#bm-new-category');
      catSel.addEventListener('change', () => {
        const isNew = catSel.value === '__new__';
        newCatGrp.classList.toggle('hidden', !isNew);
        if (isNew) newCatInp.focus();
      });
      addForm.querySelector('#bm-cancel-add').addEventListener('click', () => {
        bankModalShowAddForm = false;
        bankModalEditingId = null;
        renderBankManager(dialogEl, state, actions);
      });
      addForm.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(addForm);
        const title = String(fd.get('title') || '').trim();
        let category = String(fd.get('category') || '').trim();
        if (category === '__new__') category = String(fd.get('newCategory') || '').trim();
        if (!title || !category) {
          actions.showToast('Informe o título e a categoria do desafio.');
          return;
        }
        actions.saveBankCustomItem({ id: editingItem ? editingItem.id : null, title, category });
        bankModalShowAddForm = false;
        bankModalEditingId = null;
        renderBankManager(dialogEl, state, actions);
      });
    }

    dialogEl.querySelectorAll('[data-bm-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        bankModalStatus = btn.dataset.bmStatus;
        renderBankManager(dialogEl, state, actions);
      });
    });

    const sInp = dialogEl.querySelector('#bm-search');
    sInp.addEventListener('input', () => {
      bankModalSearch = sInp.value;
      renderBankManager(dialogEl, state, actions);
      const refocused = dialogEl.querySelector('#bm-search');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    });

    dialogEl.querySelector('#bm-cat-sel').addEventListener('change', e => {
      bankModalCategory = e.target.value;
      renderBankManager(dialogEl, state, actions);
    });

    dialogEl.querySelectorAll('[data-bm-toggle]').forEach(cb => {
      cb.addEventListener('change', () => {
        actions.toggleChecklistItem(cb.dataset.bmToggle, cb.checked);
        renderBankManager(dialogEl, state, actions);
      });
    });

    dialogEl.querySelectorAll('[data-bm-pin]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.togglePinChecklistItem(btn.dataset.bmPin);
        renderBankManager(dialogEl, state, actions);
      });
    });

    dialogEl.querySelectorAll('[data-bm-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        bankModalEditingId = btn.dataset.bmEdit;
        bankModalShowAddForm = true;
        renderBankManager(dialogEl, state, actions);
      });
    });

    dialogEl.querySelectorAll('[data-bm-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.confirm('Excluir este desafio personalizado do banco de sorteio?')) {
          actions.deleteBankCustomItem(btn.dataset.bmDel);
          renderBankManager(dialogEl, state, actions);
        }
      });
    });
  }

  // ==========================================================
  // 5. MODAL: SELETOR RÁPIDO DE LIVRO PARA QUALQUER SLOT VISUAL DE DESAFIO
  // ==========================================================
  function renderSlotPicker(dialogEl, slotSpec, state, actions) {
    if (!slotSpec || !slotSpec.slotKey) return actions.closeModal();

    const books = state.books
      .filter(b => !M.isFormer(b) && b.status !== 'wishlist')
      .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));

    const currentBookId = slotSpec.currentBookId || '';
    const currentBook = currentBookId ? state.books.find(b => b.id === currentBookId) : null;
    let search = '';

    function drawList() {
      const q = search.trim().toLowerCase();
      const filtered = q
        ? books.filter(b => `${b.title} ${b.author} ${b.genre || ''} ${b.year || ''}`.toLowerCase().includes(q))
        : books;

      const listEl = dialogEl.querySelector('#slot-picker-list');
      if (!listEl) return;

      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="da-empty-box"><p>${books.length === 0 ? 'Cadastre livros no seu acervo (Físico ou Digital) para vinculá-los a este desafio.' : 'Nenhum livro encontrado com essa busca.'}</p></div>`;
        return;
      }

      listEl.innerHTML = filtered.map(b => {
        const isPicked = currentBookId === b.id;
        const st = M.getStatusMeta(b.status);
        const fg = M.getContrastText(b.spineColor);
        return `
          <div class="bank-item-row ${isPicked ? 'accepted-done-card' : ''}" style="cursor:pointer" data-pick-slot-book="${b.id}">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1">
              <div class="mini-book-thumb" style="background:${b.spineColor};color:${fg}">
                ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" />` : M.escapeHtml((b.title || '?')[0].toUpperCase())}
              </div>
              <div style="min-width:0">
                <div style="font-weight:700;font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${M.escapeHtml(b.title)}</div>
                <div class="table-meta">
                  ${M.escapeHtml(b.author)}${b.pages ? ` • ${b.pages} p.` : ''}${b.year ? ` • ${b.year}` : ''} • ${(b.formats || []).map(f => M.getFormatMeta(f).shortLabel).join(', ')}
                </div>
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

      listEl.querySelectorAll('[data-pick-slot-book]').forEach(row => {
        row.addEventListener('click', () => {
          actions.setChallengeSlotBook(slotSpec.slotKey, row.dataset.pickSlotBook, slotSpec.challengeId, slotSpec.year);
          actions.closeModal();
        });
      });
    }

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${M.escapeHtml(slotSpec.challengeTitle || 'Desafio')}</span>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <h3 style="font-size:1.25rem;line-height:1.25;margin-bottom:4px">${M.escapeHtml(slotSpec.slotLabel || 'Selecionar livro')}</h3>
        ${slotSpec.slotHint ? `<p class="table-meta" style="margin:0 0 14px">${M.escapeHtml(slotSpec.slotHint)}</p>` : '<div style="height:10px"></div>'}

        ${currentBook ? `
          <div class="info-callout" style="margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <span>Atual: <strong>${M.escapeHtml(currentBook.title)}</strong> — ${M.escapeHtml(currentBook.author)}</span>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn btn-secondary btn-xs" id="slot-open-current-book">${icon('eye', 12)} Ver ficha</button>
              <button type="button" class="btn btn-danger btn-xs" id="slot-clear-current-book">${icon('x', 12)} Limpar</button>
            </div>
          </div>
        ` : ''}

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <div class="search-input-wrap" style="flex:1;min-width:200px">
            <span class="search-icon">${icon('search', 15)}</span>
            <input type="search" class="form-input" id="slot-picker-search" placeholder="Buscar livro no acervo (Físico ou Digital)..." />
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="slot-picker-open-jar">
            ${icon('sparkles', 14)} Sortear no Pote
          </button>
        </div>

        <div class="bank-items-list" id="slot-picker-list"></div>
      </div>

      <div class="modal-footer">
        <span></span>
        <button type="button" class="btn btn-secondary btn-sm" id="slot-picker-close">Fechar</button>
      </div>
    `;

    drawList();

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#slot-picker-close').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#slot-picker-search').addEventListener('input', e => {
      search = e.target.value;
      drawList();
    });
    dialogEl.querySelector('#slot-picker-open-jar').addEventListener('click', () => {
      actions.openRaffleModal(slotSpec.raffleFilters || {});
    });

    const openCurBtn = dialogEl.querySelector('#slot-open-current-book');
    if (openCurBtn && currentBook) {
      openCurBtn.addEventListener('click', () => actions.openBookDetail(currentBook.id));
    }
    const clearCurBtn = dialogEl.querySelector('#slot-clear-current-book');
    if (clearCurBtn) {
      clearCurBtn.addEventListener('click', () => {
        actions.setChallengeSlotBook(slotSpec.slotKey, '', slotSpec.challengeId, slotSpec.year);
        actions.closeModal();
      });
    }
  }

  // ==========================================================
  // 6. BINGO 5x5: SORTEAR CARTELA COMPLETA (SEM REPETIÇÃO + CATEGORIAS)
  // ==========================================================
  let bingoFillCats = [];

  function renderBingoFillModal(dialogEl, state, actions, year) {
    const categories = Bank.getAllCategories(state.challengeBank);
    bingoFillCats = bingoFillCats.filter(c => categories.includes(c));
    const isAll = bingoFillCats.length === 0;

    const board = window.LibApp.ViewChallenges.getBingoBoardForYear(state, year);
    const usedTitles = new Set(board.map(c => (c.title || '').toLowerCase()).filter(Boolean));
    const emptyCount = board.filter(c => !c.title).length;

    const allItems = Bank.getAllItems(state.challengeBank);
    const catSet = isAll ? null : new Set(bingoFillCats);
    const eligibleCount = allItems.filter(it => {
      if (usedTitles.has(it.title.toLowerCase())) return false;
      if (catSet && !catSet.has(it.category)) return false;
      return true;
    }).length;

    dialogEl.innerHTML = `
      <div class="modal-header">
        <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('grid', 12)} Bingo Literário 5×5</span>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <h2 style="font-size:1.35rem;margin-bottom:4px">Sortear Cartela Completa</h2>
        <p class="table-meta" style="margin:0 0 14px">
          ${emptyCount > 0
            ? `Preenche os <strong>${emptyCount}</strong> espaços vazios sem repetição, ou substitui toda a cartela mantendo o Espaço Livre central.`
            : 'Sua cartela já está cheia — você pode sortear uma cartela nova mantendo o Espaço Livre.'}
        </p>

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px">
          <span class="form-label" style="margin:0">Categorias para o sorteio</span>
          <span class="table-meta tabular"><strong>${eligibleCount}</strong> desafios disponíveis</span>
        </div>

        <div class="bank-cat-chips" style="margin-bottom:14px">
          <button type="button" class="toggle-chip ${isAll ? 'active' : ''}" data-bfill-cat="__all__">Todas as categorias</button>
          ${categories.map(c => `
            <button type="button" class="toggle-chip ${!isAll && bingoFillCats.includes(c) ? 'active' : ''}" data-bfill-cat="${M.escapeHtml(c)}">
              ${M.escapeHtml(c)}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-bfill-cancel">Cancelar</button>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${emptyCount > 0 ? `
            <button type="button" class="btn btn-primary btn-sm" id="btn-bfill-empty" ${eligibleCount === 0 ? 'disabled' : ''}>
              ${icon('shuffle', 14)} Preencher ${emptyCount} vazio(s)
            </button>
          ` : ''}
          <button type="button" class="btn ${emptyCount === 0 ? 'btn-primary' : 'btn-secondary'} btn-sm" id="btn-bfill-all" ${allItems.length === 0 ? 'disabled' : ''}>
            ${icon('sparkles', 14)} Sortear 24 novos
          </button>
        </div>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-bfill-cancel').addEventListener('click', actions.closeModal);

    dialogEl.querySelectorAll('[data-bfill-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.bfillCat;
        if (v === '__all__') bingoFillCats = [];
        else if (bingoFillCats.includes(v)) bingoFillCats = bingoFillCats.filter(x => x !== v);
        else bingoFillCats = [...bingoFillCats, v];
        renderBingoFillModal(dialogEl, state, actions, year);
      });
    });

    const fillEmptyBtn = dialogEl.querySelector('#btn-bfill-empty');
    if (fillEmptyBtn) {
      fillEmptyBtn.addEventListener('click', () => {
        actions.fillBingoBoardFromBank([...bingoFillCats], false, year);
        actions.closeModal();
      });
    }

    const fillAllBtn = dialogEl.querySelector('#btn-bfill-all');
    if (fillAllBtn) {
      fillAllBtn.addEventListener('click', () => {
        actions.fillBingoBoardFromBank([...bingoFillCats], true, year);
        actions.closeModal();
      });
    }
  }

  // ==========================================================
  // 7. BINGO 5x5: QUADRADO INDIVIDUAL (DEFINIR/SORTEAR OU VINCULAR LIVRO/CARIMBAR)
  // ==========================================================
  function renderBingoCellModal(dialogEl, cellIndex, initialMode, state, actions, year) {
    const board = window.LibApp.ViewChallenges.getBingoBoardForYear(state, year);
    const cell = board[cellIndex];
    if (!cell) return actions.closeModal();

    const mode = initialMode === 'edit' || !cell.title ? 'edit' : 'book';
    const rowNum = Math.floor(cellIndex / 5) + 1;
    const colNum = (cellIndex % 5) + 1;
    const categories = Bank.getAllCategories(state.challengeBank);
    const allItems = Bank.getAllItems(state.challengeBank);
    const usedTitles = new Set(
      board.filter(c => c.index !== cellIndex).map(c => (c.title || '').toLowerCase()).filter(Boolean)
    );

    if (mode === 'edit') {
      let pickCategory = 'all';
      let bankQuery = '';

      function drawBankSuggestions() {
        const listEl = dialogEl.querySelector('#bcell-bank-list');
        if (!listEl) return;
        const q = bankQuery.trim().toLowerCase();
        const matches = allItems.filter(it => {
          if (pickCategory !== 'all' && it.category !== pickCategory) return false;
          if (q && !`${it.title} ${it.category}`.toLowerCase().includes(q)) return false;
          return true;
        }).slice(0, 40);

        listEl.innerHTML = matches.length === 0
          ? '<div class="da-empty-box"><p>Nenhum desafio encontrado.</p></div>'
          : matches.map(it => {
              const alreadyOnBoard = usedTitles.has(it.title.toLowerCase());
              return `
                <div class="bank-item-row" style="cursor:pointer;padding:9px 11px" data-bcell-pick-bank="${it.id}">
                  <div style="flex:1;min-width:0">
                    <div style="font-size:0.86rem;font-weight:600;line-height:1.3">${M.escapeHtml(it.title)}</div>
                    <span class="table-meta">${M.escapeHtml(it.category)}${alreadyOnBoard ? ' • já está na cartela' : ''}</span>
                  </div>
                  <button type="button" class="btn btn-secondary btn-xs">Usar</button>
                </div>
              `;
            }).join('');

        listEl.querySelectorAll('[data-bcell-pick-bank]').forEach(row => {
          row.addEventListener('click', () => {
            const chosen = allItems.find(it => it.id === row.dataset.bcellPickBank);
            if (!chosen) return;
            actions.updateBingoCell(cellIndex, {
              title: chosen.title,
              category: chosen.category,
              bankId: chosen.id,
              isFreeSpace: false
            }, year);
            actions.closeModal();
          });
        });
      }

      dialogEl.innerHTML = `
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:8px">
            <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('grid', 12)} Bingo 5×5 • L${rowNum} C${colNum}</span>
          </div>
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
        </div>

        <div class="modal-body">
          <!-- Opção 1: Sortear do banco apenas para este quadrado -->
          <div class="form-section">
            <div class="form-section-title">${icon('shuffle', 15)} 1. Sortear do banco de desafios</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <select class="form-select" id="bcell-rand-cat" style="flex:1;min-width:200px">
                <option value="all">Qualquer categoria</option>
                ${categories.map(c => `<option value="${M.escapeHtml(c)}">${M.escapeHtml(c)}</option>`).join('')}
              </select>
              <button type="button" class="btn btn-primary btn-sm" id="btn-bcell-draw-one">
                ${icon('shuffle', 14)} Sortear para este quadrado
              </button>
            </div>
          </div>

          <!-- Opção 2: Adicionar manualmente ou escolher item específico do banco -->
          <form class="form-section" id="bcell-manual-form">
            <div class="form-section-title">${icon('edit', 15)} 2. Adicionar manualmente</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <input class="form-input" style="flex:1;min-width:200px" id="bcell-manual-title" required placeholder="Digite um desafio próprio para este quadrado..." value="${M.escapeHtml(cell.title)}" />
              <button type="submit" class="btn btn-primary btn-sm">${icon('check', 14)} Salvar</button>
            </div>
            ${cellIndex === 12 ? `
              <div style="margin-top:8px">
                <button type="button" class="btn btn-ghost btn-xs" id="btn-bcell-restore-free">
                  ${icon('starFilled', 12)} Restaurar como Espaço Livre / Leitura Favorita
                </button>
              </div>
            ` : ''}
          </form>

          <!-- Escolher item específico do banco -->
          <div class="form-section" style="margin-bottom:0">
            <div class="form-section-title">${icon('bookOpen', 15)} Ou escolher do banco (${allItems.length} ideias)</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
              <div class="search-input-wrap" style="flex:1;min-width:180px">
                <span class="search-icon">${icon('search', 14)}</span>
                <input type="search" class="form-input" id="bcell-bank-search" placeholder="Filtrar ideias..." />
              </div>
              <select class="form-select" id="bcell-bank-cat" style="width:auto;max-width:220px">
                <option value="all">Todas as categorias</option>
                ${categories.map(c => `<option value="${M.escapeHtml(c)}">${M.escapeHtml(c)}</option>`).join('')}
              </select>
            </div>
            <div class="bank-items-list" id="bcell-bank-list" style="max-height:220px;overflow-y:auto"></div>
          </div>
        </div>

        <div class="modal-footer">
          ${cell.title ? `
            <button type="button" class="btn btn-danger btn-sm" id="btn-bcell-clear">
              ${icon('trash', 13)} Esvaziar quadrado
            </button>
          ` : '<span></span>'}
          <div style="display:flex;gap:8px">
            ${cell.title ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-bcell-go-book">${icon('book', 13)} Vincular livro</button>` : ''}
            <button type="button" class="btn btn-secondary btn-sm" id="btn-bcell-close">Fechar</button>
          </div>
        </div>
      `;

      drawBankSuggestions();

      dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
      dialogEl.querySelector('#btn-bcell-close').addEventListener('click', actions.closeModal);

      dialogEl.querySelector('#btn-bcell-draw-one').addEventListener('click', () => {
        const cat = dialogEl.querySelector('#bcell-rand-cat').value;
        const pool = allItems.filter(it => {
          if (usedTitles.has(it.title.toLowerCase())) return false;
          if (cat !== 'all' && it.category !== cat) return false;
          return true;
        });
        if (pool.length === 0) {
          actions.showToast('Nenhum desafio inédito disponível nessa categoria.');
          return;
        }
        const picked = pool[Math.floor(Math.random() * pool.length)];
        actions.updateBingoCell(cellIndex, {
          title: picked.title,
          category: picked.category,
          bankId: picked.id,
          isFreeSpace: false
        }, year);
        actions.closeModal();
      });

      dialogEl.querySelector('#bcell-manual-form').addEventListener('submit', e => {
        e.preventDefault();
        const title = dialogEl.querySelector('#bcell-manual-title').value.trim();
        if (!title) return;
        actions.updateBingoCell(cellIndex, {
          title,
          category: 'Personalizado',
          bankId: null,
          isFreeSpace: false
        }, year);
        actions.closeModal();
      });

      const restoreFree = dialogEl.querySelector('#btn-bcell-restore-free');
      if (restoreFree) {
        restoreFree.addEventListener('click', () => {
          actions.updateBingoCell(12, {
            title: 'Espaço Livre / Leitura Favorita',
            category: 'Espaço Livre',
            bankId: null,
            isFreeSpace: true,
            stamped: true
          }, year);
          actions.closeModal();
        });
      }

      dialogEl.querySelector('#bcell-bank-search').addEventListener('input', e => {
        bankQuery = e.target.value;
        drawBankSuggestions();
      });
      dialogEl.querySelector('#bcell-bank-cat').addEventListener('change', e => {
        pickCategory = e.target.value;
        drawBankSuggestions();
      });

      const clearBtn = dialogEl.querySelector('#btn-bcell-clear');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          actions.updateBingoCell(cellIndex, {
            title: '',
            category: '',
            bankId: null,
            isFreeSpace: false,
            stamped: false,
            bookId: ''
          }, year);
          actions.closeModal();
        });
      }

      const goBookBtn = dialogEl.querySelector('#btn-bcell-go-book');
      if (goBookBtn) {
        goBookBtn.addEventListener('click', () => renderBingoCellModal(dialogEl, cellIndex, 'book', state, actions, year));
      }
      return;
    }

    // ---- MODO 'book': Carimbar quadrado / Vincular livro / Sortear no Pote ----
    const books = state.books
      .filter(b => !M.isFormer(b) && b.status !== 'wishlist')
      .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
    const currentBook = cell.bookId ? state.books.find(b => b.id === cell.bookId) : null;
    const isStamped = Boolean(cell.stamped || currentBook);
    let bookSearch = '';

    function drawBookList() {
      const listEl = dialogEl.querySelector('#bcell-books-list');
      if (!listEl) return;
      const q = bookSearch.trim().toLowerCase();
      const filtered = q
        ? books.filter(b => `${b.title} ${b.author} ${b.genre || ''}`.toLowerCase().includes(q))
        : books;

      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="da-empty-box"><p>${books.length === 0 ? 'Cadastre livros no acervo para vinculá-los aqui.' : 'Nenhum livro encontrado.'}</p></div>`;
        return;
      }

      listEl.innerHTML = filtered.map(b => {
        const isPicked = cell.bookId === b.id;
        const st = M.getStatusMeta(b.status);
        const fg = M.getContrastText(b.spineColor);
        return `
          <div class="bank-item-row ${isPicked ? 'accepted-done-card' : ''}" style="cursor:pointer" data-bcell-link-book="${b.id}">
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
              <button type="button" class="btn btn-xs ${isPicked ? 'btn-secondary' : 'btn-primary'}">${isPicked ? 'Vinculado' : 'Carimbar'}</button>
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-bcell-link-book]').forEach(row => {
        row.addEventListener('click', () => {
          actions.updateBingoCell(cellIndex, { bookId: row.dataset.bcellLinkBook, stamped: true }, year);
          actions.closeModal();
        });
      });
    }

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('grid', 12)} Bingo 5×5 • L${rowNum} C${colNum}</span>
          ${cell.category ? `<span class="badge" style="background:var(--bg-hover);color:var(--text-secondary)">${M.escapeHtml(cell.category)}</span>` : ''}
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <h3 style="font-size:1.25rem;line-height:1.3;margin-bottom:12px">${M.escapeHtml(cell.title)}</h3>

        ${currentBook ? `
          <div class="info-callout" style="margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <span>Livro vinculado: <strong>${M.escapeHtml(currentBook.title)}</strong> (${M.escapeHtml(currentBook.author)})</span>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn btn-secondary btn-xs" id="bcell-open-cur-book">${icon('eye', 12)} Ver ficha</button>
              <button type="button" class="btn btn-danger btn-xs" id="bcell-unlink-cur-book">${icon('x', 12)} Remover</button>
            </div>
          </div>
        ` : ''}

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <div class="search-input-wrap" style="flex:1;min-width:200px">
            <span class="search-icon">${icon('search', 14)}</span>
            <input type="search" class="form-input" id="bcell-book-search" placeholder="Buscar livro do acervo (Físico ou Digital)..." />
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="bcell-open-jar">
            ${icon('sparkles', 14)} Sortear no Pote
          </button>
        </div>

        <div class="bank-items-list" id="bcell-books-list" style="max-height:280px;overflow-y:auto"></div>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-secondary btn-sm" id="bcell-switch-edit">
          ${icon('edit', 13)} Trocar desafio
        </button>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn ${isStamped ? 'btn-secondary' : 'btn-primary'} btn-sm" id="bcell-toggle-stamp">
            ${icon(isStamped ? 'rotateCcw' : 'check', 14)} ${isStamped ? 'Remover carimbo' : 'Carimbar sem livro'}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="bcell-close">Fechar</button>
        </div>
      </div>
    `;

    drawBookList();

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#bcell-close').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#bcell-switch-edit').addEventListener('click', () => renderBingoCellModal(dialogEl, cellIndex, 'edit', state, actions, year));
    dialogEl.querySelector('#bcell-open-jar').addEventListener('click', () => actions.openRaffleModal({}));
    dialogEl.querySelector('#bcell-book-search').addEventListener('input', e => {
      bookSearch = e.target.value;
      drawBookList();
    });

    const openCur = dialogEl.querySelector('#bcell-open-cur-book');
    if (openCur && currentBook) openCur.addEventListener('click', () => actions.openBookDetail(currentBook.id));

    const unlinkCur = dialogEl.querySelector('#bcell-unlink-cur-book');
    if (unlinkCur) {
      unlinkCur.addEventListener('click', () => {
        actions.updateBingoCell(cellIndex, { bookId: '', stamped: Boolean(cell.isFreeSpace) }, year);
        actions.closeModal();
      });
    }

    dialogEl.querySelector('#bcell-toggle-stamp').addEventListener('click', () => {
      actions.updateBingoCell(cellIndex, {
        stamped: !isStamped,
        bookId: isStamped ? '' : cell.bookId
      }, year);
      actions.closeModal();
    });
  }

  // ==========================================================
  // 8. PERSONALIZAR OS 6 GÊNEROS DO PASSAPORTE DE GÊNEROS
  // ==========================================================
  function renderGenresPassportEditor(dialogEl, currentGenres, state, actions) {
    const suggestions = [...new Set([...M.GENRE_SUGGESTIONS, ...state.books.map(b => b.genre).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const slots = Array.from({ length: 6 }, (_, i) => (currentGenres && currentGenres[i]) || '');

    dialogEl.innerHTML = `
      <div class="modal-header">
        <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('award', 12)} Passaporte de Gêneros</span>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>
      <form id="passport-genres-form">
        <div class="modal-body">
          <h3 style="font-size:1.25rem;margin-bottom:6px">Personalizar os 6 Selos de Gênero</h3>
          <p class="table-meta" style="margin:0 0 14px">Escolha os 6 gêneros que deseja carimbar no seu Passaporte.</p>
          <div class="form-grid">
            ${slots.map((g, idx) => `
              <div class="form-group">
                <label class="form-label" for="pg-slot-${idx}">Selo ${idx + 1}</label>
                <input class="form-input" id="pg-slot-${idx}" name="g${idx}" list="dl-pg-genres" required value="${M.escapeHtml(g)}" placeholder="Ex.: Fantasia" />
              </div>
            `).join('')}
          </div>
          <datalist id="dl-pg-genres">
            ${suggestions.map(s => `<option value="${M.escapeHtml(s)}"></option>`).join('')}
          </datalist>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost btn-sm" id="btn-pg-reset">Usar automático do acervo</button>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-pg-cancel">Cancelar</button>
            <button type="submit" class="btn btn-primary btn-sm">${icon('check', 14)} Salvar Selos</button>
          </div>
        </div>
      </form>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-pg-cancel').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-pg-reset').addEventListener('click', () => {
      actions.updatePresetConfig({ passportGenres: [] });
      actions.closeModal();
    });
    dialogEl.querySelector('#passport-genres-form').addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const next = [0, 1, 2, 3, 4, 5].map(i => String(fd.get(`g${i}`) || '').trim()).filter(Boolean);
      if (next.length < 6) {
        actions.showToast('Preencha todos os 6 selos de gênero.');
        return;
      }
      actions.updatePresetConfig({ passportGenres: next });
      actions.closeModal();
    });
  }

  return {
    renderRaffle,
    renderItemForm,
    renderBookPicker,
    renderBankManager,
    renderSlotPicker,
    renderBingoFillModal,
    renderBingoCellModal,
    renderGenresPassportEditor
  };
})();
