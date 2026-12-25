/* Catalogue: garden furniture, grills and decks. The drawings are in garden-templates.js. */
export { gardenTemplates as drawings } from "./garden-templates.js";

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  workBench: {"group":"Outdoor","m":[100.6,58.7,90],"f":["#b59a6a","#9aa0a6"],"modeKey":"floor","template":"workBench"},
  blockCounter: {"group":"Outdoor","m":[300,70,92],"f":["#a88b5a","#8e9094"],"modeKey":"floor","template":"blockCounter"},
  pizzaOven: {"group":"Outdoor","m":[90,90,195],"f":["#9c5a32","#b5b0a6"],"modeKey":"floor","template":"pizzaOven"},
  stoneGrill: {"group":"Outdoor","m":[110,65,203],"f":["#9a9690","#3a3a3a"],"modeKey":"floor","template":"stoneGrill"},
  paellaGrill: {"group":"Outdoor","m":[135,125,95],"f":["#8f9499","#2b2d31"],"modeKey":"floor","template":"paellaGrill"},
  foldingChair: {"group":"Outdoor","m":[55,60,90],"f":["#4a3426","#4a3426"],"modeKey":"floor","template":"foldingChair"},
  octagonTable: {"group":"Outdoor","m":[120,120,74],"f":["#5a4030","#3a2a20"],"modeKey":"floor","template":"octagonTable"},
  cantileverParasol: {"group":"Outdoor","m":[330,240,260],"f":["#8b8873","#2b2d31"],"modeKey":"floor","template":"cantileverParasol"},
  pizzaOven2: {"group":"Outdoor","m":[82,75,100],"f":["#c4c8cb","#2b2b2b"],"modeKey":"floor","template":"pizzaOven2"},
  stoneGrill2: {"group":"Outdoor","m":[120,70,208],"f":["#a39a94","#2f2f2f"],"modeKey":"floor","template":"stoneGrill2"},
  slatFence: {"group":"Outdoor","m":[180,4.5,180],"f":["#8d8982","#6e6a64"],"pal":{"bulb":"#fff3c4"},"modeKey":"floor","template":"slatFence"},
  gasGrill: {"group":"Outdoor","m":[175,62.5,117],"f":["#2e3033","#8f9499"],"modeKey":"floor","template":"gasGrill"},
  loungeSofa: {"group":"Outdoor","m":[152,76,76],"f":["#3a3b3e","#585a60"],"modeKey":"floor","template":"loungeSofa"},
  loungeArmchair: {"group":"Outdoor","m":[72,80,84],"f":["#3a3b3e","#585a60"],"modeKey":"floor","template":"loungeArmchair"},
  loungeTable: {"group":"Outdoor","m":[90,56,40],"f":["#3a3b3e","#9ec3d1"],"modeKey":"floor","template":"loungeTable"},
  plankDeck: {"group":"Outdoor","m":[300,200,35],"f":["#b88c60","#7d5d3c"],"modeKey":"floor","template":"plankDeck"},
  deckRail: {"group":"Outdoor","m":[200,8,95],"f":["#d9d2c3","#cfc7b6"],"modeKey":"floor","template":"deckRail"},
  deckStairs: {"group":"Outdoor","m":[120,40,42],"f":["#b88c60","#7d5d3c"],"modeKey":"floor","template":"deckStairs"},
  plinthTrim: {"group":"Outdoor","m":[200,6,20],"f":["#8f8f8c","#a5a5a1"],"modeKey":"floor","template":"plinthTrim"},
  playhouse: {"group":"Outdoor","m":[180,112,169],"f":["#b5452f","#3a3a3a"],"modeKey":"floor","template":"playhouse","pal":{"door":"#3a6ba6","roof":"#333436","deck":"#3b2e28","fan":"#a9a59b"}},
  swing: {"group":"Outdoor","m":[240,253,220],"f":["#c0392b","#a57f55"],"modeKey":"floor","template":"swing","pal":{"baby":"#2f7fd6","foot":"#b8a88a","rope":"#c9bb9e"}},
  trampoline: {"group":"Outdoor","m":[305,305,256],"f":["#2b2d31","#2f6fb0"],"modeKey":"floor","template":"trampoline"},
};
