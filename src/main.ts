import Chart from 'chart.js/auto';
import type { Chart as ChartType } from 'chart.js/auto';
import {
    extractDashboardMetrics,
    getLatestUpdateTimestamp,
    getPM10Status,
    getTemperatureStatus,
    getDewPointStatus,
    getWindStatus,
    getRainIntensityStatus,
    getLastValue
} from './logic';
import type { ChartDataPoint, StatusResult, WindMetrics, DailyRain, ApiResponse } from './types';

const API_BASE: string = '/charts'; // Proxy endpoint defined in Vite config to avoid CORS issues

const charts: Record<string, ChartType> = {};
let countdownIntervalId: number | null = null;

/**
 * Refreshes the meteogram image with a cache-busting timestamp.
 */
function refreshMeteogram(): void {
    const img = document.querySelector('#meteogram') as HTMLImageElement;
    if (img) {
        // Append a timestamp to the image URL to force reload keeping query parameters intact
        const url = new URL(img.src);
        url.searchParams.set('t', Date.now().toString());
        const newSrc = url.toString();
        const tempImg = new Image();
        tempImg.onload = () => {
            img.src = newSrc;
            img.style.opacity = '1';
        };
        tempImg.onerror = () => {
            console.warn('Failed to load meteogram, keeping the old one.');
            img.style.opacity = '0.5';
        };
        tempImg.src = newSrc;
    }
}

/**
 * Shows or clears error message in the UI.
 */
function showError(message: string | null): void {
    let errorEl = document.getElementById('error-banner');

    if (!message) {
        errorEl?.remove();
        return;
    }

    if (!errorEl) {
        errorEl = document.createElement('div');
        errorEl.id = 'error-banner';
        errorEl.className = 'fixed top-4 left-4 bg-red-500/90 text-white px-6 py-3 rounded-lg shadow-lg text-sm font-medium z-[999] backdrop-blur-sm';
        document.body.appendChild(errorEl);
    }

    errorEl.textContent = `⚠️ ${message}`;
}

/**
 * Fetches all weather data from AGH Meteo API endpoints with timeout.
 */
async function fetchAllData(): Promise<void> {
    const endpoints = {
        temp: `${API_BASE}/Temperature`,
        pressure: `${API_BASE}/Pressure`,
        dust: `${API_BASE}/Dust`,
        humidity: `${API_BASE}/Humidity`,
        rain: `${API_BASE}/Rain`,
        wind: `${API_BASE}/Wind`
    };

    try {
        const promises = Object.entries(endpoints).map(async ([key, url]) => {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

            try {
                const res = await fetch(url, { signal: controller.signal });
                clearTimeout(timeoutId);

                if (!res.ok) {
                    throw new Error(`HTTP ${res.status} for ${key}`);
                }
                return { key, data: await res.json() };
            } catch (err) {
                clearTimeout(timeoutId);
                if (err instanceof Error && err.name === 'AbortError') {
                    throw new Error(`Timeout fetching ${key}`);
                }
                throw err;
            }
        });

        const results = await Promise.all(promises);
        const dataMap = results.reduce((acc, curr) => {
            acc[curr.key] = curr.data;
            return acc;
        }, {} as ApiResponse);

        processAndRender(dataMap);
        showError(null); // Clear any previous errors

    } catch (e) {
        console.error("Fetch Error:", e);
        showError(e instanceof Error ? e.message : 'Failed to fetch weather data');
    } finally {
        scheduleNextFetch();
    }
}

/**
 * Creates or updates a Chart.js line chart for a given metric.
 */
