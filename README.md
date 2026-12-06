# claude-mods-en

Two interface mods for Claude Code (English version; the original version with a Chinese interface is at [claude-mods](https://github.com/morrissesmrbeast/claude-mods)):

| Mod | What it does |
| --- | --- |
| `palette` | Custom colors. Open the color panel with `/palette` or from the right-click menu, pick a preset or enter hex codes, and the theme applies right away. It also switches to a festive look for Christmas and Lunar New Year. |
| `task-progress` | A task progress box above the prompt, with a little pixel pet that keeps you company while Claude works, celebrates when tasks are done, and shows hearts when you hover over it. |

You can install either one on its own, but they work best together: the progress box follows the colors you set in `palette`.

## Screenshots

**palette: 10 preset color themes** (or pick swatches and enter your own hex codes)

![The 10 preset color themes in palette](docs/presets.png)

**palette: animated backgrounds** (switched on automatically for Christmas and Lunar New Year)

![The four animated backgrounds in palette: aurora, lanterns, starry sky and snow](docs/backgrounds.png)

## Install

Type these at the Claude Code prompt (one line per mod):

```
/plugin install palette --marketplace morrissesmrbeast/claude-mods-en
/plugin install task-progress --marketplace morrissesmrbeast/claude-mods-en
```

The first time, it asks whether to add the marketplace: answer `y`, then choose an install scope.

From a shell:

```
claude plugin install palette --marketplace morrissesmrbeast/claude-mods-en
claude plugin install task-progress --marketplace morrissesmrbeast/claude-mods-en
```

In the desktop app (where `/plugin` is not available): click **+** next to the prompt box → **Plugins** → **Add marketplace**, enter `morrissesmrbeast/claude-mods-en`, then click **Add plugin** and choose the mod.

## License

MIT, see [LICENSE](LICENSE).
