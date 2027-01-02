// The house in 3D in the themes that have a look of their own, Focus, Neon, Sketch, Aurora, Gold thread, Watercolour, Architect model, Terracotta and Birch (TEMA-VAL d, TEMA-SKISS). Fetched when one of them is chosen.
// On Low the colours are the same but the lines fewer: each mesh with lines is one more thing to draw, and a weak screen feels that more than the last step.
// The same model, materials and lamps: only the last step, from light to the colours of the screen, is another one. What is dark or grey takes the colours of the theme;
// what has a strong colour of its own, above all the light of a lamp, but also a flag, keeps it, so what is on is still the first thing that is seen. Nothing in the scene is changed, so going back is exact.
import { THREE } from "../overview.js";
import { THEMES, measuresOn } from "./themes.js";
import { viewRoom } from "./room-at.js";
import { pictureMoon } from "./astro.js";
import { startView } from "./house-frame.js";
import { groundAt } from "./ground-height.js";
import { RoomPick, givePick, pickStyles } from "./room-pick.js";
import { loopsOf } from "./floor-holes.js";
import { unite } from "./plot-near.js";
import { openWithWalls } from "./see-through-walls.js";

/* Some of the steps that three.js has and that nothing here uses are given a new content. A look has to have one of its own: programs are kept by which step they have.
   There are only six, so two looks share one with another look (step and surface): their name is written on everything that is drawn, and on the last picture, and tells which of the two it is. */
/** Right under a lamp the light is so strong that the step of three.js bleaches it to white, and white has no colour to be told by: the roof of a car in a lit garage had a grey hole where it is lightest.
    So what is that strong keeps its light too. */
const BLEACHED = "smoothstep( 1.8, 4.5, toneMappingExposure * max( color.r, max( color.g, color.b ) ) )";
/** The colour of gold leaf by how much light it has: deep where it is weak, nearly white where it is strong. */
const GOLD = `( vec3( 1.0, 0.60, 0.17 ) * pow( max( hi, 0.0 ), 0.9 ) + vec3( 0.0, 0.30, 0.45 ) * pow( max( hi, 0.0 ), 4.0 ) )`;
/** Takes back what has the colour of the moon: blue, with less green and least red. The violet of the northern lights has more red than green, and their green more green than blue. */
const NOT_MOON = `( 1.0 - 0.6 * smoothstep( 0.0, 0.1, min( o.g - o.r, o.b - o.g ) / max( hi, 0.001 ) ) )`;
/** Daylight: the colours of the home as they are, only tinted. sun: how high it stands in degrees and how far to the side of the camera in radians, the same at every hour. sky: the colour behind the home. */
const DAYLIGHT = { low: "0.0,0.0,0.0", high: "0.0,0.0,0.0", keep: "0.0", laid: "o * 0.7" };
const KEEP = `max( max( max( smoothstep( 0.55, 0.65, hi - lo ), smoothstep( 0.3, 0.45, hi - lo ) * ( 1.0 - smoothstep( 0.02, 0.12, lo ) ) ), smoothstep( 0.06, 0.4, hi - lo ) * smoothstep( 0.0, 0.16, o.r - o.b + max( 0.0, o.g - o.b ) ) ), ${BLEACHED} )`;
/** The chosen room in Focus green has less than no red (room-pick.js), which nothing else in the scene has: that is how it is told from grass and from the light round the house. */
const GREEN = "smoothstep( 0.1, 0.3, - color.r / max( color.g, 0.001 ) )";
export const LOOKS = {
  focus: { step: "CustomToneMapping", pick: true, low: "0.0018,0.0022,0.0022", high: "0.170,0.195,0.188", surface: "LOOK_FOCUS", line: "#dfe9e6", strength: 0.42, spill: { wide: 1.8, much: 0.7, high: 1.3, around: 0.6 } },
  "focus-green": { step: "CustomToneMapping", shared: true, pick: true, low: "0.0018,0.0022,0.0022", high: "0.170,0.195,0.188", from: "vec3( color.g > 0.0 ? max( color.r, - 0.5 * color.r ) : 0.0, max( color.gb, vec2( 0.0 ) ) )", keep: `max( ${KEEP}, ${GREEN} )`, surface: "LOOK_FOCUSGREEN", line: "#dfe9e6", strength: 0.42, spill: { wide: 1.8, much: 0.7, high: 1.3, around: 0.6 } },
  neon: { step: "CineonToneMapping", low: "0.0018,0.0018,0.0044", high: "0.075,0.062,0.235", line: "#56e1ff", strength: 0.8, spill: { wide: 1.4, much: 1, high: 1.3, around: 0.6 }, core: "#ecfcff", things: "#b48cff" },
  sketch: { step: "ReinhardToneMapping", theme: "sketch", mode: "light", low: "0.50,0.46,0.38", high: "0.913,0.871,0.753", ink: "0.030,0.028,0.024", strength: 0.7, pencil: 0.3 },
  "sketch-dark": { step: "ACESFilmicToneMapping", theme: "sketch", mode: "dark", low: "0.0052,0.0170,0.0390", high: "0.034,0.082,0.150", ink: "0.50,0.68,0.84", glaze: "0.34,0.16,0.068", strength: 0.6, pencil: 0 },
  aurora: { step: "AgXToneMapping", low: "0.0016,0.0036,0.0085", high: "0.10,0.17,0.27", keep: `max( ${["smoothstep( 0.12, 0.5, ( hi - lo ) / max( hi, 0.001 ) )", "smoothstep( 0.004, 0.05, hi )", NOT_MOON].join(" * ")}, ${BLEACHED} )`, surface: "LOOK_AURORA", line: "#8fd8e6", strength: 0.3, spill: { wide: 1.2, much: 0.5, high: 1 } },
  gold: { step: "LinearToneMapping", low: "0.0018,0.0015,0.0012", high: "0.03,0.022,0.012", keep: "smoothstep( 0.62, 0.8, ( hi - lo ) / max( hi, 0.001 ) ) * ( 1.0 - smoothstep( 0.0, 0.35, ( o.g - o.b ) / max( hi, 0.001 ) ) * step( o.g, o.r ) ) * smoothstep( 0.05, 0.2, hi )",
    tone: [GOLD, "smoothstep( 0.0, 0.05, l )", "0.95"].join(" * "), laid: `${GOLD} * 0.5`, signs: true, surface: "LOOK_GOLD", line: "#e8b954", strength: 0.9, roof: true, floors: true, rain: 0.35, spill: { wide: 1.2, much: 0.5, high: 1, around: 0.6, colour: "#e8b954" } },
  watercolour: { step: "ReinhardToneMapping", shared: true, mode: "light", body: "watercolour", paper: "0.922,0.878,0.787", ink: "0.12,0.10,0.09", surface: "LOOK_WATERCOLOUR", strength: 0.7, pencil: 0, thin: 0.1, measures: false },
  cardmodel: { step: "ACESFilmicToneMapping", shared: true, low: "0.0,0.0,0.0", high: "0.0,0.0,0.0", keep: "smoothstep( 0.2, 0.5, ( hi - lo ) / max( hi, 0.001 ) )", tone: "vec3( min( l * 1.3, 0.92 ) )", signs: true, surface: "LOOK_CARDMODEL", line: "#2b2c30", strength: 0.45, roof: true, rain: 0.5, spill: { wide: 1.2, much: 0.4, high: 1 } },
  terracotta: { step: "AgXToneMapping", shared: true, mode: "light", ...DAYLIGHT, tone: "mix( vec3( l ), o, 0.9 ) * vec3( 1.02, 0.96, 0.92 ) + vec3( 0.085, 0.034, 0.036 ) * ( 1.0 - smoothstep( 0.0, 0.25, l ) )", surface: "LOOK_TERRACOTTA", line: "#7a3324", strength: 0.35, roof: true, sun: { height: 17, side: 1.15 }, sky: "#f0bfae" },
  "terracotta-dark": { step: "LinearToneMapping", shared: true, theme: "terracotta", low: "0.0085,0.0030,0.0018", high: "0.330,0.125,0.070", surface: "LOOK_CLAY", line: "#f0a684", strength: 0.4, roof: true, spill: { wide: 1.6, much: 0.6, high: 1.2, around: 0.45, colour: "#ff8a4c" } },
  birch: { step: "CustomToneMapping", shared: true, mode: "light", ...DAYLIGHT, tone: "mix( vec3( l ), o, 0.8 ) + vec3( 0.070, 0.092, 0.094 ) * ( 1.0 - smoothstep( 0.0, 0.3, l ) )", surface: "LOOK_BIRCH", line: "#4d5c59", strength: 0.28, roof: true, sun: { height: 34, side: 0.8 }, sky: "#d5e3ea" },
  "birch-dark": { step: "CineonToneMapping", shared: true, theme: "birch", low: "0.0014,0.0048,0.0042", high: "0.090,0.205,0.170", surface: "LOOK_DUSK", line: "#a9d8cf", strength: 0.35, roof: true, spill: { wide: 1.4, much: 0.5, high: 1, around: 0.4 } },
  glass: { step: "CineonToneMapping", shared: true, low: "0.0020,0.0070,0.0115", high: "0.055,0.150,0.205", surface: "LOOK_GLASS", line: "#8beaff", strength: 0.75, roof: true, things: "#8beaff", sky: "#071019", spill: { wide: 1.4, much: 0.6, high: 1.2, around: 0.4, colour: "#7fe9ff" } },
  cartoon: { step: "ReinhardToneMapping", shared: true, mode: "light", body: "cartoon", ink: "0.010,0.012,0.020", laid: "o * vec3( 1.0, 0.72, 0.20 )", surface: "LOOK_CARTOON", strength: 0.95, pencil: 0, thin: 0.12, measures: false, sun: { height: 42, side: 0.9 }, sky: "#bfe3f7" },
  "cartoon-dark": { step: "CustomToneMapping", shared: true, theme: "cartoon", body: "cartoon", ink: "0.0,0.0,0.004", laid: "o * vec3( 1.0, 0.72, 0.26 )", surface: "LOOK_CARTOONNIGHT", strength: 0.95, pencil: 0, thin: 0.12, measures: false },
  bridge: { step: "AgXToneMapping", shared: true, body: "bridge", ink: "0.896,0.737,0.434", low: "0.0,0.0,0.0", high: "0.0,0.0,0.0", surface: "LOOK_BRIDGE", line: "#f3dfb0", strength: 0.75, roof: true, things: "#a9c8ff", spill: { wide: 0.6, much: 0.5, high: 0.5 } },
};
const colours = (look) => THEMES[LOOKS[look].theme || look][LOOKS[look].mode || "dark"];
const three = (f) => `vec3( ${f} )`;
/** A warm lamp on a wall that the moon shines on: orange and blue make pink. The blue goes, but a lamp that is pink or violet by choice is much stronger in its colour and stays so. */
const WARM = "vec3( o.rg, o.r > o.g ? min( o.b, mix( o.g - 0.5 * ( o.r - o.g ), o.b, smoothstep( 0.45, 0.6, ( hi - lo ) / max( hi, 0.001 ) ) ) ) : o.b )";
/** Light that is laid over a surface is added to colours that have already been through the step, so it may not go through it once more: it would get an edge where the step begins to keep a colour,
    and orange on a blue wall would be pink. It comes softly, and what is warm brings no blue. On paper there is nothing to add to: a lit wall is coloured in by its own light. */
