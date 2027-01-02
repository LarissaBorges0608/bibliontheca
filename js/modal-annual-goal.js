/* ============================================================
   BIBLIONTHECA — Modal de Meta do Ano & Leituras Obrigatórias
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ModalAnnualGoal = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  function resolvePrimaryAnnualGoal(goals) {
    const list = Array.isArray(goals) ? goals : [];
    return (
      list.find(g => g && g.isPrimaryAnnual) ||
      list.find(g => g && (g.durationType === 'recurring_annual' || g.periodType === 'current_year')) ||
      null
    );
  }

  function render(dialogEl, state, actions, opts) {
    const options = opts || {};
    const curYear = new Date().getFullYear();
    const existing = resolvePrimaryAnnualGoal(state.goals);
    const allEligibleBooks = (state.books || [])
      .filter(b => !M.isFormer(b))
      .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
    const bookMap = new Map(allEligibleBooks.map(b => [b.id, b]));

    let targetBooks = existing ? Math.max(1, Number(existing.targetBooks) || 12) : 12;
    let goalTitle = existing && existing.title ? existing.title : `Meta de Leitura ${curYear}`;
    const selectedIds = new Set(
      (existing && Array.isArray(existing.mandatoryBookIds) ? existing.mandatoryBookIds : [])
        .filter(id => bookMap.has(id))
    );

    let searchQuery = '';
    let filterMode = 'unread'; // 'all' | 'unread' | 'physical' | 'digital' | 'planned'
    let pickerLimit = 80;

    function getFilteredBooks() {
      const q = M.normalizeForSearch(searchQuery);
      return allEligibleBooks.filter(b => {
        if (filterMode === 'unread' && b.status === 'read') return false;
        if (filterMode === 'physical' && !(M.isOwned(b) && M.isPhysicalBook(b))) return false;
        if (filterMode === 'digital' && !(M.isOwned(b) && M.isDigitalAudioBook(b))) return false;
        if (filterMode === 'planned' && b.status !== 'wishlist' && b.status !== 'someday') return false;
        if (q) {
          const hay = M.normalizeForSearch(`${b.title} ${b.author} ${b.seriesName || ''}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    function renderSelectedChips() {
      const wrap = dialogEl.querySelector('#ag-selected-wrap');
      const countBadge = dialogEl.querySelector('#ag-mandatory-count-badge');
      const overflowWarn = dialogEl.querySelector('#ag-overflow-warn');
      if (countBadge) {
        countBadge.textContent = `${selectedIds.size} ${selectedIds.size === 1 ? 'livro obrigatório' : 'livros obrigatórios'}`;
      }
      if (overflowWarn) {
        if (selectedIds.size > targetBooks) {
          overflowWarn.classList.remove('hidden');
          overflowWarn.innerHTML = `
            <span>Você selecionou <strong>${selectedIds.size}</strong> obrigatórios, acima da meta total de <strong>${targetBooks}</strong>.</span>
            <button type="button" class="btn btn-secondary btn-xs" id="btn-ag-raise-target">Ajustar meta para ${selectedIds.size}</button>
          `;
          const raiseBtn = overflowWarn.querySelector('#btn-ag-raise-target');
          if (raiseBtn) {
            raiseBtn.addEventListener('click', () => {
              targetBooks = selectedIds.size;
              const inp = dialogEl.querySelector('#ag-target-books');
              if (inp) inp.value = String(targetBooks);
              updatePresetActive();
              renderSelectedChips();
            });
          }
        } else {
          overflowWarn.classList.add('hidden');
          overflowWarn.innerHTML = '';
        }
      }
      if (!wrap) return;
      if (selectedIds.size === 0) {
        wrap.innerHTML = `<div class="table-meta" style="padding:6px 2px">Nenhum livro obrigatório selecionado ainda. Escolha abaixo os títulos que você quer priorizar em ${curYear}.</div>`;
        return;
      }
      const list = Array.from(selectedIds).map(id => bookMap.get(id)).filter(Boolean);
      wrap.innerHTML = list.map(b => {
        const bg = b.spineColor || '#3a2d24';
        const isRead = b.status === 'read';
        return `
          <div class="ag-selected-chip ${isRead ? 'is-read' : ''}">
            <div class="ag-chip-thumb" style="background:${bg}">
              ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" />` : `${icon('bookOpen', 12)}`}
            </div>
            <div class="ag-chip-text">
              <span class="ag-chip-title" title="${M.escapeHtml(b.title)}">${M.escapeHtml(b.title)}</span>
              ${isRead ? `<span class="ag-chip-done">${icon('check', 10)} Lido</span>` : ''}
            </div>
            <button type="button" class="ag-chip-remove" data-ag-remove="${b.id}" aria-label="Remover ${M.escapeHtml(b.title)}">${icon('x', 12)}</button>
          </div>
        `;
      }).join('');

      wrap.querySelectorAll('[data-ag-remove]').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedIds.delete(btn.dataset.agRemove);
          renderSelectedChips();
          renderPickerRows();
        });
      });
    }

    function renderPickerRows() {
      const listEl = dialogEl.querySelector('#ag-picker-list');
      if (!listEl) return;
      const filtered = getFilteredBooks();
      if (allEligibleBooks.length === 0) {
        listEl.innerHTML = `
          <div class="ag-picker-empty">
            <p style="margin:0 0 8px">Você ainda não cadastrou livros no acervo.</p>
            <button type="button" class="btn btn-secondary btn-xs" id="btn-ag-add-first-book">${icon('plus', 13)} Cadastrar um livro</button>
          </div>
        `;
        const addFirst = listEl.querySelector('#btn-ag-add-first-book');
        if (addFirst) addFirst.addEventListener('click', () => actions.openAddBook());
        return;
      }
      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="ag-picker-empty">Nenhum livro encontrado nesse filtro.</div>`;
        return;
      }
      listEl.innerHTML = filtered.slice(0, pickerLimit).map(b => {
        const checked = selectedIds.has(b.id);
        const bg = b.spineColor || '#3a2d24';
        const st = M.getStatusMeta(b.status);
        const spaceTag = M.isPhysicalBook(b) && M.isDigitalAudioBook(b)
          ? 'Físico + Digital'
          : (M.isPhysicalBook(b) ? 'Físico' : (M.isDigitalAudioBook(b) ? 'Digital' : st.shortLabel));
        return `
          <label class="ag-picker-row ${checked ? 'is-selected' : ''}">
            <input type="checkbox" class="cat-bulk-cb" data-ag-toggle="${b.id}" ${checked ? 'checked' : ''} />
            <div class="ag-picker-cover" style="background:${bg}">
              ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" loading="lazy" />` : `${icon('bookOpen', 13)}`}
            </div>
            <div class="ag-picker-info">
              <div class="ag-picker-title">${M.escapeHtml(b.title)}</div>
              <div class="table-meta">${M.escapeHtml(b.author || 'Autor desconhecido')}${b.seriesName ? ` • ${M.escapeHtml(b.seriesName)}` : ''}</div>
            </div>
            <span class="badge badge-${b.status}" style="font-size:0.68rem;flex-shrink:0">${M.escapeHtml(spaceTag)}</span>
          </label>
        `;
      }).join('') + (filtered.length > pickerLimit ? `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 4px">
          <span class="table-meta tabular">Mostrando ${pickerLimit} de ${filtered.length} livros</span>
          <button type="button" class="btn btn-secondary btn-xs" id="btn-ag-show-more">${icon('plus', 12)} Mostrar mais (${Math.min(80, filtered.length - pickerLimit)})</button>
        </div>
      ` : '');

      const moreBtn = listEl.querySelector('#btn-ag-show-more');
      if (moreBtn) {
        moreBtn.addEventListener('click', () => {
          const prevScroll = listEl.scrollTop;
          pickerLimit += 80;
          renderPickerRows();
          listEl.scrollTop = prevScroll;
        });
      }

      listEl.querySelectorAll('[data-ag-toggle]').forEach(cb => {
        cb.addEventListener('change', () => {
          const id = cb.dataset.agToggle;
          if (cb.checked) selectedIds.add(id);
          else selectedIds.delete(id);
          cb.closest('.ag-picker-row').classList.toggle('is-selected', cb.checked);
          renderSelectedChips();
        });
      });
    }

    function updatePresetActive() {
      dialogEl.querySelectorAll('[data-ag-preset]').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.agPreset) === targetBooks);
      });
    }

    dialogEl.innerHTML = `
      <form id="annual-goal-form" style="display:flex;flex-direction:column;flex:1;min-height:0;overflow:hidden" novalidate>
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:8px">
            <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('trophy', 13)} Meta de ${curYear}</span>
          </div>
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
        </div>

        <div class="modal-body">
          <h2 style="font-size:1.38rem;margin-bottom:4px">${existing ? `Editar Meta de ${curYear}` : `Definir Meta de ${curYear}`}</h2>
          <p class="text-secondary" style="margin:0 0 16px;font-size:0.85rem">
            Escolha quantos livros deseja ler neste ano e marque os títulos obrigatórios que você faz questão de concluir em ${curYear}.
          </p>

          <!-- 1. Número de livros desejados -->
          <div class="ag-section-card">
            <div class="ag-target-grid">
              <div class="form-group" style="margin:0">
                <label class="form-label" for="ag-target-books">Quantos livros você quer ler em ${curYear}?</label>
                <div class="ag-stepper">
                  <button type="button" class="btn btn-secondary btn-sm ag-step-btn" id="ag-step-minus" aria-label="Diminuir">−</button>
                  <input type="number" class="form-input ag-target-input" id="ag-target-books" min="1" max="500" value="${targetBooks}" required />
                  <button type="button" class="btn btn-secondary btn-sm ag-step-btn" id="ag-step-plus" aria-label="Aumentar">+</button>
                </div>
                <div class="ag-presets-row">
                  ${[12, 24, 30, 52].map(n => `
                    <button type="button" class="toggle-chip ${targetBooks === n ? 'active' : ''}" data-ag-preset="${n}">${n} livros</button>
                  `).join('')}
                </div>
              </div>

              <div class="form-group" style="margin:0">
                <label class="form-label" for="ag-title">Título da meta</label>
                <input type="text" class="form-input" id="ag-title" value="${M.escapeHtml(goalTitle)}" placeholder="Ex.: Meta de Leitura ${curYear}" />
              </div>
            </div>
          </div>

          <!-- 2. Leituras obrigatórias do ano -->
          <div class="ag-section-card" style="margin-top:14px">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
              <div style="display:flex;align-items:center;gap:7px">
                <span style="color:var(--accent);display:inline-flex">${icon('bookmark', 16)}</span>
                <strong style="font-size:0.94rem">Leituras Obrigatórias de ${curYear}</strong>
              </div>
              <span class="badge" id="ag-mandatory-count-badge" style="background:var(--accent-soft);color:var(--accent)"></span>
            </div>

            <div id="ag-overflow-warn" class="ag-overflow-warn hidden"></div>
            <div id="ag-selected-wrap" class="ag-selected-list"></div>

            <div class="ag-picker-toolbar">
              <div class="search-input-wrap" style="flex:1;min-width:200px">
                <span class="search-icon">${icon('search', 14)}</span>
                <input type="search" class="form-input" id="ag-book-search" placeholder="Buscar livro por título, autor ou saga..." autocomplete="off" />
              </div>
              <button type="button" class="btn btn-secondary btn-xs" id="btn-ag-quick-new-book">
                ${icon('plus', 13)} Novo livro
              </button>
            </div>

            <div class="ag-filter-pills" role="group" aria-label="Filtrar livros para obrigatórios">
              <button type="button" class="toggle-chip ${filterMode === 'unread' ? 'active' : ''}" data-ag-flt="unread">Não lidos</button>
              <button type="button" class="toggle-chip ${filterMode === 'all' ? 'active' : ''}" data-ag-flt="all">Todos (${allEligibleBooks.length})</button>
              <button type="button" class="toggle-chip ${filterMode === 'physical' ? 'active' : ''}" data-ag-flt="physical">Estante Física</button>
              <button type="button" class="toggle-chip ${filterMode === 'digital' ? 'active' : ''}" data-ag-flt="digital">Acervo Digital</button>
              <button type="button" class="toggle-chip ${filterMode === 'planned' ? 'active' : ''}" data-ag-flt="planned">Quero Ler / Wishlist</button>
            </div>

            <div class="ag-picker-list" id="ag-picker-list"></div>
          </div>
        </div>

        <div class="modal-footer" style="justify-content:space-between">
          <div>
            ${existing ? `
              <button type="button" class="btn btn-ghost btn-sm" id="btn-ag-delete" style="color:var(--danger)">
                ${icon('trash', 14)} Remover meta
              </button>
            ` : ''}
          </div>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-ag-cancel">Cancelar</button>
            <button type="submit" class="btn btn-primary btn-sm" id="btn-ag-save">
              ${icon('check', 14)} Salvar Meta de ${curYear}
            </button>
          </div>
        </div>
      </form>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-ag-cancel').addEventListener('click', actions.closeModal);

    const targetInp = dialogEl.querySelector('#ag-target-books');
    const titleInp = dialogEl.querySelector('#ag-title');
    const searchInp = dialogEl.querySelector('#ag-book-search');

    function setTarget(nextVal) {
      targetBooks = Math.max(1, Math.min(500, Math.round(Number(nextVal) || 1)));
      targetInp.value = String(targetBooks);
      updatePresetActive();
      renderSelectedChips();
    }

    dialogEl.querySelector('#ag-step-minus').addEventListener('click', () => setTarget(targetBooks - 1));
    dialogEl.querySelector('#ag-step-plus').addEventListener('click', () => setTarget(targetBooks + 1));
    targetInp.addEventListener('input', () => {
      const parsed = parseInt(targetInp.value, 10);
      if (Number.isFinite(parsed) && parsed >= 1) {
        targetBooks = Math.min(500, parsed);
        updatePresetActive();
        renderSelectedChips();
      }
    });

    dialogEl.querySelectorAll('[data-ag-preset]').forEach(btn => {
      btn.addEventListener('click', () => setTarget(Number(btn.dataset.agPreset)));
    });

    dialogEl.querySelectorAll('[data-ag-flt]').forEach(btn => {
      btn.addEventListener('click', () => {
        filterMode = btn.dataset.agFlt;
        pickerLimit = 80;
        dialogEl.querySelectorAll('[data-ag-flt]').forEach(b => b.classList.toggle('active', b === btn));
        renderPickerRows();
      });
    });

    searchInp.addEventListener('input', () => {
      searchQuery = searchInp.value;
      pickerLimit = 80;
      renderPickerRows();
    });

    const quickNewBtn = dialogEl.querySelector('#btn-ag-quick-new-book');
    if (quickNewBtn) {
      quickNewBtn.addEventListener('click', () => actions.openAddBook());
    }

    const delBtn = dialogEl.querySelector('#btn-ag-delete');
    if (delBtn && existing) {
      delBtn.addEventListener('click', () => {
        if (window.confirm(`Remover a meta "${existing.title || `Meta de Leitura ${curYear}`}"?`)) {
          actions.deleteGoal(existing.id);
          actions.closeModal();
        }
      });
    }

    dialogEl.querySelector('#annual-goal-form').addEventListener('submit', e => {
      e.preventDefault();
      const finalTarget = Math.max(1, Math.min(500, parseInt(targetInp.value, 10) || targetBooks || 12));
      const finalTitle = (titleInp.value || '').trim() || `Meta de Leitura ${curYear}`;
      actions.savePrimaryAnnualGoal({
        existingGoalId: existing ? existing.id : null,
        title: finalTitle,
        targetBooks: finalTarget,
        mandatoryBookIds: Array.from(selectedIds)
      });
      actions.closeModal();
    });

    renderSelectedChips();
    renderPickerRows();

    if (options.focusMandatory && searchInp) {
      setTimeout(() => searchInp.focus(), 60);
    }
  }

  return { render, resolvePrimaryAnnualGoal };
})();
