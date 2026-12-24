# Kokoro Reader (Firefox and Chromium extension)

Right-click selected text and choose **Read selection aloud**. The text is sent to a
Kokoro-FastAPI server, or another server with the OpenAI text-to-speech API
(`POST /v1/audio/speech`, raw PCM, streamed), buffered in memory and played in a
small player, in the browser's side panel or a separate window, with Play/Pause,
Stop, Save and a seek slider.

Source, issues and releases: <https://github.com/JCallicoat/kokoro-reader>

One package works in both browser families:

- **Firefox** 140 or later (desktop)
- **Chrome** 121 or later, and Chromium-based browsers such as Edge, Brave, Vivaldi
  and Opera

## Install

The extensions are currently unlisted during testing and development and will be publicly
published at a later point.

Chromium-based browser users can install from the Chrome Web Store using this direct link:

https://chromewebstore.google.com/detail/kokoro-reader/dgdpdlfobcegeelpjlembcecbkeokmhd

Firefox users can download the [signed xpi package](kokoro-reader.xpi).

### Firefox

- **Signed build:** about:addons → gear menu → **Install Add-on From File…** and pick
  the signed `.xpi` (see `SIGNING.md`).
- **For testing:** open `about:debugging#/runtime/this-firefox`, click
  **Load Temporary Add-on…** and pick `manifest.json` in this folder (or the zip).
  Temporary add-ons are removed when Firefox restarts.

### Chrome and other Chromium browsers

- **From the Chrome Web Store**, once published (see `SIGNING.md`).
- **For testing:** unzip the package, open `chrome://extensions`, turn on
  **Developer mode**, click **Load unpacked** and pick the folder containing
  `manifest.json`. Unpacked extensions stay installed across restarts. An unpacked
  copy has a different extension ID from the store version, so its settings don't
  carry over.

### First run

Click the Kokoro Reader icon (toolbar, Firefox's Extensions menu or Chrome's puzzle
menu) to open Settings. Set the server URL and model, click **Reload voices**, pick at
least Voice 1 and click **Save**. Access to `localhost` and `127.0.0.1` is granted by
default. For any other server, Settings shows an **Allow access** notice; allow it,
or requests will fail.

Settings are kept for as long as the extension stays installed under the same ID
(`kokoro-reader@jcallicoat` in Firefox; the store-assigned ID in Chrome).

## Servers, models and API key

The extension talks to any server with the OpenAI text-to-speech API
(`POST /v1/audio/speech`). It was built for
[Kokoro-FastAPI](https://github.com/remsky/Kokoro-FastAPI), and also works with
OpenAI's own API.

| Setting | Kokoro-FastAPI | OpenAI |
| --- | --- | --- |
| Server URL | e.g. `http://localhost:8880` | `https://api.openai.com` |
| Model | `kokoro` (recommended) | `tts-1` or `tts-1-hd` |
| API key | Leave the placeholder; it's ignored | Your OpenAI API key |
| Voices | Loaded from the server | Standard OpenAI voices (alloy, ash, coral, echo, fable, nova, onyx, sage, shimmer) |

- **API key.** Sent as `Authorization: Bearer <key>`, the way OpenAI's API expects
  it. The default `change-this-only-if-using-openai-server` is a placeholder that
  Kokoro-FastAPI ignores. Clearing the field sends no header. The key is stored
  unencrypted in the extension's local storage, like the other settings.
- **Model.** With `kokoro`, requests include the Kokoro-FastAPI extras: voice mixing
  (Voice 2 and 3, with weights), `volume_multiplier` and `stream`. With `tts-1` or `tts-1-hd`, only
  the parameters OpenAI documents are sent (model, input, voice, response format,
  speed), so Voice 2/3 and the volume multiplier are disabled in Settings and only
  Voice 1 is used.
- **Voices.** **Reload voices** asks for `/v1/audio/voices`, then `/v1/voices` (used by
  Breeze-TTS-2.cpp). OpenAI has no voice-list endpoint, so when both return a 404,
  Settings offers the standard OpenAI voices instead.
- **Speed.** Normally sent to the server. With **Apply speed in the player** checked,
  the request leaves it out and the player changes the speed itself, keeping the
  pitch. Use it for servers that ignore or reject the speed setting, such as
  Breeze-TTS-2.cpp. Saved audio has the changed speed too.
- **Voice weights.** With `kokoro`, each voice has a weight from 1 to 10 (default 1)
  that sets its share of the mix. When every weight is 1 the voices are mixed evenly
  (`af_bella+af_heart`); otherwise each voice is sent with its weight
  (`af_bella(2)+af_heart(1)`). *Resulting voice* shows the string that will be sent.
- **Audio format.** Both servers return PCM as 24 kHz, 16-bit signed little-endian
  mono, which matches the default sample rate under Advanced settings.
- **Access.** For a server other than localhost, such as `api.openai.com`, click
  **Allow access** in Settings when asked.
- **Limits.** OpenAI rejects input longer than 4096 characters; the player shows the
  server's error message.

## Keyboard shortcut

**Alt+Shift+R** reads the current selection, the same as the context-menu item. It
works in any tab while a browser window is focused. If nothing is selected, the
toolbar icon briefly shows a "?" badge (and a side panel that opened for it closes
again).

- **Firefox:** change or clear it under **Keyboard shortcut** in Settings (click the
  box, press the keys, then Save), or in about:addons → gear menu → Manage Extension
  Shortcuts; both edit the same setting.
- **Chrome and other Chromium browsers:** extensions can't change their own
  shortcuts there, so Settings shows the current shortcut and a
  **Change in browser settings…** button that opens `chrome://extensions/shortcuts`.

## Player

- **Show player in** (Player settings): **Side panel** (the default) or **Separate
  window**. The side panel opens in the browser window you're reading in; reading
  in another browser window stops the panel in the first one. Firefox shows one
  sidebar at a time, so the player takes the place of Bookmarks, History or another
  extension's sidebar. Firefox for Android has no side panel and always uses a window.
- **Play/Pause** (Space), **Stop** (Esc) — Stop always closes the panel or window.
  In a very narrow side panel the Save button is hidden. Firefox doesn't let the
  sidebar take keyboard focus from the page, so click in the panel before using
  Space, Esc or the arrow keys there (Chrome focuses the panel when it opens).
- **Seek slider** — click or drag within the audio received so far.
- **Left/Right arrow** — scrub by the step set in Advanced settings.
- **Save** (download icon) — once all the audio has arrived, saves it through the
  browser's "Save as" dialog, as Opus by default or WAV (*Save audio as* in the Player
  settings). Browsers that can't encode Opus, such as Firefox for Android, save WAV.
  The first save asks for permission to download files. Playback pauses while the
  dialog is open and resumes afterwards; a selection read meanwhile is ignored.
