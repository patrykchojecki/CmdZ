const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createShortcutController,
  isUndoShortcut,
} = require("../content.js");

function keyEvent(properties = {}) {
  return {
    key: "z",
    altKey: false,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    defaultPrevented: false,
    isComposing: false,
    isTrusted: true,
    repeat: false,
    ...properties,
  };
}

function beforeInputEvent(properties = {}) {
  return {
    inputType: "historyUndo",
    isTrusted: true,
    ...properties,
  };
}

function controllerHarness(platform = "macOS", canUndo = () => false) {
  const scheduled = [];
  let restoreCount = 0;
  const controller = createShortcutController({
    platform,
    canUndo,
    restore: () => {
      restoreCount += 1;
    },
    schedule: (callback) => {
      scheduled.push(callback);
    },
  });

  return {
    controller,
    flush() {
      while (scheduled.length) {
        scheduled.shift()();
      }
    },
    get restoreCount() {
      return restoreCount;
    },
    get scheduledCount() {
      return scheduled.length;
    },
  };
}

test("recognizes the native undo shortcut for each desktop platform", () => {
  assert.equal(
    isUndoShortcut(keyEvent({ metaKey: true }), "macOS"),
    true,
  );
  assert.equal(
    isUndoShortcut(keyEvent({ ctrlKey: true }), "Windows"),
    true,
  );
  assert.equal(
    isUndoShortcut(keyEvent({ ctrlKey: true }), "Linux"),
    true,
  );
  assert.equal(
    isUndoShortcut(keyEvent({ metaKey: true }), "Windows"),
    false,
  );
});

test("does not treat modified or unrelated shortcuts as undo", () => {
  assert.equal(
    isUndoShortcut(keyEvent({ metaKey: true, shiftKey: true }), "macOS"),
    false,
  );
  assert.equal(
    isUndoShortcut(keyEvent({ metaKey: true, altKey: true }), "macOS"),
    false,
  );
  assert.equal(
    isUndoShortcut(keyEvent({ key: "x", metaKey: true }), "macOS"),
    false,
  );
});

test("defers restoration until the page has had a chance to undo", () => {
  const harness = controllerHarness();

  harness.controller.handleKeydown(keyEvent({ metaKey: true }));

  assert.equal(harness.restoreCount, 0);
  assert.equal(harness.scheduledCount, 1);
});

test("restores a tab when the page does not handle undo", () => {
  const harness = controllerHarness();

  harness.controller.handleKeydown(keyEvent({ metaKey: true }));
  harness.flush();

  assert.equal(harness.restoreCount, 1);
});

test("does not restore when a page prevents the shortcut", () => {
  const harness = controllerHarness();
  const event = keyEvent({ metaKey: true });

  harness.controller.handleKeydown(event);
  event.defaultPrevented = true;
  harness.flush();

  assert.equal(harness.restoreCount, 0);
});

test("does not restore when native undo emits historyUndo", () => {
  const harness = controllerHarness();

  harness.controller.handleKeydown(keyEvent({ metaKey: true }));
  harness.controller.handleInput(beforeInputEvent());
  harness.flush();

  assert.equal(harness.restoreCount, 0);
});

test("restores after unrelated input when no undo occurred", () => {
  const harness = controllerHarness();

  harness.controller.handleKeydown(keyEvent({ metaKey: true }));
  harness.controller.handleInput(
    beforeInputEvent({ inputType: "insertText" }),
  );
  harness.flush();

  assert.equal(harness.restoreCount, 1);
});

test("ignores synthetic shortcut and undo events created by websites", () => {
  const syntheticShortcutHarness = controllerHarness();
  syntheticShortcutHarness.controller.handleKeydown(
    keyEvent({ isTrusted: false, metaKey: true }),
  );
  syntheticShortcutHarness.flush();
  assert.equal(syntheticShortcutHarness.restoreCount, 0);

  const syntheticUndoHarness = controllerHarness();
  syntheticUndoHarness.controller.handleKeydown(
    keyEvent({ metaKey: true }),
  );
  syntheticUndoHarness.controller.handleInput(
    beforeInputEvent({ isTrusted: false }),
  );
  syntheticUndoHarness.flush();
  assert.equal(syntheticUndoHarness.restoreCount, 1);
});

test("leaves composing and held shortcuts entirely to the page", () => {
  const harness = controllerHarness();

  harness.controller.handleKeydown(
    keyEvent({ isComposing: true, metaKey: true }),
  );
  harness.controller.handleKeydown(
    keyEvent({ metaKey: true, repeat: true }),
  );
  harness.flush();

  assert.equal(harness.restoreCount, 0);
  assert.equal(harness.scheduledCount, 0);
});

