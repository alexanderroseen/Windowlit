import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const fn = "../custom_components/windowlit/www/windowlit/fn/";
globalThis.window = globalThis;
globalThis.fetch = async url => ({ ok: true, json: async () => JSON.parse(await readFile(url, "utf8")) });
const { loadNames } = await import(fn + "home-words.js");
const { asksOff } = await import(fn + "ask-first.js");
const { persons } = await import(fn + "idle-row.js");
const { irrigation } = await import(fn + "water-day.js");
const { watch } = await import(fn + "away.js");
const { openingName } = await import(fn + "house-openings.js");
const { inOrOut } = await import(fn + "pet-place.js");
const names = await import(fn + "entity-names.js");
async function home(language) {
  const h = { language, config: {}, states: {}, entities: {} };
  await loadNames(h);
  return h;
}
const switches = {
  bg: "Фризер Хладилник Рутер", hr: "Zamrzivač Hladnjak Usmjerivač", sl: "Zamrzovalnik Hladilnik Usmerjevalnik",
  lt: "Šaldiklis Šaldytuvas Maršrutizatorius", lv: "Saldētava Ledusskapis Maršrutētājs", ca: "Congelador Nevera Encaminador",
  et: "Sügavkülmik Külmik Ruuter", he: "מקפיא מקרר ראוטר דוד", ja: "冷凍庫 冷蔵庫 ルーター", ko: "냉동고 냉장고 공유기",
  zh: "冷冻柜 冰箱 路由器 冰櫃", sv: "Frys Kyl Router", en: "Furnace Freezer Router"
};
for (const language of new Set([...Object.keys(switches), ..."fr de nl es it fi da nb pl cs sk hu ro tr ru uk el pt".split(" ")])) {
  test("switches in " + language, async () => {
    await home(language);
    const stop = switches[language]?.split(" ") || [];
    if (language === "en") stop.push("Deep freeze", "Immersion heater");
    for (const n of stop) {
      assert.equal(asksOff("switch.a", n), true, n);
      assert.equal(asksOff("switch.a", n, false), false);
    }
    for (const n of ["USB", "TV", "Patio", "LED", "Desk", "Lamp", "Radio"]) assert.equal(asksOff("switch.a", n), false, n);
  });
}
test("whole names and deliberate choices", () => {
  const st = {};
  for (const n of ["Gaston", "Gastón", "Agasti", "Surfa", "Plattard", "guest", "Invité", "Invitado", "ospite", "gość", "Gäst", "surf", "platta", "Surfplatta", "Väggplatta"]) {
    st["person." + n] = { attributes: { friendly_name: n } };
  }
  assert.deepEqual(persons(st, {}), Object.keys(st).slice(0, 5));
  assert.ok(persons(st, { persons: ["person.guest"] }).includes("person.guest"));
});
test("watering valves", () => {
  const found = n => irrigation({ "valve.x": { state: "open", attributes: { friendly_name: n } } }, 0).length;
  for (const n of ["Arrosage jardin", "Riego", "Irrigazione", "Nawadnianie", "Zraszacz", "Vanning", "Havevanding", "Kastelu", "Beregening", "Bewässerung", "Závlaha", "Rega", "Öntözés", "Полив"]) assert.equal(found(n), 1, n);
  for (const n of ["Main water", "Huvudkran", "Regal", "Garage", "Water supply", "Kitchen tap"]) assert.equal(found(n), 0, n);
});
test("contact labels", async () => {
  for (const [lang, text, expected] of [
    ["de","Türsensor Küche Kontakt","Küche"], ["fr","Capteur porte cuisine Contact","Cuisine"], ["fr","Capteur de porte Entrée Porte","Entrée"],
    ["es","Sensor puerta cocina Contacto","Cocina"], ["it","Sensore porta cucina Contatto","Cucina"], ["nl","Deursensor keuken Contact","Keuken"],
    ["nb","Dørsensor kjøkken Kontakt","Kjøkken"], ["da","Dørsensor køkken Kontakt","Køkken"], ["fi","Ovianturi keittiö Kosketin","Keittiö"],
    ["pl","Czujnik drzwi kuchnia Kontakt","Kuchnia"], ["en","Door sensor kitchen Contact","Kitchen"]
  ]) {
    const h = await home(lang);
    h.states["binary_sensor.x"] = { attributes: { device_class: "door", friendly_name: text } };
    assert.equal(openingName(h, "binary_sensor.x"), expected);
  }
});
test("locks and batteries", () => {
  for (const word of ["lås", "door lock", "serrure", "slot", "zamek", "lukko", "Schloss", "cerradura", "serratura"]) assert.equal(names.lockLabel("Hall " + word), "Hall");
  for (const word of ["batteri", "battery low", "batterie", "batería", "batteria", "batterij", "bateria", "paristo"]) assert.equal(names.batteryLabel("Hall " + word), "Hall");
});
test("flap states", () => {
  for (const word of ["dehors", "fuera", "fuori", "buiten", "ulkona", "draußen"]) assert.equal(inOrOut({state:word}), false);
  for (const word of ["drinnen", "intérieur", "dentro", "binnen", "sisällä"]) assert.equal(inOrOut({state:word}), true);
});
test("generic opening in Away", async () => {
  const h = await home("sv");
  h.states["binary_sensor.x"] = { state: "on", attributes: { device_class: "opening", friendly_name: "Köksfönster" } };
  assert.equal(watch(h).doors[0].kind, "window");
});