export const LAYER = "LIGHT_LAYER";
const laid = (L) => `\n#ifdef ${LAYER}\n  return ${L.laid || (L.mode === "light" ? "vec3( 0.0 )" : "vec3( o.rg * 0.8, o.b * ( 0.8 - 0.7 * smoothstep( 0.0, 0.4, ( o.r - o.b ) / max( hi, 0.001 ) ) ) )")};\n#endif\n`;
/** From light to colour: o is what Graphite shows. keep: how much of its own colour it has. tone: snow in the sun is not much lighter than a wall at night, but what is quite white can still be read. */
export const gradeOf = (L) => (L.body ? paintedOf(L) : L.pencil != null ? drawnOf(L) : `vec3 ${L.step}( vec3 color ) { float word = clamp( max( color.r, max( color.g, color.b ) ) / -4.0, 0.0, 1.0 ); vec3 o = NeutralToneMapping( ${L.from || "max( color, vec3( 0.0 ) )"} ); float hi = max( o.r, max( o.g, o.b ) ), lo = min( o.r, min( o.g, o.b ) ), l = dot( o, vec3( 0.2126, 0.7152, 0.0722 ) );${laid(L)}
  float keep = ${L.keep || KEEP};
  vec3 tone = ${three(L.low)} + ${three(L.high)} * ( 0.9 * pow( max( l, 0.0 ), 1.1 ) / ( l + 0.22 ) ) + ${L.tone || "vec3( 0.6 * pow( clamp( l, 0.0, 1.0 ), 24.0 ) )"};
  return mix( mix( tone, ${WARM} * 0.95, keep ), vec3( 0.90 ), word ); }`);
/** A painting: the surfaces, the lines and the signs have mixed their colours already (styles). */
const paintedOf = (L) => `vec3 ${L.step}( vec3 color ) { vec3 o = max( color, vec3( 0.0 ) );${laid(L)}  return o; }`;
/** A drawing: from the shade of the pencil to the bare paper, with strokes the same way in every shadow, more the darker it is. What is lit is coloured in, as with a crayon that leaves grains of the paper: on paper it takes light away, on blue it shines.
    A line of the pencil is less than no light (INK), which nothing else in the scene is: that is how it is told from a dark wall. */
const INK = -4;
/** What a lamp only just reaches is too dark to keep its colour, and a dark floor would stay blue in a lit room. There the paper is glazed: warmer the more light it has, softly, and what no lamp shines on is as blue as before. */
const glazed = (L) => `
  float dim = smoothstep( 0.25, 0.5, ( hi - lo ) / max( hi, 0.001 ) ) * smoothstep( 0.06, 0.2, hi ) * step( o.b, o.r );
  tone = mix( tone, mix( ${three(L.low)}, ${three(L.glaze)}, s ), dim );`;
const drawnOf = (L) => `vec3 ${L.step}( vec3 color ) { float ink = clamp( max( color.r, max( color.g, color.b ) ) / ${INK.toFixed(1)}, 0.0, 1.0 ); vec3 o = NeutralToneMapping( max( color, vec3( 0.0 ) ) ); float hi = max( o.r, max( o.g, o.b ) ), lo = min( o.r, min( o.g, o.b ) ), l = dot( o, vec3( 0.2126, 0.7152, 0.0722 ) );${laid(L)}
  float keep = ${KEEP};
  float s = clamp( 1.12 * l / ( l + ${L.mode === "light" ? "0.028" : "0.045"} ), 0.0, 1.0 ), stroke = smoothstep( 0.28, 0.5, abs( fract( ( gl_FragCoord.x + gl_FragCoord.y ) / 7.0 ) - 0.5 ) ), grain = fract( sin( dot( floor( gl_FragCoord.xy * 0.5 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  vec3 tone = mix( ${three(L.low)}, ${three(L.high)}, s ) * ( 1.0 - ${L.pencil.toFixed(2)} * stroke * ( 1.0 - smoothstep( 0.10, 0.60, s ) ) );${L.glaze ? glazed(L) : ""}
  keep *= 0.70 + 0.30 * smoothstep( 0.1, 0.7, grain + 0.5 * stroke );
  return mix( mix( tone, ${L.mode === "light" ? `${three(L.high)} * mix( vec3( 1.0 ), pow( o / max( hi, 0.001 ), vec3( 1.0, 0.6, 1.6 ) ), 0.8 )` : `${WARM} * 0.95`}, keep ), ${three(L.ink)}, ink ); }`;