- Choosing *Read selection aloud* while the player is open replaces the current audio
  in the same player.
- With **Keep player open when playback ends** ticked (the default), the player
  stays open when the audio ends and Play replays it from the start; untick it to
  have the panel or window close.
- **Loop playback after end** (only available with *Keep player open* ticked, off by
  default) starts the audio again from the beginning each time it reaches the end.
- **Deselect text when playback starts** (under Advanced settings, off by default)
  clears the highlighted selection on the page once its text has been handed to the
  player, whether you used the menu item or the keyboard shortcut. In a text box, the
  caret stays where the selection ended. It can't clear selections on pages where
  extensions can't run scripts (`about:` and `chrome://` pages, the add-on stores).
- Playback options, the scrub step and colors take effect in an open player as soon
  as you Save; server and voice settings apply to the next selection.
- If the browser blocks audio from starting on its own, the status shows
  *Click Play to start*.

## Appearance

Under **Appearance** in Settings, tick **Use custom player colors** and pick a
background and a font color. The preview shows the result, and a warning appears if
the two colors are hard to read together. Borders, buttons and the status text are
mixed from the two colors. With the box unticked, the player follows the system
light/dark theme.

## Window-manager rules (KWin)

These apply to the separate player window only.

The player page title is always `Kokoro Reader Player`. The browser may add its own
text around it (for example `Kokoro Reader Player — Mozilla Firefox`), so match on a
substring rather than the whole title.

In System Settings → Window Management → Window Rules, add a rule with
**Window title: Substring match `Kokoro Reader Player`**. Leave the window class
unset, or set it to the browser's class: `firefox` for Firefox, and typically
`google-chrome`, `chromium`, `brave-browser` or similar for Chromium browsers. All of a
browser's windows share its class, so the title is what identifies the player. Use
**Detect Window Properties** with the player open to see the exact title and class.
The player resizes itself once to fit its controls; a KWin rule set to *Force* a size
or position takes precedence over that.

## Notes

- The full selection is read from the page with a short script. On pages where
  extensions can't run scripts (`about:` and `chrome://` pages, the browsers' add-on
  stores and similar), the context menu falls back to the browser's own copy of the
  selection, which may be shortened for very long selections. The keyboard shortcut
  can't read anything on those pages.
- Selected page text is sent to the configured TTS server. The Firefox manifest
  declares this as `websiteContent` data collection; the Chrome Web Store asks for the
  same information on its Privacy tab. See `SIGNING.md`.

## Cross-browser details

- `manifest.json` lists the background code twice: Firefox runs `background.scripts`,
  Chrome runs `background.service_worker` (each browser ignores the other key, from
  Firefox 121 and Chrome 121).
- The code uses the `browser.*` namespace. On Chromium browsers that only provide
  `chrome.*`, `common/settings.js` maps one to the other.
- Firefox-only manifest keys (`browser_specific_settings`) and Chrome-only ones
  (`minimum_chrome_version`) produce harmless warnings in the other browser.

## Building

`./build.sh` writes the store package to `web-ext-artifacts/kokoro-reader-<version>.zip`.
The same zip is submitted to addons.mozilla.org and the Chrome Web Store; `SIGNING.md`
has the steps for both. `store-assets/` holds images for the store listings and isn't
part of the package.

### Testing locally for development

Both of these use a throwaway profile, so an installed copy of the extension and your
everyday profile are left alone.

- **Firefox:** [web-ext](https://github.com/mozilla/web-ext) starts Firefox with a
  fresh temporary profile, loads the extension from this folder and reloads it when
  files change (press `r` in the terminal to reload by hand):

  ```sh
  npx web-ext run --source-dir .
  # Firefox installed from Flathub:
  npx web-ext run --source-dir . --firefox=flatpak:org.mozilla.firefox
  ```

  Each run starts with default settings and no optional permissions granted. Add
  `--firefox-profile=<dir> --keep-profile-changes` to keep them between runs. To see
  the logs, open `about:debugging` → This Firefox → Kokoro Reader → **Inspect** for
  the background page, or right-click → **Inspect** in the player window.

- **Chromium:** start it with a separate user data directory, then open
  `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick
  this folder. Click the extension's reload button after changing files.

  ```sh
  chromium --user-data-dir=/tmp/kokoro-reader-chromium
  ```

## Privacy

Kokoro Reader collects nothing for its developer. Selected text and the optional API
key go only to the TTS server you configure. See [PRIVACY.md](PRIVACY.md).

## License

MIT; see [LICENSE](LICENSE).
