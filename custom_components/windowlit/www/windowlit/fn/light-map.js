





import { roomWeight, roomWorker } from "./room-light-mask.js";
import { scriptWorker } from "../overview.js";
import * as THREE from "../three.module.min.js";
import { floorShare } from "./floor-share.js";
import { groundRise, slopes, span } from "./ground-height.js";
import { rayHits } from "./ray-hits.js";
import { mapsDown, seenThrough, throughWorker } from "./light-through.js";



const NOT_OBSTACLE = /^(lampa_|armatur_|golv_|mark_|trad_|vaxt|spalje_|yta_|tak|sno)/;
const NEAR = 1e-7, FEW = 64;
/** Can a triangle change anything? Not when it lies outside the map, or when every square under it is as high already: most of what stands in a house is many small pieces in the same few squares. */
function reaches(h, k, x1, z1, x2, z2, y, unset) {   // unset: 0 is a square with nothing in it, and not a height
  const i1 = Math.max(0, Math.floor((x1 - k.x0 - NEAR) / k.step)), j1 = Math.max(0, Math.floor((z1 - k.z0 - NEAR) / k.step)), i2 = Math.min(k.nx - 1, Math.floor((x2 - k.x0 + NEAR) / k.step)), j2 = Math.min(k.nz - 1, Math.floor((z2 - k.z0 + NEAR) / k.step));
  if (i1 > i2 || j1 > j2) return false; if ((i2 - i1 + 1) * (j2 - j1 + 1) > FEW) return true;
  for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) if (y > h[j * k.nx + i] || unset && !h[j * k.nx + i]) return true;
  return false;
}
export function obstacleMap(data, k, floor) {
  const h = new Float32Array(k.nx * k.nz), M = data.material || {}, hill = slopes(data);
  const { x0, z0, step, nx, nz } = k;
  for (const o of data.object || []) {
    if (!o.d || o.airy || NOT_OBSTACLE.test(o.n || "") || (hill && /^ground_plot/.test(o.n))) continue;
    for (const part of o.d) {
      if (M[part.m] && M[part.m].o != null && M[part.m].o < 1) continue;
      const P = part.p, I = part.i;
      for (let t = 0; t < I.length; t += 3) {
        const A = I[t] * 3, B = I[t + 1] * 3, C = I[t + 2] * 3, ay = P[A + 1] / 100 - floor, by = P[B + 1] / 100 - floor, cy = P[C + 1] / 100 - floor;
        const low = Math.min(ay, by, cy), high = Math.max(ay, by, cy);
        if (low > 1.2 || high < 0.12) continue;
        const ax = P[A] / 100, az = P[A + 2] / 100, bx = P[B] / 100, bz = P[B + 2] / 100, cx = P[C] / 100, cz = P[C + 2] / 100;
        if (!reaches(h, k, Math.min(ax, bx, cx), Math.min(az, bz, cz), Math.max(ax, bx, cx), Math.max(az, bz, cz), high)) continue;
        const l = Math.max(Math.hypot(bx - ax, bz - az), Math.hypot(cx - ax, cz - az), Math.hypot(cx - bx, cz - bz));
        const n = Math.min(80, Math.max(1, Math.ceil(l / (step * 0.7))));
        for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
          const w = n - u - v, i = Math.floor(((ax * u + bx * v + cx * w) / n - x0) / step), j = Math.floor(((az * u + bz * v + cz * w) / n - z0) / step);
          if (i >= 0 && j >= 0 && i < nx && j < nz && high > h[j * nx + i]) h[j * nx + i] = high;
        }
      }
    }
  }
  return h;
}

