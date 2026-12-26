const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createBackgroundController,
  installBackground,
} = require("../background.js");

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, resolve, reject };
}

function eventChannel() {
  const listeners = [];

  return {
    addListener(listener) {
      listeners.push(listener);
    },
    listeners,
  };
}

function chromeHarness(overrides = {}) {
  const restoredSessionIds = [];
  const scriptInjections = [];
  const chromeApi = {
    action: { onClicked: eventChannel() },
    runtime: {
      id: "cmdz",
      getManifest: () => require("../manifest.json"),
      onMessage: eventChannel(),
      onStartup: eventChannel(),
    },
    scripting: {
      async executeScript(injection) {
        scriptInjections.push(injection);
      },
    },
    sessions: {
      async getRecentlyClosed() {
        return [];
      },
      async restore(sessionId) {
        restoredSessionIds.push(sessionId);
      },
    },
    tabs: {
      async query() {
        return [];
      },
    },
    ...overrides,
  };

  return { chromeApi, restoredSessionIds, scriptInjections };
}

test("restores the newest recently closed individual tab", async () => {
  const harness = chromeHarness({
    sessions: {
      async getRecentlyClosed() {
        return [
          { window: { sessionId: "window-session" } },
          { tab: {} },
          { tab: { sessionId: "" } },
          { tab: { sessionId: 123 } },
          { tab: { sessionId: "tab-session" } },
          { tab: { sessionId: "older-tab-session" } },
        ];
      },
      async restore(sessionId) {
        harness.restoredSessionIds.push(sessionId);
      },
    },
  });
  const controller = createBackgroundController(harness.chromeApi);

  assert.equal(await controller.reopenLastClosedTab(), true);
  assert.deepEqual(harness.restoredSessionIds, ["tab-session"]);
});

test("reports when there is no individual tab to restore", async () => {
  const harness = chromeHarness({
    sessions: {
      async getRecentlyClosed() {
        return [{ window: { sessionId: "window-session" } }];
      },
      async restore(sessionId) {
        harness.restoredSessionIds.push(sessionId);
      },
    },
  });
  const controller = createBackgroundController(harness.chromeApi);

  assert.equal(await controller.reopenLastClosedTab(), false);
  assert.deepEqual(harness.restoredSessionIds, []);
});

test("serializes rapid restores so each request restores a different tab", async () => {
  const firstRestore = deferred();
  const sessions = ["newest", "older"];
  const restored = [];
  const harness = chromeHarness({
    sessions: {
      async getRecentlyClosed() {
        return sessions.map((sessionId) => ({ tab: { sessionId } }));
      },
      async restore(sessionId) {
        restored.push(sessionId);
        if (restored.length === 1) await firstRestore.promise;
        assert.equal(sessions.shift(), sessionId);
      },
    },
  });
  const controller = createBackgroundController(harness.chromeApi);
  const first = controller.reopenLastClosedTab();
  const second = controller.reopenLastClosedTab();
  // Observe both promises immediately, including the pre-fix rejection.
  const results = Promise.allSettled([first, second]);
  await new Promise(setImmediate);
  firstRestore.resolve();

  assert.deepEqual(await results, [
    { status: "fulfilled", value: true },
    { status: "fulfilled", value: true },
  ]);
  assert.deepEqual(restored, ["newest", "older"]);
});

test("a failed restore does not block later requests", async () => {
  let attempts = 0;
  const harness = chromeHarness({
    sessions: {
      async getRecentlyClosed() {
        return [{ tab: { sessionId: "tab-session" } }];
      },
      async restore() {
        if (++attempts === 1) throw new Error("Session no longer available");
      },
    },
  });
  const controller = createBackgroundController(harness.chromeApi);
  await assert.rejects(controller.reopenLastClosedTab());
  assert.equal(await controller.reopenLastClosedTab(), true);
});

function workerHarness() {
  const events = new Map();
  return {
    addEventListener(name, callback) {
      assert.equal(events.has(name), false);
      events.set(name, callback);
    },
    activate() {
      let work;
      events.get("activate")({ waitUntil(task) { work = task; } });
      assert.ok(work instanceof Promise, "Activation needs to wait for injections");
      return work;
    },
  };
}

const shortcut = { type: "reopen-last-closed-tab" };
const sender = { id: "cmdz", tab: { id: 4 } };

function sendShortcut(controller) {
  return new Promise((resolve) => {
    assert.equal(controller.handleMessage(shortcut, sender, resolve), true);
  });
}

