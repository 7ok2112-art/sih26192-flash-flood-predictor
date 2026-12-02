/**
 * SIH26192: Flash Flood Prediction for Hilly Regions Using Multi-Source Data
 * File: js/satmap.js
 *
 * Self-contained, zero-API interactive Satellite Earth-Observation & Doppler
 * Basin Map rendered locally on HTML5 Canvas. Projects Indian hilly terrains,
 * major mountain rivers, INSAT-style precipitation cloud cells, catchment radii,
 * and clickable station markers without calling any external map tile API.
 */

window.SIH_SATMAP = (function () {
  "use strict";

  // Simplified, geographically faithful India boundary [lat, lng]
  const INDIA_BOUNDARY = [
    [35.5, 76.8], [34.6, 77.9], [33.2, 79.1], [31.8, 78.7], [30.9, 79.9],
    [29.8, 80.5], [28.8, 80.1], [27.9, 81.5], [27.4, 83.4], [26.8, 85.8],
    [26.5, 87.9], [27.1, 88.1], [27.9, 88.6], [27.2, 88.9], [26.8, 89.8],
    [26.9, 91.5], [27.8, 91.9], [28.3, 94.2], [29.1, 95.8], [28.2, 97.1],
    [26.8, 96.3], [25.6, 95.1], [24.2, 94.3], [23.1, 93.3], [22.0, 92.9],
    [23.7, 92.2], [24.1, 91.2], [25.1, 90.0], [25.3, 88.9], [23.9, 88.7],
    [22.2, 89.0], [21.6, 87.6], [20.8, 86.9], [19.4, 85.1], [17.7, 83.3],
    [16.1, 81.1], [14.4, 80.2], [13.0, 80.3], [10.8, 79.8], [9.2, 79.3],
    [8.1, 77.5], [8.8, 76.6], [10.1, 76.2], [11.8, 75.4], [13.9, 74.6],
    [15.4, 73.8], [17.3, 73.2], [19.1, 72.8], [20.9, 72.8], [21.6, 72.2],
    [20.7, 70.9], [21.9, 69.2], [22.9, 69.0], [23.8, 68.5], [24.3, 70.8],
    [25.6, 70.2], [27.2, 69.6], [28.8, 70.7], [30.1, 73.9], [31.6, 74.6],
    [32.9, 74.3], [34.1, 73.9], [35.0, 74.8]
  ];

  // Surrounding Eurasian / Tibetan continental backdrop for realistic orbital framing
  const EURASIA_BACKDROP = [
    [38.0, 62.0], [38.0, 102.0], [22.0, 102.0], [18.0, 96.0],
    [22.0, 92.0], [26.0, 89.0], [27.5, 83.0], [30.0, 74.0],
    [25.0, 67.0], [25.0, 62.0]
  ];

  // Himalayan & Western Ghats mountain relief polygons
  const HIMALAYAN_ARC = [
    [35.4, 74.2], [35.6, 77.5], [33.8, 79.4], [31.4, 79.8],
    [29.5, 81.2], [28.1, 85.2], [28.0, 88.9], [28.8, 94.8],
    [28.0, 97.2], [26.6, 95.8], [26.9, 91.5], [26.7, 88.2],
    [27.8, 84.5], [29.1, 80.5], [30.4, 78.2], [32.3, 76.2],
    [33.8, 74.5]
  ];

  const WESTERN_GHATS_RIDGE = [
    [19.5, 73.3], [17.4, 73.6], [15.2, 74.3], [13.2, 75.2],
    [11.4, 76.1], [9.8, 77.2], [8.5, 77.5], [8.6, 77.0],
    [10.2, 76.5], [11.8, 75.7], [13.8, 74.8], [15.8, 73.9],
    [18.1, 73.2], [19.6, 72.9]
  ];

  // Major river corridors rendered on the satellite relief
  const RIVERS = [
    // Satluj / Beas
    [[31.6, 78.8], [31.5, 77.6], [31.9, 77.1], [31.4, 76.1], [30.9, 75.0]],
    // Mandakini / Alaknanda -> Ganga
    [[30.8, 79.1], [30.4, 79.3], [30.1, 78.6], [29.8, 78.2], [28.6, 78.5], [26.8, 80.5], [25.4, 83.2], [24.8, 87.8]],
    // Teesta
    [[27.9, 88.6], [27.5, 88.5], [27.0, 88.4], [26.5, 88.7], [25.6, 89.4]],
    // Nyamjang / Brahmaputra
    [[28.8, 95.3], [27.6, 91.9], [27.1, 93.8], [26.6, 92.6], [26.1, 91.4], [25.6, 90.0]],
    // Chaliyar / Periyar (Western Ghats)
    [[11.6, 76.1], [11.3, 75.8]],
    [[10.1, 77.1], [10.1, 76.2]]
  ];

  function createController(options) {
    const canvas = options.canvas;
    const container = options.container;
    const tooltipEl = options.tooltipEl;
    const coordsEl = options.coordsEl;
    const onSelectStation = options.onSelectStation;

    const ctx = canvas.getContext("2d");

    // View camera state (center lat/lng + zoom multiplier)
    const cam = {
      centerLat: 22.8,
      centerLng: 82.8,
      zoom: 1.0,
      showClouds: true,
      isDragging: false,
      dragMoved: false,
      lastX: 0,
      lastY: 0,
      hoveredStationId: null
    };

    let latestStations = [];
    let latestActiveId = null;
    let screenPins = [];
    let pulsePhase = 0;
    let animFrameId = null;

    function resizeCanvas() {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      return { w, h, dpr };
    }

    /**
     * Projects [lat, lng] to canvas pixel coordinates [x, y].
     */
    function project(lat, lng, w, h) {
      const baseSpanLat = 33.5;
      const cosLat = Math.cos((cam.centerLat * Math.PI) / 180);
      const pxPerDegLat = (h / baseSpanLat) * cam.zoom;
      const pxPerDegLng = pxPerDegLat * cosLat;

      const x = w / 2 + (lng - cam.centerLng) * pxPerDegLng;
      const y = h / 2 - (lat - cam.centerLat) * pxPerDegLat;
      return [x, y];
    }

    function unproject(x, y, w, h) {
      const baseSpanLat = 33.5;
      const cosLat = Math.cos((cam.centerLat * Math.PI) / 180);
      const pxPerDegLat = (h / baseSpanLat) * cam.zoom;
      const pxPerDegLng = pxPerDegLat * cosLat;

      const lng = cam.centerLng + (x - w / 2) / pxPerDegLng;
      const lat = cam.centerLat - (y - h / 2) / pxPerDegLat;
      return [lat, lng];
    }

    function tracePolygon(coords, w, h) {
      ctx.beginPath();
      coords.forEach(([lat, lng], idx) => {
        const [x, y] = project(lat, lng, w, h);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }

    function drawFrame() {
      const { w, h, dpr } = resizeCanvas();
      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Deep orbital ocean background
      const oceanGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      oceanGrad.addColorStop(0, "#0a223d");
      oceanGrad.addColorStop(1, "#040d1a");
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Subtle continental Eurasia backdrop
      tracePolygon(EURASIA_BACKDROP, w, h);
      ctx.fillStyle = "rgba(18, 32, 47, 0.72)";
      ctx.fill();

      // 3. Indian landmass satellite composite fill
      tracePolygon(INDIA_BOUNDARY, w, h);
      const landGrad = ctx.createLinearGradient(0, 0, 0, h);
      landGrad.addColorStop(0, "#24373c");
      landGrad.addColorStop(0.28, "#1b3a2e");
      landGrad.addColorStop(0.65, "#193329");
      landGrad.addColorStop(1, "#132924");
      ctx.fillStyle = landGrad;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.stroke();

      // 4. Mountain Relief Layers (Himalayan Arc + Western Ghats)
      ctx.save();
      tracePolygon(INDIA_BOUNDARY, w, h);
      ctx.clip();

      tracePolygon(HIMALAYAN_ARC, w, h);
      const himGrad = ctx.createLinearGradient(0, 0, w, h * 0.45);
      himGrad.addColorStop(0, "rgba(226, 232, 240, 0.30)");
      himGrad.addColorStop(0.5, "rgba(148, 163, 184, 0.24)");
      himGrad.addColorStop(1, "rgba(203, 213, 225, 0.22)");
      ctx.fillStyle = himGrad;
      ctx.fill();

      tracePolygon(WESTERN_GHATS_RIDGE, w, h);
      ctx.fillStyle = "rgba(52, 211, 153, 0.14)";
      ctx.fill();

      // 5. Major Mountain River Systems
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      RIVERS.forEach((river) => {
        ctx.beginPath();
        river.forEach(([lat, lng], i) => {
          const [x, y] = project(lat, lng, w, h);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = "rgba(56, 189, 248, 0.58)";
        ctx.lineWidth = Math.max(1.2, 1.5 * Math.sqrt(cam.zoom));
        ctx.stroke();
      });
      ctx.restore();

      // 6. Orbital Lat/Lng Graticule
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 0.75;
      ctx.font = "10px 'JetBrains Mono', monospace";
      ctx.fillStyle = "rgba(148, 163, 184, 0.45)";

      for (let lat = 10; lat <= 35; lat += 5) {
        const [, y] = project(lat, cam.centerLng, w, h);
        if (y >= 0 && y <= h) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
          ctx.fillText(`${lat}°N`, 8, y - 3);
        }
      }

      for (let lng = 70; lng <= 95; lng += 5) {
        const [x] = project(cam.centerLat, lng, w, h);
        if (x >= 0 && x <= w) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
          ctx.fillText(`${lng}°E`, x + 3, h - 8);
        }
      }

      // 7. INSAT / Doppler Cloud & Precipitation Cells
      if (cam.showClouds) {
        latestStations.forEach((item) => {
          const { station, telemetry } = item;
          const [x, y] = project(station.lat, station.lng, w, h);
          const rain = telemetry.currentRain;
          const cellRadius = (18 + Math.min(rain, 120) * 0.28) * Math.sqrt(cam.zoom);

          const cloudGrad = ctx.createRadialGradient(x, y, 2, x, y, cellRadius);
          if (rain >= 75) {
            cloudGrad.addColorStop(0, "rgba(239, 68, 68, 0.62)");
            cloudGrad.addColorStop(0.45, "rgba(249, 115, 22, 0.36)");
            cloudGrad.addColorStop(0.8, "rgba(226, 232, 240, 0.18)");
            cloudGrad.addColorStop(1, "rgba(226, 232, 240, 0)");
          } else if (rain >= 35) {
            cloudGrad.addColorStop(0, "rgba(245, 158, 11, 0.48)");
            cloudGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.25)");
            cloudGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
          } else {
            cloudGrad.addColorStop(0, "rgba(56, 189, 248, 0.28)");
            cloudGrad.addColorStop(0.65, "rgba(148, 163, 184, 0.12)");
            cloudGrad.addColorStop(1, "rgba(148, 163, 184, 0)");
          }

          ctx.fillStyle = cloudGrad;
          ctx.beginPath();
          ctx.arc(x, y, cellRadius, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // 8. Monitoring Station Pins & Catchment Rings
      screenPins = [];
      pulsePhase = (pulsePhase + 0.04) % (Math.PI * 2);
      const pulseFactor = (Math.sin(pulsePhase) + 1) * 0.5; // 0..1

      latestStations.forEach((item) => {
        const { station, telemetry, evaluation } = item;
        const [x, y] = project(station.lat, station.lng, w, h);
        const isActive = station.id === latestActiveId;
        const isCritical = evaluation.alert.key === "critical";
        const isHovered = station.id === cam.hoveredStationId;

        const pinRadius = isActive ? 7.5 : isHovered ? 7 : 5.5;

        // Pulsing warning ring for Critical / Active stations
        if (isCritical || isActive) {
          const ringR = pinRadius + 5 + pulseFactor * 9;
          ctx.beginPath();
          ctx.arc(x, y, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = isCritical
            ? `rgba(248, 113, 113, ${0.75 - pulseFactor * 0.55})`
            : `rgba(56, 189, 248, ${0.7 - pulseFactor * 0.5})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Station dot
        ctx.beginPath();
        ctx.arc(x, y, pinRadius, 0, Math.PI * 2);
        ctx.fillStyle = evaluation.alert.color;
        ctx.fill();
        ctx.lineWidth = isActive ? 2.5 : 1.8;
        ctx.strokeStyle = isActive ? "#38bdf8" : "#ffffff";
        ctx.stroke();

        // Compact station label for active/hovered or zoomed in
        if (isActive || isHovered || cam.zoom >= 1.6) {
          const shortName = station.name.split(" (")[0];
          ctx.font = "600 10.5px 'Inter', sans-serif";
          const textW = ctx.measureText(shortName).width;
          const labelX = x + pinRadius + 6;
          const labelY = y + 3;

          ctx.fillStyle = "rgba(7, 13, 25, 0.85)";
          ctx.fillRect(labelX - 4, labelY - 10, textW + 8, 14);
          ctx.fillStyle = isActive ? "#38bdf8" : "#f1f5f9";
          ctx.fillText(shortName, labelX, labelY);
        }

        screenPins.push({ x, y, radius: pinRadius + 6, item });
      });

      ctx.restore();
    }

    function startAnimationLoop() {
      if (animFrameId) return;
      function loop() {
        drawFrame();
        animFrameId = window.requestAnimationFrame(loop);
      }
      animFrameId = window.requestAnimationFrame(loop);
    }

    function findPinAt(mouseX, mouseY) {
      for (let i = screenPins.length - 1; i >= 0; i--) {
        const p = screenPins[i];
        const dx = mouseX - p.x;
        const dy = mouseY - p.y;
        if (dx * dx + dy * dy <= p.radius * p.radius) {
          return p;
        }
      }
      return null;
    }

    function bindEvents() {
      canvas.addEventListener("mousedown", (e) => {
        cam.isDragging = true;
        cam.dragMoved = false;
        cam.lastX = e.clientX;
        cam.lastY = e.clientY;
      });

      window.addEventListener("mouseup", () => {
        cam.isDragging = false;
      });

      canvas.addEventListener("mousemove", (e) => {
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        if (cam.isDragging) {
          const dx = e.clientX - cam.lastX;
          const dy = e.clientY - cam.lastY;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
            cam.dragMoved = true;
          }
          cam.lastX = e.clientX;
          cam.lastY = e.clientY;

          const baseSpanLat = 33.5;
          const cosLat = Math.cos((cam.centerLat * Math.PI) / 180);
          const pxPerDegLat = (rect.height / baseSpanLat) * cam.zoom;
          const pxPerDegLng = pxPerDegLat * cosLat;

          cam.centerLng = Math.min(100, Math.max(66, cam.centerLng - dx / pxPerDegLng));
          cam.centerLat = Math.min(38, Math.max(6, cam.centerLat + dy / pxPerDegLat));
          tooltipEl.classList.add("d-none");
          return;
        }

        // Update live orbital lat/lng coordinate readout
        const [lat, lng] = unproject(mx, my, rect.width, rect.height);
        coordsEl.textContent = `${lat.toFixed(2)}\u00B0N, ${lng.toFixed(2)}\u00B0E`;

        // Hover hit-test
        const hit = findPinAt(mx, my);
        if (hit) {
          canvas.style.cursor = "pointer";
          cam.hoveredStationId = hit.item.station.id;
          const { station, telemetry, evaluation } = hit.item;
          tooltipEl.innerHTML = `
            <div class="fw-bold text-info">${station.name}</div>
            <div class="font-mono">Risk: <strong>${evaluation.totalScore}/100</strong> (${evaluation.alert.label})</div>
            <div>Rain: ${telemetry.currentRain} mm/hr &bull; Level: ${telemetry.currentLevel.toFixed(2)}m</div>
            <div class="text-secondary">${evaluation.etaToDanger}</div>
          `;
          tooltipEl.style.left = `${Math.min(rect.width - 210, mx + 12)}px`;
          tooltipEl.style.top = `${Math.max(10, my - 24)}px`;
          tooltipEl.classList.remove("d-none");
        } else {
          canvas.style.cursor = "grab";
          cam.hoveredStationId = null;
          tooltipEl.classList.add("d-none");
        }
      });

      canvas.addEventListener("mouseleave", () => {
        cam.hoveredStationId = null;
        tooltipEl.classList.add("d-none");
      });

      canvas.addEventListener("click", (e) => {
        if (cam.dragMoved) return;
        const rect = canvas.getBoundingClientRect();
        const hit = findPinAt(e.clientX - rect.left, e.clientY - rect.top);
        if (hit && typeof onSelectStation === "function") {
          onSelectStation(hit.item.station.id);
        }
      });

      canvas.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.18 : 0.85;
          cam.zoom = Math.min(6.0, Math.max(0.85, cam.zoom * factor));
        },
        { passive: false }
      );
    }

    bindEvents();
    startAnimationLoop();

    return {
      update(evaluatedAll, activeStationId) {
        latestStations = evaluatedAll;
        latestActiveId = activeStationId;
      },
      zoomIn() {
        cam.zoom = Math.min(6.0, cam.zoom * 1.3);
      },
      zoomOut() {
        cam.zoom = Math.max(0.85, cam.zoom * 0.77);
      },
      fitAll() {
        cam.centerLat = 22.8;
        cam.centerLng = 82.8;
        cam.zoom = 1.0;
      },
      focusStation(station) {
        if (!station) return;
        cam.centerLat = station.lat;
        cam.centerLng = station.lng;
        cam.zoom = 2.6;
      },
      setShowClouds(show) {
        cam.showClouds = Boolean(show);
      }
    };
  }

  return {
    createController
  };
})();