// What the light outside falls on where it is not the ground: a deck, a stair, a patio. Height over the level of the ground in each square, 0 = no deck. On a slope a deck in a hollow is below 0.
// Only what is flat and large enough to stand on counts. A table on the deck is an obstacle, not a floor.
const FLAT_M2 = 3, STEP_M2 = 0.3, HIGHEST = 1.2;   // a step along a deck is narrow, but the lamps in the edge above shine on it
const CAR = /^bilg?_/;   // the flat underside of a car is large enough, but the light under it lies on the drive
const WALL = /^(?:vagg|sockel_wall)_/;   // an outer wall and the foundation under it reach outside the rooms, but nobody stands there: lifted to them, the light at the foot of the house stood up as a tent
const DECK = /(?:^|_)(?:dack|deck|altan|trappa|stairs|terrass)(?:_|$)/i;
/** Is the point in a room that the sheet outside leaves out? Its floor and foundation are no deck: lifted to them, the light before a garage door looked like a high slab. */
const inRoom = (rooms, x, z) => !!rooms && rooms.some((m) => x > m[0] - 0.02 && x < m[2] + 0.02 && z > m[1] - 0.02 && z < m[3] + 0.02);
/** faces: a list that takes the triangles of those surfaces, three corners each with the height from the ground: the light lies on them and not on a sheet that is bent up to them. */
export function deckMap(data, k, ground, faces = null) {
  const top = new Float32Array(k.nx * k.nz), hill = slopes(data), [low, high] = hill ? span(data) : [0, 0], rise = hill && new Float32Array(k.nx * k.nz).fill(NaN); let any = false;
  const stands = (q, i, j, y) => { if (Number.isNaN(rise[q])) rise[q] = groundRise(data, k.x0 + (i + 0.5) * k.step, k.z0 + (j + 0.5) * k.step); return y - rise[q] >= 0.04 && y - rise[q] <= HIGHEST; };
  for (const o of data.object || []) {
    if (!o.d || o.airy || NOT_OBSTACLE.test(o.n || "") || CAR.test(o.n || "") || WALL.test(o.n || "") || (hill && /^ground_plot/.test(o.n))) continue;
    for (const part of o.d) {
      const P = part.p, I = part.i, flat = new Map();
      for (let t = 0; t < I.length; t += 3) {
        const A = I[t] * 3, B = I[t + 1] * 3, C = I[t + 2] * 3, ay = P[A + 1] / 100 - ground, by = P[B + 1] / 100 - ground, cy = P[C + 1] / 100 - ground, y = Math.max(ay, by, cy);
        if (y < low + 0.04 || y > high + HIGHEST || y - Math.min(ay, by, cy) > 0.02) continue;
        const a = [P[A] / 100, ay, P[A + 2] / 100], b = [P[B] / 100, by, P[B + 2] / 100], c = [P[C] / 100, cy, P[C + 2] / 100];
        const m2 = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2; if (m2 < 1e-5) continue;
        const key = Math.round(y * 20), f = flat.get(key) || flat.set(key, { m2: 0, tri: [] }).get(key); f.m2 += m2; f.tri.push([a, b, c, y]);
      }
      for (const [at, f] of flat) {
        const under = faces && [...flat].some(([q, g]) => q >= at && g !== f && g.tri[0][3] > f.tri[0][3] && g.tri[0][3] - f.tri[0][3] < THIN && g.m2 > 0.8 * f.m2);   // the underside of thin boards: their top has the light
        if (f.m2 < (DECK.test(o.n || "") ? STEP_M2 : FLAT_M2)) continue;
        for (const [a, b, c, y] of f.tri) {
          if (faces && !under) faces.push(a, b, c);
          if (!reaches(top, k, Math.min(a[0], b[0], c[0]), Math.min(a[2], b[2], c[2]), Math.max(a[0], b[0], c[0]), Math.max(a[2], b[2], c[2]), y, true)) continue;
          const l = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - b[0], c[2] - b[2])), n = Math.min(200, Math.max(1, Math.ceil(l / (k.step * 0.7))));
          for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
            const w = n - u - v, x = (a[0] * u + b[0] * v + c[0] * w) / n, z = (a[2] * u + b[2] * v + c[2] * w) / n, i = Math.floor((x - k.x0) / k.step), j = Math.floor((z - k.z0) / k.step);
            if (i < 0 || j < 0 || i >= k.nx || j >= k.nz) continue;
            const q = j * k.nx + i; if (top[q] && y <= top[q] || inRoom(k.except, x, z)) continue; any = true;
            if ((!top[q] || y > top[q]) && (!hill || stands(q, i, j, y))) top[q] = y || 1e-6;
          }
        }
      }
    }
  }
  return any ? top : null;
}
const THIN = 0.06;
const topAt = (k, x, z) => { const i = Math.floor((x - k.x0) / k.step), j = Math.floor((z - k.z0) / k.step); return k.top && i >= 0 && j >= 0 && i < k.nx && j < k.nz ? k.top[j * k.nx + i] : 0; };
/** The corners of the surfaces that light can lie on, turned upwards. Left out: what is indoors, and what stands too high above a slope. */
export function deckFaces(faces, k, data) {
  const hill = slopes(data), out = [];
  for (let q = 0; q < faces.length; q += 3) {
    let [a, b, c] = faces.slice(q, q + 3); const x = (a[0] + b[0] + c[0]) / 3, z = (a[2] + b[2] + c[2]) / 3, y = Math.max(a[1], b[1], c[1]);
    if (inRoom(k.except, x, z)) continue;
    if (hill) { const up = y - groundRise(data, x, z); if (up < 0.04 || up > HIGHEST) continue; }
    if ((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]) > 0) [b, c] = [c, b];
    out.push(...a, ...b, ...c);
  }
  return out;
}

// The sheet of light is coarser than the edge of a deck: a corner of it next to the deck is lifted too, or the light at the edge would lie under the boards.
// hill = the data of a home with heights: most is then counted from the ground at the deck, and without a deck there is no height to give.
export function deckNear(k, x, z, r, most = 0.6, hill = null) {
  let y = hill ? -Infinity : 0; if (!k.top) return y; const n = Math.ceil(r / k.step), i0 = Math.floor((x - k.x0) / k.step), j0 = Math.floor((z - k.z0) / k.step);
  for (let j = Math.max(0, j0 - n); j <= Math.min(k.nz - 1, j0 + n); j++) for (let i = Math.max(0, i0 - n); i <= Math.min(k.nx - 1, i0 + n); i++) { const t = k.top[j * k.nx + i]; if (t && t > y && t - (hill ? groundRise(hill, k.x0 + (i + 0.5) * k.step, k.z0 + (j + 0.5) * k.step) : 0) <= most) y = t; }
  return y;
}

const MAX = 256;
/** The sheet that lies on the ground is cut in squares, at most 64 a side: how many. */
const squares = (n) => Math.min(64, Math.ceil(n / 2));
const FINE = 0.1, REACH = 4;
/** The decks have a sheet of light of their own, as fine as the rooms: the one for the whole plot has squares of a quarter of a metre and more, and its
    light looked blurred next to the house. The box around the decks that a lamp stands near, on the lines of the coarse sheet: a map to count, or null. */
