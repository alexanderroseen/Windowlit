// Scene storage is centred on the model. Drawer geometry and file furniture use the drawing origin.
import { planMode } from "./planbuild.js";
export function drawingItems(plan,stored) {
  const merged={...plan.items,...stored};
  if(!plan.wallList || !plan.room) return merged;
  const {dx,dz}=planMode(plan);
  for(const [id,q] of Object.entries(merged)) if(q?.m && Number.isFinite(q.x) && Number.isFinite(q.z)) {
    merged[id]={...q,x:q.x-dx,z:q.z-dz};
  }
  return merged;
}