/** The text of three.js with our steps in it. A text without the places leaves everything as it is. */
export function withSteps(chunk) {
  let s = chunk; for (const L of Object.values(LOOKS)) { if (L.shared) continue; const at = new RegExp(`vec3 ${L.step}\\( vec3 color \\) \\{[^}]*\\}`); if (!at.test(s) || !/vec3 NeutralToneMapping\(/.test(s)) return null; s = s.replace(at, ""); }
  return s + "\n" + Object.values(LOOKS).filter((L) => !L.shared).map((L) => { return Object.values(LOOKS).filter((M) => M.shared && M.step === L.step).reverse().reduce((own, M) => [["#ifdef", M.surface].join(" "), gradeOf(M), "#else", own, "#endif"].join("\n"), gradeOf(L)); }).join("\n");
}
/** A nearly black floor gives nearly nothing back, so the last step cannot see that a lamp shines on it. The surface itself knows how much light it gets, and of which colour:
    under a warm lamp it gives back as much as PAPER does. What only the moon or a white light reaches is not changed. */
const PAPER = 0.16;
export const GLAZED = "WARM_ON_DARK";
export const warmOnDark = `#ifdef ${GLAZED}
{ vec3 got = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.002 ) ); float most = max( got.r, max( got.g, got.b ) ), least = min( got.r, min( got.g, got.b ) );
  float warm = smoothstep( 0.25, 0.5, ( most - least ) / max( most, 0.001 ) ) * step( got.b, got.r ); outgoingLight += got * warm * max( 0.0, ${PAPER.toFixed(2)} - dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ); }
#endif
`;
/** A look can also change the surfaces themselves, before the last step. Each has a name (LOOKS.surface), which is written on every surface in the scene, and OPEN_SKY on what stands under the sky.
    Gold: what a warm lamp shines on is leaf gold, a little uneven, and everything else is nearly black, whatever it is made of.
    Focus: a deck is a room under the sky. Its boards are darker than the floor of an unlit room and lighter than the plot, so that its edge and what stands on it are seen.
    Aurora: bands of green and violet light from the sky, in the same place in every picture. Indoors there is only a breath of it, so that the lamps are what is seen.
    Watercolour: paper, thinner or thicker colour, and the light of a lamp as paint that has run, with an edge where it dried. The light words of a sign are ink, and its dark plate is paper.
    Terracotta and Birch: the sun of these looks is strong, and grass in it would be sand or mint. What is green on the ground gives back less of it; snow and stone are as they are.
    Architect model: white card in a cold light on a black table. A lamp gives warm white, only one that is coloured by choice gives its colour. */
export const styles = `#ifndef NOT_LIT
#if ( defined( LOOK_FOCUS ) || defined( LOOK_FOCUSGREEN ) ) && defined( ON_DECK )
{ float up = clamp( ( transpose( mat3( viewMatrix ) ) * normal ).y, 0.0, 1.0 ); outgoingLight += vec3( ( 0.02 + 0.4 * up ) * sqrt( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ) ); }
#endif
#ifdef LOOK_AURORA
{ mat3 toWorld = transpose( mat3( viewMatrix ) ); vec3 at = cameraPosition - toWorld * vViewPosition; float up = clamp( ( toWorld * normal ).y, 0.0, 1.0 ), pale = sqrt( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) );
  float a = 3.0 * ( at.x * 0.13 + at.z * 0.07 + 1.1 * sin( at.z * 0.11 + 0.6 * sin( at.x * 0.09 ) ) ), green = 0.5 + 0.5 * sin( a ), violet = 0.5 + 0.5 * sin( a - 0.95 );
  #if defined( OPEN_SKY ) && ! defined( ON_GROUND )
    green = pow( green, 2.0 ) * 0.85; violet = pow( violet, 2.6 ) * 0.85;
  #else
    green = pow( green, 3.0 ); violet = pow( violet, 4.0 );
  #endif
  #ifdef OPEN_SKY
    #ifdef ON_GROUND
      float sky = 0.6;
    #else
      float sky = 0.15 + 0.2 * up;
    #endif
  #else
    float sky = 0.05 + 0.05 * up;
  #endif
  outgoingLight += ( vec3( 0.02, 0.42, 0.22 ) * green + vec3( 0.25, 0.06, 0.46 ) * violet ) * sky * ( 0.1 + 0.9 * pale ); }
#endif
#ifdef LOOK_GOLD
{ mat3 toWorld = transpose( mat3( viewMatrix ) ); vec3 at = cameraPosition - toWorld * vViewPosition, got = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.004 ) );
  float most = max( got.r, max( got.g, got.b ) ), least = min( got.r, min( got.g, got.b ) ), warm = smoothstep( 0.08, 0.3, ( most - least ) / max( most, 0.001 ) ) * step( got.b, got.r ), lamp = max( most * warm, 1.5 * max( 0.0, got.r - 0.95 * got.b ) );
  float leaf = 0.8 + 0.3 * fract( sin( dot( floor( at.xz / 0.42 + 0.35 * sin( at.zx * 1.3 ) ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  outgoingLight = totalEmissiveRadiance + vec3( dot( got, vec3( 0.333 ) ) ) * 0.025 + vec3( 1.0, 0.75, 0.38 ) * pow( most, 0.65 ) * smoothstep( 0.005, 0.1, lamp ) * 0.4 * leaf + reflectedLight.directSpecular * 0.5; }
#endif
#ifdef LOOK_CARDMODEL
{ vec3 got = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.004 ) ); float most = max( got.r, max( got.g, got.b ) ), least = min( got.r, min( got.g, got.b ) ), much = ( most - least ) / max( most, 0.001 );
  float lit = got.r >= got.b ? smoothstep( 0.1, 0.4, much ) : smoothstep( 0.6, 0.85, much ); vec3 hue = mix( vec3( 1.0, 0.80, 0.55 ), got / max( most, 0.001 ), got.r >= got.b ? smoothstep( 0.8, 0.95, much ) : 1.0 );
  #ifdef ON_GROUND
    outgoingLight = most * mix( vec3( 0.02, 0.021, 0.024 ), hue * 0.22, lit ) + totalEmissiveRadiance * 0.5;
  #else
    outgoingLight = mix( vec3( 0.74, 0.78, 0.83 ), hue, lit ) * ( 0.04 + 0.75 * most / ( most + 0.35 ) ) + totalEmissiveRadiance;
  #endif
}
#endif
#if defined( LOOK_TERRACOTTA ) || defined( LOOK_BIRCH )
{ vec3 at = cameraPosition - transpose( mat3( viewMatrix ) ) * vViewPosition; float own = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ); vec3 sun, sky;
  #ifdef LOOK_TERRACOTTA
    float worn = 0.5 + 0.25 * sin( at.x * 2.1 + 1.7 * sin( at.y * 1.9 + at.z * 1.3 ) ) + 0.25 * sin( at.z * 2.7 + 1.3 * sin( at.x * 1.1 - at.y * 2.3 ) ); vec3 wall = vec3( 0.80, 0.58, 0.45 ) * ( 0.9 + 0.16 * worn ), roof = vec3( 0.62, 0.27, 0.16 ); sun = vec3( 2.5, 1.65, 1.05 ); sky = vec3( 1.15, 0.86, 0.88 );
  #else
    float worn = smoothstep( 0.0, 0.06, abs( fract( at.y / 0.14 ) - 0.5 ) ); vec3 wall = vec3( 0.84, 0.82, 0.77 ), roof = vec3( 0.72, 0.50, 0.29 ) * ( 0.85 + 0.15 * worn ); sun = vec3( 1.65, 1.56, 1.42 ); sky = vec3( 1.16, 1.27, 1.36 );
  #endif
  outgoingLight += reflectedLight.directDiffuse * ( sun - 1.0 ) + reflectedLight.indirectDiffuse * ( sky - 1.0 ); vec3 got = outgoingLight / max( diffuseColor.rgb, vec3( 0.03 ) );
  #ifdef ON_ROOF
    outgoingLight = mix( outgoingLight, got * roof, 0.92 );
  #elif defined( ON_WALL )
    outgoingLight = mix( outgoingLight, got * wall, 0.85 );
  #elif defined( ON_GROUND )
    float leaf = smoothstep( 0.02, 0.2, ( diffuseColor.g - max( diffuseColor.r, diffuseColor.b ) ) / max( diffuseColor.g, 0.001 ) );
    #ifdef LOOK_TERRACOTTA
      outgoingLight *= mix( vec3( 1.0 ), vec3( 0.42, 0.62, 0.42 ), leaf );
    #else
      outgoingLight *= mix( vec3( 1.0 ), vec3( 0.55, 0.62, 0.55 ), leaf );
    #endif
  #endif
}
#endif
#ifdef LOOK_WATERCOLOUR
{ mat3 toWorld = transpose( mat3( viewMatrix ) ); vec3 at = cameraPosition - toWorld * vViewPosition; float up = clamp( ( toWorld * normal ).y, 0.0, 1.0 ), alb = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  #define SPECK( q ) fract( sin( dot( q, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 )
  vec2 g = at.xz * 0.9 + at.y * vec2( 0.7, 0.5 ), i = floor( g ), f = fract( g ); f = f * f * ( 3.0 - 2.0 * f );
  float pool = mix( mix( SPECK( i ), SPECK( i + vec2( 1.0, 0.0 ) ), f.x ), mix( SPECK( i + vec2( 0.0, 1.0 ) ), SPECK( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ), grain = SPECK( floor( gl_FragCoord.xy * 0.7 ) );
  vec3 got = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.004 ) ), own = totalEmissiveRadiance, white = ${three(LOOKS.watercolour.paper)};
  float most = max( got.r, max( got.g, got.b ) ), much = ( most - min( got.r, min( got.g, got.b ) ) ) / max( most, 0.001 ), warm = most * ( got.r >= got.b ? smoothstep( 0.1, 0.4, much ) : smoothstep( 0.6, 0.85, much ) ), glow = max( own.r, max( own.g, own.b ) );
  vec3 hue = warm > glow ? got : own; hue /= max( max( hue.r, max( hue.g, hue.b ) ), 0.001 );
  float shade = 1.0 - clamp( 1.15 * most / ( most + 0.05 ), 0.0, 1.0 ), thick = clamp( ( 0.30 + 0.45 * shade + 0.26 * ( 1.0 - up ) + 0.35 * ( 1.0 - smoothstep( 0.0, 0.3, alb ) ) ) * ( 0.45 + 1.1 * pool ), 0.0, 0.88 );
  vec3 wash = mix( white, white * mix( vec3( 0.36, 0.44, 0.53 ), clamp( diffuseColor.rgb / max( alb, 0.02 ) * 0.45, 0.0, 1.0 ), 0.65 ), thick );
  float paint = smoothstep( 0.015, 0.25, max( warm, glow ) + 0.08 * ( pool - 0.5 ) ), rim = smoothstep( 0.0, 0.25, paint ) * ( 1.0 - smoothstep( 0.25, 0.7, paint ) );
  outgoingLight = mix( wash, white * pow( hue, vec3( 0.55, 0.62, 0.72 ) ), paint * ( 0.6 + 0.3 * pool ) ) * ( 1.0 - 0.16 * rim ) * ( 0.96 + 0.05 * grain ); }
#endif
#ifdef LOOK_GLASS
{ vec3 got = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.004 ) ); float most = max( got.r, max( got.g, got.b ) ), much = ( most - min( got.r, min( got.g, got.b ) ) ) / max( most, 0.001 ), l = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  float warm = smoothstep( 0.1, 0.4, much ) * step( got.b, got.r ), edge = pow( 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 2.0 );
  #if defined( ON_WALL ) || defined( ON_ROOF )
    vec2 dot4 = mod( floor( gl_FragCoord.xy ), 2.0 ); if ( dot4.x + dot4.y > 0.5 ) discard;   // one point in four is glass, and the rest is what stands behind it
    outgoingLight = vec3( 0.06, 0.20, 0.27 ) * ( 0.5 + 0.5 * most / ( most + 0.4 ) ) + vec3( 0.08, 0.42, 0.52 ) * edge + got * warm * 0.18 + totalEmissiveRadiance;
  #elif defined( ON_GROUND )
    outgoingLight = outgoingLight * ( 0.12 + 0.88 * warm );
  #else
    outgoingLight = outgoingLight * mix( min( 0.6 + 1.6 * sqrt( l ), 1.25 ), 1.0, warm ) + vec3( 0.02, 0.11, 0.15 ) * edge * ( 1.6 - 0.6 * warm );   // in a dark room the furniture is told from the floor by how pale it is
  #endif
}
#endif
#if defined( LOOK_CARTOON ) || defined( LOOK_CARTOONNIGHT )
{ vec3 got = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.004 ) ); float most = max( got.r, max( got.g, got.b ) ), much = ( most - min( got.r, min( got.g, got.b ) ) ) / max( most, 0.001 ), l = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  float full = 1.7, lit = step( got.b, got.r ) * smoothstep( 0.30, 0.34, much ) * smoothstep( 0.10, 0.13, most );
  #ifdef ON_GROUND
    full = 0.85;   // the ground and the neighbours are calm, so that the home and what is lit are seen first
  #endif
  vec3 own = pow( clamp( mix( vec3( l ), diffuseColor.rgb, full ), 0.0, 1.0 ), vec3( 0.72 ) ); float glow = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) );
  #ifdef LOOK_CARTOON
    float shade = 0.50 + 0.25 * smoothstep( 0.20, 0.23, most ) + 0.25 * smoothstep( 0.62, 0.66, most );
    outgoingLight = mix( own * shade, vec3( 1.0, 0.72, 0.16 ) * ( 0.62 + 0.38 * sqrt( l ) ), 0.66 * lit );
  #else
    float shade = 0.55 + 0.45 * smoothstep( 0.10, 0.13, most );
    outgoingLight = mix( mix( vec3( dot( own, vec3( 0.333 ) ) ), own, 0.5 ) * vec3( 0.13, 0.17, 0.36 ) * shade, own * vec3( 1.0, 0.74, 0.34 ) * ( 0.45 + 0.4 * smoothstep( 0.4, 0.45, most ) ), lit );
  #endif
  outgoingLight = mix( outgoingLight, totalEmissiveRadiance / max( glow, 0.001 ) * vec3( 1.0, 0.86, 0.42 ), smoothstep( 0.12, 0.16, glow ) ); }
#endif
#ifdef LOOK_BRIDGE
{ vec3 got = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.004 ) ); float most = max( got.r, max( got.g, got.b ) ), much = ( most - min( got.r, min( got.g, got.b ) ) ) / max( most, 0.001 ), l = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  float lit = ( got.r >= got.b ? smoothstep( 0.12, 0.2, much ) : smoothstep( 0.6, 0.7, much ) ) * smoothstep( 0.05, 0.09, most ); vec3 field = vec3( 0.020, 0.013, 0.036 ) * ( 0.6 + 1.6 * sqrt( l ) );
  #ifdef ON_ROOF
    field = vec3( 0.085, 0.125, 0.270 );
  #elif defined( ON_WALL )
    field = vec3( 0.170, 0.070, 0.125 );
  #elif defined( ON_GROUND )
    field = vec3( 0.0075, 0.0050, 0.0135 ) * ( 0.7 + 1.2 * sqrt( l ) );
  #endif
  outgoingLight = mix( field * ( 0.75 + 0.25 * smoothstep( 0.10, 0.13, most ) ), got / max( most, 0.001 ) * ( 0.26 + 0.24 * smoothstep( 0.35, 0.42, most ) ) * ( 0.6 + 0.6 * sqrt( l ) ), lit ) + min( totalEmissiveRadiance, vec3( 0.9 ) ); }
#endif
#elif defined( LOOK_WATERCOLOUR ) && defined( A_SIGN )
  outgoingLight = mix( ${three(LOOKS.watercolour.paper)}, ${three(LOOKS.watercolour.ink)}, smoothstep( 0.05, 0.6, max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ) ) );
#endif
`;
const CALM = /^(hedge|vaxt_hack|house_next_door)/;   // in Cartoon the hedges and the houses of the neighbours are as calm as the ground
const FACADE = /^(fasad|samling_v\|fasad|samlat_fasad|panel)/, PANELS = ["LOOK_GLASS", "LOOK_BRIDGE"];   // the boards on a facade are its wall too
const STYLED = new WeakMap(), STYLES = Object.values(LOOKS).map((L) => L.surface).filter(Boolean), OPEN = new WeakMap(), HOUSE = ["LOOK_TERRACOTTA", "LOOK_BIRCH", "LOOK_GLASS", "LOOK_CARTOON", "LOOK_CARTOONNIGHT", "LOOK_BRIDGE"], ROOF = /^(tak|roof)_/, DECK = /^(dack|deck|altan|terrass)(_|$)/, WALL = /^(vagg_|samling_v\|(vagg|wall)$|samlat_(vagg|wall))/, UNDER_SKY = /^(ground_|mark_|scen_mjuk|granne|hedge|skog_|trad|tak|roof|vagg|samling_v|samlat_(vagg|wall)|shell|extension)/, GROUND = /^(ground_|mark_|scen_|gata|vag_|road|terrain|tomt|gras|lawn|granne|neighbour|omgiv|vatten)/;
/** Asked by every surface as it is drawn. userData.ground: grass, stone and asphalt in one mesh (merged-meshes.js). A material that several things share is as the first of them, so that it is not made again for each. */
export function styleSurface(scene, m, o, lit = true, sign = false) {
  const want = STYLED.get(scene) || "", have = (m.defines && STYLES.find((n) => n in m.defines)) || ""; if (want === have) return;
  if (want && !OPEN.get(m)?.[want]) { const n = o?.name || "", ground = !!o?.userData?.ground; OPEN.set(m, { ...OPEN.get(m), [want]: [(ground || UNDER_SKY.test(n)) && "OPEN_SKY", (ground || GROUND.test(n) || want.startsWith("LOOK_CARTOON") && CALM.test(n)) && "ON_GROUND", (o?.userData?.deck || DECK.test(n)) && "ON_DECK", ...(ground || !HOUSE.includes(want) ? [] : [(ROOF.test(n) || o?.userData?.ceiling) && "ON_ROOF", (WALL.test(n) || PANELS.includes(want) && FACADE.test(n)) && "ON_WALL"])].filter(Boolean) }); } const d = { ...m.defines }; delete d[have]; delete d.OPEN_SKY; delete d.ON_GROUND; delete d.ON_DECK; delete d.ON_ROOF; delete d.ON_WALL; delete d.NOT_LIT; delete d.A_SIGN; if (want) { d[want] = 1; if (!lit) d.NOT_LIT = 1; if (sign) d.A_SIGN = 1; for (const n of OPEN.get(m)[want]) d[n] = 1; } m.defines = d; m.needsUpdate = true;
}
const DARK = new WeakSet(), LIT = ["MeshStandardMaterial", "MeshPhysicalMaterial", "MeshLambertMaterial", "MeshPhongMaterial"];
/** Asked by every surface as it is drawn, for surfaces come and go. It is made again only when the look is changed. */
export function glazeSurface(scene, m) {
  const on = DARK.has(scene); if (on === !!(m.defines && GLAZED in m.defines)) return;
  const d = { ...m.defines }; if (on) d[GLAZED] = 1; else delete d[GLAZED]; m.defines = d; m.needsUpdate = true;
}
/** On paper what counts is how strong the colour of the light is, and a nearly black floor gives back too little of it: such a room looked unlit. There the floor itself has the colour of its room's lamps,
    as strong as a pale floor shows it. The darker the floor the more: from GREY on it is left alone. In Gold thread every floor in a lit room is leaf gold. A floor in an unlit room, and one with a map of its own on it (heat), are not touched. */
const PAPERS = new WeakMap(), FLOORS = new WeakMap(), BLACK = 0.05, GREY = 0.12, WHITE = new THREE.Color(1, 1, 1), lamp = new THREE.Color();
const floorOf = (k, m) => { const l = k._floor; if (!l) return null; let f = FLOORS.get(l); if (!f || f.n !== l.length) FLOORS.set(l, (f = { n: l.length, of: new Map(l.map((g) => [g.m, g])) })); return f.of.get(m); };
export function colourFloor(k, m) {
  const g = floorOf(k, m), s = g?.room?.strength || 0, base = m.userData.baseColor; if (!(s > 0) || !base) return;
  const L = k._lookIs && LOOKS[k._lookIs.look], gilt = !!L?.floors, dark = gilt ? 1 : 1 - THREE.MathUtils.smoothstep(0.2126 * base.r + 0.7152 * base.g + 0.0722 * base.b, BLACK, GREY), id = g.group?.id; if (!(dark > 0) || (id != null && k._floorExtra?.[id]?.over)) return;
  const chosen = id != null && k._selected === id, near = !!g.group && k._hover === id; lamp.set(g.room.floorColor); if (chosen || near) lamp.lerp(WHITE, chosen ? 0.55 : 0.28);   // as the card marks a pale floor
  const aside = chosen || near || !g.group || k._gaOn ? 0 : k._scen5?.focusGrad?.(!!k._selected) || 0, much = dark * (gilt ? 0.06 + 0.16 * s : 0.2 + 0.35 * s) * (1 - 0.7 * aside), e = m.emissive, i = m.emissiveIntensity;   // aside: another room is chosen
  const now = [e.r * i, e.g * i, e.b * i], want = [lamp.r, lamp.g, lamp.b].map((v, j) => Math.max(v * much, now[j])); if (want.some((v, j) => v > now[j] + 1e-6)) { e.setRGB(...want); m.emissiveIntensity = 1; }
}
let surfaces = false, asking = false;
const askSurfaces = () => { if (asking) return; asking = true; for (const n of LIT) THREE[n].prototype.onBeforeRender = function (r, scene, camera, geometry, o) { scene?.wlRoomHook?.(this); glazeSurface(scene, this); styleSurface(scene, this, o); givePick(scene); const k = PAPERS.get(scene); if (k) colourFloor(k, this); }; };
const warmSurfaces = () => { askSurfaces(); if (!surfaces) { surfaces = true; THREE.ShaderChunk.opaque_fragment = warmOnDark + styles + pickStyles + THREE.ShaderChunk.opaque_fragment; } };
let ready = null;
const prepare = () => { if (ready === null) { const s = withSteps(THREE.ShaderChunk.tonemapping_pars_fragment); ready = !!s; if (s) THREE.ShaderChunk.tonemapping_pars_fragment = s; } return ready; };

const DRAWN = /^(samling_|samlat_|fm_|mobel_|tak|fonster_|garageport)/, isDrawn = (o) => o.isMesh && !o.isInstancedMesh && DRAWN.test(o.name || "") && ![].concat(o.material)[0]?.transparent;
/** Furniture that stands still is drawn as one mesh (merged-meshes.js), and its parts are still there. The lines go on the parts, which last, and not on that mesh as well. */
export const drawnTwice = (k) => new Set([...(k._pSam?.groups?.values() || [])].filter((g) => g.it.every((it) => isDrawn(it.m))).map((g) => g.me));
const SHORT = 0.15;   // metres: what is smaller is only a blot when the whole home is seen
/** Edges as somebody draws them: a long one is drawn twice, not quite the same, and a little past the corner. The same every time, so nothing trembles. */
export function byHand(edges, least = 0, times = 2) {
  const p = edges.getAttribute("position").array, out = [], r = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x) - 0.5; };
  for (let i = 0; i < p.length; i += 6) {
    const a = [p[i], p[i + 1], p[i + 2]], b = [p[i + 3], p[i + 4], p[i + 5]], d = b.map((v, j) => v - a[j]), l = Math.hypot(...d); if (l < least) continue; if (l < 0.5) { out.push(...a, ...b); continue; }
    for (let s = 0; s < times; s++) { const o = Math.min(0.07, l * 0.03) * (s ? 0.6 : 1) / l, w = s ? 0.035 : 0.008; a.forEach((v, j) => out.push(v - d[j] * o + r(i + j + 31 * s) * w)); b.forEach((v, j) => out.push(v + d[j] * o + r(i + j + 57 + 31 * s) * w)); }
  }
  edges.setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); return edges;
}