export function deckSheet(k, lamps) {
  if (!k.top || !lamps.length) return null;
  const near = new Uint8Array(k.nx * k.nz), n = Math.ceil(REACH / k.step); let i0 = Infinity, j0 = Infinity, i1 = -1, j1 = -1;
  for (const p of lamps) { const i = Math.floor((p[0] - k.x0) / k.step), j = Math.floor((p[2] - k.z0) / k.step); for (let b = Math.max(0, j - n); b <= Math.min(k.nz - 1, j + n); b++) near.fill(1, b * k.nx + Math.max(0, i - n), b * k.nx + Math.min(k.nx - 1, i + n) + 1); }
  for (let j = 0; j < k.nz; j++) for (let i = 0; i < k.nx; i++) if (k.top[j * k.nx + i] && near[j * k.nx + i]) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
  if (i1 < 0) return null;
  // the coarse sheet is lifted by a deck two of its squares away: the box ends where it is down on the ground again
  const a = 2 * Math.ceil(Math.max(k.nx / squares(k.nx), k.nz / squares(k.nz)));
  i0 = Math.max(0, i0 - a); j0 = Math.max(0, j0 - a); i1 = Math.min(k.nx - 1, i1 + a); j1 = Math.min(k.nz - 1, j1 + a);
  const w = (i1 - i0 + 1) * k.step, d = (j1 - j0 + 1) * k.step, step = k.step / Math.floor(k.step / Math.max(FINE, Math.max(w, d) / MAX) + 1e-6);
  return step < k.step * 0.75 ? { id: "deck", x0: k.x0 + i0 * k.step, z0: k.z0 + j0 * k.step, step, nx: Math.round(w / step), nz: Math.round(d / step), y: k.y } : null;
}
/** The height of a sheet in a point, from its corners: heights(i, j) in a grid of nx × nz squares, u and v counted in squares. Each square is two triangles, as PlaneGeometry cuts it. */
export function sheetAt(heights, nx, nz, u, v) {
  const i = Math.max(0, Math.min(nx - 1, Math.floor(u))), j = Math.max(0, Math.min(nz - 1, Math.floor(v))), a = Math.max(0, Math.min(1, u - i)), b = Math.max(0, Math.min(1, v - j));
  return a + b <= 1 ? heights(i, j) * (1 - a - b) + heights(i + 1, j) * a + heights(i, j + 1) * b : heights(i + 1, j + 1) * (a + b - 1) + heights(i + 1, j) * (1 - b) + heights(i, j + 1) * (1 - a);
}
/** The edge of the fine sheet lies on the coarse one: with a step between them you look in under the upper one, and see a dark band without light on the ground. */
export function joinSheets(fine, coarse) {
  const g = fine.geometry.parameters, c = coarse.geometry.parameters, P = fine.geometry.attributes.position, C = coarse.geometry.attributes.position, nx = g.widthSegments, nz = g.heightSegments;
  const heights = (i, j) => C.getZ(j * (c.widthSegments + 1) + i);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i += j === 0 || j === nz ? 1 : nx) {
    const x = fine.position.x + (i / nx - 0.5) * fine.scale.x, z = fine.position.z + (j / nz - 0.5) * fine.scale.y;
    P.setZ(j * (nx + 1) + i, coarse.position.y - fine.position.y + sheetAt(heights, c.widthSegments, c.heightSegments, ((x - coarse.position.x) / coarse.scale.x + 0.5) * c.widthSegments, ((z - coarse.position.z) / coarse.scale.y + 0.5) * c.heightSegments));
  }
  P.needsUpdate = true;
}
/** How much of the light in a point of the ground comes from the fine sheet: none at its edge, all of it BLEND metres in. box: x and z from, x and z to. */
export const BLEND = 0.5;
export const fineShare = (x, z, [x0, z0, x1, z1]) => { const t = Math.max(0, Math.min(1, Math.min(x - x0, z - z0, x1 - x, z1 - z) / BLEND)); return t * t * (3 - 2 * t); };
/** The coarse sheet gives way to the fine one over half a metre: two on top of each other would be twice the light, and two that are cut along one line leave a dotted line on the
    ground, for the pixels on it are smoothed by one of them only. The share is taken in the alpha, after the colour is made: there the two shares add up to one whole light. */
export function giveWay(material, box, fine) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r); s.uniforms.deckBox = box;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vDeckAt;").replace("#include <project_vertex>", "#include <project_vertex>\nvDeckAt = (modelMatrix * vec4(transformed, 1.0)).xz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vDeckAt;\nuniform vec4 deckBox;")
      .replace("#include <map_fragment>", `vec2 sgIn = min(vDeckAt - deckBox.xy, deckBox.zw - vDeckAt);\nfloat sgShare = ${fine ? "" : "1.0 - "}smoothstep(0.0, ${BLEND.toFixed(2)}, min(sgIn.x, sgIn.y));\nif (sgShare <= 0.0) discard;\n#include <map_fragment>`)
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a *= sgShare;");
  };
  material.customProgramCacheKey = () => key + (fine ? "deck-fine" : "deck-coarse");
}
/** Light on a deck shows its boards: the sheet lies on top of them, and without their pattern in it strong lamps would paint the deck in one flat colour.
 *  Only where there is a deck (k.top), and only when the boards themselves have a pattern: the same one, at the same place. */
const BOARD = 0.8;
function onBoards(material, k, card) {
  const wood = ["deck", "deck_z", "wood"].map((n) => (card._allMat || []).find((m) => m.userData.surface === n && m.surfacePattern)).find(Boolean); if (!k.top || !wood) return null;
  const where = new Uint8Array(k.nx * k.nz * 4); for (let q = 0; q < k.nx * k.nz; q++) where[q * 4] = k.top[q] ? 255 : 0;
  const at = new THREE.DataTexture(where, k.nx, k.nz, THREE.RGBAFormat), { uSgTex, uSgScale } = wood.surfacePattern;
  at.magFilter = at.minFilter = THREE.LinearFilter; at.needsUpdate = true;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { boardAt: { value: at }, boardTex: uSgTex, boardScale: uSgScale });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vBoard;\nuniform float boardScale;").replace("#include <project_vertex>", "#include <project_vertex>\nvBoard = (modelMatrix * vec4(transformed, 1.0)).xz * boardScale;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vBoard;\nuniform sampler2D boardAt;\nuniform sampler2D boardTex;").replace("#include <map_fragment>", `#include <map_fragment>\ndiffuseColor.rgb *= 1.0 + texture2D(boardAt, vMapUv).r * ${BOARD.toFixed(2)} * (texture2D(boardTex, vBoard).r - 0.5) * 2.0;`);
  };
  material.customProgramCacheKey = () => "deck-boards";
  return at;
}
const K = 2.25, A = 0.85;
const STRING = 2.5;   // spread out over the whole string the light is faint: this much more, so that it can be seen along the facade
/** A string of lights gives as much light for every metre of it, however close its bulbs are drawn. The share each point stands for, together 1.
 *  even: the ground sees it from about the same height all the way, so the end that hangs down to the ground is only a little brighter than the rest of the facade. */
export function evenLine(p) {
  const far = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1], q[2] - p[i][2])), sum = far.reduce((a, v) => a + v, 0);
  return sum > 0 ? { p, even: p.map((_, i) => ((far[i - 1] || 0) + (far[i] || 0)) / 2 / sum) } : { p };
}


/** The kind and the size of a thing: from the drawing, or from Furnish (layer: card._fmStorage), where a copy has them from what it is a copy of. drawn: the
 *  things of the drawing as they were, for data.planItems has not got the hidden ones. The shape itself is in data.object for both. */
