// A slow screen draws the house in fewer pixels while a finger or the mouse turns it, and sharp again when it is let go.
// It is only done where it helps: the first time the frames are timed before and after, and a screen that is slow for another reason keeps its sharp picture.
// The middle frame counts, not the mean: one frame that waited for something else says nothing about the pixels.

/** SLOW: a frame every 30 ms or more is seen as jerks. A tap is over before FRAMES have been drawn, so it never changes the size.
 *  GLIDE: the house glides on for seconds after it is let go, too slowly to be worth a soft picture for longer than this. */
export const SLOW = 30, FRAMES = 6, SETTLE = 2, HELPS = 0.85, TURN_PR = 1, GLIDE = 400, TRIES = 2;
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

export class TurnSize {
  constructor() { this.on = false; this.helps = null; this.tries = 0; this._again(); }
  _again() { this.skip = 0; this.ms = []; this.last = 0; this.failed = false; }
  /** The most pixels per point the picture may have now. */
  limit(pr) { return this.on ? Math.min(pr, TURN_PR) : pr; }
  /** Once per frame, just before it is drawn. Returns true when the picture is to have another size.
   *  turning: a finger or the mouse holds the house. moving: something still moves after it was let go. pr: the pixels per point of the sharp picture. */
  frame(now, turning, moving, pr) {
    if (!turning) {
      this._again();
      if (!this.on) return false;
      this.freed ||= now;
      if (moving && now - this.freed < GLIDE) return false;
      this.on = false; return true;
    }
    this.freed = 0;
    const gap = this.last ? now - this.last : 0; this.last = now;
    if (gap <= 0 || gap > 1000 || this.helps === false || this.failed || pr <= TURN_PR || this.on && this.helps) return false;
    if (this.on && this.skip++ < SETTLE) return false;   // the first frames in a new size also make room for it
    this.ms.push(gap);
    if (this.ms.length < FRAMES) return false;
    const ms = middle(this.ms); this.ms = [];
    if (!this.on) { if (ms < SLOW) return false; this.before = ms; this.on = true; this.skip = 0; return true; }
    if (ms < this.before * HELPS) { this.helps = true; return false; }
    if (++this.tries >= TRIES) this.helps = false;
    this.failed = true; this.on = false; return true;
  }
}
