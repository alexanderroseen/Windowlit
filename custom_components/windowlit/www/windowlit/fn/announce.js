// What a screen reader is told. The panels rebuild their markup at every change, and a live region that is
// itself replaced is read twice or not at all. So the region stays in place, and only its text changes.

const WAIT = 700;

export class Announcer {
  constructor(root) {
    const el = (this.el = document.createElement("p")); el.className = "dolt sgsay";
    el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    root.appendChild(el); this.keyName = null; this.timer = 0;
  }

  // key says what the text is about: the same key is not told again. The first one is only remembered,
  // since whoever opens the panel reads it anyway; now = true tells that one too.
  tell(key, text, now = false) {
    if (key === this.keyName) return;
    const first = this.keyName === null; this.keyName = key; clearTimeout(this.timer);
    if ((first && !now) || !text) return;
    this.timer = setTimeout(() => { this.el.textContent = text; }, WAIT);   // a lamp that flips back and forth is one message
  }

  forget() { this.keyName = null; clearTimeout(this.timer); this.el.textContent = ""; }
}

export const plain = (html) => String(html).replace(/<[^>]*>/g, " ").replace(/&(amp|lt|gt|quot|#39);/g, (_, c) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[c]).replace(/\s+/g, " ").replace(/ ([.,])/g, "$1").trim();

// An open door or an alarm is told each time it changes. Lights and calm only when the house goes from one to the other.
export const levelKey = (B) => (B.level === "alarm" || B.level === "isOpen" ? `${B.level}:${B.sentence}` : B.level);