function itemOf(data, n, layer, drawn) {
  const f = data.planItems?.[n] || layer?.[n]; if (!f || f.type || !f.copyOf) return f;
  const of = data.furnishings?.[f.copyOf]?.[0] || f.copyOf, from = data.planItems?.[of] || layer?.[of] || drawn?.[of];
  return from?.type ? {...from, y: f.y} : f;
}
// Use the horizontal faces of the actual furniture, including rotated and round tops.
export function receivers(data, grid, floor, layer, drawn) {
  const walls = (data.lightWalls || []).filter(w => w[4] <= floor + .3 && w[5] > floor + 1.2);
  const {x0,z0,nx,nz,step} = grid, faces = [];
  let desk;
  for (const obj of data.object || []) {
    const item = itemOf(data, obj.n, layer, drawn);
    if (!item?.type || !item.m || !/Table$|^kitchenIsland$|^desk$/i.test(item.type) || Math.abs(item.y - floor) > .25) continue;
    const target = item.y + item.m[2] / 100;
    for (const {p,i} of obj.d || []) for (let j=0; j<i.length; j+=3) {
      const a=i[j]*3,b=i[j+1]*3,c=i[j+2]*3, y=p[a+1]/100;
      if (Math.abs(y-target) > .015 || p[a+1]!==p[b+1] || p[a+1]!==p[c+1]) continue;
      const x=p[a]/100,z=p[a+2]/100,u=p[b]/100-x,v=p[b+2]/100-z,r=p[c]/100-x,s=p[c+2]/100-z;
      const det=u*s-v*r;
      if (Math.abs(det)<.00001) continue;
      faces.push(x,y+.003,z,x+u,y+.003,z+v,x+r,y+.003,z+s);
      desk ||= new Float32Array(nx*nz);
      const left=Math.max(0,Math.floor((x+Math.min(0,u,r)-x0)/step)), right=Math.min(nx,Math.ceil((x+Math.max(0,u,r)-x0)/step));
      for (let row=Math.max(0,Math.floor((z+Math.min(0,v,s)-z0)/step)); row<Math.min(nz,Math.ceil((z+Math.max(0,v,s)-z0)/step)); row++) {
        for (let col=left; col<right; col++) {
          const dx=x0+(col+.5)*step-x,dz=z0+(row+.5)*step-z;
          const m=(dx*s-dz*r)/det,n=(dz*u-dx*v)/det;
          if (m>=-1e-6 && n>=-1e-6 && m+n<=1.000001) desk[row*nx+col]=y-floor;
        }
      }
    }
  }
  return {walls,desk,faces};
}

