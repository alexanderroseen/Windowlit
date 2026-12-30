// Axis-aligned rectangles in a drawing, in metres. In each horizontal band
// the sides are linear. Intersect their spans at both ends, including holes
// between the arms of a concave room. Never bridge two disjoint spans.
function band(p, low, high) {
  const mid = (low+high)/2, cuts = [];
  for (let i=0; i<p.length; i++) {
    const [x,z] = p[i], [u,v] = p[(i+1)%p.length];
    if ((z>mid) === (v>mid)) continue;
    const at = h => x+(h-z)*(u-x)/(v-z);
    cuts.push([at(mid),at(low),at(high)]);
  }
  cuts.sort((a,b)=>a[0]-b[0]);
  const spans = [];
  for (let i=1; i<cuts.length; i+=2) {
    const a=cuts[i-1], b=cuts[i];
    const left=Math.max(a[1],a[2]), right=Math.min(b[1],b[2]);
    if (right>left) spans.push([left,right]);
  }
  return spans;
}

export function usableAreas(p) {
  if (!p || p.length<4) return [];
  const levels = new Set(p.map(v=>v[1]));
  for (let i=0;i<p.length;i++) {
    const [x,z]=p[i], [u,v]=p[(i+1)%p.length];
    if (x===u || z===v) continue;
    // Sloping sides may have their optimum between two vertices.
    const steps=Math.min(24,Math.ceil(Math.abs(z-v)/.2));
    for (let j=1;j<steps;j++) levels.add(z+(v-z)*j/steps);
  }
  const zs=[...levels].sort((a,b)=>a-b);
  const bands=zs.slice(1).map((z,j)=>band(p,zs[j],z));
  const result=[];
  // Long rounded walls still need every band checked for containment.
  // Limit only the number of starting heights we try.
  const stride=Math.ceil(bands.length/96);
  for (let i=0;i<bands.length;i+=stride) {
    let spans=bands[i];
    for (let j=i;j<bands.length && spans.length;j++) {
      if (j>i) spans=spans.flatMap(([l,r])=>bands[j]
        .map(([a,b])=>[Math.max(a,l),Math.min(b,r)]).filter(([a,b])=>b>a));
      for (const [x,x1] of spans) {
        const covers=([l,r])=>l<=x && r>=x1;
        if (bands[i-1]?.some(covers) || bands[j+1]?.some(covers)) continue;
        const width=x1-x, depth=zs[j+1]-zs[i];
        result.push({x,z:zs[i],width,depth,area:width*depth});
      }
    }
  }
  return result.sort((a,b)=>b.area-a.area);
}

// Segment against a padded footprint. A diagonal wall does not occupy
// every point in the rectangle between its ends.
export function crosses(wall, x,z,w,d) {
  const pad=(wall.t||.2)/2+.05;
  let from=0,to=1;
  for (let i=0;i<2;i++) {
    const a=wall.a[i], delta=wall.b[i]-a, centre=i?z:x, r=(i?d:w)+pad;
    if (!delta) { if (Math.abs(a-centre)>=r-1e-8) return false; continue; }
    const l=(centre-r-a)/delta, h=(centre+r-a)/delta;
    from=Math.max(from,Math.min(l,h)); to=Math.min(to,Math.max(l,h));
  }
  return from<to-1e-8;
}
