(() => {

    // ── DOM references ──────────────────────────────────────────────
    const fileInput    = document.getElementById('fileInput');
    const uploadZone   = document.getElementById('uploadZone');
    const loaderWrap   = document.getElementById('loaderWrap');
    const errorBanner  = document.getElementById('errorBanner');
    const errorText    = document.getElementById('errorText');
    const dashboard    = document.getElementById('dashboard');
    const statsGrid    = document.getElementById('statsGrid');
    const insightsGrid = document.getElementById('insightsGrid');
    const topAnswers   = document.getElementById('topAnswers');
    const leastAnswers = document.getElementById('leastAnswers');
    const columnsGrid  = document.getElementById('columnsGrid');
    const resetBtn     = document.getElementById('resetBtn');
    const searchCol    = document.getElementById('searchCol');
    const statusDot    = document.getElementById('statusDot');
    const statusLabel  = document.getElementById('statusLabel');

    let currentData = null;

    // ── Status helpers ──────────────────────────────────────────────
    function setStatus(state, text) {
        statusDot.className = 'status-dot ' + state;
        statusLabel.textContent = text;
    }

    // ── Upload zone drag-and-drop ───────────────────────────────────
    uploadZone.addEventListener('click', () => fileInput.click());

    uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadZone.classList.add('drag-over');
    });

    uploadZone.addEventListener('dragleave', () => {
        uploadZone.classList.remove('drag-over');
    });

    uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadZone.classList.remove('drag-over');
        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files[0]) handleFile(fileInput.files[0]);
    });

    // ── File upload ─────────────────────────────────────────────────
    async function handleFile(file) {
        if (!file.name.endsWith('.xlsx')) {
            showError('Yalnız .xlsx formatı qəbul edilir.');
            return;
        }

        hideError();
        showLoader(true);
        setStatus('loading', 'Analiz edilir...');

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch('/upload', { method: 'POST', body: formData });
            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'Serverda xəta baş verdi.');
            }

            currentData = data;
            showLoader(false);
            renderDashboard(data);
            setStatus('active', file.name);

        } catch (err) {
            showLoader(false);
            showError(err.message);
            setStatus('error', 'Xəta baş verdi');
        }
    }

    // ── UI state helpers ────────────────────────────────────────────
    function showLoader(show) {
        loaderWrap.style.display  = show ? 'flex' : 'none';
        uploadZone.style.display  = show ? 'none' : 'block';
        dashboard.style.display   = show ? 'none' : 'block';
    }

    function hideError() {
        errorBanner.style.display = 'none';
    }

    function showError(msg) {
        errorText.textContent     = msg;
        errorBanner.style.display = 'flex';
        uploadZone.style.display  = 'block';
        dashboard.style.display   = 'none';
        loaderWrap.style.display  = 'none';
    }

    resetBtn.addEventListener('click', () => {
        currentData = null;
        dashboard.style.display  = 'none';
        uploadZone.style.display = 'block';
        fileInput.value          = '';
        setStatus('', 'Fayl gözlənilir');
    });

    // ── RENDER DASHBOARD ────────────────────────────────────────────
    function renderDashboard(data) {
        dashboard.style.display = 'block';
        renderStats(data.summary);
        renderInsights(data.insights);
        renderTopAnswers(topAnswers, data.global_top_answers, 'top');
        renderTopAnswers(leastAnswers, data.global_least_answers, 'least');
        renderColumns(data);
    }

    // ── Stats ───────────────────────────────────────────────────────
    function renderStats(summary) {
        const items = [
            {
                icon: '👤', label: 'Respondent',
                value: summary.total_respondents,
                color: 'var(--accent)'
            },
            {
                icon: '📋', label: 'Sütun',
                value: summary.total_columns,
                color: 'var(--teal)'
            },
            {
                icon: '❓', label: 'Sual',
                value: summary.total_questions,
                color: 'var(--violet)'
            },
            {
                icon: '⬜', label: 'Boş Cavab',
                value: summary.total_nulls,
                color: 'var(--rose)'
            }
        ];

        statsGrid.innerHTML = items.map(item => `
            <div class="stat-card" style="--stat-color: ${item.color}">
                <span class="stat-icon">${item.icon}</span>
                <div class="stat-value">${item.value.toLocaleString('az')}</div>
                <div class="stat-label">${item.label}</div>
            </div>
        `).join('');
    }

    // ── Insights ────────────────────────────────────────────────────
    const INSIGHT_ICONS = {
        dominant:    { icon: '🔵', bg: 'var(--accent-soft)', color: 'var(--accent)' },
        unanimous:   { icon: '✅', bg: 'var(--teal-soft)',   color: 'var(--teal)' },
        missing:     { icon: '⚠️', bg: 'var(--rose-soft)',   color: 'var(--rose)' },
        diverse:     { icon: '🌈', bg: 'var(--violet-soft)', color: 'var(--violet)' },
        focused:     { icon: '🎯', bg: 'var(--teal-soft)',   color: 'var(--teal)' },
        most_missing:{ icon: '📭', bg: 'var(--amber-soft)',  color: 'var(--amber)' }
    };

    function renderInsights(insights) {
        if (!insights || insights.length === 0) {
            insightsGrid.innerHTML = '<p class="empty-state">Heç bir xüsusi nəticə tapılmadı.</p>';
            return;
        }

        insightsGrid.innerHTML = insights.map(ins => {
            const meta = INSIGHT_ICONS[ins.type] || INSIGHT_ICONS.dominant;
            return `
                <div class="insight-card">
                    <div class="insight-badge" style="background:${meta.bg}; color:${meta.color}">
                        ${meta.icon}
                    </div>
                    <div>
                        <div class="insight-text">${esc(ins.text)}</div>
                        <div class="insight-col">${esc(ins.column)}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ── Top/Least answers ───────────────────────────────────────────
    function renderTopAnswers(container, answers, type) {
        if (!answers || answers.length === 0) {
            container.innerHTML = '<p class="empty-state">Məlumat yoxdur.</p>';
            return;
        }

        container.innerHTML = answers.map((a, i) => `
            <div class="answer-row">
                <span class="answer-rank">${i + 1}.</span>
                <div class="answer-info">
                    <div class="answer-val" title="${esc(a.value)}">${esc(a.value)}</div>
                    <div class="answer-col-name">${esc(a.column)}</div>
                </div>
                <span class="answer-pct">${a.percent}%</span>
            </div>
        `).join('');
    }

    // ── Columns ─────────────────────────────────────────────────────
    function renderColumns(data) {
        columnsGrid.innerHTML = '';

        data.column_names.forEach((colName) => {
            const analysis = data.columns[colName];
            if (!analysis) return;

            const card = buildColumnCard(colName, analysis);
            columnsGrid.appendChild(card);
        });

        initCharts(data);
    }

    function buildColumnCard(colName, analysis) {
        const id    = slugify(colName);
        const dist  = analysis.distribution || [];
        const hasData = dist.length > 0;

        const nullChip = analysis.null_count > 0
            ? `<span class="meta-chip chip-null">${analysis.null_count} boş</span>`
            : '';

        const card = document.createElement('div');
        card.className = 'col-card';
        card.dataset.colname = colName.toLowerCase();

        card.innerHTML = `
            <div class="col-card-header">
                <div>
                    <div class="col-card-title">${esc(colName)}</div>
                    <div class="col-meta">
                        <span class="meta-chip chip-count">${analysis.total} cavab</span>
                        <span class="meta-chip chip-unique">${analysis.unique_count} unikal</span>
                        ${nullChip}
                    </div>
                </div>
            </div>
            <div class="col-card-body">
                ${hasData ? `
                    <div class="chart-tabs">
                        <button class="chart-tab active" data-tab="bar-${id}">Bar</button>
                        <button class="chart-tab" data-tab="pie-${id}">Pie</button>
                        <button class="chart-tab" data-tab="tbl-${id}">Cədvəl</button>
                    </div>

                    <div class="chart-panel active" id="bar-${id}">
                        <div class="chart-canvas-wrap">
                            <canvas id="canvas-bar-${id}"></canvas>
                        </div>
                    </div>

                    <div class="chart-panel" id="pie-${id}">
                        <div class="chart-canvas-wrap pie-wrap">
                            <canvas id="canvas-pie-${id}"></canvas>
                        </div>
                    </div>

                    <div class="chart-panel" id="tbl-${id}">
                        ${buildDistTable(dist)}
                    </div>
                ` : '<p class="empty-state">Bu sütun üçün məlumat yoxdur.</p>'}
            </div>
        `;

        card.querySelectorAll('.chart-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const targetId = tab.dataset.tab;
                card.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
                card.querySelectorAll('.chart-panel').forEach(p => p.classList.remove('active'));
                tab.classList.add('active');
                card.querySelector('#' + targetId).classList.add('active');

                if (targetId.startsWith('pie-')) {
                    ChartFactory.pie(
                        'canvas-pie-' + id,
                        dist.slice(0, 12).map(d => d.value),
                        dist.slice(0, 12).map(d => d.count)
                    );
                }
            });
        });

        return card;
    }

    function buildDistTable(dist) {
        const rows = dist.slice(0, 20).map(d => `
            <tr>
                <td title="${esc(d.value)}">${esc(String(d.value).length > 40 ? String(d.value).slice(0, 40) + '…' : d.value)}</td>
                <td>${d.count}</td>
                <td>
                    <div class="bar-fill-wrap">
                        <div class="bar-fill" style="width: ${d.percent}%"></div>
                    </div>
                </td>
                <td><span class="pct-label">${d.percent}%</span></td>
            </tr>
        `).join('');

        return `
            <table class="dist-table">
                <thead>
                    <tr>
                        <th>Cavab</th>
                        <th>Say</th>
                        <th>Bölgü</th>
                        <th>Faiz</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        `;
    }

    // ── Init charts (bar first) ─────────────────────────────────────
    function initCharts(data) {
        requestAnimationFrame(() => {
            data.column_names.forEach((colName) => {
                const analysis = data.columns[colName];
                if (!analysis || !analysis.distribution || analysis.distribution.length === 0) return;

                const id   = slugify(colName);
                const dist = analysis.distribution.slice(0, 15);
                const labels = dist.map(d => d.value);
                const counts = dist.map(d => d.count);

                ChartFactory.bar('canvas-bar-' + id, labels, counts);
            });
        });
    }

    // ── Column search ───────────────────────────────────────────────
    searchCol.addEventListener('input', () => {
        const q = searchCol.value.toLowerCase().trim();
        document.querySelectorAll('.col-card').forEach(card => {
            const name = card.dataset.colname || '';
            card.style.display = name.includes(q) ? '' : 'none';
        });
    });

    // ── Helpers ─────────────────────────────────────────────────────
    function esc(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function slugify(str) {
        return String(str)
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '_')
            .replace(/__+/g, '_')
            .slice(0, 40);
    }

})();