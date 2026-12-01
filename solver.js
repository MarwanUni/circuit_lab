/* Pure JS Circuit Connectivity, Safety Verifier, Nodal Transient Solver & Presets */
"use strict";

const ToolMode = Object.freeze({
  PATCH_WIRE: "patch_wire",
  JUMPER_PLUG: "jumper_plug",
  COMPONENT: "component",
  PROBE: "probe",
});

const ComponentKind = Object.freeze({
  DIODE_1N4007: "diode_1n4007",
  DIODE_AA118: "diode_aa118",
  BRIDGE_RECT: "bridge_rect",
  REG_LM317: "reg_lm317",
  REG_LM337: "reg_lm337",
  RES_100: "res_100",
  RES_220: "res_220",
  RES_330: "res_330",
  RES_430: "res_430",
  RES_470: "res_470",
  RES_1K: "res_1k",
  RES_2K2: "res_2k2",
  RES_4K7: "res_4k7",
  RES_10K: "res_10k",
  RES_100K: "res_100k",
  RES_CUSTOM: "res_custom",
  POT_5K: "pot_5k",
  CAP_2200UF: "cap_2200uf",
  CAP_1000UF: "cap_1000uf",
  CAP_470UF: "cap_470uf",
  CAP_100UF: "cap_100uf",
  CAP_10UF: "cap_10uf",
  CAP_1UF: "cap_1uf",
  CAP_470NF: "cap_470nf",
  CAP_100NF: "cap_100nf",
  LED_RED: "led_red",
  LED_GREEN: "led_green",
  LED_BLUE: "led_blue",
  SWITCH_SPST: "switch_spst",
  TRAN_2P3S: "tran_2p3s",
});

const COMPONENT_SPECS = {
  [ComponentKind.DIODE_1N4007]: { name: "Diode 1N4007 (Si, Vf=0.7V)", shortLabel: "1N4007", category: "diode", polarized: true, vfVolts: 0.7, pinCount: 2, badge: "D" },
  [ComponentKind.DIODE_AA118]: { name: "Diode AA118 (Ge, Vf=0.3V)", shortLabel: "AA118", category: "diode", polarized: true, vfVolts: 0.3, pinCount: 2, badge: "Ge" },
  [ComponentKind.BRIDGE_RECT]: { name: "Bridge Rectifier (BR1, 4×1N4007)", shortLabel: "BR1", category: "bridge", polarized: true, vfVolts: 0.7, pinCount: 4, badge: "BR1" },
  [ComponentKind.REG_LM317]: { name: "LM317T (+Adj Regulator)", shortLabel: "LM317T", category: "regulator", polarized: true, pinCount: 3, badge: "317" },
  [ComponentKind.REG_LM337]: { name: "LM337T (-Adj Regulator)", shortLabel: "LM337T", category: "regulator", polarized: true, pinCount: 3, badge: "337" },
  [ComponentKind.RES_100]: { name: "Resistor 100 Ω", shortLabel: "100 Ω", category: "resistor", polarized: false, resistanceOhm: 100, pinCount: 2, badge: "100" },
  [ComponentKind.RES_220]: { name: "Resistor 220 Ω", shortLabel: "220 Ω", category: "resistor", polarized: false, resistanceOhm: 220, pinCount: 2, badge: "220" },
  [ComponentKind.RES_330]: { name: "Resistor 330 Ω", shortLabel: "330 Ω", category: "resistor", polarized: false, resistanceOhm: 330, pinCount: 2, badge: "330" },
  [ComponentKind.RES_430]: { name: "Resistor 430 Ω (0.43 kΩ)", shortLabel: "430 Ω", category: "resistor", polarized: false, resistanceOhm: 430, pinCount: 2, badge: "430" },
  [ComponentKind.RES_470]: { name: "Resistor 470 Ω", shortLabel: "470 Ω", category: "resistor", polarized: false, resistanceOhm: 470, pinCount: 2, badge: "470" },
  [ComponentKind.RES_1K]: { name: "Resistor 1 kΩ", shortLabel: "1 kΩ", category: "resistor", polarized: false, resistanceOhm: 1000, pinCount: 2, badge: "1k" },
  [ComponentKind.RES_2K2]: { name: "Resistor 2.2 kΩ", shortLabel: "2.2 kΩ", category: "resistor", polarized: false, resistanceOhm: 2200, pinCount: 2, badge: "2.2k" },
  [ComponentKind.RES_4K7]: { name: "Resistor 4.7 kΩ", shortLabel: "4.7 kΩ", category: "resistor", polarized: false, resistanceOhm: 4700, pinCount: 2, badge: "4.7k" },
  [ComponentKind.RES_10K]: { name: "Resistor 10 kΩ", shortLabel: "10 kΩ", category: "resistor", polarized: false, resistanceOhm: 10000, pinCount: 2, badge: "10k" },
  [ComponentKind.RES_100K]: { name: "Resistor 100 kΩ", shortLabel: "100 kΩ", category: "resistor", polarized: false, resistanceOhm: 100000, pinCount: 2, badge: "100k" },
  [ComponentKind.RES_CUSTOM]: { name: "Custom Resistor (R & Power)", shortLabel: "Custom R", category: "resistor", polarized: false, resistanceOhm: 1000, pinCount: 2, badge: "R/W" },
  [ComponentKind.POT_5K]: { name: "Potentiometer 5 kΩ (RV1/RV2)", shortLabel: "5 kΩ", category: "pot", polarized: false, resistanceOhm: 5000, pinCount: 3, badge: "POT" },
  [ComponentKind.CAP_2200UF]: { name: "Capacitor 2200 µF (+)", shortLabel: "2200 µF", category: "capacitor", polarized: true, capacitanceUf: 2200, pinCount: 2, badge: "2.2m" },
  [ComponentKind.CAP_1000UF]: { name: "Capacitor 1000 µF (+)", shortLabel: "1000 µF", category: "capacitor", polarized: true, capacitanceUf: 1000, pinCount: 2, badge: "1mF" },
  [ComponentKind.CAP_470UF]: { name: "Capacitor 470 µF (+)", shortLabel: "470 µF", category: "capacitor", polarized: true, capacitanceUf: 470, pinCount: 2, badge: "470u" },
  [ComponentKind.CAP_100UF]: { name: "Capacitor 100 µF (+)", shortLabel: "100 µF", category: "capacitor", polarized: true, capacitanceUf: 100, pinCount: 2, badge: "100u" },
  [ComponentKind.CAP_10UF]: { name: "Capacitor 10 µF (+)", shortLabel: "10 µF", category: "capacitor", polarized: true, capacitanceUf: 10, pinCount: 2, badge: "10u" },
  [ComponentKind.CAP_1UF]: { name: "Capacitor 1 µF", shortLabel: "1 µF", category: "capacitor", polarized: false, capacitanceUf: 1, pinCount: 2, badge: "1uF" },
  [ComponentKind.CAP_470NF]: { name: "Capacitor 470 nF", shortLabel: "470 nF", category: "capacitor", polarized: false, capacitanceUf: 0.47, pinCount: 2, badge: "470n" },
  [ComponentKind.CAP_100NF]: { name: "Capacitor 100 nF (0.1 µF)", shortLabel: "100 nF", category: "capacitor", polarized: false, capacitanceUf: 0.1, pinCount: 2, badge: "100n" },
  [ComponentKind.LED_RED]: { name: "LED Red", shortLabel: "LED Red", category: "led", polarized: true, vfVolts: 1.9, ledColor: "#ef4444", pinCount: 2, badge: "LED" },
  [ComponentKind.LED_GREEN]: { name: "LED Green", shortLabel: "LED Grn", category: "led", polarized: true, vfVolts: 2.1, ledColor: "#22c55e", pinCount: 2, badge: "LED" },
  [ComponentKind.LED_BLUE]: { name: "LED Blue", shortLabel: "LED Blu", category: "led", polarized: true, vfVolts: 3.0, ledColor: "#3b82f6", pinCount: 2, badge: "LED" },
  [ComponentKind.SWITCH_SPST]: { name: "SPST Toggle Switch", shortLabel: "Switch", category: "switch", polarized: false, pinCount: 2, badge: "SW" },
  [ComponentKind.TRAN_2P3S]: { name: "Transformer TRAN-2P3S", shortLabel: "TRAN-2P3S", category: "transformer", polarized: false, pinCount: 5, badge: "TR1" },
};

