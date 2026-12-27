import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { notesFor, plan } from "../.github/scripts/release-plan.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const changelog = "# Log\n\n## 1.3.0 - today\n\nNew things.\n\n## 1.2.0\n\nOld things.\n";
const tags = ["v1.2.0", "v0.9.10", "latest"];

test("a new version with notes is released", () => {
  assert.deepEqual(plan({ version: "1.3.0", tags, changelog }), { tag: "v1.3.0", notes: "New things." });
});

test("an existing tag is never released again", () => {
  assert.equal(plan({ version: "1.2.0", tags, changelog }).tag, undefined);
});

test("a new major version waits for approval of that exact version", () => {
  const major = { version: "2.0.0", tags, changelog: "## 2.0.0\nBig." };
  assert.match(plan(major).reason, /major/);
  assert.equal(plan({ ...major, approveMajor: "2.0.1" }).tag, undefined);
  assert.equal(plan({ ...major, approveMajor: "2.0.0" }).tag, "v2.0.0");
  assert.match(plan({ version: "1.0.0", tags: ["v0.2.5"], changelog: "## 1.0.0\nFirst." }).reason, /major/);
});

test("older versions, malformed versions and missing notes stop the release", () => {
  assert.throws(() => plan({ version: "1.1.9", tags, changelog }), /older/);
  for (const version of ["1.3", "v1.3.0", "1.3.0-beta", "1.3.0\ntag=x"]) assert.throws(() => plan({ version, tags, changelog }));
  assert.throws(() => plan({ version: "1.2.1", tags, changelog }), /CHANGELOG/);
});

const DAY = 86400, NOW = 1800000000, at = (tag, days) => `${tag} ${NOW - days * DAY}`;
const notes = "# Log\n\n## 1.3.0\n\nNew things.\n\n## 1.2.1\n\nMended.\n";
const ask = (version, tags, log = notes) => plan({ version, tags, changelog: log, now: NOW });

test("a beta is a pre-release with the notes of the version it leads to, or its own", () => {
  assert.deepEqual(ask("1.3.0b1", [at("v1.2.0", 1)]), { tag: "v1.3.0b1", notes: "New things.", prerelease: true });
  assert.equal(ask("1.3.0b10", [at("v1.2.0", 9), at("v1.3.0b9", 0)]).tag, "v1.3.0b10", "a beta does not wait, and 10 comes after 9");
  assert.equal(ask("1.3.0b2", [at("v1.2.0", 9), at("v1.3.0b1", 1)], notes.replace("## 1.3.0", "## 1.3.0b2\n\nSmaller.\n\n## 1.3.0")).notes, "Smaller.");
  assert.equal(ask("1.3.0b1", [at("v1.3.0b1", 1)]).tag, undefined);
  assert.throws(() => ask("1.3.0b1", [at("v1.3.0b2", 1)]), /older than v1.3.0b2/);
  assert.throws(() => ask("1.3.0b1", [at("v1.3.0", 1)]), /older than v1.3.0/);
  assert.match(ask("2.0.0b1", [at("v1.3.0", 99)], "## 2.0.0\nBig.").reason, /major/);
});

test("nothing changes until there is a beta: two stable versions may come on the same day", () => {
  assert.equal(ask("1.3.0", [at("v1.2.0", 0)]).tag, "v1.3.0");
});

test("with a beta there are two weeks between two stable versions, unless one is urgent", () => {
  const tags = [at("v1.2.0", 13.9), at("v1.3.0b1", 3), at("v1.1.0", 40)];
  assert.match(ask("1.3.0", tags).reason, /waits until 2027-01-15 \d\d:\d\d UTC, two weeks after v1\.2\.0/);
  assert.deepEqual(ask("1.3.0", [at("v1.2.0", 14), tags[1]]), { tag: "v1.3.0", notes: "New things." });
  assert.equal(ask("1.2.1", tags).tag, undefined);
  assert.equal(ask("1.2.1", tags, notes.replace("## 1.2.1", "## 1.2.1 - urgent")).tag, "v1.2.1", "also while a later version is tried out");
  assert.equal(ask("1.2.1", tags, notes.replace("Mended", "urgent")).tag, undefined, "only the heading counts");
  assert.equal(ask("1.3.0", ["v1.2.0", "v1.3.0b1"]).tag, undefined, "a tag without a time does not open the door");
});

test("the workflow gives the plan its times and tells GitHub which releases are betas", () => {
  const steps = read(".github/workflows/release.yaml");
  assert.ok(steps.includes('git tag --list --format="%(refname:short) %(creatordate:unix)"'));
  assert.ok(steps.includes("PRERELEASE: ${{ steps.plan.outputs.prerelease }}") && steps.includes('gh release create "$TAG" ${PRERELEASE:+--prerelease} '));
});

test("the packaged version has release notes", () => {
  const { version } = JSON.parse(read("custom_components/windowlit/manifest.json"));
  assert.notEqual(notesFor(read("CHANGELOG.md"), version), "");
});

test("only the release job may write, and it needs every check", () => {
  for (const file of readdirSync(new URL("../.github/workflows/", import.meta.url))) {
    const text = read(`.github/workflows/${file}`);
    assert.match(text, /^permissions:/m, file);
    const writes = text.match(/^ +[\w-]+: write$/gm) || [];
    assert.deepEqual(writes.map((line) => line.trim()),
      file === "release.yaml" ? ["contents: write"] : file === "codeql.yaml" ? ["security-events: write"] : file === "demo-site.yaml" ? ["pages: write", "id-token: write"] : [], file);
  }
  const placed = ".github/workflows/demo-site.yaml", demo = read(existsSync(new URL("../" + placed, import.meta.url)) ? placed : "../demo-site/demo-site.yaml");   // the page is only published by hand, from main, and its job can write nothing in the repository
  assert.match(demo, /^on:\r?\n  workflow_dispatch:/m); assert.doesNotMatch(demo, /^  (push|schedule|release|pull_request\w*|workflow_run):/m); assert.match(demo, /if: inputs\.publish && github\.ref == 'refs\/heads\/main'/); assert.doesNotMatch(demo, /contents: write/);
  assert.match(read(".github/workflows/release.yaml"), /needs: \[tests, hacs, hassfest\]/);
});

test("HACS downloads the file that the release makes", () => {
  const { zip_release, filename } = JSON.parse(read("hacs.json")), steps = read(".github/workflows/release.yaml");
  assert.equal(zip_release, true);
  assert.ok(steps.includes(`pack_modules.py zip . "$RUNNER_TEMP/${filename}"`), "made");
  assert.match(steps, new RegExp(`gh release create .*"\\$RUNNER_TEMP/${filename.replace(".", "\\.")}"`), "in the same command as the release, so that no release is without it");
});
