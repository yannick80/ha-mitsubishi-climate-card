// Card tests: `node --test tests/*.mjs` – no npm dependencies.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const SOURCE = readFileSync(new URL("../dist/mitsubishi-climate-card.js", import.meta.url), "utf8");
const ID = "climate.living";

// ------------------------------------------------------------ minimal DOM stub
class FakeEl {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase();
    this.className = "";
    this._text = "";
    this.attributes = {};
    this.children = [];
    this.listeners = {};
    const p = {};
    this.style = { setProperty: (k, v) => (p[k] = v), getPropertyValue: (k) => p[k] || "" };
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(""); }
  set innerHTML(v) { this.children = []; this._text = ""; }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k]; }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  click() { (this.listeners.click || []).forEach((fn) => fn({ target: this })); }
  appendChild(c) { this.children.push(c); return c; }
  find(cls) {
    for (const c of this.children) {
      if (c.className.split(" ").includes(cls)) return c;
      const hit = c.find(cls);
      if (hit) return hit;
    }
    return null;
  }
}

function load() {
  const registry = new Map();
  const timers = new Map();
  let nextTimer = 1;
  const ctx = {
    console: { info() {}, error(...a) { ctx.errors.push(a); } },
    errors: [],
    HTMLElement: class {
      constructor() { this.dispatched = []; }
      attachShadow() { return (this.shadowRoot = new FakeEl("#shadow")); }
      dispatchEvent(ev) { this.dispatched.push(ev); }
      appendChild() {}
    },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    customElements: { get: (n) => registry.get(n), define: (n, c) => registry.set(n, c), whenDefined: async () => {} },
    document: { createElement: (t) => new FakeEl(t) },
    setTimeout: (fn, ms) => { timers.set(nextTimer, { fn, ms }); return nextTimer++; },
    clearTimeout: (id) => timers.delete(id),
    module: { exports: {} },
  };
  ctx.window = ctx;
  vm.runInNewContext(SOURCE, ctx);
  // Runs the waiting timer with this delay, as if the time had passed.
  ctx.fire = (ms) => { for (const [id, t] of timers) if (t.ms === ms) { timers.delete(id); t.fn(); return true; } return false; };
  return ctx;
}

const E = (id, key, extra = {}) => ({ entity_id: id, device_id: "ac", platform: "mitsubishi_wf_rac", translation_key: key, ...extra });

function makeHass(over = {}, { lang = "de", others = {}, state = "heat", noSwitch = false } = {}) {
  const sent = [];
  const entities = { [ID]: E(ID, "mitsubishi_wf_rac"), "sensor.a": E("sensor.a", "outdoor"), "sensor.b": E("sensor.b", "error"),
    "sensor.c": E("sensor.c", "energy_usage"), "binary_sensor.d": E("binary_sensor.d", "compressor"), "switch.x": E("switch.x", "3d_auto"),
    "sensor.other": E("sensor.other", "outdoor", { device_id: "second-ac" }) };
  if (noSwitch) delete entities["switch.x"];
  return {
    sent, entities, language: lang, config: { unit_system: { temperature: "°C" } },
    callService: (domain, service, data) => { sent.push([`${domain}.${service}`, JSON.parse(JSON.stringify(data))]); return Promise.resolve(); },
    states: {
      [ID]: { state, attributes: { hvac_modes: ["off", "auto", "cool", "dry", "heat", "fan_only"], min_temp: 10, max_temp: 31, target_temp_step: 0.5,
        fan_modes: ["auto", "quiet", "low", "medium", "high"], swing_modes: ["up_down_auto", "highest", "middle", "normal", "lowest", "3d_auto"],
        swing_horizontal_modes: ["left_right_auto", "left_left", "left_center", "center_center", "3d_auto"],
        current_temperature: 20, temperature: 21.5, fan_mode: "low", swing_mode: "highest", swing_horizontal_mode: "center_center", hvac_action: "heating", ...over } },
      "sensor.a": { state: "3.5" }, "sensor.b": { state: "00" }, "sensor.c": { state: "1.25" }, "binary_sensor.d": { state: "on" },
      "switch.x": { state: "off" }, "sensor.other": { state: "99" },
      ...others,
    },
  };
}

function mount(hass, ctx = load()) {
  const Card = ctx.customElements.get("mitsubishi-climate-card");
  const card = new Card();
  card.setConfig({ entity: ID });
  card.hass = hass;
  const q = (cls) => card.shadowRoot.find(cls);
  const flush = () => new Promise((r) => setImmediate(r));
  return { ctx, card, q, flush };
}

// ------------------------------------------------------------ model

