/* ============================================================
   BIBLIOTHECA — Biblioteca de Gráficos SVG Interativos (Paleta Dark Academia)
   Dourado (#c9a227), Bordô (#7f1d1d / #881337), Verde-Musgo (#3f6212 / #4d7c0f),
   Bronze (#92400e / #b45309) e Marfim (#d6c7ae / #e7dcc8)
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.Charts = (function () {
  const M = window.LibApp.Models;

  // Exclusivamente paleta Dark Academia: Dourado, Bordô, Verde-Musgo, Bronze e Marfim
  const DARK_ACADEMIA_PALETTE = [
    '#c5a059', // Dourado Antigo
    '#7f1d1d', // Bordô Clássico
    '#3f6212', // Verde-Musgo
    '#92400e', // Bronze Escuro
    '#6d4c3d', // Mogno Quente
    '#b45309', // Bronze Dourado
    '#881337', // Bordô Vinho
    '#4d7c0f', // Musgo Claro
    '#a16207', // Ocre Dourado
    '#57534e'  // Ardósia Quente
  ];

  function bindTooltips(root) {
    const tip = document.getElementById('chart-tooltip');
    if (!tip) return;
    root.querySelectorAll('[data-tip]').forEach(el => {
      el.addEventListener('mouseenter', () => {
        tip.innerHTML = el.getAttribute('data-tip') || '';
        tip.classList.remove('hidden');
      });
      el.addEventListener('mousemove', e => {
        const x = Math.min(window.innerWidth - 260, e.clientX + 14);
        const y = Math.max(10, e.clientY - 42);
        tip.style.left = `${x}px`;
        tip.style.top = `${y}px`;
      });
      el.addEventListener('mouseleave', () => {
        tip.classList.add('hidden');
      });
    });
  }

  // 1. Donut Chart SVG + Legend
  function renderDonut(items, centerLabel, centerValue) {
    const clean = items.filter(i => i.value > 0);
    const total = clean.reduce((sum, i) => sum + i.value, 0);
    if (total === 0) {
      return '<p class="text-muted" style="text-align:center;padding:24px 0">Sem dados suficientes para este gráfico.</p>';
    }

    const r = 64;
    const cx = 84;
    const cy = 84;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    const segments = clean.map((item, idx) => {
      const color = item.color || DARK_ACADEMIA_PALETTE[idx % DARK_ACADEMIA_PALETTE.length];
      const frac = item.value / total;
      const pct = Math.round(frac * 100);
      const dash = frac * circumference;
      const gap = circumference - dash;
      const seg = `
        <circle cx="${cx}" cy="${cy}" r="${r}"
                fill="none"
                stroke="${color}"
                stroke-width="24"
                stroke-dasharray="${dash.toFixed(2)} ${gap.toFixed(2)}"
                stroke-dashoffset="${(-offset).toFixed(2)}"
                transform="rotate(-90 ${cx} ${cy})"
                style="cursor:pointer;transition:opacity 0.15s ease"
                data-tip="<strong>${M.escapeHtml(item.label)}</strong><br>${item.value} ${M.escapeHtml(item.unit || 'título(s)')} (${pct}%)"></circle>
      `;
      offset += dash;
      return seg;
    }).join('');

    const legend = clean.map((item, idx) => {
      const color = item.color || DARK_ACADEMIA_PALETTE[idx % DARK_ACADEMIA_PALETTE.length];
      const pct = Math.round((item.value / total) * 100);
      return `
        <div class="legend-item" data-tip="<strong>${M.escapeHtml(item.label)}</strong>: ${item.value} (${pct}%)">
          <div class="legend-left">
            <span class="legend-swatch" style="background:${color};border:1px solid var(--border)"></span>
            <span>${M.escapeHtml(item.label)}</span>
          </div>
          <span class="tabular" style="font-weight:700">${item.value} <span style="opacity:0.7;font-weight:500">(${pct}%)</span></span>
        </div>
      `;
    }).join('');

    return `
      <div class="donut-wrap">
        <svg width="168" height="168" viewBox="0 0 168 168" role="img" aria-label="${M.escapeHtml(centerLabel || 'Gráfico de rosca')}">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--border)" stroke-width="24"></circle>
          ${segments}
          <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="currentColor" font-family="var(--font-serif)" font-size="24" font-weight="700">${M.escapeHtml(String(centerValue ?? total))}</text>
          <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-weight="600">${M.escapeHtml(centerLabel || 'livros')}</text>
        </svg>
        <div class="chart-legend">${legend}</div>
      </div>
    `;
  }

  // 2. Horizontal Bar Chart
  function renderHorizontalBars(items, unitLabel, opts) {
    const options = opts || {};
    const clean = items.filter(i => i.value > 0 || options.allowZero);
    if (clean.length === 0) {
      return '<p class="text-muted" style="text-align:center;padding:24px 0">Sem dados suficientes para este gráfico.</p>';
    }
    const maxVal = options.maxVal || Math.max(...clean.map(i => i.value), 1);
    const total = clean.reduce((s, i) => s + i.value, 0) || 1;

    return `
      <div class="hbar-list">
        ${clean.map((item, idx) => {
          const pctWidth = options.isPercent
            ? Math.max(item.value > 0 ? 4 : 0, Math.min(100, item.value))
            : Math.max(4, Math.round((item.value / maxVal) * 100));
          const share = options.isPercent ? item.value : Math.round((item.value / total) * 100);
          const color = item.color || DARK_ACADEMIA_PALETTE[idx % DARK_ACADEMIA_PALETTE.length];
          const rightText = item.rightLabel || `${item.value} <span style="opacity:0.7;font-weight:500">(${share}%)</span>`;
          const tipHtml = item.tooltip || `<strong>${M.escapeHtml(item.label)}</strong><br>${item.value} ${M.escapeHtml(unitLabel || '')} (${share}%)`;
          return `
            <div class="hbar-row" data-tip="${tipHtml}">
              <div class="hbar-label-row">
                <span style="display:inline-flex;align-items:center;gap:6px">
                  ${item.swatch ? `<span class="color-dot" style="background:${item.swatch}"></span>` : ''}
                  ${M.escapeHtml(item.label)}
                </span>
                <span class="tabular">${rightText}</span>
              </div>
              <div class="hbar-track da-track">
                <div class="hbar-fill" style="width:${pctWidth}%;background:${color}"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  // 3. Vertical Column Chart (Ratings & Acquisitions Timeline)
  function renderColumnChart(items, opts) {
    const options = opts || {};
    if (!items || items.length === 0) {
      return '<p class="text-muted" style="text-align:center;padding:24px 0">Sem dados suficientes para este gráfico.</p>';
    }
    const width = Math.max(360, items.length * (options.minColWidth || 54));
    const height = options.height || 195;
    const padTop = 26;
    const padBottom = 34;
    const padLeft = 18;
    const padRight = 18;
    const plotH = height - padTop - padBottom;
    const plotW = width - padLeft - padRight;
    const maxVal = Math.max(...items.map(i => i.value), 1);
    const step = plotW / items.length;
    const barW = Math.min(40, Math.max(16, step * 0.56));

    let lineSvg = '';
    if (options.showCumulative && items.length > 1) {
      const maxCum = Math.max(...items.map(i => i.cumulative || 0), 1);
      const pts = items.map((item, idx) => {
        const x = padLeft + idx * step + step / 2;
        const y = padTop + plotH - ((item.cumulative || 0) / maxCum) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      const dots = items.map((item, idx) => {
        const x = padLeft + idx * step + step / 2;
        const y = padTop + plotH - ((item.cumulative || 0) / maxCum) * plotH;
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="var(--accent)" stroke="var(--bg-surface)" stroke-width="2" data-tip="<strong>${M.escapeHtml(item.label)}</strong><br>+${item.value} aquisição(ões) • Acervo acumulado: <strong>${item.cumulative}</strong>"></circle>`;
      }).join('');
      lineSvg = `<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${pts}" opacity="0.95"></polyline>${dots}`;
    }

    const cols = items.map((item, idx) => {
      const x = padLeft + idx * step + (step - barW) / 2;
      const barH = item.value > 0 ? Math.max(6, (item.value / maxVal) * plotH) : 2;
      const y = padTop + plotH - barH;
      const color = item.color || '#92400e';
      const tipText = item.cumulative !== undefined
        ? `<strong>${M.escapeHtml(item.label)}</strong><br>${item.value} aquisição(ões) • Total acumulado: <strong>${item.cumulative}</strong>`
        : `<strong>${M.escapeHtml(item.label)}</strong><br>${item.value} livro(s)`;

      return `
        <g data-tip="${tipText}" style="cursor:pointer">
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="5" fill="${color}" opacity="${item.value > 0 ? 0.92 : 0.22}"></rect>
          ${item.value > 0 ? `<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" fill="currentColor" font-size="11" font-weight="700">${item.value}</text>` : ''}
          <text x="${(x + barW / 2).toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="middle" fill="var(--text-secondary)" font-size="11" font-weight="600">${M.escapeHtml(item.shortLabel || item.label)}</text>
        </g>
      `;
    }).join('');

    return `
      <div style="overflow-x:auto">
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;min-width:${Math.min(width, 320)}px;height:auto;display:block">
          <line x1="${padLeft}" y1="${padTop + plotH}" x2="${width - padRight}" y2="${padTop + plotH}" stroke="var(--border-strong)" stroke-width="1"></line>
          ${cols}
          ${lineSvg}
        </svg>
      </div>
    `;
  }

  return {
    PALETTE: DARK_ACADEMIA_PALETTE,
    DARK_ACADEMIA_PALETTE,
    bindTooltips,
    renderDonut,
    renderHorizontalBars,
    renderColumnChart
  };
})();
