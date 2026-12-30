/* ============================================================
   ÍNDICE — Modal "Conta, Nuvem & Backup" (Supabase Auth + Persistência Local + JSON)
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

  function buildEstanteKotlinSnippet(webhookUrl, tokenSample) {
    const tok = tokenSample || 'SEU_TOKEN_ESTANTE_AQUI';
    return `// Estante (Android) -> Bibliontheca Webhook (sem dependencias extras)
suspend fun syncBookToBibliontheca(bookJson: String, token: String = "${tok}") =
    kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
        val url = java.net.URL("${webhookUrl}")
        val conn = (url.openConnection() as java.net.HttpURLConnection).apply {
            requestMethod = "POST"
            doOutput = true
            connectTimeout = 10_000
            readTimeout = 10_000
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
            setRequestProperty("X-Estante-Token", token)
        }
        try {
            conn.outputStream.use { it.write(bookJson.toByteArray(Charsets.UTF_8)) }
            conn.responseCode in 200..299
        } finally {
            conn.disconnect()
        }
    }
// Chame quando status == BookStatus.READ passando BackupBook serializado em JSON (ou EstanteBackup completo).`;
  }

  function buildEstanteTsSnippet(webhookUrl, tokenSample) {
    const tok = tokenSample || 'SEU_TOKEN_ESTANTE_AQUI';
    return `// Estante (Web) -> Bibliontheca Webhook
export async function syncBookToBibliontheca(bookOrBackup: unknown, token = "${tok}") {
  const res = await fetch("${webhookUrl}", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Estante-Token": token
    },
    body: JSON.stringify(bookOrBackup)
  });
  return res.ok ? res.json() : null;
}
// Chame ao marcar book.status === "READ" enviando o objeto BackupBook (ou EstanteBackup completo).`;
  }

  function copyToClipboard(text, onOk, onErr) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onOk).catch(() => {
        fallbackCopy(text, onOk, onErr);
      });
    } else {
      fallbackCopy(text, onOk, onErr);
    }
  }

  function fallbackCopy(text, onOk, onErr) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      if (onOk) onOk();
    } catch {
      if (onErr) onErr();
    }
  }

  function render(dialogEl, state, actions, uiOpts) {
    const opts = uiOpts || {};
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
    let snippetLang = opts.estanteSnippetLang || 'kotlin';

    const lastSavedText = formatDateTimePT(status.lastSavedAt) || 'Sincronizado agora';
    const lastExportText = formatDateTimePT(status.lastExportedAt);
    const Supa = window.LibApp.SupabaseSync;
    const supaConfigured = Supa && Supa.isConfigured();
    const supaUser = supaConfigured ? Supa.getUser() : null;
    const syncState = supaConfigured ? Supa.getSyncStatus() : { status: 'idle' };
    const cloudMeta = supaConfigured ? Supa.loadCloudMeta() : {};
    const lastCloudText = formatDateTimePT(cloudMeta.lastCloudSyncAt);
    const estanteWebhookUrl = (Supa && Supa.getEstanteWebhookUrl)
      ? Supa.getEstanteWebhookUrl()
      : 'https://yjofvtnesngcjnexyjzp.supabase.co/functions/v1/sync-estante';
    const newEstanteToken = opts.newEstanteToken || '';

    dialogEl.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${icon('database', 13)} Conta, Nuvem & Backup</span>
        </div>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Fechar">${icon('x', 18)}</button>
      </div>

      <div class="modal-body">
        <h2 style="font-size:1.4rem;margin-bottom:4px">Sincronização & Backup</h2>
        <p class="text-secondary" style="margin:0 0 16px;font-size:0.86rem">
          Entre com seu e-mail para salvar automaticamente sua biblioteca na nuvem Supabase entre celular e computador, ou faça backup local em arquivo JSON.
        </p>

        <!-- 1. Conta & Sincronização em Nuvem (Supabase Auth por E-mail) -->
        ${supaConfigured ? `
          <div class="backup-status-card" id="supabase-sync-card" style="border-color:${supaUser ? 'rgba(197, 160, 89, 0.5)' : 'var(--border)'}">
            <div class="backup-status-head" style="margin-bottom:10px">
              <div style="display:flex;align-items:center;gap:9px">
                <span class="backup-shield-icon">${icon('globe', 17)}</span>
                <div>
                  <div style="font-weight:700;font-size:0.92rem">Conta na Nuvem (Supabase)</div>
                  <div class="table-meta">
                    ${supaUser
                      ? `Conectado como <strong>${M.escapeHtml(supaUser.email)}</strong>${lastCloudText ? ` • Última sinc.: ${M.escapeHtml(lastCloudText)}` : ''}`
                      : 'Autenticação por e-mail para salvar e sincronizar toda a sua biblioteca'}
                  </div>
                </div>
              </div>
              <span class="badge ${supaUser ? 'badge-read' : ''}" style="${supaUser ? '' : 'background:var(--accent-soft);color:var(--accent)'}">
                ${supaUser ? (syncState.status === 'syncing' ? 'Sincronizando...' : 'Conectado') : 'Pronto para entrar'}
              </span>
            </div>

            ${supaUser ? `
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
                <button type="button" class="btn btn-primary btn-sm" id="btn-supa-push">${icon('upload', 14)} Salvar na Nuvem</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-supa-pull">${icon('download', 14)} Baixar da Nuvem</button>
                <button type="button" class="btn btn-ghost btn-sm" id="btn-supa-signout">Sair</button>
              </div>
              <div class="table-meta" style="margin-top:8px">
                Sincronização automática ativa: qualquer livro, resenha ou desafio alterado é salvo na sua conta automaticamente.
              </div>
            ` : `
              <form id="supa-auth-form" novalidate>
                <div class="supa-auth-grid">
                  <input type="email" class="form-input" id="supa-email" placeholder="Seu e-mail" autocomplete="email" required />
                  <input type="password" class="form-input" id="supa-password" placeholder="Senha (mín. 6 caracteres)" autocomplete="current-password" required />
                </div>
                <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-top:10px">
                  <div style="display:flex;flex-wrap:wrap;gap:8px">
                    <button type="submit" class="btn btn-primary btn-sm" id="btn-supa-signin">Entrar com E-mail</button>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-supa-signup">Criar Conta</button>
                  </div>
                  <button type="button" class="btn btn-ghost btn-xs" id="btn-supa-forgot" style="font-size:0.76rem">Esqueci minha senha</button>
                </div>
              </form>
            `}

            ${opts.conflict ? `
              <div class="backup-import-preview" style="margin-top:12px">
                <strong style="display:block;font-size:0.86rem;color:var(--accent);margin-bottom:4px">
                  Dados encontrados na nuvem e neste aparelho
                </strong>
                <p class="table-meta" style="margin:0 0 10px">
                  A nuvem possui <strong>${opts.conflict.cloudCount} livro(s)</strong>${opts.conflict.cloudDate ? ` (atualizado em ${M.escapeHtml(opts.conflict.cloudDate)})` : ''} e este aparelho possui <strong>${state.books.length} livro(s)</strong>. Qual versão deseja manter?
                </p>
                <div style="display:flex;flex-wrap:wrap;gap:8px">
                  <button type="button" class="btn btn-primary btn-xs" id="btn-conflict-use-cloud">${icon('download', 13)} Usar dados da Nuvem</button>
                  <button type="button" class="btn btn-secondary btn-xs" id="btn-conflict-use-local">${icon('upload', 13)} Enviar deste aparelho</button>
                </div>
              </div>
            ` : ''}

            <div id="supa-feedback" class="table-meta" style="margin-top:8px"></div>
          </div>
        ` : ''}

        <!-- 2. Status de Salvamento Local -->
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

        <!-- 3. Indicador de Último Backup Exportado -->
        <div class="backup-reminder-box ${status.needsBackupReminder ? 'is-warning' : ''}">
          <div style="display:flex;align-items:center;gap:8px">
            ${icon(status.needsBackupReminder ? 'alertTriangle' : 'clock', 15)}
            <div>
              <div style="font-weight:600;font-size:0.85rem">
                ${lastExportText
                  ? `Último backup em arquivo: <span style="color:var(--accent)">${M.escapeHtml(lastExportText)}</span>`
                  : 'Nenhum backup em arquivo exportado ainda'}
              </div>
              <div class="table-meta" style="margin-top:2px">
                ${status.needsBackupReminder
                  ? `Você fez ${status.changesSinceBackup} alteração(ões) desde o último arquivo exportado.`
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
              Baixa uma cópia completa datada (<code>${M.escapeHtml(Storage.formatBackupFilename())}</code>) para guardar no Google Drive, e-mail ou celular.
            </p>
            <button type="button" class="btn btn-primary" id="btn-export-full-backup" style="width:100%;justify-content:center">
              ${icon('download', 15)} Exportar Backup (.json)
            </button>
          </div>

          <div class="backup-action-box">
            <div class="backup-action-title">${icon('upload', 16)} Importar Backup (.json)</div>
            <p class="table-meta" style="margin:0 0 12px;line-height:1.45">
              Restaura toda a sua estante física e digital, resenhas, metas, bingo e histórico a partir de um arquivo salvo.
            </p>
            <input type="file" id="input-import-full-backup" accept=".json,application/json" style="display:none" />
            <button type="button" class="btn btn-secondary" id="btn-trigger-import-backup" style="width:100%;justify-content:center">
              ${icon('upload', 15)} Importar Backup (.json)
            </button>
          </div>
        </div>

        <!-- 5. Sincronização Automática com o App Estante (jCarlos-netdev/Estante — Licença MIT) -->
        <div class="backup-status-card" id="estante-sync-card" style="margin-top:14px;margin-bottom:0;border-color:rgba(197, 160, 89, 0.38)">
          <div class="backup-status-head" style="margin-bottom:10px">
            <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1">
              <span class="backup-shield-icon">${icon('link', 17)}</span>
              <div>
                <div style="font-weight:700;font-size:0.92rem">Sincronização com o App Estante</div>
                <div class="table-meta">Receba livros concluídos (nota, data, formato e capa) automaticamente ou via backup JSON.</div>
              </div>
            </div>
            <span class="badge" style="background:var(--accent-soft);color:var(--accent)">Auto-Sync</span>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-open-estante-json-import">
              ${icon('upload', 14)} Importar Backup (.json) do Estante
            </button>
            ${supaUser ? `
              <button type="button" class="btn btn-primary btn-sm" id="btn-estante-gen-token">
                ${icon('lock', 14)} Gerar Token Pessoal
              </button>
            ` : ''}
          </div>

          <div style="margin-bottom:10px">
            <label class="form-label" for="inp-estante-webhook-url" style="font-size:0.76rem;margin-bottom:4px">Endpoint Webhook do Bibliontheca</label>
            <div style="display:flex;gap:6px;align-items:center">
              <input type="text" class="form-input" id="inp-estante-webhook-url" value="${M.escapeHtml(estanteWebhookUrl)}" readonly style="font-family:monospace;font-size:0.76rem;flex:1" />
              <button type="button" class="btn btn-secondary btn-xs" id="btn-estante-copy-url" style="white-space:nowrap">
                ${icon('copy', 13)} Copiar URL
              </button>
            </div>
          </div>

          ${newEstanteToken ? `
            <div class="backup-import-preview" id="estante-new-token-box" style="margin-bottom:10px;border-color:var(--accent)">
              <div style="font-weight:700;font-size:0.82rem;color:var(--accent);margin-bottom:4px">
                Token pessoal gerado — copie agora
              </div>
              <div class="table-meta" style="margin-bottom:8px">
                Por segurança, este token completo é exibido apenas uma vez. Guarde ou cole nas configurações do Estante.
              </div>
              <div style="display:flex;gap:6px;align-items:center">
                <input type="text" class="form-input" id="inp-estante-new-token" value="${M.escapeHtml(newEstanteToken)}" readonly style="font-family:monospace;font-size:0.75rem;flex:1" />
                <button type="button" class="btn btn-primary btn-xs" id="btn-estante-copy-token" style="white-space:nowrap">
                  ${icon('copy', 13)} Copiar Token
                </button>
              </div>
            </div>
          ` : ''}

          ${supaUser ? `
            <div id="estante-tokens-list" style="margin-bottom:10px">
              <div class="table-meta">Carregando tokens ativos...</div>
            </div>
          ` : `
            <div class="table-meta" style="margin-bottom:10px">
              Entre na sua conta Supabase acima para gerar seu token pessoal e receber automaticamente os livros marcados como lidos no Estante.
            </div>
          `}

          <div id="estante-sync-feedback" class="table-meta" style="margin-bottom:8px"></div>

          <details id="estante-code-details" style="margin-top:6px;border-top:1px solid var(--border);padding-top:8px">
            <summary style="cursor:pointer;font-size:0.8rem;font-weight:600;color:var(--text-secondary);user-select:none">
              Código pronto para conectar o app Estante (Android / Web)
            </summary>
            <div style="margin-top:10px">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
                <div class="segmented-group" role="group" aria-label="Linguagem do código">
                  <button type="button" class="seg-btn ${snippetLang === 'kotlin' ? 'active' : ''}" data-estante-lang="kotlin" style="padding:4px 10px;font-size:0.74rem">Kotlin (Android)</button>
                  <button type="button" class="seg-btn ${snippetLang === 'ts' ? 'active' : ''}" data-estante-lang="ts" style="padding:4px 10px;font-size:0.74rem">TypeScript (Web)</button>
                </div>
                <button type="button" class="btn btn-secondary btn-xs" id="btn-estante-copy-snippet">
                  ${icon('copy', 13)} Copiar código
                </button>
              </div>
              <pre id="estante-code-pre" style="margin:0;padding:10px;border-radius:8px;background:var(--bg-body);border:1px solid var(--border);font-size:0.72rem;line-height:1.45;overflow-x:auto;white-space:pre;color:var(--text-primary)">${M.escapeHtml(snippetLang === 'ts' ? buildEstanteTsSnippet(estanteWebhookUrl, newEstanteToken) : buildEstanteKotlinSnippet(estanteWebhookUrl, newEstanteToken))}</pre>
            </div>
          </details>

          <div class="table-meta" style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border);font-size:0.74rem;line-height:1.45">
            Compatível com <strong>Estante</strong>, criado por <strong>José Carlos</strong>
            (<a href="https://github.com/jCarlos-netdev/Estante" target="_blank" rel="noopener" style="color:var(--accent)">github.com/jCarlos-netdev/Estante</a>) — Licença MIT.
          </div>
        </div>

        <!-- 5.2 Migração do Goodreads & Skoob -->
        <div class="backup-status-card" style="margin-top:14px;margin-bottom:0">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1">
              <span class="backup-shield-icon">${icon('bookOpen', 17)}</span>
              <div>
                <div style="font-weight:700;font-size:0.9rem">Migrar do Goodreads, Skoob ou Estante</div>
                <div class="table-meta">Importe seus livros lidos, notas, datas, resenhas e desejos via CSV ou JSON.</div>
              </div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-open-goodreads-skoob-from-backup">
              ${icon('upload', 14)} Importar Arquivo
            </button>
          </div>
        </div>

        <!-- 5.5 Baixar Aplicativo (PC Windows & Android) -->
        ${(!window.IndiceDesktop && !window.AndroidBridge) ? `
          <div class="backup-status-card" style="margin-top:14px;margin-bottom:0" id="download-apps-card">
            <div style="display:flex;align-items:center;gap:9px;margin-bottom:10px">
              <span class="backup-shield-icon">${icon('download', 17)}</span>
              <div>
                <div style="font-weight:700;font-size:0.9rem">Baixar Aplicativo (PC & Android)</div>
                <div class="table-meta">Instale o Bibliontheca no computador Windows ou no celular Android.</div>
              </div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              <a class="btn btn-primary btn-sm" href="https://github.com/LarissaBorges0608/bibliontheca/releases/download/windows-latest/bibliontheca-windows-setup.exe" target="_blank" rel="noopener" style="text-decoration:none">
                ${icon('download', 14)} Windows (.exe)
              </a>
              <a class="btn btn-secondary btn-sm" href="https://github.com/LarissaBorges0608/bibliontheca/releases/download/android-latest/bibliontheca-android.apk" target="_blank" rel="noopener" style="text-decoration:none">
                ${icon('tablet', 14)} Android (.apk)
              </a>
              ${actions.canInstallPwa && actions.canInstallPwa() ? `
                <button type="button" class="btn btn-secondary btn-sm" id="btn-install-pwa-in-modal">
                  ${icon('sparkles', 14)} Instalar pelo Navegador
                </button>
              ` : ''}
            </div>
          </div>
        ` : ''}

        <!-- Prévia antes de confirmar a restauração -->
        <div id="backup-import-preview" class="backup-import-preview hidden"></div>

        <!-- 6. Zona de Perigo: Resetar Conta / Apagar Todos os Dados -->
        <div class="danger-zone-card" id="reset-account-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <div style="min-width:0;flex:1">
              <div class="danger-zone-title">${icon('alertTriangle', 15)} Resetar Conta</div>
              <div class="table-meta" style="margin-top:2px">
                Apaga permanentemente todos os livros, autores, empréstimos, metas, desafios e cartelas de Bingo.
              </div>
            </div>
            <button type="button" class="btn btn-danger btn-sm" id="btn-open-reset-confirm">
              ${icon('trash', 14)} Apagar Todos os Dados
            </button>
          </div>

          <div id="reset-confirm-panel" class="reset-confirm-panel hidden">
            <p style="margin:0 0 10px;font-size:0.84rem;color:var(--text-primary);line-height:1.45">
              <strong>Atenção:</strong> esta ação não pode ser desfeita. Todos os seus dados serão removidos deste dispositivo${supaUser ? ' e, se marcado abaixo, também da sua conta na nuvem Supabase' : ''}.
            </p>

            ${supaUser ? `
              <label style="display:flex;align-items:center;gap:8px;font-size:0.82rem;margin-bottom:10px;cursor:pointer">
                <input type="checkbox" id="chk-reset-also-cloud" checked style="accent-color:var(--danger)" />
                <span>Também apagar todos os dados salvos na nuvem Supabase (<strong>${M.escapeHtml(supaUser.email)}</strong>)</span>
              </label>
            ` : ''}

            <div style="margin-bottom:10px">
              <label class="form-label" for="inp-reset-confirm-word" style="font-size:0.8rem">
                Digite <strong style="color:var(--danger)">APAGAR</strong> para confirmar:
              </label>
              <input type="text" class="form-input" id="inp-reset-confirm-word" placeholder="APAGAR" autocomplete="off" />
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-secondary btn-xs" id="btn-reset-backup-first">
                ${icon('download', 13)} Exportar backup antes
              </button>
              <div style="display:flex;gap:8px">
                <button type="button" class="btn btn-secondary btn-xs" id="btn-reset-cancel">Cancelar</button>
                <button type="button" class="btn btn-danger btn-xs" id="btn-reset-execute" disabled>
                  ${icon('trash', 13)} Confirmar e Apagar Tudo
                </button>
              </div>
            </div>
            <div id="reset-feedback" class="table-meta" style="margin-top:8px;color:var(--danger)"></div>
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <span class="table-meta">Salvamento local + Supabase + Backup JSON</span>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-backup-close-footer">Fechar</button>
      </div>
    `;

    dialogEl.querySelector('#modal-close-btn').addEventListener('click', actions.closeModal);
    dialogEl.querySelector('#btn-backup-close-footer').addEventListener('click', actions.closeModal);

    // Bindings Supabase Cloud Sync + Auth por E-mail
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

      async function handlePostLoginSync() {
        showSupaMessage('Sincronizando sua biblioteca com a nuvem...', false, false);
        const syncRes = await Supa.syncAfterLogin(Storage.buildFullSnapshot());
        if (syncRes.status === 'missing_table') {
          render(dialogEl, state, actions);
          const newFb = dialogEl.querySelector('#supa-feedback');
          if (newFb) {
            newFb.style.color = 'var(--danger)';
            newFb.innerHTML = `<span>Conta conectada! Falta apenas executar o SQL das tabelas em <code>supabase-schema.sql</code> no Supabase SQL Editor.</span> <button type="button" class="btn btn-secondary btn-xs" id="btn-copy-supa-sql" style="margin-left:6px">Copiar SQL</button>`;
            const cp = newFb.querySelector('#btn-copy-supa-sql');
            if (cp) cp.addEventListener('click', () => {
              if (navigator.clipboard) navigator.clipboard.writeText(Supa.SCHEMA_SQL);
              actions.showToast('SQL copiado!');
            });
          }
          return;
        }
        if (syncRes.status === 'auto_restore') {
          const parsed = Storage.parseBackupPayload(syncRes.payload);
          if (parsed.ok) {
            actions.importFullBackup(parsed.payload, true);
            actions.showToast(`Biblioteca restaurada da nuvem (${parsed.summary.booksCount} livros)!`);
          }
          render(dialogEl, state, actions);
          return;
        }
        if (syncRes.status === 'uploaded_local') {
          actions.showToast('Sua biblioteca local foi enviada para a nuvem!');
          render(dialogEl, state, actions);
          return;
        }
        if (syncRes.status === 'conflict') {
          const parsed = Storage.parseBackupPayload(syncRes.cloudPayload);
          render(dialogEl, state, actions, {
            conflict: {
              cloudPayload: parsed.ok ? parsed.payload : syncRes.cloudPayload,
              cloudCount: parsed.ok ? parsed.summary.booksCount : 0,
              cloudDate: formatDateTimePT(syncRes.cloudUpdatedAt)
            }
          });
          return;
        }
        actions.showToast('Conta conectada ao Supabase!');
        render(dialogEl, state, actions);
      }

      const authForm = dialogEl.querySelector('#supa-auth-form');
      const btnSignUp = dialogEl.querySelector('#btn-supa-signup');
      const btnForgot = dialogEl.querySelector('#btn-supa-forgot');
      const btnSignOut = dialogEl.querySelector('#btn-supa-signout');
      const btnPush = dialogEl.querySelector('#btn-supa-push');
      const btnPull = dialogEl.querySelector('#btn-supa-pull');

      if (authForm) {
        authForm.addEventListener('submit', async e => {
          e.preventDefault();
          const email = (dialogEl.querySelector('#supa-email').value || '').trim();
          const pass = dialogEl.querySelector('#supa-password').value || '';
          if (!email || pass.length < 6) {
            showSupaMessage('Informe um e-mail válido e senha com pelo menos 6 caracteres.', true, false);
            return;
          }
          showSupaMessage('Entrando...', false, false);
          const res = await Supa.signIn(email, pass);
          if (!res.ok) {
            showSupaMessage(res.error || 'Erro ao entrar.', true, false);
            return;
          }
          await handlePostLoginSync();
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
            showSupaMessage('Conta criada! Abra o link de confirmação enviado no seu e-mail e depois clique em "Entrar com E-mail".', false, false);
          } else {
            await handlePostLoginSync();
          }
        });
      }

      if (btnForgot) {
        btnForgot.addEventListener('click', async () => {
          const email = (dialogEl.querySelector('#supa-email').value || '').trim();
          if (!email) {
            showSupaMessage('Digite seu e-mail acima para receber o link de redefinição de senha.', true, false);
            return;
          }
          showSupaMessage('Enviando e-mail de recuperação...', false, false);
          const res = await Supa.resetPassword(email);
          if (!res.ok) {
            showSupaMessage(res.error, true, false);
            return;
          }
          showSupaMessage('Link de redefinição de senha enviado para o seu e-mail!', false, false);
        });
      }

      if (opts.conflict) {
        const useCloudBtn = dialogEl.querySelector('#btn-conflict-use-cloud');
        const useLocalBtn = dialogEl.querySelector('#btn-conflict-use-local');
        if (useCloudBtn) {
          useCloudBtn.addEventListener('click', () => {
            actions.importFullBackup(opts.conflict.cloudPayload, true);
            actions.showToast('Dados da nuvem restaurados neste aparelho!');
            render(dialogEl, state, actions);
          });
        }
        if (useLocalBtn) {
          useLocalBtn.addEventListener('click', async () => {
            showSupaMessage('Enviando biblioteca deste aparelho...', false, false);
            const res = await Supa.pushSnapshot(Storage.buildFullSnapshot());
            if (!res.ok) {
              showSupaMessage(res.error, true, Boolean(res.missingTable));
              return;
            }
            actions.showToast('Biblioteca local enviada para a nuvem!');
            render(dialogEl, state, actions);
          });
        }
      }

      if (btnSignOut) {
        btnSignOut.addEventListener('click', async () => {
          await Supa.signOut();
          actions.showToast('Sessão encerrada. Seus dados continuam salvos localmente.');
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
                ? 'As tabelas ainda não foram criadas no Supabase. Execute o SQL de supabase-schema.sql no SQL Editor.'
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
                ? 'As tabelas ainda não foram criadas no Supabase. Execute o SQL de supabase-schema.sql no SQL Editor.'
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
            actions.importFullBackup(parsed.payload, true);
            actions.closeModal();
          }
        });
      }
    }

    const openExtBtn = dialogEl.querySelector('#btn-open-goodreads-skoob-from-backup');
    if (openExtBtn) {
      openExtBtn.addEventListener('click', () => actions.openExternalImportModal('auto'));
    }

    // Bindings: Integração App Estante
    const openEstanteJsonBtn = dialogEl.querySelector('#btn-open-estante-json-import');
    if (openEstanteJsonBtn) {
      openEstanteJsonBtn.addEventListener('click', () => actions.openExternalImportModal('estante'));
    }

    const copyEstanteUrlBtn = dialogEl.querySelector('#btn-estante-copy-url');
    if (copyEstanteUrlBtn) {
      copyEstanteUrlBtn.addEventListener('click', () => {
        copyToClipboard(
          estanteWebhookUrl,
          () => actions.showToast('URL do webhook copiada!'),
          () => actions.showToast('Não foi possível copiar automaticamente.')
        );
      });
    }

    const copyEstanteTokBtn = dialogEl.querySelector('#btn-estante-copy-token');
    if (copyEstanteTokBtn && newEstanteToken) {
      copyEstanteTokBtn.addEventListener('click', () => {
        copyToClipboard(
          newEstanteToken,
          () => actions.showToast('Token pessoal copiado!'),
          () => actions.showToast('Selecione e copie o token manualmente.')
        );
      });
    }

    const estanteFb = dialogEl.querySelector('#estante-sync-feedback');
    const codePre = dialogEl.querySelector('#estante-code-pre');
    dialogEl.querySelectorAll('[data-estante-lang]').forEach(btn => {
      btn.addEventListener('click', () => {
        snippetLang = btn.dataset.estanteLang;
        dialogEl.querySelectorAll('[data-estante-lang]').forEach(b => b.classList.toggle('active', b === btn));
        if (codePre) {
          codePre.textContent = snippetLang === 'ts'
            ? buildEstanteTsSnippet(estanteWebhookUrl, newEstanteToken)
            : buildEstanteKotlinSnippet(estanteWebhookUrl, newEstanteToken);
        }
      });
    });

    const copySnippetBtn = dialogEl.querySelector('#btn-estante-copy-snippet');
    if (copySnippetBtn) {
      copySnippetBtn.addEventListener('click', () => {
        const snippet = snippetLang === 'ts'
          ? buildEstanteTsSnippet(estanteWebhookUrl, newEstanteToken)
          : buildEstanteKotlinSnippet(estanteWebhookUrl, newEstanteToken);
        copyToClipboard(
          snippet,
          () => actions.showToast('Código de integração copiado!'),
          () => actions.showToast('Selecione e copie o código manualmente.')
        );
      });
    }

    const tokensListEl = dialogEl.querySelector('#estante-tokens-list');
    async function loadEstanteTokensUI() {
      if (!tokensListEl || !supaUser || !Supa || !Supa.listEstanteSyncTokens) return;
      const res = await Supa.listEstanteSyncTokens();
      if (!dialogEl.contains(tokensListEl)) return;
      if (!res.ok) {
        tokensListEl.innerHTML = `<div class="table-meta" style="color:var(--danger)">${M.escapeHtml(res.error || 'Erro ao carregar tokens.')}</div>`;
        return;
      }
      if (!res.tokens.length) {
        tokensListEl.innerHTML = `<div class="table-meta">Nenhum token ativo ainda. Clique em <strong>Gerar Token Pessoal</strong> para conectar o Estante.</div>`;
        return;
      }
      tokensListEl.innerHTML = `
        <div class="table-meta" style="margin-bottom:6px;font-weight:600">Tokens ativos (${res.tokens.length}):</div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${res.tokens.map(tk => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:8px;background:var(--bg-body);border:1px solid var(--border);flex-wrap:wrap">
              <div style="min-width:0;flex:1">
                <div style="font-size:0.8rem;font-weight:600">${M.escapeHtml(tk.label || 'App Estante')} <code style="font-size:0.74rem;color:var(--accent);margin-left:4px">${M.escapeHtml(tk.token_preview || 'est_...')}</code></div>
                <div class="table-meta" style="font-size:0.72rem">
                  Criado em ${M.escapeHtml(formatDateTimePT(tk.created_at) || '—')}${tk.last_used_at ? ` • Último envio: ${M.escapeHtml(formatDateTimePT(tk.last_used_at))}` : ' • Ainda não utilizado'}
                </div>
              </div>
              <button type="button" class="btn btn-ghost btn-xs" data-revoke-token-id="${M.escapeHtml(tk.id)}" style="color:var(--danger)">
                ${icon('trash', 12)} Revogar
              </button>
            </div>
          `).join('')}
        </div>
      `;
      tokensListEl.querySelectorAll('[data-revoke-token-id]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const tid = btn.dataset.revokeTokenId;
          if (!window.confirm('Revogar este token? O app Estante precisará de um novo token para sincronizar.')) return;
          btn.disabled = true;
          const rev = await Supa.revokeEstanteSyncToken(tid);
          if (!rev.ok) {
            if (estanteFb) {
              estanteFb.style.color = 'var(--danger)';
              estanteFb.textContent = rev.error || 'Erro ao revogar token.';
            }
            btn.disabled = false;
            return;
          }
          actions.showToast('Token revogado.');
          loadEstanteTokensUI();
        });
      });
    }
    if (supaUser) {
      loadEstanteTokensUI();
    }

    const genTokenBtn = dialogEl.querySelector('#btn-estante-gen-token');
    if (genTokenBtn && supaUser && Supa && Supa.generateEstanteSyncToken) {
      genTokenBtn.addEventListener('click', async () => {
        genTokenBtn.disabled = true;
        if (estanteFb) {
          estanteFb.style.color = 'var(--accent)';
          estanteFb.textContent = 'Gerando token seguro...';
        }
        const res = await Supa.generateEstanteSyncToken('App Estante');
        if (!res.ok) {
          if (estanteFb) {
            estanteFb.style.color = 'var(--danger)';
            estanteFb.textContent = res.error || 'Não foi possível gerar o token.';
          }
          genTokenBtn.disabled = false;
          return;
        }
        actions.showToast('Token pessoal do Estante gerado!');
        render(dialogEl, state, actions, { ...opts, newEstanteToken: res.token, estanteSnippetLang: snippetLang });
      });
    }

    const pwaInModalBtn = dialogEl.querySelector('#btn-install-pwa-in-modal');
    if (pwaInModalBtn && actions.triggerPwaInstall) {
      pwaInModalBtn.addEventListener('click', () => actions.triggerPwaInstall());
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

    // Bindings: Resetar Conta com confirmação por palavra ("APAGAR")
    const openResetBtn = dialogEl.querySelector('#btn-open-reset-confirm');
    const resetPanel = dialogEl.querySelector('#reset-confirm-panel');
    const resetWordInput = dialogEl.querySelector('#inp-reset-confirm-word');
    const resetExecBtn = dialogEl.querySelector('#btn-reset-execute');
    const resetCancelBtn = dialogEl.querySelector('#btn-reset-cancel');
    const resetBackupFirstBtn = dialogEl.querySelector('#btn-reset-backup-first');
    const resetFb = dialogEl.querySelector('#reset-feedback');

    if (openResetBtn && resetPanel) {
      openResetBtn.addEventListener('click', () => {
        resetPanel.classList.remove('hidden');
        openResetBtn.classList.add('hidden');
        if (resetWordInput) {
          resetWordInput.value = '';
          resetWordInput.focus();
        }
        if (resetExecBtn) resetExecBtn.disabled = true;
      });
    }

    if (resetCancelBtn && resetPanel && openResetBtn) {
      resetCancelBtn.addEventListener('click', () => {
        resetPanel.classList.add('hidden');
        openResetBtn.classList.remove('hidden');
        if (resetWordInput) resetWordInput.value = '';
        if (resetExecBtn) resetExecBtn.disabled = true;
        if (resetFb) resetFb.textContent = '';
      });
    }

    if (resetBackupFirstBtn) {
      resetBackupFirstBtn.addEventListener('click', () => {
        actions.exportFullBackup();
      });
    }

    if (resetWordInput && resetExecBtn) {
      resetWordInput.addEventListener('input', () => {
        resetExecBtn.disabled = resetWordInput.value.trim().toUpperCase() !== 'APAGAR';
      });
    }

    if (resetExecBtn) {
      resetExecBtn.addEventListener('click', async () => {
        if (!resetWordInput || resetWordInput.value.trim().toUpperCase() !== 'APAGAR') return;
        const chkCloud = dialogEl.querySelector('#chk-reset-also-cloud');
        const alsoCloud = Boolean(chkCloud && chkCloud.checked);
        resetExecBtn.disabled = true;
        if (resetFb) resetFb.textContent = alsoCloud ? 'Apagando dados locais e da nuvem...' : 'Apagando todos os dados...';
        const res = await actions.resetAccountData({ alsoCloud });
        if (res && !res.ok && res.error) {
          if (resetFb) resetFb.textContent = res.error;
          resetExecBtn.disabled = false;
          return;
        }
        actions.closeModal();
      });
    }
  }

  return { render, formatDateTimePT };
})();
