/* Catalogue: gym machines and other models in furniture-templates.js. */
export { furnitureTemplates as drawings } from "./furniture-templates.js";

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = Object.fromEntries([
  ["powerRack",[220,135,230],["#2a2b30","#8f9499"]],
  ["weightBench",[126,50,41],["#1c1d20","#8f9499"]],
  ["legPress",[107,85,97],["#2a2b30","#8f9499"]],
  ["treadmill",[184,87,145],["#2a2b30","#8f9499"]],
  ["dumbbellRack",[73,50,74],["#50525b","#2a2b30"]],
  ["gymRings",[61,26,200],["#c9a85c","#2a2b30"]],
  ["carModel",{"linking":"device_tracker","group":"Outdoor","m":[463,213,171],"f":["#f3f5f9","#26303f"],"modeKey":"floor","template":"carModel","pal":{"chrome":"#c9cdd3","pane":"#28313d","tail":"#a81e28","lamp":"#f4f7ff","rim":"#b4b9c0"}}],
  ["logRack",[34,34,110],["#8a5a2b","#2b2d31"],{"group":"Furniture"}],
  ["framedSofa",[200,78,80],["#4d4e52","#e9dfcc"],{"group":"Outdoor"}],
  ["spaPump",[44.5,23.5,30.5],["#8f99a8","#50525b"],{"group":"Outdoor"}],
  ["cookerHood",[120,60,93],["#6b7078","#6b7078"],{"linking":["fan","switch","binary_sensor","sensor"],"upDrawn":0,"group":"Furniture","modeKey":"roof"}],
  ["roundTub",[180,180,66],["#8f99a8","#717a89"],{"group":"Outdoor"},{"pal":{"water":"#8ecbe6"},"linking":["climate","water_heater","lock","binary_sensor"]}],
  ["plateStack",[61,61,101],["#50525b","#2a2b30"]],
  ["liftPlatform",[254,254,5],["#b88c60","#2a2b30"]],
  ["islandFull",[150,90,91],["#fdfbf6","#4d4e52"],{"group":"Kitchen"}],
].map(([template, m, f, before, after]) => [template, f ? { group: "Fitness", m, f, modeKey: "floor", ...before, template, ...after } : m]));