function tally(job) {
  const out = [];
  for (const k of job.maps) {
    const { x0, z0, step, nx, nz, y, mask, except, occ, back, top } = k, n = nx * nz;

    const walls = k.walls, desk = k.desk, upper = desk && new Uint8Array(n*4);
    // The central ray must pass a real opening. Jittered rays only soften furniture shadows.
    const blocked = (segments, px,pz,x,z) => {
      for (let j=0; j<segments.length; j++) {
        const w=segments[j], ax=w[0],az=w[1],bx=w[2],bz=w[3];
        if ((px<ax && px<bx && x<ax && x<bx) || (px>ax && px>bx && x>ax && x>bx) ||
            (pz<az && pz<bz && z<az && z<bz) || (pz>az && pz>bz && z>az && z>bz)) continue;
        const dx=x-px,dz=z-pz,u=bx-ax,v=bz-az,d=dx*v-dz*u;
        if (Math.abs(d)<1e-9) continue;
        const t=((ax-px)*v-(az-pz)*u)/d;
        if (t<=0 || t>=1) continue;
        const s=((ax-px)*dz-(az-pz)*dx)/d;
        if (s>=0 && s<=1) return true;
      }
      return false;
    };
    // A lamp is as large as its shade: seen from several places in it, so that a shadow fades out and is not cut. A strip is many lamps already. A place behind a wall beside the lamp is none.
    const near3 = [[0, 0.13], [0.13, -0.08], [-0.08, -0.08]], wide = [[0, 0], [0.2, 0], [0.1, 0.17], [-0.1, 0.17], [-0.2, 0], [-0.1, -0.17], [0.1, -0.17]];
    const sight = (p, h, x, z, end, from, beside) => {
      let ser = 0;
      for (const [u, w] of from) {
        const px = p[0] + u, pz = p[2] + w; if (beside?.length && blocked(beside, px, pz, x, z)) continue;
        const dx = x - px, dz = z - pz, l = Math.sqrt(dx*dx+dz*dz), m = Math.ceil(l / step);
        let free = 1;
        for (let q = 1; q < m; q++) {
          const t = q / m; if (t * l < 0.3 || (1 - t) * l < step * 1.2) continue;
          const i = Math.floor((px + dx * t - x0) / step), j = Math.floor((pz + dz * t - z0) / step);
          if (i >= 0 && j >= 0 && i < nx && j < nz && occ[j * nx + i] > h * (1 - t) + end * t + 0.03) { free = 0; break; }
        }
        ser += free;
      }
      return ser / from.length;
    };
    const r = new Float32Array(n), g = new Float32Array(n), b = new Float32Array(n), indoor = new Uint8Array(n);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * step, z = z0 + (j + 0.5) * step;
      let ok = !mask, outdoor = false;
      if (mask) for (const m of mask) if (x >= m[0] && x <= m[2] && z >= m[1] && z <= m[3]) { ok = true; break; }
      if (except) for (const m of except) if (x >= m[0] && x <= m[2] && z >= m[1] && z <= m[3]) { outdoor = true; break; }
      if (k.regions && ok) ok = k.regions.some((m) => roomWeight(m, x, y, z) > 0);
      indoor[j * nx + i] = ok && !outdoor ? 1 : 0;
    }
    for (const L of k.through || job.light) {   // through: the lamps upstairs over an opening in the floor (light-through.js)
      if (L.outdoor !== !mask) continue;
      const rr = occ ? null : L.rect, notI = occ ? L.spill : null, weak = L.even ? 0.0005 : 0.003;
      for (let n0 = 0; n0 < L.p.length; n0++) {
        const p = L.p[n0], per = L.even ? L.f * L.even[n0] : L.f / L.p.length, h = Math.max(0.25, p[1] - y), rad = L.even ? Math.min(L.rad, 4) : Math.min(L.rad, Math.max(1, Math.cbrt(per * h / 0.004)));
        const around = L.p.length > 3 || L.even || !mask ? near3 : wide;
        const near = !k.through && walls?.filter(w => Math.min(w[0],w[2]) <= p[0]+(rad+step*2) && Math.max(w[0],w[2]) >= p[0]-(rad+step*2) &&
          Math.min(w[1],w[3]) <= p[2]+(rad+step*2) && Math.max(w[1],w[3]) >= p[2]-(rad+step*2));
        const i1 = Math.max(0, Math.floor((p[0] - rad - x0) / step)), i2 = Math.min(nx - 1, Math.ceil((p[0] + rad - x0) / step));
        const j1 = Math.max(0, Math.floor((p[2] - rad - z0) / step)), j2 = Math.min(nz - 1, Math.ceil((p[2] + rad - z0) / step));
        const from = around === wide && near?.length ? wide.filter(([u, w]) => !blocked(near, p[0], p[2], p[0] + u, p[2] + w)) : around;
        // a small lamp in the edge of a deck shines along the boards: the deck itself hides the ground beside it, and that is what makes the edge show
        let edge = false; if (top && !L.aim) { const a = Math.floor((p[0] - x0) / step), c = Math.floor((p[2] - z0) / step), m = Math.max(1, Math.round(0.2 / step)); for (let j = Math.max(0, c - m); j <= Math.min(nz - 1, c + m) && !edge; j++) for (let i = Math.max(0, a - m); i <= Math.min(nx - 1, a + m); i++) { const T = top[j * nx + i]; if (T > 0.05 && p[1] - y - T < 0.4 && p[1] - y - T > -0.2) { edge = true; break; } } }
        for (let j = j1; j <= j2; j++) {
          const z = z0 + (j + 0.5) * step;
          if (rr && (z < rr[1] || z > rr[3])) continue;
          for (let i = i1; i <= i2; i++) {
            const q = j * nx + i; if (!indoor[q]) continue;
            const x = x0 + (i + 0.5) * step;
            if (rr && (x < rr[0] || x > rr[2])) continue;
            if (notI && !notI.box && x >= notI[0] && x <= notI[2] && z >= notI[1] && z <= notI[3]) continue;
            const dx = x - p[0], dz = z - p[2], end = top ? top[q] : desk ? desk[q] : 0, hh = end ? p[1] - y - end : h; if (hh < -0.1) continue;   // a lamp on the ground does not light the deck from below
            const ahead = L.aim ? dx * L.aim[0] + dz * L.aim[1] : 0; if (L.aim && ahead <= 0) continue;   // one that shines out of the edge lights what is in front of it and never its own deck
            const hu = end ? Math.max(edge ? 0.18 : 0.25, hh) : h, hs = L.even ? Math.min(1.5, Math.max(1.1, hu)) : hu, d2 = dx * dx + dz * dz + hs * hs;
            let e = per * hs / (d2 * Math.sqrt(d2));
            if (notI?.box) {
              if (y < notI.low || y > notI.high) continue;
              e *= 1 - roomWeight(notI, x, y, z);
              if (!e) continue;
            }
            if (near?.length && blocked(near,p[0],p[2],x,z)) continue;
            if (k.through) { e *= roomWeight(L.region, x, y, z); if (e < 1e-5) continue; e *= seenThrough(L, walls, p, x, y, z, blocked); if (!e) continue; }
            if (occ) { if (e < weak) continue; e *= sight(p, end ? hu + end : h, x, z, end, from, around === wide ? near : null); }
            if (L.aim) e *= 0.3 * (0.25 + 0.75 * ahead / Math.hypot(dx, dz));   // a small lamp: a pool of its own for each
            if (edge) e *= end ? 0.35 : 0.05;   // a small lamp: a pool of its own for each, not one bright band
            r[q] += e * L.c[0]; g[q] += e * L.c[1]; b[q] += e * L.c[2];
          }
        }
      }
    }

    const rad = Math.max(1, Math.round(0.6 / step)), image = new Uint8Array(n * 4);
    const eraser = (s) => {
      const t = new Float32Array(n), o = new Float32Array(n), w = 2 * rad + 1;
      for (let j = 0; j < nz; j++) {
        let a = 0; for (let i = 0; i < Math.min(rad, nx); i++) a += s[j * nx + i];
        for (let i = 0; i < nx; i++) { if (i + rad < nx) a += s[j * nx + i + rad]; if (i - rad - 1 >= 0) a -= s[j * nx + i - rad - 1]; t[j * nx + i] = a / w; }
      }
      for (let i = 0; i < nx; i++) {
        let a = 0; for (let j = 0; j < Math.min(rad, nz); j++) a += t[j * nx + i];
        for (let j = 0; j < nz; j++) { if (j + rad < nz) a += t[(j + rad) * nx + i]; if (j - rad - 1 >= 0) a -= t[(j - rad - 1) * nx + i]; o[j * nx + i] = a / w; }
      }
      return o;
    };
    const sr = eraser(r), sg = eraser(g), sb = eraser(b);
    const weight = walls?.length ? eraser(r.map((v,q) => v+g[q]+b[q] > 0 ? 1 : 0)) : null;
    let max = 0;
    for (let q = 0; q < n; q++) {
      if (!indoor[q]) continue;
      // Limit the soft contribution by the local direct light. A blocked sample stays dark.
      const direct = r[q]+g[q]+b[q];
      const sc = top ? 0.1 : walls?.length ? Math.min(.25 / Math.max(weight[q], .25), direct / (sr[q]+sg[q]+sb[q]+1e-8)) : .25; let er = r[q] + sc * sr[q], eg = g[q] + sc * sg[q], eb = b[q] + sc * sb[q]; const e = Math.max(er, eg, eb);
      if (e <= 1e-4 && !occ) continue;
      // outside nothing takes the edge off the colour as a floor does indoors: a warm lamp is warm all the way out, not red
      if (!mask && e > 1e-4) { er = e * Math.pow(er / e, 1 / 2.2); eg = e * Math.pow(eg / e, 1 / 2.2); eb = e * Math.pow(eb / e, 1 / 2.2); }
      const v = e > 1e-4 ? A * (1 - Math.exp(-K * e)) / e : 0;
      const blue = occ && mask ? Math.max(0, 1 - e * 8) : 0;
      const s0 = back ? back[q * 3] : 1, s1 = back ? back[q * 3 + 1] : 1, s2 = back ? back[q * 3 + 2] : 1;
      image[q * 4] = Math.min(255, er * v * 255 * s0); image[q * 4 + 1] = Math.min(255, eg * v * 255 * s1 + 8 * blue); image[q * 4 + 2] = Math.min(255, eb * v * 255 * s2 + 24 * blue); image[q * 4 + 3] = 255;
      if (desk?.[q]) {
        for (let j=0;j<3;j++) {
          upper[4*q+j]=image[4*q+j];
          image[4*q+j]*=.12;
        }
        upper[4*q+3]=255;
      }
      max = Math.max(max, e);
    }
    out.push({ id: k.id, image, max, upper });
  }
  return out;
}