const WIRE_COLORS = {
  Red: "#e53935",
  Black: "#262a30",
  Yellow: "#fbc02d",
  Green: "#43a047",
  Blue: "#1e88e5",
};

const GRID_ROWS = ["A", "B", "C", "D", "E", "F", "G"];
const GRID_COLS = 11;
const BUS_COUNT = 11;
const SUB_SOCKETS = ["U", "R", "D", "L"];
const BUS_SUB_SOCKETS = ["L", "R"];

const BB_COLS = 25;
const BB_UPPER_ROWS = ["a", "b", "c", "d", "e"];
const BB_LOWER_ROWS = ["f", "g", "h", "i", "j"];
const BB_ALL_ROWS = [...BB_UPPER_ROWS, ...BB_LOWER_ROWS];

const WAVEFORM_SAMPLES = 160;
const WAVEFORM_DURATION_S = 0.04;

const PSU_TERMINALS = [
  { id: "psu:+15V", label: "+15V", displayName: "PSU +15V DC", color: "#dc2626", kind: "dc_fixed", nominalV: 15.0, phaseDeg: 0 },
  { id: "psu:+12V", label: "+12V", displayName: "PSU +12V DC", color: "#ea580c", kind: "dc_fixed", nominalV: 12.0, phaseDeg: 0 },
  { id: "psu:+5V", label: "+5V", displayName: "PSU +5V DC", color: "#d97706", kind: "dc_fixed", nominalV: 5.0, phaseDeg: 0 },
  { id: "psu:-15V", label: "-15V", displayName: "PSU -15V DC", color: "#2563eb", kind: "dc_fixed", nominalV: -15.0, phaseDeg: 0 },
  { id: "psu:VAR_DC", label: "0~30V", displayName: "PSU Variable DC", color: "#ea580c", kind: "dc_var", nominalV: null, phaseDeg: 0 },
  { id: "psu:24VAC", label: "24V~", displayName: "AC 24V~", color: "#eab308", kind: "ac", nominalV: 24.0, phaseDeg: 0 },
  { id: "psu:12VAC", label: "12V~", displayName: "AC 12V~", color: "#eab308", kind: "ac", nominalV: 12.0, phaseDeg: 0 },
  { id: "psu:0V", label: "0V", displayName: "PSU 0V Reference", color: "#64748b", kind: "gnd", nominalV: 0.0, phaseDeg: 0 },
  { id: "psu:L1", label: "L1", displayName: "Three-Phase L1", color: "#92400e", kind: "phase", nominalV: 230.0, phaseDeg: 0 },
  { id: "psu:L2", label: "L2", displayName: "Three-Phase L2", color: "#15803d", kind: "phase", nominalV: 230.0, phaseDeg: -120 },
  { id: "psu:L3", label: "L3", displayName: "Three-Phase L3", color: "#1d4ed8", kind: "phase", nominalV: 230.0, phaseDeg: 120 },
  { id: "psu:GND", label: "GND", displayName: "Ground (GND)", color: "#16a34a", kind: "gnd", nominalV: 0.0, phaseDeg: 0 },
];
const PSU_MAP = Object.fromEntries(PSU_TERMINALS.map((t) => [t.id, t]));

function formatResistance(ohm) {
  if (ohm >= 1000000) return `${Number((ohm / 1000000).toPrecision(3))} MΩ`;
  if (ohm >= 1000) return `${Number((ohm / 1000).toPrecision(3))} kΩ`;
  return `${Number(ohm.toPrecision(3))} Ω`;
}

function compAllPins(c) {
  return [c.pin_a, c.pin_b, ...(c.extra_pins || [])];
}

function compEffectiveResistance(c) {
  if (c.custom_resistance_ohm != null && c.custom_resistance_ohm > 0) return c.custom_resistance_ohm;
  return COMPONENT_SPECS[c.kind]?.resistanceOhm ?? null;
}

function compShortLabel(c) {
  const spec = COMPONENT_SPECS[c.kind];
  if (spec?.category === "resistor") return formatResistance(compEffectiveResistance(c) || 1000);
  return spec ? spec.shortLabel : c.kind;
}

function gridSocketId(r, c) { return `grid:${GRID_ROWS[r]}${c + 1}`; }
function gridSubSocketId(r, c, d) { return `grid:${GRID_ROWS[r]}${c + 1}:${d}`; }
function topBusId(i) { return `bus_top:${i + 1}`; }
function topBusSubId(i, s) { return `bus_top:${i + 1}:${s}`; }
function botBusId(i) { return `bus_bot:${i + 1}`; }
function botBusSubId(i, s) { return `bus_bot:${i + 1}:${s}`; }
function mainGridSocketId(sid) {
  if (sid.startsWith("grid:")) {
    const p = sid.split(":");
    if (p.length >= 2) return `grid:${p[1]}`;
  }
  return sid;
}