test("only messages from this extension in regular browser tabs can restore", async () => {
  const harness = chromeHarness();
  const controller = createBackgroundController(harness.chromeApi);
  let queries = 0;
  harness.chromeApi.sessions.getRecentlyClosed = async () => {
    queries++;
    return [{ tab: { sessionId: "valid" } }];
  };
  for (const [message, source] of [
    [null, sender],
    [{ type: "unrelated" }, sender],
    [{ type: "repair-shortcut-listener" }, sender],
    [shortcut, {}],
    [shortcut, { ...sender, id: "other-extension" }],
    [shortcut, { ...sender, tab: undefined }],
    [shortcut, { ...sender, tab: { id: -1 } }],
    [shortcut, { ...sender, tab: { id: 4, incognito: true } }],
  ]) {
    assert.equal(controller.handleMessage(message, source, assert.fail), false);
  }
  assert.equal(queries, 0);
  assert.deepEqual(await sendShortcut(controller), { restored: true });
  assert.deepEqual(harness.restoredSessionIds, ["valid"]);
});

test("empty sessions and API failures both close the response channel", async () => {
  const { chromeApi } = chromeHarness();
  const controller = createBackgroundController(chromeApi);
  assert.deepEqual(await sendShortcut(controller), { restored: false });
  chromeApi.sessions.getRecentlyClosed = async () => { throw new Error("Unavailable"); };
  assert.deepEqual(await sendShortcut(controller), { restored: false });
  chromeApi.sessions.getRecentlyClosed = async () => [{ tab: { sessionId: "gone" } }];
  chromeApi.sessions.restore = async () => { throw new Error("Tab already restored"); };
  assert.deepEqual(await sendShortcut(controller), { restored: false });
});

test("toolbar and keyboard requests share the same restore queue", async () => {
  const { chromeApi, restoredSessionIds } = chromeHarness();
  const first = deferred();
  const sessions = ["newest", "older"];
  chromeApi.sessions.getRecentlyClosed = async () =>
    sessions.map((sessionId) => ({ tab: { sessionId } }));
  chromeApi.sessions.restore = async (id) => {
    restoredSessionIds.push(id);
    if (id === "newest") await first.promise;
    assert.equal(sessions.shift(), id);
  };

  const controller = installBackground(chromeApi, workerHarness());
  assert.deepEqual(chromeApi.runtime.onMessage.listeners, [controller.handleMessage]);
  assert.equal(chromeApi.action.onClicked.listeners.length, 1);
  const click = chromeApi.action.onClicked.listeners[0];
  click({ incognito: true });
  click({ id: 7 });
  const result = sendShortcut(controller);
  await new Promise(setImmediate);
  assert.deepEqual(restoredSessionIds, ["newest"]);
  first.resolve();
  assert.deepEqual(await result, { restored: true });
  assert.deepEqual(restoredSessionIds, ["newest", "older"]);
});

test("activation and startup cover loaded web tabs, ordinary worker wakes do no scanning", async () => {
  const worker = workerHarness();
  const queries = [];
  const { chromeApi, scriptInjections } = chromeHarness({
    tabs: {
      async query(options) {
        queries.push(options);
        return [{ id: 4 }, { id: undefined }, { id: -1 }, { id: 7 }];
      },
    },
  });
  installBackground(chromeApi, worker);
  assert.equal(queries.length, 0);
  await worker.activate();
  assert.equal(chromeApi.runtime.onStartup.listeners.length, 1);
  await chromeApi.runtime.onStartup.listeners[0]();
  assert.equal(queries.length, 2);
  for (const query of queries) {
    assert.deepEqual(query, { discarded: false, url: ["http://*/*", "https://*/*"] });
  }
  assert.deepEqual(scriptInjections, [4, 7, 4, 7].map((tabId) => ({
    target: { tabId, allFrames: true },
    files: ["content.js"],
    injectImmediately: true,
  })));
});

test("a restricted or closed tab does not block other tabs or trigger a retry", async () => {
  const injected = [];
  const { chromeApi } = chromeHarness({
    tabs: { async query() { return [{ id: 1 }, { id: 2 }, { id: 3 }]; } },
    scripting: {
      async executeScript({ target }) {
        injected.push(target.tabId);
        if (target.tabId === 2) throw new Error("Cannot access tab");
      },
    },
  });
  await createBackgroundController(chromeApi).injectShortcutListenerIntoOpenTabs();
  assert.deepEqual(injected, [1, 2, 3]);
});

test("Chrome versions without injectImmediately still attach to existing tabs", async () => {
  const { chromeApi, scriptInjections } = chromeHarness({
    tabs: { async query() { return [{ id: 11 }]; } },
    scripting: {
      executeScript(options) {
        if ("injectImmediately" in options) throw new TypeError("Unexpected property");
        scriptInjections.push(options);
        return Promise.resolve([]);
      },
    },
  });
  await createBackgroundController(chromeApi).injectShortcutListenerIntoOpenTabs();
  assert.deepEqual(scriptInjections, [{ target: { tabId: 11, allFrames: true }, files: ["content.js"] }]);
});
