/* ============================================================
   ÍNDICE — Modal de Importação do Goodreads & Skoob
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ModalImportExternal = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;
  const Importer = window.LibApp.GoodreadsSkoobImport;

  function render(dialogEl, state, actions, initialSource) {
    let selectedSource = initialSource || 'auto'; // 'auto' | 'goodreads' | 'skoob'
    let toReadStatus = 'wishlist'; // 'wishlist' | 'unread'
    let defaultFormat = 'physical';
    let duplicatePolicy = 'skip'; // 'skip' | 'merge'
    let loadedFileName = '';
    let loadedRawText = '';
    let parseResult = null;
    let classified = null;

    function recompute() {
      if (!loadedRawText) {
        parseResult = null;
        classified = null;
        return;
      }
      parseResult = Importer.parseFileContent(loadedRawText, loadedFileName, {
        source: selectedSource,
        toReadStatus,
        defaultFormat
      });
      if (parseResult.ok) {
        classified = Importer.classifyDuplicates(parseResult.books, state.books);
      } else {
        classified = null;
      }
    }

    function paint() {
      recompute();

      const freshCount = classified ? classified.freshBooks.length : 0;
      const dupCount = classified ? classified.duplicatePairs.length : 0;
      const totalDetected = parseResult && parseResult.ok ? parseResult.books.length : 0;
      const readCount = parseResult && parseResult.ok ? parseResult.books.filter(b => b.status === 'read').length : 0;
      const wishCount = parseResult && parseResult.ok ? parseResult.books.filter(b => b.status === 'wishlist').length : 0;
      const favCount = parseResult && parseResult.ok ? parseResult.books.filter(b => b.favorite).length : 0;
      const actionCount = duplicatePolicy === 'merge' ? (freshCount + dupCount) : freshCount;

      const guideText = selectedSource === 'goodreads'
        ? 'No Goodreads: acesse <strong>Meus Livros → Importar e Exportar → Exportar Biblioteca</strong> e envie o arquivo <code>goodreads_library_export.csv</code>.'
        : (selectedSource === 'skoob'
          ? 'No Skoob: envie o arquivo <code>.csv</code> ou <code>.json</code> exportado da sua estante (por extensão de exportação do Skoob ou planilha com colunas Título, Autor, Estante e Nota).'
          : (selectedSource === 'estante'
            ? 'No app <strong>Estante</strong> (por <a href="https://github.com/jCarlos-netdev/Estante" target="_blank" rel="noopener" style="color:var(--accent)">José Carlos</a>, Licença MIT): acesse <strong>Configurações → Backup → Exportar JSON</strong> e selecione o arquivo gerado.'
            : 'Envie o arquivo <code>.csv</code> do <strong>Goodreads</strong>, <code>.csv</code> / <code>.json</code> do <strong>Skoob</strong> ou o backup <code>.json</code> do app <strong>Estante</strong> — o formato é identificado automaticamente.'));

      dialogEl.innerHTML = `
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:8px">
            <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('upload', 13)} Importar Biblioteca</span>
          </div>
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
        </div>

        <div class="modal-body">
          <h2 style="font-size:1.4rem;margin-bottom:4px">Importar do Goodreads, Skoob ou Estante</h2>
          <p class="text-secondary" style="margin:0 0 14px;font-size:0.86rem">
            Traga seus livros lidos, estante, avaliações, datas de leitura, formatos, capas, resenhas e lista de desejos em poucos segundos.
          </p>

          <!-- Seletor de Origem -->
          <div class="segmented-group" role="group" aria-label="Plataforma de origem" style="margin-bottom:12px">
            <button type="button" class="seg-btn ${selectedSource === 'auto' ? 'active' : ''}" data-ext-src="auto">Detectar automático</button>
            <button type="button" class="seg-btn ${selectedSource === 'estante' ? 'active' : ''}" data-ext-src="estante">Estante (.json)</button>
            <button type="button" class="seg-btn ${selectedSource === 'goodreads' ? 'active' : ''}" data-ext-src="goodreads">Goodreads (.csv)</button>
            <button type="button" class="seg-btn ${selectedSource === 'skoob' ? 'active' : ''}" data-ext-src="skoob">Skoob (.csv / .json)</button>
          </div>

          <div class="ext-import-guide">
            ${icon('info', 15)}
            <span>${guideText}</span>
          </div>

          <!-- Opções de Mapeamento -->
          <div class="ext-import-options-grid">
            <div class="form-group" style="margin:0">
              <label class="form-label" for="ext-opt-toread">Livros em "Quero Ler / To-Read"</label>
              <select class="form-select" id="ext-opt-toread">
                <option value="wishlist" ${toReadStatus === 'wishlist' ? 'selected' : ''}>Enviar para Lista de Desejos (Wishlist)</option>
                <option value="someday" ${toReadStatus === 'someday' ? 'selected' : ''}>Enviar para Quero Ler (em algum momento)</option>
                <option value="unread" ${toReadStatus === 'unread' ? 'selected' : ''}>Enviar para Estante (Não lido)</option>
              </select>
            </div>

            <div class="form-group" style="margin:0">
              <label class="form-label" for="ext-opt-fmt">Formato padrão (se ausente)</label>
              <select class="form-select" id="ext-opt-fmt">
                <option value="physical" ${defaultFormat === 'physical' ? 'selected' : ''}>Físico</option>
                <option value="ebook" ${defaultFormat === 'ebook' ? 'selected' : ''}>eBook</option>
                <option value="audiobook" ${defaultFormat === 'audiobook' ? 'selected' : ''}>Audiolivro</option>
              </select>
            </div>

            <div class="form-group" style="margin:0">
              <label class="form-label" for="ext-opt-dup">Se o livro já existir</label>
              <select class="form-select" id="ext-opt-dup">
                <option value="skip" ${duplicatePolicy === 'skip' ? 'selected' : ''}>Ignorar duplicados</option>
                <option value="merge" ${duplicatePolicy === 'merge' ? 'selected' : ''}>Mesclar nota, status e capa</option>
              </select>
            </div>
          </div>

          <!-- Área de Seleção do Arquivo -->
          <div class="ext-dropzone" id="ext-dropzone">
            <input type="file" id="inp-ext-library-file" accept=".csv,.json,.tsv,.txt,text/csv,application/json" style="display:none" />
            <div class="ext-dropzone-icon">${icon('upload', 22)}</div>
            <div style="font-weight:700;font-size:0.92rem">
              ${loadedFileName ? M.escapeHtml(loadedFileName) : 'Selecione o arquivo exportado (.csv ou .json)'}
            </div>
            <div class="table-meta" style="margin-top:2px">
              ${loadedFileName ? 'Clique para trocar de arquivo' : 'Compatível com Estante JSON, Goodreads CSV e Skoob CSV / JSON'}
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-pick-ext-file" style="margin-top:10px">
              ${icon('folder', 14)} ${loadedFileName ? 'Escolher outro arquivo' : 'Escolher arquivo'}
            </button>
          </div>

          <!-- Resultado / Prévia -->
          ${parseResult && !parseResult.ok ? `
            <div class="backup-reminder-box is-warning" style="margin-top:14px;margin-bottom:0;color:var(--danger);border-color:var(--danger)">
              <div style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:0.86rem">
                ${icon('alertTriangle', 15)} <span>${M.escapeHtml(parseResult.error)}</span>
              </div>
            </div>
          ` : ''}

          ${parseResult && parseResult.ok && classified ? `
            <div class="ext-preview-box">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
                <span class="badge" style="background:var(--accent-soft);color:var(--accent)">
                  ${icon('checkCircle', 12)} Detectado: ${M.escapeHtml(parseResult.sourceLabel)}
                </span>
                <span class="table-meta">${totalDetected} ${totalDetected === 1 ? 'livro encontrado' : 'livros encontrados'}</span>
              </div>

              <div class="backup-summary-pills" style="margin-bottom:12px">
                <span class="split-pill"><strong>${freshCount}</strong> novos</span>
                <span class="split-pill"><strong>${readCount}</strong> lidos</span>
                <span class="split-pill"><strong>${wishCount}</strong> lista de desejos</span>
                ${favCount > 0 ? `<span class="split-pill"><strong>${favCount}</strong> favoritos</span>` : ''}
                ${dupCount > 0 ? `<span class="split-pill">${dupCount} já no acervo</span>` : ''}
              </div>

              <div class="ext-preview-list" aria-label="Prévia dos livros">
                ${parseResult.books.slice(0, 12).map(b => {
                  const st = M.getStatusMeta(b.status);
                  const isDup = classified.duplicatePairs.some(p => p.imported.id === b.id);
                  return `
                    <div class="ext-preview-row ${isDup ? 'is-dup' : ''}">
                      <div style="min-width:0;flex:1">
                        <div class="ext-preview-title">${M.escapeHtml(b.title)}</div>
                        <div class="table-meta">
                          ${M.escapeHtml(b.author)}${b.pages ? ` • ${b.pages} págs.` : ''}${b.rating ? ` • ${b.rating}★` : ''}${b.readDate ? ` • ${M.formatDateBR(b.readDate)}` : ''}
                        </div>
                      </div>
                      <div style="display:flex;align-items:center;gap:5px;flex-shrink:0">
                        ${isDup ? `<span class="badge" style="background:var(--bg-hover);color:var(--text-muted);font-size:0.68rem">${duplicatePolicy === 'merge' ? 'Mesclar' : 'Duplicado'}</span>` : ''}
                        <span class="badge badge-${b.status}" style="font-size:0.68rem">${st.shortLabel}</span>
                      </div>
                    </div>
                  `;
                }).join('')}
                ${parseResult.books.length > 12 ? `
                  <div class="table-meta" style="text-align:center;padding:6px">
                    + ${parseResult.books.length - 12} outros livros prontos para importar
                  </div>
                ` : ''}
              </div>
            </div>
          ` : ''}
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-ext-cancel">Cancelar</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-ext-confirm" ${actionCount > 0 ? '' : 'disabled'}>
            ${icon('check', 14)} ${actionCount > 0 ? `Importar ${actionCount} ${actionCount === 1 ? 'livro' : 'livros'}` : 'Importar'}
          </button>
        </div>
      `;

      dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
      dialogEl.querySelector('#btn-ext-cancel').addEventListener('click', actions.closeModal);

      dialogEl.querySelectorAll('[data-ext-src]').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedSource = btn.dataset.extSrc;
          paint();
        });
      });

      dialogEl.querySelector('#ext-opt-toread').addEventListener('change', e => {
        toReadStatus = e.target.value;
        paint();
      });
      dialogEl.querySelector('#ext-opt-fmt').addEventListener('change', e => {
        defaultFormat = e.target.value;
        paint();
      });
      dialogEl.querySelector('#ext-opt-dup').addEventListener('change', e => {
        duplicatePolicy = e.target.value;
        paint();
      });

      const fileInput = dialogEl.querySelector('#inp-ext-library-file');
      const dropzone = dialogEl.querySelector('#ext-dropzone');
      const openFilePicker = () => {
        fileInput.value = '';
        fileInput.click();
      };
      dialogEl.querySelector('#btn-pick-ext-file').addEventListener('click', e => {
        e.stopPropagation();
        openFilePicker();
      });
      dropzone.addEventListener('click', openFilePicker);
      dropzone.addEventListener('dragover', e => {
        e.preventDefault();
        dropzone.classList.add('drag-active');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-active'));
      dropzone.addEventListener('drop', e => {
        e.preventDefault();
        dropzone.classList.remove('drag-active');
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) readSelectedFile(file);
      });

      fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        if (file) readSelectedFile(file);
      });

      const confirmBtn = dialogEl.querySelector('#btn-ext-confirm');
      if (confirmBtn) {
        confirmBtn.addEventListener('click', () => {
          if (!classified || actionCount <= 0) return;
          actions.applyExternalImport({
            freshBooks: classified.freshBooks,
            duplicatePairs: duplicatePolicy === 'merge' ? classified.duplicatePairs : [],
            sourceLabel: parseResult ? parseResult.sourceLabel : 'Importação'
          });
          actions.closeModal();
        });
      }
    }

    function readSelectedFile(file) {
      loadedFileName = file.name || 'arquivo';
      const reader = new FileReader();
      reader.onload = () => {
        loadedRawText = Importer.decodeFileBytes(reader.result);
        paint();
      };
      reader.readAsArrayBuffer(file);
    }

    paint();
  }

  return { render };
})();