test("heating: the values of the display", () => {
  const { model } = load().module.exports;
  const m = model(makeHass(), { entity: ID });
  assert.equal(m.label, "HEIZEN");
  assert.equal(m.int + m.dec, "20,0");
  assert.equal(m.set, "21,5°C");
  assert.equal(m.fanStep, 2);
  assert.equal(m.icon, "mdi:weather-sunny");
  assert.equal(m.note, "");
  assert.equal(m.menu.info1, "Innen 20,0 °C · Außen 3,5 °C");
  assert.equal(m.menu.info2, "Kompressor läuft · Energie 1,25 kWh");
  assert.equal(m.menu.info3, "Keine Störung");
  assert.equal(m.menu.lr, "Mitte");
});

test("what the unit is doing stands beside the mode", () => {
  const { model } = load().module.exports;
  const label = (action, opt) => model(makeHass({ hvac_action: action }, opt), { entity: ID }).label;
  assert.equal(label("idle"), "HEIZEN · LEERLAUF");
  assert.equal(label("preheating"), "HEIZEN · VORHEIZEN");
  assert.equal(label("defrosting"), "HEIZEN · ABTAUEN");
  assert.equal(label("idle", { lang: "en" }), "HEAT · IDLE");
  assert.equal(label("drying", { state: "dry" }), "ENTFEUCHTEN");
  assert.equal(label("drying", { state: "dry", others: { "binary_sensor.d": { state: "off" } } }), "ENTFEUCHTEN · LEERLAUF");
  assert.equal(label("fan", { state: "fan_only" }), "LÜFTEN");
  assert.equal(label("off", { state: "off" }), "AUS");
  assert.equal(label("drying", { state: "off" }), "AUS · TROCKNET");
});

test("fault, disconnected, missing", () => {
  const { model } = load().module.exports;
  assert.equal(model(makeHass({}, { others: { "sensor.b": { state: "E9" } } }), { entity: ID }).note, "Störung E9");
  const gone = model(makeHass({}, { state: "unavailable" }), { entity: ID });
  assert.equal(gone.label, "GETRENNT");
  assert.equal(gone.int, "–");
  assert.equal(gone.set, "");
  assert.match(model(makeHass(), { entity: "climate.nope" }).hint, /climate\.nope/);
  assert.ok(model(makeHass(), {}).hint);
});

test("English writes a decimal point, Fahrenheit has its own range", () => {
  const { model, range } = load().module.exports;
  assert.equal(model(makeHass({}, { lang: "en" }), { entity: ID }).set, "21.5°C");
  const h = makeHass({ min_temp: 50, max_temp: 88, target_temp_step: 1 });
  h.config.unit_system.temperature = "°F";
  const r = range(h.states[ID], h);
  assert.deepEqual([r.min, r.max, r.step], [64, 86, 1]);
});

test("works without the integration's other entities", () => {
  const { model } = load().module.exports;
  const h = makeHass();
  delete h.entities;
  const m = model(h, { entity: ID });
  assert.equal(m.label, "HEIZEN");
  assert.equal(m.menu.info1, "Innen 20,0 °C");
  assert.equal(m.menu.info3, "");
});

// ------------------------------------------------------------ commands

test("several taps go out as one command, yellow until confirmed", async () => {
  const hass = makeHass();
  const { ctx, q, card, flush } = mount(hass);
  q("k-up").click();
  q("k-up").click();
  assert.equal(q("set").textContent, "22,5°C");
  assert.equal(q("set").style.getPropertyValue("color"), "var(--mc-wanted)");
  assert.equal(hass.sent.length, 0);
  assert.ok(ctx.fire(1000));
  await flush();
  assert.deepEqual(hass.sent, [["climate.set_temperature", { entity_id: ID, temperature: 22.5 }]]);
  assert.equal(q("set").style.getPropertyValue("color"), "var(--mc-wanted)");
  card.hass = makeHass({ temperature: 22.5 });
  assert.equal(q("set").style.getPropertyValue("color"), "var(--mc-text)");
  assert.equal(ctx.fire(20000), false, "nothing left to wait for");
});

test("there and back again sends nothing", async () => {
  const hass = makeHass();
  const { ctx, q } = mount(hass);
  q("k-up").click();
  q("k-down").click();
  assert.equal(ctx.fire(1000), false);
  assert.equal(q("set").style.getPropertyValue("color"), "var(--mc-text)");
});

test("the setpoint stays within 18–30 °C (below is the unit's away mode)", () => {
  const { q, ctx } = mount(makeHass({ temperature: 18 }));
  q("k-down").click();
  assert.equal(q("notice").textContent, "Mindestens 18 °C");
  assert.equal(ctx.fire(1000), false);
  const hot = mount(makeHass({ temperature: 30 }));
  hot.q("k-up").click();
  assert.equal(hot.q("notice").textContent, "Höchstens 30 °C");
});

