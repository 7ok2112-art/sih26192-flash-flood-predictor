/**
 * SIH26192: Flash Flood Prediction for Hilly Regions Using Multi-Source Data
 * File: js/predictor.js
 *
 * Weighted multi-source risk scoring model fusing four telemetry streams:
 *   1. Doppler Radar & AWS Rainfall Intensity + 3-hr accumulation (35%)
 *   2. Soil Moisture Saturation & Antecedent Wetness Index (25%)
 *   3. Upstream River/Stream Gauge Level Ratio & Rise Rate (25%)
 *   4. Terrain, Slope Steepness & Basin Vulnerability (15%)
 *
 * Includes Time-to-Danger threshold ETA estimation and NDMA CAP v1.2
 * alert payload synthesis for emergency dispatch simulation.
 */

window.SIH_PREDICTOR = (function () {
  "use strict";

  const WEIGHTS = {
    rainfall: 0.35,
    soil: 0.25,
    gauge: 0.25,
    terrain: 0.15
  };

  const ALERT_LEVELS = {
    LOW: {
      key: "low",
      label: "Low",
      badgeClass: "badge-risk-low",
      bannerClass: "alert-banner-low",
      color: "#16a34a",
      capSeverity: "Minor",
      capUrgency: "Future",
      minScore: 0,
      leadTime: "> 4 hrs (Nominal)",
      action: "Continue routine AWS, Doppler radar & stream gauge telemetry."
    },
    MODERATE: {
      key: "moderate",
      label: "Moderate",
      badgeClass: "badge-risk-moderate",
      bannerClass: "alert-banner-moderate",
      color: "#d97706",
      capSeverity: "Moderate",
      capUrgency: "Expected",
      minScore: 30,
      leadTime: "1.5 – 3 hrs",
      action: "Issue pre-alert watch; clear drainage culverts & ready SDRF teams."
    },
    HIGH: {
      key: "high",
      label: "High",
      badgeClass: "badge-risk-high",
      bannerClass: "alert-banner-high",
      color: "#ea580c",
      capSeverity: "Severe",
      capUrgency: "Immediate",
      minScore: 55,
      leadTime: "30 – 75 mins",
      action: "Restrict riverbank access; activate downstream sirens & shelter readiness."
    },
    CRITICAL: {
      key: "critical",
      label: "Critical",
      badgeClass: "badge-risk-critical",
      bannerClass: "alert-banner-critical",
      color: "#dc2626",
      capSeverity: "Extreme",
      capUrgency: "Immediate",
      minScore: 75,
      leadTime: "15 – 30 mins",
      action: "IMMEDIATE EVACUATION: Trigger CAP/SMS sirens & evacuate low-lying settlements."
    }
  };

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function computeRainfallSubScore(rainfallMmHr, threeHrAccumMm) {
    const intensityNorm = clamp((rainfallMmHr / 100) * 100, 0, 100);
    if (typeof threeHrAccumMm === "number" && !Number.isNaN(threeHrAccumMm)) {
      const accumNorm = clamp((threeHrAccumMm / 200) * 100, 0, 100);
      return clamp(intensityNorm * 0.72 + accumNorm * 0.28, 0, 100);
    }
    return intensityNorm;
  }

  function computeSoilSubScore(soilMoisturePct, antecedentWetness) {
    const saturationNorm = clamp(((soilMoisturePct - 18) / 77) * 100, 0, 100);
    if (typeof antecedentWetness === "number" && !Number.isNaN(antecedentWetness)) {
      const apiNorm = clamp(antecedentWetness, 0, 100);
      return clamp(saturationNorm * 0.75 + apiNorm * 0.25, 0, 100);
    }
    return saturationNorm;
  }

  function computeGaugeSubScore(waterLevelM, dangerThresholdM, riseRateMHr) {
    const safeThreshold = dangerThresholdM > 0 ? dangerThresholdM : 5.0;
    const ratio = waterLevelM / safeThreshold;
    const levelNorm = clamp(ratio * 80, 0, 100);
    const riseNorm = clamp((Math.max(0, riseRateMHr) / 0.75) * 100, 0, 100);
    return clamp(levelNorm * 0.65 + riseNorm * 0.35, 0, 100);
  }

  function computeTerrainSubScore(terrainRiskScore, slopeDeg) {
    if (typeof terrainRiskScore === "number" && !Number.isNaN(terrainRiskScore)) {
      return clamp(terrainRiskScore, 0, 100);
    }
    return clamp(((slopeDeg - 15) / 30) * 100, 10, 100);
  }

  function classifyRisk(score) {
    if (score >= ALERT_LEVELS.CRITICAL.minScore) return ALERT_LEVELS.CRITICAL;
    if (score >= ALERT_LEVELS.HIGH.minScore) return ALERT_LEVELS.HIGH;
    if (score >= ALERT_LEVELS.MODERATE.minScore) return ALERT_LEVELS.MODERATE;
    return ALERT_LEVELS.LOW;
  }

  /**
   * Computes estimated time until stream breaches danger threshold given current rise rate.
   */
  function computeTimeToDanger(waterLevelM, dangerThresholdM, riseRateMHr) {
    if (waterLevelM >= dangerThresholdM) {
      const excess = (waterLevelM - dangerThresholdM).toFixed(2);
      return `BREACHED (+${excess}m above danger)`;
    }
    if (riseRateMHr <= 0.02) {
      return "Stable (> 6 hrs)";
    }
    const hrsLeft = (dangerThresholdM - waterLevelM) / riseRateMHr;
    const minsLeft = Math.round(hrsLeft * 60);
    if (minsLeft > 360) {
      return "Gradual (> 6 hrs)";
    }
    return `~${minsLeft} mins at current rise`;
  }

  function evaluateRisk(params) {
    const rainSub = computeRainfallSubScore(params.rainfallMmHr, params.threeHrAccumMm);
    const soilSub = computeSoilSubScore(params.soilMoisturePct, params.antecedentWetness);
    const gaugeSub = computeGaugeSubScore(
      params.waterLevelM,
      params.dangerThresholdM,
      params.riseRateMHr
    );
    const terrainSub = computeTerrainSubScore(params.terrainRiskScore, params.slopeDeg || 30);

    const contribRain = Number((rainSub * WEIGHTS.rainfall).toFixed(1));
    const contribSoil = Number((soilSub * WEIGHTS.soil).toFixed(1));
    const contribGauge = Number((gaugeSub * WEIGHTS.gauge).toFixed(1));
    const contribTerrain = Number((terrainSub * WEIGHTS.terrain).toFixed(1));

    const rawTotal =
      rainSub * WEIGHTS.rainfall +
      soilSub * WEIGHTS.soil +
      gaugeSub * WEIGHTS.gauge +
      terrainSub * WEIGHTS.terrain;

    const totalScore = Math.round(clamp(rawTotal, 0, 100));
    const alert = classifyRisk(totalScore);
    const etaToDanger = computeTimeToDanger(
      params.waterLevelM,
      params.dangerThresholdM,
      params.riseRateMHr
    );

    return {
      totalScore,
      alert,
      etaToDanger,
      subScores: {
        rainfall: Math.round(rainSub),
        soil: Math.round(soilSub),
        gauge: Math.round(gaugeSub),
        terrain: Math.round(terrainSub)
      },
      contributions: {
        rainfall: contribRain,
        soil: contribSoil,
        gauge: contribGauge,
        terrain: contribTerrain
      },
      weights: WEIGHTS
    };
  }

  function evaluateStation(station, scenarioKey) {
    const scenario = station.scenarios[scenarioKey] || station.scenarios.normal;
    const len = scenario.hourlyRainfall.length;
    const currentRain = scenario.hourlyRainfall[len - 1];
    const peakRain = Math.max(...scenario.hourlyRainfall);
    const threeHrAccum =
      scenario.hourlyRainfall[len - 1] +
      scenario.hourlyRainfall[len - 2] +
      scenario.hourlyRainfall[len - 3];

    const currentLevel = scenario.hourlyWaterLevel[len - 1];
    const prevLevel = scenario.hourlyWaterLevel[len - 2];
    const riseRate = Number(Math.max(0, currentLevel - prevLevel).toFixed(2));

    const evaluation = evaluateRisk({
      rainfallMmHr: currentRain,
      threeHrAccumMm: threeHrAccum,
      soilMoisturePct: scenario.soilMoisture,
      antecedentWetness: scenario.antecedentWetness,
      waterLevelM: currentLevel,
      dangerThresholdM: station.dangerThresholdM,
      riseRateMHr: riseRate,
      terrainRiskScore: station.terrainRiskScore,
      slopeDeg: station.slopeDeg
    });

    return {
      station,
      scenarioKey,
      telemetry: {
        currentRain,
        peakRain,
        threeHrAccum,
        soilMoisture: scenario.soilMoisture,
        antecedentWetness: scenario.antecedentWetness,
        currentLevel,
        riseRate,
        dangerThresholdM: station.dangerThresholdM,
        warningThresholdM: station.warningThresholdM,
        hourlyRainfall: scenario.hourlyRainfall,
        hourlyWaterLevel: scenario.hourlyWaterLevel
      },
      evaluation
    };
  }

  /**
   * Builds a standards-aligned NDMA / CAP v1.2 emergency alert payload.
   */
  function generateCapAlertPayload(model) {
    const { station, telemetry, evaluation } = model;
    const { alert, totalScore, etaToDanger } = evaluation;
    const nowIso = new Date().toISOString();

    return {
      identifier: `CAP-SIH26192-${station.id}-${Date.now().toString().slice(-6)}`,
      sender: "hillflood-ews@ndma-cwc-sim.in",
      sent: nowIso,
      status: "Exercise",
      msgType: "Alert",
      scope: "Public",
      info: {
        category: "Met / Geo",
        event: `Hilly Flash Flood ${alert.label} Alert`,
        urgency: alert.capUrgency,
        severity: alert.capSeverity,
        certainty: totalScore >= 75 ? "Observed" : totalScore >= 55 ? "Likely" : "Possible",
        headline: `[${alert.label.toUpperCase()} | ${totalScore}/100] Flash Flood Risk in ${station.name}`,
        description:
          `Multi-source fusion detected Rainfall=${telemetry.currentRain} mm/hr, ` +
          `Soil Saturation=${telemetry.soilMoisture}%, River Gauge=${telemetry.currentLevel.toFixed(2)}m ` +
          `(Danger=${telemetry.dangerThresholdM.toFixed(1)}m, Rise=+${telemetry.riseRate.toFixed(2)}m/hr). ` +
          `Threshold ETA: ${etaToDanger}.`,
        instruction: alert.action,
        area: {
          areaDesc: `${station.evacuationZone} (${station.district}, ${station.region})`,
          coordinates: `${station.lat.toFixed(4)}, ${station.lng.toFixed(4)}`,
          estimatedExposedPopulation: station.downstreamPop
        }
      }
    };
  }

  return {
    WEIGHTS,
    ALERT_LEVELS,
    evaluateRisk,
    evaluateStation,
    classifyRisk,
    computeTimeToDanger,
    generateCapAlertPayload
  };
})();
