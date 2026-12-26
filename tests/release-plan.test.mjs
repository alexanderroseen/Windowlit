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
