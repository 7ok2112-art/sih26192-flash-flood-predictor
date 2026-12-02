/**
 * SIH26192: Flash Flood Prediction for Hilly Regions Using Multi-Source Data
 * File: js/app.js
 *
 * Orchestrates command-center UI state, Leaflet GIS basin mapping, Chart.js
 * dual-axis hydrographs and multi-source radar/bar profiles, SVG risk gauge,
 * live telemetry streaming, CAP v1.2 dispatch previews, CSV exports, and
 * What-If sensitivity testing.
 */

(function () {
  "use strict";

  const { TIMESTAMPS, STATIONS } = window.SIH_DATA;
  const { evaluateRisk, evaluateStation, generateCapAlertPayload } = window.SIH_PREDICTOR;
  const { createController } = window.SIH_SATMAP;

  const state = {
    theme: "dark",
    selectedStationId: STATIONS[0].id,
    scenarioKey: "normal",
    streamActive: true,
    showClouds: true,
    liveOffsets: {},
    whatIfActive: false,
    whatIfValues: {
      rainfallMmHr: 0,
      soilMoisturePct: 50,
      waterLevelM: 2.0,
      riseRateMHr: 0.1
    },
    sourceChartMode: "bar", // "bar" | "radar"
    filters: {
      search: "",
      region: "all",
      risk: "all"
    },
    logs: []
  };

  let hydroChartInstance = null;
  let sourceChartInstance = null;
  let satMapController = null;
  let streamTimer = null;

  const dom = {
    istClock: document.getElementById("istClock"),
    livePulseDot: document.getElementById("livePulseDot"),
    btnToggleStream: document.getElementById("btnToggleStream"),
    streamIcon: document.getElementById("streamIcon"),
    streamLabel: document.getElementById("streamLabel"),
    stationSelector: document.getElementById("stationSelector"),
    btnNormalMode: document.getElementById("btnNormalMode"),
    btnCloudburstMode: document.getElementById("btnCloudburstMode"),
    btnExportCsv: document.getElementById("btnExportCsv"),
    btnThemeToggle: document.getElementById("btnThemeToggle"),
    themeIcon: document.getElementById("themeIcon"),

    countCritical: document.getElementById("countCritical"),
    countHigh: document.getElementById("countHigh"),
    countModerate: document.getElementById("countModerate"),
    countLow: document.getElementById("countLow"),
    exposedPopTotal: document.getElementById("exposedPopTotal"),
    triageChips: document.querySelectorAll("[data-quick-filter]"),

    emergencyBanner: document.getElementById("emergencyBanner"),
    bannerIcon: document.getElementById("bannerIcon"),
    bannerAlertBadge: document.getElementById("bannerAlertBadge"),
    bannerStationTag: document.getElementById("bannerStationTag"),
    bannerCoords: document.getElementById("bannerCoords"),
    whatIfIndicator: document.getElementById("whatIfIndicator"),
    bannerActionText: document.getElementById("bannerActionText"),
    bannerEvacZone: document.getElementById("bannerEvacZone"),
    bannerPop: document.getElementById("bannerPop"),
    bannerEta: document.getElementById("bannerEta"),
    bannerLeadTime: document.getElementById("bannerLeadTime"),
    bannerScore: document.getElementById("bannerScore"),
    btnOpenCapModal: document.getElementById("btnOpenCapModal"),
    btnBannerReset: document.getElementById("btnBannerReset"),

    kpiRainfallValue: document.getElementById("kpiRainfallValue"),
    kpiRainBar: document.getElementById("kpiRainBar"),
    kpiRainfallSub: document.getElementById("kpiRainfallSub"),
    kpiSoilValue: document.getElementById("kpiSoilValue"),
    kpiSoilBar: document.getElementById("kpiSoilBar"),
    kpiSoilSub: document.getElementById("kpiSoilSub"),
    kpiWaterValue: document.getElementById("kpiWaterValue"),
    kpiDangerTarget: document.getElementById("kpiDangerTarget"),
    kpiWaterBar: document.getElementById("kpiWaterBar"),
    kpiWaterSub: document.getElementById("kpiWaterSub"),
    kpiRiskScore: document.getElementById("kpiRiskScore"),
    kpiAlertBadge: document.getElementById("kpiAlertBadge"),
    kpiRiskSub: document.getElementById("kpiRiskSub"),
    gaugeArc: document.getElementById("gaugeArc"),

    satMapContainer: document.getElementById("satMapContainer"),
    satelliteMapCanvas: document.getElementById("satelliteMapCanvas"),
    satMapTooltip: document.getElementById("satMapTooltip"),
    satMapCoords: document.getElementById("satMapCoords"),
    btnToggleCloudOverlay: document.getElementById("btnToggleCloudOverlay"),
    btnMapZoomIn: document.getElementById("btnMapZoomIn"),
    btnMapZoomOut: document.getElementById("btnMapZoomOut"),
    btnMapFitAll: document.getElementById("btnMapFitAll"),
    btnMapFocusActive: document.getElementById("btnMapFocusActive"),

    breakdownTotalScore: document.getElementById("breakdownTotalScore"),
    srcRainReading: document.getElementById("srcRainReading"),
    srcRainContrib: document.getElementById("srcRainContrib"),
    srcRainBar: document.getElementById("srcRainBar"),
    srcRainSub: document.getElementById("srcRainSub"),
    srcRainNote: document.getElementById("srcRainNote"),

    srcSoilReading: document.getElementById("srcSoilReading"),
    srcSoilContrib: document.getElementById("srcSoilContrib"),
    srcSoilBar: document.getElementById("srcSoilBar"),
    srcSoilSub: document.getElementById("srcSoilSub"),

    srcGaugeReading: document.getElementById("srcGaugeReading"),
    srcGaugeContrib: document.getElementById("srcGaugeContrib"),
    srcGaugeBar: document.getElementById("srcGaugeBar"),
    srcGaugeSub: document.getElementById("srcGaugeSub"),
    srcGaugeNote: document.getElementById("srcGaugeNote"),

    srcTerrainReading: document.getElementById("srcTerrainReading"),
    srcTerrainContrib: document.getElementById("srcTerrainContrib"),
    srcTerrainBar: document.getElementById("srcTerrainBar"),
    srcTerrainSub: document.getElementById("srcTerrainSub"),
    srcTerrainCover: document.getElementById("srcTerrainCover"),

    sliderRainfall: document.getElementById("sliderRainfall"),
    sliderSoil: document.getElementById("sliderSoil"),
    sliderWater: document.getElementById("sliderWater"),
    sliderRiseRate: document.getElementById("sliderRiseRate"),
    valSliderRainfall: document.getElementById("valSliderRainfall"),
    valSliderSoil: document.getElementById("valSliderSoil"),
    valSliderWater: document.getElementById("valSliderWater"),
    valSliderRiseRate: document.getElementById("valSliderRiseRate"),
    sliderDangerMarker: document.getElementById("sliderDangerMarker"),
    btnResetWhatIf: document.getElementById("btnResetWhatIf"),
    btnSimulateSpike: document.getElementById("btnSimulateSpike"),
    btnSimulateGlof: document.getElementById("btnSimulateGlof"),
    whatIfScore: document.getElementById("whatIfScore"),
    whatIfBadge: document.getElementById("whatIfBadge"),
    whatIfAdvice: document.getElementById("whatIfAdvice"),

    hydroChartCanvas: document.getElementById("hydroChart"),
    sourceChartCanvas: document.getElementById("sourceChart"),
    hydroChartSubtitle: document.getElementById("hydroChartSubtitle"),
    hydroDangerPill: document.getElementById("hydroDangerPill"),
    btnChartBar: document.getElementById("btnChartBar"),
    btnChartRadar: document.getElementById("btnChartRadar"),

    eventLogList: document.getElementById("eventLogList"),
    btnClearLog: document.getElementById("btnClearLog"),

    stationSearch: document.getElementById("stationSearch"),
    regionFilter: document.getElementById("regionFilter"),
    riskFilterButtons: document.querySelectorAll("[data-risk-filter]"),
    tableCount: document.getElementById("tableCount"),
    tableTotal: document.getElementById("tableTotal"),
    stationsTableBody: document.getElementById("stationsTableBody"),
    emptyTableState: document.getElementById("emptyTableState"),
    btnClearFilters: document.getElementById("btnClearFilters"),

    capAlertModal: document.getElementById("capAlertModal"),
    capJsonPreview: document.getElementById("capJsonPreview"),
    capDispatchFeedback: document.getElementById("capDispatchFeedback"),
    btnDownloadCapJson: document.getElementById("btnDownloadCapJson"),
    btnBroadcastCap: document.getElementById("btnBroadcastCap")
  };

  function getSelectedStation() {
    return STATIONS.find((s) => s.id === state.selectedStationId) || STATIONS[0];
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTimeNow() {
    const now = new Date();
    return now.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour12: false
    });
  }

  function updateIstClock() {
    dom.istClock.textContent = `${formatTimeNow()} IST`;
  }

  /**
   * Evaluates a station with optional live telemetry micro-jitter applied.
   */
  function evaluateStationWithLive(station) {
    const base = evaluateStation(station, state.scenarioKey);
    const offset = state.liveOffsets[station.id];
    if (!offset) {
      return base;
    }

    const hourlyRainfall = base.telemetry.hourlyRainfall.slice();
    const hourlyWaterLevel = base.telemetry.hourlyWaterLevel.slice();
    const lastIdx = hourlyRainfall.length - 1;

    hourlyRainfall[lastIdx] = Math.max(0, Math.round(hourlyRainfall[lastIdx] + offset.rainDelta));
    hourlyWaterLevel[lastIdx] = Math.max(
      0.4,
      Number((hourlyWaterLevel[lastIdx] + offset.levelDelta).toFixed(2))
    );

    const currentRain = hourlyRainfall[lastIdx];
    const peakRain = Math.max(...hourlyRainfall);
    const threeHrAccum =
      hourlyRainfall[lastIdx] + hourlyRainfall[lastIdx - 1] + hourlyRainfall[lastIdx - 2];
    const currentLevel = hourlyWaterLevel[lastIdx];
    const riseRate = Number(Math.max(0, currentLevel - hourlyWaterLevel[lastIdx - 1]).toFixed(2));
    const soilMoisture = Math.min(100, Math.max(15, base.telemetry.soilMoisture + offset.soilDelta));

    const evaluation = evaluateRisk({
      rainfallMmHr: currentRain,
      threeHrAccumMm: threeHrAccum,
      soilMoisturePct: soilMoisture,
      antecedentWetness: base.telemetry.antecedentWetness,
      waterLevelM: currentLevel,
      dangerThresholdM: station.dangerThresholdM,
      riseRateMHr: riseRate,
      terrainRiskScore: station.terrainRiskScore,
      slopeDeg: station.slopeDeg
    });

    return {
      station,
      scenarioKey: state.scenarioKey,
      telemetry: {
        ...base.telemetry,
        currentRain,
        peakRain,
        threeHrAccum,
        soilMoisture,
        currentLevel,
        riseRate,
        hourlyRainfall,
        hourlyWaterLevel
      },
      evaluation
    };
  }

  function getActiveDashboardModel() {
    const station = getSelectedStation();
    const baseResult = evaluateStationWithLive(station);

    if (!state.whatIfActive) {
      return baseResult;
    }

    const simRain = Number(state.whatIfValues.rainfallMmHr);
    const simSoil = Number(state.whatIfValues.soilMoisturePct);
    const simWater = Number(state.whatIfValues.waterLevelM);
    const simRise = Number(state.whatIfValues.riseRateMHr);

    const hourlyRainfall = baseResult.telemetry.hourlyRainfall.slice();
    hourlyRainfall[hourlyRainfall.length - 1] = simRain;

    const hourlyWaterLevel = baseResult.telemetry.hourlyWaterLevel.slice();
    hourlyWaterLevel[hourlyWaterLevel.length - 1] = simWater;

    const len = hourlyRainfall.length;
    const threeHrAccum =
      hourlyRainfall[len - 1] + hourlyRainfall[len - 2] + hourlyRainfall[len - 3];

    const evaluation = evaluateRisk({
      rainfallMmHr: simRain,
      threeHrAccumMm: threeHrAccum,
      soilMoisturePct: simSoil,
      antecedentWetness: Math.round(simSoil * 0.92),
      waterLevelM: simWater,
      dangerThresholdM: station.dangerThresholdM,
      riseRateMHr: simRise,
      terrainRiskScore: station.terrainRiskScore,
      slopeDeg: station.slopeDeg
    });

    return {
      station,
      scenarioKey: state.scenarioKey,
      telemetry: {
        currentRain: simRain,
        peakRain: Math.max(...hourlyRainfall),
        threeHrAccum,
        soilMoisture: simSoil,
        antecedentWetness: Math.round(simSoil * 0.92),
        currentLevel: simWater,
        riseRate: simRise,
        dangerThresholdM: station.dangerThresholdM,
        warningThresholdM: station.warningThresholdM,
        hourlyRainfall,
        hourlyWaterLevel
      },
      evaluation
    };
  }

  function addLogEntry(levelKey, title, detail) {
    state.logs.unshift({
      time: formatTimeNow(),
      levelKey,
      title,
      detail
    });
    if (state.logs.length > 30) {
      state.logs.pop();
    }
    renderEventLog();
  }

  function renderEventLog() {
    if (state.logs.length === 0) {
      dom.eventLogList.innerHTML =
        '<div class="p-4 text-center small text-muted-custom">No dispatch events logged yet.</div>';
      return;
    }

    dom.eventLogList.innerHTML = state.logs
      .map((entry) => {
        const badgeClass =
          entry.levelKey === "critical"
            ? "badge-risk-critical"
            : entry.levelKey === "high"
            ? "badge-risk-high"
            : entry.levelKey === "moderate"
            ? "badge-risk-moderate"
            : "badge-risk-low";

        return `
          <div class="event-log-item">
            <div>
              <div class="d-flex align-items-center gap-2 mb-1">
                <span class="risk-pill ${badgeClass}">${escapeHtml(entry.levelKey)}</span>
                <strong class="text-emphasis">${escapeHtml(entry.title)}</strong>
              </div>
              <div class="xsmall text-muted-custom">${escapeHtml(entry.detail)}</div>
            </div>
            <span class="font-mono xsmall text-muted-custom text-nowrap">${escapeHtml(entry.time)} IST</span>
          </div>
        `;
      })
      .join("");
  }

  function populateSelectors() {
    dom.stationSelector.innerHTML = "";
    STATIONS.forEach((station) => {
      const opt = document.createElement("option");
      opt.value = station.id;
      opt.textContent = `${station.name} (${station.region})`;
      dom.stationSelector.appendChild(opt);
    });
    dom.stationSelector.value = state.selectedStationId;

    const regions = Array.from(new Set(STATIONS.map((s) => s.region)));
    regions.forEach((region) => {
      const opt = document.createElement("option");
      opt.value = region;
      opt.textContent = region;
      dom.regionFilter.appendChild(opt);
    });
  }

  function syncSlidersToActiveStation() {
    const result = evaluateStationWithLive(getSelectedStation());
    const { telemetry } = result;

    state.whatIfValues = {
      rainfallMmHr: telemetry.currentRain,
      soilMoisturePct: telemetry.soilMoisture,
      waterLevelM: telemetry.currentLevel,
      riseRateMHr: telemetry.riseRate
    };

    dom.sliderRainfall.value = state.whatIfValues.rainfallMmHr;
    dom.sliderSoil.value = state.whatIfValues.soilMoisturePct;
    dom.sliderWater.value = state.whatIfValues.waterLevelM;
    dom.sliderRiseRate.value = state.whatIfValues.riseRateMHr;
    dom.sliderDangerMarker.textContent = `Danger: ${telemetry.dangerThresholdM.toFixed(1)} m`;

    updateSliderLabels();
  }

  function updateSliderLabels() {
    dom.valSliderRainfall.textContent = `${state.whatIfValues.rainfallMmHr} mm/hr`;
    dom.valSliderSoil.textContent = `${state.whatIfValues.soilMoisturePct} %`;
    dom.valSliderWater.textContent = `${Number(state.whatIfValues.waterLevelM).toFixed(2)} m`;
    dom.valSliderRiseRate.textContent = `${Number(state.whatIfValues.riseRateMHr).toFixed(2)} m/hr`;
  }

  function getBannerIconClass(alertKey) {
    switch (alertKey) {
      case "critical":
        return "bi bi-exclamation-octagon-fill";
      case "high":
        return "bi bi-exclamation-triangle-fill";
      case "moderate":
        return "bi bi-info-circle-fill";
      default:
        return "bi bi-shield-check";
    }
  }

  function renderNetworkTriage(evaluatedAll) {
    const counts = { critical: 0, high: 0, moderate: 0, low: 0 };
    let exposedPop = 0;

    evaluatedAll.forEach((item) => {
      const key = item.evaluation.alert.key;
      counts[key] += 1;
      if (key === "critical" || key === "high") {
        exposedPop += item.station.downstreamPop;
      }
    });

    dom.countCritical.textContent = counts.critical;
    dom.countHigh.textContent = counts.high;
    dom.countModerate.textContent = counts.moderate;
    dom.countLow.textContent = counts.low;
    dom.exposedPopTotal.textContent = exposedPop.toLocaleString("en-IN");
  }

  function renderBannerAndKpis(model) {
    const { station, telemetry, evaluation } = model;
    const { alert, totalScore, etaToDanger } = evaluation;

    dom.emergencyBanner.className = `emergency-banner ${alert.bannerClass} mb-4`;
    dom.bannerIcon.className = getBannerIconClass(alert.key);
    dom.bannerAlertBadge.className = `risk-pill ${alert.badgeClass}`;
    dom.bannerAlertBadge.textContent = `${alert.label.toUpperCase()} RISK`;
    dom.bannerStationTag.textContent = `${station.name} — ${station.district}, ${station.region}`;
    dom.bannerCoords.textContent = `${station.lat.toFixed(2)}\u00B0N, ${station.lng.toFixed(2)}\u00B0E`;
    dom.bannerActionText.textContent = alert.action;
    dom.bannerEvacZone.textContent = station.evacuationZone;
    dom.bannerPop.textContent = `~${station.downstreamPop.toLocaleString("en-IN")}`;
    dom.bannerEta.textContent = etaToDanger;
    dom.bannerLeadTime.textContent = alert.leadTime;
    dom.bannerScore.textContent = `${totalScore} / 100`;

    dom.whatIfIndicator.classList.toggle("d-none", !state.whatIfActive);
    dom.btnBannerReset.classList.toggle("d-none", !state.whatIfActive);

    // KPI 1: Rainfall
    dom.kpiRainfallValue.textContent = telemetry.currentRain;
    const rainPct = Math.min(100, Math.round((telemetry.currentRain / 100) * 100));
    dom.kpiRainBar.style.width = `${rainPct}%`;
    dom.kpiRainBar.className = `progress-bar ${
      telemetry.currentRain >= 75 ? "bg-danger" : telemetry.currentRain >= 35 ? "bg-warning" : "bg-primary"
    }`;
    dom.kpiRainfallSub.textContent = `12h Peak: ${telemetry.peakRain} mm/hr \u2022 3h Total: ${telemetry.threeHrAccum} mm`;

    // KPI 2: Soil Saturation
    dom.kpiSoilValue.textContent = telemetry.soilMoisture;
    dom.kpiSoilBar.style.width = `${Math.min(100, telemetry.soilMoisture)}%`;
    dom.kpiSoilBar.className = `progress-bar ${
      telemetry.soilMoisture >= 80
        ? "bg-danger"
        : telemetry.soilMoisture >= 60
        ? "bg-warning"
        : "bg-success"
    }`;
    dom.kpiSoilSub.textContent = `Antecedent Wetness Index: ${telemetry.antecedentWetness}/100`;

    // KPI 3: Water Level
    const levelRatioPct = Math.min(
      100,
      Math.round((telemetry.currentLevel / telemetry.dangerThresholdM) * 100)
    );
    dom.kpiWaterValue.textContent = telemetry.currentLevel.toFixed(2);
    dom.kpiDangerTarget.textContent = `/ ${telemetry.dangerThresholdM.toFixed(1)} m danger`;
    dom.kpiWaterBar.style.width = `${levelRatioPct}%`;
    dom.kpiWaterBar.className = `progress-bar ${
      telemetry.currentLevel >= telemetry.dangerThresholdM
        ? "bg-danger"
        : telemetry.currentLevel >= telemetry.warningThresholdM
        ? "bg-warning"
        : "bg-info"
    }`;
    dom.kpiWaterSub.textContent = `Rise: +${telemetry.riseRate.toFixed(2)} m/hr \u2022 ${etaToDanger}`;

    // KPI 4: SVG Risk Gauge
    dom.kpiRiskScore.textContent = totalScore;
    dom.kpiAlertBadge.className = `risk-pill ${alert.badgeClass}`;
    dom.kpiAlertBadge.textContent = alert.label;
    dom.kpiRiskSub.textContent = `Slope: ${station.slopeDeg}\u00B0 \u2022 Elev: ${station.elevationM.toLocaleString()} m`;

    const arcLength = 220;
    const offset = arcLength - (totalScore / 100) * arcLength;
    dom.gaugeArc.style.strokeDashoffset = offset.toFixed(1);
    dom.gaugeArc.style.stroke = alert.color;
  }

  function renderMultiSourceBreakdown(model) {
    const { station, telemetry, evaluation } = model;
    const { subScores, contributions, totalScore, alert } = evaluation;

    dom.breakdownTotalScore.textContent = totalScore;

    dom.srcRainReading.textContent = `${telemetry.currentRain} mm/hr`;
    dom.srcRainContrib.textContent = `+${contributions.rainfall.toFixed(1)} pts`;
    dom.srcRainBar.style.width = `${subScores.rainfall}%`;
    dom.srcRainSub.textContent = `${subScores.rainfall}/100`;
    dom.srcRainNote.textContent = `3-hr cumulative: ${telemetry.threeHrAccum} mm`;

    dom.srcSoilReading.textContent = `${telemetry.soilMoisture}%`;
    dom.srcSoilContrib.textContent = `+${contributions.soil.toFixed(1)} pts`;
    dom.srcSoilBar.style.width = `${subScores.soil}%`;
    dom.srcSoilSub.textContent = `${subScores.soil}/100`;

    dom.srcGaugeReading.textContent = `${telemetry.currentLevel.toFixed(2)} / ${telemetry.dangerThresholdM.toFixed(1)} m`;
    dom.srcGaugeContrib.textContent = `+${contributions.gauge.toFixed(1)} pts`;
    dom.srcGaugeBar.style.width = `${subScores.gauge}%`;
    dom.srcGaugeSub.textContent = `${subScores.gauge}/100`;
    dom.srcGaugeNote.textContent = `Rise velocity: +${telemetry.riseRate.toFixed(2)} m/hr`;

    dom.srcTerrainReading.textContent = `${station.slopeDeg}\u00B0 slope`;
    dom.srcTerrainContrib.textContent = `+${contributions.terrain.toFixed(1)} pts`;
    dom.srcTerrainBar.style.width = `${subScores.terrain}%`;
    dom.srcTerrainSub.textContent = `${subScores.terrain}/100`;
    dom.srcTerrainCover.textContent = `${station.landCover} (${station.basinAreaKm2} km\u00B2)`;

    dom.whatIfScore.textContent = totalScore;
    dom.whatIfBadge.className = `risk-pill ${alert.badgeClass}`;
    dom.whatIfBadge.textContent = alert.label;
    dom.whatIfAdvice.textContent = state.whatIfActive
      ? `Override active (${alert.leadTime} lead | ${evaluation.etaToDanger}): ${alert.action}`
      : `Baseline telemetry for ${station.name}. Adjust sliders or pick a preset above.`;
  }

  function getChartColors() {
    const isDark = state.theme === "dark";
    return {
      text: isDark ? "#cbd5e1" : "#334155",
      grid: isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(15, 23, 42, 0.08)",
      capTrack: isDark ? "rgba(30, 41, 59, 0.9)" : "rgba(226, 232, 240, 0.85)"
    };
  }

  function renderCharts(model) {
    if (typeof Chart === "undefined") {
      return;
    }

    const palette = getChartColors();
    const { station, telemetry, evaluation } = model;
    const dangerSeries = TIMESTAMPS.map(() => telemetry.dangerThresholdM);
    const warningSeries = TIMESTAMPS.map(() => telemetry.warningThresholdM);

    dom.hydroChartSubtitle.textContent = `${station.name} (${station.river}) \u2022 ${
      state.whatIfActive
        ? "What-If Stress Simulation"
        : state.scenarioKey === "cloudburst"
        ? "Heavy Cloudburst Scenario"
        : "Normal Monsoon Scenario"
    }`;
    dom.hydroDangerPill.textContent = `Danger: ${telemetry.dangerThresholdM.toFixed(1)} m`;

    if (hydroChartInstance) {
      hydroChartInstance.destroy();
    }

    hydroChartInstance = new Chart(dom.hydroChartCanvas.getContext("2d"), {
      data: {
        labels: TIMESTAMPS,
        datasets: [
          {
            type: "bar",
            label: "Rainfall (mm/hr)",
            data: telemetry.hourlyRainfall,
            yAxisID: "yRain",
            backgroundColor: "rgba(59, 130, 246, 0.42)",
            borderColor: "rgba(59, 130, 246, 0.95)",
            borderWidth: 1,
            borderRadius: 4,
            order: 3
          },
          {
            type: "line",
            label: "Stream Level (m)",
            data: telemetry.hourlyWaterLevel,
            yAxisID: "yLevel",
            borderColor: "#06b6d4",
            backgroundColor: "rgba(6, 182, 212, 0.16)",
            borderWidth: 3,
            pointRadius: 3.5,
            pointHoverRadius: 6,
            fill: true,
            tension: 0.32,
            order: 1
          },
          {
            type: "line",
            label: "Danger Threshold (m)",
            data: dangerSeries,
            yAxisID: "yLevel",
            borderColor: "#ef4444",
            borderWidth: 2,
            borderDash: [6, 4],
            pointRadius: 0,
            fill: false,
            order: 0
          },
          {
            type: "line",
            label: "Warning Level (m)",
            data: warningSeries,
            yAxisID: "yLevel",
            borderColor: "#f59e0b",
            borderWidth: 1.5,
            borderDash: [3, 3],
            pointRadius: 0,
            fill: false,
            order: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 250 },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            position: "top",
            labels: { color: palette.text, boxWidth: 12, usePointStyle: true }
          }
        },
        scales: {
          x: {
            ticks: { color: palette.text },
            grid: { display: false }
          },
          yLevel: {
            type: "linear",
            position: "left",
            beginAtZero: true,
            suggestedMax: Math.max(telemetry.dangerThresholdM + 1.2, ...telemetry.hourlyWaterLevel),
            ticks: { color: palette.text },
            grid: { color: palette.grid },
            title: { display: true, text: "Water Level (m)", color: palette.text }
          },
          yRain: {
            type: "linear",
            position: "right",
            beginAtZero: true,
            suggestedMax: 120,
            ticks: { color: palette.text },
            grid: { drawOnChartArea: false },
            title: { display: true, text: "Rainfall (mm/hr)", color: palette.text }
          }
        }
      }
    });

    if (sourceChartInstance) {
      sourceChartInstance.destroy();
    }

    const { contributions, subScores } = evaluation;
    const sourceCtx = dom.sourceChartCanvas.getContext("2d");

    if (state.sourceChartMode === "radar") {
      sourceChartInstance = new Chart(sourceCtx, {
        type: "radar",
        data: {
          labels: ["Rainfall (35%)", "Soil Sat. (25%)", "Stream Gauge (25%)", "Terrain/Slope (15%)"],
          datasets: [
            {
              label: "Normalized Hazard Score (0–100)",
              data: [subScores.rainfall, subScores.soil, subScores.gauge, subScores.terrain],
              backgroundColor: "rgba(56, 189, 248, 0.24)",
              borderColor: "#38bdf8",
              pointBackgroundColor: ["#3b82f6", "#f59e0b", "#06b6d4", "#ef4444"],
              borderWidth: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 250 },
          plugins: {
            legend: { labels: { color: palette.text } }
          },
          scales: {
            r: {
              min: 0,
              max: 100,
              ticks: { display: false, stepSize: 25 },
              grid: { color: palette.grid },
              angleLines: { color: palette.grid },
              pointLabels: { color: palette.text, font: { size: 11, weight: "600" } }
            }
          }
        }
      });
      return;
    }

    const maxWeights = [35, 25, 25, 15];
    const activePts = [
      contributions.rainfall,
      contributions.soil,
      contributions.gauge,
      contributions.terrain
    ];
    const remainingCapacity = maxWeights.map((w, i) =>
      Math.max(0, Number((w - activePts[i]).toFixed(1)))
    );

    sourceChartInstance = new Chart(sourceCtx, {
      type: "bar",
      data: {
        labels: ["Rainfall (35%)", "Soil Sat. (25%)", "Stream Gauge (25%)", "Terrain (15%)"],
        datasets: [
          {
            label: "Active Risk Pts",
            data: activePts,
            backgroundColor: ["#3b82f6", "#f59e0b", "#06b6d4", "#ef4444"],
            borderRadius: 4
          },
          {
            label: "Weight Headroom",
            data: remainingCapacity,
            backgroundColor: palette.capTrack,
            borderRadius: 4
          }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 250 },
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: palette.text, boxWidth: 12 }
          },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                const maxW = maxWeights[ctx.dataIndex];
                if (ctx.datasetIndex === 0) {
                  return `Active Contribution: ${ctx.parsed.x} / ${maxW} pts`;
                }
                return `Unused Capacity: ${ctx.parsed.x} pts`;
              }
            }
          }
        },
        scales: {
          x: {
            stacked: true,
            max: 40,
            ticks: { color: palette.text },
            grid: { color: palette.grid },
            title: { display: true, text: "Risk Points (out of 100)", color: palette.text }
          },
          y: {
            stacked: true,
            ticks: { color: palette.text },
            grid: { display: false }
          }
        }
      }
    });
  }

  /**
   * Initializes and refreshes the built-in zero-API Satellite Basin Map.
   */
  function initOrUpdateMap(evaluatedAll, activeModel) {
    if (!dom.satelliteMapCanvas) {
      return;
    }

    if (!satMapController) {
      satMapController = createController({
        canvas: dom.satelliteMapCanvas,
        container: dom.satMapContainer,
        tooltipEl: dom.satMapTooltip,
        coordsEl: dom.satMapCoords,
        onSelectStation: (stationId) => selectStation(stationId, false)
      });
    }

    const effectiveStations = evaluatedAll.map((item) =>
      state.whatIfActive && item.station.id === activeModel.station.id ? activeModel : item
    );

    satMapController.update(effectiveStations, state.selectedStationId);
  }

  function renderStationsTable(evaluatedAll) {
    dom.tableTotal.textContent = evaluatedAll.length;

    const searchTerm = state.filters.search.trim().toLowerCase();
    const filtered = evaluatedAll.filter((item) => {
      const { station, evaluation } = item;
      const matchesRegion =
        state.filters.region === "all" || station.region === state.filters.region;
      const matchesRisk =
        state.filters.risk === "all" || evaluation.alert.key === state.filters.risk;
      const matchesSearch =
        !searchTerm ||
        station.name.toLowerCase().includes(searchTerm) ||
        station.river.toLowerCase().includes(searchTerm) ||
        station.district.toLowerCase().includes(searchTerm) ||
        station.region.toLowerCase().includes(searchTerm) ||
        station.id.toLowerCase().includes(searchTerm);

      return matchesRegion && matchesRisk && matchesSearch;
    });

    dom.tableCount.textContent = filtered.length;
    dom.stationsTableBody.innerHTML = "";

    if (filtered.length === 0) {
      dom.emptyTableState.classList.remove("d-none");
      return;
    }

    dom.emptyTableState.classList.add("d-none");
    filtered.sort((a, b) => b.evaluation.totalScore - a.evaluation.totalScore);

    filtered.forEach((item) => {
      const { station, telemetry, evaluation } = item;
      const isSelected = station.id === state.selectedStationId;

      const tr = document.createElement("tr");
      if (isSelected) {
        tr.classList.add("selected-row");
      }

      tr.innerHTML = `
        <td>
          <div class="fw-semibold text-emphasis">${escapeHtml(station.name)}</div>
          <div class="xsmall text-muted-custom font-mono">
            ${escapeHtml(station.id)} &bull; ${station.elevationM.toLocaleString()}m &bull; ${station.slopeDeg}&deg;
          </div>
        </td>
        <td>
          <div class="small fw-medium text-emphasis">${escapeHtml(station.region)}</div>
          <div class="xsmall text-muted-custom">${escapeHtml(station.river)}</div>
        </td>
        <td class="text-end font-mono">
          <div class="fw-semibold">${telemetry.currentRain} mm/hr</div>
          <div class="xsmall text-muted-custom">Peak ${telemetry.peakRain}</div>
        </td>
        <td class="text-end font-mono">
          <span class="fw-semibold">${telemetry.soilMoisture}%</span>
        </td>
        <td class="text-end font-mono">
          <div class="fw-semibold ${
            telemetry.currentLevel >= telemetry.dangerThresholdM ? "text-danger" : ""
          }">
            ${telemetry.currentLevel.toFixed(2)} / ${telemetry.dangerThresholdM.toFixed(1)}m
          </div>
          <div class="xsmall text-muted-custom">+${telemetry.riseRate.toFixed(2)} m/hr</div>
        </td>
        <td class="text-center">
          <div class="font-mono fw-bold mb-1">${evaluation.totalScore}/100</div>
          <span class="risk-pill ${evaluation.alert.badgeClass}">
            ${escapeHtml(evaluation.alert.label)}
          </span>
        </td>
        <td class="small">
          <div class="font-mono xsmall fw-semibold text-emphasis">${escapeHtml(evaluation.etaToDanger)}</div>
          <div class="xsmall text-muted-custom">Pop: ~${station.downstreamPop.toLocaleString("en-IN")}</div>
        </td>
        <td class="small" style="max-width: 240px;">
          ${escapeHtml(evaluation.alert.action)}
        </td>
        <td class="text-end">
          <button
            type="button"
            class="btn btn-xs ${isSelected ? "btn-info fw-semibold" : "btn-outline-info"}"
          >
            ${isSelected ? "Active" : "Inspect"}
          </button>
        </td>
      `;

      tr.addEventListener("click", () => selectStation(station.id, true));
      dom.stationsTableBody.appendChild(tr);
    });
  }

  function selectStation(stationId, scrollTop) {
    state.selectedStationId = stationId;
    state.whatIfActive = false;
    dom.stationSelector.value = stationId;
    syncSlidersToActiveStation();
    renderAll();
    if (satMapController) {
      satMapController.focusStation(getSelectedStation());
    }
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function renderAll() {
    const evaluatedAll = STATIONS.map((s) => evaluateStationWithLive(s));
    const activeModel = getActiveDashboardModel();

    renderNetworkTriage(evaluatedAll);
    renderBannerAndKpis(activeModel);
    renderMultiSourceBreakdown(activeModel);
    renderCharts(activeModel);
    initOrUpdateMap(evaluatedAll, activeModel);
    renderStationsTable(evaluatedAll);
  }

  function setScenario(scenarioKey) {
    if (state.scenarioKey === scenarioKey && !state.whatIfActive) {
      return;
    }
    state.scenarioKey = scenarioKey;
    state.whatIfActive = false;
    state.liveOffsets = {};

    dom.btnNormalMode.classList.toggle("active", scenarioKey === "normal");
    dom.btnCloudburstMode.classList.toggle("active", scenarioKey === "cloudburst");

    syncSlidersToActiveStation();
    renderAll();

    addLogEntry(
      scenarioKey === "cloudburst" ? "critical" : "low",
      `Scenario Switched: ${scenarioKey === "cloudburst" ? "Heavy Cloudburst" : "Normal Monsoon"}`,
      `Recalculated multi-source risk index across all ${STATIONS.length} hilly sub-watersheds.`
    );
  }

  function handleWhatIfInput() {
    state.whatIfActive = true;
    state.whatIfValues = {
      rainfallMmHr: Number(dom.sliderRainfall.value),
      soilMoisturePct: Number(dom.sliderSoil.value),
      waterLevelM: Number(dom.sliderWater.value),
      riseRateMHr: Number(dom.sliderRiseRate.value)
    };
    updateSliderLabels();

    const evaluatedAll = STATIONS.map((s) => evaluateStationWithLive(s));
    const activeModel = getActiveDashboardModel();
    renderBannerAndKpis(activeModel);
    renderMultiSourceBreakdown(activeModel);
    renderCharts(activeModel);
    initOrUpdateMap(evaluatedAll, activeModel);
  }

  function resetWhatIfOverride() {
    state.whatIfActive = false;
    syncSlidersToActiveStation();
    renderAll();
  }

  function runLiveTick() {
    if (!state.streamActive) {
      return;
    }
    STATIONS.forEach((station) => {
      const rainDelta = Math.round((Math.random() - 0.45) * 4);
      const levelDelta = Number(((Math.random() - 0.45) * 0.06).toFixed(2));
      const soilDelta = Math.round((Math.random() - 0.5) * 2);
      state.liveOffsets[station.id] = { rainDelta, levelDelta, soilDelta };
    });

    if (!state.whatIfActive) {
      syncSlidersToActiveStation();
    }
    renderAll();
  }

  function toggleLiveStream() {
    state.streamActive = !state.streamActive;
    dom.livePulseDot.classList.toggle("live-dot-active", state.streamActive);
    dom.streamIcon.className = state.streamActive ? "bi bi-pause-fill" : "bi bi-play-fill";
    dom.streamLabel.textContent = state.streamActive ? "Live" : "Paused";
  }

  function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", state.theme);
    dom.themeIcon.className = state.theme === "dark" ? "bi bi-sun-fill" : "bi bi-moon-stars-fill";
    renderCharts(getActiveDashboardModel());
  }

  function exportNetworkCsv() {
    const evaluatedAll = STATIONS.map((s) => evaluateStationWithLive(s));
    const headers = [
      "Station_ID",
      "Station_Name",
      "Region",
      "District",
      "River",
      "Scenario",
      "Rainfall_mm_hr",
      "Peak_12h_mm_hr",
      "Soil_Saturation_Pct",
      "Water_Level_m",
      "Danger_Threshold_m",
      "Rise_Rate_m_hr",
      "Slope_Deg",
      "Risk_Score",
      "Alert_Level",
      "Danger_ETA",
      "Downstream_Pop_Exposure",
      "Recommended_Action"
    ];

    const rows = evaluatedAll.map(({ station, scenarioKey, telemetry, evaluation }) => [
      station.id,
      `"${station.name}"`,
      `"${station.region}"`,
      `"${station.district}"`,
      `"${station.river}"`,
      scenarioKey,
      telemetry.currentRain,
      telemetry.peakRain,
      telemetry.soilMoisture,
      telemetry.currentLevel.toFixed(2),
      telemetry.dangerThresholdM.toFixed(1),
      telemetry.riseRate.toFixed(2),
      station.slopeDeg,
      evaluation.totalScore,
      evaluation.alert.label,
      `"${evaluation.etaToDanger}"`,
      station.downstreamPop,
      `"${evaluation.alert.action}"`
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    triggerDownload(csvContent, `SIH26192_SitRep_${state.scenarioKey}.csv`, "text/csv;charset=utf-8;");
    addLogEntry("low", "SitRep CSV Exported", `Downloaded telemetry report for ${STATIONS.length} monitoring basins.`);
  }

  function triggerDownload(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function applyRiskFilter(riskKey) {
    state.filters.risk = riskKey;
    dom.riskFilterButtons.forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-risk-filter") === riskKey);
    });
    renderStationsTable(STATIONS.map((s) => evaluateStationWithLive(s)));
  }

  function bindEvents() {
    dom.stationSelector.addEventListener("change", (e) => {
      selectStation(e.target.value, false);
    });

    dom.btnNormalMode.addEventListener("click", () => setScenario("normal"));
    dom.btnCloudburstMode.addEventListener("click", () => setScenario("cloudburst"));
    dom.btnToggleStream.addEventListener("click", toggleLiveStream);
    dom.btnThemeToggle.addEventListener("click", toggleTheme);
    dom.btnExportCsv.addEventListener("click", exportNetworkCsv);

    dom.btnToggleCloudOverlay.addEventListener("click", () => {
      state.showClouds = !state.showClouds;
      dom.btnToggleCloudOverlay.classList.toggle("active", state.showClouds);
      if (satMapController) {
        satMapController.setShowClouds(state.showClouds);
      }
    });

    dom.btnMapZoomIn.addEventListener("click", () => {
      if (satMapController) satMapController.zoomIn();
    });

    dom.btnMapZoomOut.addEventListener("click", () => {
      if (satMapController) satMapController.zoomOut();
    });

    dom.btnMapFitAll.addEventListener("click", () => {
      if (satMapController) satMapController.fitAll();
    });

    dom.btnMapFocusActive.addEventListener("click", () => {
      if (satMapController) satMapController.focusStation(getSelectedStation());
    });

    [
      dom.sliderRainfall,
      dom.sliderSoil,
      dom.sliderWater,
      dom.sliderRiseRate
    ].forEach((slider) => {
      slider.addEventListener("input", handleWhatIfInput);
    });

    dom.btnResetWhatIf.addEventListener("click", resetWhatIfOverride);
    dom.btnBannerReset.addEventListener("click", resetWhatIfOverride);

    dom.btnSimulateSpike.addEventListener("click", () => {
      const station = getSelectedStation();
      const spikeLevel = Math.min(8.5, Number((station.dangerThresholdM * 1.15).toFixed(2)));
      dom.sliderRainfall.value = 122;
      dom.sliderSoil.value = 93;
      dom.sliderWater.value = spikeLevel;
      dom.sliderRiseRate.value = 0.95;
      handleWhatIfInput();
      addLogEntry(
        "critical",
        `What-If Cloudburst Preset: ${station.name}`,
        `Tested 122 mm/hr cloudburst + 93% saturated soil against ${station.slopeDeg}\u00B0 catchment.`
      );
    });

    dom.btnSimulateGlof.addEventListener("click", () => {
      const station = getSelectedStation();
      const surgeLevel = Math.min(8.5, Number((station.dangerThresholdM * 1.06).toFixed(2)));
      dom.sliderRainfall.value = 24;
      dom.sliderSoil.value = 76;
      dom.sliderWater.value = surgeLevel;
      dom.sliderRiseRate.value = 1.35;
      handleWhatIfInput();
      addLogEntry(
        "high",
        `What-If Upstream Surge Preset: ${station.name}`,
        `Tested rapid +1.35 m/hr upstream channel surge under moderate local rain (24 mm/hr).`
      );
    });

    dom.btnChartBar.addEventListener("click", () => {
      state.sourceChartMode = "bar";
      dom.btnChartBar.classList.add("active");
      dom.btnChartRadar.classList.remove("active");
      renderCharts(getActiveDashboardModel());
    });

    dom.btnChartRadar.addEventListener("click", () => {
      state.sourceChartMode = "radar";
      dom.btnChartRadar.classList.add("active");
      dom.btnChartBar.classList.remove("active");
      renderCharts(getActiveDashboardModel());
    });

    dom.triageChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        const risk = chip.getAttribute("data-quick-filter");
        applyRiskFilter(risk);
        dom.stationsTableBody.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    });

    dom.stationSearch.addEventListener("input", (e) => {
      state.filters.search = e.target.value;
      renderStationsTable(STATIONS.map((s) => evaluateStationWithLive(s)));
    });

    dom.regionFilter.addEventListener("change", (e) => {
      state.filters.region = e.target.value;
      renderStationsTable(STATIONS.map((s) => evaluateStationWithLive(s)));
    });

    dom.riskFilterButtons.forEach((btn) => {
      btn.addEventListener("click", () => applyRiskFilter(btn.getAttribute("data-risk-filter")));
    });

    dom.btnClearFilters.addEventListener("click", () => {
      state.filters = { search: "", region: "all", risk: "all" };
      dom.stationSearch.value = "";
      dom.regionFilter.value = "all";
      applyRiskFilter("all");
    });

    dom.btnClearLog.addEventListener("click", () => {
      state.logs = [];
      renderEventLog();
    });

    dom.capAlertModal.addEventListener("show.bs.modal", () => {
      dom.capDispatchFeedback.classList.add("d-none");
      const payload = generateCapAlertPayload(getActiveDashboardModel());
      dom.capJsonPreview.textContent = JSON.stringify(payload, null, 2);
    });

    dom.btnDownloadCapJson.addEventListener("click", () => {
      const model = getActiveDashboardModel();
      const payload = generateCapAlertPayload(model);
      triggerDownload(
        JSON.stringify(payload, null, 2),
        `CAP_Alert_${model.station.id}.json`,
        "application/json"
      );
    });

    dom.btnBroadcastCap.addEventListener("click", () => {
      const model = getActiveDashboardModel();
      dom.capDispatchFeedback.classList.remove("d-none");
      addLogEntry(
        model.evaluation.alert.key,
        `CAP v1.2 Broadcast Dispatched (${model.station.id})`,
        `Alert sent to ${model.station.evacuationZone} (~${model.station.downstreamPop.toLocaleString(
          "en-IN"
        )} residents). Score: ${model.evaluation.totalScore}/100.`
      );
    });
  }

  function init() {
    updateIstClock();
    setInterval(updateIstClock, 1000);

    populateSelectors();
    syncSlidersToActiveStation();
    bindEvents();

    addLogEntry(
      "moderate",
      "HillFlood EWS Telemetry Online",
      `Initialized 32 multi-source sensors across ${STATIONS.length} Himalayan & Western Ghats basins.`
    );

    renderAll();

    // Gentle live telemetry tick every 4 seconds when stream is active
    streamTimer = setInterval(runLiveTick, 4000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