function createChart(ctxId: string, label: string, data: ChartDataPoint[], color: string): void {
    const ctx = document.getElementById(ctxId);
    if (!ctx || !data || !data.length) return;

    const labels = data.map(d => d.t.getHours().toString().padStart(2, '0') + ':' + d.t.getMinutes().toString().padStart(2, '0'));
    const values = data.map(d => d.y);

    if (charts[ctxId]) {
        charts[ctxId].data.labels = labels;
        charts[ctxId].data.datasets[0].data = values;
        charts[ctxId].update();
        return;
    }

    const canvas = ctx as HTMLCanvasElement;
    const canvasCtx = canvas.getContext('2d');
    if (!canvasCtx) return;

    const gradient = canvasCtx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, color.replace('1)', '0.5)'));
    gradient.addColorStop(1, color.replace('1)', '0.0)'));

    charts[ctxId] = new Chart(canvas, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: label,
                data: values,
                borderColor: color,
                backgroundColor: gradient,
                borderWidth: 2,
                pointRadius: 0,
                pointHoverRadius: 4,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
            scales: {
                x: { display: false },
                y: { display: true, position: 'right', grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: 'rgba(255,255,255,0.5)', maxTicksLimit: 5 } }
            }
        }
    });
}

/**
 * Renders a metric value with its unit to a DOM element.
 */
function renderValue(id: string, val: number | string, unit: string): void {
    const el = document.getElementById(id);
    if (el) el.innerHTML = `${val} <span class="text-sm font-normal text-white/70">${unit}</span>`;
}

/**
 * Renders wind speed metrics in various units to the wind grid.
 */
function renderWindGrid(metrics: WindMetrics): void {
    renderValue('wind-ms', parseFloat(metrics.ms.toFixed(1)), '');
    renderValue('wind-kmh', parseFloat(metrics.kmh.toFixed(1)), '');
    renderValue('wind-knots', parseFloat(metrics.knots.toFixed(1)), '');
    renderValue('wind-beaufort', metrics.beaufort, '');
}

/**
 * Renders daily rain accumulation grid.
 */
function renderRainGrid(divId: string, data: DailyRain[]): void {
    const el = document.getElementById(divId);
    if (!el) return;
    el.innerHTML = '';

    data.forEach(item => {
        const div = document.createElement('div');
        const baseClass = 'flex flex-col items-center justify-center rounded-md bg-white/5 text-xs';
        const currentClass = item.isCurrent ? ' col-span-2 bg-sky-300/20' : '';
        div.className = `${baseClass}${currentClass}`;
        div.innerHTML = `
            <span class="text-[0.65rem] text-white/60">${item.date}</span>
            <span class="font-semibold">${item.value.toFixed(2)}</span>
        `;
        el.appendChild(div);
    });
}

/**
 * Renders a metric value with status styling.
 */
function renderMetricWithStatus(
    elementId: string,
    value: number,
    unit: string,
    status: StatusResult,
    decimals: number = 1
): void {
    renderValue(elementId, value.toFixed(decimals), unit);
    applyStatus(elementId, status);
}

/**
 * Processes API data and renders all charts and metrics to the dashboard.
 */
function processAndRender(apiData: ApiResponse): void {
    updateHeaderTimestamp(apiData);
    const metrics = extractDashboardMetrics(apiData);

    createChart('chart-temp', 'Air Temp', metrics.temp, 'rgba(255, 99, 132, 1)');
    createChart('chart-dew', 'Dew Point', metrics.dew, 'rgba(54, 162, 235, 1)');
    createChart('chart-pm10', 'PM10', metrics.pm10, 'rgba(255, 206, 86, 1)');
    createChart('chart-pressure', 'Air Pressure', metrics.pressure, 'rgba(75, 192, 192, 1)');

    if (metrics.temp?.length) {
        const tempValue = getLastValue(metrics.temp);
        renderMetricWithStatus('val-temp', tempValue, '°C', getTemperatureStatus(tempValue));
    }

    if (metrics.dew?.length) {
        const dewValue = getLastValue(metrics.dew);
        renderMetricWithStatus('val-dew', dewValue, '°C', getDewPointStatus(dewValue));
    }

    if (metrics.pm10?.length) {
        const pm10Value = getLastValue(metrics.pm10);
        renderMetricWithStatus('val-pm10', pm10Value, 'µg/m³', getPM10Status(pm10Value));
    }

    if (metrics.pressure?.length) {
        const pressureValue = getLastValue(metrics.pressure);
        renderMetricWithStatus('val-pressure', pressureValue, 'hPa', metrics.pressureStatus);
    }

    const currentDew = getLastValue(metrics.dew, 0);
    renderMetricWithStatus('val-humidity', metrics.humidityCurrent, '%', getDewPointStatus(currentDew));

    renderMetricWithStatus('val-rain-intensity', metrics.rainIntensity, 'mm/h', getRainIntensityStatus(metrics.rainIntensity));

    const windStatus = getWindStatus(metrics.windMetrics.beaufort);
    renderWindGrid(metrics.windMetrics);
    applyStatusToParent('wind-ms', windStatus);

    renderRainGrid('rain-grid', metrics.rainGrid);
}

