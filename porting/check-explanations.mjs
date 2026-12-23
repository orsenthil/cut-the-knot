#!/usr/bin/env node
"use strict";

/*
 * Tests porting/lib/markdown.mjs and validates every explanations/<slug>.md
 * against its game's rendered HTML.
 *
 *   node porting/check-explanations.mjs
 */

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseFrontmatter, renderInline, renderMarkdownBody, parseExplanation } from "./lib/markdown.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..");
const EXPLANATIONS = join(REPO, "explanations");

let checks = 0;
let failed = 0;

function check(label, ok, detail = "") {
  checks++;
  if (!ok) {
    console.error(`FAIL ${label}${detail ? `: ${detail}` : ""}`);
    failed++;
  }
}

function equal(label, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  check(label, ok, ok ? "" : `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
}

/* ----------------------------------------------------- 1. compiler tests */

{
  const { frontmatter, body } = parseFrontmatter(
    '---\ngame: "Swap the knights: red and blue."\nhowToPlay: Tap a knight.\n---\n\nHello.\n',
  );
  equal("frontmatter parses quoted and plain values", frontmatter, {
    game: "Swap the knights: red and blue.",
    howToPlay: "Tap a knight.",
  });
  equal("frontmatter leaves body intact", body.trim(), "Hello.");
}

equal(
  "wiki link with balanced parentheses",
  renderInline("See [Hex](wiki:Hex_(board_game)) and [parity](wiki:Parity_(mathematics))."),
  'See <a class="wiki-term" data-wiki="Hex_(board_game)" href="https://en.wikipedia.org/wiki/Hex_(board_game)" target="_blank" rel="noopener">Hex</a> and <a class="wiki-term" data-wiki="Parity_(mathematics)" href="https://en.wikipedia.org/wiki/Parity_(mathematics)" target="_blank" rel="noopener">parity</a>.',
);

equal(
  "inline code protects asterisks and brackets",
  renderInline("Compute `2 * n + [k]` and *emphasis* and **bold**."),
  "Compute <code>2 * n + [k]</code> and <em>emphasis</em> and <strong>bold</strong>.",
);

equal(
  "multiplication asterisks are not italicized",
  renderInline("Area is a * b * c."),
  "Area is a * b * c.",
);

equal(
  "tip block compiles to p.tip",
  renderMarkdownBody(":::tip\nTry the corner first.\n:::"),
  '<p class="tip">Try the corner first.</p>',
);

equal(
  "blockquote with multiple lines uses br",
  renderMarkdownBody("> `a + b = c`\n> `c > 0`"),
  "<blockquote><code>a + b = c</code><br>\n<code>c > 0</code></blockquote>",
);

equal(
  "lists compile to ul and ol",
  renderMarkdownBody("- one\n- two\n\n1. first\n2. second"),
  "<ul>\n<li>one</li>\n<li>two</li>\n</ul>\n\n<ol>\n<li>first</li>\n<li>second</li>\n</ol>",
);

equal(
  "raw HTML table passes through untouched",
  renderMarkdownBody('<table class="facts">\n<tr><td>a</td></tr>\n</table>'),
  '<table class="facts">\n<tr><td>a</td></tr>\n</table>',
);

/* ------------------------------------------- 2. validate all game files */

const gamesDir = join(REPO, "games");
const gameSlugs = readdirSync(gamesDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(gamesDir, d.name, "meta.json")))
  .map((d) => d.name)
  .sort();

const stripToText = (html) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&times;/g, "×")
    .replace(/&minus;/g, "−")
    .replace(/\s+/g, " ")
    .trim();

const wikiTermsOf = (html) => [...html.matchAll(/data-wiki="([^"]+)"/g)].map((m) => m[1]);
const h2sOf = (html) => [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => stripToText(m[1]));

for (const slug of gameSlugs) {
  const mdPath = join(EXPLANATIONS, `${slug}.md`);
  if (!existsSync(mdPath)) {
    check(`${slug}: explanations/${slug}.md exists`, false);
    continue;
  }
  const md = readFileSync(mdPath, "utf8");
  const { rulesHtml, mathHtml } = parseExplanation(md);
  check(`${slug}: compiles #rules`, Boolean(rulesHtml));
  if (slug !== "maths-quiz") {
    check(`${slug}: compiles #math`, Boolean(mathHtml));
  }

  // Semantic fidelity check against current index.html
  const html = readFileSync(join(gamesDir, slug, "index.html"), "utf8");
  const origRules = /<div\b[^>]*\bid="rules"[^>]*>[\s\S]*?<\/div>/i.exec(html)?.[0] ?? "";
  const origMath = /<details\b[^>]*\bid="math"[^>]*>[\s\S]*?<\/details>/i.exec(html)?.[0] ?? "";

  if (rulesHtml && origRules) {
    const a = stripToText(origRules);
    const b = stripToText(rulesHtml);
    check(`${slug}: #rules text matches`, a === b, a === b ? "" : `\n  orig: ${a}\n  comp: ${b}`);
  }
  if (mathHtml && origMath) {
    const a = stripToText(origMath);
    const b = stripToText(mathHtml);
    check(`${slug}: #math text matches`, a === b, a === b ? "" : `\n  orig: ${a.slice(0, 160)}\n  comp: ${b.slice(0, 160)}`);
    equal(`${slug}: #math h2 headings match`, h2sOf(mathHtml), h2sOf(origMath));
    equal(`${slug}: #math wiki-terms match`, wikiTermsOf(mathHtml), wikiTermsOf(origMath));
  }
}

if (failed) {
  console.error(`FAIL explanations (${failed} of ${checks} checks failed)`);
  process.exit(1);
}
console.log(`ok   explanations (${checks} checks across ${gameSlugs.length} games)`);
