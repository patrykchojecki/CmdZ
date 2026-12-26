# CmdZ Support

## Undo opens a tab instead

CmdZ leaves **Command + Z** or **Ctrl + Z** to the page when Chrome reports
a native edit to undo, a native Undo event fires, or the page cancels the
shortcut. Custom editors can handle Undo privately without any of these
signals. CmdZ cannot inspect their private histories.

If a tab opens unexpectedly, check that only one copy of CmdZ is enabled at
`chrome://extensions`. Update to [CmdZ 1.1.1](dist/CmdZ-1.1.1.zip), click
**Reload** on its extension card and refresh the affected page once. This
also clears any listeners left in a page by older versions.

## Closed tab does not reopen

CmdZ automatically attaches to open web pages when installed, updated,
reloaded or re-enabled. Check that the extension has site access and click
inside a regular page before pressing the shortcut. CmdZ is disabled in
Incognito.

Chrome does not allow the page-level listener on the New Tab page, other
`chrome://` pages, the Chrome Web Store, the omnibox, or browser UI. Local files
are also outside CmdZ's HTTP/HTTPS site access. Use the CmdZ toolbar icon in
those contexts.

If the CmdZ icon is not visible, open Chrome's **Extensions** menu (the puzzle
piece beside the address bar) and select **Pin** for CmdZ. Click its toolbar
icon to restore the most recently closed individual tab directly.
See [Chrome's extension toolbar instructions](https://support.google.com/chrome/answer/2664769)
for more details.

Chrome's built-in reopen shortcut is **Command + Shift + T** on macOS
or **Ctrl + Shift + T** on Windows and Linux.

After granting site access, refresh the affected page once. There is no CmdZ
shortcut to assign at `chrome://extensions/shortcuts`.

If a native input or content-editable area still has focus but has no remaining
native edit to undo, CmdZ restores the closed tab. Custom editors maintain their
own private Undo stacks, which Chrome does not expose to extensions. If one
continues consuming Undo with an empty stack, use the toolbar icon to restore.
Chrome's native history can also span multiple fields in a document. CmdZ skips
closed windows and can only restore individual tabs in Chrome's recent session
list. If the list is empty or contains only windows, nothing opens.

## Report a problem

[Open a bug report](https://github.com/patrykchojecki/CmdZ/issues/new?template=bug_report.yml) and include:

- your operating system and version;
- your Chrome version;
- your CmdZ version;
- the website and type of focused editor, without including private document
  content; and
- the steps needed to reproduce the problem.

CmdZ supports Google Chrome 96 or newer on desktop operating systems.

Please report suspected security vulnerabilities privately according to the [Security Policy](SECURITY.md).