test("power: off, and on again in the unit's last mode", async () => {
  const on = makeHass();
  const a = mount(on);
  a.q("k-power").click();
  assert.equal(a.q("label").textContent, "AUS");
  a.ctx.fire(1000);
  await a.flush();
  assert.deepEqual(on.sent.map((s) => s[0]), ["climate.turn_off"]);
  const off = makeHass({ hvac_action: "off" }, { state: "off" });
  const b = mount(off);
  b.q("k-power").click();
  assert.equal(b.q("label").textContent, "EIN");
  b.ctx.fire(1000);
  await b.flush();
  assert.deepEqual(off.sent.map((s) => s[0]), ["climate.turn_on"]);
  b.card.hass = makeHass({ hvac_action: "idle" });
  assert.equal(b.q("label").textContent, "HEIZEN · LEERLAUF");
});

test("the fan key goes round: auto, 1 … 4, auto", async () => {
  const hass = makeHass({ fan_mode: "high" });
  const { ctx, q, flush } = mount(hass);
  q("k-fan").click();
  assert.equal(q("fanauto").hidden, false);
  ctx.fire(1000);
  await flush();
  assert.deepEqual(hass.sent, [["climate.set_fan_mode", { entity_id: ID, fan_mode: "auto" }]]);
});

test("menu: mode, vanes and 3D auto", async () => {
  const hass = makeHass();
  const { ctx, card, q, flush } = mount(hass);
  assert.equal(q("page").hidden, true);
  q("k-menu").click();
  assert.equal(q("page").hidden, false);
  q("modes").children[1].click(); // cool
  q("lr-prev").click();
  ctx.fire(1000);
  await flush();
  assert.deepEqual(hass.sent, [
    ["climate.set_hvac_mode", { entity_id: ID, hvac_mode: "cool" }],
    ["climate.set_swing_horizontal_mode", { entity_id: ID, swing_horizontal_mode: "left_center" }],
  ]);
  hass.sent.length = 0;
  card.hass = Object.assign(makeHass({ swing_horizontal_mode: "left_center" }, { state: "cool" }), { sent: hass.sent, callService: hass.callService });
  q("sw").click();
  ctx.fire(1000);
  await flush();
  assert.deepEqual(hass.sent, [["switch.turn_on", { entity_id: "switch.x" }]]);
  q("k-back").click();
  assert.equal(q("page").hidden, true);
});

test("3D auto without the switch entity uses the climate entity", () => {
  const { calls } = load().module.exports;
  assert.equal(calls(ID, { d3: true }, {})[0].data.swing_mode, "3d_auto");
  assert.equal(calls(ID, { d3: false }, {})[0].data.swing_mode, "up_down_auto");
});

test("a refused command says so and shows the real value again", async () => {
  const hass = makeHass();
  hass.callService = () => Promise.reject(new Error("unit is locked"));
  const { ctx, q, flush } = mount(hass);
  q("k-up").click();
  ctx.fire(1000);
  await flush();
  assert.equal(q("notice").textContent, "Nicht übernommen: unit is locked");
  assert.equal(q("set").textContent, "21,5°C");
  ctx.fire(6000);
  assert.equal(q("notice").hidden, true);
});

test("a command that never shows up is given up", async () => {
  const { ctx, q, flush } = mount(makeHass());
  q("k-up").click();
  ctx.fire(1000);
  await flush();
  assert.ok(ctx.fire(20000));
  assert.equal(q("notice").textContent, "Nicht übernommen");
  assert.equal(q("set").textContent, "21,5°C");
});

test("state updates change the DOM in place (a pressed key is not replaced)", () => {
  const { card, q, ctx } = mount(makeHass());
  const key = q("k-up");
  card.hass = makeHass({ current_temperature: 21.3 });
  assert.equal(q("k-up"), key);
  assert.equal(q("int").textContent + q("dec").textContent, "21,3");
  assert.equal(ctx.errors.length, 0);
});

test("stub config picks a WF-RAC unit only; wrong domain is refused; loads twice", () => {
  const ctx = load();
  const Card = ctx.customElements.get("mitsubishi-climate-card");
  const hass = makeHass();
  hass.states = { "climate.radiator": { state: "heat" }, ...hass.states };
  assert.equal(Card.getStubConfig(hass).entity, ID);
  assert.throws(() => new Card().setConfig({ entity: "light.x" }));
  vm.runInNewContext(SOURCE, ctx);
  assert.equal(ctx.customCards.length, 1);
});

