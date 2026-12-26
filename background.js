(() => {
  function createBackgroundController(chromeApi) {
    let restoreQueue = Promise.resolve();

    async function restoreMostRecentTab() {
      const sessions = await chromeApi.sessions.getRecentlyClosed();
      // Passing no ID to restore() could reopen a whole window.
      const lastClosed = sessions.find(
        ({ tab }) => typeof tab?.sessionId === "string" && tab.sessionId.length > 0,
      );
      if (!lastClosed) return false;

      await chromeApi.sessions.restore(lastClosed.tab.sessionId);
      return true;
    }

    function reopenLastClosedTab() {
      // Resolve the session ID only after the previous restore has finished.
      const result = restoreQueue.then(restoreMostRecentTab);
      restoreQueue = result.catch(() => {});
      return result;
    }

    function handleMessage(message, sender, sendResponse) {
      if (
        message?.type !== "reopen-last-closed-tab" ||
        sender.id !== chromeApi.runtime.id ||
        !Number.isInteger(sender.tab?.id) ||
        sender.tab.id < 0 ||
        sender.tab.incognito
      ) return false;

      reopenLastClosedTab().then(
        (restored) => sendResponse({ restored }),
        () => sendResponse({ restored: false }),
      );
      return true;
    }

    async function injectShortcutListener(tabId) {
      const injection = {
        target: { tabId, allFrames: true },
        files: ["content.js"],
      };
      try {
        return chromeApi.scripting.executeScript({
          ...injection,
          injectImmediately: true,
        });
      } catch (error) {
        // Chrome 96–101 reject unknown options during argument validation.
        if (!(error instanceof TypeError)) throw error;
        return chromeApi.scripting.executeScript(injection);
      }
    }

    async function injectShortcutListenerIntoOpenTabs() {
      // Discarded tabs will get the static script when Chrome loads them.
      const tabs = await chromeApi.tabs.query({
        discarded: false,
        url: chromeApi.runtime.getManifest().host_permissions,
      });
      const injections = tabs
        .filter((tab) => Number.isInteger(tab.id) && tab.id >= 0)
        .map((tab) => injectShortcutListener(tab.id));

      // A restricted frame or a tab closed mid-injection must not block others.
      await Promise.allSettled(injections);
    }

    return {
      handleMessage,
      injectShortcutListenerIntoOpenTabs,
      reopenLastClosedTab,
    };
  }

  function installBackground(chromeApi, worker) {
    const controller = createBackgroundController(chromeApi);
    const attach = () => controller.injectShortcutListenerIntoOpenTabs().catch(() => {
      // Static content scripts still cover new documents.
    });

    // Activation also runs on re-enable, unlike runtime.onInstalled. An idle
    // worker waking for a shortcut does not trigger a scan of open tabs.
    worker.addEventListener("activate", (event) => event.waitUntil(attach()));
    chromeApi.runtime.onStartup.addListener(attach);
    chromeApi.runtime.onMessage.addListener(controller.handleMessage);
    chromeApi.action.onClicked.addListener((tab) => {
      if (!tab.incognito) controller.reopenLastClosedTab().catch(() => {});
    });
    return controller;
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { createBackgroundController, installBackground };
  } else {
    installBackground(chrome, self);
  }
})();