/* The signs in the scene are white words on a dark plate, and the last step would make both of them paper. In a drawing the words are ink. Asked by every sign as it is drawn, for signs come and go. */
/** In the dark themes the last step would make the white words of a sign as dark as a wall. They are told apart in the same way as ink, by less than no light, and stay white. */
const LIFTED = new WeakSet();
const PALE = new WeakSet();   // on light paper thin letters need more ink
const DRAWINGS = new WeakSet(), SIGNS = new WeakMap(); let asked = false;
const isSign = (m) => !m.depthTest && m.blending === THREE.NormalBlending;   // not the glow of a lamp, the sun and the moon
export function inkSign(r, scene, m) {
  if (!isSign(m)) return;
  const was = SIGNS.get(m), on = (DRAWINGS.has(scene) || LIFTED.has(scene)) && (m.toneMapped || !!r.getRenderTarget());   // drawn straight on the screen without the last step it can be read as it is
  if (on && !was) { SIGNS.set(m, m.color.clone()); m.color.setScalar(PALE.has(scene) ? 2.5 * INK : INK); } else if (!on && was) { m.color.copy(was); SIGNS.delete(m); }
}
const askSigns = () => { if (!asked) { asked = true; THREE.SpriteMaterial.prototype.onBeforeRender = function (r, scene, camera, geometry, o) { inkSign(r, scene, this); styleSurface(scene, this, o, false, isSign(this)); }; } };