test("both languages have the same texts; fonts are embedded; ES2019 only", () => {
  const { STRINGS } = load().module.exports;
  const keys = (o) => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v).map((x) => `${k}.${x}`) : [k])).sort();
  assert.deepEqual(keys(STRINGS.de), keys(STRINGS.en));
  assert.equal((SOURCE.match(/{ family: "MCC /g) || []).length, 4);
  const code = SOURCE.replace(/data: "[^"]*"/g, "");
  assert.doesNotMatch(code, /\?\.[a-z([]|\?\?|\|\|=|&&=|replaceAll|replaceChildren|[^-]gap:|inset:/);
});

// ------------------------------------------------------------ corners

const ROOM = { entity: ID, heating: "climate.radiator", co2: "sensor.co2" };
const roomHass = (co2, heat = {}, opt = {}) => makeHass({}, { ...opt, others: {
  "climate.radiator": { state: "auto", attributes: { current_temperature: 23, temperature: 22.5 }, ...heat }, "sensor.co2": { state: String(co2) } } });

test("corners: only when configured", () => {
  const { q } = mount(makeHass());
  assert.equal(q("c-heat"), null);
  assert.equal(q("c-co2"), null);
});

test("corners: heating shows actual and target, off and unavailable", () => {
  const { model } = load().module.exports;
  const heat = (h, opt) => ({ ...model(roomHass(700, h, opt), ROOM).heating });
  assert.deepEqual(heat({}), { value: "23,0°", sub: "Soll 22,5°" });
  assert.deepEqual(heat({}, { lang: "en" }), { value: "23.0°", sub: "Set 22.5°" });
  assert.equal(heat({ state: "off" }).sub, "Aus");
  assert.deepEqual(heat({ state: "unavailable", attributes: {} }), { value: "–", sub: "Getrennt" });
  assert.equal(model(makeHass(), ROOM).heating.value, "–", "missing entity");
});

test("corners: CO2 levels at their limits, a dead sensor is never green", () => {
  const { model } = load().module.exports;
  const co2 = (v) => { const c = model(roomHass(v), ROOM).co2; return [c.value, c.sub, c.level].join(" "); };
  assert.equal(co2("999.4"), "999 ppm good");
  assert.equal(co2(1000), "1000 ppm raised");
  assert.equal(co2(1399), "1399 ppm raised");
  assert.equal(co2(1400), "1400 Lüften air");
  assert.equal(co2(2000), "2000 Lüften bad");
  assert.equal(co2("unavailable"), "– Getrennt gone");
});

test("corners: painted in place, taps open the right dialog, nothing is sent", () => {
  const ctx = load();
  const card = new (ctx.customElements.get("mitsubishi-climate-card"))();
  card.setConfig(ROOM);
  const hass = roomHass(764);
  card.hass = hass;
  const q = (c) => card.shadowRoot.find(c);
  const corner = q("c-co2");
  assert.equal(corner.textContent, "CO2764ppm");
  corner.click();
  q("c-heat").click();
  q("room").click();
  assert.deepEqual(card.dispatched.map((e) => e.detail.entityId), ["sensor.co2", "climate.radiator", ID]);
  card.hass = roomHass(1450);
  assert.equal(q("c-co2"), corner);
  assert.match(corner.className, /\bair\b/);
  assert.equal(hass.sent.length, 0);
  card.setConfig({ entity: ID });
  assert.equal(q("c-co2"), null);
  assert.throws(() => card.setConfig({ entity: ID, heating: "sensor.x" }));
  assert.throws(() => card.setConfig({ entity: ID, co2: "climate.x" }));
  assert.equal(ctx.errors.length, 0);
});

// ------------------------------------------------------------ background

test("background: black by default, the theme's on request, following light and dark", () => {
  const ctx = load();
  const card = new (ctx.customElements.get("mitsubishi-climate-card"))();
  const themed = (darkMode) => ({ ...makeHass(), themes: { darkMode } });
  const shown = () => card.shadowRoot.children.find((c) => c.tagName === "HA-CARD").className;
  card.setConfig({ entity: ID });
  card.hass = themed(false);
  assert.equal(shown(), "black");
  card.setConfig({ entity: ID, background: "theme" });
  assert.equal(shown(), "theme light");
  const key = card.shadowRoot.find("k-up");
  card.hass = themed(true);
  assert.equal(shown(), "theme");
  assert.equal(card.shadowRoot.find("k-up"), key, "only repainted");
  card.shadowRoot.find("k-menu").click();
  assert.match(card.shadowRoot.find("screen").className, /\bopen\b/);
  card.setConfig({ background: "theme" });
  assert.equal(shown(), "theme hint");
  assert.throws(() => card.setConfig({ entity: ID, background: "blue" }));
  assert.equal(ctx.errors.length, 0);
});

test("background: every colour the card uses is defined", () => {
  const used = new Set(SOURCE.match(/var\(--mc-[a-z-]+/g).map((v) => v.slice(4)));
  used.forEach((v) => assert.ok(SOURCE.includes(`${v}: `), v));
});