function bbHoleId(rch, col) { return `bb:${rch}${col}`; }
function bbRailId(band, sign, col) { return `bb_rail:${band}:${sign}:${col}`; }
function bbStripKey(sid) {
  if (sid.startsWith("bb:")) {
    const coord = sid.slice(3);
    const rch = coord[0];
    const half = BB_UPPER_ROWS.includes(rch) ? "top" : "bot";
    return `bb_strip:${half}:${coord.slice(1)}`;
  }
  if (sid.startsWith("bb_rail:")) {
    const p = sid.split(":");
    return `bb_rail:${p[1]}:${p[2]}`;
  }
  return sid;
}

function socketDisplayName(sid) {
  if (!sid) return "—";
  if (PSU_MAP[sid]) return PSU_MAP[sid].displayName;
  if (sid.startsWith("bus_top:")) {
    const p = sid.split(":");
    return `Top Red Bus #${p[1]}${p[2] ? ` (${p[2]})` : ""}`;
  }
  if (sid.startsWith("bus_bot:")) {
    const p = sid.split(":");
    return `Bottom Blue Bus #${p[1]}${p[2] ? ` (${p[2]})` : ""}`;
  }
  if (sid.startsWith("grid:")) {
    const p = sid.split(":");
    const dirs = { U: "Up", R: "Right", D: "Down", L: "Left" };
    return p[2] ? `Node ${p[1]} (${dirs[p[2]] || p[2]})` : `Node ${p[1]}`;
  }
  if (sid.startsWith("bb_rail:")) {
    const p = sid.split(":");
    return `${p[1] === "top" ? "Top" : "Bottom"} Rail (${p[2]}) #${p[3]}`;
  }
  if (sid.startsWith("bb:")) return `Breadboard ${sid.slice(3).toUpperCase()}`;
  return sid;
}

function parseGridSocket(sid) {
  if (!sid.startsWith("grid:") || sid.split(":").length > 2) return null;
  const coord = sid.slice(5);
  const r = GRID_ROWS.indexOf(coord[0]);
  const c = parseInt(coord.slice(1), 10) - 1;
  if (r < 0 || Number.isNaN(c) || c < 0 || c >= GRID_COLS) return null;
  return [r, c];
}

function componentFootprintPins(row, col, rotation, kind) {
  const spec = COMPONENT_SPECS[kind];
  const rot = ((rotation % 360) + 360) % 360;
  if (spec.pinCount === 2) {
    if (rot === 0 || rot === 180) {
      if (row < 0 || row >= GRID_ROWS.length || col < 0 || col >= GRID_COLS - 1) return null;
      const a = gridSocketId(row, col), b = gridSocketId(row, col + 1);
      return rot === 0 ? [a, b] : [b, a];
    }
    if (row < 0 || row >= GRID_ROWS.length - 1 || col < 0 || col >= GRID_COLS) return null;
    const a = gridSocketId(row, col), b = gridSocketId(row + 1, col);
    return rot === 90 ? [a, b] : [b, a];
  }
  if (spec.pinCount === 3) {
    if (rot === 0 || rot === 180) {
      if (row < 0 || row >= GRID_ROWS.length || col < 0 || col >= GRID_COLS - 2) return null;
      const pts = [gridSocketId(row, col), gridSocketId(row, col + 1), gridSocketId(row, col + 2)];
      return rot === 0 ? pts : pts.reverse();
    }
    if (row < 0 || row >= GRID_ROWS.length - 2 || col < 0 || col >= GRID_COLS) return null;
    const pts = [gridSocketId(row, col), gridSocketId(row + 1, col), gridSocketId(row + 2, col)];
    return rot === 90 ? pts : pts.reverse();
  }
  if (spec.pinCount === 4) {
    if (row < 0 || row >= GRID_ROWS.length - 1 || col < 0 || col >= GRID_COLS - 1) return null;
    const ring = [gridSocketId(row, col), gridSocketId(row, col + 1), gridSocketId(row + 1, col + 1), gridSocketId(row + 1, col)];
    const sh = Math.floor(rot / 90) % 4;
    const r = [0, 1, 2, 3].map((i) => ring[(i + sh) % 4]);
    return [r[0], r[1], r[3], r[2]];
  }
  if (spec.pinCount === 5) {
    if (rot === 0) {
      if (row < 0 || row >= GRID_ROWS.length - 2 || col < 0 || col >= GRID_COLS - 1) return null;
      return [gridSocketId(row, col), gridSocketId(row + 2, col), gridSocketId(row, col + 1), gridSocketId(row + 1, col + 1), gridSocketId(row + 2, col + 1)];
    }
    if (rot === 90) {
      if (row < 0 || row >= GRID_ROWS.length - 1 || col < 0 || col >= GRID_COLS - 2) return null;
      return [gridSocketId(row, col), gridSocketId(row, col + 2), gridSocketId(row + 1, col), gridSocketId(row + 1, col + 1), gridSocketId(row + 1, col + 2)];
    }
    if (rot === 180) {
      if (row < 0 || row >= GRID_ROWS.length - 2 || col < 0 || col >= GRID_COLS - 1) return null;
      return [gridSocketId(row, col + 1), gridSocketId(row + 2, col + 1), gridSocketId(row, col), gridSocketId(row + 1, col), gridSocketId(row + 2, col)];
    }
    if (row < 0 || row >= GRID_ROWS.length - 1 || col < 0 || col >= GRID_COLS - 2) return null;
    return [gridSocketId(row + 1, col), gridSocketId(row + 1, col + 2), gridSocketId(row, col), gridSocketId(row, col + 1), gridSocketId(row, col + 2)];
  }
  return null;
}

function breadboardFootprintPins(rowIdx, colIdx, rotation, kind) {
  const spec = COMPONENT_SPECS[kind];
  const rot = ((rotation % 360) + 360) % 360;
  const col = colIdx + 1;
  if (spec.pinCount === 2) {
    if (rot === 0 || rot === 180) {
      if (rowIdx < 0 || rowIdx >= BB_ALL_ROWS.length || col < 1 || col > BB_COLS - 2) return null;
      const rch = BB_ALL_ROWS[rowIdx];
      const a = bbHoleId(rch, col), b = bbHoleId(rch, col + 2);
      return rot === 0 ? [a, b] : [b, a];
    }
    if (col < 1 || col > BB_COLS) return null;
    const t = bbHoleId("e", col), bt = bbHoleId("f", col);
    return rot === 90 ? [t, bt] : [bt, t];
  }
  if (spec.pinCount === 3) {
    if (rowIdx < 0 || rowIdx >= BB_ALL_ROWS.length || col < 1 || col > BB_COLS - 2) return null;
    const rch = BB_ALL_ROWS[rowIdx];
    const pts = [bbHoleId(rch, col), bbHoleId(rch, col + 1), bbHoleId(rch, col + 2)];
    return rot === 0 || rot === 90 ? pts : pts.reverse();
  }
  if (spec.pinCount === 4) {
    if (col < 1 || col > BB_COLS - 1) return null;
    const ring = [bbHoleId("e", col), bbHoleId("e", col + 1), bbHoleId("f", col + 1), bbHoleId("f", col)];
    const sh = Math.floor(rot / 90) % 4;
    const r = [0, 1, 2, 3].map((i) => ring[(i + sh) % 4]);
    return [r[0], r[1], r[3], r[2]];
  }
  if (spec.pinCount === 5) {
    if (col < 1 || col > BB_COLS - 2) return null;
    if (rot === 0 || rot === 90) {
      return [bbHoleId("e", col), bbHoleId("e", col + 2), bbHoleId("f", col), bbHoleId("f", col + 1), bbHoleId("f", col + 2)];
    }
    return [bbHoleId("f", col), bbHoleId("f", col + 2), bbHoleId("e", col), bbHoleId("e", col + 1), bbHoleId("e", col + 2)];
  }
  return null;
}

