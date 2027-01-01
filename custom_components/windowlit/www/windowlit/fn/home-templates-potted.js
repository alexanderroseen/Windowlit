/* Catalogue: plants in pots. The drawings are in potted-plants.js, so that a home with one of them does not fetch the garden. */
export { pottedTemplates as drawings } from "./potted-plants.js";

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  monstera: {"group":"Other","linking":["plant","sensor"],"m":[85,93,178],"f":["#3f8a4a","#b9b2a4"],"pal":{"trunk":"#3d5a35","soil":"#3f3228","pole":"#7a5a3c","vein":"#8fb56e"},"modeKey":"floor","template":"monstera"},
  palm: {"group":"Other","linking":["plant","sensor"],"m":[144,116,155],"f":["#4f8f4c","#b9b2a4"],"pal":{"trunk":"#6b4f36","soil":"#3f3228"},"modeKey":"floor","template":"palm"},
  yucca: {"group":"Other","linking":["plant","sensor"],"m":[102,103,176],"f":["#4f8f4c","#b9b2a4"],"pal":{"trunk":"#7a6244","soil":"#3f3228"},"modeKey":"floor","template":"yucca"},
  strelitzia: {"group":"Other","linking":["plant","sensor"],"m":[133,103,190],"f":["#5f9a4c","#b9b2a4"],"pal":{"trunk":"#4a6a3a","soil":"#3f3228","stand":"#26282b","vein":"#b9cc82"},"modeKey":"floor","template":"strelitzia"},
  alocasia: {"group":"Other","linking":["plant","sensor"],"m":[133,130,155],"f":["#4f8f4c","#b9b2a4"],"pal":{"trunk":"#5a7a45","soil":"#3f3228","stand":"#26282b","vein":"#a9c78a"},"modeKey":"floor","template":"alocasia"},
  fern: {"group":"Other","linking":["plant","sensor"],"m":[60,60,70],"f":["#4f8a3c","#b9b2a4"],"pal":{"soil":"#3f3228"},"modeKey":"floor","template":"fern"},
  snakePlant: {"group":"Other","linking":["plant","sensor"],"m":[28,28,65],"f":["#4a7347","#e4e0d6"],"pal":{"edge":"#d3cc78","soil":"#3f3228"},"modeKey":"surface","template":"snakePlant"},
  zzPlant: {"group":"Other","linking":["plant","sensor"],"m":[65,65,70],"f":["#3a6b34","#4a4d50"],"pal":{"trunk":"#5d8a48","soil":"#3f3228"},"modeKey":"surface","template":"zzPlant"},
  mothOrchid: {"group":"Other","linking":["plant","sensor"],"m":[46,30,56],"f":["#f6f2f4","#e9e6df"],"pal":{"leaf":"#3f7040","cane":"#5d7a42","lip":"#c9458a","soil":"#6b4a33"},"modeKey":"surface","template":"mothOrchid"},
  pelargonium: {"group":"Other","linking":["plant","sensor"],"m":[38,38,45],"f":["#d8433c","#b5674a"],"pal":{"leaf":"#5a8f45","zone":"#3d5f38","cane":"#6f8f4e","soil":"#3f3228"},"modeKey":"surface","template":"pelargonium"},
  fiddleLeafFig: {"group":"Other","linking":["plant","sensor"],"m":[75,75,150],"f":["#4a7d3c","#dedad0"],"pal":{"trunk":"#6b5540","vein":"#a9c47c","soil":"#3f3228"},"modeKey":"floor","template":"fiddleLeafFig"},
  peaceLily: {"group":"Other","linking":["plant","sensor"],"m":[60,60,65],"f":["#2f6338","#f0eee8"],"pal":{"cane":"#4d7f45","sail":"#f7f7ee","cream":"#e8dfa8","soil":"#3f3228"},"modeKey":"surface","template":"peaceLily"},
  goldenPothos: {"group":"Other","linking":["plant","sensor"],"m":[40,40,115],"f":["#5c9a45","#efece4"],"pal":{"vein":"#d9d873","cane":"#7a9a50","cord":"#c9b48c","soil":"#3f3228"},"modeKey":"roof","template":"goldenPothos"},
  spiderPlant: {"group":"Other","linking":["plant","sensor"],"m":[58,58,34],"f":["#5f9a48","#e6e1d6"],"pal":{"vein":"#eef0cf","cane":"#cdd08a","soil":"#3f3228"},"modeKey":"surface","template":"spiderPlant"},
  umbrellaTree: {"group":"Other","linking":["plant","sensor"],"m":[45,45,90],"f":["#3f7a3c","#8d9194"],"pal":{"trunk":"#7a6a50","cane":"#7f9a58","soil":"#3f3228"},"modeKey":"surface","template":"umbrellaTree"},
  ponytailPalm: {"group":"Other","linking":["plant","sensor"],"m":[75,75,80],"f":["#5f8f45","#c9beab"],"pal":{"trunk":"#8a7358","soil":"#3f3228"},"modeKey":"surface","template":"ponytailPalm"},
  aloeVera: {"group":"Other","linking":["plant","sensor"],"m":[38,38,42],"f":["#7fa677","#b5674a"],"pal":{"edge":"#e6ebc9","soil":"#3f3228"},"modeKey":"surface","template":"aloeVera"},
  columnCactus: {"group":"Other","linking":["plant","sensor"],"m":[18,14,50],"f":["#4f7f5a","#b5674a"],"pal":{"spine":"#d9c79a","soil":"#8a7a66"},"modeKey":"surface","template":"columnCactus"},
  poinsettia: {"group":"Other","linking":["plant","sensor"],"m":[36,36,36],"f":["#c4262e","#e9e4da"],"pal":{"leaf":"#2f6b38","cane":"#5d7a42","yellow":"#e8c84a","soil":"#3f3228"},"modeKey":"surface","template":"poinsettia"},
  hyacinth: {"group":"Other","linking":["plant","sensor"],"m":[16,16,30],"f":["#5b6fc0","#eceae4"],"pal":{"bulb":"#8a5a6e","cane":"#7fa65a","leaf":"#5f9a48","soil":"#3f3228"},"modeKey":"surface","template":"hyacinth"},
  amaryllis: {"group":"Other","linking":["plant","sensor"],"m":[40,40,60],"f":["#c8202c","#e9e6df"],"pal":{"bulb":"#a9794e","cane":"#7fa65a","leaf":"#4f8a45","yellow":"#ecd36a","soil":"#3f3228"},"modeKey":"surface","template":"amaryllis"},
  dragonTree: {"group":"Other","linking":["plant","sensor"],"m":[70,70,150],"f":["#4f7a42","#dedad0"],"pal":{"edge":"#8c3a48","soil":"#3f3228","trunk":"#8a7a62"},"modeKey":"floor","template":"dragonTree"},
  rubberPlant: {"group":"Other","linking":["plant","sensor"],"m":[75,75,150],"f":["#2f5a36","#dedad0"],"pal":{"sheath":"#b0483a","soil":"#3f3228","trunk":"#6b5540","vein":"#8fae72"},"modeKey":"floor","template":"rubberPlant"},
};
