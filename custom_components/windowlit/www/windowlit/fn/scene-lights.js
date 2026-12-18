
import { t } from "./lang.js";
export const sceneCount = (s) => [].concat(s?.attributes?.entity_id || []).filter((e) => String(e).startsWith("light.")).length;
export const sceneLamps = (h, s) => { const n = sceneCount(s); return n ? t(h, n === 1 ? "{n} lights" : "{n} lights", { n }) : ""; };