function solveLinearSystem(aMat, bVec) {
  const n = bVec.length;
  if (n === 0) return [];
  const aug = aMat.map((row, i) => [...row, bVec[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r;
    }
    if (Math.abs(aug[pivot][col]) < 1e-15) continue;
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const diag = aug[col][col];
    for (let j = col; j <= n; j++) aug[col][j] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = aug[r][col];
      if (Math.abs(f) < 1e-18) continue;
      for (let j = col; j <= n; j++) aug[r][j] -= f * aug[col][j];
    }
  }
  return aug.map((row) => row[n]);
}

function solveStepNodal(unknownNets, idxMap, fixedVoltages, activeComps, voltages, capPrevV, dtS, maxIters = 16) {
  const n = unknownNets.length;
  if (n === 0) {
    Object.assign(voltages, fixedVoltages);
    return;
  }
  Object.assign(voltages, fixedVoltages);

  const stampBranch = (gMat, iVec, na, nb, gBranch, iEq = 0) => {
    if (na === nb) return;
    const ia = idxMap[na], ib = idxMap[nb];
    if (ia !== undefined) { gMat[ia][ia] += gBranch; iVec[ia] -= iEq; }
    if (ib !== undefined) { gMat[ib][ib] += gBranch; iVec[ib] += iEq; }
    if (ia !== undefined && ib !== undefined) {
      gMat[ia][ib] -= gBranch;
      gMat[ib][ia] -= gBranch;
    } else if (ia !== undefined) {
      iVec[ia] += gBranch * voltages[nb];
    } else if (ib !== undefined) {
      iVec[ib] += gBranch * voltages[na];
    }
  };

  const stampDiode = (gMat, iVec, na, nb, vf, rOn) => {
    if (voltages[na] - voltages[nb] > vf) {
      stampBranch(gMat, iVec, na, nb, 1.0 / rOn, -vf / rOn);
    } else {
      stampBranch(gMat, iVec, na, nb, 1e-9, 0);
    }
  };

  for (let it = 0; it < maxIters; it++) {
    const gMat = Array.from({ length: n }, () => new Array(n).fill(0));
    const iVec = new Array(n).fill(0);
    for (let i = 0; i < n; i++) gMat[i][i] += 1e-9;

    for (const { comp, spec, pnets } of activeComps) {
      const na = pnets[0], nb = pnets[1];
      if (spec.category === "resistor") {
        const rv = compEffectiveResistance(comp);
        if (rv) stampBranch(gMat, iVec, na, nb, 1.0 / rv);
      } else if (spec.category === "switch") {
        stampBranch(gMat, iVec, na, nb, comp.switch_closed !== false ? 20.0 : 1e-9);
      } else if (spec.category === "capacitor" && spec.capacitanceUf && dtS > 0) {
        const gBr = (spec.capacitanceUf * 1e-6) / dtS;
        const iEq = -gBr * (capPrevV[comp.id] || 0);
        stampBranch(gMat, iVec, na, nb, gBr, iEq);
      } else if ((spec.category === "diode" || spec.category === "led") && spec.vfVolts != null) {
        stampDiode(gMat, iVec, na, nb, spec.vfVolts, spec.category === "led" ? 4.0 : 2.0);
      } else if (spec.category === "pot" && pnets.length >= 3 && spec.resistanceOhm) {
        const nc = pnets[2];
        const ratio = Math.max(0.02, Math.min(0.98, comp.value_ratio ?? 0.5));
        stampBranch(gMat, iVec, na, nb, 1.0 / (spec.resistanceOhm * ratio));
        stampBranch(gMat, iVec, nb, nc, 1.0 / (spec.resistanceOhm * (1.0 - ratio)));
      } else if (spec.category === "bridge" && pnets.length >= 4) {
        const [nAc1, nPos, nNeg, nAc2] = pnets;
        const vf = spec.vfVolts || 0.7;
        stampDiode(gMat, iVec, nAc1, nPos, vf, 2.0);
        stampDiode(gMat, iVec, nAc2, nPos, vf, 2.0);
        stampDiode(gMat, iVec, nNeg, nAc1, vf, 2.0);
        stampDiode(gMat, iVec, nNeg, nAc2, vf, 2.0);
      } else if (spec.category === "regulator" && pnets.length >= 3) {
        const [nIn, nAdj, nOut] = pnets;
        const vIn = voltages[nIn], vAdj = voltages[nAdj], vOut = voltages[nOut];
        const gOut = 10.0;
        const iOut = idxMap[nOut], iAdj = idxMap[nAdj], iIn = idxMap[nIn];
        if (comp.kind === ComponentKind.REG_LM317 && vIn > vAdj + 1.5) {
          const vTarget = Math.min(vIn - 1.5, vAdj + 1.25);
          if (iOut !== undefined) {
            gMat[iOut][iOut] += gOut;
            if (vAdj + 1.25 <= vIn - 1.5) {
              if (iAdj !== undefined) gMat[iOut][iAdj] -= gOut;
              else iVec[iOut] += gOut * vAdj;
              iVec[iOut] += gOut * 1.25;
            } else {
              iVec[iOut] += gOut * (vIn - 1.5);
            }
          }
          if (iAdj !== undefined) iVec[iAdj] -= 50e-6;
          if (iIn !== undefined) iVec[iIn] -= Math.max(0, Math.min(1.5, gOut * (vTarget - vOut)));
        } else if (comp.kind === ComponentKind.REG_LM337 && vIn < vAdj - 1.5) {
          const vTarget = Math.max(vIn + 1.5, vAdj - 1.25);
          if (iOut !== undefined) {
            gMat[iOut][iOut] += gOut;
            if (vAdj - 1.25 >= vIn + 1.5) {
              if (iAdj !== undefined) gMat[iOut][iAdj] -= gOut;
              else iVec[iOut] += gOut * vAdj;
              iVec[iOut] -= gOut * 1.25;
            } else {
              iVec[iOut] += gOut * (vIn + 1.5);
            }
          }
          if (iAdj !== undefined) iVec[iAdj] += 50e-6;
          if (iIn !== undefined) iVec[iIn] -= Math.min(0, Math.max(-1.5, gOut * (vTarget - vOut)));
        } else {
          stampBranch(gMat, iVec, nIn, nOut, 1e-6);
        }
      } else if (spec.category === "transformer" && pnets.length >= 5) {
        const [nP1, nP2, nS1, nCt, nS2] = pnets;
        stampBranch(gMat, iVec, nP1, nP2, 1.0 / 220.0);
        const vSec = (16.6 / 230.0) * (voltages[nP1] - voltages[nP2]);
        const gSec = 2.0;
        stampBranch(gMat, iVec, nCt, nS1, gSec, -gSec * vSec);
        stampBranch(gMat, iVec, nS2, nCt, gSec, -gSec * vSec);
        if (idxMap[nCt] !== undefined) gMat[idxMap[nCt]][idxMap[nCt]] += 1e-6;
      }
    }

    const sol = solveLinearSystem(gMat, iVec);
    let maxDelta = 0;
    for (const nid of unknownNets) {
      const idx = idxMap[nid];
      const newV = 0.72 * sol[idx] + 0.28 * voltages[nid];
      maxDelta = Math.max(maxDelta, Math.abs(newV - voltages[nid]));
      voltages[nid] = newV;
    }
    if (maxDelta < 1e-4) break;
  }
}

