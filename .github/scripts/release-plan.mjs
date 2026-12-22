// Decides whether the current commit should become a release.
// Usage: node release-plan.mjs <file with one tag per line> <file for the notes>
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const parse = (text) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(text)?.slice(1).map(Number);
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

export function notesFor(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex((line) => line.startsWith("## ") && line.slice(3).trim().split(/\s/)[0] === version);
  if (start < 0) return "";
  const end = lines.findIndex((line, i) => i > start && line.startsWith("## "));
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n").trim();
}

export function plan({ version, tags, changelog, approveMajor = "" }) {
  const wanted = parse(version);
  if (!wanted || version.startsWith("v")) throw new Error(`The manifest version must look like 1.2.3, not ${version}`);
  if (tags.includes(`v${version}`)) return { reason: `v${version} is already tagged` };
  const latest = tags.map(parse).filter(Boolean).sort(compare).at(-1);
  if (latest && compare(wanted, latest) < 0) throw new Error(`${version} is older than v${latest.join(".")}`);
  if (wanted[0] > (latest?.[0] ?? 0) && approveMajor !== version) {
    return { reason: `${version} is a new major version. Run this workflow by hand and enter ${version} to approve it` };
  }
  const notes = notesFor(changelog, version);
  if (!notes) throw new Error(`CHANGELOG.md has no notes for ${version}`);
  return { tag: `v${version}`, notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [tagFile, notesFile] = process.argv.slice(2);
  const result = plan({
    version: JSON.parse(readFileSync("custom_components/windowlit/manifest.json", "utf8")).version,
    tags: readFileSync(tagFile, "utf8").split(/\r?\n/).filter(Boolean),
    changelog: readFileSync("CHANGELOG.md", "utf8"),
    approveMajor: process.env.APPROVE_MAJOR,
  });
  if (result.tag) {
    writeFileSync(notesFile, result.notes + "\n");
    console.log(`tag=${result.tag}`);
  } else {
    // Standard output holds only step outputs, so the explanation goes to standard error.
    console.error(`::notice::No release: ${result.reason}`);
  }
}
