// Made-up geography in kilometres relative to the demo home. Draw the same
// paths through neighbouring tiles. The renderer clips at each tile edge.
import { worldOf, placeOf, kmAcross, EXTENT } from "./area-math.js";
import { say } from "./lang.js";

const origin = p => worldOf(p.latitude, p.longitude);
const wrap = x => (x + 540) % 360 - 180;
const around = (p, x, y) => {
  const a = origin(p), km = kmAcross(a.y);
  const { lat, lon } = placeOf({ x:a.x + x / km, y:a.y + y / km });
  return { latitude:lat, longitude:wrap(lon) };
};

// Blocks of different sizes on bent streets, denser in the middle. Here and there a piece of a street is missing.
function townStreets(random) {
  const steps = [], out = [];
  for (let at = -1.25; at < 1.2; at += .1 + random() * .09) steps.push(at);
  const bent = (u,v) => [u + .11*Math.sin(v*2.1+.5) + .04*Math.sin(u*5+v*3), v + .12*Math.sin(u*1.9) + .04*Math.sin(v*4-u*2)];
  const edge = (x,y) => .88 + .2*Math.sin(Math.atan2(y,x)*3+1) + .1*Math.sin(Math.atan2(y,x)*5);
  for (const along of [0,1]) for (const fixed of steps) {
    let street = [];
    const done = () => { if (street.length > 1) out.push(street); street = []; };
    for (const at of steps) {
      const q = along ? bent(at,fixed) : bent(fixed,at), far = Math.hypot(...q);
      if (far > edge(...q) || q[0] > 1.15) { done(); continue; }
      street.push(q);
      if (random() < .07 + .22*far) { done(); street.push(q); if (random() < .6) street = []; }
    }
    done();
  }
  return out;
}

// Close to the home the example homes have a street of their own (area-block.js): these roads end before it.
const BLOCK = .13;
function pastTheBlock(road) {
  const out = []; let part = [];
  const done = () => { if (part.length > 1) out.push(part); part = []; };
  road.forEach((q, i) => {
    const a = road[i-1], close = a && Math.min(Math.hypot(...a),Math.hypot(...q)) < 3, n = close ? Math.ceil(Math.hypot(q[0]-a[0],q[1]-a[1]) / .02) : 1;
    for (let j = i ? 1 : n; j <= n; j++) {
      const p = a ? [a[0]+(q[0]-a[0])*j/n,a[1]+(q[1]-a[1])*j/n] : q;
      if (Math.hypot(...p) < BLOCK) done(); else if (j === n || Math.hypot(...p) < BLOCK + .03) part.push(p);
    }
  });
  done(); return out;
}

export function landscape(p, seed = 173) {
  const home = origin(p), km = kmAcross(home.y), tiles = [];
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const at = z => [Math.floor(home.x * 2 ** z) % 2 ** z, Math.floor(home.y * 2 ** z)];
  const arc = (cx, cy, w, h, reverse) => Array.from({ length:36 }, (_, i) => {
    const t = i * Math.PI / 18, r = .82 + random() * .28;
    return [cx + w * Math.cos(t) * r, cy + (reverse ? -1 : 1) * h * Math.sin(t) * r];
  });
  const coast = [];
  for (let i = -120; i <= 120; i++) {
    const y = Math.sinh(i / 10) * .4;
    coast.push([1.3 + Math.abs(y) * (.27 + .24 * Math.sin(i / 8) + .1 * random()), y]);
  }
  coast.push([40000,40000],[40000,-40000]);
  const water = [coast,arc(-1.6,-.9,.55,.44),arc(2.4,.1,.38,.53,true),arc(4,-2,.7,.5,true)];
  const roads = [[[-10,1],[-7.1,2.1],[-4,.9],[-1.9,1.1],[-.9,.3],[0,0],[1,-.3]], [[-2,-12],[-1.2,-8.5],[-2.3,-5],[-1.1,-2.2],[-.2,0],[.4,2],[-1,5.5],[-2.2,9]]];
  const places = [["Mirevale",1,-.48,.21],["Orlinay",2,-8,2],["Sennor Bay",2,-2,-12],["Fenworth",1,-135,-30]];
  for (let i = 0; i < 38; i++) {
    const x = -random() * 1100, y = random() * 1600 - 800;
    places.push(["Vela" + "nar mel sir lon rav nin".split(" ")[i%6] + ["a","en","is","o","e","on","ir"][Math.floor(i/6)],3,x,y]);
    water.push(arc(x-40,y+40,15+random()*30,12+random()*20));
  }
  // Every town has a road to the nearest one that is closer to home, so that the roads are a net and not a fan.
  const towns = places.slice(1).map(([, , x, y]) => [x,y]).sort((a,b) => Math.hypot(...a) - Math.hypot(...b));
  towns.forEach(([x,y], i) => {
    const [a,b] = towns.slice(0,i).reduce((q,o) => Math.hypot(o[0]-x,o[1]-y) < Math.hypot(q[0]-x,q[1]-y) ? o : q, [-.9,.3]);
    const bow = () => (random()-.5)*.24, road = [[x,y]];
    for (const t of [.2,.4,.6,.8]) { const d = bow(); road.push([x+(a-x)*t-(b-y)*d,y+(b-y)*t+(a-x)*d]); }
    roads.push([...road,[a,b]]);
  });
  const streets = townStreets(random);
  for (const z of [3,5,7,12]) {
    const n = 2 ** z, radius = z === 12 ? Math.min(7,Math.ceil(7*n/km)+1) : 2;
    const ways = z === 12 ? roads.concat(streets).flatMap(pastTheBlock) : roads;
    for (let j = -radius; j <= radius; j++) for (let i = -radius; i <= radius; i++) {
      const x = Math.floor(home.x*n)+i, y = Math.floor(home.y*n)+j;
      if (y < 0 || y >= n) continue;
      const xy = (a,b) => [Math.round(((home.x+a/km)*n-x)*EXTENT),Math.round(((home.y+b/km)*n-y)*EXTENT)];
      function paths(lines) {
        const out = [];
        for (const line of lines) {
          const points = line.map(([a,b]) => xy(a,b));
          if ([0,1].some(k => points.every(q => q[k]<0) || points.every(q => q[k]>EXTENT))) continue;
          out.push(points.flatMap(([a,b],k) => k ? [a-points[k-1][0],b-points[k-1][1]] : [a,b]));
        }
        return out;
      }
      tiles.push({z,x:(x+n)%n,y,roads:paths(ways),water:paths(water),borders:[],
        places:places.map(([name,rank,a,b]) => [name,rank,...xy(a,b)]).filter(q => q.slice(2).every(v => v>=0 && v<EXTENT))});
    }
  }
  return {v:1,at:at(7),detail_at:at(12),source:say("A made-up map"),fetched:new Date().toISOString().slice(0,10),tiles};
}

