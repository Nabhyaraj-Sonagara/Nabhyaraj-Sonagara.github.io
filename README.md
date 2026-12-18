# nabhyaraj-sonagara.github.io

My personal site, built on my Mission Control design system: retro print, halftone pictures, Cormorant headings. Static HTML served by GitHub Pages from the `main` branch root. No framework and no dependencies.

## Pages

| Path | What is there |
|---|---|
| `/` | My painting as a full-bleed true-colour halftone cover, then featured work |
| `/work/` | Every project in a staggered spread |
| `/work/<project>/` | Each project as a duotone poster in its own colour, with its facts and notes |
| `/interests/` | One pinned, scroll-driven halftone and ASCII scene per interest |
| `/interests/research/` | The research, and my Substack articles |
| `/about/` | A halftone portrait that zooms into an eye and opens `soul.md` |
| `/contact/` | How to reach me |
| `/legacy/` | An exhibition of every earlier design of the site |

`/research/`, `/timeline/` and `/quantization-aware-reasoning-distillation/` are kept only as redirects, so old links still land somewhere. `/Iris/` is Iris's own site and is not part of these designs.

## Editing

Most of the words live in `src/content.mjs`; `soul.md` (the About page) is its own file, `src/soul.md`, shown exactly as written. Change them, then rebuild:

```bash
node src/build.mjs
```

That rewrites every `index.html`, `404.html` and `sitemap.xml`. Commit the result and push; the site is live about a minute later.

- **Add a project:** add an entry to `projects` in `src/content.mjs`, and its picture to `heroes` (with `poster`, its colour on the project page).
- **Change a page's picture:** `heroes` in `src/content.mjs`. Pictures live in `assets/heroes/`; cut-out pictures are transparent WebP. `ink` is the page's colour, picked from the picture.
- **Substack articles** are read from `nabhyaraj.substack.com/feed` on every build. The last copy is kept in `src/substack.json`, so the site still builds, with the articles it last saw, when the feed cannot be reached.

## Legacy designs

`/legacy/` keeps a working, frozen copy of every earlier design: `legacy/original/` (18 Oct – 1 Nov 2026) and `legacy/kinetic/` (1 Nov – 18 Dec 2026). Each page in them is marked noindex. To freeze the current design before replacing it:

```bash
node tools/legacy/freeze.mjs <last commit of that design> <name>
```

The script copies the served files from that commit into `legacy/<name>/` and points every link at the frozen copy. Links to `/Iris/` and `/Basalt/` stay pointed at the live sites. Then add the design to the `/legacy/` page in `src/build.mjs`, with a screenshot of its home page in `assets/heroes/`.

## Files

- `src/content.mjs`: the words, the projects and each page's picture.
- `src/soul.md`: the About page.
- `src/mc.mjs`: the Mission Control components (hero, spread, poster, page shell).
- `src/build.mjs`: builds every page.
- `assets/mc/`: Mission Control's tokens, fonts, styles and halftone engine (`bundle.*`), plus the site's own styles and scripts. `site.js` prints the pictures; `interests.js` runs the Interests scenes; `about.js` runs the portrait zoom.
- `og.png`: the link-preview image, a halftone of the home cover.
