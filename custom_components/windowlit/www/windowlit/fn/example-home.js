// A home where nothing is drawn yet shows the furnished example home with made-up lights that can be switched. What is drawn, imported or
// restored belongs to the real home: those tools step out of the example with leave(), and enter() goes back when nothing was saved.
// The example is told in the units and the money of the real home, and its sun and seasons are those where the home is (datasource/demo-units.js).
import { wanted } from "./lang.js";
const S = new URL(import.meta.url).search, HOME = "show-home";
// Kept in the real home from the first day: the screens and their names, the user's own catalogue, and what tells the screens to reload.
const REAL = new Set(["sg_hus_lista", "sg_hus_skarmar", "sg_bildlage", "sg_redtips", "sg_version", "sg_ladda_om", "sg_katalog"]);
export const inRealHome = (key) => REAL.has(key);

/** The source of the example: the made-up home, except for what belongs to the real one. live() is Home Assistant's own hass, real its storage. */
export function exampleSource(demo, real, live) {
  let from = null, made = null, words = null, clock = null;   // the language and the way to write times are those of the person
  const wrap = (h) => (h === from && words === live().language && clock === live().locale ? made : (from = h, words = live().language, clock = live().locale, made = { ...h, config: h.config || live().config, language: words || h.language, locale: clock, callWS: (m) => (/^windowlit\/(data_info|options)$/.test(m.type) ? live().callWS(m) : h.callWS(m)) }));   // the languages and pictures of the integration
  return { ...demo, type: "demo", get hass() { return wrap(demo.hass); },
    readOut: (k) => (inRealHome(k) ? real : demo).readOut(k), writeTo: (k, v) => (inRealHome(k) ? real : demo).writeTo(k, v), follow: (k, cb) => (inRealHome(k) ? real : demo).follow(k, cb),
    canWriteTo: () => demo.canWriteTo(), listen: (cb) => demo.listen((h) => cb(wrap(h))) };
}

class Example {
  constructor(card, demo, L) {
    this.card = card; this.live = card._hassLive || card._hass; this.on = false; this.ended = false;
    this.source = exampleSource(demo, L.haSource(() => this.live), () => this.live);
  }
  /** Home Assistant's own states while the example is shown: kept for the way back. */
  hears(h) {
    if (!this.on || !h || h.demo) return false;
    const was = this.live; this.live = h; if (was.language !== h.language || was.locale !== h.locale) this.card.hass = this.source.hass;
    if (was.config !== h.config) this.source.measures?.(h.config);
    return true;
  }
  enter() { if (this.on || this.ended) return; this.live = this.card._hassLive || this.live; this.source.measures?.(this.live.config); this.on = true; this.show(this.source); }
  /** To the real home. end: the house is read again, and only that may start the example anew. */
  leave(end = false) { this.ended = end; if (!this.on) return; this.on = false; this.show(null); }
  show(source) {
    const k = this.card, h = source ? source.hass : this.live;
    if (source) k._plan = this.plan || k._plan; else { this.plan = k._plan; k._plan = null; }   // the drawing of the example is never taken for theirs
    k._sourceObj = null; k._hassLive = k._hass = h; k._sig = null;   // at once: a tool that opens now must not see the other home
    k.assignSource(source); if (!source) k.hass = h;
  }
}

/** Shows the example in the card. plan: the drawing of the example home. */
export async function begin(card, plan) {
  let x = card._example;
  if (!x) {
    const [{ demoSource }, L] = await Promise.all([import("../datasource/demo.js" + S), import("../datasource.js" + S)]), h = card._hassLive || card._hass;
    x = card._example = new Example(card, await demoSource({ guest: !card.isAdmin(), plan, planName: HOME, language: wanted(h), home: h.config, permanent: false }), L);
  }
  x.ended = false; x.enter();
}
