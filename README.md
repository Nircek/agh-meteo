# AGH Meteo Dashboard

[![Powered by Gemini](https://img.shields.io/badge/Powered%20by-Gemini-8E75B2?style=flat&logo=google-gemini&logoColor=white)](https://deepmind.google/technologies/gemini/)
[![Vite](https://img.shields.io/badge/vite-%23646CFF.svg?style=flat&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Chart.js](https://img.shields.io/badge/Chart.js-F5788D.svg?style=flat&logo=chart.js&logoColor=white)](https://www.chartjs.org/)
[![Vitest](https://img.shields.io/badge/tested%20with-Vitest-6E9F18?style=flat&logo=vitest&logoColor=white)](https://vitest.dev/)
[![Status](https://img.shields.io/website?url=http%3A%2F%2Fmeteo.ftj.agh.edu.pl%2F&label=AGH%20Meteo%20API)](http://meteo.ftj.agh.edu.pl/)

A modern, full-screen weather dashboard visualizing real-time data from the [AGH University of Science and Technology Meteorology Station](http://meteo.ftj.agh.edu.pl/) with intelligent environmental threshold monitoring.

## Features

- Real-time, full-screen dashboard powered by Vite + Chart.js that plots air temperature, dew point, PM10, and barometric pressure with adaptive gradients, smooth tension, and automated updates tied to AGH Meteo endpoints.
- Color-coded status chips (emoji, label, border) for every primary metric (temperature, dew point, PM10, pressure, wind, rain) derived from the logic helpers in `src/logic.ts` so you can read comfort, air quality, and hazard warnings at a glance.
- Wind grid that drills down into meters-per-second, km/h, knots, and Beaufort conversions alongside a graded weekly rain heat-map, both rendered dynamically from API responses.
- Intelligent refresh loop: concurrent fetches with 10 s timeout, randomized 60–120 s re-fetch interval, countdown timer, and a compliance modal/cookie gating first-time users before polling begins.
- Built-in meteogram image refresher that cache-busts every 30 minutes and gracefully handles load failures, ensuring the visual context stays current.

## Screenshot

![Dashboard Screenshot](public/screenshot.png)

## Data Processing

### Barometric Pressure Reduction

The AGH meteorological station is located at **220 meters above sea level**. Raw atmospheric pressure readings are reduced to sea level equivalent using the standard barometric formula:

```plain
P₀ = P × exp((g × M × h) / (R × T))
```

Where:

- **P₀** = sea level pressure (output)
- **P** = station pressure (measured)
- **g** = 9.80665 m/s² (gravitational acceleration)
- **M** = 0.0289644 kg/mol (molar mass of dry air)
- **h** = 220 m (station elevation)
- **R** = 8.31432 N·m/(mol·K) (universal gas constant)
- **T** = temperature in Kelvin

This correction allows for meaningful comparison with weather maps and forecasts, which typically report sea-level pressure. The reduction adds approximately **26-27 hPa** to the station reading.

## Environmental Thresholds

The dashboard monitors environmental conditions and provides color-coded warnings based on scientifically-backed thresholds:

### PM10 Air Quality

Based on WHO air quality guidelines and Polish monitoring systems (mObywatel index).

| Range (µg/m³) | Status            | Risk Level                                              |
|---------------|-------------------|---------------------------------------------------------|
| 0 to 13       | 😀 Very Good      | Clean air, no restrictions                              |
| 13 to 35      | 🙂 Satisfactory   | Acceptable, slight discomfort for sensitive individuals |
| 35 to 55      | 🥴 Below Standard | Exceeds WHO daily recommendations                       |
| 55 to 75      | ☹️ Harmful        | Limit outdoor exposure                                  |
| 75 to 110     | 😕 Threatening    | High risk of respiratory issues                         |
| >110          | ☹️ Dangerous      | Emergency level, stay indoors                           |

**Source**: World Health Organization Air Quality Guidelines (2021), Polish Chief Inspectorate for Environmental Protection

### Felt Temperature

Thresholds based on human thermoregulation and infrastructure safety.

| Range (°C) | Status     | Notes                               |
|------------|------------|-------------------------------------|
| <-5        | 🚨 Alert   | Frostbite risk, high heating demand |
| -5 to 15   | ⚠️ Caution | Layered clothing required           |
| 15 to 25   | ✅ Optimal | Thermal comfort zone                |
| 25 to 30   | ⚠️ Caution | Increased hydration needed          |
| >30        | 🚨 Alert   | Heat stroke risk                    |

**Source**: National Weather Service Heat Index, European Heat-Health Warning Systems

### Dew Point & Humidity

Calculated for 22°C reference temperature to assess comfort and health impact.

| Dew Point (°C) | Relative Humidity (%) | Status     | Impact                          |
|----------------|-----------------------|------------|---------------------------------|
| <3.5           | <30%                  | 🚨 Alert   | Air too dry, risk of irritation |
| 3.5 to 8.0     | 30-40%                | ⚠️ Caution | Dry air, potential discomfort   |
| 8.0 to 14.0    | 40-60%                | ✅ Optimal | Ideal for respiratory health    |
| 14.0 to 16.0   | 60-70%                | ⚠️ Caution | Upper comfort limit             |
| >16.0          | >70%                  | 🚨 Alert   | Muggy, risk of mold growth      |

**Source**: ASHRAE Standard 55 (Thermal Environmental Conditions), CDC Indoor Air Quality Guidelines

### Atmospheric Pressure

Both absolute values and trends affect human well-being.

| Range (hPa) | Status     | Effect                                 |
|-------------|------------|----------------------------------------|
| <1000       | ⚠️ Caution | Deep low pressure, potential headaches |
| 1000-1020   | ✅ Normal  | Stable conditions                      |
| >1020       | ⚠️ Caution | High pressure, may affect hypertension |
| Δ>3 hPa/3h  | 🚨 Alert   | Rapid change, migraine trigger         |

**Source**: Meteorological sensitivity studies, Journal of Applied Meteorology and Climatology

### Wind Speed (Beaufort Scale)

Practical impact assessment based on observable effects.

| Beaufort | Speed (km/h) | Status     | Conditions                  |
|----------|--------------|------------|-----------------------------|
| 0-2      | 0-19         | ✅ Calm    | Leaves rustle               |
| 3-4      | 20-28        | ⚠️ Caution | Raises dust, moves branches |
| ≥5       | >28          | 🚨 Alert   | Difficult to use umbrella   |

**Source**: Beaufort Wind Force Scale (Met Office, WMO)

### Rain Intensity

Based on soil infiltration capacity and flood risk.

| Rate (mm/h) | Status      | Impact                        |
|-------------|-------------|-------------------------------|
| <2.5        | ✅ Light    | Soil absorbs fully            |
| 2.5-7.5     | ⚠️ Moderate | Most soils cope well          |
| >7.5        | 🚨 Heavy    | Surface runoff, flooding risk |

**Source**: USDA Soil Infiltration Rates, Urban Drainage Manual (CIRIA C753)

## Getting Started

1. Install dependencies: `npm install`
2. Start the local dev server: `npm run dev`
3. Build for production: `npm run build`
4. Preview a production build locally: `npm run preview`

The project relies on Vite, TypeScript, Tailwind/PostCSS, and Chart.js; refer to `package.json` for the complete script list.


### CORS and Hosting

This project relies on data fetched from external APIs, such as the AGH Meteorology Station. These APIs often enforce Cross-Origin Resource Sharing (CORS) policies, which restrict how resources on a web server can be accessed by another domain. Since GitHub Pages serves static files without a backend, it cannot proxy requests or modify headers to comply with these CORS policies.

Vite, on the other hand, provides a development server that can handle CORS issues during local development. By running the project locally with Vite, you ensure that API requests are properly proxied or handled in a way that avoids CORS-related errors.

For production hosting, a server capable of managing CORS headers or proxying requests is required.

## Testing & Quality

- Run the logic suite covering data transforms, status helpers, and rain/wind calculations: `npm run test`
- Keep linting clean with `npm run lint`
- Tests live in `tests/logic.test.ts`, where each helper exported from `src/logic.ts` is asserted against representative API payload fragments.

## Data Sources

The data presented in this dashboard is provided by:

- **[Meteorology Station](http://meteo.ftj.agh.edu.pl/)**: AGH Environmental Physics Group, Department of Applied Nuclear Physics, Faculty of Physics and Applied Computer Science, AGH University of Krakow.
- **[ICM Meteo](https://meteo.pl/)**: Meteogram visualization.

_Note: This application is a visualization tool and relies on the availability of the external APIs._
