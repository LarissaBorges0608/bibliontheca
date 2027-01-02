/* ============================================================
   BIBLIOTHECA — Modais de Detalhe e Criação de Desafios & Metas
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ModalChallenge = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  function renderBookLinkSection(linkedBooks, allCandidateBooks, onAddAttr, onRemoveAttr) {
    const linkedIds = new Set(linkedBooks.map(b => b.id));
    const available = allCandidateBooks
      .filter(b => !linkedIds.has(b.id))
      .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));

    return `
      <div class="form-section" style="margin-top:16px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
          <div class="form-section-title" style="margin:0">${icon('bookOpen', 16)} Livros Vinculados (${linkedBooks.length})</div>
          ${available.length > 0 ? `
            <button type="button" class="btn btn-secondary btn-xs" id="${onAddAttr}">
              ${icon('plus', 13)} Vincular livro do acervo
            </button>
          ` : ''}
        </div>
        <div id="${onAddAttr}-slot" class="hidden"></div>

        ${linkedBooks.length === 0 ? `
          <p class="text-muted" style="font-size:0.84rem;margin:0">Nenhum livro vinculado ou contabilizado ainda. Use o botão acima ou marque livros como Lido.</p>
        ` : `
          <div class="author-profile-books-grid">
            ${linkedBooks.map(b => {
              const st = M.getStatusMeta(b.status);
              const fg = M.getContrastText(b.spineColor);
              return `
                <div class="author-mini-book-card" data-chg-open-book="${b.id}">
                  <div class="mini-book-thumb" style="background:${b.spineColor};color:${fg}">
                    ${b.coverUrl ? `<img src="${M.escapeHtml(b.coverUrl)}" alt="" />` : M.escapeHtml((b.title || '?')[0].toUpperCase())}
                  </div>
                  <div style="flex:1;min-width:0">
                    <div style="font-weight:700;font-size:0.86rem;line-height:1.2">${M.escapeHtml(b.title)}</div>
                    <div class="table-meta">${M.escapeHtml(b.author)}${b.pages ? ` • ${b.pages} págs.` : ''}</div>
                  </div>
                  <span class="badge badge-${b.status}">${st.shortLabel}</span>
                  <button type="button" class="icon-btn" style="width:26px;height:26px" ${onRemoveAttr}="${b.id}" title="Desvincular livro">${icon('x', 13)}</button>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  }

  function bindBookLinkPicker(dialogEl, onAddAttr, linkedBooks, allCandidateBooks, onPickBook) {
    const toggleBtn = dialogEl.querySelector(`#${onAddAttr}`);
    const slotEl = dialogEl.querySelector(`#${onAddAttr}-slot`);
    if (!toggleBtn || !slotEl || !window.LibApp.BookPicker) return;
    const linkedIds = new Set(linkedBooks.map(b => b.id));
    const available = allCandidateBooks.filter(b => !linkedIds.has(b.id));
    let mounted = false;

    toggleBtn.addEventListener('click', () => {
      const willOpen = slotEl.classList.contains('hidden');
      slotEl.classList.toggle('hidden', !willOpen);
      if (willOpen && !mounted) {
        mounted = true;
        const api = window.LibApp.BookPicker.mount(slotEl, {
          books: available,
          multi: false,
          compact: true,
          pageSize: 30,
          pickLabel: 'Vincular',
          placeholder: 'Buscar livro por título, autor ou saga...',
          onPick: book => onPickBook(book)
        });
        if (api) api.focusSearch();
      } else if (willOpen) {
        const inp = slotEl.querySelector('[data-bp-search]');
        if (inp) inp.focus();
      }
    });
  }

  // ---- 1. Modal de Detalhe de Meta por Período (com Histórico de Ciclos Recorrentes) ----
  function renderGoalDetail(dialogEl, goalId, state, actions, focusHistory) {
    const goal = (state.goals || []).find(g => g.id === goalId);
    if (!goal) return;
    const ev = window.LibApp.ViewChallenges.evaluateGoal(goal, state.books);
    const candidates = state.books.filter(b => !M.isFormer(b));

    const historyHtml = ev.isRecurring ? `
      <div class="form-section" id="goal-history-section" style="margin-top:16px;${focusHistory ? 'border-color:#c9a227' : ''}">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          <div class="form-section-title" style="margin:0">${icon('archive', 16)} Ciclos Anteriores (${ev.history.length})</div>
        </div>
        ${ev.history.length === 0 ? `
          <p class="text-muted" style="font-size:0.83rem;margin:0">Nenhum ciclo anterior registrado ainda. Ao virar o período, o resultado atual será arquivado aqui automaticamente.</p>
        ` : `
          <div style="display:flex;flex-direction:column;gap:8px">
            ${ev.history.map(h => {
              const pct = h.targetBooks > 0 ? Math.min(100, Math.round((h.booksCount / h.targetBooks) * 100)) : 0;
              return `
                <div style="padding:10px 12px;border-radius:10px;background:var(--bg-surface);border:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
                  <div>
                    <div style="font-weight:700;font-size:0.9rem">${M.escapeHtml(h.label || h.periodKey)}</div>
                    <div class="table-meta">
                      ${h.booksCount} de ${h.targetBooks} livros (${pct}%)
                      ${h.targetPages ? ` • ${(h.pagesCount || 0).toLocaleString('pt-BR')} / ${h.targetPages.toLocaleString('pt-BR')} págs.` : ''}
                    </div>
                  </div>
                  <span class="badge ${h.completed || h.booksCount >= h.targetBooks ? 'badge-read' : 'badge-abandoned'}">
                    ${h.completed || h.booksCount >= h.targetBooks ? 'Meta concluída' : 'Parcial'}
                  </span>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    ` : '';

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('target', 12)} ${M.escapeHtml(ev.periodLabel)}</span>
          <span class="badge" style="background:var(--bg-hover);color:var(--text-secondary)">${icon('clock', 12)} ${M.escapeHtml(ev.daysLabel)}</span>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <h2 style="font-size:1.5rem;margin-bottom:4px">${M.escapeHtml(goal.title)}</h2>
        <p class="text-secondary" style="margin:0 0 16px;font-size:0.88rem">
          ${ev.booksRemaining === 0 ? 'Parabéns! Você atingiu a meta de livros para este ciclo.' : `Faltam ${ev.booksRemaining} ${ev.booksRemaining === 1 ? 'livro' : 'livros'} para atingir sua meta.`}
        </p>

        <div class="form-section">
          <div style="display:flex;justify-content:space-between;font-weight:700;font-size:0.9rem;margin-bottom:6px">
            <span>Progresso de Livros</span>
            <span class="tabular">${ev.booksCount} de ${ev.targetBooks} (${ev.booksPct}%)</span>
          </div>
          <div class="progress-track" style="height:11px"><div class="progress-fill" style="width:${ev.booksPct}%;background:#c9a227"></div></div>

          ${ev.targetPages > 0 ? `
            <div style="display:flex;justify-content:space-between;font-weight:600;font-size:0.84rem;margin:14px 0 6px">
              <span>Progresso de Páginas</span>
              <span class="tabular">${ev.pagesCount.toLocaleString('pt-BR')} de ${ev.targetPages.toLocaleString('pt-BR')} (${ev.pagesPct}%)</span>
            </div>
            <div class="progress-track"><div class="progress-fill green" style="width:${ev.pagesPct}%"></div></div>
          ` : ''}
        </div>

        ${focusHistory ? historyHtml : ''}
        ${renderBookLinkSection(ev.matchedBooks, candidates, 'sel-add-goal-book', 'data-rm-goal-book')}
        ${!focusHistory ? historyHtml : ''}
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-danger btn-sm" id="btn-del-goal">${icon('trash', 14)} Excluir Meta</button>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-edit-goal">${icon('edit', 14)} Editar Meta</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-close-footer">Fechar</button>
        </div>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-close-footer').addEventListener('click', actions.closeModal);

    const goMapBtn = dialogEl.querySelector('#btn-preset-go-world-map');
    if (goMapBtn) {
      goMapBtn.addEventListener('click', () => {
        actions.closeModal();
        actions.openWorldMap();
      });
    }
    dialogEl.querySelector('#btn-edit-goal').addEventListener('click', () => actions.openChallengeCreator('goal', goal));
    dialogEl.querySelector('#btn-del-goal').addEventListener('click', () => {
      if (window.confirm(`Excluir a meta "${goal.title}"?`)) {
        actions.deleteGoal(goal.id);
        actions.closeModal();
      }
    });

    bindBookLinkPicker(dialogEl, 'sel-add-goal-book', ev.matchedBooks, candidates, book => {
      actions.toggleGoalBook(goal.id, book.id, true);
    });

    dialogEl.querySelectorAll('[data-rm-goal-book]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.toggleGoalBook(goal.id, btn.dataset.rmGoalBook, false);
      });
    });

    dialogEl.querySelectorAll('[data-chg-open-book]').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('[data-rm-goal-book]')) return;
        actions.openBookDetail(el.dataset.chgOpenBook);
      });
    });
  }

  // ---- 2. Modal de Detalhe de Desafio Pronto ----
  function renderPresetDetail(dialogEl, presetId, state, actions) {
    const presets = window.LibApp.ViewChallenges.evaluatePresets(state);
    const p = presets.find(x => x.id === presetId);
    if (!p) return;
    const candidates = state.books.filter(b => !M.isFormer(b));

    let extraHtml = '';
    if (p.id === 'az') {
      extraHtml = `
        <div class="form-section">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px">
            <div class="form-section-title" style="margin:0">${icon('bookOpen', 16)} Alfabeto de A a Z (${p.current}/26)</div>
            <div class="segmented-group">
              <button type="button" class="seg-btn ${p.extra.azMode === 'title' ? 'active' : ''}" data-modal-az="title">Por Título (sem artigos)</button>
              <button type="button" class="seg-btn ${p.extra.azMode === 'author' ? 'active' : ''}" data-modal-az="author">Por Autor(a)</button>
            </div>
          </div>
          <div class="az-detail-grid">
            ${window.LibApp.ViewChallenges.ALPHABET.map(letter => {
              const items = p.extra.azMap[letter];
              const done = items.length > 0;
              return `
                <div class="az-detail-cell ${done ? 'done' : ''}" ${done ? `data-chg-open-book="${items[0].id}"` : ''}>
                  <span class="az-detail-letter">${letter}</span>
                  <span class="az-detail-title">${done ? M.escapeHtml(items[0].title) : 'Pendente'}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (p.id === 'world') {
      const milestones = p.extra.milestones || [
        { count: 10, label: '10' },
        { count: 25, label: '25' },
        { count: 50, label: '50' },
        { count: 100, label: '100' },
        { count: p.target, label: `Todos (${p.target})` }
      ];
      extraHtml = `
        <div class="form-section">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <div class="form-section-title" style="margin:0">${icon('globe', 16)} Países Conquistados (${p.current} / ${p.target})</div>
            <button type="button" class="btn btn-secondary btn-xs" id="btn-preset-go-world-map">
              ${icon('globe', 13)} Ver no Mapa
            </button>
          </div>
          <div class="world-milestones-row" style="margin-bottom:12px">
            ${milestones.map(ms => `
              <span class="world-milestone-pill ${p.current >= ms.count ? 'reached' : ''}">
                ${p.current >= ms.count ? icon('check', 11) : ''} ${M.escapeHtml(ms.label)}
              </span>
            `).join('')}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${p.extra.conqueredCountries.length > 0
              ? p.extra.conqueredCountries.map(c => `<span class="badge badge-read">${M.escapeHtml(c.name)} (${c.readBooks.length} lido${c.readBooks.length === 1 ? '' : 's'})</span>`).join('')
              : '<span class="text-muted">Marque livros de autores de diferentes países como Lido para preencher este desafio.</span>'}
          </div>
        </div>
      `;
    } else if (p.id === 'rainbow') {
      extraHtml = `
        <div class="form-section">
          <div class="form-section-title">${icon('palette', 16)} Cores da Estante (${p.current}/${p.target})</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:8px">
            ${p.extra.rainbowFamilies.map(f => `
              <div style="padding:8px 10px;border-radius:9px;border:1px solid var(--border);background:var(--bg-surface);display:flex;align-items:center;gap:8px;opacity:${f.books.length > 0 ? 1 : 0.55}">
                <span class="color-dot" style="background:${f.swatch};width:16px;height:16px"></span>
                <div style="min-width:0">
                  <div style="font-size:0.8rem;font-weight:700">${f.label}</div>
                  <div class="table-meta">${f.books.length > 0 ? M.escapeHtml(f.books[0].title) : 'Pendente'}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (p.id === 'sagas') {
      extraHtml = `
        <div class="form-section">
          <div class="form-section-title">${icon('layers', 16)} Sagas na Biblioteca (${p.extra.completedSeries.length} concluída(s))</div>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${p.extra.allSeries.map(s => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:8px;background:var(--bg-surface);border:1px solid var(--border)">
                <div><strong>${M.escapeHtml(s.name)}</strong> <span class="table-meta">(${s.readCount}/${s.expectedTotal} lidos)</span></div>
                <span class="badge ${s.readCount >= s.expectedTotal ? 'badge-read' : 'badge-unread'}">${s.readCount >= s.expectedTotal ? 'Concluída' : 'Em andamento'}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    dialogEl.innerHTML = `
      <div class="modal-header">
        <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon(p.iconName, 13)} Desafio Literário</span>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <h2 style="font-size:1.5rem;margin-bottom:4px">${M.escapeHtml(p.title)}</h2>
        <p class="text-secondary" style="margin:0 0 14px;font-size:0.88rem">${M.escapeHtml(p.subtitle)}</p>

        <div class="form-section">
          <div style="display:flex;justify-content:space-between;font-weight:700;font-size:0.9rem;margin-bottom:6px">
            <span>Progresso atual</span>
            <span class="tabular">${p.current} / ${p.target} ${p.unit} (${p.pct}%)</span>
          </div>
          <div class="progress-track" style="height:11px"><div class="progress-fill" style="width:${p.pct}%;background:${p.pct >= 100 ? '#4d7c0f' : '#c9a227'}"></div></div>
        </div>

        ${extraHtml}
        ${renderBookLinkSection(p.books, candidates, 'sel-add-preset-book', 'data-rm-preset-book')}
      </div>

      <div class="modal-footer">
        <span class="info-tip-icon" title="Livros marcados como Lido entram automaticamente; você também pode vincular outros livros manualmente.">${icon('info', 15)}</span>
        <button type="button" class="btn btn-primary btn-sm" id="btn-close-footer">Fechar</button>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-close-footer').addEventListener('click', actions.closeModal);

    const goMapBtn = dialogEl.querySelector('#btn-preset-go-world-map');
    if (goMapBtn) {
      goMapBtn.addEventListener('click', () => {
        actions.closeModal();
        actions.openWorldMap();
      });
    }

    dialogEl.querySelectorAll('[data-modal-az]').forEach(btn => {
      btn.addEventListener('click', () => {
        actions.updatePresetConfig({ azMode: btn.dataset.modalAz }, presetId);
      });
    });

    bindBookLinkPicker(dialogEl, 'sel-add-preset-book', p.books, candidates, book => {
      actions.togglePresetBook(presetId, book.id, true);
    });

    dialogEl.querySelectorAll('[data-rm-preset-book]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.togglePresetBook(presetId, btn.dataset.rmPresetBook, false);
      });
    });

    dialogEl.querySelectorAll('[data-chg-open-book]').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('[data-rm-preset-book]')) return;
        actions.openBookDetail(el.dataset.chgOpenBook);
      });
    });
  }

  // ---- 3. Modal de Detalhe de Desafio Personalizado ----
  function renderCustomDetail(dialogEl, chId, state, actions) {
    const ch = ((state.challenges && state.challenges.custom) || []).find(c => c.id === chId);
    if (!ch) return;
    const ev = window.LibApp.ViewChallenges.evaluateCustomChallenge(ch, state);
    const candidates = state.books.filter(b => !M.isFormer(b));

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('checkSquare', 12)} Desafio Personalizado</span>
          <span class="badge" style="background:var(--bg-hover);color:var(--text-secondary)">${M.escapeHtml(ev.periodText)}</span>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <h2 style="font-size:1.5rem;margin-bottom:4px">${M.escapeHtml(ch.title)}</h2>
        ${ch.description ? `<p class="text-secondary" style="margin:0 0 14px;font-size:0.88rem">${M.escapeHtml(ch.description)}</p>` : ''}

        <div class="form-section">
          <div style="display:flex;justify-content:space-between;font-weight:700;font-size:0.9rem;margin-bottom:6px">
            <span>Progresso</span>
            <span class="tabular">${ev.current} / ${ev.target} ${ev.unit} (${ev.pct}%)</span>
          </div>
          <div class="progress-track" style="height:11px"><div class="progress-fill" style="width:${ev.pct}%;background:${ev.pct >= 100 ? '#4d7c0f' : '#c9a227'}"></div></div>
        </div>

        ${ch.ruleType === 'checklist' ? `
          <div class="form-section">
            <div class="form-section-title">${icon('checkSquare', 16)} Itens da Checklist</div>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${(ch.checklist || []).map(item => `
                <div class="checklist-row">
                  <label style="display:flex;align-items:center;gap:8px;flex:1;cursor:pointer">
                    <input type="checkbox" data-chk-toggle="${item.id}" ${item.done ? 'checked' : ''} />
                    <span style="${item.done ? 'text-decoration:line-through;opacity:0.7' : 'font-weight:600'}">${M.escapeHtml(item.text)}</span>
                  </label>
                  <select class="form-select" style="font-size:0.78rem;padding:4px 8px;max-width:210px" data-chk-book="${item.id}">
                    <option value="">Vincular livro...</option>
                    ${candidates.map(b => `<option value="${b.id}" ${item.bookId === b.id ? 'selected' : ''}>${M.escapeHtml(b.title)}</option>`).join('')}
                  </select>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${renderBookLinkSection(ev.books, candidates, 'sel-add-custom-book', 'data-rm-custom-book')}
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-danger btn-sm" id="btn-del-custom">${icon('trash', 14)} Excluir Desafio</button>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-edit-custom">${icon('edit', 14)} Editar</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-close-footer">Fechar</button>
        </div>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-close-footer').addEventListener('click', actions.closeModal);

    const goMapBtn = dialogEl.querySelector('#btn-preset-go-world-map');
    if (goMapBtn) {
      goMapBtn.addEventListener('click', () => {
        actions.closeModal();
        actions.openWorldMap();
      });
    }
    dialogEl.querySelector('#btn-edit-custom').addEventListener('click', () => actions.openChallengeCreator('custom', ch));
    dialogEl.querySelector('#btn-del-custom').addEventListener('click', () => {
      if (window.confirm(`Excluir o desafio "${ch.title}"?`)) {
        actions.deleteCustomChallenge(ch.id);
        actions.closeModal();
      }
    });

    dialogEl.querySelectorAll('[data-chk-toggle]').forEach(cb => {
      cb.addEventListener('change', () => {
        actions.updateCustomChecklistItem(ch.id, cb.dataset.chkToggle, { done: cb.checked });
      });
    });

    dialogEl.querySelectorAll('[data-chk-book]').forEach(sel => {
      sel.addEventListener('change', () => {
        const bookId = sel.value;
        actions.updateCustomChecklistItem(ch.id, sel.dataset.chkBook, { bookId, done: Boolean(bookId) });
      });
    });

    bindBookLinkPicker(dialogEl, 'sel-add-custom-book', ev.books, candidates, book => {
      actions.toggleCustomChallengeBook(ch.id, book.id, true);
    });

    dialogEl.querySelectorAll('[data-rm-custom-book]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        actions.toggleCustomChallengeBook(ch.id, btn.dataset.rmCustomBook, false);
      });
    });

    dialogEl.querySelectorAll('[data-chg-open-book]').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('[data-rm-custom-book]')) return;
        actions.openBookDetail(el.dataset.chgOpenBook);
      });
    });
  }

  // ---- 4. Modal Criador / Editor de Meta ou Desafio Personalizado ----
  function renderCreator(dialogEl, initialMode, existingItem, state, actions) {
    let mode = initialMode || 'goal'; // 'goal' | 'custom'
    const isEdit = Boolean(existingItem && existingItem.id);
    const curYear = new Date().getFullYear();
    const nextYear = curYear + 1;
    const genres = [...new Set([...M.GENRE_SUGGESTIONS, ...state.books.map(b => b.genre).filter(Boolean)])].sort();
    const authors = M.getRegisteredAuthors(state.books, state.authorsMeta);
    const seriesNames = [...new Set(state.books.map(b => b.seriesName).filter(Boolean))].sort();

    function draw() {
      const todayStr = new Date().toISOString().slice(0, 10);
      const g = mode === 'goal' && isEdit ? {
        ...existingItem,
        durationType: existingItem.durationType || (existingItem.periodType === 'current_year' ? 'recurring_annual' : 'specific_dates')
      } : {
        title: `Meta de Leituras ${curYear}`,
        durationType: 'recurring_annual',
        startDate: todayStr,
        deadlineDate: `${nextYear}-06-15`,
        durationValue: 30,
        durationUnit: 'days',
        targetBooks: 12,
        targetPages: '',
        autoCountPeriod: true
      };

      const ch = mode === 'custom' && isEdit ? {
        ...existingItem,
        durationType: existingItem.durationType || (existingItem.periodType === 'year' ? 'recurring_annual' : (existingItem.periodType === 'range' ? 'specific_dates' : 'continuous'))
      } : {
        title: '',
        description: '',
        durationType: 'continuous',
        startDate: todayStr,
        endDate: `${nextYear}-06-15`,
        durationValue: 90,
        durationUnit: 'days',
        ruleType: 'count',
        targetCount: 5,
        filter: {},
        checklist: [
          { id: M.generateId('chk_'), text: '', done: false, bookId: '' },
          { id: M.generateId('chk_'), text: '', done: false, bookId: '' }
        ]
      };

      dialogEl.innerHTML = `
        <div class="modal-header">
          <h2 style="font-size:1.35rem">${isEdit ? (mode === 'goal' ? 'Editar Meta' : 'Editar Desafio Personalizado') : 'Novo Desafio / Meta'}</h2>
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
        </div>

        <form id="challenge-creator-form" style="display:flex;flex-direction:column;flex:1;min-height:0">
          <div class="modal-body">
            ${!isEdit ? `
              <div class="segmented-group" style="margin-bottom:16px">
                <button type="button" class="seg-btn ${mode === 'goal' ? 'active' : ''}" data-cr-mode="goal">
                  ${icon('target', 14)} Meta por Período / Recorrente
                </button>
                <button type="button" class="seg-btn ${mode === 'custom' ? 'active' : ''}" data-cr-mode="custom">
                  ${icon('trophy', 14)} Desafio Personalizado
                </button>
              </div>
            ` : ''}

            ${mode === 'goal' ? `
              <div class="form-section">
                <div class="form-section-title">${icon('target', 16)} Configurar Meta e Recorrência</div>
                <div class="form-grid">
                  <div class="form-group span-2">
                    <label class="form-label" for="cg-title">Título da meta *</label>
                    <input class="form-input" id="cg-title" name="title" required placeholder="Ex.: Meta Anual, Leitura de Férias, Sprint 90 dias..." value="${M.escapeHtml(g.title)}" />
                  </div>
                  <div class="form-group span-2">
                    <label class="form-label" for="cg-durationType">Tipo de Duração / Recorrência *</label>
                    <select class="form-select" id="cg-durationType" name="durationType">
                      ${M.GOAL_DURATION_TYPES.map(dt => `<option value="${dt.id}" ${g.durationType === dt.id ? 'selected' : ''}>${dt.label}</option>`).join('')}
                    </select>
                  </div>

                  <!-- Data Única / Prazo Específico -->
                  <div class="form-group ${g.durationType === 'specific_dates' ? '' : 'hidden'}" id="grp-cg-start">
                    <label class="form-label" for="cg-startDate">Data de início</label>
                    <input class="form-input" type="date" id="cg-startDate" name="startDate" value="${M.escapeHtml(g.startDate || todayStr)}" />
                  </div>
                  <div class="form-group ${g.durationType === 'specific_dates' ? '' : 'hidden'}" id="grp-cg-deadline">
                    <label class="form-label" for="cg-deadlineDate">Data final (prazo)</label>
                    <input class="form-input" type="date" id="cg-deadlineDate" name="deadlineDate" value="${M.escapeHtml(g.deadlineDate || '')}" />
                  </div>

                  <!-- Contagem por Dias / Meses -->
                  <div class="form-group ${g.durationType === 'duration_count' ? '' : 'hidden'}" id="grp-cg-durval">
                    <label class="form-label" for="cg-durationValue">Duração (quantidade)</label>
                    <input class="form-input" type="number" min="1" id="cg-durationValue" name="durationValue" value="${g.durationValue || 30}" />
                  </div>
                  <div class="form-group ${g.durationType === 'duration_count' ? '' : 'hidden'}" id="grp-cg-durunit">
                    <label class="form-label" for="cg-durationUnit">Unidade</label>
                    <select class="form-select" id="cg-durationUnit" name="durationUnit">
                      <option value="days" ${g.durationUnit !== 'months' ? 'selected' : ''}>Dias (ex.: 30 ou 90 dias)</option>
                      <option value="months" ${g.durationUnit === 'months' ? 'selected' : ''}>Meses (ex.: 6 ou 18 meses)</option>
                    </select>
                  </div>

                  <div class="form-group">
                    <label class="form-label" for="cg-targetBooks">Meta de livros *</label>
                    <input class="form-input" type="number" min="1" id="cg-targetBooks" name="targetBooks" required value="${g.targetBooks || 12}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="cg-targetPages">Meta de páginas</label>
                    <input class="form-input" type="number" min="0" id="cg-targetPages" name="targetPages" placeholder="Ex.: 4000" value="${g.targetPages || ''}" />
                  </div>
                  <div class="form-group span-2">
                    <label class="format-check-pill">
                      <input type="checkbox" name="autoCountPeriod" ${g.autoCountPeriod !== false ? 'checked' : ''} />
                      <span>Incluir livros lidos no período</span>
                    </label>
                  </div>
                </div>
              </div>
            ` : `
              <div class="form-section">
                <div class="form-section-title">${icon('trophy', 16)} Dados e Duração do Desafio</div>
                <div class="form-grid">
                  <div class="form-group span-2">
                    <label class="form-label" for="cc-title">Título do desafio *</label>
                    <input class="form-input" id="cc-title" name="title" required placeholder="Ex.: Maratona de Fantasia, Leituras de Inverno..." value="${M.escapeHtml(ch.title)}" />
                  </div>
                  <div class="form-group span-2">
                    <label class="form-label" for="cc-desc">Descrição</label>
                    <input class="form-input" id="cc-desc" name="description" placeholder="Breve descrição do desafio..." value="${M.escapeHtml(ch.description)}" />
                  </div>
                  <div class="form-group span-2">
                    <label class="form-label" for="cc-durationType">Duração / Recorrência</label>
                    <select class="form-select" id="cc-durationType" name="durationType">
                      ${M.GOAL_DURATION_TYPES.map(dt => `<option value="${dt.id}" ${ch.durationType === dt.id ? 'selected' : ''}>${dt.label}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group ${ch.durationType === 'specific_dates' ? '' : 'hidden'}" id="grp-cc-start">
                    <label class="form-label" for="cc-startDate">Data de início</label>
                    <input class="form-input" type="date" id="cc-startDate" name="startDate" value="${M.escapeHtml(ch.startDate || todayStr)}" />
                  </div>
                  <div class="form-group ${ch.durationType === 'specific_dates' ? '' : 'hidden'}" id="grp-cc-end">
                    <label class="form-label" for="cc-endDate">Data final</label>
                    <input class="form-input" type="date" id="cc-endDate" name="endDate" value="${M.escapeHtml(ch.endDate || ch.deadlineDate || '')}" />
                  </div>
                  <div class="form-group ${ch.durationType === 'duration_count' ? '' : 'hidden'}" id="grp-cc-durval">
                    <label class="form-label" for="cc-durationValue">Duração (quantidade)</label>
                    <input class="form-input" type="number" min="1" id="cc-durationValue" name="durationValue" value="${ch.durationValue || 90}" />
                  </div>
                  <div class="form-group ${ch.durationType === 'duration_count' ? '' : 'hidden'}" id="grp-cc-durunit">
                    <label class="form-label" for="cc-durationUnit">Unidade</label>
                    <select class="form-select" id="cc-durationUnit" name="durationUnit">
                      <option value="days" ${ch.durationUnit !== 'months' ? 'selected' : ''}>Dias</option>
                      <option value="months" ${ch.durationUnit === 'months' ? 'selected' : ''}>Meses</option>
                    </select>
                  </div>
                </div>
              </div>

              <div class="form-section">
                <div class="form-section-title">${icon('sliders', 16)} Regra / Tipo do Desafio</div>
                <div class="form-grid">
                  <div class="form-group">
                    <label class="form-label" for="cc-ruleType">Tipo de acompanhamento</label>
                    <select class="form-select" id="cc-ruleType" name="ruleType">
                      <option value="count" ${ch.ruleType === 'count' ? 'selected' : ''}>Quantidade livre de livros</option>
                      <option value="checklist" ${ch.ruleType === 'checklist' ? 'selected' : ''}>Checklist de itens customizados</option>
                      <option value="auto_filter" ${ch.ruleType === 'auto_filter' ? 'selected' : ''}>Filtro automático do acervo</option>
                    </select>
                  </div>
                  <div class="form-group ${ch.ruleType === 'checklist' ? 'hidden' : ''}" id="grp-cc-target">
                    <label class="form-label" for="cc-targetCount">Quantidade alvo de livros</label>
                    <input class="form-input" type="number" min="1" id="cc-targetCount" name="targetCount" value="${ch.targetCount || 5}" />
                  </div>

                  <div class="form-group span-2 ${ch.ruleType === 'checklist' ? '' : 'hidden'}" id="grp-cc-checklist">
                    <label class="form-label">Itens da checklist (um por linha)</label>
                    <textarea class="form-textarea" id="cc-checklistText" name="checklistText" rows="4" placeholder="Um livro publicado antes de 1950&#10;Um livro de autor brasileiro&#10;Um audiolivro completo">${M.escapeHtml((ch.checklist || []).map(i => i.text).filter(Boolean).join('\n'))}</textarea>
                  </div>

                  <div class="form-group span-2 ${ch.ruleType === 'auto_filter' ? '' : 'hidden'}" id="grp-cc-autofilter">
                    <div class="form-grid">
                      <div class="form-group">
                        <label class="form-label">Gênero</label>
                        <select class="form-select" name="f_genre">
                          <option value="">Qualquer gênero</option>
                          ${genres.map(gn => `<option value="${M.escapeHtml(gn)}" ${(ch.filter && ch.filter.genre === gn) ? 'selected' : ''}>${M.escapeHtml(gn)}</option>`).join('')}
                        </select>
                      </div>
                      <div class="form-group">
                        <label class="form-label">Formato / Arquivo</label>
                        <select class="form-select" name="f_format">
                          <option value="">Qualquer formato</option>
                          <option value="group_physical" ${(ch.filter && ch.filter.format === 'group_physical') ? 'selected' : ''}>Qualquer Físico</option>
                          <option value="group_digital" ${(ch.filter && ch.filter.format === 'group_digital') ? 'selected' : ''}>Qualquer Digital</option>
                          <option value="group_audio" ${(ch.filter && ch.filter.format === 'group_audio') ? 'selected' : ''}>Audiolivro</option>
                          ${M.FORMAT_OPTIONS.map(f => `<option value="${f.id}" ${(ch.filter && ch.filter.format === f.id) ? 'selected' : ''}>${f.label}</option>`).join('')}
                        </select>
                      </div>
                      <div class="form-group">
                        <label class="form-label">Autor(a)</label>
                        <select class="form-select" name="f_author">
                          <option value="">Qualquer autor</option>
                          ${authors.map(a => `<option value="${M.escapeHtml(a.name)}" ${(ch.filter && ch.filter.author === a.name) ? 'selected' : ''}>${M.escapeHtml(a.name)}</option>`).join('')}
                        </select>
                      </div>
                      <div class="form-group">
                        <label class="form-label">Saga / Série</label>
                        <select class="form-select" name="f_series">
                          <option value="">Qualquer saga</option>
                          ${seriesNames.map(s => `<option value="${M.escapeHtml(s)}" ${(ch.filter && ch.filter.series === s) ? 'selected' : ''}>${M.escapeHtml(s)}</option>`).join('')}
                        </select>
                      </div>
                      <div class="form-group">
                        <label class="form-label">Origem</label>
                        <select class="form-select" name="f_origin">
                          <option value="">Todas</option>
                          <option value="national" ${(ch.filter && ch.filter.origin === 'national') ? 'selected' : ''}>Nacional (Brasil)</option>
                          <option value="international" ${(ch.filter && ch.filter.origin === 'international') ? 'selected' : ''}>Internacional</option>
                        </select>
                      </div>
                      <div class="form-group">
                        <label class="form-label">Mínimo de páginas</label>
                        <input class="form-input" type="number" min="0" name="f_minPages" placeholder="Ex.: 400" value="${(ch.filter && ch.filter.minPages) || ''}" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            `}
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="cr-cancel">Cancelar</button>
            <button type="submit" class="btn btn-primary">${icon('check', 15)} ${isEdit ? 'Salvar Alterações' : 'Criar'}</button>
          </div>
        </form>
      `;

      dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
      dialogEl.querySelector('#cr-cancel').addEventListener('click', actions.closeModal);

      dialogEl.querySelectorAll('[data-cr-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          mode = btn.dataset.crMode;
          draw();
        });
      });

      if (mode === 'goal') {
        const dtSel = dialogEl.querySelector('#cg-durationType');
        dtSel.addEventListener('change', () => {
          const v = dtSel.value;
          dialogEl.querySelector('#grp-cg-start').classList.toggle('hidden', v !== 'specific_dates');
          dialogEl.querySelector('#grp-cg-deadline').classList.toggle('hidden', v !== 'specific_dates');
          dialogEl.querySelector('#grp-cg-durval').classList.toggle('hidden', v !== 'duration_count');
          dialogEl.querySelector('#grp-cg-durunit').classList.toggle('hidden', v !== 'duration_count');
        });
      } else {
        const dtSel = dialogEl.querySelector('#cc-durationType');
        dtSel.addEventListener('change', () => {
          const v = dtSel.value;
          dialogEl.querySelector('#grp-cc-start').classList.toggle('hidden', v !== 'specific_dates');
          dialogEl.querySelector('#grp-cc-end').classList.toggle('hidden', v !== 'specific_dates');
          dialogEl.querySelector('#grp-cc-durval').classList.toggle('hidden', v !== 'duration_count');
          dialogEl.querySelector('#grp-cc-durunit').classList.toggle('hidden', v !== 'duration_count');
        });
        const rSel = dialogEl.querySelector('#cc-ruleType');
        rSel.addEventListener('change', () => {
          dialogEl.querySelector('#grp-cc-target').classList.toggle('hidden', rSel.value === 'checklist');
          dialogEl.querySelector('#grp-cc-checklist').classList.toggle('hidden', rSel.value !== 'checklist');
          dialogEl.querySelector('#grp-cc-autofilter').classList.toggle('hidden', rSel.value !== 'auto_filter');
        });
      }

      dialogEl.querySelector('#challenge-creator-form').addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        if (mode === 'goal') {
          const durationType = String(fd.get('durationType') || 'recurring_annual');
          const durVal = Number(fd.get('durationValue')) || 30;
          const durUnit = String(fd.get('durationUnit') || 'days');
          let startDate = '';
          let deadlineDate = '';
          if (durationType === 'specific_dates') {
            startDate = String(fd.get('startDate') || todayStr);
            deadlineDate = String(fd.get('deadlineDate') || '');
          } else if (durationType === 'duration_count') {
            startDate = isEdit && existingItem.startDate ? existingItem.startDate : todayStr;
            deadlineDate = M.addDurationToDate(startDate, durVal, durUnit);
          }
          const resolved = window.LibApp.ViewChallenges.resolveGoalCycle({
            durationType,
            startDate,
            deadlineDate,
            durationValue: durVal,
            durationUnit: durUnit
          });
          actions.saveGoal({
            id: isEdit ? existingItem.id : M.generateId('goal_'),
            title: String(fd.get('title') || '').trim(),
            durationType,
            startDate: resolved.startDate,
            deadlineDate: resolved.deadlineDate,
            durationValue: durationType === 'duration_count' ? durVal : null,
            durationUnit: durationType === 'duration_count' ? durUnit : 'days',
            lastCycleKey: resolved.cycleKey,
            targetBooks: Math.max(1, Number(fd.get('targetBooks')) || 1),
            targetPages: Number(fd.get('targetPages')) || 0,
            autoCountPeriod: fd.get('autoCountPeriod') === 'on',
            linkedBookIds: isEdit ? (existingItem.linkedBookIds || []) : [],
            cycleHistory: isEdit ? (existingItem.cycleHistory || []) : []
          }, isEdit);
        } else {
          const durationType = String(fd.get('durationType') || 'continuous');
          const durVal = Number(fd.get('durationValue')) || 90;
          const durUnit = String(fd.get('durationUnit') || 'days');
          let startDate = '';
          let endDate = '';
          if (durationType === 'specific_dates') {
            startDate = String(fd.get('startDate') || todayStr);
            endDate = String(fd.get('endDate') || '');
          } else if (durationType === 'duration_count') {
            startDate = isEdit && existingItem.startDate ? existingItem.startDate : todayStr;
            endDate = M.addDurationToDate(startDate, durVal, durUnit);
          }
          const ruleType = fd.get('ruleType');
          const lines = String(fd.get('checklistText') || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
          const oldItems = isEdit ? (existingItem.checklist || []) : [];
          const checklist = lines.map((txt, idx) => {
            const matchOld = oldItems.find(o => o.text === txt) || oldItems[idx];
            return {
              id: (matchOld && matchOld.id) || M.generateId('chk_'),
              text: txt,
              done: Boolean(matchOld && matchOld.text === txt && matchOld.done),
              bookId: (matchOld && matchOld.text === txt && matchOld.bookId) || ''
            };
          });
          actions.saveCustomChallenge({
            id: isEdit ? existingItem.id : M.generateId('chg_'),
            title: String(fd.get('title') || '').trim(),
            description: String(fd.get('description') || '').trim(),
            durationType,
            startDate,
            endDate,
            durationValue: durationType === 'duration_count' ? durVal : null,
            durationUnit: durationType === 'duration_count' ? durUnit : 'days',
            ruleType,
            targetCount: Math.max(1, Number(fd.get('targetCount')) || 1),
            filter: ruleType === 'auto_filter' ? {
              genre: String(fd.get('f_genre') || ''),
              format: String(fd.get('f_format') || ''),
              author: String(fd.get('f_author') || ''),
              series: String(fd.get('f_series') || ''),
              origin: String(fd.get('f_origin') || ''),
              minPages: Number(fd.get('f_minPages')) || 0
            } : {},
            checklist,
            linkedBookIds: isEdit ? (existingItem.linkedBookIds || []) : []
          }, isEdit);
        }
        actions.closeModal();
      });
    }

    draw();
  }

  return {
    renderGoalDetail,
    renderPresetDetail,
    renderCustomDetail,
    renderCreator
  };
})();