function computeSimulation(state, runDiagnosticsSim = false) {
  const isBreadboard = state.board_mode === "breadboard";
  const allIds = new Set(PSU_TERMINALS.map((t) => t.id));
  const unions = [];

  if (isBreadboard) {
    for (let c = 1; c <= BB_COLS; c++) {
      for (const band of ["top", "bot"]) {
        for (const sign of ["+", "-"]) {
          const rid = bbRailId(band, sign, c);
          allIds.add(rid);
          if (c > 1) unions.push([bbRailId(band, sign, 1), rid]);
        }
      }
      for (const rows of [BB_UPPER_ROWS, BB_LOWER_ROWS]) {
        for (let i = 0; i < rows.length; i++) {
          const hid = bbHoleId(rows[i], c);
          allIds.add(hid);
          if (i > 0) unions.push([bbHoleId(rows[0], c), hid]);
        }
      }
    }
  } else {
    for (let i = 0; i < BUS_COUNT; i++) {
      allIds.add(topBusId(i));
      allIds.add(botBusId(i));
      for (const s of BUS_SUB_SOCKETS) {
        allIds.add(topBusSubId(i, s));
        allIds.add(botBusSubId(i, s));
        unions.push([topBusId(i), topBusSubId(i, s)]);
        unions.push([botBusId(i), botBusSubId(i, s)]);
      }
      if (i > 0) {
        unions.push([topBusId(0), topBusId(i)]);
        unions.push([botBusId(0), botBusId(i)]);
      }
    }
    for (let r = 0; r < GRID_ROWS.length; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const m = gridSocketId(r, c);
        allIds.add(m);
        for (const d of SUB_SOCKETS) {
          const sub = gridSubSocketId(r, c, d);
          allIds.add(sub);
          unions.push([m, sub]);
        }
      }
    }
  }

  const parent = {};
  for (const sid of allIds) parent[sid] = sid;
  const find = (x) => {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  };
  const union = (a, b) => {
    if (parent[a] === undefined || parent[b] === undefined) return;
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  for (const [ua, ub] of unions) union(ua, ub);
  for (const br of state.bridges) union(br.node_a, br.node_b);
  for (const w of state.wires) union(w.start_socket, w.end_socket);

  const groups = {};
  const socketToNet = {};
  for (const sid of allIds) {
    const root = find(sid);
    (groups[root] = groups[root] || []).push(sid);
    socketToNet[sid] = root;
  }

  const netPsuSpecs = {}, netSources = {}, shorts = [], shortedRoots = new Set(), shortedSockets = new Set();
  let hasAcOrCap = state.components.some((c) => ["capacitor", "transformer", "bridge"].includes(COMPONENT_SPECS[c.kind].category));

  for (const [root, members] of Object.entries(groups)) {
    const specs = [], srcs = [], sigs = new Set();
    for (const sid of members) {
      const sp = PSU_MAP[sid];
      if (!sp) continue;
      specs.push(sp);
      if (sp.kind === "dc_var") {
        srcs.push(`VAR ${state.variable_dc_voltage.toFixed(1)}V`);
        sigs.add(`VAR:${state.variable_dc_voltage.toFixed(2)}`);
      } else {
        if (sp.kind === "ac" || sp.kind === "phase") hasAcOrCap = true;
        srcs.push(sp.label);
        sigs.add(`${sp.kind}:${sp.label}`);
      }
    }
    netPsuSpecs[root] = specs;
    netSources[root] = srcs;
    const gndOnly = [...sigs].every((s) => s === "gnd:0V" || s === "gnd:GND");
    if (sigs.size > 1 && !gndOnly) {
      shortedRoots.add(root);
      for (const m of members) shortedSockets.add(m);
      const names = specs.map((s) => s.displayName);
      const msg = names.length === 2 ? `${names[0]} shorted directly to ${names[1]}` : `Shorted rails: ${names.join(", ")}`;
      shorts.push({ terminals: names, socket_ids: specs.map((s) => s.id), message: msg });
    }
  }

  const allNetIds = Object.keys(groups);
  const solveActive = (state.psu_power_on || runDiagnosticsSim) && allNetIds.some((r) => netPsuSpecs[r].length > 0) && shorts.length === 0;
  const activeComps = [];
  for (const comp of state.components) {
    const pnets = compAllPins(comp).map((p) => socketToNet[p]);
    if (pnets.some((n) => !n)) continue;
    if (new Set(pnets).size > 1) activeComps.push({ comp, spec: COMPONENT_SPECS[comp.kind], pnets });
  }

  const psuVoltagesAt = (tS) => {
    const fixed = {};
    const th = 2 * Math.PI * 50 * tS;
    for (const root of allNetIds) {
      const specs = netPsuSpecs[root];
      if (!specs.length) continue;
      const sp = specs[0];
      if (sp.kind === "dc_var") fixed[root] = state.variable_dc_voltage;
      else if (sp.kind === "dc_fixed") fixed[root] = sp.nominalV;
      else if (sp.kind === "ac" || sp.kind === "phase") fixed[root] = sp.nominalV * Math.SQRT2 * Math.sin(th + (sp.phaseDeg * Math.PI) / 180);
      else if (sp.kind === "gnd") fixed[root] = 0.0;
    }
    return fixed;
  };

  const netWaveforms = {};
  for (const nid of allNetIds) netWaveforms[nid] = [];
  const peakFwdMa = {}, peakRevV = {}, lastVab = {}, peakIma = {}, powerW = {};
  for (const c of state.components) { peakFwdMa[c.id] = 0; peakRevV[c.id] = 0; lastVab[c.id] = 0; peakIma[c.id] = 0; powerW[c.id] = 0; }

  if (solveActive) {
    const fixed0 = psuVoltagesAt(0);
    const unknownNets = allNetIds.filter((nid) => fixed0[nid] === undefined);
    const idxMap = Object.fromEntries(unknownNets.map((nid, i) => [nid, i]));
    const voltages = {};
    for (const nid of allNetIds) voltages[nid] = fixed0[nid] ?? 0;
    const capPrevV = {};

    if (!hasAcOrCap) {
      solveStepNodal(unknownNets, idxMap, fixed0, activeComps, voltages, capPrevV, 0, 28);
      for (const nid of allNetIds) netWaveforms[nid] = new Array(WAVEFORM_SAMPLES).fill(voltages[nid]);
      for (const { comp, spec, pnets } of activeComps) {
        const vAb = voltages[pnets[0]] - voltages[pnets[1]];
        lastVab[comp.id] = spec.category === "regulator" && pnets.length >= 3 ? voltages[pnets[2]] : vAb;
        if ((spec.category === "diode" || spec.category === "led") && spec.vfVolts != null) {
          const rOn = spec.category === "led" ? 4.0 : 2.0;
          if (vAb > spec.vfVolts) {
            const ima = ((vAb - spec.vfVolts) / rOn) * 1000;
            peakFwdMa[comp.id] = ima; peakIma[comp.id] = ima;
          } else if (vAb < 0) peakRevV[comp.id] = -vAb;
        } else if (spec.category === "resistor") {
          const rv = compEffectiveResistance(comp);
          if (rv) { peakIma[comp.id] = (vAb / rv) * 1000; powerW[comp.id] = (vAb * vAb) / rv; }
        }
      }
    } else {
      const dtS = WAVEFORM_DURATION_S / WAVEFORM_SAMPLES;
      const warmup = 120, total = warmup + WAVEFORM_SAMPLES;
      const pSum = {};
      for (let step = 0; step < total; step++) {
        solveStepNodal(unknownNets, idxMap, psuVoltagesAt(step * dtS), activeComps, voltages, capPrevV, dtS, 14);
        for (const { comp, spec, pnets } of activeComps) {
          const vAb = voltages[pnets[0]] - voltages[pnets[1]];
          if (spec.category === "capacitor") capPrevV[comp.id] = vAb;
          if (step >= warmup) {
            const vt = spec.category === "regulator" && pnets.length >= 3 ? voltages[pnets[2]] : vAb;
            if (Math.abs(vt) >= Math.abs(lastVab[comp.id])) lastVab[comp.id] = vt;
            if ((spec.category === "diode" || spec.category === "led") && spec.vfVolts != null) {
              const rOn = spec.category === "led" ? 4.0 : 2.0;
              if (vAb > spec.vfVolts) {
                const ima = ((vAb - spec.vfVolts) / rOn) * 1000;
                if (ima > peakFwdMa[comp.id]) { peakFwdMa[comp.id] = ima; peakIma[comp.id] = ima; }
              } else if (vAb < 0) peakRevV[comp.id] = Math.max(peakRevV[comp.id], -vAb);
            } else if (spec.category === "resistor") {
              const rv = compEffectiveResistance(comp);
              if (rv) {
                const ima = (vAb / rv) * 1000;
                if (Math.abs(ima) > Math.abs(peakIma[comp.id])) peakIma[comp.id] = ima;
                pSum[comp.id] = (pSum[comp.id] || 0) + (vAb * vAb) / rv;
              }
            }
          }
        }
        if (step >= warmup) for (const nid of allNetIds) netWaveforms[nid].push(voltages[nid]);
      }
      for (const [cid, s] of Object.entries(pSum)) powerW[cid] = s / WAVEFORM_SAMPLES;
    }
  } else {
    for (const nid of allNetIds) netWaveforms[nid] = new Array(WAVEFORM_SAMPLES).fill(0);
  }

  const nets = {};
  for (const [root, members] of Object.entries(groups)) {
    const srcs = netSources[root];
    const conflict = shortedRoots.has(root);
    const wf = netWaveforms[root];
    let peakV = 0;
    for (const v of wf) if (Math.abs(v) > Math.abs(peakV)) peakV = v;
    const isEnergized = state.psu_power_on && (srcs.length > 0 || Math.abs(peakV) > 0.2);
    let label = "Floating (Unconnected)";
    if (conflict) label = `SHORT CIRCUIT (${srcs.join(" + ")})`;
    else if (srcs.length && state.psu_power_on) label = `Energized: ${srcs[0]}`;
    else if (srcs.length) label = `Connected to ${srcs[0]} [PSU OFF]`;
    else if (isEnergized) label = `Live Node (${peakV >= 0 ? "+" : ""}${peakV.toFixed(1)}V)`;
    const info = { sources: srcs, label, isEnergized, hasConflict: conflict, voltage: solveActive ? peakV : null };
    for (const sid of members) nets[sid] = info;
  }

  const compStates = {};
  for (const c of state.components) {
    const spec = COMPONENT_SPECS[c.kind];
    if (!state.psu_power_on && !runDiagnosticsSim) {
      compStates[c.id] = { vAb: 0, currentMa: 0, isConducting: false, brightness: 0, isOverpowered: false, statusText: `${spec.name} (PSU OFF)` };
      continue;
    }
    if (shorts.length) {
      compStates[c.id] = { vAb: 0, currentMa: 0, isConducting: false, brightness: 0, isOverpowered: false, statusText: `${spec.name} (Halted: Short Circuit)` };
      continue;
    }
    const vShow = lastVab[c.id];
    if (spec.category === "diode" || spec.category === "led") {
      const iFwd = peakFwdMa[c.id], conducting = iFwd >= 0.25;
      const brightness = spec.category === "led" && conducting && state.psu_power_on ? Math.min(1, Math.max(0, (iFwd - 0.2) / 14)) : 0;
      const stTxt = spec.category === "led" ? (conducting ? `ON (${iFwd.toFixed(1)} mA)` : `OFF (Vab=${vShow.toFixed(2)}V)`) : (conducting ? `Conducting (${iFwd.toFixed(1)} mA)` : `Blocking (Vab=${vShow.toFixed(2)}V)`);
      compStates[c.id] = { vAb: vShow, currentMa: iFwd, isConducting: conducting, brightness, isOverpowered: false, statusText: `${spec.name}: ${stTxt}` };
    } else if (spec.category === "resistor") {
      const ipk = peakIma[c.id], pw = powerW[c.id], pLim = c.power_limit_w || 0.25;
      const over = pw > pLim * 1.01;
      compStates[c.id] = {
        vAb: vShow, currentMa: ipk, isConducting: Math.abs(ipk) >= 0.05, brightness: 0, isOverpowered: over,
        statusText: `Resistor ${compShortLabel(c)} (${pLim}W max): V=${vShow.toFixed(2)}V, I=${ipk.toFixed(1)} mA, P=${(pw * 1000).toFixed(0)} mW${over ? " [OVERLOAD!]" : ""}`,
      };
    } else if (spec.category === "pot") {
      const pct = Math.round((c.value_ratio ?? 0.5) * 100);
      compStates[c.id] = { vAb: vShow, currentMa: 0, isConducting: true, brightness: 0, isOverpowered: false, statusText: `${spec.name}: Wiper ${pct}%` };
    } else if (spec.category === "switch") {
      compStates[c.id] = { vAb: vShow, currentMa: 0, isConducting: c.switch_closed !== false, brightness: 0, isOverpowered: false, statusText: `${spec.name}: ${c.switch_closed !== false ? "CLOSED" : "OPEN"}` };
    } else if (spec.category === "regulator") {
      compStates[c.id] = { vAb: vShow, currentMa: 0, isConducting: Math.abs(vShow) >= 0.5, brightness: 0, isOverpowered: false, statusText: `${spec.name}: Vout=${vShow >= 0 ? "+" : ""}${vShow.toFixed(2)}V` };
    } else {
      compStates[c.id] = { vAb: vShow, currentMa: 0, isConducting: false, brightness: 0, isOverpowered: false, statusText: `${spec.name}: V=${vShow.toFixed(2)}V` };
    }
  }

  // Diagnostics
  const diags = [];
  for (const sc of shorts) diags.push({ severity: "error", title: "SHORT CIRCUIT DETECTED", detail: sc.message });
  const netAdj = {}, netCompCnt = {};
  for (const r of allNetIds) { netAdj[r] = new Set(); netCompCnt[r] = 0; }
  for (const c of state.components) {
    const pnets = compAllPins(c).map((p) => socketToNet[p]).filter(Boolean);
    for (const np of pnets) netCompCnt[np]++;
    for (let i = 0; i < pnets.length; i++) for (let j = i + 1; j < pnets.length; j++) { netAdj[pnets[i]].add(pnets[j]); netAdj[pnets[j]].add(pnets[i]); }
  }
  const psuReach = new Set(allNetIds.filter((r) => netPsuSpecs[r].length > 0));
  const q = [...psuReach];
  while (q.length) {
    const cur = q.pop();
    for (const nxt of netAdj[cur] || []) if (!psuReach.has(nxt)) { psuReach.add(nxt); q.push(nxt); }
  }
  const normFn = isBreadboard ? bbStripKey : mainGridSocketId;
  for (const c of state.components) {
    const spec = COMPONENT_SPECS[c.kind];
    const pins = compAllPins(c);
    const pnets = pins.map((p) => socketToNet[p]);
    if (pnets.some((n) => !n)) continue;
    const paN = socketDisplayName(pins[0]), pbN = socketDisplayName(pins[pins.length - 1]);
    if (new Set(pnets).size === 1) {
      diags.push({ severity: "warning", title: `Bypassed ${compShortLabel(c)}`, detail: `${spec.name} (${paN}–${pbN}) has all pins shorted together.` });
      continue;
    }
    const dangling = [];
    pins.forEach((p, idx) => {
      const np = pnets[idx];
      const blocks = new Set(groups[np].map(normFn));
      if (blocks.size === 1 && netCompCnt[np] === 1 && netPsuSpecs[np].length === 0) dangling.push(socketDisplayName(p));
    });
    if (dangling.length) {
      diags.push({ severity: "warning", title: `Floating ${compShortLabel(c)}`, detail: `${spec.name}: ${dangling.join(", ")} unconnected.` });
      continue;
    }
    if (pnets.some((np) => !psuReach.has(np))) {
      diags.push({ severity: "warning", title: `Unpowered ${compShortLabel(c)}`, detail: `${spec.name} (${paN}–${pbN}) has no path to PSU.` });
      continue;
    }
    if ((spec.category === "diode" || spec.category === "led") && !shorts.length) {
      if (peakFwdMa[c.id] > 450) diags.push({ severity: "error", title: `Overcurrent ${spec.shortLabel}`, detail: `${spec.name} conducts ${peakFwdMa[c.id].toFixed(0)} mA — check polarity or resistance.` });
      else if (peakFwdMa[c.id] < 0.05 && peakRevV[c.id] > spec.vfVolts) diags.push({ severity: "warning", title: `Reversed / Blocking ${spec.shortLabel}`, detail: `${spec.name} never conducts (reverse up to -${peakRevV[c.id].toFixed(1)}V).` });
    }
    if (spec.category === "resistor" && !shorts.length && powerW[c.id] > (c.power_limit_w || 0.25) * 1.01) {
      diags.push({ severity: "error", title: `Overpowered ${compShortLabel(c)}`, detail: `${compShortLabel(c)} (${paN}–${pbN}) dissipating ${powerW[c.id].toFixed(2)} W (> ${c.power_limit_w || 0.25} W limit)!` });
    }
  }
  if (!diags.length) {
    if (!state.wires.length && !state.bridges.length && !state.components.length) {
      diags.push({ severity: "info", title: "Board Empty", detail: "Wire terminals or plug in component modules, then click Verify & Run Simulation." });
    } else {
      diags.push({ severity: "ok", title: "Circuit Verified", detail: `0 short circuits or faults (${state.wires.length} wires, ${state.bridges.length} jumpers, ${state.components.length} parts).` });
    }
  }

  return { nets, components: compStates, shorts, diagnostics: diags, netWaveforms, socketToNet, shortedSockets };
}