/* Two looks share a step, so everything that is drawn has to know which of them it is, also what is not lit. */
let named = false;
const askAll = () => { if (named) return; named = true; askSigns(); for (const n of ["MeshBasicMaterial", "LineBasicMaterial", "PointsMaterial"]) THREE[n].prototype.onBeforeRender = function (r, scene, camera, geometry, o) { styleSurface(scene, this, o, false); givePick(scene); }; };
/** The last picture is drawn with a shader of its own, which forgets its defines when the step changes: there the name stands in the text. */
export function nameOutput(pass, name) { const m = pass?.material; if (!m || typeof m.fragmentShader !== "string") return; const s = m.fragmentShader.replace(/^#define LOOK_[A-Z]+\n/, ""), want = name ? [["#define", name].join(" "), s].join("\n") : s; if (want !== m.fragmentShader) { m.fragmentShader = want; m.needsUpdate = true; } }

/** Where many lines lie close together, ribs and boards, a pen draws only some of them: one of those with the same direction in each square of gap metres. */
export function thinned(edges, gap) {
  const p = edges.getAttribute("position").array, out = [], seen = new Set(), n = (v) => Math.round(v / gap);
  for (let i = 0; i < p.length; i += 6) {
    let d = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]]; const l = Math.hypot(...d); if (!(l > 0)) continue; const s = Math.sign(d.find((v) => Math.abs(v) > l * 0.01)) || 1; d = d.map((v) => v * s / l);
    const m = [0, 1, 2].map((j) => (p[i + j] + p[i + 3 + j]) / 2), along = m[0] * d[0] + m[1] * d[1] + m[2] * d[2], q = m.map((v, j) => n(v - d[j] * along)); let h = Math.round(along * 2); for (const v of [...q, ...d.map((v) => Math.round(v * 8))]) h = (Math.imul(h, 73856093) ^ (v + 0x9e37)) | 0;
    if (seen.has(h)) continue; seen.add(h); for (let j = 0; j < 6; j++) out.push(p[i + j]);
  }
  edges.setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); return edges;
}

