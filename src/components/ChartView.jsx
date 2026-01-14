import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import { useState, useMemo } from 'react';
import zoomPlugin from 'chartjs-plugin-zoom';

// Register Chart.js components
ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    PointElement,
    Title,
    Tooltip,
    Legend,
    Filler,
    zoomPlugin
);

// Production-ready professional color palette
const CHART_THEME = {
    colors: [
        { border: '#6366f1', bg: 'rgba(99, 102, 241, 0.2)' }, // Indigo
        { border: '#10b981', bg: 'rgba(16, 185, 129, 0.2)' }, // Emerald
        { border: '#f59e0b', bg: 'rgba(245, 158, 11, 0.2)' }, // Amber
        { border: '#ec4899', bg: 'rgba(236, 72, 153, 0.2)' }, // Pink
        { border: '#06b6d4', bg: 'rgba(6, 182, 212, 0.2)' }, // Cyan
        { border: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.2)' }, // Violet
        { border: '#ef4444', bg: 'rgba(239, 68, 68, 0.2)' }, // Red
    ],
    grid: 'rgba(255, 255, 255, 0.06)',
    text: 'rgba(255, 255, 255, 0.7)'
};

export default function ChartView({ columns, rows }) {
    const [chartType, setChartType] = useState('line');
    const [labelColumn, setLabelColumn] = useState(0);
    const [dataColumns, setDataColumns] = useState([]);

    // Detect numeric columns
    const numericColumns = useMemo(() => {
        if (!rows.length) return [];
        return columns.map((col, idx) => {
            const sampleValues = rows.slice(0, 100).map(row => row[idx]); // Check more rows
            let hasNumber = false;
            let isinvalid = false;

            for (const val of sampleValues) {
                if (val === null || val === undefined || val === '') continue;
                // Cleanup string values (remove $, command)
                const cleanVal = String(val).replace(/[$,]/g, '').trim();
                const num = parseFloat(cleanVal);

                if (isNaN(num)) {
                    isinvalid = true;
                    break;
                }
                hasNumber = true;
            }
            // Must have at least one number and no invalid strings
            return (!isinvalid && hasNumber) ? idx : -1;
        }).filter(idx => idx !== -1);
    }, [columns, rows]);

    // Auto-select data columns on mount
    useMemo(() => {
        if (dataColumns.length === 0 && numericColumns.length > 0) {
            setDataColumns(numericColumns.slice(0, 3)); // Default to first 3 metrics
        }

        // Smart label detection: look for date/time or string columns
        const potentialLabelIdx = columns.findIndex((col, idx) => {
            const lowCol = col.toLowerCase();
            return !numericColumns.includes(idx) || lowCol.includes('date') || lowCol.includes('day') || lowCol.includes('month');
        });

        if (potentialLabelIdx !== -1) {
            setLabelColumn(potentialLabelIdx);
        } else if (columns.length > 0) {
            // Fallback to first column if no better label found
            setLabelColumn(0);
        }
    }, [numericColumns, columns]);

    const chartData = useMemo(() => {
        // Increase limit for better visualization support (zoom enabled)
        const displayRows = rows;

        const labels = displayRows.map(row => {
            const val = row[labelColumn];
            // Format dates nicely if strictly ISO
            if (typeof val === 'string' && val.match(/^\d{4}-\d{2}-\d{2}$/)) {
                return new Date(val).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
            }
            return val ? String(val) : 'N/A';
        });

        const datasets = dataColumns.map((colIdx, i) => {
            const theme = CHART_THEME.colors[i % CHART_THEME.colors.length];
            return {
                label: columns[colIdx],
                data: displayRows.map(row => {
                    const val = row[colIdx];
                    if (val === null || val === undefined || val === '') return null;
                    const cleanVal = String(val).replace(/[$,]/g, '').trim();
                    const num = parseFloat(cleanVal);
                    return isNaN(num) ? null : num;
                }),
                borderColor: theme.border,
                backgroundColor: chartType === 'line' ? theme.bg : theme.border, // Bars use solid color usually
                borderWidth: chartType === 'bar' ? 0 : 2,
                pointRadius: displayRows.length > 50 ? 0 : 3, // Hide points if too many
                pointHoverRadius: 6,
                fill: chartType === 'line', // Fill area under line
                tension: 0.3, // Nice curves
                spanGaps: true
            };
        });

        return { labels, datasets };
    }, [rows, columns, labelColumn, dataColumns, chartType]);

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: 'index',
            intersect: false,
        },
        plugins: {
            legend: {
                position: 'top',
                labels: {
                    color: CHART_THEME.text,
                    font: { size: 12 },
                    usePointStyle: true,
                    boxWidth: 8
                }
            },
            title: { display: false },
            tooltip: {
                backgroundColor: 'rgba(15, 23, 42, 0.95)',
                titleColor: '#f8fafc',
                bodyColor: '#e2e8f0',
                borderColor: 'rgba(255,255,255,0.1)',
                borderWidth: 1,
                padding: 12,
                cornerRadius: 8,
                displayColors: true,
            },
            zoom: {
                pan: {
                    enabled: true,
                    mode: 'x',
                },
                zoom: {
                    wheel: { enabled: true },
                    pinch: { enabled: true },
                    mode: 'x',
                }
            }
        },
        scales: {
            x: {
                ticks: { color: CHART_THEME.text, maxRotation: 45, minRotation: 0 },
                grid: { color: CHART_THEME.grid, drawBorder: false }
            },
            y: {
                ticks: { color: CHART_THEME.text },
                grid: { color: CHART_THEME.grid, drawBorder: false },
                beginAtZero: true // Better context
            }
        }
    };

    const toggleDataColumn = (idx) => {
        setDataColumns(prev =>
            prev.includes(idx)
                ? prev.filter(i => i !== idx)
                : [...prev, idx]
        );
    };

    if (numericColumns.length === 0) {
        return (
            <div className="chart-no-data">
                No numeric metrics available to visualize. Select numeric columns in your query.
            </div>
        );
    }

    return (
        <div className="chart-container">
            <div className="chart-controls">
                <div className="chart-control-group">
                    <label>Chart Style:</label>
                    <div className="chart-type-toggles">
                        <button
                            className={`qt-btn ${chartType === 'line' ? 'active' : ''}`}
                            onClick={() => setChartType('line')}
                        >
                            Line
                        </button>
                        <button
                            className={`qt-btn ${chartType === 'bar' ? 'active' : ''}`}
                            onClick={() => setChartType('bar')}
                        >
                            Bar
                        </button>
                    </div>
                </div>

                <div className="chart-control-group">
                    <label>X-Axis:</label>
                    <select value={labelColumn} onChange={e => setLabelColumn(parseInt(e.target.value))}>
                        {columns.map((col, idx) => (
                            <option key={idx} value={idx}>{col}</option>
                        ))}
                    </select>
                </div>

                <div className="chart-control-group">
                    <label>Metrics:</label>
                    <div className="data-column-pills">
                        {numericColumns.map(idx => (
                            <button
                                key={idx}
                                className={`pill ${dataColumns.includes(idx) ? 'active' : ''}`}
                                onClick={() => toggleDataColumn(idx)}
                            >
                                {columns[idx]}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="chart-area-wrapper" style={{ position: 'relative', height: '400px', width: '100%' }}>
                <div className="chart-area">
                    {chartType === 'bar' && <Bar data={chartData} options={options} />}
                    {chartType === 'line' && <Line data={chartData} options={options} />}
                </div>
            </div>

            <div className="chart-note">
                <span className="hint-icon">💡</span>
                <span>Use mouse wheel to zoom, click and drag to pan horizontally. Double click to reset.</span>
            </div>
        </div>
    );
}