function measureProbe(sim, posSocket, negSocket) {
  const na = sim.socketToNet[posSocket], nb = sim.socketToNet[negSocket];
  if (!na || !nb) return null;
  const wa = sim.netWaveforms[na], wb = sim.netWaveforms[nb];
  if (!wa || !wb || !wa.length) return null;
  const samples = wa.map((a, i) => a - wb[i]);
  const n = samples.length;
  const dcVolts = samples.reduce((s, v) => s + v, 0) / n;
  const acRmsVolts = Math.sqrt(samples.reduce((s, v) => s + (v - dcVolts) ** 2, 0) / n);
  const vMin = Math.min(...samples), vMax = Math.max(...samples);
  const vppVolts = vMax - vMin;
  let freqLabel = "DC / Flat";
  if (vppVolts > 0.25) {
    let crossings = 0;
    for (let i = 1; i < n; i++) if (samples[i - 1] - dcVolts <= 0 && samples[i] - dcVolts > 0) crossings++;
    const estHz = crossings / WAVEFORM_DURATION_S;
    freqLabel = estHz >= 80 ? "100 Hz (Full-Wave)" : estHz >= 35 ? "50 Hz AC" : `~${Math.round(estHz)} Hz`;
  }
  return { posSocket, negSocket, samples, dcVolts, acRmsVolts, vppVolts, freqLabel };
}

