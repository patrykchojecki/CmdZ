(() => {
  const LISTENER_STATE = "__cmdzShortcutListener";

  function isUndoShortcut(event, platform) {
    // Check modifiers first so ordinary typing never needs a key lookup.
    if (!event.metaKey && !event.ctrlKey) return false;
    if (event.altKey || event.shiftKey || (event.metaKey && event.ctrlKey)) return false;
    const undoModifier = /mac/i.test(platform) ? event.metaKey : event.ctrlKey;
    if (!undoModifier) return false;

    // Prefer the layout's Z (including QWERTZ and AZERTY). On non-Latin
    // layouts Chrome can report a local character with the Z virtual key.
    return (
      event.key === "z" ||
      event.key === "Z" ||
      (event.keyCode === 90 && /^[^\x00-\x7f]$/u.test(event.key))
    );
  }

  function hasNativeUndo() {
    // An earlier page listener can hide both Undo events. This optional
    // legacy API exposes a boolean without reading or changing the edit.
    try {
      return document.queryCommandEnabled?.("undo") === true;
    } catch {
      return false;
    }
  }

  function requestTabRestore() {
    try {
      if (!chrome.runtime?.id) return false;
      chrome.runtime.sendMessage({ type: "reopen-last-closed-tab" }, () => {
        // The tab or extension may disappear before the response arrives.
        void chrome.runtime?.lastError;
      });
      return true;
    } catch {
      // Chrome invalidates the old isolated world on extension reload.
      return false;
    }
  }

  function createShortcutController({
    platform = navigator.userAgentData?.platform || navigator.platform || "",
    canUndo = hasNativeUndo,
    restore = requestTabRestore,
    schedule = (callback) => setTimeout(callback, 0),
  } = {}) {
    const pending = new Set();
    let latest = null;
    let disposed = false;

    function handleInput(event) {
      if (latest && event.isTrusted && event.inputType === "historyUndo") {
        pending.delete(latest);
        latest = null;
      }
    }

    function handleKeydown(event) {
      if (
        disposed ||
        !event.isTrusted ||
        event.repeat ||
        event.isComposing ||
        event.defaultPrevented ||
        !isUndoShortcut(event, platform) ||
        event.keyCode === 229
      ) return;

      // Native Undo belongs to the current press, even if an earlier
      // shortcut's timer hasn't run yet.
      latest = null;
      if (canUndo()) return;

      latest = event;
      pending.add(event);
      // A microtask can run between listeners. Wait a full task for page
      // handlers, default actions and any resulting input events to finish.
      schedule(() => {
        if (latest === event) latest = null;
        if (pending.delete(event) && !event.defaultPrevented) restore();
      });
    }

    function cancelPending() {
      latest = null;
      pending.clear();
    }

    return {
      handleKeydown,
      handleInput,
      cancelPending,
      dispose() {
        disposed = true;
        cancelPending();
      },
    };
  }

  function installShortcutListener() {
    // Static injection and worker activation can race on a loading page.
    // Keep the first listener's capture order and any in-flight key press.
    if (globalThis[LISTENER_STATE]) return;

    const controller = createShortcutController({
      restore() {
        if (!requestTabRestore()) dispose();
      },
    });

    function dispose() {
      controller.dispose();
      window.removeEventListener("keydown", controller.handleKeydown, true);
      window.removeEventListener("beforeinput", controller.handleInput, true);
      window.removeEventListener("input", controller.handleInput, true);
      window.removeEventListener("pagehide", controller.cancelPending, true);
      delete globalThis[LISTENER_STATE];
    }

    window.addEventListener("keydown", controller.handleKeydown, true);
    window.addEventListener("beforeinput", controller.handleInput, true);
    window.addEventListener("input", controller.handleInput, true);
    // A suspended timer must not reopen a tab when returning via Back.
    window.addEventListener("pagehide", controller.cancelPending, true);
    globalThis[LISTENER_STATE] = { dispose };
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { createShortcutController, isUndoShortcut };
  } else {
    installShortcutListener();
  }
})();