export const WORKER_CODE = `${roomWorker()}\n${throughWorker()}\n${tally.toString()}\nconst K=${K},A=${A};onmessage=(e)=>{const t=performance.now();const r=tally(e.data);postMessage({nr:e.data.nr,out:r,calc:Math.round(performance.now()-t)},r.flatMap(x=>x.upper?[x.image.buffer,x.upper.buffer]:[x.image.buffer]))};`;

export { tally };
/** In the dark Sketch every floor is the same paper: how dark the real one is takes nothing from the light of a lamp (scene-look.js). */
const onPaper = (k) => !!k._lookIs?.glazes;
const show = (m, on) => { m.visible = on; if (m.userData?.top) m.userData.top.visible = on; };
export class LightMap {
  constructor(card) {
    this.k = card; this.nr = 0; this.keyName = ""; this.mesh = {}; this.time = null; this.ms = 0;
    try { this.w = scriptWorker(WORKER_CODE); this.w.onmessage = (e) => this._done(e.data); }
    catch (e) { this.w = null; }
  }

  /** down: the light that comes through openings in the floors (lightDown in light-through.js), or null. */
  update(light, room, floor, night, down = null) {
    const keyName = JSON.stringify([...(down ? [down.map((d) => [d.y, d.light.map((l) => [l.f.toFixed(3), l.c.map((v) => +v.toFixed(2)), l.p])])] : []), this.k._lightShadow, onPaper(this.k), light.map((l) => [l.spill, l.ent, +l.f.toFixed(3), l.c.map((v) => +v.toFixed(2)), l.p.length, l.p[0]]), floor, room.length, this._things().object?.length]);
    this.night = night; this._tone();
    if (keyName === this.keyName && this.of === this.k._data) return;   // built again, as after a change in Furnish: the same lamps shine on other things
    this.keyName = keyName; this.of = this.k._data;
    clearTimeout(this.time);
    const send = () => { if (this._later()) this.time = setTimeout(send, 200); else this._send(light, room, floor, down); };
    this.time = setTimeout(send, 100);
  }
  /** While the house is made ready to be shown the light waits: it takes a second or two to count. Not in the evening under the picture from the last visit: the lamps are lit there, and would go out and come on again. */
  _later() { const k = this.k; return !!k._looking && !((this.night || 0) > 0.5 && k.shadowRoot?.querySelector(".sglast")); }
  /** The home without what is put away for the season: a rug or a sofa that is not there takes no light and casts no shadow. */
  _things() {
    const d = this.k._data, away = new Set([...(this.k._fn?.activeOnes?.get("visanar")?.hiddenOnes || []), ...(this.k._seasonHidden || [])]), sig = [...away].sort().join(); if (!sig) return d;
    if (this._there?.of !== d || this._there.sig !== sig) this._there = { of: d, sig, data: { ...d, object: (d.object || []).filter((o) => !away.has(o.n)) } };
    return this._there.data;
  }
  _send(light, room, floor, down = null) {
    const D = this._things();
    const maps = [];
    if (room.length) {
      const x1 = Math.min(...room.map((r) => r[0])), z1 = Math.min(...room.map((r) => r[1])), x2 = Math.max(...room.map((r) => r[2])), z2 = Math.max(...room.map((r) => r[3]));
      const step = Math.max(0.1, Math.max(x2 - x1, z2 - z1) / MAX);
      maps.push({ id: "indoor", x0: x1, z0: z1, step, nx: Math.ceil((x2 - x1) / step), nz: Math.ceil((z2 - z1) / step), y: floor, mask: room });
      const keyName = maps[0].nx + "x" + maps[0].nz + "@" + floor.toFixed(2);
      if (!this._back || this._back.d !== D || this._back.keyName !== keyName) this._back = { d: D, keyName, h: floorShare(D, maps[0], floor) };
      if (!this._receivers || this._receivers.data !== D || this._receivers.key !== keyName) {
        this._receivers = {data:D, key:keyName, ...receivers(D, maps[0], floor, this.k._fmStorage, this.k._plan?.items)};
      }
      maps[0].walls = this._receivers.walls;
      maps[0].desk = this._receivers.desk;
      if (!onPaper(this.k)) maps[0].back = this._back.h;
      if (this.k._lightShadow !== false) {
        if (!this._occ || this._occ.d !== D || this._occ.keyName !== keyName) this._occ = { d: D, keyName, h: obstacleMap(D, maps[0], floor) };
        maps[0].occ = this._occ.h;
      }
    }
    const outdoor = light.filter((l) => l.outdoor).flatMap((l) => l.p);
    if (outdoor.length) {
      const m = 7, x1 = Math.min(...outdoor.map((p) => p[0])) - m, z1 = Math.min(...outdoor.map((p) => p[2])) - m, x2 = Math.max(...outdoor.map((p) => p[0])) + m, z2 = Math.max(...outdoor.map((p) => p[2])) + m;
      const step = Math.max(0.25, Math.max(x2 - x1, z2 - z1) / MAX);
      maps.push({ id: "outdoor", x0: x1, z0: z1, step, nx: Math.ceil((x2 - x1) / step), nz: Math.ceil((z2 - z1) / step), y: D.mark?.level || 0, except: room });

      const out = maps[maps.length - 1], keyName = [out.x0, out.z0, out.nx, out.nz].join();
      if (!this._top || this._top.d !== D || this._top.keyName !== keyName) { const faces = []; this._top = { d: D, keyName, h: deckMap(D, out, out.y, faces) }; out.top = this._top.h; this._top.faces = deckFaces(faces, out, D); }
      out.top = this._top.h;
      if (this.k._lightShadow !== false) {
        if (!this._occU || this._occU.d !== D || this._occU.keyName !== keyName) this._occU = { d: D, keyName, h: obstacleMap(D, out, out.y) };
        out.occ = this._occU.h;
      }
      if (!this._deck || this._deck.d !== D || this._deck.keyName !== keyName) {
        const fine = deckSheet(out, outdoor); this._deck = { d: D, keyName, map: fine };
        if (fine) { fine.except = room; fine.top = deckMap(D, fine, fine.y); this._deck.occ = obstacleMap(D, fine, fine.y); }
      }
      if (this._deck.map) maps.push({ ...this._deck.map, except: room, ...(this.k._lightShadow !== false ? { occ: this._deck.occ } : {}) });
    }
    for (const m of mapsDown(down, MAX)) {
      if (!onPaper(this.k)) { const key = [m.id, m.x0, m.z0, m.nx, m.nz, m.y].join(), old = this._shares?.d === D ? this._shares : this._shares = { d: D }; m.back = old[key] ||= floorShare(D, m, m.y); }
      maps.push(m);
    }
    const job = { nr: ++this.nr, maps, light: light.map((l) => ({ ...l, ...(l.string ? { ...evenLine(l.p), f: l.f * STRING } : {}), rad: l.rad || (l.outdoor ? 7 : 6) }))     };
    this._maps = Object.fromEntries(maps.map((k) => [k.id, k]));
    this._t0 = performance.now(); this.k.setAttribute && this.k.setAttribute("data-ljuskarta", "raknar");
    if (this.w) this.w.postMessage(job);
    else { const t = performance.now(), out = tally(job); this._done({ nr: job.nr, out, calc: Math.round(performance.now() - t) }); }
  }
  _done({ nr, out, calc }) {
    if (nr !== this.nr || !this.k._scen) return;
    this.ms = Math.round(performance.now() - this._t0); this.calc = calc;
    let laid = false;
    if (this.mesh.tables) this.mesh.tables.visible = false;
    const inside = (id) => id === "indoor" || id.startsWith("below");
    for (const id of new Set(["indoor", "outdoor", "deck", ...Object.keys(this._maps), ...Object.keys(this.mesh).filter((n) => n.startsWith("below"))])) {
      const r = out.find((x) => x.id === id), k = this._maps[id], M = this.mesh[id];
      if (!r || !k) { if (M) show(M, false); continue; }
      let m = M, fresh = false;
      if (!m || m.userData.nx !== k.nx || m.userData.nz !== k.nz || (!inside(id) && (m.userData.x0 !== k.x0 || m.userData.z0 !== k.z0 || m.userData.faces !== this._top?.faces)) || m.parent !== this.k._scen) {
        if (m) this._away(m);
        fresh = !inside(id);
        const tex = new THREE.DataTexture(r.image, k.nx, k.nz, THREE.RGBAFormat);
        tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.flipY = false;
        const geo = new THREE.PlaneGeometry(1, 1, fresh ? squares(k.nx) : 1, fresh ? squares(k.nz) : 1), uv = geo.attributes.uv;
        for (let q = 0; q < uv.count; q++) uv.setY(q, 1 - uv.getY(q));
        m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
        m.material.defines = { LIGHT_LAYER: 1 };   // scene-look.js
        m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.userData = { nx: k.nx, nz: k.nz, x0: k.x0, z0: k.z0, ...(fresh ? { faces: this._top?.faces, box: { value: new THREE.Vector4(0, 0, 0, 0) } } : {}) }; m.name = "ljuskarta_" + id;
        if (fresh) { giveWay(m.material, m.userData.box, id === "deck"); this._onDecks(m, k, id); }
        this.k._scen.add(m); this.mesh[id] = m;
      } else { m.material.map.image.data = r.image; }
      if (id === "indoor") {
        const old = this.mesh.tables;
        if (old && old.userData.layout !== this._receivers) { this._away(old); delete this.mesh.tables; }
        if (r.upper) {
          if (!this.mesh.tables) {
            const geo = new THREE.BufferGeometry(), p = this._receivers.faces, uv = [];
            for (let j=0;j<p.length;j+=3) uv.push((p[j]-k.x0)/(k.step*k.nx),(p[j+2]-k.z0)/(k.step*k.nz));
            geo.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
            geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
            const mat = m.material.clone();
            mat.map = new THREE.DataTexture(r.upper,k.nx,k.nz);
            mat.map.colorSpace = THREE.SRGBColorSpace;
            mat.map.magFilter = mat.map.minFilter = THREE.LinearFilter;
            mat.side = THREE.DoubleSide;
            const tables = this.mesh.tables = new THREE.Mesh(geo,mat);
            tables.userData.layout = this._receivers;
            tables.name = "ljuskarta_tables";
            tables.renderOrder = 3;
            this.k._scen.add(tables);
          }
          const tables = this.mesh.tables;
          tables.material.map.image.data = r.upper;
          tables.material.map.needsUpdate = tables.visible = true;
        }
      }
      m.material.map.needsUpdate = true;
      if (m.userData.box) { const f = this._maps.deck; m.userData.box.value.set(...(f ? [f.x0, f.z0, f.x0 + f.nx * f.step, f.z0 + f.nz * f.step] : [0, 0, 0, 0])); }
      m.scale.set(k.nx * k.step, k.nz * k.step, 1);
      m.position.set(k.x0 + k.nx * k.step / 2, k.y + (id === "indoor" ? 0.065 : inside(id) ? 0.067 : 0.045), k.z0 + k.nz * k.step / 2);
      if (fresh) { this._height(m, k.y, k); laid = true; }
      show(m, true);
    }
    if (laid && this._maps.deck && this.mesh.deck && this.mesh.outdoor) joinSheets(this.mesh.deck, this.mesh.outdoor);
    this.k._showPools?.(); this._tone();
    this.k.setAttribute && this.k.setAttribute("data-ljuskarta", "klar");
    if (this.k._drawNow) this.k._drawNow();
  }
  /** The light on decks, steps and the like lies on their own surfaces, with the picture of the sheet. The sheet stays on the ground beside and under them: bent up to a deck it stood out in the air
   *  next to it, and shone as a sharp triangle in front of the foundation and the ground. */
  _onDecks(m, k, id) {
    const p = this._top?.faces; if (!p?.length) return;
    const geo = new THREE.BufferGeometry(), uv = []; for (let j = 0; j < p.length; j += 3) uv.push((p[j] - k.x0) / (k.step * k.nx), (p[j + 2] - k.z0) / (k.step * k.nz));
    geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const mat = new THREE.MeshBasicMaterial({ map: m.material.map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    mat.defines = { LIGHT_LAYER: 1 }; if (id === "deck") m.userData.boards = onBoards(mat, k, this.k); giveWay(mat, m.userData.box, id === "deck");
    const top = new THREE.Mesh(geo, mat); top.name = m.name + "_top"; top.renderOrder = 3; top.position.y = k.y + 0.008; this.k._scen.add(top);
    top.material.color = m.material.color; m.userData.top = top;
  }
  _tone() {
    const t = 0.3 + 0.7 * (this.night || 0);
    for (const m of Object.values(this.mesh)) m.material.color.setScalar(t);
  }

  _height(m, y0, k) {
    const indoor = m.name === "ljuskarta_indoor", surfaces = [], low = [], r = new THREE.Raycaster(), v = new THREE.Vector3(), n = new THREE.Vector3(), P = m.geometry.attributes.position;
    const hill = !indoor && slopes(this.k._data), [lowest, top] = hill ? span(this.k._data) : [0, 0];
    m.updateMatrixWorld(true);
    const cell = Math.max(m.scale.x / m.geometry.parameters.widthSegments, m.scale.y / m.geometry.parameters.heightSegments);
    this.k._scen.traverse((o) => {
      if (WALL.test(o.name)) return;
      const ma = o.isMesh && o !== m && o.visible && (Array.isArray(o.material) ? o.material[0] : o.material);
      if (!ma || ma.transparent || ma.blending === THREE.AdditiveBlending) return;
      const b = new THREE.Box3().setFromObject(o);
      if (o.name === m.name + "_top" || !indoor && DECK.test(o.name)) return;
      if (Math.min(b.max.x - b.min.x, b.max.z - b.min.z) < 2 * cell) { if (!indoor && /^mark_/.test(o.name)) { const X = [b.min.x, (b.min.x + b.max.x) / 2, b.max.x], Z = [b.min.z, (b.min.z + b.max.z) / 2, b.max.z], thick = b.max.y - y0 - Math.max(...X.flatMap((x) => Z.map((z) => groundRise(this.k._data, x, z)))); if (thick > 0 && thick < 0.12) low.push([b, thick]); } return; }   // a doorstep holds one corner of the sheet at most: it cannot follow it, only stand up in a point
      if (b.max.y > y0 + lowest - .05 && b.min.y < y0 + top + .6 && (/^(?:mark_|ground_plot)/.test(o.name) || b.max.y < y0 + top + .6 && b.max.y - b.min.y < .6)) surfaces.push(o);
    });
    r.far = 1.6;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).setZ(0); m.localToWorld(v);
      const rise = hill ? groundRise(this.k._data, v.x, v.z) : 0; r.set(v.setY(y0 + rise + 1.55), n.set(0, -1, 0));
      const lid = !indoor && k ? topAt(k, v.x, v.z) : 0;
      const h = rayHits(r, surfaces).find((h) => h.face && !(lid && !/^mark_/.test(h.object.name) && Math.abs(h.point.y - y0 - lid) < THIN) && !inRoom(k && k.except, h.point.x, h.point.z) && Math.abs(n.copy(h.face.normal).transformDirection(h.object.matrixWorld).y) > 0.6);
      P.setZ(i, Math.max(rise, h ? h.point.y - y0 : rise));
    }
    // a slab or a stepping stone is too small to be followed: the squares it touches lie over it, or it cuts a hole in the light
    const L = m.geometry.parameters, w = m.scale.x / L.widthSegments, d = m.scale.y / L.heightSegments;
    if (!indoor) for (const [b, thick] of low) for (let i = 0; i < P.count; i++) {
      const x = m.position.x + P.getX(i) * m.scale.x, z = m.position.z - P.getY(i) * m.scale.y; if (x < b.min.x - w || x > b.max.x + w || z < b.min.z - d || z > b.max.z + d) continue;
      P.setZ(i, Math.max(P.getZ(i), groundRise(this.k._data, x, z) + thick));
    }
    P.needsUpdate = true; m.geometry.computeBoundingSphere();
  }
  _away(m) { const top = m.userData.top; if (top) { top.removeFromParent(); top.geometry.dispose(); top.material.dispose(); } m.removeFromParent(); m.userData.boards?.dispose(); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }
  /** Also drops what is on its way: an answer that came after this lit the ground again. */
  hide() { clearTimeout(this.time); if (this.k.getAttribute?.("data-ljuskarta") === "raknar") this.k.setAttribute("data-ljuskarta", "klar"); this.nr++; for (const m of Object.values(this.mesh)) show(m, false); this.keyName = ""; this.k._showPools?.(); }
  close() { for (const m of Object.values(this.mesh)) this._away(m); this.mesh = {}; if (this.w) this.w.terminate(); }
}
