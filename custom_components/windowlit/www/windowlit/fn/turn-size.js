// A slow screen draws the house in fewer pixels while a finger or the mouse turns it, and sharp again when it is let go.
// It is only done where it helps: the first time the frames are timed before and after, and a screen that is slow for another reason keeps its sharp picture.
// The middle frame counts, not the mean: one frame that waited for something else says nothing about the pixels.
// The first step is small: three quarters looks the same. With one pixel per point a tree far away loses its twigs and a railing its bars,
// so that is only for a screen that still jerks a lot after the first step.

/** SLOW: a frame every 30 ms or more is seen as jerks. A tap is over before FRAMES have been drawn, so it never changes the size.
 *  GLIDE: the house glides on for seconds after it is let go, too slowly to be worth a soft picture for longer than this.
 *  PART: how much of the sharp picture the first step keeps. VERY: still this slow after it, and the second step is tried. */
export const SLOW = 30, VERY = 45, FRAMES = 6, SETTLE = 2, HELPS = 0.85, TURN_PR = 1, PART = 0.75, GLIDE = 400, TRIES = 2;
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

export class TurnSize {
  /** step: 0 sharp, 1 a little smaller, 2 one pixel per point. helps, deep: what is known about the first and the second step. */
  constructor() { this.step = 0; this.helps = null; this.deep = null; this.tries = 0; this._again(); }
  _again() { this.skip = 0; this.ms = []; this.last = 0; this.done = false; }
  _to(step) { this.step = step; this.skip = 0; return true; }
  get on() { return this.step > 0; }
  /** The most pixels per point the picture may have now. */
  limit(pr) { return this.step ? Math.min(pr, this.step > 1 ? TURN_PR : Math.max(TURN_PR, pr * PART)) : pr; }
  /** Once per frame, just before it is drawn. Returns true when the picture is to have another size.
   *  turning: a finger or the mouse holds the house. moving: something still moves after it was let go. pr: the pixels per point of the sharp picture. */
  frame(now, turning, moving, pr) {
    if (!turning) {
      this._again();
      if (!this.on) return false;
      this.freed ||= now;
      if (moving && now - this.freed < GLIDE) return false;
      return this._to(0);
    }
    this.freed = 0;
    const gap = this.last ? now - this.last : 0; this.last = now;
    if (gap <= 0 || gap > 1000 || this.helps === false || this.done || pr <= TURN_PR) return false;
    if (this.on && this.skip++ < SETTLE) return false;   // the first frames in a new size also make room for it
    this.ms.push(gap);
    if (this.ms.length < FRAMES) return false;
    const ms = middle(this.ms), better = ms < this.before * HELPS; this.ms = [];
    if (!this.on) { if (ms < SLOW) return false; this.before = ms; return this._to(this.deep ? 2 : 1); }
    if (this.step > 1) { this.done = true; this.deep ??= better; return !this.deep && this._to(1); }
    if (this.helps === null && !better) {
      if (++this.tries >= TRIES) this.helps = false;
      this.done = true; return this._to(0);
    }
    this.helps = true;
    if (ms >= VERY && this.deep === null && pr * PART > TURN_PR) { this.before = ms; return this._to(2); }
    this.done = true; return false;
  }
}
