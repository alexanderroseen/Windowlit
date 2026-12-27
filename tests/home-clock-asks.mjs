// What home-clock.test.mjs asks on every screen: the views that say today and yesterday, Time travel, the sun and the flag days. load(file) gives a module of fn/.
// asks(load) → { what: (h, now) => an answer that can be compared }. The clock of the computer stands at now while an answer is made.
const H = 3600e3, HOURS = [-51, -49, -30, -26, -25, -24, -23, -20, -13, -6, -2, -1, -0.05, 0.05, 1, 3, 6, 20, 25, 30], DAYS = ['2026-03-29', '2026-10-25', '2026-12-26', '2026-01-01', '2027-01-01', '2026-06-21'];
const G = { lat: 59.33, lon: 18.07 }, plain = (s) => String(s).replace(/<[^>]*>/g, ' ').replace(/[\s\u202f\u00a0]+/g, ' ').trim();
const stub = (more = {}) => ({ at: {}, value: '', textContent: '', innerHTML: '', hidden: false, dataset: {}, setAttribute(k, v) { this.at[k] = v; }, removeAttribute() {}, focus() {}, ...more });
export const HOME = 'Europe/Stockholm';
const wall = new Intl.DateTimeFormat('sv-SE', { timeZone: HOME, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }), stamp = (t) => wall.format(new Date(t)).replace(/\D/g, '');
/** A camera at home: its days and files are named by its own clock. asked: the days that were opened. */
export const memoryCard = (files, asked = []) => async (m) => { const id = m.media_content_id; if (id === 'media-source://reolink') return { children: [{ title: 'Garden', media_content_id: 'media-source://reolink/CAM|abc|0' }] };
  const [y, mo, d] = id.split('|').slice(-3), day = `${y}${mo.padStart(2, '0')}${d.padStart(2, '0')}`; asked.push(day);
  return { children: files.filter((t) => stamp(t).startsWith(day)).map((t) => ({ title: 'a b Motion', media_content_id: `media-source://reolink/FILE|abc|0|sub|x|${stamp(t)}|${stamp(t + 20e3)}` })) }; };

/** Time travel with just what the slider, the date field and the words touch. */
export function travel(time, h, day = '') {
  const reg = stub({ max: 1440, step: 1 }), marker = stub({ firstElementChild: stub() });
  return Object.assign(Object.create(time), { k: { _hass: h, _hassLive: h, shadowRoot: { activeElement: null } }, modeKey: 'day', t: null, hist: null, openUp() {}, drawNowDash() {}, rad: { classList: { toggle() {} } }, marker,
    el: { reg, day: stub({ value: day }), st: stub(), now: stub(), again: stub(), sum: stub() } });
}
/** The sun of a chosen day with a stand-in for the row and the card. */
export function sunDay(SunDay, sunModule, h) {
  const els = {}, box = stub({ querySelector: (s) => (els[s] ||= stub()) });
  const k = { _hass: h, _season: null, _data: { type: 'apartment' }, _seasonMonth: () => 1, _assignSeason() {}, _apply() {}, _drawNow() {}, _withoutMotion: () => true };
  const sun = Object.assign(Object.create(sunModule), { k, g: G, tick() {} }); return { s: new SunDay(k, sun, box, () => {}), k, el: (n) => els[n] };
}

