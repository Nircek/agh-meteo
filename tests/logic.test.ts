import { describe, it, expect } from 'vitest';
import {
    transformApiData,
    getBeaufortScale,
    computeWeeklyRain,
    extractDashboardMetrics,
    getLatestUpdateTimestamp,
    getPM10Status,
    getTemperatureStatus,
    getDewPointStatus,
    getPressureStatus,
    getWindStatus,
    getRainIntensityStatus,
    RAIN_INTENSITY_WINDOW,
    WIND_MAX_WINDOW
} from '../src/logic';

describe('transformApiData', () => {
    it('should transform API data to objects with date and value', () => {
        const input = [
            ['2026/02/07 10:00:00', 3.5],
            ['2026/02/07 11:00:00', 4.2]
        ];
        const result = transformApiData(input);

        expect(result).toHaveLength(2);
        expect(result[0].t).toBeInstanceOf(Date);
        expect(result[0].y).toBe(3.5);
        expect(result[1].y).toBe(4.2);
    });

    it('should return empty array for null input', () => {
        expect(transformApiData(null)).toEqual([]);
    });

    it('should return empty array for undefined input', () => {
        expect(transformApiData(undefined)).toEqual([]);
    });
});

describe('getBeaufortScale', () => {
    it('should return 0 for calm wind', () => {
        expect(getBeaufortScale(0.3)).toBe(0);
    });

    it('should return 1 for light air', () => {
        expect(getBeaufortScale(1.0)).toBe(1);
    });

    it('should return 6 for strong breeze', () => {
        expect(getBeaufortScale(12.0)).toBe(6);
    });

    it('should return 12 for hurricane force', () => {
        expect(getBeaufortScale(35.0)).toBe(12);
    });

    it('should handle boundary cases', () => {
        expect(getBeaufortScale(0.5)).toBe(1);
        expect(getBeaufortScale(3.3)).toBe(3);
    });
});

describe('getPM10Status', () => {
    it('should return very_good for very low PM10', () => {
        const status = getPM10Status(10);
        expect(status.level).toBe('very_good');
        expect(status.emoji).toBe('😀');
        expect(status.color).toBe('#22c55e');
    });

    it('should return satisfactory for moderate PM10', () => {
        const status = getPM10Status(25);
        expect(status.level).toBe('satisfactory');
        expect(status.emoji).toBe('🙂');
    });

    it('should return dangerous for extremely high PM10', () => {
        const status = getPM10Status(120);
        expect(status.level).toBe('dangerous');
        expect(status.color).toBe('#000000');
    });

    it('should handle boundary values correctly', () => {
        expect(getPM10Status(13).level).toBe('very_good');
        expect(getPM10Status(12.9).level).toBe('very_good');
        expect(getPM10Status(14).level).toBe('satisfactory');
        expect(getPM10Status(110).level).toBe('threatening');
        expect(getPM10Status(111).level).toBe('dangerous');
    });
});

describe('getTemperatureStatus', () => {
    it('should return alert for extreme cold', () => {
        const status = getTemperatureStatus(-10);
        expect(status.level).toBe('alert');
        expect(status.color).toBe('#3b82f6');
    });

    it('should return optimal for comfortable temperature', () => {
        const status = getTemperatureStatus(20);
        expect(status.level).toBe('optimal');
        expect(status.color).toBe('#22c55e');
    });

    it('should return alert for extreme heat', () => {
        const status = getTemperatureStatus(35);
        expect(status.level).toBe('alert');
        expect(status.color).toBe('#ef4444');
    });

    it('should handle boundary temperatures', () => {
        expect(getTemperatureStatus(-6).level).toBe('alert');
        expect(getTemperatureStatus(-5).level).toBe('caution');
        expect(getTemperatureStatus(15).level).toBe('caution');
        expect(getTemperatureStatus(25).level).toBe('optimal');
        expect(getTemperatureStatus(30).level).toBe('caution');
    });
});

describe('getDewPointStatus', () => {
    it('should return alert for very dry air', () => {
        const status = getDewPointStatus(2);
        expect(status.level).toBe('alert');
        expect(status.label).toBe('Alert');
    });

    it('should return optimal for ideal humidity', () => {
        const status = getDewPointStatus(10);
        expect(status.level).toBe('optimal');
    });

    it('should return alert for muggy conditions', () => {
        const status = getDewPointStatus(18);
        expect(status.level).toBe('alert');
        expect(status.label).toBe('Alert');
    });
});

describe('getPressureStatus', () => {
    it('should return caution for low pressure', () => {
        const status = getPressureStatus(995, 0);
        expect(status.level).toBe('caution');
        expect(status.label).toBe('Caution');
    });

    it('should return normal for standard pressure', () => {
        const status = getPressureStatus(1013, 0);
        expect(status.level).toBe('normal');
    });

    it('should return caution for high pressure', () => {
        const status = getPressureStatus(1025, 0);
        expect(status.level).toBe('caution');
        expect(status.label).toBe('Caution');
    });
});

describe('getWindStatus', () => {
    it('should return calm for light wind', () => {
        const status = getWindStatus(2);
        expect(status.level).toBe('calm');
        expect(status.label).toBe('Calm');
    });

    it('should return caution for moderate wind', () => {
        const status = getWindStatus(4);
        expect(status.level).toBe('caution');
    });

    it('should return alert for strong wind', () => {
        const status = getWindStatus(6);
        expect(status.level).toBe('alert');
        expect(status.label).toBe('Alert');
    });
});

