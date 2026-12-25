/* Catalogue: gym machines and other models in furniture-templates.js. */
export { furnitureTemplates as drawings } from "./furniture-templates.js";

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  powerRack: {"group":"Fitness","m":[220,135,230],"f":["#2a2b30","#8f9499"],"modeKey":"floor","template":"powerRack"},
  weightBench: {"group":"Fitness","m":[126,50,41],"f":["#1c1d20","#8f9499"],"modeKey":"floor","template":"weightBench"},
  legPress: {"group":"Fitness","m":[107,85,97],"f":["#2a2b30","#8f9499"],"modeKey":"floor","template":"legPress"},
  treadmill: {"group":"Fitness","m":[184,87,145],"f":["#2a2b30","#8f9499"],"modeKey":"floor","template":"treadmill"},
  dumbbellRack: {"group":"Fitness","m":[73,50,74],"f":["#50525b","#2a2b30"],"modeKey":"floor","template":"dumbbellRack"},
  gymRings: {"group":"Fitness","m":[61,26,200],"f":["#c9a85c","#2a2b30"],"modeKey":"floor","template":"gymRings"},
  carModel: {"linking":"device_tracker","group":"Outdoor","m":[463,213,171],"f":["#f3f5f9","#26303f"],"modeKey":"floor","template":"carModel","pal":{"chrome":"#c9cdd3","pane":"#28313d","tail":"#a81e28","lamp":"#f4f7ff","rim":"#b4b9c0"}},
  logRack: {"group":"Furniture","m":[34,34,110],"f":["#8a5a2b","#2b2d31"],"modeKey":"floor","template":"logRack"},
  framedSofa: {"group":"Outdoor","m":[200,78,80],"f":["#4d4e52","#e9dfcc"],"modeKey":"floor","template":"framedSofa"},
  spaPump: {"group":"Outdoor","m":[44.5,23.5,30.5],"f":["#8f99a8","#50525b"],"modeKey":"floor","template":"spaPump"},
  cookerHood: {"group":"Furniture","m":[120,60,93],"f":["#6b7078","#6b7078"],"modeKey":"roof","linking":["fan","switch","binary_sensor","sensor"],"upDrawn":0,"template":"cookerHood"},
  roundTub: {"group":"Outdoor","m":[180,180,66],"f":["#8f99a8","#717a89"],"modeKey":"floor","template":"roundTub","linking":["climate","water_heater"]},
  plateStack: {"group":"Fitness","m":[61,61,101],"f":["#50525b","#2a2b30"],"modeKey":"floor","template":"plateStack"},
  liftPlatform: {"group":"Fitness","m":[254,254,5],"f":["#b88c60","#2a2b30"],"modeKey":"floor","template":"liftPlatform"},
  islandFull: {"group":"Kitchen","m":[150,90,91],"f":["#fdfbf6","#4d4e52"],"modeKey":"floor","template":"islandFull"},
};
