/* Random changes with round walls and bays, for drawing-promises.mjs: a wall is bent with the handle, in the field and with the buttons, cut, copied, mirrored and moved with others, in between all other changes.
   After every one of them two more things are checked: a round wall is one that can be built, with the corners of its rooms on it, and a room does not lose a wall on one of its sides because another wall was bent or moved. */
import { CHANGES, OFTEN, Tool, numbers } from './drawing-promises.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', round = await import(F + 'drawer-round.js'), many = await import(F + 'drawer-many.js'), { sidesWithoutWall } = await import(F + 'drawer.js'), { arcOf, curveOf, near, nearest, sideOf } = await import(F + 'wall-arc.js'), { tooTight } = await import(F + 'round-wall.js');
const r1 = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n, pick = (l, r) => l[Math.floor(r * l.length)], curved = (T) => T.rt.vg().filter((w) => arcOf(w));
/** One of the round walls most of the time, when there are any. */
const wall = (f, bent = 0.3) => (T, r) => { const R = curved(T), w = r[0] < bent && R.length ? pick(R, r[0] / bent) : pick(T.rt.vg(), r[0]); return w && f(T, w, r); };
const chosen = (T, r) => { const own = pick(T.rt.vg(), r[0]); if (!own) return null; T.rt.selected = null; T.rt.many = new Set([own.id]); for (const x of [r[4], r[5]]) if (x < 0.5) T.rt.many.add(pick(T.rt.vg(), x * 2).id); if (r[3] < 0.35) for (const w of T.rt.vg()) T.rt.many.add(w.id); return [...T.rt.many].join(', '); };
const box = (T, l) => { for (const [k, v] of Object.entries(l)) T.box[k] = { value: String(v), attributes: {}, focus() {}, setAttribute() {}, removeAttribute() {} }; };
export const ROUND = {
  'bend a wall with the handle': [14, wall((T, w, r) => {
    const { rt } = T; rt.tools = 'choose'; rt.many = null; T.select('wall', w); rt.adapt(); const k = round.knob(rt), n = round.begin(rt).left, by = r1((r[1] - 0.5) * 5, 2); if (!k) return ''; const to = [k.at[0] + n[0] * by * rt.view.s, k.at[1] + n[1] * by * rt.view.s];
    T.page.send('pointerdown', k.at); T.page.send('pointermove', [(k.at[0] + to[0]) / 2, (k.at[1] + to[1]) / 2]); T.page.send('pointermove', to); T.page.send(r[2] < 0.05 ? 'pointercancel' : 'pointerup', to); return `the middle of ${w.id} is dragged ${by} m`; })],
  'write how far a wall stands out': [8, wall((T, w, r) => { const v = r1((r[1] - 0.4) * 4, 2); T.select('wall', w); T.field({ rnd: 'out' }, v); return `${w.id} is written ${v} m out`; })],
  'half a circle or straight': [4, wall(async (T, w, r) => { T.select('wall', w); const a = r[1] < 0.5 ? 'half' : 'flat'; await T.press(undefined, {}, { rnd: a }); return `${w.id}: ${a}`; }, 0.6)],
  'make a bay': [5, wall(async (T, w, r) => { T.select('wall', w); const a = r1(1 + r[1] * 4), b = r1(0.1 + r[2] * 1.5, 2); T.split = true; T.field({ rnd: 'side' }, r[3] < 0.5 ? 1 : -1); await T.press(undefined, { '#rtrnd-wide': a, '#rtrnd-deep': b }, { rnd: 'bay' }); return `${w.id} gets a bay of ${a} × ${b} m`; })],
  'cut a wall': [6, wall((T, w, r) => { T.select('wall', w); T.split = true; T.rt.splitSelected(r1(T.rt.lengthM(w) * r[1], 2)); return `${w.id} is cut`; }, 0.5)],
  'move several walls': [6, async (T, r) => { const l = chosen(T, r), d = pick(['1,0', '-1,0', '0,1', '0,-1'], r[1]), x = r1((r[1] - 0.5) * 4), z = r1((r[2] - 0.5) * 4); if (!l) return ''; if (r[3] < 0.5) many.step(T.rt, d.split(',').map((v) => v * 0.1)); else many.step(T.rt, [x, z]); T.rt.many = null; return `${l} are moved`; }],
  'mirror or copy walls': [5, async (T, r) => { const l = chosen(T, r); if (!l) return ''; T.rt.manyTwin = r[1] < 0.3; box(T, { '#rtmn-x': r1((r[2] - 0.5) * 24), '#rtmn-z': r1((r[1] - 0.5) * 24) }); many.click(T.rt, r[2] < 0.35 ? 'mirror:x' : r[2] < 0.7 ? 'mirror:z' : 'copy'); T.rt.many = null; T.rt.manyTwin = false; return `${l} are ${r[2] < 0.7 ? 'mirrored' : 'copied'}`; }],
  'lock a length': [2, wall((T, w, r) => { T.select('wall', w); T.field({ mnf: 'one' }, r[1] < 0.4); return `the length of ${w.id} is ${r[1] < 0.4 ? 'locked' : 'free'}`; })],
};
// What moves walls and nothing else: after it no side of a room may have less wall than before
const KEEPS = /^(bend a wall|write how far|half a circle|make a bay|cut a wall|move several|mirror|drag a wall|move a wall|write a size)/;
const open = (T) => new Map(T.rt.plan.room.map((r) => [r.id, sidesWithoutWall(r.p, T.rt.plan.wallList.filter((w) => (w.storey || 0) === (r.storey || 0))).reduce((n, [a, b]) => n + Math.hypot(a[0] - b[0], a[1] - b[1]), 0)]));
const alongRound = (T, id) => { const r = T.rt.plan.room.find((q) => q.id === id), W = T.rt.plan.wallList.filter((w) => arcOf(w) && (w.storey || 0) === (r.storey || 0)); return r.p.some((a, i) => W.some((w) => sideOf(w, a, r.p[(i + 1) % r.p.length]))); };
export function shape(T) {
  const P = T.rt.plan; for (const w of P.wallList) {
    if (!arcOf(w)) { if ('arc' in w) throw new Error(`${w.id} has an arc of ${w.arc} and is straight`); continue; } if (tooTight(w)) throw new Error(`${w.id} is too thick for its circle`); const c = curveOf(w);
    for (const r of P.room) if ((r.storey || 0) === (w.storey || 0)) r.p.forEach((a, i) => { const b = r.p[(i + 1) % r.p.length], [m, n] = [near(c, a), near(c, b)]; if (m.d > 0.02 || n.d > 0.02 || Math.abs(m.s - n.s) < 0.01) return; const off = near(c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]).d; if (off > 0.03 && off < 0.09 && sidesWithoutWall([a, b, a], P.wallList.filter((v) => !arcOf(v))).length) throw new Error(`${r.id} is ${off} m from ${w.id} beside it`); });
  }
}
// A straight wall that leans, or that no round wall meets, slides as it always has
let on = false;
/** The changes with round walls are among the others from now on, and every change is watched. */
export function turnOn() {
  if (on) return; on = true; Object.assign(CHANGES, ROUND);
  for (const [name, x] of Object.entries(CHANGES)) { const f = x[1]; x[1] = async (T, r) => { const was = open(T), W = new Map(T.rt.plan.wallList.map((w) => [w.id, (w.a[0] !== w.b[0] && w.a[1] !== w.b[1]) || !(arcOf(w) || curved(T).some((v) => [w.a, w.b].some((q) => nearest(v, q).d < 0.02)))])), a = await f(T, r), now = open(T), apart = /^(drag a|move a) wall/.test(name) && W.get(String(a).split(' ')[0]); shape(T); if (KEEPS.test(name) && curved(T).length && !apart && !T.said.includes('Corner moved.')) for (const [id, n] of now) if (alongRound(T, id) && was.get(id) < 0.06 && n > 0.12) throw new Error(`${id} had ${was.get(id).toFixed(2)} m without a wall and has ${n.toFixed(2)}: ${a}`); return a; }; }
}
export const ready = (rt) => { rt._round = round; rt._many = many; };
const R = Object.entries(ROUND).flatMap(([n, [often]]) => Array(often).fill(n));
/** n steps for a seed: the first is a wall that is bent, and every other one is of those above. */
export function steps(seed, n) { const next = numbers(seed), one = (l) => [l[Math.floor(next() * l.length)], ...Array.from({ length: 6 }, () => r1(next(), 3) % 1)]; return Array.from({ length: n }, (_, i) => one(!i ? ['bend a wall with the handle'] : i % 2 ? OFTEN : R)); }
export { Tool };