test("canceled native beforeinput still belongs to the editor", () => {
  const harness = controllerHarness();
  harness.controller.handleKeydown(keyEvent({ metaKey: true }));
  harness.controller.handleInput(beforeInputEvent({ defaultPrevented: true }));
  harness.flush();
  assert.equal(harness.restoreCount, 0);
});

test("a later shortcut can restore after a native Undo", () => {
  const harness = controllerHarness();
  harness.controller.handleKeydown(keyEvent({ metaKey: true }));
  harness.controller.handleInput(beforeInputEvent());
  // Separate presses can arrive before the first timer runs.
  harness.controller.handleKeydown(keyEvent({ metaKey: true }));
  harness.flush();
  assert.equal(harness.restoreCount, 1);
});

test("disposal cancels pending and future shortcut work", () => {
  const harness = controllerHarness();
  harness.controller.handleKeydown(keyEvent({ metaKey: true }));
  harness.controller.dispose();
  harness.controller.handleKeydown(keyEvent({ metaKey: true }));
  harness.flush();
  assert.equal(harness.restoreCount, 0);
});

test("IME keyCode 229 is protected even before isComposing becomes true", () => {
  const harness = controllerHarness();
  harness.controller.handleKeydown(keyEvent({ metaKey: true, keyCode: 229 }));
  harness.flush();
  assert.equal(harness.scheduledCount, 0);
  assert.equal(harness.restoreCount, 0);
});

test("platform shortcuts accept Caps Lock but reject extra modifiers", () => {
  for (const platform of ["MacIntel", "macOS", "Windows", "Linux x86_64"]) {
    const modifier = /mac/i.test(platform) ? { metaKey: true } : { ctrlKey: true };
    const harness = controllerHarness(platform);
    harness.controller.handleKeydown(keyEvent({ ...modifier, key: "Z" }));
    for (const extra of [
      { shiftKey: true }, { altKey: true }, { metaKey: true, ctrlKey: true },
      { key: "y" }, { key: "Unidentified" },
    ]) {
      harness.controller.handleKeydown(keyEvent({ ...modifier, ...extra }));
    }
    harness.flush();
    assert.equal(harness.restoreCount, 1, platform);
  }
});

test("uses logical Z on alternate layouts and virtual Z for a non-Latin character", () => {
  for (const [platform, modifier] of [["MacIntel", { metaKey: true }], ["Win32", { ctrlKey: true }]]) {
    const matches = (properties) => isUndoShortcut(keyEvent({ ...modifier, ...properties }), platform);
    assert.equal(matches({ key: "z", code: "KeyY" }), true);
    assert.equal(matches({ key: "Z", code: "KeyW" }), true);
    assert.equal(matches({ key: "я", code: "KeyZ", keyCode: 90 }), true);
    assert.equal(matches({ key: "y", code: "KeyZ", keyCode: 89 }), false);
    assert.equal(matches({ key: "w", code: "KeyZ" }), false);
    assert.equal(matches({ key: "Dead", code: "KeyZ", keyCode: 90 }), false);
    assert.equal(matches({ key: "я", keyCode: 229 }), false);
  }
});

test("ordinary typing and unrelated input never read text or query Undo", () => {
  const harness = controllerHarness("Win32", assert.fail);
  const event = keyEvent();
  Object.defineProperty(event, "key", { get: assert.fail });
  harness.controller.handleKeydown(event);
  harness.controller.handleInput({ isTrusted: true, get inputType() { assert.fail(); } });
  harness.controller.handleKeydown(keyEvent({ ctrlKey: true, defaultPrevented: true }));
  harness.controller.handleKeydown(keyEvent({ ctrlKey: true, isTrusted: undefined }));
  assert.equal(harness.scheduledCount, 0);
});

test("a rapid series of presses can undo, restore, cancel, and restore independently", () => {
  const harness = controllerHarness("Win32");
  const press = () => {
    const event = keyEvent({ ctrlKey: true });
    harness.controller.handleKeydown(event);
    return event;
  };
  press();
  harness.controller.handleInput(beforeInputEvent());
  press();
  press().defaultPrevented = true;
  press();
  harness.flush();
  assert.equal(harness.restoreCount, 2);
});

test("a native Undo on the next press cannot cancel a queued tab restore", () => {
  let available = false;
  const harness = controllerHarness("macOS", () => available);
  harness.controller.handleKeydown(keyEvent({ metaKey: true }));
  available = true;
  harness.controller.handleKeydown(keyEvent({ metaKey: true }));
  harness.controller.handleInput(beforeInputEvent());
  harness.flush();
  assert.equal(harness.restoreCount, 1);
});
