/* A part of Settings that is folded away under a row: the row says what is chosen, so that nobody has to open it to see. */
/** isOpen: the Set of what is folded out, kept by Settings, which hears data-grp. title and now: HTML. */
export const foldRow = (isOpen, id, title, now, inner, more = "") => `<details class="fngrp" data-grp="${id}"${more}${isOpen?.has(id) ? " open" : ""}><summary>${title}${now ? `<small>${now}</small>` : ""}</summary>${inner}</details>`;
