// Standalone until the Height tool patch is applied.
import { say } from "./lang.js";
const messages={format:"Check the file. Use ASC, XYZ, CSV or GeoTIFF.",units:"Use metres for coordinates and heights.",tiff:"Use an uncompressed, single-band GeoTIFF with north up and strips.",location:"Check the plot, origin and file coverage.",range:"The terrain exceeds the height range of ±10 m."};
export async function importHeights(drawer,input) {
  const file=input.files[0], plan=drawer.plan;
  if(!file || !plan || input.disabled) return;
  const panel=input.closest("details"), number=name=>panel.querySelector('[name="'+name+'"]').valueAsNumber;
  const options={plot:plan.plot?.p,east:number("east"),north:number("north"),angle:plan.north||0,
    house:plan.room.filter(r=>!r.storey && r.type!=="balcony").map(r=>r.p),
    level:[...plan.deck,...plan.mark.filter(q=>q.sort==="asphalt"||q.sort==="gravel")].map(q=>q.p)};
  const before=JSON.stringify(drawer.drawingPart(plan));
  input.disabled=true;panel.setAttribute("aria-busy","true");
  let worker;
  try {
    worker=new Worker(new URL("./terrain-worker.js",import.meta.url),{type:"module"});
    const result=await new Promise((resolve,reject)=>{
      worker.onmessage=e=>resolve(e.data);worker.onerror=reject;worker.onmessageerror=reject;
      worker.postMessage({file,options});
    });
    if(!input.isConnected || plan!==drawer.plan || before!==JSON.stringify(drawer.drawingPart(plan))) return;
    if(result.error) return drawer.notify(say(messages[result.error]||messages.format),true);
    drawer.before();plan.height=result.height;drawer.after(say("Heights imported. Check the level at the house."));drawer.drawSide();
  } catch { drawer.notify(say(messages.format),true); }
  finally { worker?.terminate();input.value="";input.disabled=false;panel.removeAttribute("aria-busy"); }
}
