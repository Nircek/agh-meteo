/**
 * API data point from AGH Meteo endpoints
 */
export interface ApiDataPoint {
    date: string;
    value: number;
}

/**
 * Chart-ready data point with parsed Date object
 */
export interface ChartDataPoint {
    t: Date;
    y: number;
}

/**
 * Status result for environmental thresholds
 */
export interface StatusResult {
    level: string;
    emoji: string;
    color: string;
    label: string;
}

/**
 * Wind speed metrics in various units
 */
export interface WindMetrics {
    ms: number;
    kmh: number;
    knots: number;
    beaufort: number;
}

/**
 * Daily rain accumulation data
 */
export interface DailyRain {
    date: string;
    value: number;
    isCurrent?: boolean;
}

/**
 * API metric structure
 */
interface ApiMetric {
    data: Array<[string, number]>;
}

/**
 * API response structure from AGH Meteo
 */
export interface ApiResponse {
    [key: string]: {
        [metricName: string]: ApiMetric;
    };
}

/**
 * Chart.js dataset configuration
 */
export interface ChartDataset {
    data: ChartDataPoint[];
    borderColor: string;
    backgroundColor: string;
    tension: number;
    fill: boolean;
    pointRadius: number;
}
