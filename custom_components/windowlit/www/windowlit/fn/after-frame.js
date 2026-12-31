/** Schedule one import per idle turn. Cancelling never invalidates another card's module. */
export function afterFrame(tasks, current, page = globalThis) {
  let stopped = false, index = 0, cancel;
  function next() {
    if (stopped || index === tasks.length || !current()) return;
    const run = async () => {
      cancel = null;
      if (stopped || !current()) return;
      try { await tasks[index++](); } catch { /* A tap can retry. */ }
      next();
    };
    if (page.requestIdleCallback && page.cancelIdleCallback) {
      const handle = page.requestIdleCallback(run);
      cancel = () => page.cancelIdleCallback(handle);
    } else {
      const handle = page.setTimeout(run, 80);
      cancel = () => page.clearTimeout(handle);
    }
  }
  const frame = page.requestAnimationFrame(next);
  cancel = () => page.cancelAnimationFrame(frame);
  return () => { stopped = true; cancel?.(); cancel = null; };
}
