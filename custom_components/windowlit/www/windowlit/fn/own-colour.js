// OKLab matrices and sRGB transfer functions from Björn Ottosson,
// https://bottosson.github.io/posts/oklab/ (2021 matrices).
const linear = (v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const rgb = (hex) => [1, 3, 5].map(i => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
const luminance = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
function lab([r, g, b]) {
  const l = Math.cbrt(.4122214708*r + .5363325363*g + .0514459929*b);
  const m = Math.cbrt(.2119034982*r + .6806995451*g + .1073969566*b);
  const s = Math.cbrt(.0883024619*r + .2817188376*g + .6299787005*b);
  return [.2104542553*l + .793617785*m - .0040720468*s,
    1.9779984951*l - 2.428592205*m + .4505937099*s,
    .0259040371*l + .7827717662*m - .808675766*s];
}
function hex(L, C, h) {
  const a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + .3963377774*a + .2158037573*b) ** 3;
  const m = (L - .1055613458*a - .0638541728*b) ** 3;
  const s = (L - .0894841775*a - 1.291485548*b) ** 3;
  const channels = [4.0767416621*l - 3.3077115913*m + .2309699292*s,
    -1.2684380046*l + 2.6097574011*m - .3413193965*s,
    -.0041960863*l - .7034186147*m + 1.707614701*s];
  return "#" + channels.map(v => {
    const x = v <= .0031308 ? 12.92*v : 1.055*v**(1/2.4) - .055;
    return Math.round(255 * Math.max(0, Math.min(1, x))).toString(16).padStart(2, "0");
  }).join("");
}
const delta = ([L, a, b], [l, x, y]) => Math.hypot(L-l, a-x, b-y);
const signals = {
  dark: { lit: "#f5b545", alert: "#ff8a75", ok: "#7ccf93" },
  light: { lit: "#9a5b00", alert: "#b3361a", ok: "#1e6e3c" }
};

// Return two theme rows and the actual ΔE OK of each printed main colour
// from the input (0 means unchanged, black to white is approximately 1).
export function ownColour(value) {
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) throw new TypeError("Expected #rrggbb");
  const source = lab(rgb(value)), [, a, b] = source;
  const C = Math.hypot(a, b), h = Math.atan2(b, a);
  const tint = lightness => hex(lightness, Math.min(.016, C * .16), h);
  const distance = {};
  function row(mode) {
    const dark = mode === "dark";
    const [bg, card, inset, chosen, line, edge, text, dim] = (dark
      ? [.18, .225, .265, .33, .31, .62, .95, .74]
      : [.94, .99, .965, .88, .89, .525, .22, .45]).map(tint);
    const avoid = Object.values(signals[mode]).map(v => lab(rgb(v)));
    const surface = (dark ? Math.max : Math.min)(...[bg, card, inset].map(v => luminance(rgb(v))));
    let main, ink, best = Infinity;
    function consider(candidate) {
      if (candidate === text || candidate === dim) return;
      const channels = rgb(candidate), y = luminance(channels);
      if ((dark ? (y + .05)/(surface + .05) : (surface + .05)/(y + .05)) < 3) return;
      const colour = lab(channels), d = delta(source, colour);
      // About four just noticeable differences, including after sRGB clipping.
      if (d >= best || avoid.some(signal => delta(signal, colour) < .08)) return;
      best = d;
      main = candidate;
      ink = y > .179 ? "#000000" : "#ffffff";
    }
    consider(value.toLowerCase());
    if (!main) {
      // Search both ways around a signal. Include less saturated tones at
      // the gamut boundary and compare the final 8-bit colours, not targets.
      for (let i = 0; i <= 100; i++) {
        for (const k of [1, .9, .75, .5, 0]) consider(hex(i / 100, k*C, h));
      }
      const [l, x, y] = lab(rgb(main));
      const c = Math.hypot(x, y);
      for (let i = -10; i <= 10; i++) {
        for (let j = -5; j <= 5; j++) consider(hex(l + i*.001, Math.max(0, c + j*.003), h));
      }
    }
    distance[mode] = best;
    return { bg, card, inset, chosen, line, edge, text, dim, main, "main-text": ink, ...signals[mode] };
  }
  return { dark: row("dark"), light: row("light"), distance };
}
