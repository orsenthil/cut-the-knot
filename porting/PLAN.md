# Porting campaign: status and plan

Two goals: port every cut-the-knot applet worth porting to a game page on this site,
and run an MCP server that tutors from the site's own content. How to port one applet is
in [README.md](README.md); the rules a port follows are in [../CLAUDE.md](../CLAUDE.md).

## Where things stand (December 2026)

- **Inventory:** `porting/manifest.json` lists all 1,324 entries: **1,276 ported**
  (1,235 games, 40 demos, 1 illustration) and **48 skipped** (39 helper libraries,
  7 third-party/runtime packages including `Sliding`, `Java3D`, `j3dutils`,
  `javaview`, `plugin`, `pvTab`, `pvTable`, plus `Leprechauns` and
  `MethodOfMarkers` for third-party rights/art — both already covered by
  `vanishing-rectangles/` and `markers/`).
  Run `node porting/build-manifest.mjs` for the current counts by status.
- **Ports:** **Campaign complete (1,276 done, 0 todo).** Started with the 13
  hand-made originals, followed by parallel cloud runs, a local hourly loop, and
  batches of ten in parallel lanes through November–December 2026, finishing with
  the final previously deferred applets.
- **Gate:** `porting/verify.sh` stands in for review. Every push to `web` goes live on
  GitHub Pages and there are no pull requests.
- **MCP tutor:** `mcp/`, a Node server on Fly.io at
  `https://tutor.coolmaths.ai/mcp` (and `/mcp/me` for signed-in players).
  `.github/workflows/mcp.yml` rebuilds and redeploys it on every push to `web`
  that touches a game, so it always serves the current site. It exposes the
  catalogue, each game's rules and math, the runnable cores, the manifest
  (`porting_status`, `next_to_port`) and tutoring prompts.

## How porting runs now

One porter, locally, one applet per step, committing straight to `web`:

- Claude Code's `/loop` (or a cron job in a session) runs
  "Do one porting step per porting/README.md" every hour. The step is written out in
  full in the README, including the SSH-to-HTTPS fallback, so the prompt stays short.
- Each step skips itself if `web` has a commit from someone else in the last 30
  minutes (another porter is active), and releases claims older than that first.
- Several porters at once (cloud lanes) must claim the applet before starting, by
  pushing an `in-progress` status in `overrides.json`; otherwise they collide (two
  lanes once ported Bicolor Hanoi twice).

## Order of work

1. **Games** (`kind: "game"`): all ported.
2. **Demos** (`kind: "demo"`): all ported (including the previously deferred
   `MorleyConc` and `SimpsonParrondo`).
3. **Illustrations** (`kind: "illustration"`): all portable illustrations ported,
   built on the shared `assets/geom.js` helper (see `porting/GEOM.md`).
4. **Articles** without an applet, listed as `kind: "article"`, plus original
   topic paths (see `docs/topics.md`) and XScreenSaver math demos.
   The "Look for the math" text is always an original, concise explanation that links
   to the cut-the-knot page; Bogomolny's article text is not copied.

## Lessons so far

- Applets copy code from their siblings and keep its leftovers; check the page's
  stated puzzle against the bytecode (CLAUDE.md §1).
- The cut-the-knot pages are sometimes wrong in small ways. Exhaustive checks corrected
  claims in Toads and Frogs (solution counts, palindromes) and 3-Colour Hanoi (which peg
  orders work), and settled open questions in What's Next? and 3-Colour Hanoi. The math
  sections say so.
- The manifest's page URLs come from a sitemap name match and are occasionally wrong;
  `porting/page.mjs` shows whether a page embeds the applet.
- Not every applet is Bogomolny's: Hex7 is Robert Kirkland's, all rights reserved, so
  only its rules were ported.