export async function asks(load) {
  const S = await load('summary.js'), AW = await load('away.js'), RO = await load('robots.js'), CL = await load('camera-live.js'), C = await load('clip.js'), FI = await load('find.js'), AU = await load('automation-view.js'), B = await load('bus-time.js'), M = await load('movable-thing.js'),
    CO = await load('energy-cost-view.js'), HE = await load('heat.js'), OK = await load('all-ok.js'), TI = await load('time.js'), SU = await load('sun.js'), SD = await load('sun-day.js'), X = await load('extension.js'), Q = await load('quick-card.js'), V = await load('vilafall.js'), FL = await load('flag-days.js'), I = await load('idle-info.js');
  const each = (f) => (h, now) => HOURS.map((n) => f(h, now + n * H, now));
  return {
    'since when a light has been on': each((h, t, now) => S.sinceTxt(t, now, h)),
    'while you were away': each((h, t, now) => { const a = Object.assign(Object.create(AW.Away.prototype), { o: { hass: () => h } }); return [a.time(t), a.span(t, now), a.span(t, t + 2 * H)]; }),
    'the latest run of a robot': each((h, t) => RO.default.when.call({ k: { _hass: h } }, t)),
    'a camera that is silent': each((h, t, now) => CL.deadText('Garden', { last_changed: new Date(t).toISOString() }, new Date(now), h)),
    'a clip': each((h, t) => C.Clips.prototype.when.call({}, t)),
    'a clip on the card of the camera': async (h, now) => { const files = [-26, -2, -0.02, 0, 0.5].map((n) => Math.floor((now + n * H) / 1e3) * 1e3), asked = []; h.callWS = memoryCard(files, asked);   // the days are remembered per camera list, so one home per question
      const r = await C.mowAt(h, { id: 'garden', nameLabel: 'Garden' }, now + 5e3); return [asked, r.covered?.start, r.mow.map((x) => x.start), r.theDay]; },
    'since when somebody is at home': each((h, t) => { h.states['person.a'] = { state: 'home', last_changed: new Date(t).toISOString(), attributes: {} }; return FI.ga({ _hass: h }, { type: 'person', id: 'person.a', nm: 'A' }); }),
    'when an automation ran': each((h, t, now) => [now, undefined].map((n) => AU.Words.prototype.when.call({ h, home: { now: n } }, t))),
    'the next bus': each((h, t, now) => B.whenText(90, new Date(t), new Date(now))),
    'the bin at the gate': each((h, t, now) => M.sopDueTime({ state: 'off', attributes: { start_time: wall.format(new Date(t)).replace(/ (?=\d\d:)/, ' ') } }, new Date(now), h)),
    'the period of a cost': (h, now) => plain(CO.costHtml(h, { a: { state: 'ok', how: 'none', silent: [], monthly: [], periods: { week: { from: now - 170 * H, to: now, rows: [], unpriced: 0 } } }, x: null, F: { kwh: String, money: String, digits: 1 } })),
    'the nights and the days of a room temperature': (h, now) => { const b = Object.assign(Object.create(HE.Balans.prototype), { v: HE.normal(null), st: { a: Array.from({ length: 168 }, (_, i) => ({ t: now - i * H, m: 18 + ((Math.floor(now / H) - i) % 24) / 4 })) }, k: { _hass: h, _config: {}, _data: { room: [{ id: 'r', box: [0, 0, 4, 4] }], roomGroups: [{ id: 'a', temp: 'sensor.a', room: ['r'] }] }, _room: [{ id: 'r', box: [0, 0, 4, 4] }], _meshPerName: {} } });
      b.tally(); return b.room.map((x) => [x.average, x.night, x.spread].map((v) => v && v.toFixed(6))); },
    'a notice that comes once a day': (h) => [OK.default.stamp({ order: 6 }, h), OK.default.stamp({ order: 1, daily: true }, h)],
    'Time travel, a day': (h) => ['', ...DAYS].map((day) => { const t = travel(TI.default, h, day); t.interval(); const out = [t.today(), t.from, t.to, t.middleT, t.middle(), t.el.reg.max, t.el.reg.value];
      for (const v of [0, 1, 119, 120, 180, 720, t.el.reg.max - 1]) { t.t = t.from + v * 6e4; t.drawStatus(); out.push(v, t.el.reg.value, plain(t.el.st.innerHTML), t.el.reg.at['aria-valuetext'], plain(t.marker.firstElementChild.textContent)); } return out; }),
    'the sun now': (h, now) => { const k = { _scen: {}, _hass: h, _hassLive: h, _apply() {}, _drawNow() {}, _seasonDate: null, _sunTime: now }, s = Object.assign(Object.create(SU.default), { k, g: G, scen: k._scen, txt: stub(), slab() {}, drawTrack() {}, sunIn() {} });
      s.tick(); return [plain(s.txt.innerHTML), +s.fullDay.up, +s.fullDay.down]; },
    'the sun of a chosen day': (h) => { const { s, k, el } = sunDay(SD.SunDay, SU.default, h), out = [s.day, s.min]; for (const day of DAYS) { s.choose(day); out.push(s.from, s.to); for (const m of [0, 119, 180, 720, 1435]) { s.go(m); out.push(k._sunTime, el('output').textContent, el('[data-sd=time]').at['aria-valuetext']); } } s.press('today'); return [...out, s.day]; },
    'the hours of sun on the plot': async (h, now) => { const r = await SD.sunHours({ mark: { level: 0 }, object: [], plotBoundary: [[-2, -2], [2, -2], [2, 2], [-2, 2]], patios: [{ id: 'p', nameLabel: 'P', box: [-1, -1, 1, 1] }] }, new Date(now), G); return [r.light, r.places]; },
    'the sun on a deck': (h) => ['', 'now', '6-21', '12-21', '3-29'].map((day) => { const k = { _hass: h, _data: {}, _isLgh: () => false, _scen: {}, _sunTime: 1.7e12 }; X.tryExtension(k).catch(() => {}); return [0, 125, 180, 720, 1439].map((min) => +Object.assign(k._extension, { day, min }).when()); }),
    'the picture of the quick card': (h) => [Q.dayMode(h, 'auto'), V.stillName()],
    'flag days, the week and Advent': (h, now) => ['SE', 'NO', 'DK', 'FI', 'IS', 'NL'].map((country) => { h.config.country = country; const c = { vila_vecka: true, vila_flaggdag: true, vila_advent: true }, view = { iC: 1, k: { _hass: h, _config: c } };
      return HOURS.map((n) => [FL.today(new Date(now + n * H), h, c), I.default.day.call(view, new Date(now + n * H), h.states)]); }),
    'sunrise tomorrow': each((h, t) => I.default.sun.call({}, { 'sun.sun': { state: 'below_horizon', attributes: { next_rising: new Date(t).toISOString(), next_setting: new Date(t + 7 * H).toISOString() } } }, h)),
  };
}
