
export function ink(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance + 0.05 >= Math.sqrt(0.0525) ? "#000" : "#fff";
}

export function sample(canvas, x, y, average) {
  const w = Math.min(5, canvas.width), h = Math.min(5, canvas.height);
  const left = Math.min(canvas.width - w, Math.max(0, x - 2));
  const top = Math.min(canvas.height - h, Math.max(0, y - 2));
  return average(canvas.getContext("2d").getImageData(left, top, w, h).data);
}
