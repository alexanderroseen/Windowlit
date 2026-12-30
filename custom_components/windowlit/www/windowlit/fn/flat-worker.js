// The input contains geometry only. Original arrays stay with the home when ownership moves.
export function packParts(parts) {
  let vertices = 0, indices = 0;
  for (const { p, i } of parts) {
    if (p.length % 3 || i.length % 3) return null;
    vertices += p.length;
    indices += i.length;
  }
  if (!indices || vertices + indices > 8e6) return null;
  const p = new Float64Array(vertices), i = new Uint32Array(indices);
  let at = 0, cursor = 0;
  for (const part of parts) {
    p.set(part.p, at);
    const offset = at / 3;
    for (const n of part.i) {
      if (!Number.isInteger(n) || n < 0 || n * 3 >= part.p.length) return null;
      i[cursor++] = n + offset;
    }
    at += part.p.length;
  }
  return { p, i };
}

export function unpackParts(parts, output, length, fallback) {
  const { pos, nor } = output || {};
  if (!(pos instanceof Float32Array && nor instanceof Float32Array) || pos.length !== length || nor.length !== length) return fallback;
  const saved = new WeakMap();
  let at = 0;
  for (const part of parts) {
    const end = at + part.i.length * 3;
    saved.set(part, { pos: pos.subarray(at, end), nor: nor.subarray(at, end) });
    at = end;
  }
  return part => saved.get(part) || fallback(part);
}

// The same pure triangle function as the synchronous path. A blocked worker or a lost message
// never prevents the card from building the original scene.
export async function prepare(data, flat, signal) {
  if (!globalThis.Worker || signal?.aborted) return flat;
  let url, worker, timer, cancel;
  try {
    const parts = data.object.filter(o => !/^golv_.+_fog$/.test(o.n)).flatMap(o => o.d);
    if (parts.reduce((n, d) => n + d.i.length, 0) < 150000) return flat;
    const input = packParts(parts);
    if (!input) return flat;
    const length = input.i.length * 3;
    const code = "const build = (" + flat.toString() + "); onmessage = e => { const r = build(e.data); postMessage(r, [r.pos.buffer, r.nor.buffer]); };";
    url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
    worker = new Worker(url);
    const output = await new Promise(resolve => {
      cancel = () => resolve(null);
      signal?.addEventListener("abort", cancel, { once: true });
      worker.onmessage = e => resolve(e.data);
      worker.onerror = worker.onmessageerror = cancel;
      timer = setTimeout(cancel, 1500);
      worker.postMessage(input, [input.p.buffer, input.i.buffer]);
    });
    return signal?.aborted ? flat : unpackParts(parts, output, length, flat);
  } catch {
    return flat;
  } finally {
    clearTimeout(timer);
    if (cancel) signal?.removeEventListener("abort", cancel);
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
  }
}