/** THREE.EdgesGeometry, line for line the same, but it knows a corner by whole numbers instead of by a text: a house has a hundred thousand of them. */
export function edgesOf(geometry, angle) {
  const p = geometry.getAttribute("position"), idx = geometry.getIndex(), count = idx ? idx.count : p.count, least = Math.cos(THREE.MathUtils.DEG2RAD * angle), out = [];
  const table = (n) => new Int32Array(2 ** Math.ceil(Math.log2(Math.max(8, n * 2)))).fill(-1), R = (v) => Math.round(v * 1e4);
  const X = new Float64Array(p.count), Y = new Float64Array(p.count), Z = new Float64Array(p.count), id = new Int32Array(p.count), T = table(p.count), tm = T.length - 1;
  for (let i = 0; i < p.count; i++) {
    const x = (X[i] = R(p.getX(i))), y = (Y[i] = R(p.getY(i))), z = (Z[i] = R(p.getZ(i))); let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)); h = (h ^ (h >>> 15)) & tm;
    for (;;) { const j = T[h]; if (j < 0) { T[h] = id[i] = i; break; } if (X[j] === x && Y[j] === y && Z[j] === z) { id[i] = j; break; } h = (h + 1) & tm; }
  }
  // Every side of a triangle in the order it came: its corners, and the way its surface faces until the triangle on the other side has come.
  const A = new Int32Array(count), B = new Int32Array(count), I = new Int32Array(count), J = new Int32Array(count), N = new Float64Array(count * 3), open = new Uint8Array(count), E = table(count), em = E.length - 1; let n = 0;
  const slot = (a, b) => { let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663); h = (h ^ (h >>> 15)) & em; while (E[h] >= 0 && (A[E[h]] !== a || B[E[h]] !== b)) h = (h + 1) & em; return h; };
  const put = (i) => out.push(p.getX(i), p.getY(i), p.getZ(i)), tri = new THREE.Triangle(), u = new THREE.Vector3(), c = [0, 0, 0];
  for (let i = 0; i + 2 < count; i += 3) {
    for (let j = 0; j < 3; j++) c[j] = idx ? idx.getX(i + j) : i + j; const [q, r, s] = c; if (id[q] === id[r] || id[r] === id[s] || id[s] === id[q]) continue;
    tri.a.fromBufferAttribute(p, q); tri.b.fromBufferAttribute(p, r); tri.c.fromBufferAttribute(p, s); tri.getNormal(u);
    for (let j = 0; j < 3; j++) {
      const v = c[j], w = c[(j + 1) % 3], back = E[slot(id[w], id[v])];
      if (back >= 0 && open[back]) { if (u.x * N[back * 3] + u.y * N[back * 3 + 1] + u.z * N[back * 3 + 2] <= least) { put(v); put(w); } open[back] = 0; continue; }
      const at = slot(id[v], id[w]); if (E[at] < 0) { E[at] = n; A[n] = id[v]; B[n] = id[w]; I[n] = v; J[n] = w; N[n * 3] = u.x; N[n * 3 + 1] = u.y; N[n * 3 + 2] = u.z; open[n++] = 1; }
    }
  }
  for (let i = 0; i < n; i++) if (open[i]) { put(I[i]); put(J[i]); }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
}

const much = (o) => (o.geometry.index || o.geometry.getAttribute("position")).count;
/** For a weak screen: every wall, the roof (which is hidden when the rooms are seen, and costs nothing then), and what has most to draw. */
/** Where the sun of a picture stands, in degrees from north as Home Assistant says it: to the side of where the camera is. */
export const azimuth = ({ pos, goal }, side) => THREE.MathUtils.euclideanModulo(THREE.MathUtils.radToDeg(Math.atan2(pos[0] - goal[0], goal[2] - pos[2]) + side), 360);
const isRoof = (o) => o.isMesh && !o.isInstancedMesh && /^(tak|roof)_/.test(o.name || "");
const few = (l) => { const must = (o) => isWall(o) || isRoof(o); return [...l.filter(must), ...l.filter((o) => !must(o)).sort((a, b) => much(b) - much(a)).slice(0, 35)]; };
const isWall = (o) => o.isMesh && !o.isInstancedMesh && /^(vagg_|samling_v\|(vagg|wall)$|samlat_(vagg|wall))/.test(o.name || "");

