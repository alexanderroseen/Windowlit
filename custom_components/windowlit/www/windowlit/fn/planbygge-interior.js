import { stairs } from "./planbygge-stairs.js";
export { fitRoom } from "./planbygge-stairs.js";

export function interior({ drawer: box, cyl, beam, ring }) {
  function fronts(w, d, h, count, bottom = 0, rows = 1) {
    const parts = [], dx = w / count, dy = (h - bottom) / rows;
    for (let i = 0; i < count; i++) for (let j = 0; j < rows; j++) {
      const x = (i + .5) * dx - w / 2, y = bottom + j * dy;
      const move = !i && j === rows - 1 ? "left" : undefined;   // the first door is the one that opens, the upper one when there are two
      parts.push({ ...box(x, y + .004, d / 2 - .027, dx - .008, dy - .008, .018), move },
        { ...box(x, y + dy * .83, d / 2 - .009, dx * .38, .014, .018, "b"), move });
    }
    return parts;
  }
  function unit(w, d, h, count = 1, rows = 1) {
    const plinth = Math.min(.09, h * .15);
    return [box(0, 0, 0, w * .94, plinth, d * .83, "b"),
      box(0, plinth, -.018, w, h - plinth, d - .036), ...fronts(w, d, h, count, plinth, rows)];
  }

  function rim(w, d, y, h, t, color) {
    return [-1, 1].flatMap(s => [box(0, y, s * (d - t) / 2, w, h, t, color),
      box(s * (w - t) / 2, y, 0, t, h, d - 2 * t, color)]);
  }
  function basin(w, d, h) {
    const depth = h * .15, t = Math.min(w, d) * .14;
    return [...unit(w, d, h - depth), ...rim(w, d, h - depth, depth, t, "b"),
      box(0, h - depth, 0, w - 2 * t, .012, d - 2 * t, "b"),
      cyl(0, h - depth + .012, 0, .025, .025, .006)];
  }
  function laundry(w,d,h) {
    const r = Math.min(w,h)*.31;
    const door = { ...ring(0,0,0,r,.032,.026,"b",32), move: "left" };
    for (let j=0;j<door.p.length;j+=3) {
      const z=door.p[j+1];
      door.p[j+1]=h*.43-door.p[j+2];
      door.p[j+2]=d/2-.026+z;
    }
    return [box(0,0,-.013,w,h,d-.026), door,
      box(0,h*.82,d/2-.02,w*.91,h*.135,.012,"b"),
      box(w*.21,h*.85,d/2-.01,w*.24,h*.065,.01),
      box(-w*.32,h*.85,d/2-.01,w*.16,h*.065,.01)];
  }
  function fabric(w,d,h,open) {
    const span = open ? .18 : .5, n = open ? 6 : 12;
    const out = [box(0,h-.03,0,w,.03,.03,"b")];
    for (const sign of [-1,1]) for (let i=0;i<n;i++) {
      const width = w*span/n;
      out.push(box(sign*(w/2-width*(i+.5)),0,(i%2 ? 1 : -1)*d*.15,width,h-.03,d*.6));
    }
    return out;
  }
  return {
    ...stairs(box,beam),
    laundry,
    toilet(w,d,h) {
      const r=Math.min(w*.5,d*.32), z=d*.5-r, seat=h*.53;
      return [box(0,0,-d*.28,w*.74,seat,d*.44),box(0,seat,-d*.35,w,h-seat,d*.3),
        cyl(0,0,z,r*.6,r,seat-.04,"a",28), ring(0,seat-.04,z,r,.04,.04,"a",28),
        cyl(0,seat-.039,z,r-.04,r-.04,.006,"b",28),
        box(0,h*.8,-d*.19,w*.24,.03,d*.02,"b")];
    },
    curtain: (w,d,h,ceiling,lift,open=false) => fabric(w,d,h,open),
    openCurtain: (w,d,h,ceiling,lift,open=true) => fabric(w,d,h,open),
    singleWardrobe: (w,d,h) => unit(w,d,h),
    doubleWardrobe: (w,d,h) => unit(w,d,h,2),
    tripleWardrobe: (w,d,h) => unit(w,d,h,3),
    slidingWardrobe(w,d,h) {
      return [box(0,0,-.035,w,h,d-.07),
        ...[-1,1].flatMap(s => [box(s*w*.24,0,d/2-.039+s*.012,w*.52,h,.02),
          box(s*w*.44,h*.33,d/2-.022+s*.012,.018,h*.34,.014,"b")].map(p => s > 0 ? { ...p, move: "slide" } : p))];
    },
    tallChest: (w,d,h) => unit(w,d,h,1,6),
    wideChest: (w,d,h) => unit(w,d,h,2,3),
    fireplace(w,d,h,ceiling) {
      const r = Math.min(w,d)*.15;
      return [box(0,0,0,w*.7,h*.17,d*.72,"b"),box(0,h*.17,-.015,w,h*.83,d-.03),
        box(0,h*.31,d/2-.02,w*.76,h*.55,.02,"b"),box(0,h*.34,d/2-.009,w*.65,h*.48,.01),
        ...(ceiling > h ? [cyl(0,h,-d*.13,r,r,ceiling-h,"b")] : [])];
    },
    washbasin: basin,
    bathtub(w,d,h) {
      const t = Math.min(w,d)*.09;
      return [...rim(w,d,0,h,t,"a"), box(0,0,0,w-2*t,h*.55,d-2*t,"b"),
        cyl(w*.34,h*.55,0,.03,.03,.008)];
    },
    showerScreen(w,d,h) {
      return [box(0,.025,0,w-.04,h-.05,d*.25,"glass"),box(0,0,0,w,.025,d),
        box(0,h-.025,0,w,.025,d,"b"), ...[-1,1].map(s=>box(s*(w-.02)/2,.025,0,.02,h-.05,d,"b"))];
    },
    shower(w,d,h) {
      return [box(0,0,0,w,.035,d,"b"),cyl(0,.035,0,.05,.05,.006),
        box((w-.02)/2,.035,0,.012,h-.06,d,"glass"),
        box(w*.2,.035,(d-.02)/2,w*.6,h-.06,.012,"glass"),
        box((w-.02)/2,h-.025,0,.02,.025,d),box(w*.2,h-.025,(d-.02)/2,w*.6,.025,.02),
        box(0,.035,-d*.46,.025,h*.92,.025),cyl(0,h*.93,-d*.35,.105,.105,.025,"b"),
        box(0,h*.94,-d*.405,.022,.02,d*.11)];
    },
    laundryCounter(w,d,h) {
      return [box(0,h-.04,0,w,.04,d,"b"),box(0,0,-d*.47,w,h-.04,.035),
        ...[-1,1].map(s=>box(s*(w-.03)/2,0,0,.03,h-.04,d))];
    },
    baseCabinet: (w,d,h) => [...unit(w,d,h-.035,1,3),box(0,h-.035,0,w,.035,d,"b")],
    wallCabinet: (w,d,h) => [box(0,0,-.018,w,h,d-.036), ...fronts(w,d,h,w > .65 ? 2 : 1)],
    worktop: (w,d,h) => [box(0,0,-.005,w,h,d-.01),box(0,0,(d-.01)/2,w,h,.01,"b")],
    kitchenIsland: (w,d,h) => [...unit(w*.94,d*.82,h-.04,Math.max(2,Math.round(w/.6)),2),box(0,h-.04,0,w,.04,d,"b")],
    sinkUnit: basin,
    fridge: (w,d,h) => [box(0,0,-.018,w,h,d-.036),...fronts(w,d,h,1,0,2)],
    stove(w,d,h) {
      const r = Math.min(w,d)*.15;
      return [box(0,0,-.02,w,h-.012,d-.04),box(0,h-.012,0,w,.006,d,"b"),
        ...[box(0,h*.14,d/2-.03,w*.86,h*.54,.02,"b"),box(0,h*.71,d/2-.02,w*.75,.025,.04,"b")].map(p => ({ ...p, move: "down" })),
        ...[-1,1].flatMap(s => [-1,1].map(t => ring(s*w*.23,h-.006,t*d*.23,r,.008,.006,"a",24)))];
    },
  };
}
