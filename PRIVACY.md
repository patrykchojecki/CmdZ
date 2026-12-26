# CmdZ Privacy Policy

Effective December 26, 2026

CmdZ reopens the most recently closed individual Chrome tab when the
current page leaves the Undo shortcut unused.

## Data handled

CmdZ uses Chrome's `sessions` permission to request the browser's recently closed session list. Chrome may include session identifiers and browsing metadata such as tab titles and URLs in that response. CmdZ uses only the information necessary to identify the newest closed individual tab and ask Chrome to restore it.

CmdZ runs a local shortcut listener on HTTP and HTTPS pages and their eligible
frames. It checks modifiers before looking for the Z key. For a trusted Undo
shortcut, it checks whether Chrome reports that a native edit can be undone,
whether the page canceled the shortcut and whether Chrome emitted a
`historyUndo` event. The native availability check returns a yes or no answer.
CmdZ never reads typed text, field values, focused elements or document content.
For an unused shortcut, the listener sends only a fixed restore instruction
to the extension worker. CmdZ is disabled in Incognito.

## Collection, storage, and sharing

All processing happens transiently and locally in the user's browser.

- CmdZ stores no browsing, session, shortcut or editing data.
- It makes no network requests and uses no analytics, tracking, advertising or cookies.
- It never sells or shares data with third parties. The developer has no access to user data.

Because no user data is retained, there is no stored user data to access, export, correct, or delete.

## Permission and site access

The `sessions` permission is the narrowest Chrome permission that can restore a
recently closed tab.

The `scripting` permission and HTTP/HTTPS site access let CmdZ attach its
packaged listener to open web pages on installation, activation and browser
startup. Chrome also loads the listener in eligible frames created by these
pages, including related `about:`, `blob:` and `data:` frames. The listener
leaves page content unchanged. CmdZ never downloads or executes remote code.

CmdZ observes Undo in the page because a browser-wide shortcut would take
the keystroke away from web editors.

## Limited Use disclosure

The use of information received from Google APIs will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements. CmdZ uses browser session information only to provide its disclosed tab-restoration feature.

## Changes

If CmdZ's data practices change, this policy and the Chrome Web Store disclosures will be updated before those changes are released.

## Contact

For privacy questions or support, [open an issue on GitHub](https://github.com/patrykchojecki/CmdZ/issues).
