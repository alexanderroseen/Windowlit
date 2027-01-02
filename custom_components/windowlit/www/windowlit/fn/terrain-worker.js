// Reads a file with heights away from the page, which can be drawn in all the while (terrain-file.js).
import { terrain } from "./terrain.js";
self.onmessage=async ({data:{file,options}})=>{
  try { self.postMessage({height:await terrain(file,options), survey:options.survey}); }
  catch(e) { self.postMessage({error:e.message||"format"}); }
};