/**
 * Applies status styling and emoji to a metric element.
 */
function applyStatus(elementId: string, status: StatusResult): void {
    const el = document.getElementById(elementId);
    if (!el) return;

    el.style.color = status.color;
    el.setAttribute('data-status-emoji', status.emoji);
    el.setAttribute('data-status-label', status.label);
    el.setAttribute('title', status.label);

    let emojiEl = el.querySelector('.status-emoji');
    if (!emojiEl) {
        emojiEl = document.createElement('span');
        emojiEl.className = 'status-emoji text-sm leading-none ml-1 align-[+0.5em]';
        el.prepend(emojiEl);
    }
    emojiEl.textContent = `${status.emoji} `;
}

/**
 * Applies status styling to the parent card of a metric element.
 */
function applyStatusToParent(elementId: string, status: StatusResult): void {
    const el = document.getElementById(elementId);
    if (!el) return;

    const parent = el.closest('.metric-card');
    if (parent) {
        (parent as HTMLElement).style.borderColor = status.color;
        parent.setAttribute('data-status', status.level);
    }
}

/**
 * Updates the header timestamp with the latest data update time.
 */
function updateHeaderTimestamp(apiData: ApiResponse): void {
    const iso = getLatestUpdateTimestamp(apiData);
    const el = document.getElementById('last-update');
    if (el && iso) el.textContent = iso;
}

/**
 * Schedules the next data fetch with randomized interval (60-120s).
 */
function scheduleNextFetch(): void {
    const delaySec = 60 + 60 * Math.random();
    const delayMs = delaySec * 1000;
    const nextUpdateTime = Date.now() + delayMs;

    console.log(`Next update in ${delaySec.toFixed(1)}s`);

    updateCountdown(nextUpdateTime);

    setTimeout(fetchAllData, delayMs);
}

/**
 * Updates the countdown timer showing time until next data fetch.
 */
function updateCountdown(targetTime: number): void {
    const countdownEl = document.getElementById('next-update-countdown');
    if (!countdownEl) return;

    // Clear any existing countdown to prevent memory leaks
    if (countdownIntervalId !== null) {
        clearInterval(countdownIntervalId);
    }

    const updateTimer = (): void => {
        const remaining = Math.max(0, Math.floor((targetTime - Date.now()) / 1000));

        if (remaining === 0) {
            countdownEl.textContent = 'Reloading...';
            if (countdownIntervalId !== null) {
                clearInterval(countdownIntervalId);
                countdownIntervalId = null;
            }
        } else {
            countdownEl.textContent = `Reloading in ${remaining}s`;
        }
    };

    updateTimer(); // Initial update
    countdownIntervalId = window.setInterval(updateTimer, 1000);
}

/**
 * Initializes the compliance modal and handles data agreement cookie.
 */
function initComplianceModal(onCompliant: () => void): void {
    const AGREEMENT_COOKIE = 'data_agreement';
    const MONTH_IN_SECONDS = 30 * 24 * 60 * 60;

    const hasCookie = document.cookie.split('; ').some(row => row.startsWith(`${AGREEMENT_COOKIE}=`));

    if (hasCookie) {
        onCompliant();
        return;
    }

    const modal = document.getElementById('compliance-modal');
    const btn = document.getElementById('compliance-ok');

    if (modal) modal.classList.remove('hidden');

    if (btn) {
        btn.addEventListener('click', () => {
            document.cookie = `${AGREEMENT_COOKIE}=true; max-age=${MONTH_IN_SECONDS}; path=/`;
            if (modal) modal.classList.add('hidden');
            onCompliant();
        }, { once: true });
    }
}

initComplianceModal(() => {
    fetchAllData();
    setInterval(refreshMeteogram, 30 * 60 * 1000);
});
