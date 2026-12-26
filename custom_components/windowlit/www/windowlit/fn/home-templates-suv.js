/* Catalogue drawings: a large family car (SUV), drawn after photographs in car-template.js. The nose points to the left. */
import { carParts } from "./car-template.js";

export const drawings = () => ({ suvCar: (b, d, h) => carParts(b, d, h, { along: "x" }) });

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  suvCar: {"group":"Outdoor","m":[463,213,171],"f":["#4a4e55","#1f2023"],"modeKey":"floor","template":"suvCar","pal":{"chrome":"#c9cdd3","pane":"#28313d","tail":"#a81e28","lamp":"#f4f7ff","rim":"#b4b9c0"},"linking":"device_tracker"},
};
