// Decides whether the current commit should become a release.
// Usage: node release-plan.mjs <file with one tag per line, and when it was made in seconds> <file for the notes>
//
// Two channels. 1.2.0b1 is a beta: a pre-release on GitHub, which HACS and the Marketplace only offer to homes that have turned on
// "Pre-release" for Windowlit. 1.2.0 is stable and goes to everybody. The first beta tag starts the channels: from then on there are
// at least two weeks between two stable versions, except when the changelog says "## 1.2.1 - urgent". Without a beta all is as before.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const DAYS_BETWEEN_STABLE = 14, DAY = 86400;
const parse = (text) => /^v?(\d+)\.(\d+)\.(\d+)(?:b(\d+))?$/.exec(text)?.slice(1).map((n) => Number(n ?? Infinity));   // 1.2.0 comes after every 1.2.0b1
const isBeta = (v) => v[3] !== Infinity;
const compare = (a, b) => { const i = a.findIndex((n, k) => n !== b[k]); return i < 0 ? 0 : a[i] < b[i] ? -1 : 1; };
const headingOf = (lines, version) => lines.findIndex((line) => line.startsWith("## ") && line.slice(3).trim().split(/\s/)[0] === version);

// A beta without notes of its own has those of the version it leads to.
export function notesFor(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const own = headingOf(lines, version), start = own < 0 ? headingOf(lines, version.replace(/b\d+$/, "")) : own;
  if (start < 0) return "";
  const end = lines.findIndex((line, i) => i > start && line.startsWith("## "));
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n").trim();
}

export function plan({ version, tags: lines, changelog, approveMajor = "", now = Date.now() / 1000 }) {
  const wanted = parse(version);
  if (!wanted || version.startsWith("v")) throw new Error(`The manifest version must look like 1.2.3 or 1.2.3b1, not ${version}`);
  const made = new Map(lines.map((line) => line.split(/\s+/))), tags = [...made.keys()];
  if (tags.includes(`v${version}`)) return { reason: `v${version} is already tagged` };
  const released = tags.filter(parse).sort((a, b) => compare(parse(a), parse(b)));
  const stable = released.filter((tag) => !isBeta(parse(tag))).at(-1), latest = stable && parse(stable);
  // An urgent 1.0.3 may come while 1.1.0b1 is being tried out, so a stable version is only compared with stable ones.
  const before = isBeta(wanted) ? released.at(-1) : stable;
  if (before && compare(wanted, parse(before)) < 0) throw new Error(`${version} is older than ${before}`);
  if (wanted[0] > (latest?.[0] ?? 0) && approveMajor !== version) {
    return { reason: `${version} is a new major version. Run this workflow by hand and enter ${version} to approve it` };
  }
  const notes = notesFor(changelog, version);
  if (!notes) throw new Error(`CHANGELOG.md has no notes for ${version}`);
  if (isBeta(wanted)) return { tag: `v${version}`, notes, prerelease: true };
  const lineOfVersion = changelog.split(/\r?\n/).find((line) => line.startsWith(`## ${version} `)) ?? "";
  if (stable && released.some((tag) => isBeta(parse(tag))) && !/\burgent\b/i.test(lineOfVersion)) {
    const from = Number(made.get(stable)) + DAYS_BETWEEN_STABLE * DAY;
    if (!(now >= from)) {
      const day = Number.isFinite(from) ? new Date(from * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "an unknown time";
      return { reason: `${version} is stable and waits until ${day}, two weeks after ${stable}. Run this workflow by hand then, or write "## ${version} - urgent" in the changelog if it cannot wait` };
    }
  }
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
    if (result.prerelease) console.log("prerelease=true");
  } else {
    // Standard output holds only step outputs, so the explanation goes to standard error.
    console.error(`::notice::No release: ${result.reason}`);
  }
}
