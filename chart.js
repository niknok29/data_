const ChartFactory = (() => {

    const PALETTE = [
        '#5b8def', '#3ecfb2', '#f4a94e', '#e05c7a', '#a78bfa',
        '#34d399', '#fb923c', '#60a5fa', '#f472b6', '#facc15',
        '#4ade80', '#c084fc', '#38bdf8', '#fb7185', '#a3e635'
    ];

    const BASE_OPTIONS = {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 500 },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: '#181c27',
                borderColor: 'rgba(255,255,255,0.08)',
                borderWidth: 1,
                titleColor: '#edf0f7',
                bodyColor: '#8b92a8',
                padding: 10,
                cornerRadius: 8
            }
        }
    };

    const instanceMap = {};

    function destroy(canvasId) {
        if (instanceMap[canvasId]) {
            instanceMap[canvasId].destroy();
            delete instanceMap[canvasId];
        }
    }

    function bar(canvasId, labels, data) {
        destroy(canvasId);
        const ctx = document.getElementById(canvasId);
        if (!ctx) return;

        const colors = labels.map((_, i) => PALETTE[i % PALETTE.length]);

        instanceMap[canvasId] = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    data,
                    backgroundColor: colors.map(c => c + '33'),
                    borderColor: colors,
                    borderWidth: 2,
                    borderRadius: 6,
                    borderSkipped: false
                }]
            },
            options: {
                ...BASE_OPTIONS,
                indexAxis: labels.length > 6 ? 'y' : 'x',
                scales: {
                    x: {
                        grid: { color: 'rgba(255,255,255,0.04)' },
                        ticks: {
                            color: '#8b92a8',
                            font: { size: 11 },
                            maxRotation: 30
                        }
                    },
                    y: {
                        grid: { color: 'rgba(255,255,255,0.04)' },
                        ticks: {
                            color: '#8b92a8',
                            font: { size: 11 }
                        }
                    }
                },
                plugins: {
                    ...BASE_OPTIONS.plugins,
                    tooltip: {
                        ...BASE_OPTIONS.plugins.tooltip,
                        callbacks: {
                            label: ctx => ` ${ctx.parsed.y ?? ctx.parsed.x} respondent`
                        }
                    }
                }
            }
        });
    }

    function pie(canvasId, labels, data) {
        destroy(canvasId);
        const ctx = document.getElementById(canvasId);
        if (!ctx) return;

        const colors = labels.map((_, i) => PALETTE[i % PALETTE.length]);

        instanceMap[canvasId] = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data,
                    backgroundColor: colors.map(c => c + 'cc'),
                    borderColor: '#181c27',
                    borderWidth: 2,
                    hoverOffset: 6
                }]
            },
            options: {
                ...BASE_OPTIONS,
                maintainAspectRatio: true,
                cutout: '55%',
                plugins: {
                    ...BASE_OPTIONS.plugins,
                    legend: {
                        display: true,
                        position: 'right',
                        labels: {
                            color: '#8b92a8',
                            font: { size: 11 },
                            boxWidth: 12,
                            padding: 8,
                            generateLabels: (chart) => {
                                const ds = chart.data.datasets[0];
                                const total = ds.data.reduce((a, b) => a + b, 0);
                                return chart.data.labels.map((label, i) => {
                                    const val = ds.data[i];
                                    const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                                    const shortLabel = String(label).length > 16
                                        ? String(label).slice(0, 16) + '…'
                                        : String(label);
                                    return {
                                        text: `${shortLabel} (${pct}%)`,
                                        fillStyle: ds.backgroundColor[i],
                                        strokeStyle: '#181c27',
                                        lineWidth: 1,
                                        index: i
                                    };
                                });
                            }
                        }
                    },
                    tooltip: {
                        ...BASE_OPTIONS.plugins.tooltip,
                        callbacks: {
                            label: (ctx) => {
                                const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                                const pct = ((ctx.parsed / total) * 100).toFixed(1);
                                return ` ${ctx.label}: ${ctx.parsed} (${pct}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    return { bar, pie, destroy };
})();