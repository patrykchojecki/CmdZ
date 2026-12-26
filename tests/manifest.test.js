const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const manifestPath = path.join(__dirname, "..", "manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

test("does not register Undo as a browser-scoped extension command", () => {
  assert.equal(manifest.commands, undefined);
});

test("loads the undo-safe listener in web pages and editable child frames", () => {
  assert.deepEqual(manifest.content_scripts, [
    {
      matches: ["http://*/*", "https://*/*"],
      js: ["content.js"],
      all_frames: true,
      match_about_blank: true,
      match_origin_as_fallback: true,
      run_at: "document_start",
    },
  ]);
});

test("keeps access limited to web pages and exposes no extension resources", () => {
  assert.deepEqual(manifest.permissions, ["sessions", "scripting"]);
  assert.deepEqual(manifest.host_permissions, [
    "http://*/*",
    "https://*/*",
  ]);
  assert.equal(manifest.web_accessible_resources, undefined);
  assert.equal(manifest.externally_connectable, undefined);
  assert.equal(manifest.incognito, "not_allowed");
  assert.equal(manifest.chrome_url_overrides, undefined);
});

test("provides a toolbar fallback where content scripts cannot run", () => {
  assert.equal(
    manifest.action.default_title,
    "Reopen the most recently closed tab",
  );
});

test("MV3 entry points and declared resources exist in the package source", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.minimum_chrome_version, "96");
  assert.ok(manifest.description.length <= 132);
  assert.match(manifest.description, /Command\+Z.*Ctrl\+Z/);
  assert.match(manifest.version, /^\d+\.\d+\.\d+(\.\d+)?$/);
  const files = [
    manifest.background.service_worker,
    ...manifest.content_scripts.flatMap((script) => script.js),
    ...Object.values(manifest.icons),
  ];
  for (const file of files) {
    assert.ok(fs.statSync(path.join(__dirname, "..", file)).size > 0, file);
  }
});
