import type { ChartDataPoint, StatusResult, DailyRain, ApiResponse } from './types';

export const RAIN_INTENSITY_WINDOW = 15;
export const WIND_MAX_WINDOW = 15;

/**
 * Helper function to create a StatusResult object.
 */
function createStatus(level: string, emoji: string, color: string, label: string): StatusResult {
    return { level, emoji, color, label };
}

/**
 * Helper function to get the last value from a data array.
 */
export function getLastValue(data: ChartDataPoint[], defaultValue: number = 0): number {
    return data.length > 0 ? data[data.length - 1].y : defaultValue;
}

/**
 * Transforms raw API data array into chart-ready objects with parsed dates.
 * API dates are in Europe/Warsaw timezone in format "YYYY/MM/DD HH:mm:ss".
 */
export function transformApiData(dataArray: Array<[string, number]> | null | undefined): ChartDataPoint[] {
    if (!dataArray) return [];
    return dataArray.map(pt => {
        const dateStr = pt[0].replace(/\\/g, '/');
        const date = new Date(dateStr + ' GMT+0100');
        return {
            t: date,
            y: pt[1]
        };
    });
}

/**
 * Converts wind speed in m/s to Beaufort scale (0-12).
 */
export function getBeaufortScale(ms: number): number {
    if (ms < 0.5) return 0;
    if (ms < 1.5) return 1;
    if (ms < 3.3) return 2;
    if (ms < 5.5) return 3;
    if (ms < 7.9) return 4;
    if (ms < 10.7) return 5;
    if (ms < 13.8) return 6;
    if (ms < 17.1) return 7;
    if (ms < 20.7) return 8;
    if (ms < 24.4) return 9;
    if (ms < 28.4) return 10;
    if (ms < 32.6) return 11;
    return 12;
}

/**
 * Reduces station pressure to sea level equivalent using barometric formula.
 * Formula: P_sea = P_station * exp((g * M * h) / (R * T))
 * @param stationPressure - Measured pressure at station (hPa)
 * @param altitude - Station altitude in meters (default: 220m for AGH)
 * @param temperature - Current temperature in Celsius (default: 15°C)
 * @returns Sea-level equivalent pressure in hPa
 */
export function reduceToSeaLevel(stationPressure: number, altitude: number = 220, temperature: number = 15): number {
    const g = 9.80665;      // gravitational acceleration (m/s²)
    const M = 0.0289644;    // molar mass of air (kg/mol)
    const R = 8.31432;      // universal gas constant (J/(mol·K))
    const T = temperature + 273.15; // temperature in Kelvin

    const exponent = (g * M * altitude) / (R * T);
    return stationPressure * Math.exp(exponent);
}

/**
 * Returns PM10 air quality status based on WHO guidelines.
 */
export function getPM10Status(value: number): StatusResult {
    if (value <= 13) return createStatus('very_good', '😀', '#22c55e', 'Very Good');
    if (value <= 35) return createStatus('satisfactory', '🙂', '#eab308', 'Satisfactory');
    if (value <= 55) return createStatus('below_standard', '🥴', '#f97316', 'Below Standard');
    if (value <= 75) return createStatus('harmful', '☹️', '#ef4444', 'Harmful');
    if (value <= 110) return createStatus('threatening', '😕', '#a855f7', 'Threatening');
    return createStatus('dangerous', '☹️', '#000000', 'Dangerous');
}

/**
 * Returns temperature comfort status.
 */
export function getTemperatureStatus(temp: number): StatusResult {
    if (temp < -5) return createStatus('alert', '🚨', '#3b82f6', 'Alert');
    if (temp <= 15) return createStatus('caution', '⚠️', '#eab308', 'Caution');
    if (temp <= 25) return createStatus('optimal', '✅', '#22c55e', 'Optimal');
    if (temp <= 30) return createStatus('caution', '⚠️', '#f97316', 'Caution');
    return createStatus('alert', '🚨', '#ef4444', 'Alert');
}

/**
 * Returns dew point comfort status (humidity assessment).
 */
export function getDewPointStatus(dewPoint: number): StatusResult {
    if (dewPoint < 3.5) return createStatus('alert', '🚨', '#f97316', 'Alert');
    if (dewPoint <= 8.0) return createStatus('caution', '⚠️', '#eab308', 'Caution');
    if (dewPoint <= 14.0) return createStatus('optimal', '✅', '#22c55e', 'Optimal');
    if (dewPoint <= 16.0) return createStatus('caution', '⚠️', '#eab308', 'Caution');
    return createStatus('alert', '🚨', '#ef4444', 'Alert');
}

/**
 * Returns atmospheric pressure status.
 *
 * @param pressure - Current sea-level reduced pressure in hPa
 * @param trend - Pressure change rate in hPa per hour (positive = rising, negative = falling)
 */
export function getPressureStatus(pressure: number, trend: number): StatusResult {
    if (Math.abs(trend) > 1) return createStatus('alert', '🚨', '#ef4444', 'Rapid Change');
    if (pressure < 1000) return createStatus('caution', '⚠️', '#eab308', 'Caution');
    if (pressure <= 1020) return createStatus('normal', '✅', '#22c55e', 'Normal');
    return createStatus('caution', '⚠️', '#eab308', 'Caution');
}

/**
 * Returns wind status based on Beaufort scale.
 */
export function getWindStatus(beaufort: number): StatusResult {
    if (beaufort <= 2) return createStatus('calm', '✅', '#22c55e', 'Calm');
    if (beaufort <= 4) return createStatus('caution', '⚠️', '#eab308', 'Caution');
    return createStatus('alert', '🚨', '#ef4444', 'Alert');
}