export function flights(p, now = Date.now()) {
  const t = now / 60000;
  const flights = [1,-1].map((d,i) => ({
    ...around(p, d * 1.15 * Math.sin(t + i), d * .72 * Math.cos(t + i)),
    callsign:i ? "VA72" : "VA31", altitude:2800+i*700, ground_speed:76, heading:(t*180/Math.PI + i*237 + 90)%360
  }));
  return { entity_id:"sensor.example_sky", attributes:{ flights }, last_updated:new Date(now).toISOString() };
}

// The radar decoder reads the red channel in steps of 50.
function radar(p, z, offset) {
  const a = origin(p), n = 2 ** z, size = 144, canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d"), px = size / 3;
  const x = (1 + a.x*n%1)*px, y = (1 + a.y*n%1)*px;
  ctx.fillStyle = "black"; ctx.fillRect(0,0,size,size);
  // A front with showers in it. Over the home it says the same as the hours in the answer.
  for (let j=0; j<size; j++) for (let i=0; i<size; i++) {
    const dx = i-Math.floor(x), dy = j-Math.floor(y), near = Math.min(1,Math.hypot(dx-offset*3,dy)/12,Math.hypot(dx,dy)/12);
    const uneven = Math.sin(dx*.23+dy*.13) + .8*Math.sin(dy*.31-dx*.17) + .5*Math.sin(dx*.53+dy*.61);
    const level = Math.max(0,Math.min(3,Math.floor(4 - Math.abs(dx-offset*3-5*Math.sin(dy/11))/3.2 + near*uneven)));
    if (!level) continue;
    ctx.fillStyle = "rgb(" + level*50 + ",0,0)";
    ctx.fillRect(i,j,1,1);
  }
  return canvas.toDataURL("image/png").split(",")[1];
}

export function answer(m,p,state,now = Date.now()) {
  if (m.type === "windowlit/area_map") return {exists:true,detail:true,map:landscape(p)};
  const wet = ["rainy","pouring","lightning-rainy","snowy","snowy-rainy","hail"].includes(state);
  const latest = Math.floor(now/300000)*300;
  const base = { source:"demo", credit:say("Made-up weather") };
  if (m.type === "windowlit/area_lightning") return { ...base, flashes:[0,1,2].map(i => {
    const q = around(p,(wet ? 1 : 36)+i*.35,i*.28);
    return [latest-i*45,q.latitude,q.longitude];
  }) };
  const path = Array.from({length:19},(_,i) => [latest+(i-6)*300,i-6-(wet ? 0 : 6)]);
  if (m.type === "windowlit/area_rain") return { ...base, frames:path.map(([t,d]) => [t,radar(p,m.z,d)]), move:[0,0] };
  return { ...base, latest, choice:"auto", covered:true, sure_minutes:30, failed_since:null,
    rain:path.map(([t,d]) => [t,Math.max(0,Math.min(3,Math.floor(4-Math.abs(d))))]) };
}
