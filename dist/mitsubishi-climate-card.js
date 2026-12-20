/**
 * Mitsubishi Climate Card – a Home Assistant dashboard card for Mitsubishi
 * Heavy Industries air conditioners (integration "mitsubishi_wf_rac"), in the
 * look of the touch display https://github.com/yannick80/mitsubishi-climate-display
 * https://github.com/yannick80/ha-mitsubishi-climate-card
 *
 * Plain custom element, no build step and no dependencies.
 */

(function () {
"use strict";

const VERSION = "0.3.0";
const CARD = "mitsubishi-climate-card";
const PLATFORM = "mitsubishi_wf_rac";

// Taps are collected this long and go out together: every command locks other
// clients (app, wall display) out of the air conditioner for a while.
const STAGE_MS = 1000;
// A command Home Assistant has taken but the state never shows: give up.
const CONFIRM_MS = 20000;
const NOTICE_MS = 6000;
// The integration also offers 10–17 °C and 31 °C, which are the unit's away mode.
const RANGE_C = [18, 30];

// The values are in STYLE: one set for the black display, one for the theme's
// own card background (dark and light).
const COLOR = {
  text: "var(--mc-text)", muted: "var(--mc-muted)", dim: "var(--mc-dim)",
  wanted: "var(--mc-wanted)", bad: "var(--mc-bad)", warn: "var(--mc-wanted)",
};
const BACKGROUNDS = ["black", "theme"]; // the first is the default

const MODES = [
  { id: "auto", icon: "mdi:thermostat-auto", color: "var(--mc-auto)" },
  { id: "cool", icon: "mdi:snowflake", color: "var(--mc-cool)" },
  { id: "heat", icon: "mdi:weather-sunny", color: "var(--mc-heat)" },
  { id: "fan_only", icon: "mdi:fan", color: "var(--mc-fan)" },
  { id: "dry", icon: "mdi:water-percent", color: "var(--mc-dry)" },
];
const FANS = ["auto", "quiet", "low", "medium", "high"]; // index = step, 0 = auto
const AUTO_3D = "3d_auto";
// CO2 in ppm: 1000 and 2000 are the guide values of the German Environment
// Agency. The corner is filled from 1400 on, so the warning stays rare.
const CO2 = { raised: 1000, air: 1400, bad: 2000 };

const STRINGS = {
  de: {
    auto: "Auto", cool: "Kühlen", heat: "Heizen", fan_only: "Lüften", dry: "Entfeuchten",
    off: "Aus", on: "Ein", offline: "Getrennt",
    idle: "Leerlauf", defrosting: "Abtauen", preheating: "Vorheizen", cleaning: "Trocknet",
    key_fan: "Lüfter", key_menu: "Menü", key_up: "Wärmer", key_down: "Kälter", key_power: "Ein/Aus", back: "Zurück",
    previous: "zurück", next: "weiter",
    settings: "Einstellungen", unit: "Klimaanlage", toggle: "Umschalten", mode: "Betriebsart",
    fan: "Ventilator", step: "Stufe {n}", ud: "Vert. Lamelle", lr: "Hor. Lamelle", d3: "3D AUTO",
    vane: {
      up_down_auto: "Schwenken", highest: "Oben", middle: "Oben-Mitte", normal: "Mitte-Unten", lowest: "Unten",
      left_right_auto: "Schwenken", left_left: "Ganz links", left_center: "Halb links", center_center: "Mitte",
      center_right: "Halb rechts", right_right: "Ganz rechts", left_right: "Links-Rechts", right_left: "Rechts-Links",
      "3d_auto": "3D Auto",
    },
    inside: "Innen {v}", outside: "Außen {v}", compressor: "Kompressor {v}",
    running: "läuft", stopped: "steht", defrost: "taut ab", energy: "Energie {v}",
    fault: "Störung {v}", no_fault: "Keine Störung",
    not_applied: "Nicht übernommen", max: "Höchstens {v}", min: "Mindestens {v}",
    heating: "Heizung", target: "Soll {v}", air: "Lüften",
    no_entity: "Bitte eine Klimaanlage auswählen (climate).", missing: "Entität {e} nicht gefunden",
    editor: { entity: "Klimaanlage", name: "Name über der Anzeige (leer = keiner)", heating: "Heizung des Raums (Ecke links oben)", co2: "CO₂-Sensor (Ecke rechts oben)", background: "Hintergrund", black: "Schwarz (wie das Display)", theme: "Wie die anderen Karten (Theme)" },
  },
  en: {
    auto: "Auto", cool: "Cool", heat: "Heat", fan_only: "Fan", dry: "Dry",
    off: "Off", on: "On", offline: "Disconnected",
    idle: "Idle", defrosting: "Defrost", preheating: "Preheat", cleaning: "Drying",
    key_fan: "Fan", key_menu: "Menu", key_up: "Warmer", key_down: "Cooler", key_power: "On/off", back: "Back",
    previous: "previous", next: "next",
    settings: "Settings", unit: "Air conditioner", toggle: "Switch", mode: "Mode",
    fan: "Fan speed", step: "Speed {n}", ud: "Vertical vane", lr: "Horiz. vane", d3: "3D AUTO",
    vane: {
      up_down_auto: "Swing", highest: "Top", middle: "Upper middle", normal: "Lower middle", lowest: "Bottom",
      left_right_auto: "Swing", left_left: "Far left", left_center: "Left-centre", center_center: "Centre",
      center_right: "Right-centre", right_right: "Far right", left_right: "Left-right", right_left: "Right-left",
      "3d_auto": "3D Auto",
    },
    inside: "Inside {v}", outside: "Outside {v}", compressor: "Compressor {v}",
    running: "running", stopped: "off", defrost: "defrosting", energy: "Energy {v}",
    fault: "Fault {v}", no_fault: "No fault",
    not_applied: "Not applied", max: "At most {v}", min: "At least {v}",
    heating: "Heating", target: "Set {v}", air: "Air room",
    no_entity: "Please pick an air conditioner (climate).", missing: "Entity {e} not found",
    editor: { entity: "Air conditioner", name: "Name above the display (empty = none)", heating: "Room heating (top left corner)", co2: "CO₂ sensor (top right corner)", background: "Background", black: "Black (like the display)", theme: "Like the other cards (theme)" },
  },
};

// Subsets of Inter and Nunito (SIL Open Font License 1.1, see LICENSE-fonts.txt),
// written by tools/embed-fonts.py. Nothing is loaded from the network.
const FONTS = [
  { family: "MCC Inter", weight: "300", data: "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" },
  { family: "MCC Inter", weight: "600", data: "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" },
  { family: "MCC Nunito", weight: "600", data: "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" },
  { family: "MCC Nunito", weight: "700", data: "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" },
];

// ------------------------------------------------------------ logic (no DOM)

function langOf(hass) {
  const l = (hass && ((hass.locale && hass.locale.language) || hass.language)) || "en";
  return String(l).toLowerCase();
}
function strings(hass) {
  return STRINGS[langOf(hass).split("-")[0]] || STRINGS.en;
}
function fmt(template, v) {
  return template.replace(/\{\w+\}/, v);
}
function number(v) {
  const n = v === null || v === undefined || v === "" ? NaN : Number(v);
  return isFinite(n) ? n : NaN;
}
// 25.7 -> "25,7" in German, NaN -> "–"
function num(v, digits, hass) {
  if (isNaN(v)) return "–";
  let s = Math.abs(v).toFixed(digits);
  const zero = Number(s) === 0;
  if (langOf(hass).indexOf("de") === 0) s = s.replace(".", ",");
  return v < 0 && !zero ? "−" + s : s;
}

// The unit's other entities, found by device and translation key, so renamed
// entity ids do not matter: { outdoor, error, energy_usage, compressor, 3d_auto }
function siblings(hass, entityId) {
  const reg = (hass && hass.entities) || {};
  const own = reg[entityId];
  const out = {};
  if (!own || !own.device_id) return out;
  Object.keys(reg).forEach((id) => {
    const e = reg[id];
    if (e.device_id !== own.device_id || e.platform !== PLATFORM || !e.translation_key) return;
    out[`${id.split(".")[0]}.${e.translation_key}`] = id;
  });
  return out;
}

// What the unit reports, as the fields a tap can change
function settings(st) {
  const a = st.attributes || {};
  return {
    power: st.state !== "off",
    mode: st.state === "off" ? null : st.state, // not known while off
    temp: number(a.temperature),
    fan: a.fan_mode,
    ud: a.swing_mode,
    lr: a.swing_horizontal_mode,
    d3: a.swing_mode === AUTO_3D,
  };
}

// Does the reported state already show the wanted value of this field?
function reached(now, key, value) {
  if (key === "temp") return Math.abs(now.temp - value) < 0.01;
  return now[key] === value;
}

function range(st, hass) {
  const a = st.attributes || {};
  const unit = (hass.config && hass.config.unit_system && hass.config.unit_system.temperature) || "°C";
  const c = unit === "°C";
  const lo = number(a.min_temp);
  const hi = number(a.max_temp);
  const f = (v) => (c ? v : Math.round(v * 1.8 + 32));
  return {
    unit,
    step: number(a.target_temp_step) || (c ? 0.5 : 1),
    min: isNaN(lo) ? f(RANGE_C[0]) : Math.max(lo, f(RANGE_C[0])),
    max: isNaN(hi) ? f(RANGE_C[1]) : Math.min(hi, f(RANGE_C[1])),
  };
}

// Next value of a list, `dir` steps on, around the ends. A value that is not
// in the list (3D auto on a vane) goes to the first or last one.
function cycle(list, value, dir) {
  const i = list.indexOf(value);
  if (i < 0) return dir > 0 ? list[0] : list[list.length - 1];
  return list[(i + dir + list.length) % list.length];
}

function options(st, key) {
  const a = st.attributes || {};
  if (key === "fan") return FANS.filter((f) => (a.fan_modes || []).indexOf(f) !== -1);
  const list = (key === "ud" ? a.swing_modes : a.swing_horizontal_modes) || [];
  return list.filter((m) => m !== AUTO_3D);
}

// The service calls for the wanted changes. They go out in the same moment:
// the integration merges calls within 500 ms into one command.
function calls(entityId, want, sib) {
  const out = [];
  const add = (service, data, domain, id) =>
    out.push({ domain: domain || "climate", service, data: { entity_id: id || entityId, ...data } });
  if (want.power === false) add("turn_off", {});
  else if (want.mode) add("set_hvac_mode", { hvac_mode: want.mode });
  else if (want.power === true) add("turn_on", {});
  if (want.temp !== undefined) add("set_temperature", { temperature: want.temp });
  if (want.fan !== undefined) add("set_fan_mode", { fan_mode: want.fan });
  if (want.ud !== undefined) add("set_swing_mode", { swing_mode: want.ud });
  if (want.lr !== undefined) add("set_swing_horizontal_mode", { swing_horizontal_mode: want.lr });
  if (want.d3 !== undefined) {
    // The switch brings the vanes back to where they were; without it 3D auto
    // can only be left by naming a position.
    const sw = sib["switch.3d_auto"];
    if (sw) add(want.d3 ? "turn_on" : "turn_off", {}, "switch", sw);
    else add("set_swing_mode", { swing_mode: want.d3 ? AUTO_3D : "up_down_auto" });
  }
  return out;
}

// The two optional corners: the room's own heating and its CO2
function heatingCorner(hass, id) {
  if (!id) return null;
  const t = strings(hass);
  const st = hass.states[id];
  const ok = !!st && st.state !== "unavailable" && st.state !== "unknown";
  const a = (ok && st.attributes) || {};
  const deg = (v) => (isNaN(v) ? "–" : num(v, 1, hass) + "°");
  return {
    value: deg(number(a.current_temperature)),
    sub: !ok ? t.offline : st.state === "off" ? t.off : fmt(t.target, deg(number(a.temperature))),
  };
}
function co2Corner(hass, id) {
  if (!id) return null;
  const t = strings(hass);
  const st = hass.states[id];
  const v = number(st && st.state);
  if (isNaN(v)) return { value: "–", sub: t.offline, level: "gone" };
  const ppm = Math.round(v);
  const level = ppm >= CO2.bad ? "bad" : ppm >= CO2.air ? "air" : ppm >= CO2.raised ? "raised" : "good";
  return { value: String(ppm), sub: level === "bad" || level === "air" ? t.air : "ppm", level };
}

// Classes of the card: whose background, and whether that one is light
function look(hass, config) {
  if (config.background !== "theme") return BACKGROUNDS[0];
  return hass.themes && hass.themes.darkMode === false ? "theme light" : "theme";
}

// Everything the card shows
function model(hass, config, want) {
  const t = strings(hass);
  const id = config.entity;
  if (!id) return { hint: t.no_entity };
  const st = hass && hass.states && hass.states[id];
  if (!st) return { hint: fmt(t.missing, id) };
  want = want || {};
  const a = st.attributes || {};
  const ok = st.state !== "unavailable" && st.state !== "unknown";
  const now = settings(st);
  const w = { ...now, ...want };
  if (want.d3 === true) w.ud = w.lr = AUTO_3D;
  const wanted = (k) => ok && want[k] !== undefined;
  const on = ok && w.power;
  const sib = siblings(hass, id);
  const value = (key) => {
    const s = sib[key] && hass.states[sib[key]];
    return s && s.state !== "unavailable" && s.state !== "unknown" ? s.state : undefined;
  };
  const r = range(st, hass);
  const mode = MODES.filter((m) => m.id === w.mode)[0];
  const changing = wanted("power") || wanted("mode");
  const action = a.hvac_action;
  const compressor = value("binary_sensor.compressor");

  let label = !ok ? t.offline : !w.power ? t.off : mode ? t[mode.id] : t.on;
  let extra = "";
  if (ok && !changing) {
    if (!w.power) extra = action === "drying" ? t.cleaning : "";
    else if (action === "idle" || (action === "drying" && compressor === "off")) extra = t.idle;
    else if (action === "defrosting" || action === "preheating") extra = t[action];
  }
  if (extra) label += " · " + extra;

  const indoor = ok ? number(a.current_temperature) : NaN;
  const tenths = num(indoor, 1, hass);
  const cut = tenths.search(/[.,]/);
  const step = FANS.indexOf(w.fan);
  const fault = value("sensor.error");
  const faulty = fault !== undefined && fault !== "00" && fault !== "";
  const fanName = step === 0 ? t.auto : step > 0 ? fmt(t.step, step) : "–";
  const temp = (v) => (isNaN(v) ? "–" : `${num(v, 1, hass)} ${r.unit}`);
  const outdoor = number(value("sensor.outdoor"));
  const energy = number(value("sensor.energy_usage"));
  const running = action === "defrosting" || value("binary_sensor.defrost") === "on"
    ? t.defrost
    : compressor !== undefined
    ? (compressor === "on" ? t.running : t.stopped)
    : "";

  return {
    entity: id,
    ok,
    on,
    name: config.name || "",
    heating: heatingCorner(hass, config.heating),
    co2: co2Corner(hass, config.co2),
    icon: ok && on && mode ? mode.icon : "mdi:air-conditioner",
    label: label.toUpperCase(),
    modeColor: !ok ? COLOR.dim : changing ? COLOR.wanted : on && mode ? mode.color : COLOR.muted,
    labelColor: !ok ? COLOR.warn : changing ? COLOR.wanted : on && mode ? mode.color : COLOR.muted,
    int: cut < 0 ? tenths : tenths.slice(0, cut),
    dec: cut < 0 ? "" : tenths.slice(cut),
    unit: r.unit,
    tempColor: on || !ok ? COLOR.text : COLOR.muted,
    set: ok && !isNaN(w.temp) ? num(w.temp, 1, hass) + r.unit : "",
    setColor: wanted("temp") ? COLOR.wanted : on ? COLOR.text : COLOR.muted,
    fanStep: ok ? step : -1,
    fanColor: wanted("fan") ? COLOR.wanted : on ? COLOR.text : COLOR.muted,
    note: ok && faulty ? fmt(t.fault, fault) : "",
    menu: {
      power: ok && w.power ? t.on : t.off,
      powerColor: changing ? COLOR.wanted : COLOR.text,
      modes: MODES.filter((m) => (a.hvac_modes || []).indexOf(m.id) !== -1).map((m) => ({
        id: m.id,
        icon: m.icon,
        name: t[m.id],
        selected: on && w.mode === m.id,
        wanted: on && wanted("mode") && w.mode === m.id,
        color: m.color,
      })),
      fan: ok ? fanName : "–",
      ud: ok ? t.vane[w.ud] || "–" : "–",
      lr: ok ? t.vane[w.lr] || "–" : "–",
      fanColor: wanted("fan") ? COLOR.wanted : COLOR.text,
      udColor: wanted("ud") ? COLOR.wanted : w.ud === AUTO_3D ? COLOR.muted : COLOR.text,
      lrColor: wanted("lr") ? COLOR.wanted : w.lr === AUTO_3D ? COLOR.muted : COLOR.text,
      hasUd: options(st, "ud").length > 0,
      hasLr: options(st, "lr").length > 0,
      has3d: (a.swing_modes || []).indexOf(AUTO_3D) !== -1,
      d3: ok && !!w.d3,
      info1: [fmt(t.inside, temp(indoor)), isNaN(outdoor) ? "" : fmt(t.outside, temp(outdoor))].filter(Boolean).join(" · "),
      info2: ok
        ? [running ? fmt(t.compressor, running) : "", isNaN(energy) ? "" : fmt(t.energy, `${num(energy, 2, hass)} kWh`)]
            .filter(Boolean)
            .join(" · ")
        : "",
      info3: !ok ? t.offline : fault === undefined ? "" : faulty ? fmt(t.fault, fault) : t.no_fault,
      info3Color: ok && faulty ? COLOR.bad : COLOR.muted,
    },
  };
}

// ------------------------------------------------------------ look

// The display is 480 units wide; --u is one of them. Without container units
// (Chrome < 105) it stays 1px.
const STYLE = `
  :host { display: block; container-type: inline-size; }
  ha-card {
    --u: 1px;
    position: relative;
    overflow: hidden;
    --mc-text: #f2f2f2;
    --mc-muted: #8a8a8f;
    --mc-dim: #4a4a4f;
    --mc-wanted: #ffb300;
    --mc-bad: #ef5350;
    --mc-auto: #66bb6a;
    --mc-cool: #42a5f5;
    --mc-heat: #ffc107;
    --mc-fan: #b0bec5;
    --mc-dry: #4dd0e1;
    --mc-page: #0e0e10;
    --mc-surface: #1c1c1f;
    --mc-raised: #3a3a40;
    --mc-press: #2a2a2e;
    --mc-press-raised: #55555c;
    --mc-want-bg: #5a4a1a;
    color: var(--mc-text);
    font-family: "MCC Nunito", Nunito, Roboto, sans-serif;
    font-weight: 600;
    -webkit-user-select: none;
    user-select: none;
  }
  ha-card.black { background: #000; border-color: transparent; }
  /* background: theme – ha-card keeps its own background, border and blur */
  ha-card.theme {
    --mc-text: var(--primary-text-color, #e1e1e1);
    --mc-muted: var(--secondary-text-color, #9b9b9b);
    --mc-dim: var(--disabled-text-color, #6f6f6f);
    --mc-page: transparent;
    --mc-surface: rgba(127, 127, 127, 0.16);
    --mc-raised: rgba(127, 127, 127, 0.3);
    --mc-press: rgba(127, 127, 127, 0.25);
    --mc-press-raised: rgba(127, 127, 127, 0.5);
    --mc-want-bg: rgba(255, 179, 0, 0.3);
  }
  /* the bright colours are unreadable on a light card */
  ha-card.theme.light {
    --mc-wanted: #a65a00;
    --mc-bad: #c62828;
    --mc-auto: #2e7d32;
    --mc-cool: #1565c0;
    --mc-heat: #a65a00;
    --mc-fan: #546e7a;
    --mc-dry: #00737f;
  }
  /* the menu is see-through there, so what lies under it has to go */
  ha-card.theme .open > :not(.page):not(.notice) { visibility: hidden; }
  @supports (width: 1cqw) { ha-card { --u: min(1.25px, calc(100cqw / 480)); } }
  ha-card.hint { padding: 16px; font-size: 14px; color: var(--mc-muted); }
  ha-card.warning { padding: 16px; font-size: 14px; color: var(--mc-bad); }
  [hidden] { display: none !important; }
  .screen { position: relative; width: calc(480 * var(--u)); height: calc(428 * var(--u)); margin: 0 auto; }
  .name { padding: calc(14 * var(--u)) 0 0; text-align: center; font-size: calc(16 * var(--u)); font-weight: 700; color: var(--mc-muted); }
  button {
    font: inherit;
    color: inherit;
    margin: 0;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  button:focus { outline: none; }
  button:focus-visible { outline: 2px solid #42a5f5; outline-offset: -2px; }
  ha-icon { display: block; }

  /* ---- main page */
  .center { position: absolute; left: 0; right: 0; display: flex; justify-content: center; white-space: nowrap; }
  .mode { top: calc(16 * var(--u)); --mdc-icon-size: calc(44 * var(--u)); }
  .label { top: calc(62 * var(--u)); font-size: calc(16 * var(--u)); line-height: 1.3; font-weight: 700; }
  .room { position: absolute; top: calc(84 * var(--u)); left: 0; width: 100%; height: calc(150 * var(--u)); cursor: pointer; }
  .int, .dec, .unit { position: absolute; line-height: 1; font-family: "MCC Inter", Inter, Roboto, sans-serif; font-weight: 300; white-space: nowrap; }
  .int { right: calc(188 * var(--u)); top: 0; font-size: calc(150 * var(--u)); }
  .dec { left: calc(292 * var(--u)); top: calc(70 * var(--u)); font-size: calc(64 * var(--u)); }
  .unit { left: calc(300 * var(--u)); top: calc(20 * var(--u)); font-size: calc(36 * var(--u)); }
  .set { top: calc(236 * var(--u)); font-size: calc(30 * var(--u)); line-height: 1.2; font-family: "MCC Inter", Inter, Roboto, sans-serif; }
  .corner { position: absolute; top: calc(8 * var(--u)); width: calc(118 * var(--u)); height: calc(90 * var(--u)); padding: 0 calc(12 * var(--u)); border-radius: calc(12 * var(--u)); color: var(--mc-muted); font-size: calc(16 * var(--u)); line-height: 1.3; white-space: nowrap; }
  .corner:active { background: var(--mc-press); }
  .corner div { pointer-events: none; }
  .corner sub { font-size: 0.7em; line-height: 0; }
  .corner .cv { font-family: "MCC Inter", Inter, Roboto, sans-serif; font-size: calc(30 * var(--u)); line-height: 1.2; color: var(--mc-text); }
  .c-heat { left: calc(8 * var(--u)); text-align: left; }
  .c-co2 { right: calc(8 * var(--u)); text-align: right; }
  .c-co2.good .cv { color: var(--mc-auto); }
  .c-co2.raised .cv { color: var(--mc-wanted); }
  .c-co2.gone .cv { color: var(--mc-muted); }
  .c-co2.air, .c-co2.air .cv { background: #ffb300; color: #2b1d00; }
  .c-co2.bad, .c-co2.bad .cv { background: #c62828; color: #fff; }
  .fan { position: absolute; top: calc(284 * var(--u)); left: calc(152 * var(--u)); height: calc(40 * var(--u)); display: flex; align-items: flex-end; color: var(--c); }
  .fan ha-icon { --mdc-icon-size: calc(24 * var(--u)); margin-right: calc(16 * var(--u)); margin-bottom: calc(4 * var(--u)); }
  .bar { box-sizing: border-box; width: calc(22 * var(--u)); margin-right: calc(6 * var(--u)); border: calc(2 * var(--u)) solid var(--c); border-radius: calc(4 * var(--u)); }
  .bar.full { background: var(--c); }
  .fanauto { margin-left: calc(4 * var(--u)); font-size: calc(16 * var(--u)); font-weight: 700; }
  .note { top: calc(332 * var(--u)); font-size: calc(14 * var(--u)); color: var(--mc-bad); }
  .key {
    position: absolute;
    bottom: calc(6 * var(--u));
    width: calc(88 * var(--u));
    height: calc(74 * var(--u));
    border-radius: calc(16 * var(--u));
    color: var(--mc-muted);
    display: flex;
    flex-direction: column;
    align-items: center;
    --mdc-icon-size: calc(44 * var(--u));
    padding-top: calc(4 * var(--u));
  }
  .key:active { background: var(--mc-press); }
  .key span { font-size: calc(14 * var(--u)); line-height: 1.3; }
  .off .key:not(.k-menu) { opacity: 0.4; pointer-events: none; }

  /* ---- menu */
  .page { position: absolute; top: 0; right: 0; bottom: 0; left: 0; background: var(--mc-page); display: flex; flex-direction: column; }
  .head { flex: none; display: flex; align-items: center; height: calc(52 * var(--u)); padding: 0 calc(8 * var(--u)); font-size: calc(24 * var(--u)); font-weight: 700; }
  .head button, .step { background: var(--mc-raised); border-radius: calc(10 * var(--u)); display: flex; align-items: center; justify-content: center; --mdc-icon-size: calc(28 * var(--u)); }
  .head button { width: calc(56 * var(--u)); height: calc(44 * var(--u)); margin-right: calc(14 * var(--u)); background: var(--mc-surface); }
  .head button:active, .step:active, .toggle:active, .m:active { background: var(--mc-press-raised); }
  .scroll { flex: 1 1 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: calc(4 * var(--u)) calc(12 * var(--u)) calc(12 * var(--u)); scrollbar-width: none; }
  .scroll::-webkit-scrollbar { display: none; }
  .row { box-sizing: border-box; display: flex; align-items: center; height: calc(58 * var(--u)); margin-bottom: calc(8 * var(--u)); padding: 0 calc(8 * var(--u)) 0 calc(16 * var(--u)); border-radius: calc(12 * var(--u)); background: var(--mc-surface); font-size: calc(18 * var(--u)); }
  .row .what { flex: 1 1 auto; }
  .row .power { font-size: calc(24 * var(--u)); font-weight: 700; margin-right: calc(16 * var(--u)); }
  .toggle { width: calc(104 * var(--u)); height: calc(44 * var(--u)); border-radius: calc(10 * var(--u)); background: var(--mc-raised); font-size: calc(14 * var(--u)); }
  .sub { margin: 0 0 calc(6 * var(--u)) calc(4 * var(--u)); font-size: calc(16 * var(--u)); font-weight: 700; color: var(--mc-muted); }
  .modes { display: flex; justify-content: space-between; margin-bottom: calc(12 * var(--u)); }
  .m { width: 19%; height: calc(84 * var(--u)); border-radius: calc(12 * var(--u)); background: var(--mc-surface); color: var(--mc-muted); display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: calc(8 * var(--u)) 0; font-size: calc(14 * var(--u)); --mdc-icon-size: calc(32 * var(--u)); }
  .m.sel { background: var(--mc-raised); color: var(--mc-text); }
  .m.want { background: var(--mc-want-bg); }
  .step { flex: none; width: calc(52 * var(--u)); height: calc(46 * var(--u)); }
  .val { flex: none; width: calc(148 * var(--u)); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sw { flex: none; position: relative; width: calc(72 * var(--u)); height: calc(36 * var(--u)); margin-right: calc(8 * var(--u)); border-radius: calc(18 * var(--u)); background: var(--mc-raised); transition: background-color 150ms; }
  .sw i { position: absolute; top: calc(3 * var(--u)); left: calc(3 * var(--u)); width: calc(30 * var(--u)); height: calc(30 * var(--u)); border-radius: 50%; background: #fff; transition: transform 150ms; }
  .sw.on { background: #42a5f5; }
  .sw.on i { transform: translateX(calc(36 * var(--u))); }
  .sw.want { box-shadow: 0 0 0 calc(2 * var(--u)) #ffb300; }
  .info { padding: calc(10 * var(--u)) calc(16 * var(--u)); border-radius: calc(12 * var(--u)); background: var(--mc-surface); font-size: calc(18 * var(--u)); line-height: 1.4; }
  .info small { display: block; font-size: calc(16 * var(--u)); font-weight: 700; color: var(--mc-muted); }
  .page.off .row, .page.off .modes { opacity: 0.4; pointer-events: none; }

  .notice { position: absolute; z-index: 1; top: calc(6 * var(--u)); left: 50%; transform: translateX(-50%); max-width: 92%; box-sizing: border-box; padding: calc(8 * var(--u)) calc(18 * var(--u)); border-radius: calc(20 * var(--u)); background: #ffb300; color: #1b1b1d; font-size: calc(16 * var(--u)); font-weight: 700; text-align: center; }
`;

// @font-face does not work inside a shadow root, so the fonts go to the document.
function loadFonts() {
  if (typeof FontFace === "undefined" || typeof document === "undefined" || !document.fonts || !document.fonts.add) return;
  FONTS.forEach((f) => {
    try {
      const face = new FontFace(f.family, `url(data:font/woff2;base64,${f.data})`, { weight: f.weight });
      document.fonts.add(face);
      face.load().catch(() => {});
    } catch (e) {
      /* the fallback fonts do */
    }
  });
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function icon(name) {
  const i = el("ha-icon");
  i.setAttribute("icon", name);
  return i;
}
function setText(e, s) {
  if (e.textContent !== s) e.textContent = s;
}
function setIcon(e, s) {
  if (e.getAttribute("icon") !== s) e.setAttribute("icon", s);
}

// ------------------------------------------------------------ card

class MitsubishiClimateCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement(`${CARD}-editor`);
  }

  static getStubConfig(hass) {
    const states = (hass && hass.states) || {};
    const reg = (hass && hass.entities) || {};
    const ids = Object.keys(states).filter((id) => id.indexOf("climate.") === 0 && reg[id] && reg[id].platform === PLATFORM);
    return ids.length ? { entity: ids[0] } : {};
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._want = {};
    this._menuOpen = false;
    this._notice = "";
    this._signature = "";
  }

  setConfig(config) {
    if (config === null || config === undefined) config = {};
    if (typeof config !== "object") throw new Error("Invalid configuration");
    if (config.entity && String(config.entity).indexOf("climate.") !== 0) throw new Error("'entity' must be a climate entity");
    if (this._config && this._config.entity !== config.entity) this._forget();
    if (config.heating && String(config.heating).indexOf("climate.") !== 0) throw new Error("'heating' must be a climate entity");
    if (config.co2 && String(config.co2).indexOf("sensor.") !== 0) throw new Error("'co2' must be a sensor");
    if (config.background && BACKGROUNDS.indexOf(config.background) < 0) throw new Error("'background' must be 'black' or 'theme'");
    this._config = { ...config };
    this._signature = "";
    if (this._hass) this._safeUpdate();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    this._settle();
    this._safeUpdate();
  }

  get hass() {
    return this._hass;
  }

  getCardSize() {
    return 8;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  disconnectedCallback() {
    // A tap just before leaving the view still counts.
    if (this._stage) this._send();
    clearTimeout(this._noticeTimer);
    this._notice = "";
    this._menuOpen = false;
    this._signature = "";
  }

  // ---------------------------------------------------------- commands

  _state() {
    const st = this._hass && this._hass.states && this._hass.states[this._config.entity];
    return st && st.state !== "unavailable" && st.state !== "unknown" ? st : null;
  }

  _forget() {
    clearTimeout(this._stage);
    clearTimeout(this._confirm);
    this._stage = this._confirm = undefined;
    this._want = {};
  }

  // Drop what the unit now reports.
  _settle() {
    const st = this._state();
    if (!st || this._stage) return;
    const now = settings(st);
    const want = this._want;
    Object.keys(want).forEach((k) => {
      if (reached(now, k, want[k])) delete want[k];
    });
    if (!Object.keys(want).length) clearTimeout(this._confirm);
  }

  _change(key, value) {
    const st = this._state();
    if (!st) return;
    const want = this._want;
    if (key === "power" && !value) delete want.mode;
    if (key === "mode") want.power = true;
    // Moving a vane ends 3D auto, and 3D auto takes both vanes over.
    if (key === "ud" || key === "lr") delete want.d3;
    if (key === "d3") delete want.ud, delete want.lr;
    want[key] = value;
    const now = settings(st);
    // Back to what it is already: nothing to send, unless an earlier command is on its way.
    if (!this._sent) Object.keys(want).forEach((k) => reached(now, k, want[k]) && delete want[k]);
    clearTimeout(this._stage);
    clearTimeout(this._confirm);
    this._stage = Object.keys(want).length ? setTimeout(() => this._send(), STAGE_MS) : undefined;
    this._safeUpdate();
  }

  _send() {
    clearTimeout(this._stage);
    this._stage = undefined;
    const hass = this._hass;
    const list = calls(this._config.entity, this._want, siblings(hass, this._config.entity));
    if (!list.length) return;
    const turn = (this._turn = (this._turn || 0) + 1);
    this._sent = true;
    Promise.all(list.map((c) => Promise.resolve().then(() => hass.callService(c.domain, c.service, c.data)))).then(
      () => {
        if (turn !== this._turn) return;
        this._sent = false;
        if (this._stage) return;
        this._settle();
        if (Object.keys(this._want).length) this._confirm = setTimeout(() => this._giveUp(""), CONFIRM_MS);
        this._safeUpdate();
      },
      (err) => {
        if (turn !== this._turn) return;
        this._sent = false;
        this._giveUp((err && err.message) || "");
      }
    );
  }

  _giveUp(why) {
    this._forget();
    const t = strings(this._hass);
    this._say(why ? `${t.not_applied}: ${why}` : t.not_applied);
  }

  _say(text) {
    this._notice = text;
    clearTimeout(this._noticeTimer);
    this._noticeTimer = setTimeout(() => {
      this._notice = "";
      this._safeUpdate();
    }, NOTICE_MS);
    this._safeUpdate();
  }

  _shown() {
    const st = this._state();
    return st && { ...settings(st), ...this._want };
  }

  _stepTemp(dir) {
    const st = this._state();
    const s = this._shown();
    if (!st || isNaN(s.temp)) return;
    const r = range(st, this._hass);
    const t = strings(this._hass);
    const next = Math.round((s.temp + dir * r.step) / r.step) * r.step;
    const show = (v) => `${num(v, 0, this._hass)} ${r.unit}`;
    if (dir > 0 && next > r.max + 0.01) return this._say(fmt(t.max, show(r.max)));
    if (dir < 0 && next < r.min - 0.01) return this._say(fmt(t.min, show(r.min)));
    this._change("temp", next);
  }

  _stepOption(key, dir) {
    const st = this._state();
    const list = st ? options(st, key) : [];
    if (list.length) this._change(key, cycle(list, this._want.d3 && key !== "fan" ? AUTO_3D : this._shown()[key], dir));
  }

  _power() {
    const s = this._shown();
    if (s) this._change("power", !s.power);
  }

  // ---------------------------------------------------------- drawing

  _safeUpdate() {
    try {
      this._update();
    } catch (e) {
      console.error(`${CARD}: render failed`, e);
      this._signature = "";
      this._shell("warning").textContent = `${CARD}: ${(e && e.message) || e}`;
    }
  }

  _update() {
    if (!this._hass || !this._config) return;
    const data = model(this._hass, this._config, this._want);
    data.notice = this._notice;
    data.open = this._menuOpen;
    data.look = look(this._hass, this._config);
    const sig = JSON.stringify(data);
    if (sig === this._signature) return;
    this._signature = sig;
    if (data.hint) {
      this._shell("hint").textContent = data.hint;
      return;
    }
    // Built once and then only changed, so a finger on a key never loses it.
    const layout = JSON.stringify([langOf(this._hass), data.menu.modes.map((m) => m.id), !!data.heating, !!data.co2]);
    if (!this._dom || this._layout !== layout) this._build(data);
    this._layout = layout;
    this._paint(data);
  }

  _shell(cls) {
    const root = this.shadowRoot;
    root.innerHTML = "";
    this._dom = null;
    const style = el("style");
    style.textContent = STYLE;
    root.appendChild(style);
    return root.appendChild(el("ha-card", `${look(this._hass, this._config)} ${cls}`.trim()));
  }

  _build(data) {
    const t = strings(this._hass);
    const card = this._shell("");
    const d = { card };
    const button = (cls, label, fn) => {
      const b = el("button", cls);
      b.setAttribute("type", "button");
      b.setAttribute("aria-label", label);
      b.addEventListener("click", fn);
      return b;
    };

    d.name = card.appendChild(el("div", "name"));
    d.screen = card.appendChild(el("div", "screen"));
    const s = d.screen;
    d.notice = s.appendChild(el("div", "notice"));
    d.mode = s.appendChild(el("div", "center mode")).appendChild(icon(data.icon));
    d.label = s.appendChild(el("div", "center label"));
    const room = s.appendChild(el("div", "room"));
    room.addEventListener("click", () => this._moreInfo());
    d.int = room.appendChild(el("div", "int"));
    d.dec = room.appendChild(el("div", "dec"));
    d.unit = room.appendChild(el("div", "unit"));
    d.set = s.appendChild(el("div", "center set"));
    d.fan = s.appendChild(el("div", "fan"));
    d.fan.appendChild(icon("mdi:fan"));
    d.bars = [16, 24, 32, 40].map((h) => {
      const b = d.fan.appendChild(el("div", "bar"));
      b.style.setProperty("height", `calc(${h} * var(--u))`);
      return b;
    });
    d.fanAuto = d.fan.appendChild(el("div", "fanauto", "AUTO"));
    d.note = s.appendChild(el("div", "center note"));

    const key = (x, cls, ic, label, text, fn) => {
      const b = s.appendChild(button(`key ${cls}`, label, fn));
      b.style.setProperty("left", `calc(${x} * var(--u))`);
      b.appendChild(icon(ic));
      if (text) b.appendChild(el("span", "", text.toUpperCase()));
      return b;
    };
    key(8, "k-fan", "mdi:fan", t.key_fan, t.key_fan, () => this._stepOption("fan", 1));
    key(104, "k-down", "mdi:chevron-down", t.key_down, "", () => this._stepTemp(-1));
    d.power = key(196, "k-power", "mdi:power", t.key_power, "", () => this._power());
    key(288, "k-up", "mdi:chevron-up", t.key_up, "", () => this._stepTemp(1));
    key(384, "k-menu", "mdi:menu", t.key_menu, t.key_menu, () => this._menu(true));

    const corner = (cls, title, key) => {
      const b = s.appendChild(button(`corner ${cls}`, "", () => this._moreInfo(this._config[key])));
      const head = b.appendChild(el("div", "", title));
      return { b, head, title, v: b.appendChild(el("div", "cv")), sub: b.appendChild(el("div", "cs")) };
    };
    if (data.heating) d.heating = corner("c-heat", t.heating, "heating");
    if (data.co2) {
      d.co2 = corner("c-co2", "CO", "co2");
      d.co2.head.appendChild(el("sub", "", "2")); // the embedded font has no subscript 2
      d.co2.title = "CO2";
    }

    // ---- menu
    d.page = s.appendChild(el("div", "page"));
    const head = d.page.appendChild(el("div", "head"));
    head.appendChild(button("k-back", t.back, () => this._menu(false))).appendChild(icon("mdi:arrow-left"));
    head.appendChild(el("span", "", t.settings));
    d.scroll = d.page.appendChild(el("div", "scroll"));
    const row = (text) => {
      const r = d.scroll.appendChild(el("div", "row"));
      r.appendChild(el("span", "what", text));
      return r;
    };
    const p = row(t.unit);
    d.menuPower = p.appendChild(el("span", "power"));
    p.appendChild(button("toggle", t.key_power, () => this._power())).textContent = t.toggle;
    d.scroll.appendChild(el("div", "sub", t.mode));
    const modes = d.scroll.appendChild(el("div", "modes"));
    d.modes = data.menu.modes.map((m) => {
      const b = modes.appendChild(button("m", m.name, () => this._change("mode", m.id)));
      const i = b.appendChild(icon(m.icon));
      b.appendChild(el("span", "", m.name));
      return { b, i };
    });
    const picker = (name, text) => {
      const r = row(text);
      r.appendChild(button(`step ${name}-prev`, `${text} ${t.previous}`, () => this._stepOption(name, -1))).appendChild(icon("mdi:chevron-left"));
      const v = r.appendChild(el("span", "val"));
      r.appendChild(button(`step ${name}-next`, `${text} ${t.next}`, () => this._stepOption(name, 1))).appendChild(icon("mdi:chevron-right"));
      return { r, v };
    };
    d.pFan = picker("fan", t.fan);
    d.pUd = picker("ud", t.ud);
    d.pLr = picker("lr", t.lr);
    d.row3d = row(t.d3);
    d.sw = d.row3d.appendChild(button("sw", t.d3, () => {
      const st = this._shown();
      if (st) this._change("d3", !st.d3);
    }));
    d.sw.setAttribute("role", "switch");
    d.sw.appendChild(el("i"));
    const info = d.scroll.appendChild(el("div", "info"));
    d.info1 = info.appendChild(el("div"));
    d.info2 = info.appendChild(el("small"));
    d.info3 = info.appendChild(el("small"));
    this._dom = d;
  }

  _paint(data) {
    const d = this._dom;
    const m = data.menu;
    const color = (e, c) => e.style.setProperty("color", c);
    const hide = (e, h) => (e.hidden = !!h);
    d.card.className = data.look;
    d.screen.className = `screen${data.ok ? "" : " off"}${data.open ? " open" : ""}`;
    hide(d.name, !data.name);
    setText(d.name, data.name);
    hide(d.notice, !data.notice);
    setText(d.notice, data.notice);
    setIcon(d.mode, data.icon);
    color(d.mode, data.modeColor);
    setText(d.label, data.label);
    color(d.label, data.labelColor);
    setText(d.int, data.int);
    setText(d.dec, data.dec);
    setText(d.unit, data.unit);
    color(d.int, data.tempColor);
    color(d.dec, data.tempColor);
    color(d.unit, data.tempColor);
    setText(d.set, data.set);
    color(d.set, data.setColor);
    hide(d.fan, data.fanStep < 0);
    d.fan.style.setProperty("--c", data.fanColor);
    d.bars.forEach((b, i) => (b.className = data.fanStep > i ? "bar full" : "bar"));
    hide(d.fanAuto, data.fanStep !== 0);
    setText(d.note, data.note);
    color(d.power, data.on ? COLOR.text : COLOR.muted);

    [[d.heating, data.heating], [d.co2, data.co2]].forEach((x) => {
      const c = x[0];
      if (!c) return;
      setText(c.v, x[1].value);
      setText(c.sub, x[1].sub);
      c.b.setAttribute("aria-label", `${c.title} ${x[1].value} ${x[1].sub}`);
    });
    if (d.co2) d.co2.b.className = `corner c-co2 ${data.co2.level}`;

    hide(d.page, !data.open);
    d.page.className = data.ok ? "page" : "page off";
    setText(d.menuPower, m.power);
    color(d.menuPower, m.powerColor);
    d.modes.forEach((x, i) => {
      const s = m.modes[i];
      x.b.className = `m${s.selected ? " sel" : ""}${s.wanted ? " want" : ""}`;
      x.b.setAttribute("aria-pressed", s.selected ? "true" : "false");
      color(x.i, s.selected ? s.color : COLOR.muted);
    });
    [[d.pFan, m.fan, m.fanColor, false], [d.pUd, m.ud, m.udColor, !m.hasUd], [d.pLr, m.lr, m.lrColor, !m.hasLr]].forEach((x) => {
      setText(x[0].v, x[1]);
      color(x[0].v, x[2]);
      hide(x[0].r, x[3]);
    });
    hide(d.row3d, !m.has3d);
    d.sw.className = `sw${m.d3 ? " on" : ""}${this._want.d3 !== undefined ? " want" : ""}`;
    d.sw.setAttribute("aria-checked", m.d3 ? "true" : "false");
    setText(d.info1, m.info1);
    setText(d.info2, m.info2);
    setText(d.info3, m.info3);
    color(d.info3, m.info3Color);
  }

  _menu(open) {
    this._menuOpen = open;
    this._safeUpdate();
    if (open && this._dom) this._dom.scroll.scrollTop = 0;
  }

  _moreInfo(entityId) {
    this.dispatchEvent(
      new CustomEvent("hass-more-info", { detail: { entityId: entityId || this._config.entity }, bubbles: true, composed: true })
    );
  }
}

// ------------------------------------------------------------ editor

class MitsubishiClimateCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
  }

  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  connectedCallback() {
    this._ensureForm();
  }

  async _ensureForm() {
    if (customElements.get("ha-form")) return;
    // ha-form is loaded lazily by HA; loading the editor of a built-in card pulls it in.
    try {
      const helpers = await window.loadCardHelpers();
      const card = await helpers.createCardElement({ type: "button", entity: "sun.sun" });
      if (card && card.constructor && card.constructor.getConfigElement) await card.constructor.getConfigElement();
    } catch (e) {
      /* ignore – the form will appear once ha-form is defined */
    }
    await customElements.whenDefined("ha-form");
    this._render();
  }

  _render() {
    if (!this._hass || !customElements.get("ha-form")) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => strings(this._hass).editor[s.name] || s.name;
      this._form.addEventListener("value-changed", (ev) => this._onFormValue(ev.detail.value));
      this.appendChild(this._form);
    }
    const t = strings(this._hass).editor;
    this._form.hass = this._hass;
    this._form.schema = [
      { name: "entity", selector: { entity: { filter: [{ domain: "climate", integration: PLATFORM }] } } },
      { name: "name", selector: { text: {} } },
      { name: "heating", selector: { entity: { filter: [{ domain: "climate" }] } } },
      { name: "co2", selector: { entity: { filter: [{ domain: "sensor", device_class: "carbon_dioxide" }] } } },
      { name: "background", selector: { select: { mode: "dropdown", options: BACKGROUNDS.map((b) => ({ value: b, label: t[b] })) } } },
    ];
    this._form.data = { background: BACKGROUNDS[0], ...this._config };
  }

  _onFormValue(value) {
    const config = { ...this._config, ...value };
    Object.keys(config).forEach((k) => {
      if (config[k] === "" || config[k] === undefined || config[k] === null) delete config[k];
    });
    if (config.background === BACKGROUNDS[0]) delete config.background;
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }
}

if (!customElements.get(CARD)) {
  customElements.define(CARD, MitsubishiClimateCard);
  loadFonts();
}
if (!customElements.get(`${CARD}-editor`)) customElements.define(`${CARD}-editor`, MitsubishiClimateCardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD)) {
  window.customCards.push({
    type: CARD,
    name: "Mitsubishi Climate Card",
    description: "Mitsubishi Heavy air conditioner (WF-RAC) like a wired remote: big temperature, keys and a menu",
    preview: true,
    documentationURL: "https://github.com/yannick80/ha-mitsubishi-climate-card",
  });
}

console.info(`%c ${CARD} %c ${VERSION} `, "color:#fff;background:#555;font-weight:700", "color:#555;background:#eee");

// Test hook: only active when evaluated with a CommonJS-style `module` (node tests)
if (typeof module !== "undefined" && module && module.exports) {
  module.exports = { MitsubishiClimateCard, MitsubishiClimateCardEditor, model, calls, siblings, cycle, range, num, STRINGS };
}
})();