function createBridgePreset(boardMode) {
  if (boardMode === "breadboard") {
    return {
      psu_power_on: true, variable_dc_voltage: 12.0, board_mode: "breadboard", _nextId: 12,
      components: [
        { id: "comp_1", kind: ComponentKind.BRIDGE_RECT, pin_a: "bb:e7", pin_b: "bb:e8", extra_pins: ["bb:f7", "bb:f8"], rotation: 0 },
        { id: "comp_2", kind: ComponentKind.RES_1K, pin_a: "bb:e13", pin_b: "bb:f13", rotation: 90, power_limit_w: 0.25 },
      ],
      bridges: [],
      wires: [
        { id: "wire_1", start_socket: "psu:12VAC", end_socket: "bb:b7", color_name: "Yellow" },
        { id: "wire_2", start_socket: "psu:0V", end_socket: "bb:i8", color_name: "Black" },
        { id: "wire_3", start_socket: "bb:a8", end_socket: "bb_rail:top:+:8", color_name: "Red" },
        { id: "wire_4", start_socket: "bb_rail:top:+:13", end_socket: "bb:a13", color_name: "Red" },
        { id: "wire_5", start_socket: "bb:j7", end_socket: "bb_rail:bot:-:7", color_name: "Blue" },
        { id: "wire_6", start_socket: "bb_rail:bot:-:13", end_socket: "bb:j13", color_name: "Blue" },
      ],
      probes: ["bb:b13", "bb:i13"],
    };
  }
  return {
    psu_power_on: true, variable_dc_voltage: 12.0, board_mode: "patch_panel", _nextId: 20,
    components: [
      { id: "comp_1", kind: ComponentKind.DIODE_1N4007, pin_a: "grid:D3", pin_b: "grid:C3", rotation: 270 },
      { id: "comp_2", kind: ComponentKind.DIODE_1N4007, pin_a: "grid:D5", pin_b: "grid:C5", rotation: 270 },
      { id: "comp_3", kind: ComponentKind.DIODE_1N4007, pin_a: "grid:F3", pin_b: "grid:E3", rotation: 270 },
      { id: "comp_4", kind: ComponentKind.DIODE_1N4007, pin_a: "grid:F5", pin_b: "grid:E5", rotation: 270 },
      { id: "comp_5", kind: ComponentKind.RES_1K, pin_a: "grid:D8", pin_b: "grid:E8", rotation: 90, power_limit_w: 0.25 },
    ],
    bridges: [
      { id: "bridge_1", node_a: "grid:D3", node_b: "grid:E3" },
      { id: "bridge_2", node_a: "grid:D5", node_b: "grid:E5" },
      { id: "bridge_3", node_a: "grid:C3", node_b: "grid:C4" },
      { id: "bridge_4", node_a: "grid:C4", node_b: "grid:C5" },
      { id: "bridge_5", node_a: "grid:F3", node_b: "grid:F4" },
      { id: "bridge_6", node_a: "grid:F4", node_b: "grid:F5" },
    ],
    wires: [
      { id: "wire_1", start_socket: "psu:12VAC", end_socket: "grid:D3:L", color_name: "Yellow" },
      { id: "wire_2", start_socket: "psu:0V", end_socket: "grid:E5:R", color_name: "Black" },
      { id: "wire_3", start_socket: "grid:C5:R", end_socket: "bus_top:5", color_name: "Red" },
      { id: "wire_4", start_socket: "bus_top:8", end_socket: "grid:D8:L", color_name: "Red" },
      { id: "wire_5", start_socket: "grid:F5:R", end_socket: "bus_bot:5", color_name: "Blue" },
      { id: "wire_6", start_socket: "bus_bot:8", end_socket: "grid:E8:L", color_name: "Blue" },
    ],
    probes: ["grid:D8:R", "grid:E8:R"],
  };
}