const NEAR = 11, WIDE = 0.05, MOST = 60000;   // metres from the eye to what it looks at; metres; corners: a room with more than that gets its outline only
/** The corners of a floor, moved in from the walls. */
const wayRound = (P) => Math.sign(P.reduce((q, [a, b], i) => { const [c, e] = P[(i + 1) % P.length]; return q + a * e - c * b; }, 0)) || 1;
function inset(P, d, s = wayRound(P)) {
  const n = P.map(([a, b], i) => { const [c, e] = P[(i + 1) % P.length], l = Math.hypot(c - a, e - b) || 1; return [-(e - b) / l * s, (c - a) / l * s]; });
  return P.map(([x, z], i) => { const u = n[(i + P.length - 1) % P.length], v = n[i], t = d / Math.max(0.3, 1 + u[0] * v[0] + u[1] * v[1]); return [x + (u[0] + v[0]) * t, z + (u[1] + v[1]) * t]; });
}
const clean = (poly) => poly.filter(([a, b], i) => { const [c, d] = poly[(i + 1) % poly.length]; return Math.hypot(c - a, d - b) > 0.02; });
/** The outline of a floor as a flat band inside the walls. */
export function band(poly, y, w = WIDE) {
  const v = [], s = wayRound(poly);   // round a hole in the floor the band lies on the floor beside it
  for (const P of loopsOf(poly).map(clean)) { if (P.length < 3) continue; const o = inset(P, 0.09, s), q = inset(P, 0.09 + w, s); P.forEach((_, i) => { const j = (i + 1) % P.length, at = ([x, z]) => v.push(x, y, z); at(o[i]); at(o[j]); at(q[j]); at(o[i]); at(q[j]); at(q[i]); }); }
  if (!v.length) return null;
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
}
/** The light of the outline on the floor: strongest along the walls and gone at wide metres from them. A net over the floor whose outer points lie on the outline, so it fits a room of any shape. */
export function spill(poly, y, wide, cell = 0.2) {
  const R = loopsOf(poly).map(clean).filter((P) => P.length > 2), way = wayRound(poly); if (!R.length) return null; const L = R.map((P) => inset(P, 0.09, way)), Q = L.flat(), after = L.flatMap((P) => P.map((_, i) => P[(i + 1) % P.length])), X = Q.map((p) => p[0]), Z = Q.map((p) => p[1]), x0 = Math.min(...X), z0 = Math.min(...Z), w = Math.max(...X) - x0, d = Math.max(...Z) - z0;
  const c = Math.max(cell, Math.sqrt(w * d / 5000)), nx = Math.ceil(w / c), nz = Math.ceil(d / c), at = [], pos = [], colour = [], idx = [];   // a large hall gets a wider net, not more of it
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = Math.min(x0 + i * c, x0 + w), z = Math.min(z0 + j * c, z0 + d); let inside = false, far = Infinity, px = x, pz = z;
    Q.forEach(([a, b], n) => {
      const [e, f] = after[n], t = Math.min(1, Math.max(0, ((x - a) * (e - a) + (z - b) * (f - b)) / ((e - a) ** 2 + (f - b) ** 2 || 1))), u = a + (e - a) * t, v = b + (f - b) * t, l = Math.hypot(x - u, z - v);
      if (l < far) { far = l; px = u; pz = v; } if (b > z !== f > z && x < (e - a) * (z - b) / (f - b) + a) inside = !inside;
    });
    const s = inside ? Math.max(0, 1 - far / wide) : 1; at.push([inside, s]); pos.push(inside ? x : px, y, inside ? z : pz); colour.push(1, 1, 1, s * s);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, q = [a, a + 1, a + nx + 2, a + nx + 1]; if (q.some((n) => at[n][0]) && q.some((n) => at[n][1] > 0)) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  if (!idx.length) return null; const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("color", new THREE.Float32BufferAttribute(colour, 4)); g.setIndex(idx); return g;
}
const outlineOf = (r) => (r.poly && r.poly.length > 2 ? r.poly : [[r.box[0], r.box[1]], [r.box[2], r.box[1]], [r.box[2], r.box[3]], [r.box[0], r.box[3]]]);
/** A room as it is named can be drawn in several parts, such as a hall in two: they are marked as one, without a line between them. Gives { rooms, outlines }; parts that do not meet keep an outline each. */
export function namedRoom(data, r) {
  const ids = (data?.roomGroups || []).find((g) => g.room?.includes(r.id))?.room || [], rooms = [r, ...(data?.room || []).filter((q) => q.id !== r.id && ids.includes(q.id) && (q.box || q.poly) && (q.storey || 0) === (r.storey || 0) && Math.abs((q.y || 0) - (r.y || 0)) < 0.05)], outlines = rooms.map(outlineOf);
  for (let i = 0; i < outlines.length; i++) for (let j = i + 1; j < outlines.length; j++) { const one = unite(outlines[i], outlines[j]); if (one) { outlines[i] = one; outlines.splice(j, 1); j = i; } }
  return { rooms, outlines };
}
const OFF_WALL = 0.093;   // metres from the middle of the wall: the face of a wall of 15 cm is drawn at 0.08, and a light in that very place flickers
/** The same light up along the walls: strongest at the floor and gone at high metres. Seen from inside the room only. */
export function wash(poly, y, high, rows = 5) {
  const P = clean(loopsOf(poly)[0]); if (P.length < 3) return null; const Q = inset(P, OFF_WALL), pos = [], colour = [], idx = [], n = Q.length;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const [x, z] = Q[i % n], s = 1 - j / rows; pos.push(x, y + high * j / rows, z); colour.push(1, 1, 1, s * s); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("color", new THREE.Float32BufferAttribute(colour, 4)); g.setIndex(idx); return g;
}
/** A faint light on the ground around the house, so that its shape is seen from far away: from the rooms that stand on the ground and wide metres out. height(x, z) is the ground there. */
export function around(rooms, height, wide = 3, cell = 0.4) {
  const R = rooms.filter((r) => r.box && Math.abs(r.y || 0) < 1.2).map((r) => ({ b: r.box, p: r.poly && r.poly.length > 2 ? r.poly : [[r.box[0], r.box[1]], [r.box[2], r.box[1]], [r.box[2], r.box[3]], [r.box[0], r.box[3]]] })); if (!R.length) return null;
  const x0 = Math.min(...R.map((r) => r.b[0])) - wide, z0 = Math.min(...R.map((r) => r.b[1])) - wide, w = Math.max(...R.map((r) => r.b[2])) + wide - x0, d = Math.max(...R.map((r) => r.b[3])) + wide - z0, c = Math.max(cell, Math.sqrt(w * d / 6000)), nx = Math.ceil(w / c), nz = Math.ceil(d / c);
  const far = (x, z) => {
    let best = wide;
    for (const { b, p } of R) {
      if (Math.max(b[0] - x, x - b[2], b[1] - z, z - b[3]) >= best) continue; let inside = false;
      for (let i = 0; i < p.length; i++) { const [a, e] = p[i], [f, g] = p[(i + 1) % p.length], t = Math.min(1, Math.max(0, ((x - a) * (f - a) + (z - e) * (g - e)) / ((f - a) ** 2 + (g - e) ** 2 || 1))); best = Math.min(best, Math.hypot(x - a - (f - a) * t, z - e - (g - e) * t)); if (e > z !== g > z && x < (f - a) * (z - e) / (g - e) + a) inside = !inside; }
      if (inside) return 0;
    }
    return best;
  };
  const pos = [], colour = [], idx = [], at = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * c, z = z0 + j * c, l = far(x, z), s = 1 - l / wide; at.push(l); pos.push(x, height(x, z) + 0.06, z); colour.push(1, 1, 1, s * s); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, q = [a, a + 1, a + nx + 2, a + nx + 1]; if (q.some((n) => at[n] > 0 && at[n] < wide)) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  if (!idx.length) return null; const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("color", new THREE.Float32BufferAttribute(colour, 4)); g.setIndex(idx); return g;
}
/** The edges of what stands in the room, in one set of lines. Furniture lies in the big shared meshes, each with its own place in them, or has a mesh of its own. */
export function furnitureEdges(k, rooms) {
  const parts = [], v = new THREE.Vector3(), out = [], r = rooms[0], y0 = (r.y || 0) - 0.1, y1 = (r.y || 0) + Math.max(...rooms.map((q) => q.ceilHeight || 2.6)), names = new Set((k._data.object || []).filter((o) => o.fm).map((o) => o.n));
  const take = (mesh, s, len) => { const p = mesh.geometry.getAttribute("position"); if (!p || mesh.geometry.index && s != null) return; const g = mesh.geometry.index ? mesh.geometry.toNonIndexed().getAttribute("position") : p, from = (s || 0) / 3, n = len != null ? len / 3 : g.count, w = []; mesh.updateWorldMatrix(true, false);
    for (let i = from; i < from + n; i++) { v.fromBufferAttribute(g, i).applyMatrix4(mesh.matrixWorld); w.push(v.x, v.y, v.z); } return w; };
  const inside = (w) => { let x = 0, y = 0, z = 0; const n = w.length / 3; for (let i = 0; i < w.length; i += 3) { x += w[i]; y += w[i + 1]; z += w[i + 2]; } x /= n; y /= n; z /= n; return n > 2 && y > y0 && y < y1 && rooms.some(({ box: b }) => b && x > b[0] && x < b[2] && z > b[1] && z < b[3]); };
  for (const l of Object.values(k._mobPart || {})) { const w = l.filter((p) => p.mesh.visible).map((p) => take(p.mesh, p.s, p.len)).filter(Boolean); if (inside(w.flat())) parts.push(...w); }
  for (const n of names) { const w = ((k._meshPerName || {})[n] || []).filter((m) => m.visible && !m.isInstancedMesh).map((m) => take(m)).filter(Boolean); if (inside(w.flat())) parts.push(...w); }
  if (!parts.length || parts.reduce((s, w) => s + w.length / 3, 0) > MOST) return null;
  for (const w of parts) { const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(w, 3)), e = new THREE.EdgesGeometry(g, 40); for (const q of e.getAttribute("position").array) out.push(q); g.dispose(); e.dispose(); }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); g.isLines = true; return g;
}

const stands = (o) => { if (o.matrixAutoUpdate) o.updateMatrix(); return o.matrix; };
/** The lines of a home are one set on each thing, and it is the number of sets that costs, not the number of lines. What stands still in the same place in the scene and is cut the same way is drawn as one set.
    The sets on the things are still there, unseen: a thing that is moved gets its own back, and a thing that is hidden is left out. Asked before every picture. */
export class JoinedLines {
  constructor(lines) {
    const by = new Map(), kinds = [];
    for (const l of lines) {
      const o = l.parent, m = l.material; if (!o?.parent) continue; let kind = kinds.findIndex((q) => q.opacity === m.opacity && q.clippingPlanes === m.clippingPlanes && q.clipIntersection === m.clipIntersection); if (kind < 0) kind = kinds.push(m) - 1;
      const key = o.parent.uuid + kind; (by.get(key) || by.set(key, []).get(key)).push({ l, o, at: stands(o).clone(), seen: o.visible });
    }
    this.sets = [...by.values()].filter((it) => it.length > 1).map((it) => ({ it, home: it[0].o.parent, m: it[0].l.material, me: null })); for (const q of this.sets) this.build(q);
  }
  build(q) {
    q.me?.removeFromParent(); q.me?.geometry.dispose(); q.me = null; const l = q.it.filter((x) => x.seen); for (const x of q.it) x.l.visible = false; if (!l.length) return;
    const at = new Float32Array(l.reduce((n, x) => n + x.l.geometry.getAttribute("position").array.length, 0)), v = new THREE.Vector3(); let i = 0;
    for (const x of l) { const p = x.l.geometry.getAttribute("position"); for (let j = 0; j < p.count; j++, i += 3) v.fromBufferAttribute(p, j).applyMatrix4(x.at).toArray(at, i); }
    const me = (q.me = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(at, 3)), q.m)); me.name = "look_edges"; me.raycast = () => {}; me.renderOrder = 3; q.home.add(me);
  }
  frame() {
    for (const q of this.sets) {
      let anew = false; const still = q.it.filter((x) => { if (x.o.parent === q.home && x.l.parent === x.o && stands(x.o).equals(x.at)) { if (x.seen !== x.o.visible) { x.seen = x.o.visible; anew = true; } return true; } x.l.visible = true; return false; });
      if (still.length < q.it.length) { q.it = still; anew = true; } if (anew) this.build(q);
    }
  }
  off() { for (const q of this.sets) { q.me?.removeFromParent(); q.me?.geometry.dispose(); for (const x of q.it) x.l.visible = true; } this.sets = []; }
}

