const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../content.js"), "utf8");

function harness() {
  const listeners = new Map();
  const window = {
    addEventListener(type, listener, capture) {
      assert.equal(capture, true);
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener, capture) {
      assert.equal(capture, true);
      listeners.get(type)?.delete(listener);
    },
    dispatch(type, event = {}) {
      for (const listener of listeners.get(type) || []) listener(event);
    },
  };
  const timeouts = [];
  const messages = [];
  const document = {};
  const runtime = {
    id: "cmdz",
    sendMessage(message, callback) {
      messages.push(message.type);
      callback();
    },
  };
  const context = vm.createContext({
    window, document, chrome: { runtime },
    navigator: { platform: "MacIntel" },
    setTimeout(callback, delay) {
      assert.equal(delay, 0);
      timeouts.push(callback);
    },
  });
  return {
    window, document, runtime, listeners, messages, timeouts,
    install() { vm.runInContext(source, context); },
    keydown() {
      window.dispatch("keydown", { key: "z", metaKey: true, isTrusted: true });
    },
    flush() { while (timeouts.length) timeouts.shift()(); },
  };
}

test("installation is idle and repeated injection preserves one pending press", () => {
  const h = harness();
  h.install();
  assert.equal(h.timeouts.length, 0);
  assert.deepEqual(h.messages, []);
  h.keydown();
  h.install();
  h.flush();
  assert.deepEqual(h.messages, ["reopen-last-closed-tab"]);
  for (const listeners of h.listeners.values()) assert.equal(listeners.size, 1);
});

test("Chrome's native Undo availability protects edits even when both input events are hidden", () => {
  const h = harness();
  let available = true;
  const queries = [];
  h.document.queryCommandEnabled = (name) => {
    queries.push(name);
    return available;
  };
  h.install();
  h.window.dispatch("keydown", { key: "a", isTrusted: true });
  h.keydown();
  assert.equal(h.timeouts.length, 0);
  available = false;
  h.keydown();
  h.flush();
  assert.deepEqual(queries, ["undo", "undo"]);
  assert.deepEqual(h.messages, ["reopen-last-closed-tab"]);
});

test("without an Undo query the listener still respects either native event", () => {
  for (const type of ["beforeinput", "input"]) {
    const h = harness();
    if (type === "input") h.document.queryCommandEnabled = () => { throw new Error("Unavailable"); };
    h.install();
    h.keydown();
    h.window.dispatch(type, { inputType: "historyUndo", isTrusted: true });
    h.flush();
    assert.equal(h.messages.length, 0);
    h.keydown();
    h.flush();
    assert.equal(h.messages.length, 1);
  }
});

test("pagehide cancels all deferred presses and Back leaves the listener usable", () => {
  const h = harness();
  h.install();
  h.keydown();
  h.keydown();
  h.window.dispatch("pagehide", { persisted: true });
  h.window.dispatch("pageshow", { persisted: true });
  h.keydown();
  h.flush();
  assert.deepEqual(h.messages, ["reopen-last-closed-tab"]);
});

test("a stale extension context detaches without polling, DOM changes or errors", () => {
  for (const invalidate of [
    (runtime) => { runtime.id = undefined; },
    (runtime) => { runtime.sendMessage = () => { throw new Error("Invalidated"); }; },
  ]) {
    const h = harness();
    h.install();
    h.keydown();
    invalidate(h.runtime);
    assert.doesNotThrow(() => h.flush());
    h.keydown();
    assert.equal(h.timeouts.length, 0);
    assert.equal(h.messages.length, 0);
    for (const listeners of h.listeners.values()) assert.equal(listeners.size, 0);
  }
});
