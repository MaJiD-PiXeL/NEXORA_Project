# NEXORA

Make GitHub yours. NEXORA is a private, local-first extension with 48 static themes, 30 editable colors, and typography controls.

## Install

### Chrome and Edge

1. Get `nexora-extension.zip` from the [latest GitHub release](https://github.com/MaJiD-PiXeL/NEXORA_Project/releases/latest) and extract it.
2. Open `chrome://extensions` or `edge://extensions`.
3. Enable **Developer mode**, choose **Load unpacked**, and select the extracted folder containing `manifest.json`.
4. Visit GitHub and open **NEXORA** in your browser toolbar.

For development, load the `extension/` directory directly. Chrome/Edge 111 or newer is required. No bundler or server is needed for the extension.

### Firefox

1. Get `nexora-firefox.zip` from the [latest GitHub release](https://github.com/MaJiD-PiXeL/NEXORA_Project/releases/latest).
2. In Firefox 128 or newer, open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select the ZIP. The unsigned extension is loaded for the current browser session.

## Features

- Fifteen cinematic palettes inspired by movie, television and game worlds, alongside static artwork in the collection preview.
- 33 additional official, community, vivid and gaming palettes, searchable in the popup and settings.
- Favorites, random themes, and automatic light/dark selection based on your system.
- Theme Builder with 30 editable colors, recoverable autosaved drafts, built-in palettes as starting points, and light/dark palette generation from one seed color.
- A local library of up to 50 personal themes with editing, favorites, preview, direct JSON export and explicit application.
- Readability checks for text, cards, links, buttons, status colors, code and diffs, with foreground repair suggestions. Translucent colors are marked unmeasured.
- Repository, code, profile and pull request/code review previews, including side-by-side comparison.
- Persistent history for the last 20 appearance changes, including typography, layout, components and CSS. Undo works across popup and settings sessions.
- English and Persian interface languages, live synchronization and RTL support with LTR source code.
- 18 component switches, global typography, code tab width, border radius and shadow intensity.
- Lightweight static themes: no animation engine, particles, character overlays or URL polling.
- Custom CSS with size, delimiter and external-resource checks.
- Theme import/export and complete settings backup/restore with validation.
- Accessible keyboard controls, save feedback and live synchronization across settings windows.
- SPA navigation support, including restoration of removed styles and replaced document heads.

Shortcuts: **Ctrl+Shift+G** (macOS: **Command+Shift+G**) toggles the extension; **Alt+Shift+R** selects a random theme. Customize them in your browser's extension-shortcut settings if needed.

Manual theme selection, import and random selection turn automatic system theme selection off. Background, shared Primer surface/text/border colors and typography remain global when individual component rules are disabled. Component switches control additional rules and component-specific tokens. Both current and legacy Primer tokens are mapped, including nested theme providers and dynamically loaded dashboard content. Styles target GitHub selectors; changes to GitHub's markup may require maintenance.

## Personalization

In the popup on GitHub, select **Preview on this page** and choose a palette to try it on the current tab. Press **Esc** or close the popup to cancel. **Apply globally** saves your default palette. **Only for this repo** saves an independent copy that takes priority over the global palette on that repository. Use **Use global theme** to remove the override. Complete backups include repository names and their palettes.

On a pull request's **Files changed** page, select **Review focus** in the popup or press **Alt+Shift+F**. The mode makes added and removed lines easier to distinguish and collapses the file tree when supported by the page layout. It lasts for that review in the current tab. **Download PNG card** in Theme Builder exports your draft. The same button under Import / Export exports your global palette. Both cards use sample code.

In **Workspace → Appearance profiles**, save a named palette with your current typography, layout, component switches and reading preferences. Configure automatic profiles for repository overviews and README files, or for pull requests. The popup's **Tab profile** overrides those rules until the document closes or reloads. **No profile** uses the repository or global palette. The order is live preview, selected profile, repository palette, then global palette.

Use **Workspace → Repository themes** to add and edit palettes by `owner/repository`, restore a repository to the global theme, or copy a saved palette to multiple repositories in one operation. Copy replaces existing palettes for the destinations. Repository and profile palettes are independent snapshots and are included in settings backups.

Open **README reading mode** from the popup on a repository overview or a README file. **Workspace** controls text width, line height and sidebar collapse. A profile can enable reading automatically and use its own saved reading preferences. Press Esc on the page to exit reading mode, or switch it off from the popup.

Set optional keyword, string, comment and line-number colors in **Theme Builder → Syntax colors**. Blank fields inherit GitHub's colors. Review the Code and Code Review samples with your palette. **Import / Export → Import Theme** previews both surfaces before you choose **Save to library** or **Apply globally**.

Choose **My themes** in the library or popup to find saved palettes. **Save to library** creates a palette; **Edit / Rename** loads it into the builder and **Update saved theme** replaces that library entry. **Save a copy** creates another entry. Applying is explicit, so editing/deleting a library entry preserves the independent theme copy already active on GitHub.

Valid color/name edits are saved as a builder draft without changing the active palette. **Use palette colors** loads the selected built-in palette into that draft. Reopening settings recovers the draft automatically. **Discard draft** removes it and returns the builder to the active colors. Drafts are shared between settings windows; the last saved edit wins.

**Settings → Appearance history** restores a prior appearance and removes that entry and newer entries. Undo restores the latest entry. The library, favorites, draft, language and extension enabled state are preserved. A full reset clears these along with history. Complete backups include the library, draft, history and language, with a 2 MB JSON import limit. Existing backups without these fields continue to load with defaults.

**Settings → Interface language** switches English/Persian for the extension UI independently of GitHub. Persian layouts use RTL; code, diffs, CSS and color values stay LTR. The bilingual typography sample shows both reading directions.

Readability uses a 4.5:1 target for the measured foreground/surface combinations, including 15% status-color mixes on code backgrounds for diff rows. A suggested fix considers all checked backgrounds sharing that foreground. If a single foreground cannot satisfy them, adjust the surface colors. Translucent colors are not assigned a misleading ratio. These checks describe the sampled pairs, rather than certifying every GitHub page.

## Cinematic collection

All 15 cinematic palettes remain available in the popup and **Themes** library. They apply colors to GitHub backgrounds, text, buttons, code and contribution cells. The **Profile** switch controls profile styles.

**Open interactive collection** opens a static demo repository with locally bundled artwork. Choose a palette and apply it to GitHub, or open `extension/preview/preview.html` without installing to preview colors. Applying a theme requires the installed extension.

Motion controls and engines have been removed. Older settings and backups remain compatible; obsolete motion preferences are ignored. Theme cards use compact palette samples. Unchanged library cards and preview markup are reused, and GitHub styles are restored through navigation events and observers limited to the document head and root, without polling or body scans.

## Store submission and signed Firefox packages

Run `npm test` and `npm run build` inside `velnar` to produce the two archives in `dist/`.

- **Chrome Web Store:** Sign in to the project's developer account and upload `dist/nexora-extension.zip` in the Developer Dashboard. Use **Customize the appearance of GitHub locally** for the single-purpose description and link the public [privacy policy](https://github.com/MaJiD-PiXeL/NEXORA_Project/blob/main/velnar/PRIVACY.md). Explain that `storage` retains appearance preferences and access to `https://github.com/*` applies styles and identifies the current repository. Add extension screenshots and submit the item for review. [Chrome Web Store publishing guide](https://developer.chrome.com/docs/webstore/publish)
- **Firefox:** Upload `dist/nexora-firefox.zip` in the [AMO Developer Hub](https://addons.mozilla.org/developers/) and choose self-distribution for a signed package to accompany the GitHub release. After approval, download Mozilla's signed `.xpi`. The add-on ID in the generated manifest is `nexora@majid-pixel.github.io`. [Mozilla signing and distribution guide](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/)

## Brand

The canonical silver N mark is taken directly from the NEXORA website design. The original vector is in `assets/nexora-mark.svg`; PNG exports and browser icons are generated from it without redrawing the mark.

NEXORA uses the website’s obsidian (`#08090B`), titanium (`#BFC3C8`) and electric blue (`#426BFF`) palette, with bundled Manrope and Vazirmatn fonts under their included OFL licenses. Its brand statement is **Beyond what exists. / فراتر از آنچه هست.**

## Development and checks

- `extension/`: installable extension source.
- `landing/`: static introduction and ZIP download link. Serve the project root to preview it.
- `assets/`: canonical vector logo and large PNG export.
- `tests/`: regression checks and real-browser smoke tests.
- `scripts/`: icon generation and ZIP packaging.

```sh
npm install
npm test
npm run icons
python scripts/build_zip.py
```

Python 3 is needed only for packaging. `sharp` is used only to generate PNG icons. `npm run build` writes `dist/nexora-extension.zip` and `dist/nexora-firefox.zip`, each with a browser-specific manifest at its root.

Browser smoke tests use Playwright and a separate, disposable browser profile:

```sh
npm install --no-save playwright
# Set NEXORA_BROWSER to an Edge/Chromium executable if required.
node tests/browser-smoke.cjs
npm run test:branding
node tests/studio-smoke.cjs
node tests/static-themes.cjs
npm run test:personalization
npm run test:repositories
node tests/profile-appearance.cjs
```

## Existing installations

The branding check verifies migration of an existing personal library, favorites, history, typography and language from VELNAR, preserves the original storage record, and captures the English/Persian interface and responsive landing page in `artifacts/nexora/`.

After replacing files in an existing unpacked installation, click **Reload** on NEXORA in `chrome://extensions` or `edge://extensions`, then refresh open GitHub tabs so they receive the updated content scripts.

The new settings key is `nexora_settings_v1`. Existing `velnar_settings_v1`, `mavaj_settings_v1` and `gitskin_settings_v1` data are read in that order and migrated on the next successful write, without deleting the original keys. Keep the existing `velnar/extension` folder path when reloading so the unpacked extension keeps its identity. Installing a different folder as a separate unpacked extension may receive a different extension ID; export your old settings and restore that backup in NEXORA in that case. Old theme JSON exports remain supported.

## Privacy

Preferences stay in `chrome.storage.local`. There are no accounts, trackers, analytics or remote assets. Custom CSS cannot load URLs, imports or external fonts. Font-family controls use fonts already installed on your computer. No GitHub tokens or cookies are read.

## License

MIT. See `LICENSE`.
