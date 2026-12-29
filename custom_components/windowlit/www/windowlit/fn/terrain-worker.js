// Standalone until the Height tool patch is applied.
import { terrain } from "./terrain.js";
self.onmessage=async ({data:{file,options}})=>{
  try { self.postMessage({height:await terrain(file,options)}); }
  catch(e) { self.postMessage({error:e.message||"format"}); }
};
