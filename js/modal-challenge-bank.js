/* ============================================================
   ÍNDICE — Modais do Banco de Desafios (150+ Ideias),
   Sorteio Aleatório por Categorias e Gestão de Desafios Aceitos
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ModalChallengeBank = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;
  const Bank = window.LibApp.ChallengesBank;

  // Estado temporário da sessão do sorteador
  let raffleSelectedCats = []; // [] = todas as categorias
  let raffleDrawnItem = null;
  let raffleDurationType = 'continuous';
  let raffleDeadlineDate = '';

  // Estado temporário do explorador do banco
  let bankSearch = '';
  let bankCategory = 'all';
  let bankShowAddForm = false;
  let bankEditingCustomId = null;

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // ==========================================================
  // 1. MODAL: SORTEAR DESAFIO ALEATÓRIO (COM SELEÇÃO DE CATEGORIAS)
  // ==========================================================
  function renderRaffle(dialogEl, state, actions, opts) {
    if (opts && opts.resetDraw) {
      raffleDrawnItem = null;
      raffleDurationType = 'continuous';
      raffleDeadlineDate = '';
    }

    const categories = Bank.getAllCategories(state.challengeBank);
    // Remove categorias selecionadas que eventualmente foram excluídas
    raffleSelectedCats = raffleSelectedCats.filter(c => categories.includes(c));
    const isAllSelected = raffleSelectedCats.length === 0;
    const available = Bank.getAvailableForRaffle(state.challengeBank, raffleSelectedCats);
    const animateFlip = Boolean(opts && opts.animate && !prefersReducedMotion());

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('sparkles', 12)} Sortear Desafio</span>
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
              <p>Todos os desafios das categorias selecionadas já estão ativos ou concluídos. Selecione outras categorias ou adicione novos desafios ao banco.</p>
            </div>
          ` : (!raffleDrawnItem ? `
            <div class="bank-raffle-idle">
              <div class="bank-raffle-seal">${icon('trophy', 28)}</div>
              <p style="margin:0;color:var(--text-secondary);font-size:0.92rem;max-width:420px">
                Escolha uma ou mais categorias acima e sorteie um desafio inédito do seu banco literário.
              </p>
              <button type="button" class="btn btn-primary" id="btn-draw-challenge" ${available.length === 0 ? 'disabled' : ''} style="padding:11px 24px">
                ${icon('shuffle', 16)} Sortear Desafio
              </button>
            </div>
          ` : `
            <div class="challenge-parchment-card ${animateFlip ? 'animate-reveal' : ''}" id="drawn-challenge-card">
              <span class="challenge-cat-tag">${M.escapeHtml(raffleDrawnItem.category)}</span>
              <h3 class="challenge-parchment-title">${M.escapeHtml(raffleDrawnItem.title)}</h3>
              <div class="parchment-ornament" aria-hidden="true">
                <span></span>
                <svg width="11" height="11" viewBox="0 0 12 12"><path d="M6 0 L7.6 4.4 L12 6 L7.6 7.6 L6 12 L4.4 7.6 L0 6 L4.4 4.4 Z" fill="currentColor"/></svg>
                <span></span>
              </div>
              <div class="challenge-accept-deadline">
                <label class="form-label" for="raf-acc-duration" style="margin:0;color:#6e5328">Prazo (opcional)</label>
                <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;width:100%">
                  <select class="form-select challenge-deadline-select" id="raf-acc-duration">
                    <option value="continuous" ${raffleDurationType === 'continuous' ? 'selected' : ''}>Sem prazo</option>
                    <option value="specific_dates" ${raffleDurationType === 'specific_dates' ? 'selected' : ''}>Até uma data específica</option>
                    <option value="recurring_annual" ${raffleDurationType === 'recurring_annual' ? 'selected' : ''}>Anual recorrente</option>
                    <option value="recurring_semestral" ${raffleDurationType === 'recurring_semestral' ? 'selected' : ''}>Semestral recorrente</option>
                    <option value="recurring_monthly" ${raffleDurationType === 'recurring_monthly' ? 'selected' : ''}>Mensal recorrente</option>
                  </select>
                  <input type="date"
                         class="form-input challenge-deadline-date ${raffleDurationType === 'specific_dates' ? '' : 'hidden'}"
                         id="raf-acc-deadline"
                         value="${M.escapeHtml(raffleDeadlineDate)}" />
                </div>
              </div>
            </div>

            <div class="jar-actions-row">
              <button type="button" class="btn btn-primary" id="btn-accept-drawn">
                ${icon('check', 16)} Aceitar Desafio
              </button>
              <button type="button" class="btn btn-secondary" id="btn-redraw-challenge" ${available.length === 0 ? 'disabled' : ''}>
                ${icon('shuffle', 15)} Sortear Outro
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

    // Multi-select category chips
    dialogEl.querySelectorAll('[data-raf-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.rafCat;
        if (val === '__all__') {
          raffleSelectedCats = [];
        } else {
          if (raffleSelectedCats.includes(val)) {
            raffleSelectedCats = raffleSelectedCats.filter(c => c !== val);
          } else {
            raffleSelectedCats = [...raffleSelectedCats, val];
          }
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
      renderRaffle(dialogEl, state, actions, { animate: true });
    }

    const drawBtn = dialogEl.querySelector('#btn-draw-challenge');
    if (drawBtn) drawBtn.addEventListener('click', pickRandom);

    const redrawBtn = dialogEl.querySelector('#btn-redraw-challenge');
    if (redrawBtn) redrawBtn.addEventListener('click', pickRandom);

    const durSel = dialogEl.querySelector('#raf-acc-duration');
    const deadInp = dialogEl.querySelector('#raf-acc-deadline');
    if (durSel) {
      durSel.addEventListener('change', () => {
        raffleDurationType = durSel.value;
        if (deadInp) deadInp.classList.toggle('hidden', raffleDurationType !== 'specific_dates');
      });
    }
    if (deadInp) {
      deadInp.addEventListener('change', () => { raffleDeadlineDate = deadInp.value; });
    }

    const acceptBtn = dialogEl.querySelector('#btn-accept-drawn');
    if (acceptBtn && raffleDrawnItem) {
      acceptBtn.addEventListener('click', () => {
        const chosen = raffleDrawnItem;
        const dur = durSel ? durSel.value : raffleDurationType;
        const dl = dur === 'specific_dates' && deadInp ? deadInp.value : '';
        raffleDrawnItem = null;
        actions.acceptBankChallenge(chosen, { durationType: dur, deadlineDate: dl });
        actions.closeModal();
      });
    }
  }

  // ==========================================================
  // 2. MODAL: EXPLORAR BANCO DE DESAFIOS (150+ IDEIAS + CRUD PERSONALIZADO)
  // ==========================================================
  function renderBank(dialogEl, state, actions, opts) {
    if (opts && typeof opts.openAddForm === 'boolean') {
      bankShowAddForm = opts.openAddForm;
      if (!bankShowAddForm) bankEditingCustomId = null;
    }

    const allItems = Bank.getAllItems(state.challengeBank);
    const categories = Bank.getAllCategories(state.challengeBank);
    const acceptedMap = Bank.getAcceptedByBankId(state.challengeBank);
    const customCount = (state.challengeBank && state.challengeBank.customItems ? state.challengeBank.customItems.length : 0);

    const editingItem = bankEditingCustomId
      ? allItems.find(it => it.id === bankEditingCustomId && it.isCustom)
      : null;

    const q = bankSearch.trim().toLowerCase();
    const filtered = allItems.filter(it => {
      if (bankCategory !== 'all' && it.category !== bankCategory) return false;
      if (q && !`${it.title} ${it.category}`.toLowerCase().includes(q)) return false;
      return true;
    });

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <h2 style="font-size:1.3rem">Banco de Desafios</h2>
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${allItems.length} ideias${customCount > 0 ? ` • ${customCount} suas` : ''}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <button type="button" class="btn btn-primary btn-xs" id="btn-toggle-bank-add">
            ${icon(bankShowAddForm ? 'x' : 'plus', 13)} ${bankShowAddForm ? 'Fechar formulário' : 'Adicionar ao banco de sorteio'}
          </button>
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
        </div>
      </div>

      <div class="modal-body">
        <!-- Formulário: Adicionar / Editar Desafio no Banco de Sorteio -->
        ${bankShowAddForm ? `
          <form class="form-section" id="bank-custom-form" style="margin-bottom:16px">
            <div class="form-section-title">
              ${icon('sparkles', 15)} ${editingItem ? 'Editar desafio do banco' : 'Adicionar novo desafio ao banco de sorteio'}
            </div>
            <div class="form-grid">
              <div class="form-group span-2">
                <label class="form-label" for="bf-title">Título / Descrição do desafio *</label>
                <input class="form-input" id="bf-title" name="title" required placeholder="Ex.: Um livro ambientado em uma ilha isolada." value="${M.escapeHtml(editingItem ? editingItem.title : '')}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="bf-category">Categoria *</label>
                <select class="form-select" id="bf-category" name="category">
                  ${categories.map(c => `<option value="${M.escapeHtml(c)}" ${editingItem && editingItem.category === c ? 'selected' : ''}>${M.escapeHtml(c)}</option>`).join('')}
                  <option value="__new__">+ Criar nova categoria...</option>
                </select>
              </div>
              <div class="form-group hidden" id="bf-new-cat-group">
                <label class="form-label" for="bf-new-category">Nome da nova categoria *</label>
                <input class="form-input" id="bf-new-category" name="newCategory" placeholder="Ex.: Clube do Livro, Releituras..." />
              </div>
            </div>
            <div style="margin-top:12px;display:flex;justify-content:flex-end;gap:8px">
              <button type="button" class="btn btn-secondary btn-xs" id="bf-cancel">Cancelar</button>
              <button type="submit" class="btn btn-primary btn-xs">${icon('check', 13)} ${editingItem ? 'Salvar alteração' : 'Adicionar ao banco'}</button>
            </div>
          </form>
        ` : ''}

        <!-- Busca e Filtro por Categoria -->
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px">
          <div class="search-input-wrap" style="flex:1;min-width:210px">
            <span class="search-icon">${icon('search', 15)}</span>
            <input type="search" class="form-input" id="bank-search-inp" placeholder="Buscar desafio por palavra-chave..." value="${M.escapeHtml(bankSearch)}" />
          </div>
          <select class="form-select" id="bank-cat-select" style="width:auto;min-width:220px" aria-label="Filtrar por categoria">
            <option value="all">Todas as categorias (${allItems.length})</option>
            ${categories.map(c => {
              const cnt = allItems.filter(it => it.category === c).length;
              return `<option value="${M.escapeHtml(c)}" ${bankCategory === c ? 'selected' : ''}>${M.escapeHtml(c)} (${cnt})</option>`;
            }).join('')}
          </select>
        </div>

        <div class="table-meta" style="margin-bottom:10px">
          Mostrando <strong>${filtered.length}</strong> de ${allItems.length} desafios
        </div>

        <!-- Lista de Desafios -->
        <div class="bank-items-list">
          ${filtered.length === 0 ? `
            <div class="da-empty-box"><p>Nenhum desafio encontrado com esse filtro.</p></div>
          ` : filtered.map(it => {
            const acc = acceptedMap.get(it.id);
            return `
              <div class="bank-item-row">
                <div style="flex:1;min-width:0">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px">
                    <span class="da-mini-chip">${M.escapeHtml(it.category)}</span>
                    ${it.isCustom ? `<span class="badge" style="background:var(--accent-soft);color:var(--accent);font-size:0.68rem">Personalizado</span>` : ''}
                  </div>
                  <div style="font-size:0.9rem;font-weight:600;line-height:1.35">${M.escapeHtml(it.title)}</div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;flex-wrap:wrap">
                  ${acc ? `
                    <span class="badge ${acc.status === 'completed' ? 'badge-read' : 'badge-unread'}">
                      ${acc.status === 'completed' ? 'Concluído' : 'Ativo'}
                    </span>
                  ` : `
                    <button type="button" class="btn btn-secondary btn-xs" data-bank-accept="${it.id}">
                      ${icon('plus', 12)} Adicionar aos meus desafios
                    </button>
                  `}
                  ${it.isCustom ? `
                    <button type="button" class="icon-btn" style="width:28px;height:28px" data-bank-edit="${it.id}" title="Editar">${icon('edit', 13)}</button>
                    <button type="button" class="icon-btn" style="width:28px;height:28px;color:var(--danger)" data-bank-del="${it.id}" title="Excluir">${icon('trash', 13)}</button>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-bank-go-raffle">
          ${icon('shuffle', 14)} Sortear Desafio Aleatório
        </button>
        <button type="button" class="btn btn-primary btn-sm" id="btn-bank-close">Fechar</button>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-bank-close').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-bank-go-raffle').addEventListener('click', () => {
      renderRaffle(dialogEl, state, actions, { resetDraw: true });
    });

    dialogEl.querySelector('#btn-toggle-bank-add').addEventListener('click', () => {
      bankShowAddForm = !bankShowAddForm;
      bankEditingCustomId = null;
      renderBank(dialogEl, state, actions);
    });

    const addForm = dialogEl.querySelector('#bank-custom-form');
    if (addForm) {
      const catSel = addForm.querySelector('#bf-category');
      const newCatGrp = addForm.querySelector('#bf-new-cat-group');
      const newCatInp = addForm.querySelector('#bf-new-category');

      catSel.addEventListener('change', () => {
        const isNew = catSel.value === '__new__';
        newCatGrp.classList.toggle('hidden', !isNew);
        if (isNew) newCatInp.focus();
      });

      addForm.querySelector('#bf-cancel').addEventListener('click', () => {
        bankShowAddForm = false;
        bankEditingCustomId = null;
        renderBank(dialogEl, state, actions);
      });

      addForm.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(addForm);
        const title = String(fd.get('title') || '').trim();
        let category = String(fd.get('category') || '').trim();
        if (category === '__new__') {
          category = String(fd.get('newCategory') || '').trim();
        }
        if (!title || !category) {
          actions.showToast('Informe o título e a categoria do desafio.');
          return;
        }
        actions.saveBankCustomItem({
          id: editingItem ? editingItem.id : null,
          title,
          category
        });
        bankShowAddForm = false;
        bankEditingCustomId = null;
        renderBank(dialogEl, state, actions);
      });
    }

    const searchInp = dialogEl.querySelector('#bank-search-inp');
    searchInp.addEventListener('input', () => {
      bankSearch = searchInp.value;
      renderBank(dialogEl, state, actions);
      const refocused = dialogEl.querySelector('#bank-search-inp');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    });

    dialogEl.querySelector('#bank-cat-select').addEventListener('change', e => {
      bankCategory = e.target.value;
      renderBank(dialogEl, state, actions);
    });

    dialogEl.querySelectorAll('[data-bank-accept]').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = allItems.find(it => it.id === btn.dataset.bankAccept);
        if (item) {
          actions.acceptBankChallenge(item, { durationType: 'continuous', deadlineDate: '' });
          renderBank(dialogEl, state, actions);
        }
      });
    });

    dialogEl.querySelectorAll('[data-bank-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        bankEditingCustomId = btn.dataset.bankEdit;
        bankShowAddForm = true;
        renderBank(dialogEl, state, actions);
      });
    });

    dialogEl.querySelectorAll('[data-bank-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.confirm('Deseja excluir este desafio personalizado do banco de sorteio?')) {
          actions.deleteBankCustomItem(btn.dataset.bankDel);
          renderBank(dialogEl, state, actions);
        }
      });
    });
  }

  // ==========================================================
  // 3. MODAL: GESTÃO DE DESAFIO ACEITO (LIVROS, PRAZO, CONCLUIR, DESCARTAR)
  // ==========================================================
  function renderAcceptedDetail(dialogEl, acceptedId, state, actions) {
    const acc = (state.challengeBank && state.challengeBank.accepted || []).find(a => a.id === acceptedId);
    if (!acc) return actions.closeModal();

    const activeBooks = state.books
      .filter(b => !M.isFormer(b) && b.status !== 'wishlist')
      .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
    const linkedSet = new Set(acc.linkedBookIds || []);
    const linkedBooks = activeBooks.filter(b => linkedSet.has(b.id));
    const availableBooks = activeBooks.filter(b => !linkedSet.has(b.id));
    const isCompleted = acc.status === 'completed';

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${M.escapeHtml(acc.category)}</span>
          <span class="badge ${isCompleted ? 'badge-read' : 'badge-unread'}">${isCompleted ? 'Concluído' : 'Ativo'}</span>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <h2 style="font-size:1.38rem;line-height:1.25;margin-bottom:14px">${M.escapeHtml(acc.title)}</h2>

        <!-- Prazo / Recorrência -->
        <div class="form-section">
          <div class="form-section-title">${icon('calendar', 15)} Prazo e Recorrência</div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="acc-dur-type">Tipo de prazo</label>
              <select class="form-select" id="acc-dur-type">
                <option value="continuous" ${acc.durationType === 'continuous' ? 'selected' : ''}>Sem prazo</option>
                <option value="specific_dates" ${acc.durationType === 'specific_dates' ? 'selected' : ''}>Até uma data específica</option>
                <option value="recurring_annual" ${acc.durationType === 'recurring_annual' ? 'selected' : ''}>Anual recorrente</option>
                <option value="recurring_semestral" ${acc.durationType === 'recurring_semestral' ? 'selected' : ''}>Semestral recorrente</option>
                <option value="recurring_monthly" ${acc.durationType === 'recurring_monthly' ? 'selected' : ''}>Mensal recorrente</option>
              </select>
            </div>
            <div class="form-group ${acc.durationType === 'specific_dates' ? '' : 'hidden'}" id="acc-dl-group">
              <label class="form-label" for="acc-dl-date">Data-limite</label>
              <input class="form-input" type="date" id="acc-dl-date" value="${M.escapeHtml(acc.deadlineDate || '')}" />
            </div>
          </div>
          <div style="margin-top:10px;display:flex;justify-content:flex-end">
            <button type="button" class="btn btn-secondary btn-xs" id="btn-save-acc-deadline">${icon('check', 13)} Salvar prazo</button>
          </div>
        </div>

        <!-- Livros vinculados -->
        <div class="form-section">
          <div class="form-section-title">${icon('book', 15)} Livros Vinculados (${linkedBooks.length})</div>
          ${linkedBooks.length === 0 ? `
            <p class="text-muted" style="font-size:0.84rem;margin:0 0 10px">Nenhum livro vinculado ainda.</p>
          ` : `
            <div style="display:flex;flex-direction:column;gap:7px;margin-bottom:12px">
              ${linkedBooks.map(b => {
                const st = M.getStatusMeta(b.status);
                return `
                  <div class="checklist-row">
                    <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;cursor:pointer" data-acc-open-book="${b.id}">
                      <span class="color-dot" style="background:${b.spineColor}"></span>
                      <div style="min-width:0">
                        <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${M.escapeHtml(b.title)}</div>
                        <div class="table-meta">${M.escapeHtml(b.author)} • ${(b.formats || []).map(f => M.getFormatMeta(f).shortLabel).join(', ')}</div>
                      </div>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px">
                      <span class="badge badge-${b.status}">${st.shortLabel}</span>
                      <button type="button" class="btn btn-ghost btn-xs" data-acc-unlink="${b.id}" title="Desvincular">${icon('x', 13)}</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}

          ${availableBooks.length > 0 ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <select class="form-select" id="acc-link-book-sel" style="flex:1;min-width:200px">
                <option value="">Selecionar livro do acervo (Físico ou Digital)...</option>
                ${availableBooks.map(b => `<option value="${b.id}">${M.escapeHtml(b.title)} — ${M.escapeHtml(b.author)}</option>`).join('')}
              </select>
              <button type="button" class="btn btn-primary btn-sm" id="btn-acc-link-book">${icon('plus', 14)} Vincular</button>
            </div>
          ` : '<p class="table-meta" style="margin:0">Cadastre livros no seu acervo para vinculá-los aqui.</p>'}
        </div>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-danger btn-sm" id="btn-acc-discard">
          ${icon('trash', 14)} Remover / Descartar
        </button>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn ${isCompleted ? 'btn-secondary' : 'btn-primary'} btn-sm" id="btn-acc-toggle-done">
            ${icon(isCompleted ? 'rotateCcw' : 'checkCircle', 14)} ${isCompleted ? 'Reabrir desafio' : 'Marcar como concluído'}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-acc-close">Fechar</button>
        </div>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-acc-close').addEventListener('click', actions.closeModal);

    const durSel = dialogEl.querySelector('#acc-dur-type');
    const dlGrp = dialogEl.querySelector('#acc-dl-group');
    const dlInp = dialogEl.querySelector('#acc-dl-date');
    durSel.addEventListener('change', () => {
      dlGrp.classList.toggle('hidden', durSel.value !== 'specific_dates');
    });

    dialogEl.querySelector('#btn-save-acc-deadline').addEventListener('click', () => {
      actions.updateAcceptedChallenge(acc.id, {
        durationType: durSel.value,
        deadlineDate: durSel.value === 'specific_dates' ? dlInp.value : ''
      }, true);
    });

    const linkBtn = dialogEl.querySelector('#btn-acc-link-book');
    const linkSel = dialogEl.querySelector('#acc-link-book-sel');
    if (linkBtn && linkSel) {
      linkBtn.addEventListener('click', () => {
        if (!linkSel.value) return;
        actions.toggleAcceptedChallengeBook(acc.id, linkSel.value, true);
      });
    }

    dialogEl.querySelectorAll('[data-acc-unlink]').forEach(btn => {
      btn.addEventListener('click', () => actions.toggleAcceptedChallengeBook(acc.id, btn.dataset.accUnlink, false));
    });

    dialogEl.querySelectorAll('[data-acc-open-book]').forEach(el => {
      el.addEventListener('click', () => actions.openBookDetail(el.dataset.accOpenBook));
    });

    dialogEl.querySelector('#btn-acc-toggle-done').addEventListener('click', () => {
      const nextStatus = isCompleted ? 'active' : 'completed';
      actions.updateAcceptedChallenge(acc.id, {
        status: nextStatus,
        completedAt: nextStatus === 'completed' ? new Date().toISOString() : ''
      }, true);
    });

    dialogEl.querySelector('#btn-acc-discard').addEventListener('click', () => {
      if (window.confirm('Remover este desafio da sua lista? Ele voltará a ficar disponível para sorteios futuros.')) {
        actions.deleteAcceptedChallenge(acc.id);
        actions.closeModal();
      }
    });
  }

  return {
    renderRaffle,
    renderBank,
    renderAcceptedDetail
  };
})();
