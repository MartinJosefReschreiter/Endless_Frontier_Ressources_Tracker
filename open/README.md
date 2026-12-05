# Open version: running the tracker outside claude.ai

The tracker is built as a claude.ai artifact. It reaches the platform only through
`window.claude.use(name)`, in ten places:

| Capability | Used for | Call sites | Outside claude.ai |
|---|---|---|---|
| `sample` | Screenshot reading (resources, wave runs, attack/bingo boards), settings limits, translating into the 23 extra languages | 6 | Off by default, so you type values in by hand. With your own Anthropic API key (Settings), Claude reads screenshots. Translating needs a second opt-in. |
| `user` | Login, owner/VIP check | 2 | Not available, so everyone is a guest. |
| `db` | Owner/VIP sync across devices | 1 | Not available. Data stays in the browser's localStorage, the same as guests on claude.ai. |
| `downloads` | Excel/JSON/CSV/PNG backups | 1 | A normal browser download. |

`claude-adapter.js` provides a stand-in `window.claude` with that same shape. The tracker's
own code is unchanged, because every call site already handles a missing capability.
If a real `window.claude` exists, the adapter does nothing.

## Build

```
python3 open/build.py <folder with the artifact's files> [dist]
```

The input folder holds the artifact's `index.html` and its data files. The build copies them,
adds `<script src="claude-adapter.js">` before the tracker's first script, and copies the
vendored SDK. Serve `dist/` from any static host, such as GitHub Pages, or open `dist/index.html`
straight from disk. On `file://` pages browsers block module imports, so the build also writes
`vendor/anthropic-sdk.js` (the same SDK as a string in a classic script); the adapter loads it
only when the normal import fails and imports the SDK from a `blob:` URL instead.

The workflow `.github/workflows/release.yml` runs this build on every push to `main`, publishes
`Endless-Frontier-Tracker.zip` as the release `download`, and deploys the same folder to GitHub Pages.

## Screenshot reading with your own key

- The key is stored in this browser's localStorage only. It is sent only to `api.anthropic.com`,
  through the official Anthropic TypeScript SDK (`vendor/anthropic-sdk.mjs`, v1.17.0, bundled
  with esbuild, Apache-2.0/MIT licensed).
- The SDK is loaded only when a key is stored and a screenshot is read.
- Model: `claude-opus-5-5` by default, which can be changed in Settings. The server-side refusal
  fallback is on (`fallbacks: "default"`).
- Big screenshots are scaled down to 1600 px on the long edge before upload.

## Guesses to check

- **Effort per tier.** The tracker asks for `quick` / `default` / `complex`. The adapter maps
  these to effort `low` / `medium` / `high` on one model. This is not measured.
- **Cost.** Opus 5.5 is $4/$20 per million tokens. A cheaper model (for example `claude-haiku-5-5`)
  may be good enough for reading numbers, but that is untested.
- **Browser keys.** A key in a web page can be read by any script on that page. That is
  acceptable for a personal key on a static page with no third-party scripts beyond the
  ones already used (cdnjs, Google Fonts). Do not put a shared key into the build.
- **Login texts.** The settings still say "no Claude account detected" for guests. The wording
  could be changed for the open version.
