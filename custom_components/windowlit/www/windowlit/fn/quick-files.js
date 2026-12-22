export function imageSources(base, stem) {
  const width = stem.includes("-portrait-") ? 1280 : 1920;
  return [960, width].map(size => base(stem + "-" + size + ".webp") + " " + size + "w").join(", ");
}

export const imageSet = (set) => (set === "plot" || set === "including" || set === "tomt") ? "tomt" : "hus";
