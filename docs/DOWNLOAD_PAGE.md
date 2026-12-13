# Download page and site navigation — plan

Plan for a "Download" page on the product website and for the shared navigation that comes with it and with the Getting Started page (`docs/GETTING_STARTED.md`). Modelled on Euclid Sketchpad's site (`euclid-sketchpad` repository: `docs/download/index.html`, `docs/site.css`, `docs/site.js`, `docs/fonts/`), built there on 2026-12-06.

**Status:** built 2026-12-13: `docs/download/index.html`, with `docs/site.css`, `docs/site.js` and `docs/fonts/`; the home page and Getting Started use the same navigation. Needs no screenshots.

## Rule: nothing version-specific

The page links to `https://github.com/cartowong/poincare-sketchpad/releases/latest` and shows no version number, release date, file name or file size, so a release never needs a site edit. Keep it that way, and keep the same rule for the Getting Started page.

## Site structure after the change

| Page | File | Style |
|---|---|---|
| Home | `docs/index.html` | moves to `site.css` + `site.js`, gains the navigation |
| Getting Started | `docs/getting-started/index.html` (new) | `site.css` + `site.js` |
| Download | `docs/download/index.html` (new) | `site.css` + `site.js` |
| Privacy | `docs/privacy/index.html` | keeps `style.css`, no navigation (as on Euclid's site) |
| Support | `docs/support/index.html` | keeps `style.css`, no navigation |
| poincare-sketchpad-js demo | `docs/poincare-sketchpad-js/index.html` | keeps its own look, no navigation |

`docs/style.css` stays for the three pages that keep it.

**Navigation** (top bar, same on the three main pages): the app icon and "Poincaré Sketchpad" linking to Home, then **Home**, **Getting Started**, **Download**, with `aria-current="page"` on the current one. Euclid's markup is `<header class="nav">` → `.wrap.nav-in` → `a.brand` + `nav[aria-label=Main] > ul`.

**Footer** (same on the three main pages): Privacy Policy (`privacy/index.html`), Support (`support/index.html`), GitHub (`https://github.com/cartowong/poincare-sketchpad`), then "© 2026 Carto Wong". The current home footer links Support to GitHub issues; switch it to the support page, which itself links to the issues.

**Reuse from Euclid**

- `fonts/jost-latin.woff2` and `fonts/README.md`: copy as they are (Jost, SIL OFL, self-hosted so the site loads nothing from third parties).
- `site.js`: copy. Its three parts are generic (reset buttons via `data-reset`, platform highlight on the Download page, pinned stage on Getting Started). Change the header comment from Euclid to Poincare.
- `site.css`: copy, then change: `euclid-diagram` selectors to `poincare-diagram`; remove the per-figure aspect ratios used for Euclid's `bounds` (every `<poincare-diagram>` is square); keep the `.plate`, `.key` and `.plate-foot` rules, which the current Poincare home page already uses with the same markup. Check the key sample colors against the home page's.
- Home page: keep the Fig. 1 plate and the app screenshot section; replace the "Download" button block with a link to the Download page and to Getting Started; drop the inline reset script in favor of `data-reset` on the button.
- Also the README's "Download" section can link to the new page; not required.

## Page content

Title: `Download — Poincaré Sketchpad`. Meta description: "Download Poincaré Sketchpad for macOS or Windows."

**Heading:** Download — "Free for macOS and Windows".

**One row per platform** (`ul.files > li.file[data-os]`). `site.js` highlights the reader's own platform ("This computer") and makes its button solid; all rows stay visible.

| Platform | What | Text | Button |
|---|---|---|---|
| macOS | `.dmg` installer | Open it and drag Poincaré Sketchpad to the Applications folder. Built for Apple silicon. The first launch needs four extra steps (link to `#first-launch`). | "Download for macOS" → releases/latest |
| Windows | `.msi` installer | Run it to install. The installer lets you choose the folder and can add a Start menu entry. | "Download for Windows" → releases/latest |
| Linux | No installer yet. | – | "Build from source" → `https://github.com/cartowong/poincare-sketchpad#building-from-source` |

Source of these facts: `README.md` "Download" section and `.github/workflows/release.yml` (installers built on `macos-latest` and `windows-latest`, which is Apple silicon on the macOS side, the same as Euclid).

**First launch on macOS** (`#first-launch`): "The app is not code-signed, so macOS blocks it the first time."

1. Double-click the app to trigger the warning, then dismiss it.
2. Go to **System Settings → Privacy & Security**.
3. Scroll down to the message about Poincaré Sketchpad being blocked.
4. Click **Open Anyway** and enter your password.

(Text from `README.md`. macOS names the app bundle in that message, and the bundle is "Poincaré Sketchpad" (`imageName` in `build.gradle.kts`), which matches the site's spelling of the product name.)

**Two side-by-side boxes:**

- *Versions.* "The buttons above open the latest release on GitHub. Pick the **.dmg** file for macOS or the **.msi** file for Windows." Links: Full changelog (`https://github.com/cartowong/poincare-sketchpad/blob/main/docs/CHANGELOG.md`), All releases (`https://github.com/cartowong/poincare-sketchpad/releases`).
  The releases page also carries `js-v…` tags for poincare-sketchpad-js once it is released. "Latest" is whichever release GitHub marks as latest, so a library release could take that place. Before the first `js-v` release, decide how it is published (for example not marked as latest) so the buttons keep opening the app release.
- *Free and open source.* "Licensed under GPL v3.0." and "The app makes no network requests and collects nothing (see the Privacy Policy)." Check the second sentence against `docs/privacy/index.html` before publishing.

**After downloading** (`.dl-next`): "Draw your first hyperbolic triangle in about ten minutes." Button: "Getting started" → `../getting-started/index.html`.

**Also available:** "Also available: Euclid Sketchpad and Riemann Sketchpad." linking `https://cartowong.github.io/euclid-sketchpad/` and `https://cartowong.github.io/riemann-sketchpad/`.

## Open questions

- `releases/latest` and future `js-v…` library releases (above).
