/* Catalogue: garden furniture, grills and decks. The drawings are in garden-templates.js. */
export { gardenTemplates as drawings } from "./garden-templates.js";

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = Object.fromEntries([
  ["workBench",[100.6,58.7,90],["#b59a6a","#9aa0a6"]],
  ["blockCounter",[300,70,92],["#a88b5a","#8e9094"]],
  ["pizzaOven",[90,90,195],["#9c5a32","#b5b0a6"]],
  ["stoneGrill",[110,65,203],["#9a9690","#3a3a3a"]],
  ["paellaGrill",[135,125,95],["#8f9499","#2b2d31"]],
  ["foldingChair",[55,60,90],["#4a3426","#4a3426"]],
  ["octagonTable",[120,120,74],["#5a4030","#3a2a20"]],
  ["cantileverParasol",[330,240,260],["#8b8873","#2b2d31"]],
  ["pizzaOven2",[82,75,100],["#c4c8cb","#2b2b2b"]],
  ["stoneGrill2",[120,70,208],["#a39a94","#2f2f2f"]],
  ["slatFence",{"group":"Outdoor","m":[180,4.5,180],"f":["#8d8982","#6e6a64"],"pal":{"bulb":"#fff3c4"},"modeKey":"floor","template":"slatFence"}],
  ["gasGrill",[175,62.5,117],["#2e3033","#8f9499"]],
  ["loungeSofa",[152,76,76],["#3a3b3e","#585a60"]],
  ["loungeArmchair",[72,80,84],["#3a3b3e","#585a60"]],
  ["loungeTable",[90,56,40],["#3a3b3e","#9ec3d1"]],
  ["plankDeck",[300,200,35],["#b88c60","#7d5d3c"]],
  ["deckRail",[200,8,95],["#d9d2c3","#cfc7b6"]],
  ["deckStairs",[120,40,42],["#b88c60","#7d5d3c"]],
  ["plinthTrim",[200,6,20],["#8f8f8c","#a5a5a1"]],
  ["playhouse",[180,112,169],["#b5452f","#3a3a3a"],{},{"pal":{"door":"#3a6ba6","roof":"#333436","deck":"#3b2e28","fan":"#a9a59b"}}],
  ["swing",[240,253,220],["#c0392b","#a57f55"],{},{"pal":{"baby":"#2f7fd6","foot":"#b8a88a","rope":"#c9bb9e"}}],
  ["trampoline",[305,305,256],["#2b2d31","#2f6fb0"]],
].map(([template, m, f, before, after]) => [template, f ? { group: "Outdoor", m, f, modeKey: "floor", ...before, template, ...after } : m]));
