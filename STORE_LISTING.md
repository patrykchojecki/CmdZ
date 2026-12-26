# Chrome Web Store submission

This file contains the copy, disclosures, assets, and final manual steps needed to submit CmdZ through the Chrome Web Store Developer Dashboard.

## Package

[CmdZ 1.1.1](dist/CmdZ-1.1.1.zip) contains the manifest, service worker, content
script and four PNG icons. To prepare another version, update the version in
the manifest and run `./scripts/package-extension.sh`. Test the extracted ZIP
as described in [Contributing](CONTRIBUTING.md).

## Store Listing tab

### Product details

**Name**

```text
CmdZ
```

**Summary** — sourced from `manifest.json`

```text
Press Command+Z on Mac or Ctrl+Z on Windows and Linux to reopen the last closed tab when the page has nothing to undo.
```

**Detailed description**

```text
Close a tab by mistake? Press Command+Z on Mac or Ctrl+Z on Windows and Linux to bring it back, including its Back history. Press again to reopen the next tab.

CmdZ gives editors first chance at Undo. If Chrome has a native edit to undo or the website cancels the shortcut, the tab stays closed. Once a field's native history is empty, press again to bring the tab back without moving your cursor.

Inspired by Safari on macOS, CmdZ works without a popup, account or configuration. It never reads field values or page text. There are no ads, trackers or network requests.

Click the toolbar button to restore a tab directly from New Tab, Chrome settings, the Chrome Web Store or a local file. The shortcut runs inside web pages and cannot act in the address bar or browser controls.

Some custom editors handle Undo privately without signaling it to Chrome. CmdZ can only recognize native Undo and canceled shortcuts. It restores individual tabs in Chrome's recent sessions, skips closed windows and is disabled in Incognito.
```

**Category**

```text
Functionality & UI
```

**Language**

```text
English
```

**Mature content**

```text
No
```

### Graphic assets

| Dashboard field | File |
| --- | --- |
| Store icon, 128×128 PNG | `store-assets/icon-128.png` |
| Screenshot, 1280×800 PNG | `store-assets/screenshot-1-1280x800.png` |
| Small promo tile, 440×280 PNG | `store-assets/small-promo-440x280.png` |

A promotional video and 1400×560 marquee image are optional and intentionally omitted.

### Additional fields

**Official URL**

Leave this optional field blank unless you have added and verified a site you own through Google Search Console. The GitHub repository can still be used as the Homepage URL below.

**Homepage URL**

```text
https://github.com/patrykchojecki/CmdZ
```

**Support URL**

```text
https://github.com/patrykchojecki/CmdZ/issues
```

## Privacy practices tab

**Single purpose description**

```text
CmdZ lets Chrome users reopen their most recently closed individual tab with the platform's Undo shortcut when the current page has no editing action to undo.
```

**`sessions` permission justification**

```text
The sessions permission is required to request Chrome's recently closed sessions, identify the newest entry that represents an individual tab, and restore that tab. Session metadata is processed transiently on the user's device and is never stored or transmitted.
```

**`scripting` permission justification**

```text
The scripting permission lets CmdZ attach its packaged shortcut listener to HTTP and HTTPS pages that were already open when the extension was installed, updated, reloaded or re-enabled, and at browser startup. It executes only content.js bundled in the reviewed extension package and never downloads or executes remote code.
```

**Site access justification**

```text
CmdZ runs a local shortcut listener on HTTP and HTTPS pages and their eligible frames. A browser-wide command would intercept Undo before web editors receive it. For a trusted Undo shortcut, CmdZ checks a boolean for native Undo availability, whether the page canceled the shortcut and whether Chrome emitted a historyUndo event. It never reads typed text, focused elements, field values or document contents. Site access also lets CmdZ reattach the packaged listener to open pages when the extension restarts.
```

**Remote code**

```text
No, I am not using remote code.
```

**Data usage disclosure**

- Select **Web history** because Chrome's sessions API may supply metadata about recently closed tabs, even though CmdZ processes it only locally and transiently.
- Do not select an additional category for the local shortcut check; it does not
  collect typed text, page contents, or unrelated keyboard activity.
- Do not select other data categories.
- Certify that data is not sold to third parties.
- Certify that data is not used or transferred for purposes unrelated to CmdZ's single purpose.
- Certify that data is not used or transferred to determine creditworthiness or for lending.

**Privacy policy URL**

```text
https://github.com/patrykchojecki/CmdZ/blob/main/PRIVACY.md
```

## Distribution tab

Recommended initial settings:

- Visibility: **Public**
- Regions: **All regions**

The listing and screenshots clearly explain the context-aware shortcut behavior,
cross-platform support, and Safari inspiration.

## Final dashboard steps

1. Confirm that the Privacy Policy URL above loads publicly.
2. Register or confirm the Chrome Web Store developer account.
3. Enable 2-Step Verification on the publishing Google Account.
4. In the Developer Dashboard, select **Add new item** (or update the existing item) and upload the newly versioned package.
5. Paste the Store Listing and Privacy practices content above.
6. Upload the three required graphic assets.
7. Confirm the developer contact email and complete email verification if prompted.
8. Choose the Distribution settings and submit the item for review.

The final dashboard submission requires the publisher's Google Account and cannot be completed from the source repository alone.