export class SceneLook {
  /** weak: a weak screen. The walls and what matters most get lines, and a room somebody goes close to gets its outline only. */
  constructor(k, look, weak = false) {
    this.k = k; this.look = look; this.weak = weak; this.room = null; this.mark = []; this.lines = []; if (!prepare()) return;
    // paper: light that is added to it is only white (tree-light.js)
    const L = LOOKS[look], r = k._renderer, scen = k._scen; this.paper = L.pencil != null && L.mode === "light"; this.was = [r.toneMapping, scen.background]; this.rain = L.rain ?? 1;   // weather.js
    if (k._data && !k._pictureMoon) k._pictureMoon = this.moon = { ...pictureMoon(startView(k._data)), strength: 0.28 };   // the same soft light on the front at noon as at night: the real moon is often down by day, and the house would be black
    if (L.sun && k._data) { const v = startView(k._data); this.sky = [L.sun.height, azimuth(v, L.sun.side)]; }
    r.toneMapping = THREE[L.step]; scen.background = this.ground = new THREE.Color(L.sky || colours(look).bg); const drawn = L.pencil != null; this.ink = drawn && !L.body && k._composer ? INK : null; if (drawn) { askSigns(); if (!L.body) DRAWINGS.add(scen); if (this.paper) PALE.add(scen); this.scen = scen; } else if (!L.body && !L.signs) { askSigns(); LIFTED.add(scen); this.lifted = scen; } if (L.surface) { warmSurfaces(); STYLED.set(scen, L.surface); this.styled = scen; } if (L.pick) { askAll(); this.pick = new RoomPick(k, colours(look).main); } if (L.shared) { askAll(); this.named = L.surface; nameOutput((this.output = k._outputPass), L.surface); } if (L.glaze) { this.glazes = true; warmSurfaces(); DARK.add(scen); } if (this.paper || L.floors) { askSurfaces(); PAPERS.set(scen, k); this.floors = scen; }
    this.mat = new Map(); let walls = []; const twice = drawn ? drawnTwice(k) : new Set(); scen.traverse((o) => { if (twice.has(o)) return; if (isWall(o) || drawn && isDrawn(o) || L.roof && isRoof(o)) walls.push(o); });
    if (weak) walls = few(walls); const opens = new Set(); k._wall?.traverse?.((o) => opens.add(o));   // these lines go where the wall goes when it opens for whoever comes close
    for (const o of walls) {
      const m0 = [].concat(o.material)[0]; if (!m0) continue;
      const wall = opens.has(o), id = wall ? m0.uuid : m0; let m = this.mat.get(id); if (!m) { m = new THREE.LineBasicMaterial({ color: L.body ? new THREE.Color(...L.ink.split(",").map(Number)) : drawn ? new THREE.Color(INK, INK, INK) : L.line, fog: !drawn, transparent: true, opacity: isWall(o) || L.roof ? L.strength : L.strength * 0.9, depthWrite: false, toneMapped: drawn, clippingPlanes: m0.clippingPlanes, clipIntersection: m0.clipIntersection }); this.mat.set(id, wall ? openWithWalls(k, m) : m); }
      const e = edgesOf(o.geometry, 40), g = drawn ? byHand(L.thin ? thinned(e, L.thin) : e, isWall(o) ? 0 : SHORT, L.thin ? 1 : 2) : e; if (drawn && !g.getAttribute("position").count) { g.dispose(); continue; }
      const l = new THREE.LineSegments(g, m); l.name = "look_edge"; l.raycast = () => {}; l.renderOrder = 3; o.add(l); this.lines.push(l);
    }
    const g = L.spill?.around && !weak && k._data?.room ? around(k._data.room, (x, z) => groundAt(k._data, x, z)) : null;
    if (g) { const m = new THREE.MeshBasicMaterial({ color: L.spill.colour || colours(look).main, transparent: true, opacity: L.spill.around, vertexColors: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), o = new THREE.Mesh(g, m); m.side = THREE.DoubleSide; o.name = "look_around"; o.raycast = () => {}; o.renderOrder = 2; scen.add(o); this.lines.push(o); this.mat.set(o, m); }
  }
  /** The room somebody has gone close to: its floor gets an outline in the colour of what is chosen, with a glow in Focus and Neon, and its furniture fine edges. The whole home has neither, that would only be noise. Asked every picture, worked out when the room changes. */
  near() {
    if (!this.was) return; const rests = !!this.k._rest?.idling; if (this.k._glass && rests !== !!this.rests) { this.rests = rests; import("./glass-backdrop.js").then((m) => m.sync(this.k)).catch(() => {}); }   // the camera is off in the screensaver
    this.pick?.frame(); if (!this.k._apartFocus) this.nearApart();
  }
  nearApart() {
    const k = this.k; if (!this.was) return; this.join(); if (this.named && this.output !== k._outputPass) nameOutput((this.output = k._outputPass), this.named); /* the effects were built anew */ const c = k._controls, close = !!c && !k._rest && !k._gaOn && k._lookPause == null && k._cam.position.distanceTo(c.target) < (this.room ? NEAR + 2 : NEAR), r = close ? (k._apartFocus ? k._apartFocus() : viewRoom(k)) : null;
    const bare = !!this.pick && !!k._selected && !!r;   // the chosen room has a line of its own (room-pick.js): only its furniture is drawn finer
    if (r === this.room && bare === this.bare) return; const same = r && this.room && bare === this.bare && this.mark?.length && this.parts?.includes(r); this.room = r; if (same) return; this.bare = bare; this.unmark(); if (!r || bare && !k._groupData?.(k._selected)?.room?.includes(r.id)) return;
    const y = (r.y || 0) + 0.07, { rooms, outlines } = namedRoom(k._data, r), main = colours(this.look).main;
    const L = LOOKS[this.look], flat = { transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide };   //   // two layers: a sharp line, and its light that runs out over the floor
    this.parts = rooms; this.mark = [...outlines.map((P) => [bare ? null : band(P, y), new THREE.MeshBasicMaterial({ ...flat, color: L.core || main, opacity: L.core ? 1 : 0.85 })]), [this.weak ? null : furnitureEdges(k, rooms), new THREE.LineBasicMaterial({ color: L.things || main, transparent: true, opacity: this.look === "neon" ? 0.9 : 0.4, depthWrite: false, toneMapped: false })],
      ...(L.spill && !this.weak && !bare ? outlines.flatMap((P) => [spill(P, y - 0.01, L.spill.wide), wash(P, y, L.spill.high)]) : []).map((g) => [g, new THREE.MeshBasicMaterial({ ...flat, color: L.spill.colour || main, opacity: L.spill.much, vertexColors: true })])]
      .filter(([g]) => g).map(([g, m]) => { g.computeBoundingBox(); if (!g.isLines && g.boundingBox.min.y === g.boundingBox.max.y) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 }); /* a shower floor or a rug just as high as the light: one of them has to win, or they take turns (also in rooms-apart.js) */ const o = g.isLines ? new THREE.LineSegments(g, m) : new THREE.Mesh(g, m); o.name = "look_room"; o.raycast = () => {}; o.renderOrder = 4; k._scen.add(o); return o; });
  }
  /** The measures of a drawing, over the picture that was just drawn. Their file is fetched the first time they are wanted. */
  measure() {
    if (!this.scen || !this.was || LOOKS[this.look].measures === false) return; if (!measuresOn()) { this.sizes?.off(); this.sizes = null; return; } if (this.sizes) { this.sizes.frame(this.room?.id); return; } if (this.asked) return; this.asked = true;
    import("./scene-measures.js").then((m) => { this.asked = false; if (!this.was || !measuresOn() || this.sizes) return; this.sizes = new m.SceneMeasures(this.k, colours(this.look)); this.sizes.frame(this.room?.id); }).catch(() => {});   // without the file it is a drawing without measures
  }
  /** While the floors or the rooms are apart every thing is drawn by itself, its lines too. */
  join() { if (this.k._pSam?.off) { this.joined?.off(); this.joined = null; } else if (this.joined) this.joined.frame(); else this.joined = new JoinedLines(this.lines.filter((l) => l.name === "look_edge")); }
  unmark() { for (const o of this.mark || []) { o.parent?.remove(o); o.geometry.dispose(); o.material.dispose(); } this.mark = []; }
  off() {
    this.unmark(); this.room = null; this.pick?.off(); this.pick = null; this.sizes?.off(); this.sizes = null; this.joined?.off(); this.joined = null;
    for (const l of this.lines) { l.parent?.remove(l); l.geometry.dispose(); } this.lines = []; for (const m of this.mat?.values() || []) m.dispose();
    const { k, was } = this; this.ink = null; if (this.lifted) { LIFTED.delete(this.lifted); this.lifted = null; } if (this.styled) { STYLED.delete(this.styled); this.styled = null; } if (this.scen) { DRAWINGS.delete(this.scen); PALE.delete(this.scen); DARK.delete(this.scen); } if (this.floors) { if (PAPERS.delete(this.floors) && k._scen === this.floors) k._floorColor?.(); this.floors = null; } if (this.named) { nameOutput(this.output, ""); this.named = this.output = null; } if (!was) return; this.was = null; if (this.moon && k._pictureMoon === this.moon) k._pictureMoon = null; if (k._renderer) k._renderer.toneMapping = was[0]; if (k._scen && k._scen.background === this.ground) k._scen.background = was[1];
  }
}
