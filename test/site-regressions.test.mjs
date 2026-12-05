import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
const sources = walk(path.join(root, "src")).filter((file) => /\.(astro|ts|css)$/.test(file));
const read = (file) => readFileSync(file, "utf8");

test("every page of the site exists", () => {
  const pages = [
    "index", "network", "network/grove", "network/pavilion", "network/reserve",
    "our-story", "partners", "commitments", "contact", "contact/thanks",
    "privacy", "terms", "404", "locations", "location",
  ];
  for (const page of pages) assert.ok(existsSync(path.join(root, "src/pages", `${page}.astro`)), page);
});

test("copy follows the brand voice rules", () => {
  for (const file of sources) {
    const text = read(file);
    assert.doesNotMatch(text, /—/, `${file} contains an em dash`);
    assert.doesNotMatch(text, /Current Mile Summit/, `${file} says "Current Mile Summit"`);
    assert.doesNotMatch(text, /Driver's Lounge/, `${file} capitalizes driver's lounge`);
    assert.doesNotMatch(text, /Host a Current Mile/i, `${file} uses Current Mile as a descriptor`);
  }
});

test("retired material stays out", () => {
  for (const file of sources) {
    const text = read(file);
    assert.doesNotMatch(text, /Summit/, `${file} mentions the retired Summit format`);
    assert.doesNotMatch(text, /ChargeVia/, `${file} mentions ChargeVia, which is now Grove`);
    assert.doesNotMatch(text, /Reichgelt/, `${file} mentions a retired team member`);
    assert.doesNotMatch(text, /\b(Trailhead|Waystation|Basecamp)s?\b/, `${file} uses a Rangeway format name`);
    assert.doesNotMatch(text, /\bRangeway\b(?! Energy, Inc)/, `${file} uses the Rangeway name outside the legal entity`);
    assert.doesNotMatch(text, /@rangeway\.co\b/, `${file} uses a rangeway.co email address`);
  }
});

test("brand tokens match the September 2026 kit", () => {
  const css = read(path.join(root, "src/styles/global.css")).toLowerCase();
  for (const hex of ["#505b4d", "#f5ebdd", "#282a29", "#f4a855"]) assert.ok(css.includes(hex), hex);
});

test("the cm.rangeway.co preview stays noindexed", () => {
  const layout = read(path.join(root, "src/layouts/Base.astro"));
  assert.match(layout, /SITE\.noindex && <meta name="robots" content="noindex, nofollow"/);
});