function createLedPreset(boardMode) {
  if (boardMode === "breadboard") {
    return {
      psu_power_on: true, variable_dc_voltage: 12.0, board_mode: "breadboard", _nextId: 10,
      components: [
        { id: "comp_1", kind: ComponentKind.RES_470, pin_a: "bb:c4", pin_b: "bb:c6", rotation: 0, power_limit_w: 0.25 },
        { id: "comp_2", kind: ComponentKind.LED_RED, pin_a: "bb:c8", pin_b: "bb:c10", rotation: 0 },
      ],
      bridges: [{ id: "bridge_1", node_a: "bb:d6", node_b: "bb:d8" }],
      wires: [
        { id: "wire_1", start_socket: "psu:+5V", end_socket: "bb_rail:top:+:2", color_name: "Red" },
        { id: "wire_2", start_socket: "bb_rail:top:+:4", end_socket: "bb:a4", color_name: "Red" },
        { id: "wire_3", start_socket: "bb:a10", end_socket: "bb_rail:bot:-:10", color_name: "Black" },
        { id: "wire_4", start_socket: "psu:GND", end_socket: "bb_rail:bot:-:2", color_name: "Black" },
      ],
      probes: ["bb:b8", "bb:b10"],
    };
  }
  return {
    psu_power_on: true, variable_dc_voltage: 12.0, board_mode: "patch_panel", _nextId: 10,
    components: [
      { id: "comp_1", kind: ComponentKind.RES_470, pin_a: "grid:C3", pin_b: "grid:C4", rotation: 0, power_limit_w: 0.25 },
      { id: "comp_2", kind: ComponentKind.LED_RED, pin_a: "grid:C5", pin_b: "grid:C6", rotation: 0 },
    ],
    bridges: [{ id: "bridge_1", node_a: "grid:C4", node_b: "grid:C5" }],
    wires: [
      { id: "wire_1", start_socket: "psu:+5V", end_socket: "bus_top:3", color_name: "Red" },
      { id: "wire_2", start_socket: "bus_top:3", end_socket: "grid:C3:U", color_name: "Red" },
      { id: "wire_3", start_socket: "grid:C6:U", end_socket: "bus_bot:6", color_name: "Black" },
      { id: "wire_4", start_socket: "psu:GND", end_socket: "bus_bot:1", color_name: "Black" },
    ],
    probes: ["grid:C5:D", "grid:C6:D"],
  };
}
