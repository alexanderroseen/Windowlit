/* The example homes after one random change at a time, made with the functions of the drawing tool itself (drawing-promises.mjs): for the picture of what is different, and for the code of a drawing. */
import { CHANGES, OFTEN, Tool, numbers } from './drawing-promises.mjs';
const element = (x) => ({ dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, removeAttribute() {}, focus() {}, querySelector: () => element({}), querySelectorAll: () => [], ...x });
/** A question that is answered with its first button. */
function question() { const on = {}; return element({ open: false, addEventListener(k, f) { (on[k] ||= []).push(f); }, dispatchEvent(e) { for (const f of on[e.type] || []) f(e); }, remove() {}, close() { this.open = false; }, showModal() { this.open = true; queueMicrotask(() => on.click.forEach((f) => f({ target: { closest: () => ({ dataset: { i: '0' } }) } }))); } }); }
export const clone = (v) => JSON.parse(JSON.stringify(v));
/** n changes in a home: { what, was, now, T } for each one that changed something. Every 25 changes it begins with the home as it was, so that it stays a home. */
export async function* changed(home, n, seed) {
  const had = globalThis.document, next = numbers(seed); globalThis.document = { createElement: question, activeElement: null, body: null, addEventListener() {}, removeEventListener() {} }; let T = null, k = 0;
  try {
    for (let tries = 0; k < n && tries < n * 6; tries++) {
      if (!T || tries % 25 === 0) { T?.stop(); T = new Tool(home); } const what = OFTEN[Math.floor(next() * OFTEN.length)], r = Array.from({ length: 6 }, () => Math.round(next() * 1000) / 1000 % 1), part = () => clone(T.rt.drawingPart(T.rt.plan)), was = part();
      T.said.length = 0; T.sensor = null; T.split = false; await CHANGES[what][1](T, r); await new Promise((ok) => setImmediate(ok)); const now = part(); if (JSON.stringify(was) === JSON.stringify(now)) continue; k++; yield { what, was, now, T };
    }
  } finally { T?.stop(); if (had === undefined) delete globalThis.document; else globalThis.document = had; }
}
