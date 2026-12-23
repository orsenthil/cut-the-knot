# Game & Math Explanations (`explanations/`)

Each puzzle's rules and **"Look for the math"** explanation lives here as its own standalone Markdown file: `explanations/<slug>.md`.

You can edit any explanation here without touching the game's HTML, CSS, or JavaScript.

## File format

```markdown
---
game: One sentence saying what the game is or what winning means.
howToPlay: One or two short sentences explaining how to play.
---

Short intro paragraph. Link each named concept once with Wikipedia hovercard
shorthand: [Brouwer fixed-point theorem](wiki:Brouwer_fixed-point_theorem).

## Section heading

Explanation paragraph with `formulas in code`, *italics*, and **bold**.

> Highlighted formula or key invariant

:::tip
Optional suggestion for something to try on the board.
:::
```

### Conventions
- **Frontmatter**: Use `game:` (or `whatItShows:` for non-game simulations like `euler2d`) and `howToPlay:`. Keep both short and jargon-free for young players.
- **Headings**: Use `##` (not `#` or `###`) for sections inside "Look for the math".
- **Wikipedia hovercards**: Write `[display text](wiki:Wikipedia_Page_Title)`. This compiles to `<a class="wiki-term" data-wiki="Wikipedia_Page_Title" ...>`.
- **Tip callout**: Wrap an optional closing tip in `:::tip` … `:::`.
- **Subscripts / superscripts / diagrams**: Inline `<sup>`/`<sub>` and raw HTML blocks (`<table>`, `<svg>`) are preserved as-is.

## Applying edits to the site

After editing one or more `.md` files:

```sh
node porting/stamp-pages.mjs <slug>   # or omit <slug> to stamp all changed pages
node porting/check-explanations.mjs   # validate Markdown and compiler tests
```
