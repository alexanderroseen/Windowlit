/** The size in metres of a sign that hangs in the house: size from afar, and near by never more than most pixels on a picture that is height pixels high. A sign of a fixed size in metres covers the wall when somebody goes close to it. */
export function signSize(cam, height, at, size, most) {
  const seen = cam.isPerspectiveCamera ? 2 * cam.position.distanceTo(at) * Math.tan(cam.fov * Math.PI / 360) : cam.top - cam.bottom;
  return Math.min(size, most * seen / (cam.zoom || 1) / Math.max(1, height));
}
