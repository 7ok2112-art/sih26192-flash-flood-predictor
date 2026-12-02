# Flash Flood Prediction (SIH26192)

An operational-grade, responsive early warning and disaster-command web application built for **Smart India Hackathon (SIH) Problem Statement SIH26192**: *"Flash Flood Prediction for Hilly Regions Using Multi-Source Data"*.

This platform fuses simulated multi-source hydrological, meteorological, and terrain telemetry across **8 representative Indian hilly sub-watersheds** (Uttarakhand, Himachal Pradesh, Sikkim, Arunachal Pradesh, and the Western Ghats) into a transparent **0–100 Flash Flood Risk Index** featuring a built-in zero-API satellite terrain & Doppler map, live telemetry simulation, NDMA CAP v1.2 alert synthesis, and real-time What-If stress testing.

---

## Multi-Source Prediction Methodology

Mountainous flash floods develop rapidly (often within 15–60 minutes) due to localized orographic cloudbursts, saturated shallow soils, steep valley slopes, and fast-moving upstream surges. Relying on rain gauges alone overlooks antecedent soil saturation and incoming channel waves.

The scoring engine (`js/predictor.js`) fuses four independent data streams:

| Data Source | Weight | Sub-Score Inputs | Physical Significance |
| :--- | :---: | :--- | :--- |
| **(a) Doppler Radar & AWS Rainfall** | **35%** | Hourly intensity (`mm/hr`, 72%) + trailing 3-hr accumulation (`mm`, 28%) | Captures convective cloudburst intensity against the IMD `100 mm/hr` benchmark. |
| **(b) Soil Moisture & Antecedent Wetness** | **25%** | Soil saturation (`%`, 75%) + Antecedent Wetness Index (25%) | Determines whether rainfall infiltrates or converts immediately into overland runoff. |
| **(c) Upstream Stream / River Gauge** | **25%** | Water level vs. danger threshold (`65%`) + hourly rise velocity (`m/hr`, 35%) | Tracks incoming channel surge waves and computes Danger Threshold ETA. |
| **(d) DEM Terrain, Slope & Basin Relief** | **15%** | GIS slope angle (`deg`), land cover & drainage density | Quantifies topographic runoff acceleration and debris-flow susceptibility. |

### Alert Classification & Response Thresholds

| Risk Index | Alert Level | Est. Lead Time | Recommended Action |
| :---: | :---: | :---: | :--- |
| **0 – 29** | `Low` | `> 4 hrs (Nominal)` | Continue routine AWS, Doppler radar & stream gauge telemetry. |
| **30 – 54** | `Moderate` | `1.5 – 3 hrs` | Issue pre-alert watch; clear drainage culverts & ready SDRF teams. |
| **55 – 74** | `High` | `30 – 75 mins` | Restrict riverbank access; activate downstream sirens & shelter readiness. |
| **75 – 100** | `Critical` | `15 – 30 mins` | **IMMEDIATE EVACUATION:** Trigger CAP/SMS sirens & evacuate low-lying settlements. |

---

## Key Capabilities

1. **Command-Center Navbar & Live Telemetry Stream**: Includes an IST clock, **Live / Paused** telemetry stream toggle, basin selector, **Normal Monsoon / Heavy Cloudburst** scenario switcher, **Command Dark / Daylight** theme toggle, and **CSV SitRep Export**.
2. **Network Triage Strip & Dynamic Emergency Banner**: At-a-glance severity counts across all 8 basins, total high/critical downstream population exposure, evacuation corridor identification, Danger Threshold ETA, and direct **CAP v1.2 Alert** trigger.
3. **KPI Cards & Precision SVG Risk Gauge**: Displays Doppler/AWS rainfall (`mm/hr`), soil saturation (`%`), stream level vs. danger threshold (`m`), and an animated semicircle SVG Risk Index gauge.
4. **Built-in Satellite Terrain & Doppler Basin Map (`js/satmap.js`)**: Renders Indian Himalayan and Western Ghats relief, major mountain river corridors, and INSAT-style Doppler precipitation cells directly on HTML5 Canvas with pan/zoom, live lat/lng cursor tracking, and click-to-inspect station pins—requiring **zero external map APIs**.
5. **Multi-Source Fusion Breakdown & Dual Charts (Chart.js)**:
   - **12-Hour Rainfall vs. Stream Water Level Hydrograph** with Warning & Danger threshold lines.
   - **Multi-Source Risk Profile** toggleable between **Weighted Points** (vs. weight caps) and **Normalized Radar Footprint**.
6. **What-If & Stress-Test Simulator**: Interactive sliders for Rainfall Intensity, Soil Moisture, Stream Water Level, and Gauge Rise Velocity, plus instant **Cloudburst** and **Upstream Surge** presets.
7. **NDMA CAP v1.2 Alert Dispatch & Automated Event Log**: Generates standards-aligned Common Alerting Protocol JSON payloads with one-click download and simulated broadcast logging.
8. **Filterable Monitoring Network Table**: Search by station, river, or district, filter by region or alert severity, inspect Danger ETA and population exposure, and jump directly to any station.

---

## Project Structure

```text
sih26192-flash-flood-predictor/
├── index.html          # Command-center Bootstrap 5 layout & modals (Methodology + CAP v1.2)
├── css/
│   └── styles.css      # Dark/Light command theme variables, SVG gauge, GIS pins & responsive rules
├── js/
│   ├── data.js         # Simulated multi-source datasets + GIS coordinates & exposure for 8 basins
│   ├── predictor.js    # Weighted risk scoring, Danger ETA calculation & CAP v1.2 payload synthesis
│   ├── satmap.js       # Zero-API built-in Satellite Terrain & Doppler Basin Map on HTML5 Canvas
│   └── app.js          # State management, Chart.js graphs, live stream, filters & exports
├── .gitignore          # Standard OS, editor, and temporary file ignores
└── README.md           # Project overview, methodology, and local setup instructions
```

---

## How to Run Locally

No build step, backend server, or paid API keys are required.

### Option 1: Open Directly in Browser
1. Clone or download this repository.
2. Open `index.html` in any modern web browser (Chrome, Edge, Firefox, Safari).

### Option 2: Serve with a Local Static Server (Recommended)
```bash
# Using Python 3
python -m http.server 8080

# Or using Node.js (npx)
npx serve .
```
Then open `http://localhost:8080` in your browser.

---

## Disclaimer

All meteorological, soil moisture, river gauge, population exposure, and GIS terrain values in `js/data.js` are **simulated/synthetic sample datasets** created solely for demonstration, prototyping, and Smart India Hackathon evaluation. They must not be used for real-world disaster forecasting or emergency decision-making.