/**
 * Returns rain intensity status.
 */
export function getRainIntensityStatus(intensity: number): StatusResult {
    if (intensity < 2.5) return createStatus('light', '✅', '#22c55e', 'Light');
    if (intensity <= 7.5) return createStatus('moderate', '⚠️', '#eab308', 'Moderate');
    return createStatus('heavy', '🚨', '#ef4444', 'Heavy');
}

/**
 * Computes daily rain accumulation for the last 8 days from chart data.
 */
export function computeWeeklyRain(data: ChartDataPoint[]): DailyRain[] {
    if (!data || data.length === 0) return [];

    const dayGroups: Record<string, ChartDataPoint[]> = {};
    data.forEach(pt => {
        const utcDay = pt.t.toISOString().split('T')[0];
        if (!dayGroups[utcDay]) dayGroups[utcDay] = [];
        dayGroups[utcDay].push(pt);
    });

    const result: DailyRain[] = [];
    const dates = Object.keys(dayGroups).sort();

    dates.forEach(dateKey => {
        const points = dayGroups[dateKey];
        points.sort((a, b) => a.t.getTime() - b.t.getTime());

        let targetIndex = points.length - 3;
        if (targetIndex < 0) targetIndex = points.length - 1;

        const d = new Date(dateKey);
        const dayName = new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric' }).format(d);
        const isToday = new Date().toISOString().split('T')[0] === dateKey;

        if (targetIndex >= 0) {
            result.push({
                date: dayName,
                value: points[targetIndex].y,
                isCurrent: isToday
            } as DailyRain);
        }
    });

    return result.slice(-8);
}

/**
 * Extracts and processes all dashboard metrics from raw API data.
 */
export function extractDashboardMetrics(apiData: ApiResponse): any {
    const extracted: any = {};

    extracted.temp = transformApiData(apiData.temp?.AirTemp?.data);
    extracted.dew = transformApiData(apiData.temp?.DewPointTemperature?.data);

    const rawPressure = transformApiData(apiData.pressure?.AirPressure?.data);
    const currentTemp = getLastValue(extracted.temp, 15);
    extracted.pressure = rawPressure.map(pt => ({
        t: pt.t,
        y: reduceToSeaLevel(pt.y, 220, currentTemp)
    }));

    const currentPressure = getLastValue(extracted.pressure, 1013);
    const pressureTrendFor = (minutesAgo: number): number => {
        const lastPressure = extracted.pressure[extracted.pressure.length - 1 - minutesAgo]?.y || currentPressure;
        return (currentPressure - lastPressure) / (minutesAgo / 60); // hPa per hour
    };
    const pressureTrend = [15, 60, 180].map(pressureTrendFor).sort((a, b) => Math.abs(b) - Math.abs(a))[0] || 0;
    extracted.pressureStatus = getPressureStatus(currentPressure, pressureTrend);

    extracted.pm10 = transformApiData(apiData.dust?.Pm10?.data);

    const humData = transformApiData(apiData.humidity?.RelativeHumidity?.data);
    extracted.humidityCurrent = getLastValue(humData, 0);

    const rainAccData = transformApiData(apiData.rain?.RainAccumulation?.data);
    const rainIntData = transformApiData(apiData.rain?.RainIntensity?.data);

    const last15RainInt = rainIntData.slice(-RAIN_INTENSITY_WINDOW);
    extracted.rainIntensity = last15RainInt.length ? Math.max(...last15RainInt.map(p => p.y)) : 0;

    extracted.rainGrid = computeWeeklyRain(rainAccData);

    const windSpeedData = transformApiData(apiData.wind?.WindSpeed?.data);
    const maxWindSpeedData = transformApiData(apiData.wind?.MaxWindSpeed?.data);

    const sourceWindMax = maxWindSpeedData.length ? maxWindSpeedData : windSpeedData;
    const last15Wind = sourceWindMax.slice(-WIND_MAX_WINDOW);
    extracted.windMax = last15Wind.length ? Math.max(...last15Wind.map(p => p.y)) : 0;

    const calcWindMs = extracted.windMax;

    extracted.windMetrics = {
        ms: calcWindMs,
        kmh: calcWindMs * 3.6,
        knots: calcWindMs * 1.94384,
        beaufort: getBeaufortScale(calcWindMs)
    };

    return extracted;
}

/**
 * Pads a number to 2 digits with leading zero.
 */
function pad(n: number): string {
    return n.toString().padStart(2, '0');
}

/**
 * Formats a Date object to ISO 8601 string with timezone offset.
 */
function formatDateWithTimezone(d: Date): string {
    const offset = -d.getTimezoneOffset();
    const offsetH = Math.floor(Math.abs(offset) / 60);
    const offsetM = Math.abs(offset) % 60;
    const offsetSign = offset >= 0 ? '+' : '-';
    const offsetStr = `${offsetSign}${pad(offsetH)}:${pad(offsetM)}`;

    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${offsetStr}`;
}

/**
 * Finds the latest timestamp across all API data endpoints.
 * Returns ISO 8601 formatted string with timezone offset.
 */
export function getLatestUpdateTimestamp(apiData: ApiResponse): string | null {
    let latest = 0;

    Object.values(apiData).forEach(endpointData => {
        if (!endpointData) return;
        Object.values(endpointData).forEach(metric => {
            if (metric?.data && metric.data.length) {
                const lastPt = metric.data[metric.data.length - 1];
                const dateStr = lastPt[0].replace(/\\/g, '/');
                const time = new Date(dateStr).getTime();
                if (time > latest) latest = time;
            }
        });
    });

    return latest > 0 ? formatDateWithTimezone(new Date(latest)) : null;
}
