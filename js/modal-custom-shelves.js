/* ============================================================
   BIBLIONTHECA — Modal Gerenciador de Prateleiras Personalizadas
   Agrupamentos livres independentes das Sagas & Coleções
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ModalCustomShelves = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  function render(dialogEl, state, actions, opts) {
    const options = opts || {};
    let editingId = null;

    function paint() {
      const shelves = Array.isArray(state.customShelves) ? state.customShelves : [];
      const activeBookIds = new Set((state.books || []).filter(b => !M.isFormer(b)).map(b => b.id));

      dialogEl.innerHTML = `
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:8px">
            <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('bookmark', 13)} Prateleiras Personalizadas</span>
          </div>
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
        </div>

        <div class="modal-body">
          <h2 style="font-size:1.35rem;margin-bottom:4px">Prateleiras Personalizadas</h2>
          <p class="text-secondary" style="margin:0 0 14px;font-size:0.85rem">
            Crie agrupamentos livres independentes das Sagas (ex.: <em>Para ler nas férias</em>, <em>Clássicos para reler</em>, <em>Favoritos da vida</em>, <em>Emprestáveis</em>).
          </p>

          <!-- Criar nova prateleira -->
          <form id="custom-shelf-create-form" class="ag-section-card" style="margin-bottom:14px">
            <div class="form-group" style="margin-bottom:8px">
              <label class="form-label" for="cs-new-name">Nova prateleira personalizada</label>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <input type="text" class="form-input" id="cs-new-name" placeholder="Ex.: Para ler nas férias" maxlength="60" style="flex:1;min-width:190px" required />
                <button type="submit" class="btn btn-primary btn-sm">${icon('plus', 14)} Criar</button>
              </div>
            </div>
            <input type="text" class="form-input" id="cs-new-desc" placeholder="Descrição curta (opcional)" maxlength="120" style="font-size:0.82rem" />
          </form>

          <!-- Lista de prateleiras existentes -->
          ${shelves.length === 0 ? `
            <div class="empty-state" style="padding:28px 16px">
              ${icon('bookmark', 28)}
              <h3 style="margin:8px 0 4px">Nenhuma prateleira criada ainda</h3>
              <p style="margin:0">Crie sua primeira prateleira acima e vincule livros diretamente pela ficha de cada título.</p>
            </div>
          ` : `
            <div class="cs-list" aria-label="Suas prateleiras personalizadas">
              ${shelves.map(sh => {
                const count = (sh.bookIds || []).filter(id => activeBookIds.has(id)).length;
                const isEditing = editingId === sh.id;
                return `
                  <div class="cs-row ${isEditing ? 'is-editing' : ''}">
                    ${isEditing ? `
                      <form class="cs-edit-form" data-cs-save-form="${sh.id}" style="flex:1;display:flex;flex-direction:column;gap:6px">
                        <input type="text" class="form-input" name="name" value="${M.escapeHtml(sh.name)}" maxlength="60" required />
                        <input type="text" class="form-input" name="description" value="${M.escapeHtml(sh.description || '')}" placeholder="Descrição (opcional)" maxlength="120" style="font-size:0.8rem" />
                        <div style="display:flex;gap:6px;justify-content:flex-end">
                          <button type="button" class="btn btn-ghost btn-xs" data-cs-cancel-edit>Cancelar</button>
                          <button type="submit" class="btn btn-primary btn-xs">${icon('check', 12)} Salvar</button>
                        </div>
                      </form>
                    ` : `
                      <div style="min-width:0;flex:1">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                          <strong style="font-size:0.92rem;font-family:var(--font-serif)">${M.escapeHtml(sh.name)}</strong>
                          <span class="split-pill tabular">${count} ${count === 1 ? 'livro' : 'livros'}</span>
                        </div>
                        ${sh.description ? `<div class="table-meta" style="margin-top:2px">${M.escapeHtml(sh.description)}</div>` : ''}
                      </div>
                      <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;flex-wrap:wrap">
                        <button type="button" class="btn btn-secondary btn-xs" data-cs-view="${sh.id}" title="Filtrar no Catálogo">
                          ${icon('eye', 12)} Ver
                        </button>
                        <button type="button" class="btn btn-ghost btn-xs" data-cs-edit="${sh.id}" title="Renomear prateleira" aria-label="Renomear">
                          ${icon('edit', 13)}
                        </button>
                        <button type="button" class="btn btn-ghost btn-xs" data-cs-del="${sh.id}" title="Excluir prateleira" aria-label="Excluir" style="color:var(--danger)">
                          ${icon('trash', 13)}
                        </button>
                      </div>
                    `}
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>

        <div class="modal-footer">
          ${options.returnToBookId ? `
            <button type="button" class="btn btn-secondary btn-sm" id="btn-cs-back-book">Voltar para o livro</button>
          ` : `<span class="table-meta">${shelves.length} ${shelves.length === 1 ? 'prateleira' : 'prateleiras'}</span>`}
          <button type="button" class="btn btn-secondary btn-sm" id="btn-cs-close">Fechar</button>
        </div>
      `;

      dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
      dialogEl.querySelector('#btn-cs-close').addEventListener('click', actions.closeModal);

      const backBookBtn = dialogEl.querySelector('#btn-cs-back-book');
      if (backBookBtn && options.returnToBookId) {
        backBookBtn.addEventListener('click', () => actions.openBookDetail(options.returnToBookId));
      }

      const createForm = dialogEl.querySelector('#custom-shelf-create-form');
      if (createForm) {
        createForm.addEventListener('submit', e => {
          e.preventDefault();
          const nameInp = dialogEl.querySelector('#cs-new-name');
          const descInp = dialogEl.querySelector('#cs-new-desc');
          const name = (nameInp.value || '').trim();
          if (!name) {
            nameInp.focus();
            return;
          }
          actions.createCustomShelf(name, (descInp.value || '').trim(), options.returnToBookId || null);
          paint();
        });
      }

      dialogEl.querySelectorAll('[data-cs-edit]').forEach(btn => {
        btn.addEventListener('click', () => {
          editingId = btn.dataset.csEdit;
          paint();
          const inp = dialogEl.querySelector('.cs-edit-form input[name="name"]');
          if (inp) { inp.focus(); inp.select(); }
        });
      });

      dialogEl.querySelectorAll('[data-cs-cancel-edit]').forEach(btn => {
        btn.addEventListener('click', () => {
          editingId = null;
          paint();
        });
      });

      dialogEl.querySelectorAll('[data-cs-save-form]').forEach(form => {
        form.addEventListener('submit', e => {
          e.preventDefault();
          const sid = form.dataset.csSaveForm;
          const fd = new FormData(form);
          const name = String(fd.get('name') || '').trim();
          const desc = String(fd.get('description') || '').trim();
          if (!name) return;
          actions.renameCustomShelf(sid, name, desc);
          editingId = null;
          paint();
        });
      });

      dialogEl.querySelectorAll('[data-cs-del]').forEach(btn => {
        btn.addEventListener('click', () => {
          const sid = btn.dataset.csDel;
          const sh = (state.customShelves || []).find(s => s.id === sid);
          if (!sh) return;
          if (!window.confirm(`Excluir a prateleira "${sh.name}"? Os livros continuam normalmente na sua biblioteca.`)) return;
          actions.deleteCustomShelf(sid);
          if (editingId === sid) editingId = null;
          paint();
        });
      });

      dialogEl.querySelectorAll('[data-cs-view]').forEach(btn => {
        btn.addEventListener('click', () => {
          const sid = btn.dataset.csView;
          actions.closeModal();
          actions.openCatalogWithCustomShelf(sid);
        });
      });
    }

    paint();
  }

  return { render };
})();
