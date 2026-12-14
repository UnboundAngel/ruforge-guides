# ruforge-guides

Community resources shown on game pages in [RuForge](https://ruforge.app). Every link is its own small file under `sources/`, so any number of submissions can wait for review at once and merge in any order.

## Submitting

Most submissions come from the app: open a game, Guides tab, add a link. That opens a pull request here for review.

Manual pull requests are welcome too:

1. Add `sources/<slug>/links/<id>.json` (format below). `node scripts/link-id.mjs <url>` prints the file name; CI also prints it if the name is wrong.
2. New game? Also add `sources/<slug>/game.json`.
3. Run `npm ci && npm run validate` before opening the PR. CI runs the same check.

Never edit `index.json` or `games/*.json` in a pull request. They are built from `sources/` after every merge to `main` (the `build` workflow commits them), and CI refuses PRs that touch them. That is what keeps pull requests from conflicting with each other.

## Layout

```
sources/
  minecraft/
    game.json            name, store ids, aliases, section order
    links/
      3b3ba727ed.json    one link
      ce87e15929.json    one link
index.json               built: every game, for matching installed games
games/minecraft.json     built: what the app shows on the Minecraft page
```

### sources/&lt;slug&gt;/game.json

```json
{
  "slug": "minecraft",
  "name": "Minecraft",
  "steamAppId": 123,
  "msStoreId": "9NBLGGH2JHXJ",
  "aliases": ["Minecraft Java"],
  "sections": ["Wikis", "Seed maps", "Tools"]
}
```

- `slug`: lowercase letters, digits and single hyphens. Matches the folder name.
- `steamAppId` / `msStoreId` / `aliases`: optional, used by the app to match your installed game.
- `sections`: optional display order. Sections not listed come after, oldest first.

### sources/&lt;slug&gt;/links/&lt;id&gt;.json

```json
{
  "section": "Wikis",
  "url": "https://minecraft.wiki/",
  "name": "Minecraft Wiki",
  "line": "One line on what it is.",
  "open": "glance",
  "credit": "optional, who suggested it",
  "order": 1,
  "added": "2026-12-14T21:56:13Z"
}
```

- `<id>`: first 10 hex characters of the SHA-256 of the normalized URL (tracking parameters, fragment, trailing slash and `index.html` removed). The same URL in the same game always has the same file name, so a duplicate shows up as the same file.
- `section`: free-form. Reuse an existing title when one fits; matching ignores case.
- `open`: `glance` opens inside RuForge in a preview card; `browser` opens your default browser. Use `browser` for sites that need a login or break when embedded.
- `order`: optional position inside its section. Numbered links come first, then the rest by `added`.
- `https` only.

## What gets accepted

Useful, free to use, and about that game: wikis, maps, calculators, trackers, mod hosts, guides. No piracy, cheats for online play, referral links or paywalled content.
