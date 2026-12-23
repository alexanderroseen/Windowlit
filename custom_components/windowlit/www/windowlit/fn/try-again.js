// Code that is fetched at a press, or when a list opens: a short break is waited out instead of asking somebody to reload the page.
const WAITS = [2e3, 5e3, 10e3, 20e3], failed = new Map();
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** load(tail): fetches it. tail is "" the first time and "#1", "#2" … later, because some browsers remember a file that could not be fetched for as long
 *  as the page is open. say(): it failed and is being tried again. alive(): is anybody still waiting? forever: a list that stays open until it is there.
 *  Rejects when it gives up; the next press starts over. */
export async function tryAgain(name, load, { say = () => {}, alive = () => true, forever = false, wait = pause } = {}) {
  for (let n = 0; ; n++) {
    const before = failed.get(name) || 0;
    try { return await load(before ? "#" + before : ""); }
    catch (e) {
      failed.set(name, before + 1); if (!alive() || (!forever && n >= WAITS.length)) throw e;
      if (!n) { console.warn(`Windowlit: ${name} could not be loaded, trying again`, e); say(); }
      await wait(WAITS[Math.min(n, WAITS.length - 1)]); if (!alive()) throw e;
    }
  }
}
