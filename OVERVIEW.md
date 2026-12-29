# Material Icon Theme for Paseo

In VS Code, I’ve always found it easier to tell files and folders apart with [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme). I built this unofficial plugin to bring the same icons to Paseo’s built-in Files and Git Changes trees.

## How it works

Open Files or Changes as usual. Folders change icons as you expand them. A name such as `package.json` takes priority over `.json`, and `.test.ts` takes priority over `.ts`. Compressed paths use the last folder name. Unmatched items use a generic icon. In Files, icons and names appear dimmed only when Git ignores the entry. Git counts, status markers and file actions stay in place.

## Settings

Open Settings → Plugins → Material Icon Theme for Paseo. File icons, folder icons, Git Changes and folder arrows start enabled. Adjust size from 12 to 24 px and saturation from 0 to 100%. The defaults are 16 px and 100%. Changes apply immediately. Reset restores the defaults.

## Compatibility and privacy

For desktop and web, tested against the Paseo 0.22.3 tree structure. The native mobile apps keep their original icons. A future change to Paseo’s tree markup may require an update.

The plugin matches visible names locally against bundled Material Icon Theme 5.41.0 icons. Preferences are stored locally in this app or browser and shared across its windows. The client reads visible Files row metadata and sends the workspace ID and relative paths to its Paseo daemon. A server helper checks Git ignore rules with `git check-ignore`. No file contents are sent. Without Git or compatible row metadata, icons stay at normal brightness.
