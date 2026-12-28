import { groundAt, slopes } from "./ground-height.js";

export function coverageList({ rows, grid }, selected, T, esc) {
  if (!rows.length || !grid) return "";   // a flat has no ground to show
  const items = rows.map(({ id, name, ready, inside, cells }) => {
    const notes = [];
    if (!ready) notes.push(T("Position or direction missing"));
    if (inside) notes.push(T("Indoor camera"));
    if (ready && !cells.length) notes.push(T("No ground area visible"));
    const label = esc([name, ...notes].join(" · "));
    const checked = ready && selected.has(id);
    return `<label style="display:flex;align-items:center;min-height:44px;gap:.6em;overflow-wrap:anywhere"><input type="checkbox" data-coverage data-n="${esc(id)}" style="flex:none;width:1.4em;height:1.4em;outline-offset:3px"${checked ? " checked" : ""}${ready ? "" : " disabled"}><span>${label}</span></label>`;
  });
  return `<fieldset style="min-width:0"><legend>${esc(T("Highlight camera coverage on the ground. Totals include all cameras."))}</legend>${items.join("")}</fieldset>`;
}

// Keep the original aggregate when nothing is selected. Only combine cached cell indices.
export function selectedCells({ grid, rows }, selected) {
  if (!selected.size) return grid.num;
  const counts = new Uint8Array(grid.num.length);
  for (const row of rows) if (row.ready && selected.has(row.id)) {
    for (const i of row.cells) if (counts[i] < 2) counts[i]++;
  }
  return counts;
}

export function coveragePlane(THREE, data, { x0, z0, nx, nz, step }) {
  const slope = slopes(data), w = nx * step, h = nz * step;
  const geo = new THREE.PlaneGeometry(w, h, slope ? nx * 2 : 1, slope ? nz * 2 : 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(x0 + w / 2, 0, z0 + h / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundAt(data, p.getX(i), p.getZ(i)) + 0.04);
  return geo;
}

// One existing texture, including the hatch and overlap marks.
export function paintCoverage(ctx, size, result, selected) {
  const { nx, nz, num } = result.grid, counts = selectedCells(result, selected);
  ctx.clearRect(0, 0, nx * size, nz * size);
  for (let i = 0; i < num.length; i++) {
    if (num[i] < 0) continue;
    const x = (i % nx) * size, y = Math.floor(i / nx) * size, n = counts[i];
    const muted = selected.size && !n;
    ctx.fillStyle = muted ? "rgba(60,70,80,.15)" : !n ? "rgba(230,60,60,.4)" :
      n === 1 ? "rgba(255,180,30,.55)" : "rgba(50,200,110,.55)";
    ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
    if (muted) continue;
    if (!n || selected.size) {
      ctx.beginPath();
      ctx.moveTo(x + 3, y + size - 3); ctx.lineTo(x + size - 3, y + 3);
      if (!n) { ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + size - 3, y + size - 3); }
      ctx.strokeStyle = "rgba(17,17,17,.6)"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke();
    }
    if (n >= 2) {
      ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, 3, 0, 2 * Math.PI);
      ctx.fillStyle = "#fff"; ctx.fill();
      ctx.strokeStyle = "#111"; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }
}
