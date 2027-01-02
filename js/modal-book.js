/* ============================================================
   BIBLIOTHECA — Modais de Ficha Completa e Cadastro/Edição de Livro
   Inclui extração automática de cor da capa (Canvas API), alerta de
   duplicidade, origem da aquisição, desapego e coleções.
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ModalBook = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;

  function renderStars(rating) {
    return M.renderStarsHtml(rating, 15);
  }

  function renderDetail(dialogEl, book, actions, state) {
    const appState = state || (window.LibApp.App && window.LibApp.App.state) || {};
    const customShelves = Array.isArray(appState.customShelves) ? appState.customShelves : [];
    const tbrQueueIds = Array.isArray(appState.prefs && appState.prefs.tbrQueueIds) ? appState.prefs.tbrQueueIds : [];
    const isPinnedTbr = tbrQueueIds.includes(book.id);
    const readingEntries = M.getBookReadingEntries(book);
    const rereadCount = readingEntries.length > 1 ? readingEntries.length - 1 : 0;
    const defaultSessionFormat = ['physical', 'ebook', 'audiobook'].includes(M.normalizeFormatId((book.formats || [])[0]))
      ? M.normalizeFormatId(book.formats[0])
      : 'physical';
    const todayIso = new Date().toISOString().slice(0, 10);

    const statusMeta = M.getStatusMeta(book.status);
    const acqMeta = M.getAcquisitionSourceMeta(book.acquisitionSource);
    const bg = book.spineColor || '#92400e';
    const fg = M.getContrastText(bg);
    const fmtBadges = (book.formats || []).map(fId => {
      const meta = M.getFormatMeta(fId);
      const label = fId === 'other' && book.customFormat ? book.customFormat : meta.label;
      return `<span class="format-pill">${icon(meta.icon, 13)} ${M.escapeHtml(label)}</span>`;
    }).join('');

    const seriesText = book.seriesName && book.seriesType !== 'standalone'
      ? `${M.escapeHtml(book.seriesName)}${book.volumeNumber !== null ? ` — Vol. ${book.volumeNumber}` : ''}${book.isSeriesExtra ? ` (${M.escapeHtml(book.extraLabel || 'Extra')})` : ''}`
      : 'Volume único';

    const quickStatuses = M.STATUS_OPTIONS;
    const sharedBadgeText = M.formatReadingBadgeText(book.readingMode, book.readingPartners, book.status === 'read');

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge badge-${book.status}">${statusMeta.label}</span>
          ${book.favorite ? `<span class="badge badge-favorite">${icon('heartFilled', 12)} Favoritado</span>` : ''}
          ${book.autographed ? `<span class="badge badge-autographed">${icon('feather', 12)} Autografado</span>` : ''}
          ${sharedBadgeText ? `<span class="badge badge-shared" title="Leitura conjunta: ${M.escapeHtml((book.readingPartners || []).join(', '))}">${icon('users', 12)} ${M.escapeHtml(sharedBadgeText)}</span>` : ''}
          ${book.specialEdition ? `<span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('sparkles', 12)} Edição Especial</span>` : ''}
          ${book.forDeclutter && M.isOwned(book) ? `<span class="badge badge-declutter">${icon('tag', 12)} Para Desapego${book.declutterPrice ? ` • ${M.formatCurrencyBRL(book.declutterPrice)}` : ''}${book.declutterReservedTrade ? ' • Reservado p/ Troca' : ''}</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn btn-xs tbr-pin-btn ${isPinnedTbr ? 'active' : ''}" id="detail-toggle-tbr" title="${isPinnedTbr ? 'Remover da Fila Imediata (TBR)' : 'Fixar na Fila Imediata (Próximas Leituras)'}">
            ${icon('pin', 13)}
            <span>${isPinnedTbr ? 'Na Fila' : 'Fixar TBR'}</span>
          </button>
          <button type="button" class="btn btn-xs tbr-pin-btn ${book.autographed ? 'active' : ''}" id="detail-toggle-autographed" title="${book.autographed ? 'Remover marcação de autografado' : 'Marcar exemplar como autografado'}">
            ${icon('feather', 13)}
            <span>${book.autographed ? 'Autografado' : 'Autógrafo'}</span>
          </button>
          <button type="button" class="btn btn-xs fav-toggle-btn ${book.favorite ? 'active' : ''}" id="detail-toggle-fav" title="${book.favorite ? 'Remover dos favoritos' : 'Marcar como favoritado (independente das estrelas)'}">
            ${icon(book.favorite ? 'heartFilled' : 'heart', 14)}
            <span>${book.favorite ? 'Favoritado' : 'Favoritar'}</span>
          </button>
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
        </div>
      </div>

      <div class="modal-body">
        <div class="detail-hero">
          <div class="detail-cover-box" style="background:${bg};color:${fg}">
            ${book.coverUrl
              ? `<img src="${M.escapeHtml(book.coverUrl)}" alt="Capa de ${M.escapeHtml(book.title)}" />`
              : `<div class="cover-frame"></div>
                 <div style="font-family:var(--font-serif);font-weight:700;font-size:1rem;line-height:1.25">${M.escapeHtml(book.title)}</div>
                 <div style="font-size:0.75rem;opacity:0.85;margin-top:8px">${M.escapeHtml(book.author)}</div>`}
          </div>

          <div style="flex:1;min-width:0">
            <h2 style="font-size:1.55rem;line-height:1.2">${M.escapeHtml(book.title)}</h2>
            <p style="margin:4px 0 10px;font-size:1rem;color:var(--text-secondary);font-weight:500">${M.escapeHtml(book.author)}</p>

            <div style="margin-bottom:10px">${renderStars(book.rating)}</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">${fmtBadges}</div>

            ${book.status === 'loaned' ? `
              <div class="info-callout info-blue">
                ${icon('user', 14)} Emprestado para <strong>${M.escapeHtml(book.loanedTo || 'Não informado')}</strong>
                ${book.loanedDate ? ` em ${M.formatDateBR(book.loanedDate)}` : ''}
              </div>
            ` : ''}

            ${(book.formats || []).includes('borrowed') ? `
              <div class="info-callout info-amber">
                ${icon('users', 14)} <span><strong>Livro emprestado</strong>${book.borrowedFrom ? ` — de <strong>${M.escapeHtml(book.borrowedFrom)}</strong>` : ''} • fora da Estante Física</span>
              </div>
            ` : ''}

            ${book.status === 'wishlist' ? `
              <div class="info-callout info-rose">
                <span>${icon('shoppingBag', 14)} Prioridade: ${M.getPriorityMeta(book.wishlistPriority).label} • Desejado: ${M.getFormatMeta(book.wishlistDesiredFormat).shortLabel}</span>
                <button type="button" class="btn btn-success btn-sm" id="detail-acquire-btn">${icon('check', 14)} Já adquiri!</button>
              </div>
            ` : ''}

            ${book.status === 'someday' ? `
              <div class="info-callout info-amber" style="flex-direction:column;align-items:stretch;gap:9px" id="detail-someday-priority-box">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                  <span>${icon('bookmark', 14)} Na lista <strong>Quero Ler</strong> — <strong>${M.escapeHtml(M.getSomedayPriorityMeta(book.somedayPriority).label)}</strong></span>
                  <div style="display:flex;gap:6px;flex-wrap:wrap">
                    <button type="button" class="btn btn-secondary btn-xs" id="detail-move-wishlist-btn">${icon('heart', 13)} Mover p/ Wishlist</button>
                    <button type="button" class="btn btn-success btn-xs" id="detail-acquire-btn">${icon('check', 13)} Já adquiri!</button>
                  </div>
                </div>
                <div class="someday-priority-picker" role="group" aria-label="Quando pretende ler este livro">
                  ${M.SOMEDAY_PRIORITIES.map(p => {
                    const active = (book.somedayPriority || 'someday') === p.id;
                    return `
                      <button type="button" class="toggle-chip someday-prio-btn ${active ? 'active' : ''}" data-set-someday-prio="${p.id}" title="${p.sendsToTbr ? 'Envia automaticamente para Próximas Leituras' : p.label}">
                        ${icon(active ? 'check' : 'clock', 11)}
                        <span>${M.escapeHtml(p.label)}</span>
                        ${p.sendsToTbr ? `<span class="someday-tbr-hint">• Próximas</span>` : ''}
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}

            ${book.acquisitionSource === 'gift' ? `
              <div class="info-callout info-green">
                ${icon('gift', 14)} <span><strong>Presente especial</strong>${book.giftFrom ? ` — presenteado por <strong>${M.escapeHtml(book.giftFrom)}</strong>` : ''}</span>
              </div>
            ` : ''}

            <div>
              <div style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:var(--text-muted);margin-bottom:5px">Status</div>
              <div class="quick-status-row">
                ${quickStatuses.map(s => `
                  <button type="button" class="btn btn-xs ${book.status === s.id ? 'btn-primary' : 'btn-secondary'}" data-quick-status="${s.id}">
                    ${s.shortLabel}
                  </button>
                `).join('')}
                ${M.isOwned(book) ? `
                  <button type="button" class="btn btn-xs ${book.forDeclutter ? 'btn-primary' : 'btn-secondary'}" id="detail-toggle-declutter">
                    ${icon('tag', 12)} ${book.forDeclutter ? 'No Desapego' : 'Desapegar'}
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        </div>

        <div class="detail-info-grid">
          <div class="detail-field">
            <div class="detail-field-label">Gênero</div>
            <div class="detail-field-val">${M.escapeHtml(book.genre || '—')}</div>
          </div>
          <div class="detail-field">
            <div class="detail-field-label" style="display:flex;align-items:center;justify-content:space-between;gap:6px">
              <span>Série / Coleção</span>
              <button type="button" class="detail-inline-pencil" id="detail-edit-series-btn" title="Editar informações da série/saga" aria-label="Editar série/saga">
                ${icon('edit', 13)}
              </button>
            </div>
            <div class="detail-field-val">${seriesText}</div>
          </div>
          ${book.universe ? `
            <div class="detail-field">
              <div class="detail-field-label">Universo Compartilhado</div>
              <div class="detail-field-val">${icon('sparkles', 12)} ${M.escapeHtml(book.universe)}</div>
            </div>
          ` : ''}
          <div class="detail-field">
            <div class="detail-field-label">Páginas</div>
            <div class="detail-field-val tabular">${book.pages ? `${book.pages} págs.` : '—'}</div>
          </div>
          ${book.audioNarrator ? `
            <div class="detail-field">
              <div class="detail-field-label">Narrador</div>
              <div class="detail-field-val">${icon('user', 13)} ${M.escapeHtml(book.audioNarrator)}</div>
            </div>
          ` : ''}
          ${book.audioPlatform ? `
            <div class="detail-field">
              <div class="detail-field-label">Plataforma (Áudio)</div>
              <div class="detail-field-val">${icon('headphones', 13)} ${M.escapeHtml(book.audioPlatform)}</div>
            </div>
          ` : ''}
          ${(book.audioDuration || book.audioListened) ? `
            <div class="detail-field">
              <div class="detail-field-label">Duração / Tempo ouvido</div>
              <div class="detail-field-val">${icon('clock', 13)} ${book.audioListened ? `${M.escapeHtml(book.audioListened)} / ` : ''}${M.escapeHtml(book.audioDuration || '—')}</div>
            </div>
          ` : ''}
          ${book.status === 'read' ? `
            <div class="detail-field">
              <div class="detail-field-label">Data de conclusão</div>
              <div class="detail-field-val tabular">${book.readDate ? M.formatDateBR(book.readDate) : 'Sem data'}</div>
            </div>
          ` : ''}
          ${book.location ? `
            <div class="detail-field">
              <div class="detail-field-label">Localização / Arquivo</div>
              <div class="detail-field-val">${icon('mapPin', 13)} ${M.escapeHtml(book.location)}</div>
            </div>
          ` : ''}
          <div class="detail-field">
            <div class="detail-field-label">Editora & Ano</div>
            <div class="detail-field-val">${book.publisher || book.year ? `${M.escapeHtml(book.publisher || '—')}${book.year ? ` (${book.year})` : ''}` : '—'}</div>
          </div>
          <div class="detail-field">
            <div class="detail-field-label">Idioma & País</div>
            <div class="detail-field-val">${(() => {
              const parts = [];
              if (book.language) parts.push(M.escapeHtml(book.language));
              if (book.country) parts.push(M.escapeHtml(book.country));
              else if (book.origin === 'national') parts.push('Nacional');
              else if (book.origin === 'international') parts.push('Internacional');
              return parts.length > 0 ? parts.join(' • ') : '—';
            })()}</div>
          </div>
          <div class="detail-field">
            <div class="detail-field-label">Tipo de Leitura</div>
            <div class="detail-field-val">
              ${book.readingMode === 'shared'
                ? `${icon('users', 13)} Conjunta${book.readingPartners && book.readingPartners.length ? `: ${M.escapeHtml(book.readingPartners.join(', '))}` : ''}`
                : `${icon('user', 13)} Individual`}
            </div>
          </div>
          ${acqMeta ? `
          <div class="detail-field">
            <div class="detail-field-label">Origem da Aquisição</div>
            <div class="detail-field-val">
              ${icon(acqMeta.icon, 13)} ${book.acquisitionSource === 'other' && book.acquisitionSourceOther ? M.escapeHtml(book.acquisitionSourceOther) : acqMeta.label}
              ${book.acquisitionSource === 'gift' && book.giftFrom ? ` (${M.escapeHtml(book.giftFrom)})` : ''}
              ${book.acquisitionSource === 'traded' && book.tradeDetails ? ` (${M.escapeHtml(book.tradeDetails)})` : ''}
            </div>
          </div>
          ` : ''}
          ${book.purchaseLocation ? `
            <div class="detail-field">
              <div class="detail-field-label">Onde / De quem adquiriu</div>
              <div class="detail-field-val">${M.escapeHtml(book.purchaseLocation)}</div>
            </div>
          ` : ''}
          ${book.arrivalCondition ? `
            <div class="detail-field">
              <div class="detail-field-label">Condição na Chegada</div>
              <div class="detail-field-val">${M.escapeHtml((M.getArrivalConditionMeta(book.arrivalCondition) || {}).label || book.arrivalCondition)}</div>
            </div>
          ` : ''}
          <div class="detail-field">
            <div class="detail-field-label">Cor da Lombada</div>
            <div class="detail-field-val" style="display:flex;align-items:center;gap:6px">
              <span class="color-dot" style="background:${bg}"></span>
              ${M.getColorFamilyMeta(M.getColorFamily(bg)).label}
            </div>
          </div>
          <div class="detail-field">
            <div class="detail-field-label">Aquisição & Valor</div>
            <div class="detail-field-val">${M.formatDateBR(book.acquisitionDate)} • ${M.formatCurrencyBRL(book.price)}</div>
          </div>
          ${book.isbn ? `
            <div class="detail-field">
              <div class="detail-field-label">ISBN</div>
              <div class="detail-field-val tabular">${M.escapeHtml(book.isbn)}</div>
            </div>
          ` : ''}
        </div>

        ${book.collections && book.collections.length > 0 ? `
          <div style="margin-top:14px">
            <div class="detail-field-label" style="margin-bottom:6px">Coleções Personalizadas</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${book.collections.map(c => `<span class="split-pill">${icon('folder', 12)} ${M.escapeHtml(c)}</span>`).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Prateleiras Personalizadas (Sub-coleções livres) -->
        <div class="detail-subcard" id="detail-custom-shelves-box">
          <div class="detail-subcard-head">
            <div class="detail-field-label" style="margin:0;display:inline-flex;align-items:center;gap:6px">
              ${icon('bookmark', 13)} Prateleiras Personalizadas
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <button type="button" class="btn btn-ghost btn-xs" id="btn-detail-quick-new-shelf">${icon('plus', 12)} Nova</button>
              <button type="button" class="btn btn-ghost btn-xs" id="btn-detail-manage-shelves">${icon('settings', 12)} Gerenciar</button>
            </div>
          </div>
          ${customShelves.length === 0 ? `
            <p class="table-meta" style="margin:6px 0 0">Nenhuma prateleira criada ainda. Clique em <strong>+ Nova</strong> para criar (ex.: <em>Para ler nas férias</em>, <em>Favoritos da vida</em>).</p>
          ` : `
            <div class="detail-shelves-chips">
              ${customShelves.map(sh => {
                const active = (sh.bookIds || []).includes(book.id);
                return `
                  <button type="button" class="toggle-chip ${active ? 'active' : ''}" data-toggle-book-shelf="${sh.id}" title="${active ? 'Remover desta prateleira' : 'Adicionar a esta prateleira'}">
                    ${icon(active ? 'check' : 'plus', 12)} ${M.escapeHtml(sh.name)}
                  </button>
                `;
              }).join('')}
            </div>
          `}
          <form id="detail-quick-shelf-form" class="detail-quick-shelf-form hidden">
            <input type="text" class="form-input" id="detail-quick-shelf-name" placeholder="Nome da prateleira (ex.: Para ler nas férias)" maxlength="60" style="flex:1;min-width:160px" />
            <button type="submit" class="btn btn-primary btn-xs">${icon('check', 12)} Criar e adicionar</button>
            <button type="button" class="btn btn-ghost btn-xs" id="btn-detail-quick-shelf-cancel">Cancelar</button>
          </form>
        </div>

        <!-- Histórico de Leituras & Releituras -->
        <div class="detail-subcard" id="detail-reading-history-box">
          <div class="detail-subcard-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <div class="detail-field-label" style="margin:0;display:inline-flex;align-items:center;gap:6px">
                ${icon('clock', 13)} Histórico de Leituras
              </div>
              ${readingEntries.length > 0 ? `
                <span class="split-pill tabular">${readingEntries.length} ${readingEntries.length === 1 ? 'leitura' : 'leituras'}${rereadCount > 0 ? ` • ${rereadCount} releitura${rereadCount === 1 ? '' : 's'}` : ''}</span>
              ` : ''}
            </div>
            <button type="button" class="btn btn-primary btn-xs" id="btn-open-reread-form">
              ${icon('rotateCcw', 12)} Registrar Releitura
            </button>
          </div>

          <form id="reread-inline-form" class="reread-form hidden">
            <div class="reread-form-grid">
              <div class="form-group" style="margin:0">
                <label class="form-label" for="rr-start-date">Data de início</label>
                <input type="date" class="form-input" id="rr-start-date" name="startDate" />
              </div>
              <div class="form-group" style="margin:0">
                <label class="form-label" for="rr-end-date">Data de término *</label>
                <input type="date" class="form-input" id="rr-end-date" name="endDate" value="${todayIso}" required />
              </div>
              <div class="form-group" style="margin:0">
                <label class="form-label" for="rr-format">Formato usado</label>
                <select class="form-select" id="rr-format" name="format">
                  <option value="physical" ${defaultSessionFormat === 'physical' ? 'selected' : ''}>Físico</option>
                  <option value="ebook" ${defaultSessionFormat === 'ebook' ? 'selected' : ''}>eBook</option>
                  <option value="audiobook" ${defaultSessionFormat === 'audiobook' ? 'selected' : ''}>Audiolivro</option>
                </select>
              </div>
              <div class="form-group" style="margin:0">
                <label class="form-label" for="rr-rating">Nota desta leitura</label>
                <select class="form-select" id="rr-rating" name="rating">
                  ${[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map(val => `
                    <option value="${val}" ${Number(book.rating || 0) === val ? 'selected' : ''}>${val === 0 ? 'Sem nota' : `${M.formatRating(val)} ★`}</option>
                  `).join('')}
                </select>
              </div>
            </div>
            <div class="form-group" style="margin:8px 0">
              <label class="form-label" for="rr-notes">Impressões desta leitura (opcional)</label>
              <input type="text" class="form-input" id="rr-notes" name="notes" placeholder="Ex.: relido em audiolivro, percebi detalhes novos..." maxlength="240" />
            </div>
            <div style="display:flex;justify-content:flex-end;gap:6px">
              <button type="button" class="btn btn-secondary btn-xs" id="btn-cancel-reread">Cancelar</button>
              <button type="submit" class="btn btn-primary btn-xs" id="btn-save-reread">${icon('check', 12)} Salvar Leitura</button>
            </div>
          </form>

          ${readingEntries.length === 0 ? `
            <p class="table-meta" style="margin:6px 0 0">Nenhuma leitura registrada ainda. Use <strong>Registrar Releitura</strong> para salvar datas, formato e nota de cada leitura.</p>
          ` : `
            <ol class="reading-timeline" aria-label="Linha do tempo de leituras">
              ${readingEntries.map((entry, idx) => {
                const fmtMeta = M.getFormatMeta(entry.format || 'physical');
                const dateRange = entry.startDate && entry.endDate
                  ? `${M.formatDateBR(entry.startDate)} → ${M.formatDateBR(entry.endDate)}`
                  : (entry.endDate ? `Concluído em ${M.formatDateBR(entry.endDate)}` : (entry.startDate ? `Iniciado em ${M.formatDateBR(entry.startDate)}` : 'Sem data'));
                return `
                  <li class="reading-timeline-item">
                    <span class="reading-timeline-dot">${idx + 1}</span>
                    <div class="reading-timeline-body">
                      <div class="reading-timeline-top">
                        <strong>${idx === 0 ? '1ª leitura' : `${idx + 1}ª leitura (Releitura)`}</strong>
                        <span class="format-pill" style="font-size:0.7rem">${icon(fmtMeta.icon, 11)} ${M.escapeHtml(fmtMeta.shortLabel)}</span>
                        ${entry.rating > 0 ? `<span class="reading-timeline-stars">${M.renderStarsHtml(entry.rating, 12)}</span>` : ''}
                        ${!entry.isSynthetic ? `
                          <button type="button" class="reading-timeline-del" data-del-session="${entry.id}" title="Remover este registro de leitura" aria-label="Remover leitura">
                            ${icon('x', 12)}
                          </button>
                        ` : ''}
                      </div>
                      <div class="reading-timeline-dates tabular">${M.escapeHtml(dateRange)}</div>
                      ${entry.notes ? `<div class="reading-timeline-notes">${M.escapeHtml(entry.notes)}</div>` : ''}
                    </div>
                  </li>
                `;
              }).join('')}
            </ol>
          `}
        </div>

        ${book.tags && book.tags.length > 0 ? `
          <div style="margin-top:14px">
            <div class="detail-field-label" style="margin-bottom:6px">Tags secundárias</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${book.tags.map(t => `<span class="split-pill">#${M.escapeHtml(t)}</span>`).join('')}
            </div>
          </div>
        ` : ''}

        ${book.synopsis ? `
          <div style="margin-top:14px;padding:13px 15px;border-radius:10px;background:var(--bg-surface-alt);border:1px solid var(--border)">
            <div class="detail-field-label" style="margin-bottom:4px">Sinopse</div>
            <p style="margin:0;font-size:0.88rem;line-height:1.55;white-space:pre-wrap;color:var(--text-secondary)">${M.escapeHtml(book.synopsis)}</p>
          </div>
        ` : ''}

        ${book.notes ? `
          <div style="margin-top:14px;padding:13px 15px;border-radius:10px;background:var(--bg-surface-alt);border:1px solid var(--border)">
            <div class="detail-field-label" style="margin-bottom:4px">Observações</div>
            <p style="margin:0;font-size:0.9rem;white-space:pre-wrap;color:var(--text-secondary)">${M.escapeHtml(book.notes)}</p>
          </div>
        ` : ''}
      </div>

      <div class="modal-footer">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-danger btn-sm" id="detail-delete-btn">
            ${icon('trash', 15)} Excluir
          </button>
          ${book.amazonUrl && /^https?:\/\//i.test(book.amazonUrl) ? `
            <a class="btn btn-secondary btn-sm" href="${M.escapeHtml(book.amazonUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">
              ${icon('externalLink', 14)} Ver na Amazon
            </a>
          ` : ''}
        </div>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-secondary" id="detail-close-footer">Fechar</button>
          <button type="button" class="btn btn-primary" id="detail-edit-btn">
            ${icon('edit', 15)} Editar Ficha
          </button>
        </div>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#detail-close-footer').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#detail-edit-btn').addEventListener('click', () => actions.openEditBook(book.id));
    const editSeriesInlineBtn = dialogEl.querySelector('#detail-edit-series-btn');
    if (editSeriesInlineBtn) {
      editSeriesInlineBtn.addEventListener('click', () => {
        actions.openEditBook(book.id);
        setTimeout(() => {
          const sec = document.getElementById('form-section-series');
          if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 40);
      });
    }
    dialogEl.querySelector('#detail-toggle-fav').addEventListener('click', () => {
      actions.updateBook(book.id, { favorite: !book.favorite }, true);
    });
    const detailTbrBtn = dialogEl.querySelector('#detail-toggle-tbr');
    if (detailTbrBtn && actions.toggleTbrBook) {
      detailTbrBtn.addEventListener('click', () => {
        actions.toggleTbrBook(book.id, true);
      });
    }
    const detailAutographBtn = dialogEl.querySelector('#detail-toggle-autographed');
    if (detailAutographBtn) {
      detailAutographBtn.addEventListener('click', () => {
        actions.updateBook(book.id, { autographed: !book.autographed }, true);
      });
    }

    const toggleDeclutter = dialogEl.querySelector('#detail-toggle-declutter');
    if (toggleDeclutter) {
      toggleDeclutter.addEventListener('click', () => {
        actions.updateBook(book.id, { forDeclutter: !book.forDeclutter }, true);
      });
    }

    const acqBtn = dialogEl.querySelector('#detail-acquire-btn');
    if (acqBtn) {
      acqBtn.addEventListener('click', () => {
        actions.acquireWishlistBook(book.id);
        actions.closeModal();
      });
    }

    const moveWlBtn = dialogEl.querySelector('#detail-move-wishlist-btn');
    if (moveWlBtn) {
      moveWlBtn.addEventListener('click', () => {
        actions.moveSomedayToWishlist(book.id);
        actions.closeModal();
      });
    }

    dialogEl.querySelectorAll('[data-set-someday-prio]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextPrio = btn.dataset.setSomedayPrio;
        if (nextPrio === (book.somedayPriority || 'someday')) return;
        actions.updateBook(book.id, { somedayPriority: nextPrio }, true);
      });
    });

    dialogEl.querySelectorAll('[data-quick-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextStatus = btn.dataset.quickStatus;
        if (nextStatus === book.status) return;
        if (nextStatus === 'loaned' && !book.loanedTo) {
          actions.openEditBook(book.id, { status: 'loaned' });
          return;
        }
        const patch = { status: nextStatus };
        if (nextStatus !== 'loaned' && book.status === 'loaned') {
          patch.loanedTo = '';
          patch.loanedDate = '';
        }
        if (book.status === 'wishlist' && nextStatus !== 'wishlist' && !book.acquisitionDate) {
          patch.acquisitionDate = new Date().toISOString().slice(0, 10);
        }
        actions.updateBook(book.id, patch, true);
      });
    });

    dialogEl.querySelector('#detail-delete-btn').addEventListener('click', () => {
      if (window.confirm(`Deseja realmente excluir "${book.title}" da sua biblioteca?`)) {
        actions.deleteBook(book.id);
        actions.closeModal();
      }
    });

    // ---- Prateleiras Personalizadas na Ficha ----
    dialogEl.querySelectorAll('[data-toggle-book-shelf]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (actions.toggleBookInCustomShelf) {
          actions.toggleBookInCustomShelf(btn.dataset.toggleBookShelf, book.id, true);
        }
      });
    });

    const quickShelfBtn = dialogEl.querySelector('#btn-detail-quick-new-shelf');
    const quickShelfForm = dialogEl.querySelector('#detail-quick-shelf-form');
    const quickShelfInp = dialogEl.querySelector('#detail-quick-shelf-name');
    const quickShelfCancel = dialogEl.querySelector('#btn-detail-quick-shelf-cancel');
    if (quickShelfBtn && quickShelfForm) {
      quickShelfBtn.addEventListener('click', () => {
        quickShelfForm.classList.toggle('hidden');
        if (!quickShelfForm.classList.contains('hidden') && quickShelfInp) quickShelfInp.focus();
      });
    }
    if (quickShelfCancel && quickShelfForm) {
      quickShelfCancel.addEventListener('click', () => quickShelfForm.classList.add('hidden'));
    }
    if (quickShelfForm) {
      quickShelfForm.addEventListener('submit', e => {
        e.preventDefault();
        const name = (quickShelfInp && quickShelfInp.value || '').trim();
        if (!name) return;
        actions.createCustomShelf(name, '', book.id);
        actions.openBookDetail(book.id);
      });
    }
    const manageShelvesBtn = dialogEl.querySelector('#btn-detail-manage-shelves');
    if (manageShelvesBtn && actions.openCustomShelvesModal) {
      manageShelvesBtn.addEventListener('click', () => actions.openCustomShelvesModal({ returnToBookId: book.id }));
    }

    // ---- Histórico de Releituras na Ficha ----
    const openRereadBtn = dialogEl.querySelector('#btn-open-reread-form');
    const rereadForm = dialogEl.querySelector('#reread-inline-form');
    const cancelRereadBtn = dialogEl.querySelector('#btn-cancel-reread');
    if (openRereadBtn && rereadForm) {
      openRereadBtn.addEventListener('click', () => {
        rereadForm.classList.toggle('hidden');
        if (!rereadForm.classList.contains('hidden')) {
          const endInp = rereadForm.querySelector('#rr-end-date');
          if (endInp) endInp.focus();
        }
      });
    }
    if (cancelRereadBtn && rereadForm) {
      cancelRereadBtn.addEventListener('click', () => rereadForm.classList.add('hidden'));
    }
    if (rereadForm) {
      rereadForm.addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(rereadForm);
        actions.addReadingSession(book.id, {
          startDate: String(fd.get('startDate') || '').trim(),
          endDate: String(fd.get('endDate') || '').trim(),
          format: String(fd.get('format') || defaultSessionFormat),
          rating: Number(fd.get('rating')) || 0,
          notes: String(fd.get('notes') || '').trim()
        });
      });
    }
    dialogEl.querySelectorAll('[data-del-session]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!window.confirm('Remover este registro do histórico de leituras?')) return;
        actions.deleteReadingSession(book.id, btn.dataset.delSession);
      });
    });
  }

  function compressImageFile(file, callback) {
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const maxW = 360;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function renderForm(dialogEl, initialData, allBooks, allCollections, authorsMeta, readingPartnersList, actions) {
    const isEdit = Boolean(initialData && initialData.id);
    const initFormats = (initialData && Array.isArray(initialData.formats) && initialData.formats.length > 0)
      ? M.normalizeFormatsList(initialData.formats)
      : ['physical'];
    const defaults = {
      status: 'unread',
      formats: initFormats,
      spineColor: '#92400e',
      origin: '',
      country: '',
      language: '',
      acquisitionSource: '',
      readingMode: 'individual',
      readingPartners: [],
      acquisitionDate: '',
      readDate: ''
    };
    const data = M.normalizeBook(isEdit ? initialData : { ...defaults, ...(initialData || {}) });
    const initialReadDateMode = /^\d{4}-\d{2}-\d{2}$/.test(data.readDate)
      ? 'date'
      : (/^\d{4}$/.test(data.readDate) ? 'year' : 'none');
    const initialReadYear = initialReadDateMode === 'year'
      ? data.readDate
      : (initialReadDateMode === 'date' ? data.readDate.slice(0, 4) : '');
    const initialHasPhysical = M.hasFormatGroup(data.formats, 'physical');
    const initialValidAcqSources = M.getValidAcquisitionSourcesForFormats(data.formats, data.acquisitionSource);
    const initialAcqValue = initialValidAcqSources.some(s => s.id === data.acquisitionSource) ? data.acquisitionSource : '';

    const existingSeries = [...new Set([
      ...allBooks.map(b => b.seriesName).filter(Boolean),
      ...(actions && typeof actions.getKnownSeriesNames === 'function' ? actions.getKnownSeriesNames() : [])
    ])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const existingUniverses = [...new Set(allBooks.map(b => b.universe).filter(Boolean))].sort();
    const customGenres = actions && typeof actions.getCustomGenres === 'function' ? actions.getCustomGenres() : [];
    let registeredGenres = (() => {
      const map = new Map();
      [...M.GENRE_SUGGESTIONS, ...customGenres, ...allBooks.map(b => b.genre).filter(Boolean)].forEach(g => {
        const clean = String(g || '').trim();
        if (clean && !map.has(clean.toLowerCase())) map.set(clean.toLowerCase(), clean);
      });
      return [...map.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    })();
    const initialGenreDisplay = isEdit || (initialData && initialData.genre) ? data.genre : '';
    const existingPublishers = [...new Set(allBooks.map(b => b.publisher).filter(Boolean))].sort();
    const knownCollections = [...new Set([...(allCollections || []), ...(data.collections || [])])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const knownPartners = M.getPartnerNames(readingPartnersList, allBooks, null);
    let registeredAuthors = M.getRegisteredAuthors(allBooks, authorsMeta);
    const worldCountries = window.LibApp.WorldMap ? window.LibApp.WorldMap.getAllCountryNames() : ['Brasil', 'Estados Unidos', 'Reino Unido', 'Japão'];

    let currentRating = data.rating || 0;
    let currentColor = data.spineColor || '#92400e';

    dialogEl.innerHTML = `
      <div class="modal-header">
        <h2 style="font-size:1.35rem">${isEdit ? 'Editar Ficha do Livro' : 'Adicionar Livro à Biblioteca'}</h2>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <form id="book-form" style="display:flex;flex-direction:column;flex:1;min-height:0">
        <div class="modal-body">

          <!-- 0. Importação via Link da Amazon, Skoob ou ISBN -->
          <div class="amazon-import-box">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
              <div style="font-family:var(--font-serif);font-size:0.98rem;font-weight:700;display:flex;align-items:center;gap:7px">
                ${icon('externalLink', 15)} Importar via Amazon, Skoob ou ISBN
                <span class="info-tip-icon" title="Extrai título, autor, capa, idioma, editora, páginas, sinopse e saga quando disponíveis">${icon('info', 13)}</span>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <input type="text"
                     class="form-input"
                     style="flex:1;min-width:220px"
                     id="f-amazon-import-input"
                     placeholder="Cole o link da Amazon, do Skoob, ISBN ou título..."
                     value="${M.escapeHtml(data.amazonUrl)}" />
              <button type="button" class="btn btn-primary btn-sm" id="btn-amazon-lookup">
                ${icon('search', 14)} Buscar
              </button>
            </div>
            <div id="amazon-import-status" class="table-meta" style="margin-top:6px"></div>
            <div id="amazon-import-results" class="amazon-results-list hidden"></div>
          </div>

          <!-- 1. Essencial do Livro -->
          <div class="form-section">
            <div class="form-section-title">${icon('book', 16)} Dados do Livro</div>
            <div class="form-grid">
              <div class="form-group span-2">
                <label class="form-label" for="f-title">Título *</label>
                <input class="form-input" id="f-title" name="title" required placeholder="Ex.: A Quinta Estação" value="${M.escapeHtml(data.title)}" autocomplete="off" />
                <div id="duplicate-alert-box" class="hidden"></div>
              </div>

              <div class="form-group">
                <label class="form-label" for="f-author-search">Autor(a) *</label>
                <div class="author-combobox" id="author-combobox">
                  <input type="hidden" id="f-author" name="author" value="${M.escapeHtml(data.author)}" />
                  <div class="combobox-input-wrap">
                    <input type="text"
                           class="form-input"
                           id="f-author-search"
                           placeholder="Selecionar ou buscar autor..."
                           value="${M.escapeHtml(data.author)}"
                           autocomplete="off"
                           required />
                    <button type="button" class="combobox-chevron" id="btn-toggle-author-dd" aria-label="Abrir lista de autores">
                      ${icon('chevronDown', 15)}
                    </button>
                  </div>
                  <div class="combobox-dropdown hidden" id="f-author-dropdown"></div>
                </div>
                <div class="quick-author-box hidden" id="quick-new-author-box">
                  <div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between">
                    <span>${icon('user', 13)} Novo autor</span>
                    <button type="button" class="btn btn-ghost btn-xs" id="btn-cancel-quick-author">${icon('x', 13)}</button>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                    <input type="text" class="form-input" id="qa-name" placeholder="Nome *" />
                    <div class="author-combobox" id="qa-country-combobox">
                      <div class="combobox-input-wrap">
                        <input type="text" class="form-input" id="qa-country" placeholder="País..." autocomplete="off" />
                        <button type="button" class="combobox-chevron" id="btn-toggle-qa-country" aria-label="Abrir lista de países">
                          ${icon('chevronDown', 14)}
                        </button>
                      </div>
                      <div class="combobox-dropdown hidden" id="qa-country-dropdown"></div>
                    </div>
                  </div>
                  <div style="margin-top:7px;display:flex;justify-content:flex-end">
                    <button type="button" class="btn btn-primary btn-xs" id="btn-save-quick-author">${icon('check', 13)} Salvar</button>
                  </div>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="f-status">Status *</label>
                <select class="form-select" id="f-status" name="status" required>
                  ${M.STATUS_OPTIONS.map(s => `<option value="${s.id}" ${data.status === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
                </select>
              </div>

              <div class="form-group span-2 ${data.status === 'read' ? '' : 'hidden'}" id="group-read-date">
                <label class="form-label" for="f-readDateMode">Conclusão da leitura</label>
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
                  <select class="form-select" style="flex:1;min-width:155px" id="f-readDateMode" name="readDateMode">
                    <option value="none" ${initialReadDateMode === 'none' ? 'selected' : ''}>Sem data</option>
                    <option value="year" ${initialReadDateMode === 'year' ? 'selected' : ''}>Somente o ano (leitura antiga)</option>
                    <option value="date" ${initialReadDateMode === 'date' ? 'selected' : ''}>Data completa</option>
                  </select>
                  <input class="form-input ${initialReadDateMode === 'date' ? '' : 'hidden'}" style="flex:1;min-width:155px" type="date" id="f-readDate" name="readDate" value="${initialReadDateMode === 'date' ? M.escapeHtml(data.readDate) : ''}" />
                  <input class="form-input ${initialReadDateMode === 'year' ? '' : 'hidden'}" style="flex:1;min-width:130px" type="number" min="1900" max="2100" id="f-readYear" name="readYear" placeholder="Ex.: 2021" value="${initialReadDateMode === 'year' ? M.escapeHtml(initialReadYear) : ''}" />
                </div>
              </div>

              <div class="form-group ${data.status === 'loaned' ? '' : 'hidden'}" id="group-loaned-to">
                <label class="form-label" for="f-loanedTo">Emprestado para</label>
                <input class="form-input" id="f-loanedTo" name="loanedTo" placeholder="Ex.: Mariana Silva" value="${M.escapeHtml(data.loanedTo)}" />
              </div>
              <div class="form-group ${data.status === 'loaned' ? '' : 'hidden'}" id="group-loaned-date">
                <label class="form-label" for="f-loanedDate">Data do empréstimo</label>
                <input class="form-input" type="date" id="f-loanedDate" name="loanedDate" value="${M.escapeHtml(data.loanedDate)}" />
              </div>

              <div class="form-group ${data.status === 'wishlist' ? '' : 'hidden'}" id="group-wish-priority">
                <label class="form-label" for="f-wishlistPriority">Prioridade</label>
                <select class="form-select" id="f-wishlistPriority" name="wishlistPriority">
                  ${M.WISHLIST_PRIORITIES.map(p => `<option value="${p.id}" ${data.wishlistPriority === p.id ? 'selected' : ''}>${p.label}</option>`).join('')}
                </select>
              </div>
              <div class="form-group ${data.status === 'wishlist' ? '' : 'hidden'}" id="group-wish-format">
                <label class="form-label" for="f-wishlistDesiredFormat">Formato desejado</label>
                <select class="form-select" id="f-wishlistDesiredFormat" name="wishlistDesiredFormat">
                  ${M.FORMAT_OPTIONS.map(f => `<option value="${f.id}" ${data.wishlistDesiredFormat === f.id ? 'selected' : ''}>${f.label}</option>`).join('')}
                </select>
              </div>

              <div class="form-group span-2 ${data.status === 'someday' ? '' : 'hidden'}" id="group-someday-priority">
                <label class="form-label">Quando você pretende ler?</label>
                <div class="someday-form-options">
                  ${M.SOMEDAY_PRIORITIES.map(p => `
                    <label class="format-check-pill someday-prio-pill">
                      <input type="radio" name="somedayPriority" value="${p.id}" ${(data.somedayPriority || 'someday') === p.id ? 'checked' : ''} />
                      <span>${M.escapeHtml(p.label)}</span>
                      ${p.sendsToTbr ? `<span class="someday-tbr-hint">→ Próximas Leituras</span>` : ''}
                    </label>
                  `).join('')}
                </div>
              </div>

              <div class="form-group span-2">
                <label class="form-label">Formatos</label>
                <div class="format-checkbox-grid format-grid-4">
                  ${M.FORMAT_OPTIONS.map(f => `
                    <label class="format-check-pill">
                      <input type="checkbox" name="formats" value="${f.id}" ${data.formats.includes(f.id) ? 'checked' : ''} />
                      ${icon(f.icon, 15)}
                      <span>${f.label}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
            </div>

            <div class="audio-extra-panel ${data.formats.includes('borrowed') ? '' : 'hidden'}" id="group-borrowed-fields">
              <div class="audio-extra-title">${icon('users', 14)} Livro emprestado (não entra na Estante Física)</div>
              <div class="form-grid">
                <div class="form-group span-2">
                  <label class="form-label" for="f-borrowedFrom">Emprestado de (opcional)</label>
                  <input class="form-input" id="f-borrowedFrom" name="borrowedFrom" placeholder="Ex.: Biblioteca Pública, Mariana..." value="${M.escapeHtml(data.borrowedFrom)}" />
                </div>
              </div>
            </div>

            <div class="audio-extra-panel ${data.formats.includes('audiobook') ? '' : 'hidden'}" id="group-audio-fields">
              <div class="audio-extra-title">${icon('headphones', 14)} Detalhes do Audiolivro</div>
              <div class="form-grid">
                <div class="form-group">
                  <label class="form-label" for="f-audioNarrator">Narrador</label>
                  <input class="form-input" id="f-audioNarrator" name="audioNarrator" placeholder="Ex.: Mauro Ramos..." value="${M.escapeHtml(data.audioNarrator)}" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="f-audioPlatform">Plataforma</label>
                  <input class="form-input" id="f-audioPlatform" name="audioPlatform" list="dl-audio-platforms" placeholder="Ex.: Audible, Storytel, Spotify..." value="${M.escapeHtml(data.audioPlatform)}" />
                  <datalist id="dl-audio-platforms">
                    <option value="Audible"></option>
                    <option value="Storytel"></option>
                    <option value="Spotify"></option>
                    <option value="Google Drive"></option>
                    <option value="Skeelo"></option>
                    <option value="Tocalivros"></option>
                    <option value="Apple Books"></option>
                  </datalist>
                </div>
                <div class="form-group">
                  <label class="form-label" for="f-audioListened">Tempo ouvido</label>
                  <input class="form-input" id="f-audioListened" name="audioListened" placeholder="Ex.: 4h 20m" value="${M.escapeHtml(data.audioListened)}" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="f-audioDuration">Duração total</label>
                  <input class="form-input" id="f-audioDuration" name="audioDuration" placeholder="Ex.: 11h 45m" value="${M.escapeHtml(data.audioDuration)}" />
                </div>
              </div>
            </div>

            <div class="form-grid" style="margin-top:12px">
              <div class="form-group">
                <label class="form-label" for="f-genre">Gênero</label>
                <div class="author-combobox" id="genre-combobox">
                  <div class="combobox-input-wrap">
                    <input type="text"
                           class="form-input"
                           id="f-genre"
                           name="genre"
                           placeholder="Selecionar ou digitar novo gênero..."
                           value="${M.escapeHtml(initialGenreDisplay)}"
                           autocomplete="off" />
                    <button type="button" class="combobox-chevron" id="btn-toggle-genre-dd" aria-label="Abrir lista de gêneros">
                      ${icon('chevronDown', 15)}
                    </button>
                  </div>
                  <div class="combobox-dropdown hidden" id="f-genre-dropdown"></div>
                </div>
                <div class="quick-author-box hidden" id="quick-new-genre-box">
                  <div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between">
                    <span>${icon('tag', 13)} Novo gênero</span>
                    <button type="button" class="btn btn-ghost btn-xs" id="btn-cancel-quick-genre">${icon('x', 13)}</button>
                  </div>
                  <div style="display:flex;gap:6px">
                    <input type="text" class="form-input" style="flex:1" id="qg-name" placeholder="Ex.: Dark Academia, Romantasia..." />
                    <button type="button" class="btn btn-primary btn-xs" id="btn-save-quick-genre">${icon('check', 13)} Salvar</button>
                  </div>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="f-pages">Páginas</label>
                <input class="form-input" type="number" id="f-pages" name="pages" min="0" max="9999" placeholder="Ex.: 352" value="${data.pages || ''}" />
              </div>

              <div class="form-group">
                <label class="form-label" for="f-publisher">Editora</label>
                <input class="form-input" id="f-publisher" name="publisher" list="dl-publishers" placeholder="Ex.: Todavia, Aleph..." value="${M.escapeHtml(data.publisher)}" />
                <datalist id="dl-publishers">${existingPublishers.map(p => `<option value="${M.escapeHtml(p)}"></option>`).join('')}</datalist>
              </div>

              <div class="form-group">
                <label class="form-label" for="f-year">Ano</label>
                <input class="form-input" type="number" id="f-year" name="year" min="1400" max="2100" placeholder="Ex.: 2021" value="${data.year || ''}" />
              </div>
            </div>
          </div>

          <!-- 2. Saga / Série (compacto) -->
          <div class="form-section" id="form-section-series">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
              <div class="form-section-title" style="margin:0">${icon('layers', 16)} Saga / Série</div>
              <button type="button" class="btn btn-secondary btn-xs hidden" id="btn-pull-saga-info" title="Puxar autor, editora, gênero, narrador, idioma e país com base no 1º livro desta saga">
                ${icon('rotateCcw', 12)} Puxar dados da saga
              </button>
            </div>
            <div class="form-grid form-grid-3">
              <div class="form-group">
                <label class="form-label" for="f-seriesType">Tipo</label>
                <select class="form-select" id="f-seriesType" name="seriesType">
                  ${M.SERIES_TYPES.map(t => `<option value="${t.id}" ${data.seriesType === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
                </select>
              </div>
              <div class="form-group ${data.seriesType === 'standalone' ? 'hidden' : ''}" id="group-series-name">
                <label class="form-label" for="f-seriesName">Nome da saga</label>
                <input class="form-input" id="f-seriesName" name="seriesName" list="dl-series" placeholder="Ex.: As Crônicas de Nárnia" value="${M.escapeHtml(data.seriesName)}" autocomplete="off" />
                <datalist id="dl-series">${existingSeries.map(s => `<option value="${M.escapeHtml(s)}"></option>`).join('')}</datalist>
              </div>
              <div class="form-group ${data.seriesType === 'standalone' ? 'hidden' : ''}" id="group-series-vol">
                <label class="form-label" for="f-volumeNumber">Volume / Total</label>
                <div style="display:flex;gap:6px">
                  <input class="form-input" style="width:52%" type="number" step="any" min="0" id="f-volumeNumber" name="volumeNumber" placeholder="Vol." value="${data.volumeNumber !== null ? data.volumeNumber : ''}" />
                  <input class="form-input" style="width:48%" type="number" min="1" id="f-seriesTotalVolumes" name="seriesTotalVolumes" placeholder="Total" value="${data.seriesTotalVolumes || ''}" />
                </div>
              </div>
            </div>
            <div id="series-autofill-note" class="table-meta hidden" style="margin-top:8px;color:var(--accent)"></div>
          </div>

          <!-- 3. Capa, Lombada & Avaliação -->
          <div class="form-section">
            <div class="form-section-title">${icon('palette', 16)} Capa, Lombada & Avaliação</div>
            <div class="form-grid">
              <div class="form-group span-2">
                <label class="form-label" for="f-coverUrl">Capa</label>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <input class="form-input" style="flex:1;min-width:140px" id="f-coverUrl" name="coverUrl" placeholder="URL da imagem..." value="${M.escapeHtml(data.coverUrl)}" />
                  <label class="btn btn-secondary btn-sm" style="margin:0;cursor:pointer">
                    ${icon('upload', 14)} Upload
                    <input type="file" id="f-coverFile" accept="image/*" class="hidden" />
                  </label>
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-extract-cover-color" title="Extrair cor predominante da capa">
                    ${icon('wand', 14)} Extrair cor
                  </button>
                </div>
              </div>

              <div class="form-group span-2">
                <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:6px">
                  <label class="form-label" style="margin:0">Cor da lombada</label>
                  <span id="color-auto-status" style="font-size:0.76rem;color:var(--accent);font-weight:600"></span>
                </div>
                <div class="cover-color-preview-row">
                  <div class="spine-mini-preview" id="spine-color-preview" style="background:${currentColor};color:${M.getContrastText(currentColor)}">
                    <span>Lombada</span>
                  </div>
                  <div class="color-swatches" id="color-swatches" style="flex:1">
                    ${M.COLOR_PRESETS.map(c => `
                      <button type="button" class="color-swatch-btn ${currentColor.toLowerCase() === c.hex.toLowerCase() ? 'active' : ''}"
                              data-color-hex="${c.hex}"
                              style="background:${c.hex}"
                              title="${c.name}"></button>
                    `).join('')}
                    <label style="display:inline-flex;align-items:center;gap:6px;margin-left:4px;font-size:0.8rem;color:var(--text-secondary);font-weight:600">
                      <span>Cor:</span>
                      <input type="color" id="f-spineColor" name="spineColor" value="${currentColor}" style="width:34px;height:28px;border:none;background:none;cursor:pointer" />
                    </label>
                  </div>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Avaliação</label>
                <div class="star-rating-input" id="form-star-rating" style="flex-wrap:wrap">
                  ${[1, 2, 3, 4, 5].map(n => `
                    <button type="button" class="star-btn ${currentRating >= n - 0.5 ? 'active' : ''}" data-star="${n}" aria-label="${n} estrelas">
                      ${icon(currentRating >= n ? 'starFilled' : (currentRating >= n - 0.5 ? 'starHalf' : 'star'), 20)}
                    </button>
                  `).join('')}
                  <select class="form-select" id="f-rating-exact" style="padding:4px 7px;font-size:0.8rem;margin-left:4px" aria-label="Nota">
                    ${[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map(v => `<option value="${v}" ${currentRating === v ? 'selected' : ''}>${v === 0 ? 'Sem nota' : `${M.formatRating(v)} ★`}</option>`).join('')}
                  </select>
                </div>
              </div>

              <div class="form-group" style="justify-content:flex-end">
                <div style="display:flex;flex-wrap:wrap;gap:8px">
                  <label class="format-check-pill fav-pill-check">
                    <input type="checkbox" name="favorite" ${data.favorite ? 'checked' : ''} />
                    ${icon('heartFilled', 15)} Favoritado
                  </label>
                  <label class="format-check-pill autograph-pill-check">
                    <input type="checkbox" name="autographed" ${data.autographed ? 'checked' : ''} />
                    ${icon('feather', 15)} Autografado
                  </label>
                </div>
              </div>
            </div>
          </div>

          <!-- 4. Mais detalhes (opcional — apenas campos úteis para gráficos e estante) -->
          <details class="form-more-details" id="book-form-more-details">
            <summary class="form-more-summary">
              <span>${icon('sliders', 15)} Mais detalhes (opcional)</span>
              <span class="table-meta">País, idioma, aquisição, valor e observações</span>
            </summary>

            <div class="form-more-body">
              <div class="form-grid form-grid-3">
                <div class="form-group">
                  <label class="form-label" for="f-country">País</label>
                  <div class="author-combobox" id="f-country-combobox">
                    <div class="combobox-input-wrap">
                      <input type="text" class="form-input" id="f-country" name="country" placeholder="Selecionar país..." value="${M.escapeHtml(data.country)}" autocomplete="off" />
                      <button type="button" class="combobox-chevron" id="btn-toggle-f-country" aria-label="Abrir lista de países">
                        ${icon('chevronDown', 15)}
                      </button>
                    </div>
                    <div class="combobox-dropdown hidden" id="f-country-dropdown"></div>
                  </div>
                </div>
                <div class="form-group">
                  <label class="form-label" for="f-language">Idioma</label>
                  <input class="form-input" id="f-language" name="language" list="dl-languages" value="${M.escapeHtml(data.language)}" />
                  <datalist id="dl-languages">${M.LANGUAGE_SUGGESTIONS.map(l => `<option value="${l}"></option>`).join('')}</datalist>
                </div>
                <div class="form-group">
                  <label class="form-label" for="f-acquisitionDate">Data de aquisição</label>
                  <input class="form-input" type="date" id="f-acquisitionDate" name="acquisitionDate" value="${M.escapeHtml(data.acquisitionDate)}" />
                </div>

                <div class="form-group span-2">
                  <label class="form-label" for="f-acquisitionSource">Origem da aquisição</label>
                  <select class="form-select" id="f-acquisitionSource" name="acquisitionSource">
                    <option value="" ${!initialAcqValue ? 'selected' : ''}>Selecione...</option>
                    ${initialValidAcqSources.map(src => `<option value="${src.id}" ${initialAcqValue === src.id ? 'selected' : ''}>${src.label}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group ${initialHasPhysical ? '' : 'hidden'}" id="group-arrival-condition">
                  <label class="form-label" for="f-arrivalCondition">Condição na chegada</label>
                  <select class="form-select" id="f-arrivalCondition" name="arrivalCondition">
                    <option value="">Não informada</option>
                    ${M.ARRIVAL_CONDITIONS.map(c => `<option value="${c.id}" ${data.arrivalCondition === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}
                  </select>
                </div>

                <div class="form-group span-2 ${initialAcqValue === 'gift' ? '' : 'hidden'}" id="group-gift-from">
                  <label class="form-label" for="f-giftFrom">Presenteado por</label>
                  <input class="form-input" id="f-giftFrom" name="giftFrom" placeholder="Ex.: Mãe, Ana Clara..." value="${M.escapeHtml(data.giftFrom)}" />
                </div>

                <div class="form-group">
                  <label class="form-label" for="f-price">Valor pago (R$)</label>
                  <input class="form-input" type="number" step="0.01" min="0" id="f-price" name="price" placeholder="Ex.: 59.90" value="${data.price !== null && data.price !== undefined ? data.price : ''}" />
                </div>

                <div class="form-group" style="grid-column:1 / -1">
                  <label class="form-label" for="f-notes">Observações</label>
                  <textarea class="form-textarea" id="f-notes" name="notes" rows="2" placeholder="Anotações pessoais, dedicatória...">${M.escapeHtml(data.notes)}</textarea>
                </div>
              </div>
            </div>
          </details>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="form-cancel-btn">Cancelar</button>
          <button type="submit" class="btn btn-primary">
            ${icon('check', 16)} ${isEdit ? 'Salvar Alterações' : 'Adicionar ao Acervo'}
          </button>
        </div>
      </form>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#form-cancel-btn').addEventListener('click', actions.closeModal);

    // ---- Duplicate Check (Live) ----
    const titleInp = dialogEl.querySelector('#f-title');
    const dupBox = dialogEl.querySelector('#duplicate-alert-box');
    const dismissedDuplicateIds = new Set();

    function updateDuplicateAlert() {
      const matches = M.findPotentialDuplicates(titleInp.value, allBooks, isEdit ? data.id : null);
      if (matches.length === 0) {
        dupBox.classList.add('hidden');
        dupBox.innerHTML = '';
        return;
      }

      const activeMatches = matches.filter(m => !dismissedDuplicateIds.has(m.id));
      if (activeMatches.length === 0) {
        const firstDismissed = matches[0];
        dupBox.classList.remove('hidden');
        dupBox.innerHTML = `
          <div id="duplicate-confirmed-different" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 11px;border-radius:8px;background:var(--accent-soft);border:1px solid rgba(197,160,89,0.35);font-size:0.78rem;color:var(--text-secondary)">
            <span style="display:inline-flex;align-items:center;gap:6px">
              <span style="color:var(--accent);display:inline-flex">${icon('checkCircle', 14)}</span>
              Confirmado como livro diferente de <strong>"${M.escapeHtml(firstDismissed.title)}"</strong>${firstDismissed.seriesName ? ` (${M.escapeHtml(firstDismissed.seriesName)})` : ''}.
            </span>
            <button type="button" class="btn btn-ghost btn-xs" id="btn-restore-duplicate-alert" style="font-size:0.74rem">
              Desfazer
            </button>
          </div>
        `;
        const restoreBtn = dupBox.querySelector('#btn-restore-duplicate-alert');
        if (restoreBtn) {
          restoreBtn.addEventListener('click', () => {
            matches.forEach(m => dismissedDuplicateIds.delete(m.id));
            updateDuplicateAlert();
          });
        }
        return;
      }

      const match = activeMatches[0];
      const existingFormatsText = (match.formats || []).map(f => M.getFormatMeta(f).label).join(', ');
      const spaceLabel = M.isPhysicalBook(match) && M.isDigitalAudioBook(match)
        ? 'na Estante Física e no Acervo Digital'
        : (M.isPhysicalBook(match) ? 'na Estante Física' : (M.isDigitalAudioBook(match) ? 'no Acervo Digital' : 'na biblioteca'));
      const metaParts = [];
      if (match.author && String(match.author).trim()) metaParts.push(M.escapeHtml(match.author));
      if (match.seriesName && String(match.seriesName).trim()) metaParts.push(`Saga: <strong>${M.escapeHtml(match.seriesName)}</strong>`);
      const metaParen = metaParts.length > 0 ? ` (${metaParts.join(' • ')})` : '';
      const locText = match.location ? ` (${M.escapeHtml(match.location)})` : '';
      const checkedNow = Array.from(dialogEl.querySelectorAll('input[name="formats"]:checked')).map(c => c.value);
      const newOnes = checkedNow.filter(f => !(match.formats || []).includes(f));
      const newLabel = newOnes.length > 0
        ? newOnes.map(f => M.getFormatMeta(f).shortLabel).join(' + ')
        : 'o novo formato';

      dupBox.classList.remove('hidden');
      dupBox.innerHTML = `
        <div class="duplicate-alert">
          <div style="display:flex;align-items:flex-start;gap:9px">
            <span style="color:var(--warning);flex-shrink:0;margin-top:2px">${icon('alertTriangle', 17)}</span>
            <div style="flex:1">
              <div style="font-weight:700;font-size:0.86rem">Livro já cadastrado</div>
              <p style="margin:3px 0 8px;font-size:0.82rem;color:var(--text-secondary)">
                Você já tem <strong>"${M.escapeHtml(match.title)}"</strong>${metaParen} ${spaceLabel} em
                <strong>${M.escapeHtml(existingFormatsText)}</strong>${locText}.
                Deseja vincular <strong>${M.escapeHtml(newLabel)}</strong> ao mesmo registro?
              </p>
              <div style="display:flex;flex-wrap:wrap;gap:6px">
                <button type="button" class="btn btn-primary btn-xs" id="btn-merge-duplicate" data-match-id="${match.id}">
                  ${icon('plus', 13)} Vincular ao registro existente
                </button>
                <button type="button" class="btn btn-secondary btn-xs" id="btn-open-duplicate" data-match-id="${match.id}">
                  Abrir ficha existente
                </button>
                <button type="button" class="btn btn-secondary btn-xs" id="btn-dismiss-duplicate" data-match-id="${match.id}" title="Confirmar que são livros diferentes e continuar cadastro">
                  ${icon('check', 13)} São livros diferentes
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      dupBox.querySelector('#btn-merge-duplicate').addEventListener('click', () => {
        const currentChecked = Array.from(dialogEl.querySelectorAll('input[name="formats"]:checked')).map(c => c.value);
        const locInp = dialogEl.querySelector('#f-location');
        const newLoc = locInp ? locInp.value.trim() : '';
        const audInp = dialogEl.querySelector('#f-audioDuration');
        const newAudio = audInp ? audInp.value.trim() : '';
        actions.mergeFormatsIntoBook(match.id, currentChecked, newLoc, newAudio);
      });

      dupBox.querySelector('#btn-open-duplicate').addEventListener('click', () => {
        actions.openBookDetail(match.id);
      });

      dupBox.querySelector('#btn-dismiss-duplicate').addEventListener('click', () => {
        dismissedDuplicateIds.add(match.id);
        updateDuplicateAlert();
      });
    }

    const acqSel = dialogEl.querySelector('#f-acquisitionSource');
    const arrivalCondGroup = dialogEl.querySelector('#group-arrival-condition');
    const arrivalCondSel = dialogEl.querySelector('#f-arrivalCondition');

    function syncAcqConditionalFields() {
      const v = acqSel.value;
      const giftGrp = dialogEl.querySelector('#group-gift-from');
      if (giftGrp) giftGrp.classList.toggle('hidden', v !== 'gift');
    }

    function syncFormatDependentFields() {
      const checked = Array.from(dialogEl.querySelectorAll('input[name="formats"]:checked')).map(c => c.value);
      const audioPanel = dialogEl.querySelector('#group-audio-fields');
      if (audioPanel) audioPanel.classList.toggle('hidden', !checked.includes('audiobook'));
      const borrowedPanel = dialogEl.querySelector('#group-borrowed-fields');
      if (borrowedPanel) borrowedPanel.classList.toggle('hidden', !checked.includes('borrowed'));

      // Condição na chegada: somente quando houver formato Físico
      const hasPhysical = M.hasFormatGroup(checked, 'physical');
      if (arrivalCondGroup) arrivalCondGroup.classList.toggle('hidden', !hasPhysical);
      if (!hasPhysical && arrivalCondSel) arrivalCondSel.value = '';

      // Origem da aquisição dinâmica conforme formatos marcados
      const currentVal = acqSel.value;
      const validSources = M.getValidAcquisitionSourcesForFormats(checked, currentVal);
      const stillValid = validSources.some(s => s.id === currentVal);
      const nextVal = stillValid ? currentVal : '';

      acqSel.innerHTML = [
        `<option value="" ${!nextVal ? 'selected' : ''}>Selecione...</option>`,
        ...validSources.map(src => `<option value="${src.id}" ${nextVal === src.id ? 'selected' : ''}>${src.label}</option>`)
      ].join('');
      acqSel.value = nextVal;
      syncAcqConditionalFields();

      if (!dupBox.classList.contains('hidden')) updateDuplicateAlert();
    }

    let userTouchedFormats = false;
    titleInp.addEventListener('input', updateDuplicateAlert);
    dialogEl.querySelectorAll('input[name="formats"]').forEach(cb => {
      cb.addEventListener('change', () => {
        userTouchedFormats = true;
        syncFormatDependentFields();
      });
    });

    // ---- Dynamic Author Combobox (busca + lista de autores cadastrados + cadastrar novo na hora) ----
    const authorHidden = dialogEl.querySelector('#f-author');
    const authorSearch = dialogEl.querySelector('#f-author-search');
    const authorDropdown = dialogEl.querySelector('#f-author-dropdown');
    const authorToggleBtn = dialogEl.querySelector('#btn-toggle-author-dd');
    const quickAuthorBox = dialogEl.querySelector('#quick-new-author-box');
    const qaNameInp = dialogEl.querySelector('#qa-name');
    const qaCountryInp = dialogEl.querySelector('#qa-country');

    function selectAuthorOption(authorObj) {
      authorHidden.value = authorObj.name;
      authorSearch.value = authorObj.name;
      authorDropdown.classList.add('hidden');
      quickAuthorBox.classList.add('hidden');
      if (authorObj.country) {
        const cInp = dialogEl.querySelector('#f-country');
        const oSel = dialogEl.querySelector('#f-origin');
        if (cInp) cInp.value = authorObj.country;
        if (oSel) oSel.value = authorObj.country.toLowerCase() === 'brasil' ? 'national' : 'international';
      }
    }

    function renderAuthorDropdown(filterText) {
      const q = (filterText || '').trim().toLowerCase();
      const matches = q
        ? registeredAuthors.filter(a => a.name.toLowerCase().includes(q) || (a.country || '').toLowerCase().includes(q))
        : registeredAuthors;

      const exactExists = q && registeredAuthors.some(a => a.name.toLowerCase() === q);
      const listHtml = matches.length > 0
        ? matches.map(a => `
            <button type="button" class="combobox-option ${authorHidden.value.toLowerCase() === a.key ? 'selected' : ''}" data-pick-author="${M.escapeHtml(a.name)}">
              <span style="font-weight:600">${M.escapeHtml(a.name)}</span>
              ${a.country ? `<span class="table-meta">${M.escapeHtml(a.country)}</span>` : ''}
            </button>
          `).join('')
        : '<div class="combobox-empty">Nenhum autor encontrado com esse nome.</div>';

      const addLabel = q && !exactExists ? `Cadastrar novo autor "${M.escapeHtml(filterText.trim())}"` : 'Cadastrar novo autor';
      authorDropdown.innerHTML = `
        <div class="combobox-options-scroll">${listHtml}</div>
        <button type="button" class="combobox-add-btn" id="btn-open-quick-author">
          ${icon('plus', 14)} <span>${addLabel}</span>
        </button>
      `;

      authorDropdown.querySelectorAll('[data-pick-author]').forEach(btn => {
        btn.addEventListener('mousedown', e => {
          e.preventDefault();
          const chosen = registeredAuthors.find(a => a.name === btn.dataset.pickAuthor);
          if (chosen) selectAuthorOption(chosen);
        });
      });

      authorDropdown.querySelector('#btn-open-quick-author').addEventListener('mousedown', e => {
        e.preventDefault();
        authorDropdown.classList.add('hidden');
        quickAuthorBox.classList.remove('hidden');
        qaNameInp.value = exactExists ? '' : authorSearch.value.trim();
        qaCountryInp.value = '';
        qaNameInp.focus();
      });
    }

    authorSearch.addEventListener('focus', () => {
      renderAuthorDropdown(authorSearch.value);
      authorDropdown.classList.remove('hidden');
    });

    authorSearch.addEventListener('input', () => {
      const val = authorSearch.value.trim();
      const exact = registeredAuthors.find(a => a.name.toLowerCase() === val.toLowerCase());
      authorHidden.value = exact ? exact.name : '';
      renderAuthorDropdown(authorSearch.value);
      authorDropdown.classList.remove('hidden');
    });

    authorSearch.addEventListener('blur', () => {
      setTimeout(() => authorDropdown.classList.add('hidden'), 150);
    });

    authorToggleBtn.addEventListener('click', () => {
      if (authorDropdown.classList.contains('hidden')) {
        renderAuthorDropdown('');
        authorDropdown.classList.remove('hidden');
        authorSearch.focus();
      } else {
        authorDropdown.classList.add('hidden');
      }
    });

    const qaCountryDd = dialogEl.querySelector('#qa-country-dropdown');
    const qaCountryToggle = dialogEl.querySelector('#btn-toggle-qa-country');
    if (window.LibApp.WorldMap && window.LibApp.WorldMap.bindCountryCombobox) {
      window.LibApp.WorldMap.bindCountryCombobox(qaCountryInp, qaCountryDd, qaCountryToggle);
    }

    dialogEl.querySelector('#btn-cancel-quick-author').addEventListener('click', () => {
      quickAuthorBox.classList.add('hidden');
    });

    dialogEl.querySelector('#btn-save-quick-author').addEventListener('click', () => {
      const name = qaNameInp.value.trim();
      const country = qaCountryInp.value.trim();
      if (!name) {
        actions.showToast('Informe o nome do novo autor.');
        qaNameInp.focus();
        return;
      }
      const created = actions.quickRegisterAuthor(name, country);
      if (created) {
        if (!registeredAuthors.some(a => a.key === created.key)) {
          registeredAuthors = [...registeredAuthors, created].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        }
        selectAuthorOption(created);
      }
    });

    // ---- Dynamic Genre Combobox (busca + seleção + adicionar novo gênero na hora) ----
    const genreInp = dialogEl.querySelector('#f-genre');
    const genreDropdown = dialogEl.querySelector('#f-genre-dropdown');
    const genreToggleBtn = dialogEl.querySelector('#btn-toggle-genre-dd');
    const quickGenreBox = dialogEl.querySelector('#quick-new-genre-box');
    const qgNameInp = dialogEl.querySelector('#qg-name');

    function addAndSelectGenre(rawName) {
      const clean = String(rawName || '').trim();
      if (!clean) {
        actions.showToast('Informe o nome do novo gênero.');
        if (qgNameInp) qgNameInp.focus();
        return;
      }
      const saved = (actions && typeof actions.quickRegisterGenre === 'function')
        ? actions.quickRegisterGenre(clean)
        : clean;
      if (saved && !registeredGenres.some(g => g.toLowerCase() === saved.toLowerCase())) {
        registeredGenres = [...registeredGenres, saved].sort((a, b) => a.localeCompare(b, 'pt-BR'));
      }
      genreInp.value = saved || clean;
      genreDropdown.classList.add('hidden');
      quickGenreBox.classList.add('hidden');
    }

    function renderGenreDropdown(filterText) {
      const q = (filterText || '').trim().toLowerCase();
      const currentVal = (genreInp.value || '').trim().toLowerCase();
      const matches = q
        ? registeredGenres.filter(g => g.toLowerCase().includes(q))
        : registeredGenres;
      const exactExists = q && registeredGenres.some(g => g.toLowerCase() === q);

      const listHtml = matches.length > 0
        ? matches.map(g => `
            <button type="button" class="combobox-option ${currentVal === g.toLowerCase() ? 'selected' : ''}" data-pick-genre="${M.escapeHtml(g)}">
              <span style="font-weight:600">${M.escapeHtml(g)}</span>
            </button>
          `).join('')
        : '<div class="combobox-empty">Nenhum gênero existente corresponde — adicione abaixo.</div>';

      const addLabel = q && !exactExists
        ? `Adicionar gênero "${M.escapeHtml(filterText.trim())}"`
        : 'Adicionar novo gênero';

      genreDropdown.innerHTML = `
        <div class="combobox-options-scroll">${listHtml}</div>
        <button type="button" class="combobox-add-btn" id="btn-open-quick-genre">
          ${icon('plus', 14)} <span>${addLabel}</span>
        </button>
      `;

      genreDropdown.querySelectorAll('[data-pick-genre]').forEach(btn => {
        btn.addEventListener('mousedown', e => {
          e.preventDefault();
          genreInp.value = btn.dataset.pickGenre;
          genreDropdown.classList.add('hidden');
          quickGenreBox.classList.add('hidden');
        });
      });

      genreDropdown.querySelector('#btn-open-quick-genre').addEventListener('mousedown', e => {
        e.preventDefault();
        const typed = genreInp.value.trim();
        if (typed && !exactExists) {
          addAndSelectGenre(typed);
        } else {
          genreDropdown.classList.add('hidden');
          quickGenreBox.classList.remove('hidden');
          qgNameInp.value = '';
          qgNameInp.focus();
        }
      });
    }

    genreInp.addEventListener('focus', () => {
      // Se já estiver preenchido com um gênero existente, mostra a lista completa para facilitar a troca
      const isExisting = registeredGenres.some(g => g.toLowerCase() === genreInp.value.trim().toLowerCase());
      renderGenreDropdown(isExisting ? '' : genreInp.value);
      genreDropdown.classList.remove('hidden');
    });

    genreInp.addEventListener('input', () => {
      renderGenreDropdown(genreInp.value);
      genreDropdown.classList.remove('hidden');
    });

    genreInp.addEventListener('blur', () => {
      setTimeout(() => genreDropdown.classList.add('hidden'), 150);
    });

    genreToggleBtn.addEventListener('click', () => {
      if (genreDropdown.classList.contains('hidden')) {
        renderGenreDropdown('');
        genreDropdown.classList.remove('hidden');
        genreInp.focus();
      } else {
        genreDropdown.classList.add('hidden');
      }
    });

    dialogEl.querySelector('#btn-cancel-quick-genre').addEventListener('click', () => {
      quickGenreBox.classList.add('hidden');
    });

    dialogEl.querySelector('#btn-save-quick-genre').addEventListener('click', () => {
      addAndSelectGenre(qgNameInp.value);
    });

    qgNameInp.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addAndSelectGenre(qgNameInp.value);
      }
    });

    // ---- Conditional status fields + Read Date Mode (Sem data / Somente o ano / Data completa) ----
    const statusSel = dialogEl.querySelector('#f-status');
    const readDateModeSel = dialogEl.querySelector('#f-readDateMode');
    const readDateInp = dialogEl.querySelector('#f-readDate');
    const readYearInp = dialogEl.querySelector('#f-readYear');

    function syncReadDateMode() {
      if (!readDateModeSel) return;
      const mode = readDateModeSel.value;
      if (readDateInp) readDateInp.classList.toggle('hidden', mode !== 'date');
      if (readYearInp) readYearInp.classList.toggle('hidden', mode !== 'year');
    }

    if (readDateModeSel) {
      readDateModeSel.addEventListener('change', syncReadDateMode);
    }

    statusSel.addEventListener('change', () => {
      const val = statusSel.value;
      dialogEl.querySelector('#group-read-date').classList.toggle('hidden', val !== 'read');
      dialogEl.querySelector('#group-loaned-to').classList.toggle('hidden', val !== 'loaned');
      dialogEl.querySelector('#group-loaned-date').classList.toggle('hidden', val !== 'loaned');
      dialogEl.querySelector('#group-wish-priority').classList.toggle('hidden', val !== 'wishlist');
      dialogEl.querySelector('#group-wish-format').classList.toggle('hidden', val !== 'wishlist');
      const sdPrioGrp = dialogEl.querySelector('#group-someday-priority');
      if (sdPrioGrp) sdPrioGrp.classList.toggle('hidden', val !== 'someday');
    });

    // ---- Acquisition Source -> Gift ----
    acqSel.addEventListener('change', syncAcqConditionalFields);

    // ---- Conditional series fields + Auto-preenchimento a partir do 1º livro da saga ----
    const seriesTypeSel = dialogEl.querySelector('#f-seriesType');
    const seriesNameInp = dialogEl.querySelector('#f-seriesName');
    const seriesVolInp = dialogEl.querySelector('#f-volumeNumber');
    const seriesTotalInp = dialogEl.querySelector('#f-seriesTotalVolumes');
    const seriesAutofillNote = dialogEl.querySelector('#series-autofill-note');
    const pullSagaBtn = dialogEl.querySelector('#btn-pull-saga-info');
    const publisherInp = dialogEl.querySelector('#f-publisher');
    const languageInp = dialogEl.querySelector('#f-language');
    const countryInp = dialogEl.querySelector('#f-country');
    const audioNarratorInp = dialogEl.querySelector('#f-audioNarrator');
    const audioPlatformInp = dialogEl.querySelector('#f-audioPlatform');
    const borrowedFromInp = dialogEl.querySelector('#f-borrowedFrom');
    const seriesGroupIds = ['#group-series-name', '#group-series-vol'];

    let lastAutofilledSeriesKey = '';
    const autoFilledValues = {};

    function findSeriesSeed(seriesNameRaw) {
      const canonKey = M.normalizeSeriesKey(seriesNameRaw);
      if (!canonKey) return null;
      const members = allBooks.filter(b =>
        !M.isFormer(b) &&
        b.id !== data.id &&
        b.seriesName &&
        M.normalizeSeriesKey(b.seriesName) === canonKey
      );
      if (members.length === 0) return null;

      // Prioriza o primeiro livro adicionado à saga (createdAt mais antigo; desempate pelo menor volume)
      const sorted = [...members].sort((a, b) => {
        const ca = a.createdAt || '';
        const cb = b.createdAt || '';
        if (ca && cb && ca !== cb) return ca.localeCompare(cb);
        return (Number(a.volumeNumber) || 999) - (Number(b.volumeNumber) || 999);
      });
      const firstBook = sorted[0];

      const pick = field => {
        const v0 = firstBook[field];
        if (v0 !== undefined && v0 !== null && String(v0).trim() !== '') return v0;
        const alt = sorted.find(b => b[field] !== undefined && b[field] !== null && String(b[field]).trim() !== '');
        return alt ? alt[field] : '';
      };

      const usedIntVols = new Set(
        members.map(b => Number(b.volumeNumber)).filter(v => Number.isInteger(v) && v >= 1 && v <= 200)
      );
      let nextVol = 1;
      while (usedIntVols.has(nextVol) && nextVol <= 200) nextVol++;

      const maxTotal = Math.max(
        ...members.map(b => Number(b.seriesTotalVolumes) || 0).filter(v => v <= 200),
        ...members.map(b => Number(b.volumeNumber) || 0).filter(v => Number.isInteger(v) && v <= 200),
        0
      );

      return {
        canonKey,
        firstBook,
        seriesType: (firstBook.seriesType && firstBook.seriesType !== 'standalone') ? firstBook.seriesType : 'saga',
        totalVolumes: maxTotal || null,
        nextVol,
        author: pick('author'),
        genre: pick('genre'),
        publisher: pick('publisher'),
        language: pick('language'),
        country: pick('country'),
        audioNarrator: pick('audioNarrator'),
        audioPlatform: pick('audioPlatform'),
        borrowedFrom: pick('borrowedFrom'),
        formats: Array.isArray(firstBook.formats) && firstBook.formats.length > 0 ? [...firstBook.formats] : []
      };
    }

    function canAutofill(fieldKey, currentVal) {
      const cur = String(currentVal === null || currentVal === undefined ? '' : currentVal).trim();
      if (!cur) return true;
      return autoFilledValues[fieldKey] !== undefined && cur === String(autoFilledValues[fieldKey]).trim();
    }

    function syncPullSagaBtn() {
      if (!pullSagaBtn) return;
      const canShow = seriesTypeSel && seriesTypeSel.value !== 'standalone' && Boolean(findSeriesSeed(seriesNameInp ? seriesNameInp.value : ''));
      pullSagaBtn.classList.toggle('hidden', !canShow);
    }

    function applySeriesAutofill(seriesNameRaw, opts) {
      const options = typeof opts === 'boolean' ? { isInitialOpen: opts } : (opts || {});
      const isInitialOpen = Boolean(options.isInitialOpen);
      const forceManual = Boolean(options.forceManual);

      const seed = findSeriesSeed(seriesNameRaw);
      syncPullSagaBtn();
      if (!seed) {
        if (seriesAutofillNote) seriesAutofillNote.classList.add('hidden');
        if (forceManual) actions.showToast('Nenhum outro livro encontrado nesta saga para puxar os dados.');
        return;
      }
      if (!isInitialOpen && !forceManual && lastAutofilledSeriesKey === seed.canonKey) return;
      lastAutofilledSeriesKey = seed.canonKey;

      const allowFill = (fieldKey, currentVal) => {
        const cur = String(currentVal === null || currentVal === undefined ? '' : currentVal).trim();
        if (!cur) return true;
        if (forceManual) return cur !== String(seed[fieldKey] || '').trim();
        return canAutofill(fieldKey, currentVal);
      };

      const filledLabels = [];

      if (seed.seriesType && seriesTypeSel && seriesTypeSel.value !== seed.seriesType) {
        seriesTypeSel.value = seed.seriesType;
      }

      if (seed.author && allowFill('author', authorSearch.value)) {
        const matchAuth = registeredAuthors.find(a => a.name.toLowerCase() === seed.author.trim().toLowerCase());
        authorHidden.value = matchAuth ? matchAuth.name : seed.author;
        authorSearch.value = matchAuth ? matchAuth.name : seed.author;
        autoFilledValues.author = authorSearch.value;
        filledLabels.push('autor');
      }

      if (seed.genre && genreInp && allowFill('genre', genreInp.value)) {
        genreInp.value = seed.genre;
        autoFilledValues.genre = seed.genre;
        filledLabels.push('gênero');
      }

      if (seed.publisher && publisherInp && allowFill('publisher', publisherInp.value)) {
        publisherInp.value = seed.publisher;
        autoFilledValues.publisher = seed.publisher;
        filledLabels.push('editora');
      }

      if (seed.language && languageInp && allowFill('language', languageInp.value)) {
        languageInp.value = seed.language;
        autoFilledValues.language = seed.language;
        filledLabels.push('idioma');
      }

      if (seed.country && countryInp && allowFill('country', countryInp.value)) {
        countryInp.value = seed.country;
        autoFilledValues.country = seed.country;
        filledLabels.push('país');
      }

      if (seed.totalVolumes && seriesTotalInp && canAutofill('totalVolumes', seriesTotalInp.value)) {
        seriesTotalInp.value = String(seed.totalVolumes);
        autoFilledValues.totalVolumes = String(seed.totalVolumes);
      }

      if (!isEdit && seed.nextVol && seriesVolInp && canAutofill('volumeNumber', seriesVolInp.value)) {
        seriesVolInp.value = String(seed.nextVol);
        autoFilledValues.volumeNumber = String(seed.nextVol);
      }

      const explicitDefaultFormats = Boolean(initialData && Array.isArray(initialData.formats) && initialData.formats.length > 0);
      if (!isEdit && !userTouchedFormats && !explicitDefaultFormats && seed.formats.length > 0) {
        const stVal = statusSel ? statusSel.value : data.status;
        if (stVal !== 'wishlist' && stVal !== 'someday') {
          dialogEl.querySelectorAll('input[name="formats"]').forEach(cb => {
            cb.checked = seed.formats.includes(cb.value);
          });
          syncFormatDependentFields();
          filledLabels.push('formato');
        }
      } else if (forceManual && seed.audioNarrator) {
        // Se puxou narrador de audiolivro, garante que o bloco de audiolivro fique visível caso o formato esteja marcado ou se for o único formato do 1º livro
        const audCb = dialogEl.querySelector('input[name="formats"][value="audiobook"]');
        if (audCb && !audCb.checked && seed.formats.includes('audiobook')) {
          audCb.checked = true;
          syncFormatDependentFields();
        }
      }

      if (seed.audioNarrator && audioNarratorInp && allowFill('audioNarrator', audioNarratorInp.value)) {
        audioNarratorInp.value = seed.audioNarrator;
        autoFilledValues.audioNarrator = seed.audioNarrator;
        filledLabels.push('narrador');
      }

      if (seed.audioPlatform && audioPlatformInp && allowFill('audioPlatform', audioPlatformInp.value)) {
        audioPlatformInp.value = seed.audioPlatform;
        autoFilledValues.audioPlatform = seed.audioPlatform;
      }

      if (seed.borrowedFrom && borrowedFromInp && allowFill('borrowedFrom', borrowedFromInp.value)) {
        borrowedFromInp.value = seed.borrowedFrom;
        autoFilledValues.borrowedFrom = seed.borrowedFrom;
      }

      if (seriesAutofillNote && filledLabels.length > 0) {
        seriesAutofillNote.textContent = `Dados puxados de "${seed.firstBook.title}" (${filledLabels.join(', ')}).`;
        seriesAutofillNote.classList.remove('hidden');
      } else if (forceManual) {
        actions.showToast('Os dados gerais já estão sincronizados com a saga.');
      }
    }

    seriesTypeSel.addEventListener('change', () => {
      const isSingle = seriesTypeSel.value === 'standalone';
      seriesGroupIds.forEach(id => {
        const el = dialogEl.querySelector(id);
        if (el) el.classList.toggle('hidden', isSingle);
      });
      if (isSingle && seriesAutofillNote) seriesAutofillNote.classList.add('hidden');
      if (seriesTypeSel.value === 'duology' && !seriesTotalInp.value) seriesTotalInp.value = 2;
      if (seriesTypeSel.value === 'trilogy' && !seriesTotalInp.value) seriesTotalInp.value = 3;
      syncPullSagaBtn();
      if (!isSingle && !isEdit && seriesNameInp && seriesNameInp.value.trim()) {
        applySeriesAutofill(seriesNameInp.value, { isInitialOpen: false });
      }
    });

    if (seriesNameInp) {
      seriesNameInp.addEventListener('input', () => {
        syncPullSagaBtn();
        if (seriesTypeSel.value !== 'standalone' && !isEdit) {
          applySeriesAutofill(seriesNameInp.value, { isInitialOpen: false });
        }
      });
      seriesNameInp.addEventListener('change', () => {
        syncPullSagaBtn();
        if (seriesTypeSel.value !== 'standalone' && !isEdit) {
          applySeriesAutofill(seriesNameInp.value, { isInitialOpen: false });
        }
      });
    }

    if (pullSagaBtn) {
      pullSagaBtn.addEventListener('click', () => {
        applySeriesAutofill(seriesNameInp ? seriesNameInp.value : '', { forceManual: true });
      });
    }

    syncPullSagaBtn();
    // Ao abrir o formulário já vinculado a uma saga (ex.: clicando "+ Cadastrar Vol. X"), herda automaticamente os demais campos do 1º livro
    if (!isEdit && data.seriesName && data.seriesType !== 'standalone') {
      applySeriesAutofill(data.seriesName, { isInitialOpen: true });
    }

    // ---- Country Combobox ----
    const countryDd = dialogEl.querySelector('#f-country-dropdown');
    const countryToggle = dialogEl.querySelector('#btn-toggle-f-country');
    if (window.LibApp.WorldMap && window.LibApp.WorldMap.bindCountryCombobox) {
      window.LibApp.WorldMap.bindCountryCombobox(countryInp, countryDd, countryToggle);
    }

    // ---- Spine Color (Auto from Cover via Canvas API + Manual Picker/Swatches) ----
    const colorPicker = dialogEl.querySelector('#f-spineColor');
    const swatchBtns = dialogEl.querySelectorAll('[data-color-hex]');
    const spinePreview = dialogEl.querySelector('#spine-color-preview');
    const autoStatusEl = dialogEl.querySelector('#color-auto-status');

    function applySelectedColor(hex, sourceNote) {
      currentColor = hex;
      colorPicker.value = hex;
      spinePreview.style.background = hex;
      spinePreview.style.color = M.getContrastText(hex);
      swatchBtns.forEach(b => b.classList.toggle('active', b.dataset.colorHex.toLowerCase() === hex.toLowerCase()));
      if (sourceNote !== undefined) autoStatusEl.textContent = sourceNote;
    }

    swatchBtns.forEach(btn => {
      btn.addEventListener('click', () => applySelectedColor(btn.dataset.colorHex, 'Ajustado manualmente'));
    });
    colorPicker.addEventListener('input', () => applySelectedColor(colorPicker.value, 'Ajustado manualmente'));

    const coverFileInp = dialogEl.querySelector('#f-coverFile');
    const coverUrlInp = dialogEl.querySelector('#f-coverUrl');
    const extractBtn = dialogEl.querySelector('#btn-extract-cover-color');

    function runColorExtraction(src, silentFail) {
      if (!src) return;
      autoStatusEl.textContent = 'Extraindo cor da capa...';
      M.extractDominantColorFromImage(src)
        .then(hex => {
          applySelectedColor(hex, `Extraída da capa (${hex})`);
          actions.showToast(`Cor predominante da capa extraída: ${hex}`);
        })
        .catch(() => {
          if (!silentFail) {
            autoStatusEl.textContent = 'CORS bloqueou leitura da URL — ajuste a cor manualmente abaixo.';
          } else {
            autoStatusEl.textContent = '';
          }
        });
    }

    coverFileInp.addEventListener('change', () => {
      const file = coverFileInp.files && coverFileInp.files[0];
      if (!file) return;
      compressImageFile(file, dataUrl => {
        coverUrlInp.value = dataUrl;
        runColorExtraction(dataUrl, false);
      });
    });

    coverUrlInp.addEventListener('change', () => {
      const url = coverUrlInp.value.trim();
      if (url) runColorExtraction(url, false);
    });

    extractBtn.addEventListener('click', () => {
      const url = coverUrlInp.value.trim();
      if (!url) {
        actions.showToast('Informe uma URL de capa ou faça upload de uma imagem primeiro.');
        return;
      }
      runColorExtraction(url, false);
    });

    // ---- Amazon Link / ISBN Automatic Import ----
    const amzInp = dialogEl.querySelector('#f-amazon-import-input');
    const amzBtn = dialogEl.querySelector('#btn-amazon-lookup');
    const amzStatus = dialogEl.querySelector('#amazon-import-status');
    const amzResults = dialogEl.querySelector('#amazon-import-results');

    let importedIsbn = data.isbn || '';
    let importedAmazonUrl = data.amazonUrl || '';
    let importedSynopsis = data.synopsis || '';

    function applyImportedBookData(item) {
      if (item.title) dialogEl.querySelector('#f-title').value = item.title;
      if (item.publisher) dialogEl.querySelector('#f-publisher').value = item.publisher;
      if (item.year) dialogEl.querySelector('#f-year').value = item.year;
      if (item.isbn) importedIsbn = item.isbn;
      if (item.pages) dialogEl.querySelector('#f-pages').value = item.pages;
      if (item.language) dialogEl.querySelector('#f-language').value = item.language;
      if (item.genre) dialogEl.querySelector('#f-genre').value = item.genre;
      if (item.synopsis) importedSynopsis = item.synopsis;
      if (item.amazonUrl) importedAmazonUrl = item.amazonUrl;

      // Autor: seleciona se já existe ou cadastra automaticamente na lista de autores
      if (item.author) {
        const existing = registeredAuthors.find(a => a.name.toLowerCase() === item.author.toLowerCase());
        if (existing) {
          selectAuthorOption(existing);
        } else {
          const created = actions.quickRegisterAuthor(item.author, '');
          if (created) {
            registeredAuthors = [...registeredAuthors, created].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
            selectAuthorOption(created);
          }
        }
      }

      // Saga / Volume detectados
      if (item.seriesName || item.volumeNumber !== null) {
        const stSel = dialogEl.querySelector('#f-seriesType');
        stSel.value = item.seriesType && item.seriesType !== 'standalone' ? item.seriesType : 'saga';
        stSel.dispatchEvent(new Event('change'));
        if (item.seriesName) dialogEl.querySelector('#f-seriesName').value = item.seriesName;
        if (item.volumeNumber !== null && item.volumeNumber !== undefined) {
          dialogEl.querySelector('#f-volumeNumber').value = item.volumeNumber;
        }
      }

      // Formato sugerido pelo link da Amazon (ex: -ebook -> eBook, capa-dura -> Físico)
      if (item.formatHint) {
        const mappedFmt = M.normalizeFormatId(item.formatHint) || 'physical';
        const targetCb = dialogEl.querySelector(`input[name="formats"][value="${mappedFmt}"]`);
        if (targetCb) {
          const checkedNow = dialogEl.querySelectorAll('input[name="formats"]:checked');
          if (!isEdit && checkedNow.length === 1 && checkedNow[0].value === 'physical' && mappedFmt !== 'physical') {
            checkedNow[0].checked = false;
          }
          targetCb.checked = true;
          targetCb.dispatchEvent(new Event('change'));
        }
      }

      // Capa + extração automática da cor da lombada
      if (item.coverUrl) {
        coverUrlInp.value = item.coverUrl;
        runColorExtraction(item.coverUrl, true);
      }

      // Roda alerta de duplicidade automaticamente após preencher o título
      updateDuplicateAlert();

      amzResults.classList.add('hidden');
      amzResults.innerHTML = '';
      amzStatus.innerHTML = `<span style="color:var(--success);font-weight:600">Dados preenchidos (${M.escapeHtml(item.source)}). Revise antes de salvar.</span>`;
      actions.showToast('Dados do livro preenchidos a partir do link!');
    }

    async function handleAmazonLookup() {
      const val = amzInp.value.trim();
      if (!val) {
        amzStatus.innerHTML = '<span style="color:var(--warning)">Cole um link da Amazon, do Skoob ou digite um ISBN/título para buscar.</span>';
        return;
      }
      amzBtn.disabled = true;
      amzBtn.textContent = 'Buscando...';
      amzStatus.textContent = 'Consultando dados do livro a partir do link...';
      amzResults.classList.add('hidden');
      amzResults.innerHTML = '';

      try {
        const res = await window.LibApp.AmazonImport.lookupFromAmazon(val);
        if (!res.ok) {
          amzStatus.innerHTML = `<span style="color:var(--danger)">${M.escapeHtml(res.error)}</span>`;
          return;
        }

        if (res.results.length === 1) {
          applyImportedBookData(res.results[0]);
        } else {
          amzStatus.innerHTML = `<strong>${res.results.length} edições encontradas</strong> — escolha a que melhor corresponde ao seu livro:`;
          amzResults.classList.remove('hidden');
          amzResults.innerHTML = res.results.map((r, idx) => `
            <div class="amazon-result-item" data-pick-amz="${idx}">
              <div class="mini-book-thumb" style="background:var(--bg-hover)">
                ${r.coverUrl ? `<img src="${M.escapeHtml(r.coverUrl)}" alt="" />` : icon('book', 15)}
              </div>
              <div style="flex:1;min-width:0">
                <div style="font-weight:700;font-size:0.86rem;line-height:1.2">${M.escapeHtml(r.title)}</div>
                <div class="table-meta">
                  ${M.escapeHtml(r.author || 'Autor não inf.')}${r.publisher ? ` • ${M.escapeHtml(r.publisher)}` : ''}${r.year ? ` (${r.year})` : ''}${r.pages ? ` • ${r.pages} págs.` : ''}${r.language ? ` • ${M.escapeHtml(r.language)}` : ''}
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-xs">Usar</button>
            </div>
          `).join('');

          amzResults.querySelectorAll('[data-pick-amz]').forEach(el => {
            el.addEventListener('click', () => applyImportedBookData(res.results[Number(el.dataset.pickAmz)]));
          });
        }
      } catch (err) {
        amzStatus.innerHTML = `<span style="color:var(--danger)">Erro ao buscar dados: ${M.escapeHtml(err.message || 'verifique sua conexão')}</span>`;
      } finally {
        amzBtn.disabled = false;
        amzBtn.innerHTML = `${icon('search', 14)} Buscar`;
      }
    }

    amzBtn.addEventListener('click', handleAmazonLookup);
    amzInp.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAmazonLookup();
      }
    });

    // ---- Interactive Star Rating (suporta 0,5 estrelas; 100% independente de Favoritado) ----
    const exactRatingSel = dialogEl.querySelector('#f-rating-exact');
    const renderFormStars = () => {
      dialogEl.querySelectorAll('#form-star-rating .star-btn').forEach(btn => {
        const n = Number(btn.dataset.star);
        btn.classList.toggle('active', currentRating >= n - 0.5);
        const icName = currentRating >= n ? 'starFilled' : (currentRating >= n - 0.5 ? 'starHalf' : 'star');
        btn.innerHTML = icon(icName, 20);
      });
      if (exactRatingSel) exactRatingSel.value = String(currentRating);
    };
    dialogEl.querySelectorAll('#form-star-rating .star-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const n = Number(btn.dataset.star);
        // Clicar novamente na estrela cheia alterna para meia estrela (ex: 5 -> 4.5)
        currentRating = currentRating === n ? n - 0.5 : n;
        renderFormStars();
      });
    });
    if (exactRatingSel) {
      exactRatingSel.addEventListener('change', () => {
        currentRating = Number(exactRatingSel.value) || 0;
        renderFormStars();
      });
    }

    // ---- Submit ----
    dialogEl.querySelector('#book-form').addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const selectedFormats = fd.getAll('formats');
      const status = fd.get('status');

      let chosenAuthor = (authorHidden.value || '').trim();
      if (!chosenAuthor) {
        const typed = (authorSearch.value || '').trim();
        const match = registeredAuthors.find(a => a.name.toLowerCase() === typed.toLowerCase());
        if (match) {
          chosenAuthor = match.name;
        } else if (typed) {
          actions.showToast('Selecione um autor da lista ou clique em "+ Cadastrar novo autor".');
          authorSearch.focus();
          renderAuthorDropdown(typed);
          authorDropdown.classList.remove('hidden');
          return;
        } else {
          actions.showToast('Selecione o(a) autor(a) do livro.');
          authorSearch.focus();
          return;
        }
      }

      if (selectedFormats.length === 0 && status !== 'wishlist' && status !== 'someday') {
        actions.showToast('Selecione pelo menos um formato/tipo de arquivo.');
        return;
      }

      const isStandalone = fd.get('seriesType') === 'standalone';
      const rawCountry = String(fd.get('country') || '').trim();
      const canonCountry = window.LibApp.WorldMap && window.LibApp.WorldMap.canonicalizeCountryName
        ? window.LibApp.WorldMap.canonicalizeCountryName(rawCountry)
        : rawCountry;
      const derivedOrigin = canonCountry
        ? (canonCountry.toLowerCase() === 'brasil' ? 'national' : 'international')
        : '';

      const rdMode = fd.get('readDateMode') || 'none';
      let finalReadDate = '';
      if (status === 'read') {
        if (rdMode === 'date') {
          finalReadDate = String(fd.get('readDate') || '').trim();
        } else if (rdMode === 'year') {
          const yr = String(fd.get('readYear') || '').trim();
          finalReadDate = /^\d{4}$/.test(yr) ? yr : '';
        } else {
          finalReadDate = '';
        }
      }

      const payload = M.normalizeBook({
        id: isEdit ? data.id : M.generateId(),
        manualOrder: isEdit ? data.manualOrder : allBooks.length,
        createdAt: isEdit ? data.createdAt : new Date().toISOString(),
        title: fd.get('title'),
        author: chosenAuthor,
        publisher: fd.get('publisher'),
        year: fd.get('year'),
        isbn: importedIsbn,
        amazonUrl: importedAmazonUrl,
        synopsis: importedSynopsis,
        status,
        formats: selectedFormats.length > 0 ? selectedFormats : [M.normalizeFormatId(fd.get('wishlistDesiredFormat')) || 'physical'],
        customFormat: '',
        location: data.location || '',
        audioDuration: fd.get('audioDuration'),
        audioListened: fd.get('audioListened'),
        audioNarrator: fd.get('audioNarrator'),
        audioPlatform: fd.get('audioPlatform'),
        pages: fd.get('pages'),
        coverUrl: fd.get('coverUrl'),
        spineColor: colorPicker.value || currentColor,
        genre: fd.get('genre'),
        tags: data.tags || [],
        language: fd.get('language'),
        origin: derivedOrigin,
        country: canonCountry,
        seriesType: fd.get('seriesType'),
        seriesName: isStandalone ? '' : fd.get('seriesName'),
        volumeNumber: isStandalone ? null : fd.get('volumeNumber'),
        seriesTotalVolumes: isStandalone ? null : fd.get('seriesTotalVolumes'),
        readingOrder: isStandalone ? null : data.readingOrder,
        publicationOrder: isStandalone ? null : data.publicationOrder,
        recommendedOrder: isStandalone ? null : data.recommendedOrder,
        isSeriesExtra: isStandalone ? false : data.isSeriesExtra,
        extraLabel: isStandalone ? '' : (data.extraLabel || ''),
        universe: data.universe || '',
        collections: data.collections || [],
        acquisitionSource: fd.get('acquisitionSource') || '',
        acquisitionSourceOther: fd.get('acquisitionSource') === 'other' ? (data.acquisitionSourceOther || '') : '',
        giftFrom: fd.get('acquisitionSource') === 'gift' ? fd.get('giftFrom') : '',
        tradeDetails: fd.get('acquisitionSource') === 'traded' ? (data.tradeDetails || '') : '',
        arrivalCondition: M.hasFormatGroup(selectedFormats, 'physical') ? fd.get('arrivalCondition') : '',
        acquisitionDate: fd.get('acquisitionDate') || '',
        readDate: finalReadDate,
        readingSessions: Array.isArray(data.readingSessions) ? data.readingSessions : [],
        readingMode: data.readingMode || 'individual',
        readingPartners: data.readingPartners || [],
        price: fd.get('price'),
        purchaseLocation: data.purchaseLocation || '',
        specialEdition: Boolean(data.specialEdition),
        favorite: fd.get('favorite') === 'on',
        autographed: fd.get('autographed') === 'on',
        rating: currentRating,
        loanedTo: status === 'loaned' ? fd.get('loanedTo') : '',
        loanedDate: status === 'loaned' ? fd.get('loanedDate') : '',
        borrowedFrom: selectedFormats.includes('borrowed') ? fd.get('borrowedFrom') : '',
        wishlistPriority: fd.get('wishlistPriority'),
        wishlistDesiredFormat: fd.get('wishlistDesiredFormat'),
        somedayPriority: fd.get('somedayPriority') || data.somedayPriority || 'someday',
        forDeclutter: Boolean(data.forDeclutter),
        declutterType: data.declutterType || 'sale',
        declutterPrice: data.declutterPrice,
        declutterReservedTrade: Boolean(data.declutterReservedTrade),
        notes: fd.get('notes')
      });

      actions.saveBook(payload, isEdit, [], []);
      actions.closeModal();
    });
  }

  return { renderDetail, renderForm };
})();
