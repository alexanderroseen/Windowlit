// SCEN-1a: hur många lampor en HA-scen styr (attributet entity_id); "" när scenen inte säger något
import { t } from "./sprak.js";
export const sceneCount = (s) => [].concat(s?.attributes?.entity_id || []).filter((e) => String(e).startsWith("light.")).length;
export const sceneLamps = (h, s) => { const n = sceneCount(s); return n ? t(h, n === 1 ? "{n} lampa" : "{n} lampor", { n }) : ""; };