describe('getRainIntensityStatus', () => {
    it('should return light for drizzle', () => {
        const status = getRainIntensityStatus(1.5);
        expect(status.level).toBe('light');
        expect(status.label).toBe('Light');
    });

    it('should return moderate for steady rain', () => {
        const status = getRainIntensityStatus(5);
        expect(status.level).toBe('moderate');
    });

    it('should return heavy for downpour', () => {
        const status = getRainIntensityStatus(10);
        expect(status.level).toBe('heavy');
        expect(status.label).toBe('Heavy');
    });
});

describe('computeWeeklyRain', () => {
    it('should group data by day and extract values', () => {
        const input = [
            { t: new Date('2026-02-01T10:00:00Z'), y: 1.5 },
            { t: new Date('2026-02-01T14:00:00Z'), y: 2.0 },
            { t: new Date('2026-02-01T18:00:00Z'), y: 2.5 },
            { t: new Date('2026-02-02T10:00:00Z'), y: 0.5 }
        ];
        const result = computeWeeklyRain(input);

        expect(result).toHaveLength(2);
        expect(result[0].value).toBe(1.5);
        expect(result[0].isCurrent).toBe(false);
    });

    it('should return empty array for empty input', () => {
        expect(computeWeeklyRain([])).toEqual([]);
    });

    it('should return empty array for null input', () => {
        expect(computeWeeklyRain(null)).toEqual([]);
    });

    it('should limit to last 8 days', () => {
        const input = Array.from({ length: 100 }, (_, i) => ({
            t: new Date(Date.UTC(2026, 1, i + 1, 12)),
            y: i * 0.1
        }));
        const result = computeWeeklyRain(input);
        expect(result.length).toBeLessThanOrEqual(8);
    });
});

describe('extractDashboardMetrics', () => {
    const mockApiData = {
        temp: {
            AirTemp: {
                data: [['2026/02/07 10:00:00', 3.5]]
            },
            DewPointTemperature: {
                data: [['2026/02/07 10:00:00', -0.5]]
            }
        },
        pressure: {
            AirPressure: {
                data: [['2026/02/07 10:00:00', 1013.2]]
            }
        },
        dust: {
            Pm10: {
                data: [['2026/02/07 10:00:00', 45.0]]
            }
        },
        humidity: {
            RelativeHumidity: {
                data: [['2026/02/07 10:00:00', 75.5]]
            }
        },
        rain: {
            RainAccumulation: {
                data: [['2026/02/07 10:00:00', 2.3]]
            },
            RainIntensity: {
                data: [['2026/02/07 10:00:00', 0.5]]
            }
        },
        wind: {
            WindSpeed: {
                data: [['2026/02/07 10:00:00', 5.2]]
            },
            MaxWindSpeed: {
                data: [['2026/02/07 10:00:00', 7.8]]
            }
        }
    };

    it('should extract all metrics correctly', () => {
        const result = extractDashboardMetrics(mockApiData);

        expect(result.temp).toBeDefined();
        expect(result.dew).toBeDefined();
        expect(result.pressure).toBeDefined();
        expect(result.pm10).toBeDefined();
        expect(result.humidityCurrent).toBe(75.5);
        expect(result.rainIntensity).toBe(0.5);
        expect(result.windMax).toBe(7.8);
        expect(result.windMetrics).toBeDefined();
    });

    it('should calculate wind metrics correctly', () => {
        const result = extractDashboardMetrics(mockApiData);

        expect(result.windMetrics.ms).toBe(7.8);
        expect(result.windMetrics.kmh).toBeCloseTo(28.08, 1);
        expect(result.windMetrics.knots).toBeCloseTo(15.16, 1);
        expect(result.windMetrics.beaufort).toBe(4);
    });

    it('should handle missing data gracefully', () => {
        const emptyData = {
            temp: {},
            pressure: {},
            dust: {},
            humidity: {},
            rain: {},
            wind: {}
        };
        const result = extractDashboardMetrics(emptyData);

        expect(result.humidityCurrent).toBe(0);
        expect(result.rainIntensity).toBe(0);
        expect(result.windMax).toBe(0);
    });
});

describe('getLatestUpdateTimestamp', () => {
    it('should find the latest timestamp across all datasets', () => {
        const apiData = {
            temp: {
                AirTemp: {
                    data: [
                        ['2026/02/07 10:00:00', 3.5],
                        ['2026/02/07 11:00:00', 4.0]
                    ]
                }
            },
            pressure: {
                AirPressure: {
                    data: [
                        ['2026/02/07 12:00:00', 1013.2]
                    ]
                }
            }
        };

        const result = getLatestUpdateTimestamp(apiData);
        expect(result).toContain('2026-02-07T12:00:00');
    });

    it('should return null for empty data', () => {
        const result = getLatestUpdateTimestamp({});
        expect(result).toBeNull();
    });

    it('should format timestamp with timezone offset', () => {
        const apiData = {
            temp: {
                AirTemp: {
                    data: [['2026/02/07 10:00:00', 3.5]]
                }
            }
        };

        const result = getLatestUpdateTimestamp(apiData);
        expect(result).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}/);
    });
});
