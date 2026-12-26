<p align="center">
  <img src="icons/icon-768.png" width="96" height="96" alt="CmdZ icon">
</p>

<h1 align="center">CmdZ</h1>

<p align="center">
  Reopen a closed Chrome tab with <kbd>⌘</kbd> + <kbd>Z</kbd> on Mac or
  <kbd>Ctrl</kbd> + <kbd>Z</kbd> on Windows and Linux.
</p>

Close a tab, then press Undo on a web page. CmdZ brings the tab back with its
navigation history. Press again to reopen the next tab, newest first. Each
press restores one individual tab and skips closed windows.

**Editing still comes first.** Type a word and press Undo to remove it. Once
the page has nothing left to undo, press again to reopen a tab. You can leave
the cursor in the same field. Holding the keys down won't open a string of tabs.

CmdZ is inspired by Safari on macOS. It works locally, with no popup, settings,
account, analytics, or runtime dependencies.

## Install

1. Download [CmdZ 1.1.1](dist/CmdZ-1.1.1.zip) and extract the ZIP into a folder
   you plan to keep. You can also use the root of a repository checkout.
2. Open `chrome://extensions` in desktop Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Close a tab, click inside a regular web page, then press **Command+Z** on
   macOS or **Ctrl+Z** on Windows and Linux.

To update an unpacked installation, replace the files in the same folder and
click **Reload** on the CmdZ card. Keep only one copy enabled.

## Where the shortcut works

| Where you press Undo | What happens |
| --- | --- |
| A regular HTTP or HTTPS page | CmdZ reopens the most recently closed tab if the page leaves Undo unused. |
| A text field or editable document | Chrome undoes edits first. That history can span fields. |
| An editor that handles its own shortcuts | The editor keeps Undo when it cancels the key press. Some editors do this even with an empty history. |
| Address bar, New Tab, Chrome settings, Chrome Web Store or local files | Use the CmdZ toolbar button. The page listener cannot handle the shortcut here. |

Click the CmdZ toolbar button to restore a tab directly. You can pin it from
Chrome's **Extensions** menu. Chrome also has its own reopen shortcut,
**Command+Shift+T** on Mac or **Ctrl+Shift+T** on Windows and Linux.

CmdZ uses Chrome's list of recently closed sessions, which contains up to 25
entries across windows in the current profile. If no individual tab is
available, nothing opens. CmdZ is disabled in Incognito.

## How it works

The listener runs at the start of web documents, including eligible child
frames. On a trusted Undo shortcut it checks whether Chrome reports an edit
available to undo, where that check is supported. It lets the key reach the
page and watches for cancellation and native `historyUndo` events. Only an
unused press sends a request to the extension worker. The worker restores
the tab by session ID and processes simultaneous requests in order.

The worker also attaches listeners to open pages when CmdZ is installed,
updated, reloaded or re-enabled. CmdZ 1.1.1 uses no polling timers or hidden
frames. It supports Chrome 96 and newer. See [Support](SUPPORT.md) for
site access, editor limitations and troubleshooting.

## Privacy

The `sessions` permission lets Chrome restore a closed tab. The `scripting`
permission and HTTP/HTTPS site access allow the listener to work in already-open
pages. CmdZ never reads field values or page text, stores browsing data, or
sends data over the network. See the [Privacy Policy](PRIVACY.md).

## Chrome Web Store

CmdZ is not currently available in the Chrome Web Store because I have chosen not to pay the required $5 developer registration fee for now. The extension remains free to install locally, and its upload package, listing graphics, dashboard copy, privacy disclosures, and submission checklist are prepared in [Chrome Web Store submission](STORE_LISTING.md).

## Contributing

Contributions are welcome when they preserve CmdZ's focused purpose and minimal permissions. Read the [contribution guide](CONTRIBUTING.md) before opening an issue or pull request, and follow the project's [Code of Conduct](CODE_OF_CONDUCT.md).

Please report suspected vulnerabilities privately as described in the [Security Policy](SECURITY.md).

## License

CmdZ is available under the [MIT License](LICENSE).
