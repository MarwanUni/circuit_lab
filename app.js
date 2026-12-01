/* Pure JS Interactive Trainer Canvas, Breadboard Renderer, Instruments & Controls */
"use strict";

(() => {
  const SCENE_W = 1280;
  const SCENE_H = 720;
  const PSU_RECT = { x: 18, y: 18, w: 342, h: 684 };
  const PATCH_RECT = { x: 378, y: 18, w: 884, h: 684 };
  const POWER_SW = { x: 42, y: 96, w: 52, h: 84 };
  const VAR_KNOB = { x: 214, y: 128, r: 26 };
  const VAR_SLIDER = { x: 172, y: 174, w: 156, h: 16 };

  const PALETTE_SECTIONS = [
    ["SEMICONDUCTORS", [ComponentKind.DIODE_1N4007, ComponentKind.DIODE_AA118, ComponentKind.BRIDGE_RECT]],
    ["REGULATORS (3-PIN)", [ComponentKind.REG_LM317, ComponentKind.REG_LM337]],
    ["RESISTORS & POTS", [
      ComponentKind.RES_100, ComponentKind.RES_220, ComponentKind.RES_330, ComponentKind.RES_430,
      ComponentKind.RES_470, ComponentKind.RES_1K, ComponentKind.RES_2K2, ComponentKind.RES_4K7,
      ComponentKind.RES_10K, ComponentKind.RES_100K, ComponentKind.RES_CUSTOM, ComponentKind.POT_5K,
    ]],
    ["CAPACITORS", [
      ComponentKind.CAP_2200UF, ComponentKind.CAP_1000UF, ComponentKind.CAP_470UF, ComponentKind.CAP_100UF,
      ComponentKind.CAP_10UF, ComponentKind.CAP_1UF, ComponentKind.CAP_470NF, ComponentKind.CAP_100NF,
    ]],
    ["LEDS & SWITCHES", [ComponentKind.LED_RED, ComponentKind.LED_GREEN, ComponentKind.LED_BLUE, ComponentKind.SWITCH_SPST]],
    ["TRANSFORMERS", [ComponentKind.TRAN_2P3S]],
  ];

  // App state
  const states = {
    patch_panel: { psu_power_on: false, variable_dc_voltage: 12.0, board_mode: "patch_panel", wires: [], bridges: [], components: [], _nextId: 1 },
    breadboard: { psu_power_on: false, variable_dc_voltage: 12.0, board_mode: "breadboard", wires: [], bridges: [], components: [], _nextId: 1 },
  };
  const probes = {
    patch_panel: { pos: null, neg: null },
    breadboard: { pos: null, neg: null },
  };

  let activeBoard = "patch_panel";
  let toolMode = ToolMode.PATCH_WIRE;
  let wireColor = "Red";
  let compKind = ComponentKind.DIODE_1N4007;
  let compRot = 0;
  let defaultCustomR = 1000;
  let defaultPowerW = 0.25;
  let pendingWireStart = null;
  let hoveredSocket = null;
  let hoverScenePos = null;
  let draggingSlider = false;
  let flashPhase = false;
  let explicitlyVerified = false;
  let lastSim = null;
  let editingResistorTarget = null;

  const canvas = document.getElementById("boardCanvas");
  const ctx = canvas.getContext("2d");
  const schCanvas = document.getElementById("schematicCanvas");
  const schCtx = schCanvas.getContext("2d");
  const scopeCanvas = document.getElementById("scopeCanvas");
  const scopeCtx = scopeCanvas.getContext("2d");

  const statusTextEl = document.getElementById("statusText");
  const summaryPillEl = document.getElementById("summaryPill");
  const inspectorBadgeEl = document.getElementById("inspectorBadge");
  const inspectorSummaryEl = document.getElementById("inspectorSummary");
  const diagListEl = document.getElementById("diagList");
  const probeCoordsEl = document.getElementById("probeCoords");
  const dcValEl = document.getElementById("dcVal");
  const acValEl = document.getElementById("acVal");
  const vppValEl = document.getElementById("vppVal");

  function curState() { return states[activeBoard]; }
  function curProbes() { return probes[activeBoard]; }
  function allocId(st, pfx) { return `${pfx}_${st._nextId++}`; }
  function setStatus(msg) { statusTextEl.textContent = msg; }

  // Build Socket Maps for both boards
  function buildPsuSockets(sockets, colors, radii) {
    const add = (id, x, y, col, r) => { sockets[id] = { x, y }; colors[id] = col; radii[id] = r; };
    add("psu:+15V", 68, 276, "#dc2626", 9.5);
    add("psu:+12V", 146, 276, "#ea580c", 9.5);
    add("psu:+5V", 224, 276, "#d97706", 9.5);
    add("psu:-15V", 302, 276, "#2563eb", 9.5);
    add("psu:VAR_DC", 78, 394, "#ea580c", 9.5);
    add("psu:24VAC", 78, 512, "#eab308", 9.5);
    add("psu:12VAC", 185, 512, "#eab308", 9.5);
    add("psu:0V", 292, 512, "#64748b", 9.5);
    add("psu:L1", 68, 630, "#92400e", 9.5);
    add("psu:L2", 146, 630, "#15803d", 9.5);
    add("psu:L3", 224, 630, "#1d4ed8", 9.5);
    add("psu:GND", 302, 630, "#16a34a", 9.5);
  }

  function createPatchSocketMap() {
    const sockets = {}, colors = {}, radii = {};
    buildPsuSockets(sockets, colors, radii);
    const add = (id, x, y, col, r) => { sockets[id] = { x, y }; colors[id] = col; radii[id] = r; };
    const x0 = 442, colStep = 71, busPosY = 104, y0 = 172, rowStep = 74, busNegY = 668, subOff = 17.5, busSub = 18;
    for (let c = 0; c < BUS_COUNT; c++) {
      const cx = x0 + c * colStep;
      add(topBusId(c), cx, busPosY, "#dc2626", 8.0);
      add(topBusSubId(c, "L"), cx - busSub, busPosY, "#dc2626", 4.6);
      add(topBusSubId(c, "R"), cx + busSub, busPosY, "#dc2626", 4.6);
      add(botBusId(c), cx, busNegY, "#2563eb", 8.0);
      add(botBusSubId(c, "L"), cx - busSub, busNegY, "#2563eb", 4.6);
      add(botBusSubId(c, "R"), cx + busSub, busNegY, "#2563eb", 4.6);
      for (let r = 0; r < GRID_ROWS.length; r++) {
        const cy = y0 + r * rowStep;
        add(gridSocketId(r, c), cx, cy, "#334155", 7.2);
        add(gridSubSocketId(r, c, "U"), cx, cy - subOff, "#475569", 4.6);
        add(gridSubSocketId(r, c, "R"), cx + subOff, cy, "#475569", 4.6);
        add(gridSubSocketId(r, c, "D"), cx, cy + subOff, "#475569", 4.6);
        add(gridSubSocketId(r, c, "L"), cx - subOff, cy, "#475569", 4.6);
      }
    }
    return { sockets, colors, radii };
  }

  function createBreadboardSocketMap() {
    const sockets = {}, colors = {}, radii = {};
    buildPsuSockets(sockets, colors, radii);
    const add = (id, x, y, col, r) => { sockets[id] = { x, y }; colors[id] = col; radii[id] = r; };
    const x0 = 460, colStep = 30, rowStep = 28, topPosY = 104, topNegY = 132, upY0 = 192, loY0 = 382, botPosY = 562, botNegY = 590;
    for (let c = 1; c <= BB_COLS; c++) {
      const cx = x0 + (c - 1) * colStep;
      add(bbRailId("top", "+", c), cx, topPosY, "#dc2626", 5.0);
      add(bbRailId("top", "-", c), cx, topNegY, "#2563eb", 5.0);
      BB_UPPER_ROWS.forEach((rch, i) => add(bbHoleId(rch, c), cx, upY0 + i * rowStep, "#475569", 5.2));
      BB_LOWER_ROWS.forEach((rch, i) => add(bbHoleId(rch, c), cx, loY0 + i * rowStep, "#475569", 5.2));
      add(bbRailId("bot", "+", c), cx, botPosY, "#dc2626", 5.0);
      add(bbRailId("bot", "-", c), cx, botNegY, "#2563eb", 5.0);
    }
    return { sockets, colors, radii, geo: { x0, colStep, rowStep, topPosY, topNegY, upY0, loY0, botPosY, botNegY } };
  }

  const MAPS = { patch_panel: createPatchSocketMap(), breadboard: createBreadboardSocketMap() };
  function curMap() { return MAPS[activeBoard]; }

  // Hit testing helpers
  function canvasToScene(evt) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / rect.width) * SCENE_W,
      y: ((evt.clientY - rect.top) / rect.height) * SCENE_H,
    };
  }

  function nearestSocket(pt, maxDist = 15) {
    const { sockets, radii } = curMap();
    let inId = null, inD = Infinity;
    for (const [sid, p] of Object.entries(sockets)) {
      const d = Math.hypot(pt.x - p.x, pt.y - p.y);
      if (d <= radii[sid] + 2.5 && d < inD) { inD = d; inId = sid; }
    }
    if (inId) return inId;
    let bestId = null, bestD = maxDist;
    for (const [sid, p] of Object.entries(sockets)) {
      const d = Math.hypot(pt.x - p.x, pt.y - p.y);
      if (d <= bestD) { bestD = d; bestId = sid; }
    }
    return bestId;
  }

  function adjacentBridgePair(pt) {
    const { sockets } = curMap();
    let best = null, bestD = activeBoard === "breadboard" ? 26 : 36;
    if (activeBoard === "breadboard") {
      for (let c = 1; c <= BB_COLS; c++) {
        const s1 = bbHoleId("e", c), s2 = bbHoleId("f", c);
        const p1 = sockets[s1], p2 = sockets[s2];
        const d = Math.hypot(pt.x - (p1.x + p2.x) * 0.5, pt.y - (p1.y + p2.y) * 0.5);
        if (d < bestD) { bestD = d; best = [s1, s2]; }
        if (c < BB_COLS) {
          for (const rch of BB_ALL_ROWS) {
            const a = bbHoleId(rch, c), b = bbHoleId(rch, c + 1);
            const pa = sockets[a], pb = sockets[b];
            const d2 = Math.hypot(pt.x - (pa.x + pb.x) * 0.5, pt.y - (pa.y + pb.y) * 0.5);
            if (d2 < bestD) { bestD = d2; best = [a, b]; }
          }
        }
      }
      return best;
    }
    for (let r = 0; r < GRID_ROWS.length; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (c + 1 < GRID_COLS) {
          const a = gridSocketId(r, c), b = gridSocketId(r, c + 1);
          const pa = sockets[a], pb = sockets[b];
          const d = Math.hypot(pt.x - (pa.x + pb.x) * 0.5, pt.y - (pa.y + pb.y) * 0.5);
          if (d < bestD) { bestD = d; best = [a, b]; }
        }
        if (r + 1 < GRID_ROWS.length) {
          const a = gridSocketId(r, c), b = gridSocketId(r + 1, c);
          const pa = sockets[a], pb = sockets[b];
          const d = Math.hypot(pt.x - (pa.x + pb.x) * 0.5, pt.y - (pa.y + pb.y) * 0.5);
          if (d < bestD) { bestD = d; best = [a, b]; }
        }
      }
    }
    return best;
  }

  function componentPinsAt(pt) {
    const { sockets } = curMap();
    const spec = COMPONENT_SPECS[compKind];
    let best = null;
    let bestD = activeBoard === "breadboard" ? (spec.pinCount >= 4 ? 48 : 40) : (spec.pinCount >= 4 ? 54 : 46);
    const rows = activeBoard === "breadboard" ? BB_ALL_ROWS.length : GRID_ROWS.length;
    const cols = activeBoard === "breadboard" ? BB_COLS : GRID_COLS;
    const fn = activeBoard === "breadboard" ? breadboardFootprintPins : componentFootprintPins;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const pins = fn(r, c, compRot, compKind);
        if (!pins) continue;
        const pts = pins.map((p) => sockets[p]);
        if (pts.some((p) => !p)) continue;
        const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
        const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
        const d = Math.hypot(pt.x - cx, pt.y - cy);
        if (d < bestD) { bestD = d; best = pins; }
      }
    }
    return best;
  }

  function placedCompRect(c, pad = 12) {
    const { sockets } = curMap();
    const pts = compAllPins(c).map((p) => sockets[p]).filter(Boolean);
    if (pts.length < 2) return null;
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x1 = Math.min(...xs) - pad, y1 = Math.min(...ys) - pad;
    return { x: x1, y: y1, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
  }

  function inRect(pt, r) { return r && pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h; }

  function bridgeVisualPts(na, nb) {
    const { sockets } = curMap();
    if (activeBoard === "patch_panel") {
      const pa = parseGridSocket(na), pb = parseGridSocket(nb);
      if (pa && pb) {
        if (pa[0] === pb[0] && Math.abs(pa[1] - pb[1]) === 1) {
          return [sockets[gridSubSocketId(pa[0], Math.min(pa[1], pb[1]), "R")], sockets[gridSubSocketId(pa[0], Math.max(pa[1], pb[1]), "L")]];
        }
        if (pa[1] === pb[1] && Math.abs(pa[0] - pb[0]) === 1) {
          return [sockets[gridSubSocketId(Math.min(pa[0], pb[0]), pa[1], "D")], sockets[gridSubSocketId(Math.max(pa[0], pb[0]), pa[1], "U")]];
        }
      }
    }
    return sockets[na] && sockets[nb] ? [sockets[na], sockets[nb]] : null;
  }

  function wireBezierPts(p1, p2) {
    const sag = Math.min(65, Math.max(24, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.16));
    return [p1, { x: (p1.x + p2.x) * 0.5, y: Math.max(p1.y, p2.y) + sag }, p2];
  }

  // Drawing Helpers
  function roundRect(c, x, y, w, h, r, fill, stroke, lw = 1.2) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
  }

  function drawChassis(x, y, w, h, title, sub, badge) {
    ctx.save();
    roundRect(ctx, x + 2, y + 3, w, h, 9, "rgba(15,23,42,0.1)", null);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#cbd5e1";
    ctx.stroke();
    ctx.clip();

    const grad = ctx.createLinearGradient(x, y, x, y + 44);
    grad.addColorStop(0, "#fb923c");
    grad.addColorStop(0.45, "#f97316");
    grad.addColorStop(1, "#ea580c");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, 44);
    ctx.strokeStyle = "#c2410c";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y + 44);
    ctx.lineTo(x + w, y + 44);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(title, x + 14, y + 15);
    ctx.fillStyle = "#ffedd5";
    ctx.font = '600 10.5px "Segoe UI", sans-serif';
    ctx.fillText(sub, x + 14, y + 32);

    roundRect(ctx, x + w - 96, y + 10, 82, 24, 4, "#9a3412", "#fed7aa", 1.0);
    ctx.fillStyle = "#ffffff";
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.textAlign = "center";
    ctx.fillText(badge, x + w - 55, y + 22);
    ctx.restore();
  }

  function drawBananaSocket(sid) {
    const { sockets, colors, radii } = curMap();
    const pt = sockets[sid], r = radii[sid], col = colors[sid];
    if (sid === hoveredSocket || sid === pendingWireStart) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r + 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(249, 115, 22, 0.37)";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = r > 6 ? 2.0 : 1.4;
    ctx.strokeStyle = col;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
  }

  function drawPsu() {
    const st = curState();
    const isOn = st.psu_power_on, vVar = st.variable_dc_voltage;
    const secBox = (x, y, w, h, cap) => {
      roundRect(ctx, x, y, w, h, 6, "#f8fafc", "#cbd5e1", 1.2);
      ctx.fillStyle = "#475569";
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(cap, x + 10, y + 12);
    };

    secBox(30, 74, 318, 134, "MAINS & VARIABLE DC CONTROL");

    // Glowing Red Power Rocker Switch
    if (isOn) {
      const gw = ctx.createRadialGradient(POWER_SW.x + 26, POWER_SW.y + 42, 4, POWER_SW.x + 26, POWER_SW.y + 42, 54);
      gw.addColorStop(0, "rgba(255,45,45,0.78)");
      gw.addColorStop(0.55, "rgba(239,68,68,0.38)");
      gw.addColorStop(1, "rgba(239,68,68,0)");
      roundRect(ctx, POWER_SW.x - 14, POWER_SW.y - 14, POWER_SW.w + 28, POWER_SW.h + 28, 14, gw, null);
    }
    roundRect(ctx, POWER_SW.x, POWER_SW.y, POWER_SW.w, POWER_SW.h, 5, "#1e293b", "#334155", 1.4);
    const rk = { x: POWER_SW.x + 3.5, y: POWER_SW.y + 3.5, w: POWER_SW.w - 7, h: POWER_SW.h - 7 };
    const rGrad = ctx.createLinearGradient(rk.x, rk.y, rk.x, rk.y + rk.h);
    if (isOn) { rGrad.addColorStop(0, "#ff6b6b"); rGrad.addColorStop(0.45, "#ef4444"); rGrad.addColorStop(1, "#b91c1c"); }
    else { rGrad.addColorStop(0, "#5c1313"); rGrad.addColorStop(0.5, "#450a0a"); rGrad.addColorStop(1, "#2b0606"); }
    roundRect(ctx, rk.x, rk.y, rk.w, rk.h, 4, rGrad, isOn ? "#fecaca" : "#7f1d1d", 1.4);
    ctx.strokeStyle = isOn ? "#ffffff" : "rgba(252,165,165,0.58)";
    ctx.lineWidth = 1.8;
    const cx = rk.x + rk.w / 2;
    ctx.beginPath();
    ctx.moveTo(cx, rk.y + rk.h * 0.27 - 4.5);
    ctx.lineTo(cx, rk.y + rk.h * 0.27 + 4.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, rk.y + rk.h * 0.73, 3.8, 4.4, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#334155";
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("POWER", 68, 190);

    roundRect(ctx, 108, 126, 48, 24, 4, isOn ? "#fee2e2" : "#e2e8f0", isOn ? "#fca5a5" : "#cbd5e1", 1.2);
    ctx.fillStyle = isOn ? "#b91c1c" : "#475569";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillText(isOn ? "ON" : "OFF", 132, 138);

    // Rotary Knob
    ctx.beginPath(); ctx.arc(VAR_KNOB.x, VAR_KNOB.y, VAR_KNOB.r, 0, Math.PI * 2);
    ctx.fillStyle = "#e2e8f0"; ctx.fill(); ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(VAR_KNOB.x, VAR_KNOB.y, VAR_KNOB.r - 5, 0, Math.PI * 2);
    ctx.fillStyle = "#334155"; ctx.fill();
    const ang = ((-225 + (vVar / 30) * 270) * Math.PI) / 180;
    ctx.strokeStyle = "#fb923c"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(VAR_KNOB.x, VAR_KNOB.y);
    ctx.lineTo(VAR_KNOB.x + Math.cos(ang) * (VAR_KNOB.r - 8), VAR_KNOB.y + Math.sin(ang) * (VAR_KNOB.r - 8));
    ctx.stroke();

    // Digital Voltage Box
    roundRect(ctx, 256, 104, 78, 48, 5, "#0f172a", "#cbd5e1", 1.2);
    ctx.fillStyle = isOn ? "#fb923c" : "#94a3b8";
    ctx.font = "bold 15px Consolas, monospace";
    ctx.fillText(vVar.toFixed(1), 295, 121);
    ctx.fillStyle = "#94a3b8";
    ctx.font = 'bold 9.5px "Segoe UI", sans-serif';
    ctx.fillText("VOLTS", 295, 139);

    // Slider Bar
    roundRect(ctx, VAR_SLIDER.x, VAR_SLIDER.y + 5, VAR_SLIDER.w, 6, 3, "#cbd5e1", null);
    const fw = VAR_SLIDER.w * (vVar / 30);
    roundRect(ctx, VAR_SLIDER.x, VAR_SLIDER.y + 5, fw, 6, 3, "#f97316", null);
    ctx.beginPath(); ctx.arc(VAR_SLIDER.x + fw, VAR_SLIDER.y + 8, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff"; ctx.fill(); ctx.strokeStyle = "#ea580c"; ctx.lineWidth = 1.5; ctx.stroke();

    // PSU Terminal Sections
    secBox(30, 222, 318, 102, "FIXED DC OUTPUT");
    secBox(30, 338, 318, 104, "VARIABLE DC OUTPUT");
    roundRect(ctx, 124, 378, 206, 32, 5, "#ffffff", "#cbd5e1", 1.1);
    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 11.5px Consolas, monospace";
    ctx.fillText(`SET: ${vVar.toFixed(1)} V (${isOn ? "ON" : "OFF"})`, 227, 394);
    secBox(30, 456, 318, 104, "AC POWER SUPPLY");
    secBox(30, 574, 318, 104, "THREE-PHASE / GROUND");

    const { sockets } = curMap();
    ctx.font = "bold 11.5px Consolas, monospace";
    for (const t of PSU_TERMINALS) {
      const p = sockets[t.id];
      ctx.fillStyle = "#0f172a";
      ctx.fillText(t.label, p.x, p.y - 19);
      drawBananaSocket(t.id);
    }
  }

  function drawPatchPanelGrid() {
    const { sockets } = MAPS.patch_panel;
    ctx.fillStyle = "#334155";
    ctx.font = "bold 11.5px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let c = 0; c < BUS_COUNT; c++) {
      ctx.fillText(String(c + 1), sockets[topBusId(c)].x, 74);
    }

    const drawBus = (isTop) => {
      const idFn = isTop ? topBusId : botBusId;
      const subFn = isTop ? topBusSubId : botBusSubId;
      const col = isTop ? "#dc2626" : "#2563eb";
      const bg = isTop ? "#fef2f2" : "#eff6ff";
      const bd = isTop ? "#fca5a5" : "#93c5fd";
      const lbl = isTop ? "BUS +" : "BUS -";
      const pL = sockets[subFn(0, "L")], pR = sockets[subFn(BUS_COUNT - 1, "R")];
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(pL.x, pL.y); ctx.lineTo(pR.x, pR.y); ctx.stroke();
      ctx.fillStyle = col; ctx.font = "bold 10.5px Consolas, monospace";
      ctx.fillText(lbl, 400, pL.y);
      ctx.fillText(lbl, 1236, pR.y);
      for (let c = 0; c < BUS_COUNT; c++) {
        const m = idFn(c), cp = sockets[m];
        roundRect(ctx, cp.x - 25, cp.y - 11.5, 50, 23, 6, bg, bd, 1.1);
        ctx.strokeStyle = col; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sockets[subFn(c, "L")].x, cp.y); ctx.lineTo(sockets[subFn(c, "R")].x, cp.y); ctx.stroke();
        drawBananaSocket(subFn(c, "L"));
        drawBananaSocket(m);
        drawBananaSocket(subFn(c, "R"));
      }
    };
    drawBus(true);

    for (let r = 0; r < GRID_ROWS.length; r++) {
      const ry = sockets[gridSocketId(r, 0)].y;
      ctx.fillStyle = "#334155";
      ctx.font = "bold 12px Consolas, monospace";
      ctx.fillText(GRID_ROWS[r], 400, ry);
      ctx.fillText(GRID_ROWS[r], 1236, ry);
      for (let c = 0; c < GRID_COLS; c++) {
        const m = gridSocketId(r, c), cp = sockets[m];
        const net = lastSim?.nets[m];
        let fill = "#f8fafc", stroke = "#cbd5e1";
        if (net?.hasConflict) { fill = "#fef2f2"; stroke = "#ef4444"; }
        else if (net?.isEnergized) { fill = "#f0fdf4"; stroke = "#22c55e"; }
        roundRect(ctx, cp.x - 28, cp.y - 28, 56, 56, 5, fill, stroke, 1.1);
        ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sockets[gridSubSocketId(r, c, "U")].x, sockets[gridSubSocketId(r, c, "U")].y);
        ctx.lineTo(sockets[gridSubSocketId(r, c, "D")].x, sockets[gridSubSocketId(r, c, "D")].y);
        ctx.moveTo(sockets[gridSubSocketId(r, c, "L")].x, sockets[gridSubSocketId(r, c, "L")].y);
        ctx.lineTo(sockets[gridSubSocketId(r, c, "R")].x, sockets[gridSubSocketId(r, c, "R")].y);
        ctx.stroke();

        ctx.fillStyle = "#64748b"; ctx.font = "bold 8.5px Consolas, monospace"; ctx.textAlign = "left";
        ctx.fillText(`${GRID_ROWS[r]}${c + 1}`, cp.x - 25, cp.y - 20);
        ctx.textAlign = "center";

        drawBananaSocket(m);
        for (const d of SUB_SOCKETS) drawBananaSocket(gridSubSocketId(r, c, d));
      }
    }
    drawBus(false);
  }

  function drawBreadboardSurface() {
    const { sockets, geo, colors, radii } = MAPS.breadboard;
    const { x0, colStep, rowStep, topPosY, topNegY, upY0, loY0, botPosY, botNegY } = geo;
    const leftX = x0 - 16, rightX = x0 + (BB_COLS - 1) * colStep + 16;
    const nets = lastSim?.nets || {};
    const hovStrip = hoveredSocket ? bbStripKey(hoveredSocket) : null;

    roundRect(ctx, leftX - 28, 74, rightX - leftX + 56, 560, 8, "#fbfbf7", "#cbd5e1", 1.5);

    const drawHole = (sid) => {
      const p = sockets[sid], r = radii[sid];
      if (sid === hoveredSocket || sid === pendingWireStart) {
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 3.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(249,115,22,0.45)"; ctx.fill();
      }
      roundRect(ctx, p.x - r, p.y - r, r * 2, r * 2, 1.5, "#ffffff", colors[sid], 1.2);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(p.x - r * 0.52, p.y - r * 0.52, r * 1.04, r * 1.04);
    };

    const drawRail = (band, sign, y, col, lbl) => {
      const s0 = bbRailId(band, sign, 1), net = nets[s0], hov = hovStrip === bbStripKey(s0);
      const bg = net?.hasConflict ? "rgba(254,202,202,0.65)" : (hov || net?.isEnergized) ? "rgba(220,252,231,0.65)" : "#f8fafc";
      roundRect(ctx, leftX, y - 10, rightX - leftX, 20, 4, bg, "#e2e8f0", 1);
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(leftX + 4, y); ctx.lineTo(rightX - 4, y); ctx.stroke();
      ctx.fillStyle = col; ctx.font = "bold 13px Consolas, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(lbl, leftX - 14, y); ctx.fillText(lbl, rightX + 14, y);
      for (let c = 1; c <= BB_COLS; c++) drawHole(bbRailId(band, sign, c));
    };

    drawRail("top", "+", topPosY, "#dc2626", "+");
    drawRail("top", "-", topNegY, "#2563eb", "-");

    // DIP Trench
    roundRect(ctx, leftX - 2, 326, rightX - leftX + 4, 34, 4, "#e2e8f0", "#cbd5e1", 1);
    ctx.fillStyle = "#475569"; ctx.font = "bold 10px Consolas, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let c = 1; c <= BB_COLS; c++) {
      const cx = x0 + (c - 1) * colStep;
      if (c === 1 || c % 5 === 0) ctx.fillText(String(c), cx, upY0 - 18);
      ctx.fillText(String(c), cx, 343);
    }

    ctx.font = "bold 11px Consolas, monospace";
    BB_UPPER_ROWS.forEach((rch, i) => {
      const ry = upY0 + i * rowStep;
      ctx.fillText(rch.toUpperCase(), leftX - 14, ry);
      ctx.fillText(rch.toUpperCase(), rightX + 14, ry);
    });
    BB_LOWER_ROWS.forEach((rch, i) => {
      const ry = loY0 + i * rowStep;
      ctx.fillText(rch.toUpperCase(), leftX - 14, ry);
      ctx.fillText(rch.toUpperCase(), rightX + 14, ry);
    });

    for (let c = 1; c <= BB_COLS; c++) {
      const cx = x0 + (c - 1) * colStep;
      for (const [rows, yBase] of [[BB_UPPER_ROWS, upY0], [BB_LOWER_ROWS, loY0]]) {
        const s0 = bbHoleId(rows[0], c), net = nets[s0], hov = hovStrip === bbStripKey(s0);
        let fill = "#f1f5f9", border = "#cbd5e1";
        if (net?.hasConflict) { fill = "rgba(254,202,202,0.7)"; border = "#ef4444"; }
        else if (hov) { fill = "rgba(187,247,208,0.7)"; border = "#16a34a"; }
        else if (net?.isEnergized) { fill = "rgba(220,252,231,0.65)"; border = "#22c55e"; }
        roundRect(ctx, cx - 10, yBase - 11, 20, (rows.length - 1) * rowStep + 22, 4, fill, border, 1);
        for (const rch of rows) drawHole(bbHoleId(rch, c));
      }
    }

    drawRail("bot", "+", botPosY, "#dc2626", "+");
    drawRail("bot", "-", botNegY, "#2563eb", "-");

    ctx.fillStyle = "#64748b";
    ctx.font = '600 10.5px "Segoe UI", sans-serif';
    ctx.fillText("Vertical 5-hole strips (A–E, F–J) tied internally • Center DIP trench isolates A–E from F–J • Horizontal power rails (+/-)", (leftX + rightX) * 0.5, 618);
  }

  function drawBridges() {
    for (const br of curState().bridges) {
      const pts = bridgeVisualPts(br.node_a, br.node_b);
      if (!pts) continue;
      const [p1, p2] = pts;
      if (activeBoard === "breadboard") {
        ctx.strokeStyle = "#15803d"; ctx.lineWidth = 4.2; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      } else {
        const mid = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
        const horiz = Math.abs(p2.x - p1.x) >= Math.abs(p2.y - p1.y);
        if (horiz) roundRect(ctx, mid.x - 16, mid.y - 7, 32, 14, 4, "#22c55e", "#15803d", 1.6);
        else roundRect(ctx, mid.x - 7, mid.y - 16, 14, 32, 4, "#22c55e", "#15803d", 1.6);
      }
    }
  }

  function drawComponentFootprint(kind, pts, opts = {}) {
    const { alpha = 1, brightness = 0, valueRatio = 0.5, switchClosed = true, labelOverride = null, powerLimitW = 0.25, isOverpowered = false } = opts;
    const spec = COMPONENT_SPECS[kind];
    ctx.save();
    ctx.globalAlpha = alpha;

    if (pts.length === 2) {
      const [p1, p2] = pts;
      const mid = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
      const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      ctx.translate(mid.x, mid.y);
      ctx.rotate(ang);
      ctx.strokeStyle = "#475569"; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-dist * 0.5, 0); ctx.lineTo(dist * 0.5, 0); ctx.stroke();
      for (const ex of [-dist * 0.5, dist * 0.5]) {
        ctx.beginPath(); ctx.arc(ex, 0, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#94a3b8"; ctx.fill(); ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.3; ctx.stroke();
      }
      roundRect(ctx, -21, -12, 42, 24, 4, isOverpowered ? "#fee2e2" : "#ffffff", isOverpowered ? "#dc2626" : "#0f172a", isOverpowered ? 1.9 : 1.4);

      const tag = labelOverride || spec.shortLabel;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (spec.category === "resistor") {
        ctx.strokeStyle = isOverpowered ? "#dc2626" : "#15803d"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-13, -3.5);
        for (const [rx, ry] of [[-9, -7], [-5, 0], [-1, -7], [3, 0], [7, -7], [11, -3.5]]) ctx.lineTo(rx, ry);
        ctx.stroke();
        ctx.fillStyle = isOverpowered ? "#991b1b" : "#0f172a";
        ctx.font = "bold 7.5px Consolas, monospace";
        let t = kind === ComponentKind.RES_CUSTOM || powerLimitW !== 0.25 ? `${tag} ${powerLimitW}W` : tag;
        if (isOverpowered) t = `!${tag}!`;
        ctx.fillText(t, 0, 6);
      } else if (spec.category === "diode" || spec.category === "led") {
        const accent = kind === ComponentKind.LED_RED ? "#dc2626" : kind === ComponentKind.LED_BLUE ? "#2563eb" : kind === ComponentKind.LED_GREEN ? "#16a34a" : "#ea580c";
        if (brightness > 0.05 && spec.category === "led") {
          ctx.beginPath(); ctx.arc(0, -2, 16, 0, Math.PI * 2);
          ctx.fillStyle = kind === ComponentKind.LED_RED ? `rgba(239,68,68,${0.68 * brightness})` : kind === ComponentKind.LED_BLUE ? `rgba(59,130,246,${0.72 * brightness})` : `rgba(34,197,94,${0.68 * brightness})`;
          ctx.fill();
        }
        ctx.fillStyle = accent; ctx.strokeStyle = accent; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(6, -2); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(6.5, -7.5); ctx.lineTo(6.5, 3.5); ctx.stroke();
        ctx.fillStyle = "#0f172a"; ctx.font = "bold 8px Consolas, monospace"; ctx.fillText(tag, 0, 7);
      } else if (spec.category === "capacitor") {
        ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-3, -7.5); ctx.lineTo(-3, 3); ctx.moveTo(3, -7.5); ctx.lineTo(3, 3); ctx.stroke();
        if (spec.polarized) {
          ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(-11, -4.5); ctx.lineTo(-7, -4.5); ctx.moveTo(-9, -6.5); ctx.lineTo(-9, -2.5); ctx.stroke();
        }
        ctx.fillStyle = "#0f172a"; ctx.font = "bold 7.5px Consolas, monospace";
        ctx.fillText(spec.polarized ? `+${tag}` : tag, 0, 7);
      } else if (spec.category === "switch") {
        const swCol = switchClosed ? "#16a34a" : "#dc2626";
        ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(-8, -2); ctx.moveTo(8, -2); ctx.lineTo(14, -2); ctx.stroke();
        ctx.strokeStyle = swCol; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-8, -2);
        if (switchClosed) ctx.lineTo(8, -2); else ctx.lineTo(6.5, -8.5);
        ctx.stroke();
        ctx.fillStyle = swCol; ctx.font = "bold 7.5px Consolas, monospace";
        ctx.fillText(switchClosed ? "CLOSED" : "OPEN", 0, 7);
      }
    } else if (pts.length === 3) {
      const [p0, , p2] = pts;
      const mid = { x: (p0.x + p2.x) * 0.5, y: (p0.y + p2.y) * 0.5 };
      const ang = Math.atan2(p2.y - p0.y, p2.x - p0.x);
      const dist = Math.hypot(p2.x - p0.x, p2.y - p0.y);
      ctx.translate(mid.x, mid.y); ctx.rotate(ang);
      ctx.strokeStyle = "#475569"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-dist * 0.5, 0); ctx.lineTo(dist * 0.5, 0); ctx.stroke();
      for (const ex of [-dist * 0.5, 0, dist * 0.5]) {
        ctx.beginPath(); ctx.arc(ex, 0, 4.6, 0, Math.PI * 2);
        ctx.fillStyle = "#94a3b8"; ctx.fill(); ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.2; ctx.stroke();
      }
      const bw = dist * 0.78;
      roundRect(ctx, -bw * 0.5, -13, bw, 26, 4, "#ffffff", "#0f172a", 1.4);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (kind === ComponentKind.POT_5K) {
        ctx.strokeStyle = "#15803d"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-22, -3.5);
        for (const [rx, ry] of [[-17, -7], [-11, 0], [-5, -7], [1, 0], [7, -7], [13, 0], [19, -3.5]]) ctx.lineTo(rx, ry);
        ctx.stroke();
        const wx = -18 + 36 * valueRatio;
        ctx.strokeStyle = "#ea580c"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(wx, 5); ctx.lineTo(wx, -1); ctx.stroke();
        ctx.fillStyle = "#0f172a"; ctx.font = "bold 8px Consolas, monospace";
        ctx.fillText(`5k [${Math.round(valueRatio * 100)}%]`, 0, 7.5);
      } else {
        const accent = kind === ComponentKind.REG_LM317 ? "#16a34a" : "#2563eb";
        roundRect(ctx, -bw * 0.5 + 1.5, -11.5, bw - 3, 5.5, 2, accent, null);
        ctx.fillStyle = "#0f172a"; ctx.font = "bold 9px Consolas, monospace"; ctx.fillText(spec.shortLabel, 0, 0);
        ctx.fillStyle = "#475569"; ctx.font = "bold 7.5px Consolas, monospace";
        ctx.fillText("VI", -bw * 0.36, 7.5); ctx.fillText("ADJ", 0, 7.5); ctx.fillText("VO", bw * 0.36, 7.5);
      }
    } else if (pts.length === 4) {
      const cx = pts.reduce((s, p) => s + p.x, 0) / 4, cy = pts.reduce((s, p) => s + p.y, 0) / 4;
      ctx.strokeStyle = "#475569"; ctx.lineWidth = 2.2;
      for (const p of pts) {
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.6, 0, Math.PI * 2);
        ctx.fillStyle = "#94a3b8"; ctx.fill(); ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.2; ctx.stroke();
      }
      roundRect(ctx, cx - 22, cy - 22, 44, 44, 5, "#ffffff", "#0f172a", 1.4);
      ctx.strokeStyle = "#ea580c"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx, cy - 13); ctx.lineTo(cx + 13, cy); ctx.lineTo(cx, cy + 13); ctx.lineTo(cx - 13, cy); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = "#0f172a"; ctx.font = "bold 9px Consolas, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("BR1", cx, cy);
    } else if (pts.length === 5) {
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      const cx = xs.reduce((a, b) => a + b, 0) / 5, cy = ys.reduce((a, b) => a + b, 0) / 5;
      for (const p of pts) {
        ctx.strokeStyle = "#475569"; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.6, 0, Math.PI * 2);
        ctx.fillStyle = "#94a3b8"; ctx.fill(); ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.2; ctx.stroke();
      }
      const bw = Math.max(54, (Math.max(...xs) - Math.min(...xs)) * 0.72);
      const bh = Math.max(54, (Math.max(...ys) - Math.min(...ys)) * 0.72);
      roundRect(ctx, cx - bw * 0.5, cy - bh * 0.5, bw, bh, 6, "#ffffff", "#0f172a", 1.5);
      ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(cx - 2, cy - bh * 0.3); ctx.lineTo(cx - 2, cy + bh * 0.3); ctx.moveTo(cx + 2, cy - bh * 0.3); ctx.lineTo(cx + 2, cy + bh * 0.3); ctx.stroke();
      ctx.fillStyle = "#0f172a"; ctx.font = "bold 8.5px Consolas, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("TRAN-2P3S", cx, cy - bh * 0.35);
      ctx.fillStyle = "#64748b"; ctx.font = "bold 7.5px Consolas, monospace";
      ctx.fillText("16.6V×2 CT", cx, cy + bh * 0.36);
    }
    ctx.restore();
  }

  function drawWiresAndProbes() {
    const { sockets } = curMap();
    const hasShorts = Boolean(lastSim?.shorts?.length);
    const shortedSocks = lastSim?.shortedSockets || new Set();
    for (const w of curState().wires) {
      const pA = sockets[w.start_socket], pB = sockets[w.end_socket];
      if (!pA || !pB) continue;
      const [p1, ctrl, p2] = wireBezierPts(pA, pB);
      ctx.strokeStyle = "rgba(15,23,42,0.18)"; ctx.lineWidth = 4.2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(p1.x + 1.5, p1.y + 2.5); ctx.quadraticCurveTo(ctrl.x + 1.5, ctrl.y + 2.5, p2.x + 1.5, p2.y + 2.5); ctx.stroke();
      const isSh = hasShorts && (shortedSocks.has(w.start_socket) || shortedSocks.has(w.end_socket));
      const col = isSh && flashPhase ? "#ef4444" : (WIRE_COLORS[w.color_name] || "#e53935");
      ctx.strokeStyle = col; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.quadraticCurveTo(ctrl.x, ctrl.y, p2.x, p2.y); ctx.stroke();
      for (const pt of [p1, p2]) {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.2; ctx.stroke();
      }
    }

    if (hoverScenePos) {
      if (toolMode === ToolMode.PATCH_WIRE && pendingWireStart && sockets[pendingWireStart]) {
        const p1 = sockets[pendingWireStart];
        ctx.save(); ctx.setLineDash([6, 4]);
        ctx.strokeStyle = WIRE_COLORS[wireColor] || "#e53935"; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(hoverScenePos.x, hoverScenePos.y); ctx.stroke();
        ctx.restore();
      } else if (toolMode === ToolMode.COMPONENT) {
        const pins = componentPinsAt(hoverScenePos);
        if (pins) {
          drawComponentFootprint(compKind, pins.map((p) => sockets[p]), {
            alpha: 0.52,
            labelOverride: compKind === ComponentKind.RES_CUSTOM ? formatResistance(defaultCustomR) : null,
            powerLimitW: defaultPowerW,
          });
        }
      }
    }

    const pr = curProbes();
    for (const [sid, sym, col] of [[pr.pos, "+", "#dc2626"], [pr.neg, "-", "#1e293b"]]) {
      if (sid && sockets[sid]) {
        const pt = sockets[sid];
        ctx.beginPath(); ctx.arc(pt.x + 11, pt.y - 11, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.font = "bold 11px Consolas, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(sym, pt.x + 11, pt.y - 11);
      }
    }
  }

  function renderBoard() {
    ctx.clearRect(0, 0, SCENE_W, SCENE_H);
    ctx.fillStyle = "#e8edf2";
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);
    drawChassis(PSU_RECT.x, PSU_RECT.y, PSU_RECT.w, PSU_RECT.h, "MULTI POWER SUPPLY", "Lucas-Nülle Educational Trainer Module", "LN-MPS");
    if (activeBoard === "breadboard") {
      drawChassis(PATCH_RECT.x, PATCH_RECT.y, PATCH_RECT.w, PATCH_RECT.h, "SOLDERLESS BREADBOARD", "830-Style Prototype Board (5-Hole Vertical Strips + Power Rails)", "BB-830");
      drawPsu();
      drawBreadboardSurface();
    } else {
      drawChassis(PATCH_RECT.x, PATCH_RECT.y, PATCH_RECT.w, PATCH_RECT.h, "UNIVERSAL PATCH PANEL", "11 × 7 Isolated Node Blocks (1 Main 4mm + 4 Cardinal Sub-Plugs) + Bus Bars", "11x7 (5-PIN)");
      drawPsu();
      drawPatchPanelGrid();
    }
    drawBridges();
    const { sockets } = curMap();
    for (const c of curState().components) {
      const pts = compAllPins(c).map((p) => sockets[p]);
      if (pts.some((p) => !p)) continue;
      const cs = lastSim?.components[c.id];
      drawComponentFootprint(c.kind, pts, {
        brightness: cs?.brightness || 0,
        valueRatio: c.value_ratio ?? 0.5,
        switchClosed: c.switch_closed !== false,
        labelOverride: compShortLabel(c),
        powerLimitW: c.power_limit_w || 0.25,
        isOverpowered: Boolean(cs?.isOverpowered),
      });
    }
    drawWiresAndProbes();
  }

  function renderSchematic() {
    const w = schCanvas.width, h = schCanvas.height;
    schCtx.clearRect(0, 0, w, h);
    roundRect(schCtx, 1, 1, w - 2, h - 2, 6, "#f8fafc", "#cbd5e1", 1);
    schCtx.fillStyle = "#cbd5e1";
    for (let gx = 12; gx < w - 6; gx += 16) for (let gy = 12; gy < h - 6; gy += 16) schCtx.fillRect(gx, gy, 1.4, 1.4);

    const st = curState();
    if (!st.components.length && !st.wires.length && !st.bridges.length) {
      schCtx.fillStyle = "#64748b"; schCtx.font = '600 11px "Segoe UI", sans-serif';
      schCtx.textAlign = "center"; schCtx.textBaseline = "middle";
      schCtx.fillText("Connect PSU rails & modules to view schematic", w / 2, h / 2);
      return;
    }

    const roots = [];
    const addR = (r) => { if (!roots.includes(r)) roots.push(r); };
    for (const r of Object.values(lastSim.socketToNet)) {
      if (lastSim.nets[r]?.sources?.length) addR(r);
    }
    for (const c of st.components) for (const p of compAllPins(c)) {
      const r = lastSim.socketToNet[p]; if (r) addR(r);
    }

    const supply = [], ground = [], sigs = [];
    let sIdx = 0;
    for (const r of roots) {
      const srcs = lastSim.nets[r]?.sources || [];
      if (srcs.length) {
        const lbl = srcs.join(" / ");
        if (srcs.some((s) => ["0V", "GND", "-15V"].includes(s))) ground.push([r, lbl]);
        else supply.push([r, lbl]);
      } else sigs.push([r, `N${++sIdx}`]);
    }

    const netY = {};
    const topY = supply.length ? 26 : 18, botY = ground.length ? h - 24 : h - 18;
    if (supply.length) {
      supply.forEach(([r]) => { netY[r] = topY; });
      schCtx.strokeStyle = st.psu_power_on ? "#dc2626" : "#64748b"; schCtx.lineWidth = 2;
      schCtx.beginPath(); schCtx.moveTo(46, topY); schCtx.lineTo(w - 18, topY); schCtx.stroke();
      schCtx.fillStyle = st.psu_power_on ? "#dc2626" : "#64748b"; schCtx.font = "bold 10px Consolas, monospace";
      schCtx.textAlign = "left"; schCtx.fillText(supply.map((s) => s[1]).join(" / "), 48, topY - 10);
    }
    if (ground.length) {
      ground.forEach(([r]) => { netY[r] = botY; });
      schCtx.strokeStyle = "#1d4ed8"; schCtx.lineWidth = 2;
      schCtx.beginPath(); schCtx.moveTo(46, botY); schCtx.lineTo(w - 18, botY); schCtx.stroke();
      schCtx.fillStyle = "#1d4ed8"; schCtx.font = "bold 10px Consolas, monospace";
      schCtx.textAlign = "left"; schCtx.fillText(ground.map((s) => s[1]).join(" / "), 48, botY + 12);
    }
    sigs.forEach(([r, lbl], i) => {
      const ny = topY + Math.max(30, botY - topY) * ((i + 1) / (sigs.length + 1));
      netY[r] = ny;
      schCtx.save(); schCtx.setLineDash([4, 3]); schCtx.strokeStyle = "#94a3b8"; schCtx.lineWidth = 1.1;
      schCtx.beginPath(); schCtx.moveTo(46, ny); schCtx.lineTo(w - 18, ny); schCtx.stroke(); schCtx.restore();
      schCtx.fillStyle = "#475569"; schCtx.font = "bold 9px Consolas, monospace"; schCtx.textAlign = "right";
      schCtx.fillText(lbl, 40, ny + 3);
    });

    if (st.components.length) {
      const uw = Math.max(60, w - 74);
      st.components.forEach((c, i) => {
        const bx = 56 + uw * ((i + 0.5) / st.components.length);
        const na = lastSim.socketToNet[c.pin_a], nb = lastSim.socketToNet[c.pin_b];
        let ya = netY[na] ?? topY + 12, yb = netY[nb] ?? botY - 12;
        if (Math.abs(yb - ya) < 24) { ya = topY + 12; yb = botY - 12; }
        const midY = (ya + yb) * 0.5;
        schCtx.strokeStyle = "#1e293b"; schCtx.lineWidth = 1.5;
        schCtx.beginPath(); schCtx.moveTo(bx, ya); schCtx.lineTo(bx, yb); schCtx.stroke();
        roundRect(schCtx, bx - 10, midY - 10, 20, 20, 3, "#ffffff", "#0f172a", 1.2);
        schCtx.fillStyle = "#0f172a"; schCtx.font = "bold 8.5px Consolas, monospace"; schCtx.textAlign = "left";
        schCtx.fillText(compShortLabel(c), bx + 13, midY + 3);
      });
    }
  }

  function renderScope(meas) {
    const w = scopeCanvas.width, h = scopeCanvas.height;
    scopeCtx.clearRect(0, 0, w, h);
    roundRect(scopeCtx, 1, 1, w - 2, h - 2, 6, "#f8fafc", "#cbd5e1", 1.2);
    const px = 10, py = 10, pw = w - 20, ph = h - 20, midY = py + ph * 0.5;
    scopeCtx.strokeStyle = "#e2e8f0"; scopeCtx.lineWidth = 1;
    for (let c = 1; c < 8; c++) { const gx = px + pw * (c / 8); scopeCtx.beginPath(); scopeCtx.moveTo(gx, py); scopeCtx.lineTo(gx, py + ph); scopeCtx.stroke(); }
    for (let r = 1; r < 4; r++) { const gy = py + ph * (r / 4); scopeCtx.beginPath(); scopeCtx.moveTo(px, gy); scopeCtx.lineTo(px + pw, gy); scopeCtx.stroke(); }
    scopeCtx.save(); scopeCtx.setLineDash([4, 3]); scopeCtx.strokeStyle = "#94a3b8";
    scopeCtx.beginPath(); scopeCtx.moveTo(px, midY); scopeCtx.lineTo(px + pw, midY); scopeCtx.stroke(); scopeCtx.restore();

    if (!meas || meas.samples.length < 2) {
      scopeCtx.fillStyle = "#64748b"; scopeCtx.font = '600 11px "Segoe UI", sans-serif';
      scopeCtx.textAlign = "center"; scopeCtx.textBaseline = "middle";
      scopeCtx.fillText("Probe Mode: Click two sockets to view waveform", w / 2, h / 2);
      return;
    }

    const peak = Math.max(1, ...meas.samples.map((v) => Math.abs(v)));
    const vScale = Math.max(5, (Math.floor(peak / 5) + 1) * 5);
    scopeCtx.fillStyle = "#64748b"; scopeCtx.font = "bold 9.5px Consolas, monospace";
    scopeCtx.textAlign = "left"; scopeCtx.fillText(`+${vScale}V`, px + 2, py + 10);
    scopeCtx.fillText(`-${vScale}V`, px + 2, py + ph - 4);
    scopeCtx.textAlign = "right"; scopeCtx.fillText(meas.freqLabel, px + pw - 2, py + 10);

    scopeCtx.strokeStyle = "#16a34a"; scopeCtx.lineWidth = 2.2; scopeCtx.lineCap = "round";
    scopeCtx.beginPath();
    meas.samples.forEach((v, idx) => {
      const x = px + pw * (idx / (meas.samples.length - 1));
      const y = midY - Math.max(-1, Math.min(1, v / vScale)) * (ph * 0.44);
      if (idx === 0) scopeCtx.moveTo(x, y); else scopeCtx.lineTo(x, y);
    });
    scopeCtx.stroke();
  }

  function updateUI() {
    const st = curState();
    lastSim = computeSimulation(st, explicitlyVerified);
    renderBoard();
    renderSchematic();

    const pr = curProbes();
    const shortName = (s) => (s ? s.replace("grid:", "").replace("psu:", "") : "—");
    probeCoordsEl.textContent = `+ ${shortName(pr.pos)}   |   - ${shortName(pr.neg)}`;
    const meas = pr.pos && pr.neg ? measureProbe(lastSim, pr.pos, pr.neg) : null;
    dcValEl.textContent = meas ? `${meas.dcVolts >= 0 ? "+" : ""}${meas.dcVolts.toFixed(2)} V` : "---";
    acValEl.textContent = meas ? `${meas.acRmsVolts.toFixed(2)} V` : "---";
    vppValEl.textContent = meas ? `${meas.vppVolts.toFixed(2)} V` : "---";
    renderScope(meas);

    const hasShorts = lastSim.shorts.length > 0;
    const hasWarn = lastSim.diagnostics.some((d) => d.severity === "warning" || d.severity === "error");
    inspectorBadgeEl.className = "badge" + (hasShorts ? " short" : hasWarn ? " warn" : "");
    inspectorBadgeEl.textContent = hasShorts ? "SHORT" : hasWarn ? "WARN" : explicitlyVerified ? "VERIFIED" : "LIVE";
    inspectorSummaryEl.textContent = hasShorts
      ? `SHORT CIRCUIT: ${lastSim.shorts[0].message}`
      : `Nets: ${new Set(Object.values(lastSim.socketToNet)).size} • Leads/Jumpers: ${st.wires.length + st.bridges.length} • Parts: ${st.components.length}`;

    diagListEl.innerHTML = "";
    for (const d of lastSim.diagnostics) {
      const div = document.createElement("div");
      div.className = `diag-item ${d.severity}`;
      div.innerHTML = `<strong>${d.title}</strong>: ${d.detail}`;
      diagListEl.appendChild(div);
    }

    summaryPillEl.textContent = `${st.psu_power_on ? "PSU ON" : "PSU OFF"} | VAR ${st.variable_dc_voltage.toFixed(1)}V | Wires: ${st.wires.length} | Jumpers: ${st.bridges.length} | Parts: ${st.components.length}${hasShorts ? " | SHORT CIRCUIT!" : ""}`;
    summaryPillEl.className = "summary-pill" + (hasShorts ? " short" : "");
  }

  // Build Left Component Palette
  const paletteListEl = document.getElementById("paletteList");
  const compButtons = {};
  for (const [secTitle, kinds] of PALETTE_SECTIONS) {
    const h = document.createElement("div");
    h.className = "palette-sec";
    h.textContent = secTitle;
    paletteListEl.appendChild(h);
    for (const k of kinds) {
      const sp = COMPONENT_SPECS[k];
      const b = document.createElement("button");
      b.className = "palette-item";
      b.title = sp.name;
      b.innerHTML = `<span class="palette-badge">${sp.badge}</span><span>${sp.name}</span>`;
      b.addEventListener("click", () => selectComponentKind(k));
      compButtons[k] = b;
      paletteListEl.appendChild(b);
    }
  }

  function syncToolButtons() {
    document.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("active", b.dataset.tool === toolMode));
    Object.entries(compButtons).forEach(([k, b]) => b.classList.toggle("active", toolMode === ToolMode.COMPONENT && k === compKind));
  }

  function selectComponentKind(k) {
    compKind = k;
    toolMode = ToolMode.COMPONENT;
    pendingWireStart = null;
    syncToolButtons();
    setStatus(`Selected ${COMPONENT_SPECS[k].name} (${compRot}°). Click board to place, press R to rotate.`);
    renderBoard();
  }

  // Toolbar Listeners
  document.querySelectorAll("[data-tool]").forEach((btn) => {
    btn.addEventListener("click", () => {
      toolMode = btn.dataset.tool;
      pendingWireStart = null;
      syncToolButtons();
      setStatus(`Tool switched to ${btn.textContent}.`);
      renderBoard();
    });
  });

  document.querySelectorAll("[data-color]").forEach((btn) => {
    btn.addEventListener("click", () => {
      wireColor = btn.dataset.color;
      document.querySelectorAll("[data-color]").forEach((b) => b.classList.toggle("active", b === btn));
      if (toolMode !== ToolMode.PATCH_WIRE) { toolMode = ToolMode.PATCH_WIRE; syncToolButtons(); }
      setStatus(`Patch Wire color set to ${wireColor}.`);
    });
  });

  document.querySelectorAll("[data-board]").forEach((btn) => {
    btn.addEventListener("click", () => switchBoard(btn.dataset.board));
  });

  function switchBoard(mode) {
    activeBoard = mode;
    pendingWireStart = null;
    hoveredSocket = null;
    document.querySelectorAll("[data-board]").forEach((b) => b.classList.toggle("active", b.dataset.board === mode));
    setStatus(mode === "breadboard" ? "Switched to Solderless Breadboard (BB-830)." : "Switched to Universal Patch Panel (11×7).");
    updateUI();
  }

  // Verify & Run
  document.getElementById("verifyBtn").addEventListener("click", () => {
    explicitlyVerified = true;
    const st = curState();
    const check = computeSimulation(st, true);
    st.psu_power_on = check.shorts.length === 0;
    updateUI();
    if (check.shorts.length) {
      document.getElementById("shortModalBody").textContent =
        "Dangerous short circuit detected — power supply kept OFF for safety:\n\n" +
        check.shorts.map((s) => `• ${s.message}`).join("\n") +
        "\n\nRemove the highlighted flashing red connection before energizing.";
      document.getElementById("shortModal").classList.remove("hidden");
    } else {
      setStatus("Verification passed: 0 short circuits. Simulation running live.");
    }
  });
  document.getElementById("shortOkBtn").addEventListener("click", () => document.getElementById("shortModal").classList.add("hidden"));

  // Presets Menu
  const presetsBtn = document.getElementById("presetsBtn");
  const presetsMenu = document.getElementById("presetsMenu");
  presetsBtn.addEventListener("click", (e) => { e.stopPropagation(); presetsMenu.classList.toggle("hidden"); });
  document.addEventListener("click", () => presetsMenu.classList.add("hidden"));
  presetsMenu.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.dataset.preset === "bridge" ? createBridgePreset(activeBoard) : createLedPreset(activeBoard);
      states[activeBoard] = p;
      probes[activeBoard] = { pos: p.probes[0], neg: p.probes[1] };
      explicitlyVerified = true;
      presetsMenu.classList.add("hidden");
      setStatus(`Loaded ${btn.textContent} on ${activeBoard === "breadboard" ? "Breadboard" : "Patch Panel"}.`);
      updateUI();
    });
  });

  // Clear / Save / Load JSON
  document.getElementById("clearBtn").addEventListener("click", () => {
    const st = curState();
    st.wires = []; st.bridges = []; st.components = [];
    probes[activeBoard] = { pos: null, neg: null };
    pendingWireStart = null;
    setStatus("Cleared all wires, jumpers, and components.");
    updateUI();
  });

  document.getElementById("saveJsonBtn").addEventListener("click", () => {
    const st = curState();
    const out = {
      version: 2,
      board: activeBoard === "breadboard" ? "Lucas-Nulle Multi Power Supply + Solderless Breadboard" : "Lucas-Nulle Multi Power Supply + Universal Patch Panel",
      board_mode: activeBoard,
      psu: { power_on: st.psu_power_on, variable_dc_voltage: Number(st.variable_dc_voltage.toFixed(2)) },
      wires: st.wires.map((w) => ({ id: w.id, start: w.start_socket, end: w.end_socket, color: w.color_name })),
      bridges: st.bridges.map((b) => ({ id: b.id, node_a: b.node_a, node_b: b.node_b })),
      components: st.components.map((c) => ({
        id: c.id, kind: c.kind, pin_a: c.pin_a, pin_b: c.pin_b, rotation: c.rotation,
        ...(c.extra_pins?.length ? { extra_pins: c.extra_pins } : {}),
        ...(c.kind === ComponentKind.POT_5K ? { value_ratio: c.value_ratio } : {}),
        ...(c.kind === ComponentKind.SWITCH_SPST ? { switch_closed: c.switch_closed } : {}),
        ...(c.custom_resistance_ohm != null ? { custom_resistance_ohm: c.custom_resistance_ohm } : {}),
        ...(c.power_limit_w !== 0.25 ? { power_limit_w: c.power_limit_w } : {}),
      })),
    };
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `trainer_${activeBoard}.json`;
    a.click();
  });

  const loadJsonInput = document.getElementById("loadJsonInput");
  document.getElementById("loadJsonBtn").addEventListener("click", () => loadJsonInput.click());
  loadJsonInput.addEventListener("change", async (evt) => {
    const file = evt.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const mode = data.board_mode === "breadboard" ? "breadboard" : "patch_panel";
      states[mode] = {
        psu_power_on: Boolean(data.psu?.power_on),
        variable_dc_voltage: Math.max(0, Math.min(30, Number(data.psu?.variable_dc_voltage ?? 12))),
        board_mode: mode,
        wires: (data.wires || []).map((w) => ({ id: w.id, start_socket: w.start, end_socket: w.end, color_name: w.color || "Red" })),
        bridges: (data.bridges || []).map((b) => ({ id: b.id, node_a: b.node_a, node_b: b.node_b })),
        components: (data.components || []).map((c) => ({
          id: c.id, kind: c.kind, pin_a: c.pin_a, pin_b: c.pin_b, rotation: c.rotation || 0,
          extra_pins: c.extra_pins || [], value_ratio: c.value_ratio ?? 0.5, switch_closed: c.switch_closed ?? true,
          custom_resistance_ohm: c.custom_resistance_ohm ?? null, power_limit_w: c.power_limit_w ?? 0.25,
        })),
        _nextId: 100,
      };
      switchBoard(mode);
      setStatus(`Loaded ${file.name}.`);
    } catch (err) {
      alert("Invalid JSON layout file: " + err.message);
    }
    loadJsonInput.value = "";
  });

  // Rotate & Custom Resistor Modal
  const rotateBtn = document.getElementById("rotateBtn");
  function doRotate() {
    compRot = (compRot + 90) % 360;
    rotateBtn.textContent = `Rotate (R): ${compRot}°`;
    setStatus(`Component rotation: ${compRot}°`);
    renderBoard();
  }
  rotateBtn.addEventListener("click", doRotate);
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    if (e.key === "r" || e.key === "R") doRotate();
    if (e.key === "Escape" && pendingWireStart) { pendingWireStart = null; renderBoard(); }
  });

  const resModal = document.getElementById("resistorModal");
  const resOhmInput = document.getElementById("resOhmInput");
  const resWattInput = document.getElementById("resWattInput");
  const resModalTitle = document.getElementById("resModalTitle");
  const customResBtn = document.getElementById("customResBtn");

  function openResistorModal(targetComp = null) {
    editingResistorTarget = targetComp;
    if (targetComp) {
      resModalTitle.textContent = `Edit Resistor (${compShortLabel(targetComp)})`;
      resOhmInput.value = String(compEffectiveResistance(targetComp) || 1000);
      resWattInput.value = String(targetComp.power_limit_w || 0.25);
    } else {
      resModalTitle.textContent = "Custom Resistor Characteristics";
      resOhmInput.value = String(defaultCustomR);
      resWattInput.value = String(defaultPowerW);
    }
    resModal.classList.remove("hidden");
  }
  customResBtn.addEventListener("click", () => openResistorModal(null));
  document.getElementById("resQuickRow").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { resOhmInput.value = b.dataset.r; }));
  document.getElementById("wattQuickRow").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { resWattInput.value = b.dataset.w; }));
  document.getElementById("resCancelBtn").addEventListener("click", () => resModal.classList.add("hidden"));
  document.getElementById("resOkBtn").addEventListener("click", () => {
    const rVal = Math.max(0.5, Number(resOhmInput.value) || 1000);
    const wVal = Math.max(0.05, Number(resWattInput.value) || 0.25);
    if (editingResistorTarget) {
      editingResistorTarget.custom_resistance_ohm = rVal;
      editingResistorTarget.power_limit_w = wVal;
      setStatus(`Updated resistor to ${formatResistance(rVal)} (${wVal}W max).`);
    } else {
      defaultCustomR = rVal;
      defaultPowerW = wVal;
      customResBtn.textContent = `Custom R Spec: ${formatResistance(rVal)} / ${wVal}W`;
      selectComponentKind(ComponentKind.RES_CUSTOM);
    }
    resModal.classList.add("hidden");
    updateUI();
  });

  // Sidebars Collapse/Expand & Clear Probes
  document.getElementById("leftCollapseBtn").addEventListener("click", () => {
    document.getElementById("leftSidebar").classList.add("hidden");
    document.getElementById("leftExpandBtn").classList.remove("hidden");
  });
  document.getElementById("leftExpandBtn").addEventListener("click", () => {
    document.getElementById("leftSidebar").classList.remove("hidden");
    document.getElementById("leftExpandBtn").classList.add("hidden");
  });
  document.getElementById("rightCollapseBtn").addEventListener("click", () => {
    document.getElementById("rightSidebar").classList.add("hidden");
    document.getElementById("rightExpandBtn").classList.remove("hidden");
  });
  document.getElementById("rightExpandBtn").addEventListener("click", () => {
    document.getElementById("rightSidebar").classList.remove("hidden");
    document.getElementById("rightExpandBtn").classList.add("hidden");
  });
  document.getElementById("clearProbesBtn").addEventListener("click", () => {
    probes[activeBoard] = { pos: null, neg: null };
    updateUI();
  });

  // Canvas Mouse Interactions
  function updateVarFromX(x) {
    const t = Math.max(0, Math.min(1, (x - VAR_SLIDER.x) / VAR_SLIDER.w));
    curState().variable_dc_voltage = Math.round(t * 30 * 2) / 2;
    updateUI();
  }

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("mousemove", (e) => {
    const pt = canvasToScene(e);
    hoverScenePos = pt;
    if (draggingSlider) { updateVarFromX(pt.x); return; }
    const prev = hoveredSocket;
    hoveredSocket = nearestSocket(pt);
    if (hoveredSocket && hoveredSocket !== prev) {
      const net = lastSim?.nets[hoveredSocket];
      setStatus(`${socketDisplayName(hoveredSocket)}  |  ${net ? net.label : "Floating"}`);
    } else if (!hoveredSocket) {
      for (let i = curState().components.length - 1; i >= 0; i--) {
        const c = curState().components[i];
        if (COMPONENT_SPECS[c.kind].category === "resistor" && inRect(pt, placedCompRect(c, 12))) {
          const cs = lastSim?.components[c.id];
          if (cs) setStatus(`${cs.statusText}  |  Double-click to edit Ω / W`);
          break;
        }
      }
    }
    renderBoard();
  });

  canvas.addEventListener("mouseup", () => { draggingSlider = false; });

  canvas.addEventListener("wheel", (e) => {
    const pt = canvasToScene(e);
    for (let i = curState().components.length - 1; i >= 0; i--) {
      const c = curState().components[i];
      if (c.kind === ComponentKind.POT_5K && inRect(pt, placedCompRect(c, 14))) {
        e.preventDefault();
        c.value_ratio = Math.max(0.02, Math.min(0.98, Math.round(((c.value_ratio ?? 0.5) + (e.deltaY < 0 ? 0.05 : -0.05)) * 100) / 100));
        setStatus(`Potentiometer 5 kΩ wiper: ${Math.round(c.value_ratio * 100)}%`);
        updateUI();
        return;
      }
    }
  }, { passive: false });

  canvas.addEventListener("dblclick", (e) => {
    const pt = canvasToScene(e);
    for (let i = curState().components.length - 1; i >= 0; i--) {
      const c = curState().components[i];
      if (COMPONENT_SPECS[c.kind].category === "resistor" && inRect(pt, placedCompRect(c, 12))) {
        openResistorModal(c);
        return;
      }
    }
  });

  canvas.addEventListener("mousedown", (e) => {
    const pt = canvasToScene(e);
    const st = curState();
    const { sockets } = curMap();

    if (e.button === 2) {
      if (pendingWireStart) { pendingWireStart = null; setStatus("Cancelled wire placement."); renderBoard(); return; }
      for (let i = st.components.length - 1; i >= 0; i--) {
        if (inRect(pt, placedCompRect(st.components[i], 14))) {
          st.components.splice(i, 1); setStatus("Removed component module."); updateUI(); return;
        }
      }
      for (let i = st.bridges.length - 1; i >= 0; i--) {
        const pts = bridgeVisualPts(st.bridges[i].node_a, st.bridges[i].node_b);
        if (pts && Math.hypot(pt.x - (pts[0].x + pts[1].x) * 0.5, pt.y - (pts[0].y + pts[1].y) * 0.5) < 18) {
          st.bridges.splice(i, 1); setStatus("Removed jumper bridge."); updateUI(); return;
        }
      }
      for (let i = st.wires.length - 1; i >= 0; i--) {
        const w = st.wires[i];
        if (!sockets[w.start_socket] || !sockets[w.end_socket]) continue;
        const [p0, p1, p2] = wireBezierPts(sockets[w.start_socket], sockets[w.end_socket]);
        for (let s = 0; s <= 20; s++) {
          const t = s / 20, mt = 1 - t;
          const bx = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
          const by = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
          if (Math.hypot(pt.x - bx, pt.y - by) < 13) { st.wires.splice(i, 1); setStatus("Removed patch wire."); updateUI(); return; }
        }
      }
      return;
    }

    if (e.button !== 0) return;

    // 1. Power Switch
    if (inRect(pt, { x: POWER_SW.x - 4, y: POWER_SW.y - 4, w: POWER_SW.w + 8, h: POWER_SW.h + 8 })) {
      st.psu_power_on = !st.psu_power_on;
      setStatus(`Multi Power Supply switched ${st.psu_power_on ? "ON (Energized)" : "OFF"}.`);
      updateUI();
      return;
    }

    // 2. Variable Knob / Slider
    if (inRect(pt, { x: VAR_SLIDER.x - 8, y: VAR_SLIDER.y - 8, w: VAR_SLIDER.w + 16, h: VAR_SLIDER.h + 16 }) ||
        Math.hypot(pt.x - VAR_KNOB.x, pt.y - VAR_KNOB.y) <= VAR_KNOB.r + 6) {
      draggingSlider = true;
      updateVarFromX(pt.x);
      return;
    }

    // 3. Interactive Switch / Pot / Custom R body click (away from sockets)
    if (!nearestSocket(pt, 11) && toolMode !== ToolMode.PROBE && toolMode !== ToolMode.JUMPER_PLUG && toolMode !== ToolMode.COMPONENT) {
      for (let i = st.components.length - 1; i >= 0; i--) {
        const c = st.components[i];
        if (!inRect(pt, placedCompRect(c, 10))) continue;
        if (c.kind === ComponentKind.SWITCH_SPST) {
          c.switch_closed = !(c.switch_closed !== false);
          setStatus(`SPST Switch toggled ${c.switch_closed ? "CLOSED" : "OPEN"}.`);
          updateUI(); return;
        }
        if (c.kind === ComponentKind.POT_5K) {
          const steps = [0.1, 0.25, 0.5, 0.75, 0.9, 0.96];
          c.value_ratio = steps.find((s) => s > (c.value_ratio ?? 0.5) + 0.01) || steps[0];
          setStatus(`Potentiometer 5 kΩ wiper: ${Math.round(c.value_ratio * 100)}%`);
          updateUI(); return;
        }
        if (c.kind === ComponentKind.RES_CUSTOM) {
          openResistorModal(c); return;
        }
      }
    }

    // 4. Active Tool
    if (toolMode === ToolMode.PATCH_WIRE) {
      const sock = nearestSocket(pt);
      if (!sock) return;
      if (!pendingWireStart) {
        pendingWireStart = sock;
        setStatus(`Wire start: ${socketDisplayName(sock)} — click destination socket.`);
        renderBoard();
      } else if (pendingWireStart !== sock) {
        st.wires.push({ id: allocId(st, "wire"), start_socket: pendingWireStart, end_socket: sock, color_name: wireColor });
        setStatus(`Connected ${socketDisplayName(pendingWireStart)} ↔ ${socketDisplayName(sock)} (${wireColor}).`);
        pendingWireStart = null;
        updateUI();
      } else {
        pendingWireStart = null; renderBoard();
      }
      return;
    }

    if (toolMode === ToolMode.JUMPER_PLUG) {
      const pair = adjacentBridgePair(pt);
      if (!pair) return;
      const idx = st.bridges.findIndex((b) => (b.node_a === pair[0] && b.node_b === pair[1]) || (b.node_a === pair[1] && b.node_b === pair[0]));
      if (idx >= 0) { st.bridges.splice(idx, 1); setStatus("Removed jumper bridge."); }
      else { st.bridges.push({ id: allocId(st, "bridge"), node_a: pair[0], node_b: pair[1] }); setStatus("Inserted jumper bridge."); }
      updateUI();
      return;
    }

    if (toolMode === ToolMode.PROBE) {
      const sock = nearestSocket(pt);
      if (!sock) return;
      const pr = curProbes();
      if (!pr.pos || (pr.pos && pr.neg)) {
        pr.pos = sock; pr.neg = null;
        setStatus(`Probe (+) attached to ${socketDisplayName(sock)}. Click reference (-) socket.`);
      } else if (sock !== pr.pos) {
        pr.neg = sock;
        setStatus(`Probing (+) ${socketDisplayName(pr.pos)} to (-) ${socketDisplayName(pr.neg)}.`);
      }
      updateUI();
      return;
    }

    // Component placement
    const pins = componentPinsAt(pt);
    if (pins) {
      const tSet = new Set(pins);
      st.components = st.components.filter((c) => {
        const ps = compAllPins(c);
        return !(ps.length === tSet.size && ps.every((p) => tSet.has(p)));
      });
      st.components.push({
        id: allocId(st, "comp"),
        kind: compKind,
        pin_a: pins[0],
        pin_b: pins[1],
        extra_pins: pins.slice(2),
        rotation: compRot,
        value_ratio: 0.5,
        switch_closed: true,
        custom_resistance_ohm: compKind === ComponentKind.RES_CUSTOM ? defaultCustomR : null,
        power_limit_w: COMPONENT_SPECS[compKind].category === "resistor" ? defaultPowerW : 0.25,
      });
      setStatus(`Placed ${COMPONENT_SPECS[compKind].name}.`);
      updateUI();
    }
  });

  // Flashing timer for short circuits
  setInterval(() => {
    if (lastSim?.shorts?.length) { flashPhase = !flashPhase; renderBoard(); }
  }, 380);

  // Initial render
  updateUI();
})();
