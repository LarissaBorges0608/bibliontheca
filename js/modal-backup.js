/* ============================================================
   ÍNDICE — Modal "Backup & Dados" (Persistência Local + Exportar/Importar JSON)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ModalBackup = (function () {
  const { icon } = window.LibApp.Icons;
  const M = window.LibApp.Models;
  const Storage = window.LibApp.Storage;

  function formatDateTimePT(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} às ${hh}:${min}`;
  }

  function render(dialogEl, state, actions) {
    const status = Storage.getBackupStatus();
    const owned = state.books.filter(M.isOwned);
    const physCount = owned.filter(M.isPhysicalBook).length;
    const digCount = owned.filter(M.isDigitalAudioBook).length;
    const readCount = owned.filter(b => b.status === 'read').length;
    const authorsCount = M.getRegisteredAuthors(state.books, state.authorsMeta).length;
    const goalsCount = (state.goals || []).length;
    const historyYears = Object.keys((state.challenges && state.challenges.yearlyData) || {}).length;
    const doneBankCount = Object.values((state.challengeBank && state.challengeBank.progress) || {}).filter(p => p && p.completed).length;

    let pendingImport = null;

    const lastSavedText = formatDateTimePT(status.lastSavedAt) || 'Sincronizado agora';
    const lastExportText = formatDateTimePT(status.lastExportedAt);
    const Supa = window.LibApp.SupabaseSync;
    const supaConfigured = Supa && Supa.isConfigured();
    const supaUser = supaConfigured ? Supa.getUser() : null;
    const cloudMeta = supaConfigured ? Supa.loadCloudMeta() : {};
    const lastCloudText = formatDateTimePT(cloudMeta.lastCloudSyncAt);

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('database', 13)} Backup & Dados</span>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <h2 style="font-size:1.4rem;margin-bottom:4px">Backup & Sincronização</h2>
        <p class="text-secondary" style="margin:0 0 16px;font-size:0.86rem">
          Seus livros, resenhas, metas anuais, histórico de anos anteriores e bingo são salvos automaticamente no navegador. Você também pode sincronizar na nuvem via Supabase ou exportar um backup em JSON.
        </p>

        <!-- 1. Status de Salvamento Local -->
        <div class="backup-status-card">
          <div class="backup-status-head">
            <div style="display:flex;align-items:center;gap:9px">
              <span class="backup-shield-icon">${icon('shieldCheck', 18)}</span>
              <div>
                <div style="font-weight:700;font-size:0.9rem">Salvamento Local Automático Ativo</div>
                <div class="table-meta">Último salvamento local: <strong>${M.escapeHtml(lastSavedText)}</strong></div>
              </div>
            </div>
            <span class="badge badge-read">Protegido</span>
          </div>

          <div class="backup-summary-pills">
            <span class="split-pill">${physCount} físicos</span>
            <span class="split-pill">${digCount} digitais</span>
            <span class="split-pill">${readCount} lidos</span>
            <span class="split-pill">${authorsCount} autores</span>
            <span class="split-pill">${goalsCount} metas</span>
            <span class="split-pill">${doneBankCount} desafios</span>
            ${historyYears > 0 ? `<span class="split-pill">${historyYears} ${historyYears === 1 ? 'ciclo anual' : 'ciclos anuais'}</span>` : ''}
          </div>
        </div>

        <!-- 2. Sincronização em Nuvem (Supabase) -->
        ${supaConfigured ? `
          <div class="backup-status-card" id="supabase-sync-card">
            <div class="backup-status-head" style="margin-bottom:8px">
              <div style="display:flex;align-items:center;gap:9px">
                <span class="backup-shield-icon">${icon('globe', 17)}</span>
                <div>
                  <div style="font-weight:700;font-size:0.9rem">Nuvem Supabase</div>
                  <div class="table-meta">
                    ${supaUser
                      ? `Conectado como <strong>${M.escapeHtml(supaUser.email)}</strong>${lastCloudText ? ` • Última sinc.: ${M.escapeHtml(lastCloudText)}` : ''}`
                      : 'Entre ou crie uma conta para sincronizar automaticamente entre dispositivos'}
                  </div>
                </div>
              </div>
              <span class="badge ${supaUser ? 'badge-read' : ''}" style="${supaUser ? '' : 'background:var(--accent-soft);color:var(--accent)'}">
                ${supaUser ? 'Conectado' : 'Configurado'}
              </span>
            </div>

            ${supaUser ? `
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
                <button type="button" class="btn btn-primary btn-sm" id="btn-supa-push">${icon('upload', 14)} Salvar na Nuvem</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-supa-pull">${icon('download', 14)} Baixar da Nuvem</button>
                <button type="button" class="btn btn-ghost btn-sm" id="btn-supa-signout">Sair</button>
              </div>
            ` : `
              <div class="supa-auth-grid">
                <input type="email" class="form-input" id="supa-email" placeholder="Seu e-mail" autocomplete="email" />
                <input type="password" class="form-input" id="supa-password" placeholder="Senha (mín. 6 caracteres)" autocomplete="current-password" />
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:9px">
                <button type="button" class="btn btn-primary btn-sm" id="btn-supa-signin">Entrar</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-supa-signup">Criar conta</button>
              </div>
            `}
            <div id="supa-feedback" class="table-meta" style="margin-top:8px"></div>
          </div>
        ` : ''}

        <!-- 3. Indicador de Último Backup Exportado -->
        <div class="backup-reminder-box ${status.needsBackupReminder ? 'is-warning' : ''}">
          <div style="display:flex;align-items:center;gap:8px">
            ${icon(status.needsBackupReminder ? 'alertTriangle' : 'clock', 15)}
            <div>
              <div style="font-weight:600;font-size:0.85rem">
                ${lastExportText
                  ? `Último backup exportado: <span style="color:var(--accent)">${M.escapeHtml(lastExportText)}</span>`
                  : 'Nenhum backup em arquivo exportado ainda'}
              </div>
              <div class="table-meta" style="margin-top:2px">
                ${status.needsBackupReminder
                  ? `Você fez ${status.changesSinceBackup} alteração(ões) desde o último backup. Recomendamos exportar uma cópia atualizada.`
                  : (status.changesSinceBackup > 0
                    ? `${status.changesSinceBackup} alteração(ões) desde o último arquivo exportado.`
                    : 'Seu último arquivo exportado está em dia com a biblioteca.')}
              </div>
            </div>
          </div>
        </div>

        <!-- 4. Exportar & Importar JSON -->
        <div class="backup-actions-grid">
          <div class="backup-action-box">
            <div class="backup-action-title">${icon('download', 16)} Exportar Backup (.json)</div>
            <p class="table-meta" style="margin:0 0 12px;line-height:1.45">
              Baixa um arquivo completo e datado (<code>${M.escapeHtml(Storage.formatBackupFilename())}</code>) para salvar no Google Drive, enviar por e-mail ou guardar no PC/celular.
            </p>
            <button type="button" class="btn btn-primary" id="btn-export-full-backup" style="width:100%;justify-content:center">
              ${icon('download', 15)} Exportar Backup (.json)
            </button>
          </div>

          <div class="backup-action-box">
            <div class="backup-action-title">${icon('upload', 16)} Importar Backup (.json)</div>
            <p class="table-meta" style="margin:0 0 12px;line-height:1.45">
              Restaura toda a sua estante física e digital, resenhas, metas, bingo e histórico em qualquer computador ou celular.
            </p>
            <input type="file" id="input-import-full-backup" accept=".json,application/json" style="display:none" />
            <button type="button" class="btn btn-secondary" id="btn-trigger-import-backup" style="width:100%;justify-content:center">
              ${icon('upload', 15)} Importar Backup (.json)
            </button>
          </div>
        </div>

        <!-- Prévia antes de confirmar a restauração -->
        <div id="backup-import-preview" class="backup-import-preview hidden"></div>
      </div>

      <div class="modal-footer">
        <span class="table-meta">Salvamento local + Supabase + Backup JSON</span>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-backup-close-footer">Fechar</button>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-backup-close-footer').addEventListener('click', actions.closeModal);

    // Bindings Supabase Cloud Sync
    if (supaConfigured) {
      const fbEl = dialogEl.querySelector('#supa-feedback');
      function showSupaMessage(msg, isErr, showSqlBtn) {
        if (!fbEl) return;
        fbEl.style.color = isErr ? 'var(--danger)' : 'var(--accent)';
        fbEl.innerHTML = `<span>${M.escapeHtml(msg)}</span>${showSqlBtn ? ` <button type="button" class="btn btn-secondary btn-xs" id="btn-copy-supa-sql" style="margin-left:6px">Copiar SQL da tabela</button>` : ''}`;
        const copyBtn = fbEl.querySelector('#btn-copy-supa-sql');
        if (copyBtn) {
          copyBtn.addEventListener('click', () => {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(Supa.SCHEMA_SQL);
              actions.showToast('SQL copiado! Cole no SQL Editor do Supabase e clique em Run.');
            }
          });
        }
      }

      const btnSignIn = dialogEl.querySelector('#btn-supa-signin');
      const btnSignUp = dialogEl.querySelector('#btn-supa-signup');
      const btnSignOut = dialogEl.querySelector('#btn-supa-signout');
      const btnPush = dialogEl.querySelector('#btn-supa-push');
      const btnPull = dialogEl.querySelector('#btn-supa-pull');

      if (btnSignIn) {
        btnSignIn.addEventListener('click', async () => {
          const email = (dialogEl.querySelector('#supa-email').value || '').trim();
          const pass = dialogEl.querySelector('#supa-password').value || '';
          if (!email || pass.length < 6) {
            showSupaMessage('Informe um e-mail válido e senha com pelo menos 6 caracteres.', true, false);
            return;
          }
          showSupaMessage('Conectando...', false, false);
          const res = await Supa.signIn(email, pass);
          if (!res.ok) {
            showSupaMessage(res.error || 'Erro ao entrar.', true, false);
            return;
          }
          actions.showToast('Conectado ao Supabase!');
          render(dialogEl, state, actions);
        });
      }

      if (btnSignUp) {
        btnSignUp.addEventListener('click', async () => {
          const email = (dialogEl.querySelector('#supa-email').value || '').trim();
          const pass = dialogEl.querySelector('#supa-password').value || '';
          if (!email || pass.length < 6) {
            showSupaMessage('Informe um e-mail válido e senha com pelo menos 6 caracteres.', true, false);
            return;
          }
          showSupaMessage('Criando conta...', false, false);
          const res = await Supa.signUp(email, pass);
          if (!res.ok) {
            showSupaMessage(res.error || 'Erro ao criar conta.', true, false);
            return;
          }
          if (res.needsEmailConfirm) {
            showSupaMessage('Conta criada! Verifique seu e-mail para confirmar e depois clique em Entrar.', false, false);
          } else {
            actions.showToast('Conta criada e conectada ao Supabase!');
            render(dialogEl, state, actions);
          }
        });
      }

      if (btnSignOut) {
        btnSignOut.addEventListener('click', async () => {
          await Supa.signOut();
          actions.showToast('Sessão encerrada.');
          render(dialogEl, state, actions);
        });
      }

      if (btnPush) {
        btnPush.addEventListener('click', async () => {
          showSupaMessage('Enviando acervo para a nuvem...', false, false);
          const res = await Supa.pushSnapshot(Storage.buildFullSnapshot());
          if (!res.ok) {
            showSupaMessage(
              res.missingTable
                ? 'Tabela library_snapshots ainda não criada no Supabase. Rode o SQL do arquivo supabase-schema.sql no SQL Editor.'
                : (res.error || 'Erro ao enviar.'),
              true,
              Boolean(res.missingTable)
            );
            return;
          }
          actions.showToast('Biblioteca salva na nuvem Supabase!');
          render(dialogEl, state, actions);
        });
      }

      if (btnPull) {
        btnPull.addEventListener('click', async () => {
          showSupaMessage('Buscando backup na nuvem...', false, false);
          const res = await Supa.pullSnapshot();
          if (!res.ok) {
            showSupaMessage(
              res.missingTable
                ? 'Tabela library_snapshots ainda não criada no Supabase. Rode o SQL do arquivo supabase-schema.sql no SQL Editor.'
                : (res.error || 'Erro ao baixar.'),
              true,
              Boolean(res.missingTable)
            );
            return;
          }
          const parsed = Storage.parseBackupPayload(res.payload);
          if (!parsed.ok) {
            showSupaMessage(parsed.error, true, false);
            return;
          }
          if (window.confirm(`Restaurar ${parsed.summary.booksCount} livro(s) da nuvem Supabase? Isso substituirá os dados locais deste navegador.`)) {
            actions.importFullBackup(parsed.payload);
            actions.closeModal();
          }
        });
      }
    }

    dialogEl.querySelector('#btn-export-full-backup').addEventListener('click', () => {
      actions.exportFullBackup();
      render(dialogEl, state, actions);
    });

    const fileInput = dialogEl.querySelector('#input-import-full-backup');
    const previewEl = dialogEl.querySelector('#backup-import-preview');

    dialogEl.querySelector('#btn-trigger-import-backup').addEventListener('click', () => {
      fileInput.value = '';
      fileInput.click();
    });

    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = Storage.parseBackupPayload(String(reader.result || ''));
        if (!res.ok) {
          pendingImport = null;
          previewEl.classList.remove('hidden');
          previewEl.innerHTML = `
            <div style="display:flex;align-items:center;gap:8px;color:var(--danger);font-weight:600;font-size:0.86rem">
              ${icon('alertTriangle', 15)} <span>${M.escapeHtml(res.error)}</span>
            </div>
          `;
          return;
        }

        pendingImport = res.payload;
        const s = res.summary;
        const dateTxt = formatDateTimePT(s.exportedAt);
        previewEl.classList.remove('hidden');
        previewEl.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
            <strong style="font-size:0.88rem;color:var(--accent)">Arquivo pronto para restaurar: ${M.escapeHtml(file.name)}</strong>
            ${dateTxt ? `<span class="table-meta">Gerado em ${M.escapeHtml(dateTxt)}</span>` : ''}
          </div>
          <div class="backup-summary-pills" style="margin-bottom:12px">
            <span class="split-pill">${s.booksCount} livros</span>
            <span class="split-pill">${s.readCount} lidos</span>
            <span class="split-pill">${s.authorsCount} autores</span>
            <span class="split-pill">${s.goalsCount} metas</span>
            ${s.yearsCount > 0 ? `<span class="split-pill">${s.yearsCount} ciclos anuais</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <span class="table-meta">Esta ação substituirá os dados atuais deste navegador pelo backup selecionado.</span>
            <div style="display:flex;gap:8px">
              <button type="button" class="btn btn-secondary btn-xs" id="btn-cancel-import-backup">Cancelar</button>
              <button type="button" class="btn btn-primary btn-xs" id="btn-confirm-import-backup">${icon('check', 13)} Confirmar Restauração</button>
            </div>
          </div>
        `;

        previewEl.querySelector('#btn-cancel-import-backup').addEventListener('click', () => {
          pendingImport = null;
          previewEl.classList.add('hidden');
          previewEl.innerHTML = '';
        });

        previewEl.querySelector('#btn-confirm-import-backup').addEventListener('click', () => {
          if (!pendingImport) return;
          actions.importFullBackup(pendingImport);
          actions.closeModal();
        });
      };
      reader.readAsText(file, 'utf-8');
    });
  }

  return { render, formatDateTimePT };
})();
