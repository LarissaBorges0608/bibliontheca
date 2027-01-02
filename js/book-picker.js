/* ============================================================
   BIBLIONTHECA — Componente Reutilizável de Seleção de Livros
   Lista estruturada com busca, filtros rápidos, mini-capa, autor e paginação
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.BookPicker = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  function mount(hostEl, config) {
    if (!hostEl) return null;
    const cfg = config || {};
    const books = Array.isArray(cfg.books) ? cfg.books : [];
    const multi = Boolean(cfg.multi);
    const showFilters = cfg.showFilters !== false;
    const pageSize = Number(cfg.pageSize) || 50;
    const priorityAuthor = String(cfg.priorityAuthor || '').trim().toLowerCase();
    const hiddenInputName = cfg.hiddenInputName || '';
    const selectedSet = new Set(Array.isArray(cfg.selectedIds) ? cfg.selectedIds : []);

    let query = '';
    let filterMode = 'all'; // 'all' | 'selected' | 'unread' | 'read' | 'someday'
    let visibleLimit = pageSize;

    function getMatches() {
      const q = query.trim().toLowerCase();
      return books
        .filter(b => {
          if (multi && filterMode === 'selected' && !selectedSet.has(b.id)) return false;
          if (filterMode === 'unread' && b.status !== 'unread') return false;
          if (filterMode === 'read' && b.status !== 'read') return false;
          if (filterMode === 'someday' && b.status !== 'someday') return false;
          if (!q) return true;
          return (b.title || '').toLowerCase().includes(q) ||
            (b.author || '').toLowerCase().includes(q) ||
            (b.seriesName || '').toLowerCase().includes(q);
        })
        .sort((a, b) => {
          if (multi) {
            const sa = selectedSet.has(a.id) ? 0 : 1;
            const sb = selectedSet.has(b.id) ? 0 : 1;
            if (sa !== sb) return sa - sb;
          }
          if (priorityAuthor) {
            const ma = (a.author || '').trim().toLowerCase() === priorityAuthor ? 0 : 1;
            const mb = (b.author || '').trim().toLowerCase() === priorityAuthor ? 0 : 1;
            if (ma !== mb) return ma - mb;
          }
          return (a.title || '').localeCompare(b.title || '', 'pt-BR');
        });
    }

    function paint(preserveScrollTop, refocusSearchPos) {
      const matches = getMatches();
      const visible = matches.slice(0, visibleLimit);
      const hasMore = matches.length > visible.length;

      const hiddenInputsHtml = hiddenInputName
        ? [...selectedSet].map(id => `<input type="hidden" name="${M.escapeHtml(hiddenInputName)}" value="${M.escapeHtml(id)}" />`).join('')
        : '';

      hostEl.innerHTML = `
        <div class="book-picker-panel ${cfg.compact ? 'is-compact' : ''}">
          ${hiddenInputsHtml}
          <div class="book-picker-toolbar">
            <div class="search-input-wrap" style="flex:1;min-width:180px">
              <span class="search-icon">${icon('search', 14)}</span>
              <input type="search"
                     class="form-input"
                     data-bp-search
                     placeholder="${M.escapeHtml(cfg.placeholder || 'Buscar por título, autor ou saga...')}"
                     value="${M.escapeHtml(query)}" />
            </div>
            ${showFilters ? `
              <div class="book-picker-filters" role="group" aria-label="Filtrar livros">
                <button type="button" class="toggle-chip ${filterMode === 'all' ? 'active' : ''}" data-bp-flt="all">Todos (${books.length})</button>
                ${multi ? `<button type="button" class="toggle-chip ${filterMode === 'selected' ? 'active' : ''}" data-bp-flt="selected">Selecionados (${selectedSet.size})</button>` : ''}
                <button type="button" class="toggle-chip ${filterMode === 'unread' ? 'active' : ''}" data-bp-flt="unread">Não lidos</button>
                <button type="button" class="toggle-chip ${filterMode === 'read' ? 'active' : ''}" data-bp-flt="read">Lidos</button>
                <button type="button" class="toggle-chip ${filterMode === 'someday' ? 'active' : ''}" data-bp-flt="someday">Quero ler</button>
              </div>
            ` : ''}
          </div>

          ${visible.length === 0 ? `
            <div class="book-picker-empty">${M.escapeHtml(cfg.emptyText || 'Nenhum livro encontrado para este filtro.')}</div>
          ` : `
            <div class="book-picker-grid" data-bp-scroll>
              ${visible.map(b => {
                const isSel = selectedSet.has(b.id);
                const st = M.getStatusMeta(b.status);
                const bg = b.spineColor || '#4a3a2c';
                const fg = M.getContrastText(bg);
                const sameAuthor = priorityAuthor && (b.author || '').trim().toLowerCase() === priorityAuthor;
                return `
                  <button type="button"
                          class="book-picker-item ${isSel ? 'is-selected' : ''}"
                          data-bp-item="${b.id}">
                    ${multi ? `
                      <span class="book-picker-check ${isSel ? 'is-checked' : ''}" aria-hidden="true">
                        ${isSel ? icon('check', 12) : ''}
                      </span>
                    ` : ''}
                    <span class="book-picker-thumb" style="background:${bg};color:${fg}">
                      ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" loading="lazy" />` : icon('bookOpen', 13)}
                    </span>
                    <span class="book-picker-info">
                      <span class="book-picker-title" title="${M.escapeHtml(b.title)}">${M.escapeHtml(b.title)}</span>
                      <span class="book-picker-sub">
                        ${M.escapeHtml(b.author || 'Autor não inf.')} • ${M.escapeHtml(st.shortLabel)}${sameAuthor ? ' • Mesmo autor' : ''}
                      </span>
                    </span>
                    ${!multi ? `<span class="book-picker-pick-tag">${isSel ? 'Vinculado' : (cfg.pickLabel || 'Escolher')}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>

            <div class="book-picker-foot">
              <span class="table-meta tabular">
                Mostrando <strong>${visible.length}</strong> de ${matches.length} ${matches.length === 1 ? 'livro' : 'livros'}${multi && selectedSet.size > 0 ? ` • <strong>${selectedSet.size}</strong> selecionado${selectedSet.size === 1 ? '' : 's'}` : ''}
              </span>
              ${hasMore ? `
                <button type="button" class="btn btn-secondary btn-xs" data-bp-more>
                  ${icon('plus', 12)} Mostrar mais (${Math.min(pageSize, matches.length - visible.length)})
                </button>
              ` : ''}
            </div>
          `}
        </div>
      `;

      const scrollBox = hostEl.querySelector('[data-bp-scroll]');
      if (scrollBox && typeof preserveScrollTop === 'number') {
        scrollBox.scrollTop = preserveScrollTop;
      }

      const searchInp = hostEl.querySelector('[data-bp-search]');
      if (searchInp) {
        if (typeof refocusSearchPos === 'number') {
          searchInp.focus();
          try { searchInp.setSelectionRange(refocusSearchPos, refocusSearchPos); } catch { /* ignore */ }
        }
        searchInp.addEventListener('input', () => {
          query = searchInp.value;
          visibleLimit = pageSize;
          paint(0, searchInp.selectionStart || query.length);
        });
      }

      hostEl.querySelectorAll('[data-bp-flt]').forEach(btn => {
        btn.addEventListener('click', () => {
          filterMode = btn.dataset.bpFlt;
          visibleLimit = pageSize;
          paint(0);
        });
      });

      const moreBtn = hostEl.querySelector('[data-bp-more]');
      if (moreBtn) {
        moreBtn.addEventListener('click', () => {
          const curTop = scrollBox ? scrollBox.scrollTop : 0;
          visibleLimit += pageSize;
          paint(curTop);
        });
      }

      hostEl.querySelectorAll('[data-bp-item]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.bpItem;
          const book = books.find(b => b.id === id);
          if (!book) return;
          if (multi) {
            const curTop = scrollBox ? scrollBox.scrollTop : 0;
            const willAdd = !selectedSet.has(id);
            if (willAdd) selectedSet.add(id);
            else selectedSet.delete(id);
            if (typeof cfg.onToggle === 'function') cfg.onToggle(book, willAdd, [...selectedSet]);
            paint(curTop);
          } else {
            if (typeof cfg.onPick === 'function') cfg.onPick(book);
          }
        });
      });
    }

    paint();

    return {
      getSelectedIds: () => [...selectedSet],
      focusSearch: () => {
        const inp = hostEl.querySelector('[data-bp-search]');
        if (inp) inp.focus();
      }
    };
  }

  function renderModal(dialogEl, config, actions) {
    const cfg = config || {};
    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon(cfg.icon || 'bookOpen', 13)} ${M.escapeHtml(cfg.badge || 'Selecionar Livro')}</span>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>
      <div class="modal-body">
        <h2 style="font-size:1.32rem;margin-bottom:4px">${M.escapeHtml(cfg.title || 'Selecionar Livro')}</h2>
        ${cfg.subtitle ? `<p class="text-secondary" style="margin:0 0 12px;font-size:0.85rem">${M.escapeHtml(cfg.subtitle)}</p>` : ''}
        <div id="bp-modal-slot"></div>
      </div>
      <div class="modal-footer">
        <span class="table-meta">${M.escapeHtml(cfg.footerHint || '')}</span>
        <button type="button" class="btn btn-secondary btn-sm" id="bp-modal-close">Fechar</button>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#bp-modal-close').addEventListener('click', actions.closeModal);

    const api = mount(dialogEl.querySelector('#bp-modal-slot'), {
      ...cfg,
      onPick: book => {
        if (typeof cfg.onPick === 'function') cfg.onPick(book);
        if (cfg.closeOnPick !== false) actions.closeModal();
      }
    });
    if (api) api.focusSearch();
    return api;
  }

  return { mount, renderModal };
})();
