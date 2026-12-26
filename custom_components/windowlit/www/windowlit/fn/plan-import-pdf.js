/* A PDF with a floor plan: one page of it becomes the picture that is drawn on. No browser can draw a PDF on a canvas by itself, so pdf.js (Mozilla, Apache-2.0,
   ../pdf.min.js and ../pdf.worker.min.js) does it. It is large and is fetched only when a PDF is chosen. Nothing is sent anywhere, and scripts in a PDF are never run. */
import { say } from "./lang.js";

export const LIMITS = { file: 100 * 1048576, side: 4000 };
const fail = (s, v) => { throw new Error(v ? say(s, v) : s); };

/** The reasons pdf.js gives, in words that say what to do. */
export function refusal(e) {
  const name = (e && e.name) || "", m = String((e && e.message) || e);
  if (name === "PasswordException") return "the PDF is locked with a password. Open it, print it to a new PDF without one and choose that";
  if (name === "InvalidPDFException" || name === "FormatError" || name === "UnknownErrorException" || /invalid pdf|bad xref|page dictionary/i.test(m)) return "the PDF is damaged. Open it in another program, save it again and choose the new file";
  if (/dynamically imported module|module script|import/i.test(m) && name === "TypeError") return "the part of Windowlit that reads PDF files could not be loaded. Check the connection and try again";
  if (e instanceof TypeError || e instanceof ReferenceError || e instanceof RangeError) return "the page could not be drawn. Open the PDF in another program, save the page as a picture and choose that";
  return m;
}

let lib = null;
function library() {
  return (lib ||= import("../pdf.min.js").then((m) => { m.GlobalWorkerOptions.workerSrc = new URL("../pdf.worker.min.js", import.meta.url).href; return m; }).catch((e) => { lib = null; throw e; }));
}

/** Opens the file -> { pages, picture(n, side, canvas), close() }. */
export async function open(file, limits = LIMITS) {
  if (!file.size) fail("the file is empty"); if (file.size > limits.file) fail("the file is larger than {n} MB", { n: Math.round(limits.file / 1048576) });
  const L = await library().catch((e) => fail(refusal(e))), task = L.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, enableXfa: false, useSystemFonts: true, verbosity: 0 });
  let doc; try { doc = await task.promise; } catch (e) { task.destroy(); fail(refusal(e)); }
  if (!doc.numPages) { task.destroy(); fail("the PDF has no pages"); }
  return {
    pages: doc.numPages,
    /** Page n on the canvas, its longer side as many pixels as asked for. */
    async picture(n, side = limits.side, canvas = document.createElement("canvas")) {
      try {
        const page = await doc.getPage(n), one = page.getViewport({ scale: 1 }), long = Math.max(one.width, one.height); if (!(long > 0)) fail("the page is empty");
        const view = page.getViewport({ scale: side / long }); canvas.width = Math.max(1, Math.round(view.width)); canvas.height = Math.max(1, Math.round(view.height));
        await page.render({ canvasContext: canvas.getContext("2d"), viewport: view, background: "#fff" }).promise; page.cleanup(); return canvas;
      } catch (e) { fail(refusal(e)); }
    },
    close: () => task.destroy(),
  };
}

/** The chosen page as a picture file with the name of the PDF. */
export async function pageFile(pdf, n, name, limits = LIMITS) {
  const c = await pdf.picture(n, limits.side), blob = await new Promise((ok) => c.toBlob(ok, "image/png")); c.width = c.height = 1;   // phones keep the memory of a canvas for a long time
  if (!blob) fail("the image could not be encoded"); return new File([blob], name.replace(/\.pdf$/i, "") + ".png", { type: "image/png" });
}
