import { t, loc } from "./lang.js";

export const CRITERION = { "clear-night": "Clear night", cloudy: "Overcast", exceptional: "Unusual weather", fog: "Fog", hail: "Hail", lightning: "Thunder", "lightning-rainy": "Thunder and rain",
  partlycloudy: "Partly cloudy", pouring: "Downpour", rainy: "Rain", snowy: "Snowfall", "snowy-rainy": "Sleet", sunny: "Sun", windy: "Windy", "windy-variant": "Windy and cloudy" };

export const weatherName = (h, state) => (CRITERION[state] ? t(h, CRITERION[state]).toLocaleLowerCase(loc(h)) : state);
