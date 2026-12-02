/**
 * SIH26192: Flash Flood Prediction for Hilly Regions Using Multi-Source Data
 * File: js/data.js
 *
 * Simulated multi-source telemetry datasets for 8 representative Indian hilly
 * sub-watersheds across the Himalayas and Western Ghats. Includes geographic
 * coordinates for GIS mapping, downstream exposure context, and two scenarios:
 *   - "normal": Typical monsoon conditions
 *   - "cloudburst": Severe convective cloudburst / intense orographic rainfall
 *
 * NOTE: All readings are synthetic/simulated for demonstration and evaluation.
 */

window.SIH_DATA = (function () {
  "use strict";

  // 12-hour rolling window labels (relative to current observation time T-0)
  const TIMESTAMPS = [
    "-11h", "-10h", "-09h", "-08h", "-07h", "-06h",
    "-05h", "-04h", "-03h", "-02h", "-01h", "Now"
  ];

  const STATIONS = [
    {
      id: "UK-KED-01",
      name: "Kedarnath Valley (Mandakini)",
      region: "Uttarakhand",
      district: "Rudraprayag",
      river: "Mandakini River",
      lat: 30.7346,
      lng: 79.0669,
      elevationM: 3583,
      slopeDeg: 38,
      basinAreaKm2: 64.5,
      landCover: "Alpine / Glacio-Fluvial Scree",
      downstreamPop: 18500,
      evacuationZone: "Sonprayag – Gaurikund Corridor",
      terrainRiskScore: 88,
      warningThresholdM: 3.6,
      dangerThresholdM: 4.8,
      scenarios: {
        normal: {
          hourlyRainfall: [4, 6, 5, 8, 12, 14, 11, 9, 10, 12, 11, 13],
          hourlyWaterLevel: [1.8, 1.85, 1.9, 1.95, 2.05, 2.15, 2.2, 2.22, 2.25, 2.3, 2.35, 2.4],
          soilMoisture: 54,
          antecedentWetness: 48
        },
        cloudburst: {
          hourlyRainfall: [12, 16, 22, 28, 35, 44, 58, 72, 88, 96, 108, 114],
          hourlyWaterLevel: [2.1, 2.2, 2.35, 2.55, 2.8, 3.1, 3.45, 3.85, 4.25, 4.65, 5.05, 5.42],
          soilMoisture: 91,
          antecedentWetness: 86
        }
      }
    },
    {
      id: "UK-CHM-02",
      name: "Chamoli Gorge (Alaknanda)",
      region: "Uttarakhand",
      district: "Chamoli",
      river: "Alaknanda River",
      lat: 30.4094,
      lng: 79.3228,
      elevationM: 1920,
      slopeDeg: 34,
      basinAreaKm2: 112.0,
      landCover: "Steep Scrub & Terrace Slope",
      downstreamPop: 24200,
      evacuationZone: "Joshimath – Vishnuprayag Lowlands",
      terrainRiskScore: 79,
      warningThresholdM: 4.8,
      dangerThresholdM: 6.2,
      scenarios: {
        normal: {
          hourlyRainfall: [2, 3, 4, 5, 6, 8, 7, 6, 5, 6, 7, 6],
          hourlyWaterLevel: [2.2, 2.22, 2.24, 2.28, 2.32, 2.38, 2.42, 2.44, 2.46, 2.48, 2.5, 2.52],
          soilMoisture: 40,
          antecedentWetness: 36
        },
        cloudburst: {
          hourlyRainfall: [10, 14, 18, 24, 32, 46, 54, 68, 79, 86, 91, 84],
          hourlyWaterLevel: [2.6, 2.7, 2.85, 3.05, 3.3, 3.65, 4.05, 4.5, 4.95, 5.45, 5.9, 6.35],
          soilMoisture: 87,
          antecedentWetness: 81
        }
      }
    },
    {
      id: "HP-KUL-03",
      name: "Kullu Upper Catchment (Beas)",
      region: "Himachal Pradesh",
      district: "Kullu",
      river: "Beas River",
      lat: 31.9579,
      lng: 77.1095,
      elevationM: 1278,
      slopeDeg: 29,
      basinAreaKm2: 148.2,
      landCover: "Coniferous Forest & Valley Floor",
      downstreamPop: 31000,
      evacuationZone: "Manali – Bhuntar Floodplain",
      terrainRiskScore: 68,
      warningThresholdM: 4.2,
      dangerThresholdM: 5.5,
      scenarios: {
        normal: {
          hourlyRainfall: [6, 8, 10, 14, 18, 21, 19, 16, 15, 17, 16, 18],
          hourlyWaterLevel: [2.1, 2.15, 2.25, 2.35, 2.5, 2.65, 2.78, 2.84, 2.88, 2.92, 2.96, 3.02],
          soilMoisture: 61,
          antecedentWetness: 55
        },
        cloudburst: {
          hourlyRainfall: [8, 11, 14, 18, 24, 32, 40, 48, 55, 60, 62, 58],
          hourlyWaterLevel: [2.2, 2.28, 2.38, 2.5, 2.68, 2.9, 3.16, 3.45, 3.74, 4.02, 4.3, 4.55],
          soilMoisture: 74,
          antecedentWetness: 69
        }
      }
    },
    {
      id: "HP-KIN-04",
      name: "Kinnaur Steep Basin (Satluj)",
      region: "Himachal Pradesh",
      district: "Kinnaur",
      river: "Satluj Tributary (Baspa)",
      lat: 31.5396,
      lng: 78.2683,
      elevationM: 2290,
      slopeDeg: 41,
      basinAreaKm2: 83.4,
      landCover: "Fractured Rock & Sparse Shrub",
      downstreamPop: 11800,
      evacuationZone: "Sangla – Karcham Gorge Road",
      terrainRiskScore: 91,
      warningThresholdM: 3.8,
      dangerThresholdM: 5.0,
      scenarios: {
        normal: {
          hourlyRainfall: [1, 2, 2, 3, 4, 6, 5, 4, 3, 4, 5, 4],
          hourlyWaterLevel: [1.5, 1.52, 1.54, 1.55, 1.58, 1.62, 1.65, 1.66, 1.68, 1.7, 1.71, 1.72],
          soilMoisture: 38,
          antecedentWetness: 32
        },
        cloudburst: {
          hourlyRainfall: [6, 9, 14, 19, 27, 36, 48, 63, 75, 83, 89, 92],
          hourlyWaterLevel: [1.6, 1.68, 1.8, 1.98, 2.22, 2.54, 2.94, 3.38, 3.85, 4.32, 4.78, 5.18],
          soilMoisture: 83,
          antecedentWetness: 76
        }
      }
    },
    {
      id: "SK-MAN-05",
      name: "Mangan Upper Basin (Teesta)",
      region: "Sikkim",
      district: "Mangan (North Sikkim)",
      river: "Teesta River",
      lat: 27.5097,
      lng: 88.5222,
      elevationM: 1350,
      slopeDeg: 36,
      basinAreaKm2: 95.8,
      landCover: "Sub-Tropical Montane Forest",
      downstreamPop: 19400,
      evacuationZone: "Chungthang – Dikchu Valley",
      terrainRiskScore: 84,
      warningThresholdM: 4.5,
      dangerThresholdM: 6.0,
      scenarios: {
        normal: {
          hourlyRainfall: [11, 14, 18, 22, 26, 29, 25, 21, 19, 22, 24, 23],
          hourlyWaterLevel: [2.7, 2.78, 2.88, 3.0, 3.15, 3.32, 3.45, 3.52, 3.58, 3.64, 3.7, 3.75],
          soilMoisture: 72,
          antecedentWetness: 68
        },
        cloudburst: {
          hourlyRainfall: [18, 24, 30, 38, 49, 62, 74, 86, 95, 102, 109, 105],
          hourlyWaterLevel: [3.0, 3.18, 3.4, 3.68, 4.02, 4.42, 4.86, 5.32, 5.76, 6.18, 6.52, 6.84],
          soilMoisture: 94,
          antecedentWetness: 90
        }
      }
    },
    {
      id: "AR-TAW-06",
      name: "Tawang Ridge (Nyamjang Chu)",
      region: "Arunachal Pradesh",
      district: "Tawang",
      river: "Nyamjang Chu",
      lat: 27.586,
      lng: 91.8594,
      elevationM: 2669,
      slopeDeg: 33,
      basinAreaKm2: 76.0,
      landCover: "Eastern Himalayan Broadleaf",
      downstreamPop: 9600,
      evacuationZone: "Zemithang – Lumla River Banks",
      terrainRiskScore: 76,
      warningThresholdM: 3.4,
      dangerThresholdM: 4.5,
      scenarios: {
        normal: {
          hourlyRainfall: [3, 4, 6, 7, 9, 8, 7, 6, 6, 7, 8, 7],
          hourlyWaterLevel: [1.5, 1.53, 1.56, 1.6, 1.66, 1.72, 1.75, 1.78, 1.8, 1.82, 1.84, 1.86],
          soilMoisture: 44,
          antecedentWetness: 39
        },
        cloudburst: {
          hourlyRainfall: [7, 10, 14, 19, 25, 33, 41, 48, 54, 58, 59, 54],
          hourlyWaterLevel: [1.7, 1.78, 1.88, 2.02, 2.2, 2.42, 2.68, 2.95, 3.22, 3.46, 3.68, 3.85],
          soilMoisture: 72,
          antecedentWetness: 66
        }
      }
    },
    {
      id: "KL-WAY-07",
      name: "Vythiri Headwaters (Chaliyar)",
      region: "Western Ghats",
      district: "Wayanad",
      river: "Chaliyar Tributary",
      lat: 11.5515,
      lng: 76.0405,
      elevationM: 940,
      slopeDeg: 27,
      basinAreaKm2: 52.3,
      landCover: "Plantation & Lateritic Slope",
      downstreamPop: 22700,
      evacuationZone: "Meppadi – Mundakkai Foothills",
      terrainRiskScore: 71,
      warningThresholdM: 3.1,
      dangerThresholdM: 4.2,
      scenarios: {
        normal: {
          hourlyRainfall: [9, 12, 15, 19, 24, 28, 24, 20, 18, 17, 19, 20],
          hourlyWaterLevel: [1.7, 1.76, 1.84, 1.95, 2.08, 2.24, 2.36, 2.42, 2.46, 2.5, 2.54, 2.58],
          soilMoisture: 68,
          antecedentWetness: 65
        },
        cloudburst: {
          hourlyRainfall: [14, 19, 25, 34, 45, 59, 71, 82, 88, 93, 97, 94],
          hourlyWaterLevel: [1.9, 2.02, 2.18, 2.38, 2.64, 2.96, 3.32, 3.68, 4.02, 4.34, 4.62, 4.86],
          soilMoisture: 93,
          antecedentWetness: 88
        }
      }
    },
    {
      id: "KL-IDK-08",
      name: "Munnar Escarpment (Periyar)",
      region: "Western Ghats",
      district: "Idukki",
      river: "Muthirapuzha Stream",
      lat: 10.0889,
      lng: 77.0595,
      elevationM: 1450,
      slopeDeg: 31,
      basinAreaKm2: 69.1,
      landCover: "Shola Grassland & Tea Estate",
      downstreamPop: 16800,
      evacuationZone: "Devikulam – Old Munnar Basin",
      terrainRiskScore: 74,
      warningThresholdM: 3.9,
      dangerThresholdM: 5.2,
      scenarios: {
        normal: {
          hourlyRainfall: [7, 9, 11, 14, 17, 15, 13, 12, 11, 13, 14, 12],
          hourlyWaterLevel: [1.9, 1.95, 2.02, 2.1, 2.2, 2.28, 2.34, 2.38, 2.4, 2.43, 2.46, 2.48],
          soilMoisture: 62,
          antecedentWetness: 58
        },
        cloudburst: {
          hourlyRainfall: [9, 12, 16, 22, 29, 38, 46, 53, 59, 64, 66, 62],
          hourlyWaterLevel: [2.0, 2.1, 2.22, 2.38, 2.58, 2.82, 3.1, 3.38, 3.66, 3.95, 4.22, 4.45],
          soilMoisture: 77,
          antecedentWetness: 71
        }
      }
    }
  ];

  return {
    TIMESTAMPS,
    STATIONS
  };
})();
