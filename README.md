# Dice Roller

A desktop dice roller for Dungeons & Dragons. Pick dice from the tray or type any formula, then roll
onto a felt-lined tray with animated dice.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```sh
npm install     # once
npm start       # opens the desktop app
```

The first `npm start` builds the app automatically. After you change the code, run `npm run build`
before `npm start` again.

To launch it with a double-click, create a desktop shortcut with this as the target (adjust the path):

```
cmd /c "cd /d C:\path\to\DND-Dice-Roller && npm start"
```

### Build the Windows installer

```sh
npm run package
```

This writes two files to `release/`:

- `Dice-Roller-Setup-<version>.exe`: an installer that adds Start menu and desktop shortcuts and an
  uninstaller. This is the one to share.
- `Dice-Roller-Portable-<version>.exe`: a single exe that runs without installing.

To ship an update, bump `version` in `package.json`, run `npm run package` again and share the new
installer. Installing over an older version keeps history and saved rolls.

### Share it with your group

1. Upload `release/Dice-Roller-Setup-<version>.exe` (about 100 MB) somewhere your group can reach:
   - **GitHub Releases**: `gh release create v1.0.0 release/Dice-Roller-Setup-1.0.0.exe --title "Dice Roller 1.0.0"`.
     While the repo is private, only people with access to it can download the file.
   - **Google Drive, OneDrive or Dropbox**: upload it and share a link. Chat apps like Discord
     usually can't take a file this large.
2. The installer isn't code-signed, so Windows shows "Windows protected your PC" the first time.
   Click **More info**, then **Run anyway**. Some browsers also ask you to confirm keeping the
   download.
3. The installer is Windows-only. On a Mac or Linux, run it from source with `npm install` and
   `npm start`.

Each person's history and saved rolls stay on their own computer.

### Other commands

| Command         | What it does                                                    |
| --------------- | --------------------------------------------------------------- |
| `npm run dev`   | Runs the app in your browser at http://localhost:5173 with hot reload |
| `npm run build` | Type-checks and rebuilds the desktop app                        |
| `npm run package` | Builds the Windows installer and portable exe into `release/` |
| `npm test`      | Runs the dice engine tests                                      |

The browser version and the desktop app keep separate history and saved rolls.

## Using it

- **Dice tray**: click a die to add it, right-click (or Shift-click) to remove it.
- **Modifier**: the − and + buttons adjust the flat bonus.
- **d20 roll**: Disadvantage, Normal or Advantage rewrites your d20 as `2d20kl1`, `1d20` or
  `2d20kh1`.
- **Critical hit**: doubles every damage die (not d20s) for the next roll.
- **History**: click any past roll to roll it again. Clearing history can be undone.
- **Saved rolls**: store attacks, spells and checks by name and roll them in one click.

### Keyboard

| Key       | Action                              |
| --------- | ----------------------------------- |
| Enter     | Roll                                |
| Esc       | Clear the formula                   |
| 1 to 7    | Add a d4, d6, d8, d10, d12, d20, d100 |

### Formula notation

| Example        | Meaning                                         |
| -------------- | ----------------------------------------------- |
| `1d20 + 5`     | One d20 plus 5                                  |
| `d20`          | Same as `1d20`                                  |
| `d%`           | A d100                                          |
| `2d20kh1`      | Keep the highest one (advantage)                |
| `2d20kl1`      | Keep the lowest one (disadvantage)              |
| `4d6dl1`       | Drop the lowest one (ability scores)            |
| `2d6ro<2`      | Reroll once any die showing 2 or less (Great Weapon Fighting) |
| `1d20 - 1d4`   | Subtract a die (Bane)                           |

Limits: up to 100 dice per group, 200 dice per roll, 1000 sides and 20 terms.

A gold glow marks a natural 20 and a red glow a natural 1, when the formula has a single d20 roll
(including advantage or disadvantage).

Rolls use your operating system's secure random number generator with no modulo bias.
