/** The picture in a new size. A canvas that gets a new size is emptied at once, and the browser tells about the size after the frames of the moment have been drawn.
 *  Waiting for the next frame therefore shows an empty picture in between: a flash on a phone every time the keyboard or the browser's bars change the height. */

/** Is the size another one than the picture already has? */
export function sizeIsNew(renderer, w, h, pr) {
  const now = renderer.getSize({ x: 0, y: 0, set(x, y) { this.x = x; this.y = y; return this; } });
  return Math.floor(now.x) !== Math.floor(w) || Math.floor(now.y) !== Math.floor(h) || Math.abs(renderer.getPixelRatio() - pr) > 1e-6;
}

/** What the card does when its frame may have a new size: nothing is emptied without need, and what is emptied is drawn before it is shown. */
export function frameResized(card) {
  if (!card._size(true) || card._looking) return card._drawNow();   // while the house is made ready something lies over it, and its surfaces are prepared before they are drawn
  if (!card._scen || card._visible === false || card._paused) return;
  if (card._raf) { cancelAnimationFrame(card._raf); card._raf = 0; }
  card._frame();
}
