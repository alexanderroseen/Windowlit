// Loaded with the catalogue or an import review. Suggestions never write to the saved plan.
import { usableAreas, crosses } from "./furnish-areas.js";
import { roomToMove } from "./room-to-move.js";
import { useByName } from "./room-use.js";
import { say } from "./lang.js";
import { straightPlan } from "./round-wall.js";

const sets = {
  living: ["sofa", "armchair"], bedroom: ["bed", "wardrobe"],
  kitchen: ["kitchenRow", "fridge"], office: ["desk", "bookcase"],
  bath: ["washbasin", "toilet"], hall: ["hallBench"], laundry: ["washer", "dryer"]
};

/** use: what the icon of the area says, for a room whose name says nothing. */
export function roomChoices(room, types, use) {
  use = (room?.nameLabel && useByName(room.nameLabel)) || use;
  return (sets[use] || []).filter(id => types[id]?.shelf);
}

/** The nearest room on the same floor that a thing belongs in, when it does not belong in the room it would land in: a sofa is not put in a bathroom. null: it may stay. of: what a room is, when more than its name is known. */
export function betterRoom(type, rooms, from, of = (r) => r.nameLabel && useByName(r.nameLabel)) {
  const uses = Object.keys(sets).filter(k => sets[k].includes(type)), fits = r => uses.includes(of(r)); if (!uses.length || !from || fits(from)) return null;
  const mid = r => [(r.box[0]+r.box[2])/2, (r.box[1]+r.box[3])/2], [x,z] = mid(from), far = r => Math.hypot(mid(r)[0]-x, mid(r)[1]-z);
  return rooms.filter(r => r.box && (r.storey || 0) === (from.storey || 0) && fits(r)).sort((a,b) => far(a)-far(b))[0] || null;
}

function guess({width,depth}) {
  const area = width*depth;
  if (Math.min(width, depth) < 1.8) return say("Hall");
  if (area < 6) return say("Bathroom");
  if (area < 9) return say("Office");
  if (area < 12) return say("Kitchen");
  return area < 18 ? say("Bedroom") : say("Living room");
}

const round = v => Math.round(v*100)/100;
function place(areas, room, plan, types, ids, earlier) {
  plan = straightPlan(plan); const storey = room.storey || 0, avoid = [], placed = [];
  for (const w of plan.wallList) {
    if ((w.storey || 0) !== storey) continue;
    const [x,z] = w.a, dx = w.b[0]-x, dz = w.b[1]-z, len = Math.hypot(dx,dz);

    for (const o of plan.openings) if (o.wall === w.id && len) {
      const px = x+dx*o.pos/len, pz = z+dz*o.pos/len, wide = o.width || .9;
      // a door needs the floor it opens over, a window only that nothing stands right in front of it
      const door = o.type !== "window" && o.type !== "windowPane", along = door ? wide+.25 : wide/2+.1, deep = door ? wide+.25 : .5;
      const ux = Math.abs(dx/len), uz = Math.abs(dz/len), rx = ux*along+uz*deep, rz = uz*along+ux*deep;
      avoid.push([px-rx,pz-rz,px+rx,pz+rz]);
    }
  }
  const walls = plan.wallList.filter(w => (w.storey || 0) === storey);
  const existing = [...(plan.furniture || []), ...earlier];
  for (const f of existing) {
    if ((f.storey || 0) !== storey || !f.m) continue;
    const angle=(f.aimDir || 0)*Math.PI/180, c=Math.abs(Math.cos(angle)), s=Math.abs(Math.sin(angle));
    const dx=(c*f.m[0]+s*f.m[1])/200, dz=(s*f.m[0]+c*f.m[1])/200;
    avoid.push([f.x-dx,f.z-dz,f.x+dx,f.z+dz]);
  }
  for (const id of ids) {
    const m = types[id].m.slice();
    if (m[2]/100 > (room.leans ? Math.min(...room.vault.flatMap((v) => v.y)) - (room.y || 0) : room.ceilHeight || plan.ceilHeight || 2.4)) continue;   // it has to stand under the low side too
    search: for (const box of areas) for (const aimDir of [0,180,90,270]) {
      const turned = aimDir%180, w = m[turned ? 1 : 0]/200, d = m[turned ? 0 : 1]/200;
      if (2*w+.5 > box.width || 2*d+.5 > box.depth || (turned ? box.width-2*w : box.depth-2*d) < 1.15) continue;
      const trial = [0,.25,-.25];
      for (const shift of trial) {
        const x = round(box.x+(turned ? aimDir===90 ? w+.25 : box.width-w-.25 : box.width/2+shift*(box.width-2*w-.5)));
        const z = round(box.z+(turned ? box.depth/2+shift*(box.depth-2*d-.5) : aimDir===0 ? d+.25 : box.depth-d-.25));
        if (avoid.some(([a,b,c,e]) => x+w>a && x-w<c && z+d>b && z-d<e)) continue;
        if (walls.some(wall=>crosses(wall,x,z,w,d))) continue;
        const item = {type:id, name:"", x,z,storey,aimDir,m};
        if (plan.openings.length) {
          const warnings = roomToMove({...plan, furniture:[...existing,...placed,item]},types);
          if (warnings.some(q=>q.item===item || q.kind==="passage" && q.room===room)) continue;
        }
        avoid.push([x-w-.75,z-d-.75,x+w+.75,z+d+.75]);
        placed.push(item);
        break search;
      }
    }
  }
  return placed;
}

export function propose(plan, types) {
  const furniture = [], rows = [];
  const room = plan.room.map((r,i) => {
    if (r.type === "balcony" || r.p.length < 4 || r.area_id && !r.nameLabel) return r;
    const areas = usableAreas(r.p), box = areas[0];
    if (!box) return r;
    // A guessed name must never connect an area or its devices by name.
    const next = r.nameLabel ? r : {...r, nameLabel:guess(box), noArea:true};
    const ids = roomChoices(next,types);
    const items = place(areas, r, plan, types, ids, furniture);
    if (!items.length) {
      rows.push([i+1,next.nameLabel,ids.length ? say("No piece fits while keeping the walls, openings and walkways clear.") : say("There are no furniture suggestions for this room type.")]);
    } else rows.push([i+1,next.nameLabel,...items.map(q => say(types[q.type].nameLabel))]);
    furniture.push(...items);
    return next;
  });
  return {plan:{...plan,room}, furniture, rows};
}
