<p align="center"><img src="assets/icon.png" width="88" alt=""></p>
<h1 align="center">Material Icon Theme for Paseo</h1>
<p align="center">Recognize files and folders at a glance in <strong>Files</strong> and <strong>Git Changes</strong>.</p>
<p align="center"><a href="README.ko.md">한국어</a> · <a href="#install">Install</a> · <a href="#settings">Settings</a> · <a href="#how-it-works">How it works</a></p>

> [!NOTE]
> **Desktop and web only.** The theme doesn't apply in Paseo’s iOS or Android apps. [Join the discussion about mobile support](https://github.com/getpaseo/paseo/discussions/15480).

![Files and Git Changes side by side. The .gitignore file stays bright, while node_modules and .env are dimmed.](assets/trees-en.png)

<sub>Preview rendered with the plugin on sample trees. The two panels are shown side by side for comparison.</sub>

I’ve used [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) in VS Code. When reviewing a change, I wanted the same visual cues I use to find a file. This unofficial plugin adds them to the trees already in Paseo. Keep using the same tabs, shortcuts, context menus and Git controls.

## Install

Requires **Paseo 0.22.3 or later** on the daemon and client. Enable plugins in **Settings → Plugins** on the host that owns your workspace. Paseo plugins run as trusted code. Review the [client](client/) and [Git helper](server/ignored.ts) before installing.

```sh
paseo plugin add git:isnow890/paseo-material-icons
```

Open **Files** or **Changes**. Icons appear in place. To restore the original appearance, disable **Material Icon Theme for Paseo** in Plugins.

## What to look for

| In the tree | What you’ll see |
| --- | --- |
| `src`, `components`, `tests` | Distinct folder designs that change as you expand them |
| `package.json`, `README.md`, `Dockerfile` | Icons matched by full filename first |
| `button.test.ts`, `index.d.ts` | The longest matching extension wins |
| `node_modules/`, `.env` | Dimmed in Files only when Git ignores them |
| `.github`, `.gitignore`, new files | A leading dot or an untracked status alone never dims an entry |

Git change counts and status marks keep their original colors. A compressed folder path uses the icon of the last folder in the chain.

## Settings

**Settings → Plugins → Material Icon Theme for Paseo** has a live preview and reset button.

| Control | Default | Range |
| --- | --- | --- |
| File icons, folder icons, Git Changes, folder arrows | On | Independent switches |
| Size | 16 px | 12–24 px |
| Saturation | 100% | 0–100% |

Settings stay in local app or browser storage and sync between windows sharing that storage.

## How it works

The client matches visible names against bundled SVGs. For Git dimming it reads the workspace identifier and relative path from Files rows and sends batches to the owning Paseo daemon. The [server](index.server.ts) resolves the workspace root and runs `git check-ignore -z --stdin` in the relevant directories. Ignored icons and names render at half opacity. Checks refresh on tree changes and about every 30 seconds.

No source file contents are sent. Git reads its index, configuration and ignore rules. The plugin does not stage changes, write to your repository, download artwork or send telemetry.

**Limits** · This integration depends on Paseo’s desktop/web tree markup and React row metadata, tested against 0.22.3. A Paseo update can require an adjustment. If Git or row metadata is unavailable, entries remain at normal brightness. Avoid enabling two icon plugins for the same tree.

## Development

Use Node.js 24 and Git. The generated icons are committed so installing from Git needs no build step.

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
```

Run `npm run icons` to rebuild the SVG mappings. For offline visual tests, install the matching Chromium with `npx playwright-core install chromium`, then run `npm run snapshots`. Tests use disposable Git repositories and simulated tree rows.

## Credits

Artwork and mappings come from [Material Icon Theme 5.41.0](https://github.com/material-extensions/vscode-material-icon-theme), © 2025 Material Extensions, distributed under the [MIT license](MATERIAL-LICENSE.txt). This independent plugin is not affiliated with Paseo or Material Extensions.

Plugin code © 2026 isnow890 · [MIT](LICENSE).
