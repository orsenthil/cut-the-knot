#!/usr/bin/env node
"use strict";

/*
 * Extracts <div id="rules"> and <details id="math"> from every game's
 * index.html into standalone Markdown files under explanations/<slug>.md.
 *
 *   node porting/extract-explanations.mjs            # all games
 *   node porting/extract-explanations.mjs hex7 hanoi # specific slugs
 */

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..");
const OUT = join(REPO, "explanations");

const collapseWs = (s) => s.replace(/\s+/g, " ").trim();

/** Convert inline HTML inside a paragraph/heading/list-item/rule to Markdown. */
function htmlInlineToMd(html) {
  let s = collapseWs(html);

  // Protect <code>...</code> spans first (convert to backticks when safe)
  const codes = [];
  s = s.replace(/<code>([\s\S]*?)<\/code>/gi, (whole, inner) => {
    const clean = collapseWs(inner);
    const token = `\x00C${codes.length}\x00`;
    codes.push(clean.includes("`") ? `<code>${clean}</code>` : `\`${clean}\``);
    return token;
  });

  // Wikipedia hovercard links -> [label](wiki:Page_Title)
  s = s.replace(/<a\b([^>]*\bdata-wiki="([^"]+)"[^>]*)>([\s\S]*?)<\/a>/gi, (_, _attrs, page, label) => {
    return `[${collapseWs(label)}](wiki:${page})`;
  });

  // Other plain <a href="...">label</a> links
  s = s.replace(/<a\b([^>]*\bhref="([^"]+)"[^>]*)>([\s\S]*?)<\/a>/gi, (whole, attrs, href, label) => {
    if (/\bclass=|\bdata-/.test(attrs)) return whole;
    return `[${collapseWs(label)}](${href})`;
  });

  // <strong> and <em> -> **...** and *...* when unambiguous
  s = s.replace(/<strong>([\s\S]*?)<\/strong>/gi, (whole, inner) => {
    const clean = collapseWs(inner);
    if (!clean || clean.includes("*")) return whole;
    return `**${clean}**`;
  });
  s = s.replace(/<em>([\s\S]*?)<\/em>/gi, (whole, inner, offset, str) => {
    const clean = collapseWs(inner);
    if (!clean || clean.includes("*")) return whole;
    const prev = offset > 0 ? str[offset - 1] : "";
    const next = str[offset + whole.length] || "";
    if (/[A-Za-z0-9]/.test(prev) || /[A-Za-z0-9]/.test(next)) return whole;
    return `*${clean}*`;
  });

  s = s.replace(/\x00C(\d+)\x00/g, (_, i) => codes[Number(i)]);
  return s.trim();
}

/** Extract #rules into { leadKey, leadText, howToPlay }. */
function extractRules(html) {
  const m = /<div\b[^>]*\bid="rules"[^>]*>([\s\S]*?)<\/div>/i.exec(html);
  if (!m) return null;
  const parts = m[1].split(/<br\s*\/?>/i);
  if (parts.length < 2) return null;
  const first = parts[0];
  const second = parts.slice(1).join(" ");
  const leadMatch = /<strong>\s*(Game|What it shows):\s*<\/strong>([\s\S]*)/i.exec(first);
  const howMatch = /<strong>\s*How to play:\s*<\/strong>([\s\S]*)/i.exec(second);
  if (!leadMatch || !howMatch) return null;
  const leadKey = /^what it shows$/i.test(leadMatch[1]) ? "whatItShows" : "game";
  return {
    leadKey,
    leadText: htmlInlineToMd(leadMatch[2]),
    howToPlay: htmlInlineToMd(howMatch[1]),
  };
}

/** Extract top-level blocks from <div class="math-body">...</div> into Markdown. */
function extractMathBody(html) {
  const m = /<details\b[^>]*\bid="math"[^>]*>[\s\S]*?<div\b[^>]*\bclass="math-body"[^>]*>([\s\S]*?)<\/div>\s*<\/details>/i.exec(html);
  if (!m) return "";
  const body = m[1].trim();
  const blocks = [];

  // Tokenize top-level HTML blocks in order
  const re =
    /<(h[23])\b[^>]*>([\s\S]*?)<\/\1>|<p\b([^>]*)>([\s\S]*?)<\/p>|<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>|<(ul|ol)\b[^>]*>([\s\S]*?)<\/\6>|<(table|div)\b[^>]*>[\s\S]*?<\/\8>/gi;

  let match;
  while ((match = re.exec(body)) !== null) {
    const [full, hTag, hInner, pAttrs, pInner, bqInner, listTag, listInner, rawTag] = match;

    if (rawTag) {
      // Preserve raw HTML block (<table>, <div ...>) with normalized indentation
      const dedented = full
        .split("\n")
        .map((l) => l.replace(/^ {1,6}/, ""))
        .join("\n")
        .trim();
      blocks.push(dedented);
      continue;
    }

    if (hTag) {
      const hashes = hTag.toLowerCase() === "h3" ? "###" : "##";
      blocks.push(`${hashes} ${htmlInlineToMd(hInner)}`);
      continue;
    }

    if (pInner !== undefined) {
      if (/\bstyle=/i.test(pAttrs || "") || /<svg\b/i.test(pInner)) {
        const dedented = full
          .split("\n")
          .map((l) => l.replace(/^ {1,6}/, ""))
          .join("\n")
          .trim();
        blocks.push(dedented);
      } else if (/\bclass="[^"]*\btip\b/i.test(pAttrs || "")) {
        blocks.push(`:::tip\n${htmlInlineToMd(pInner)}\n:::`);
      } else {
        blocks.push(htmlInlineToMd(pInner));
      }
      continue;
    }

    if (bqInner !== undefined) {
      const inner = bqInner.replace(/<\/?p\b[^>]*>/gi, "").trim();
      const lines = inner
        .split(/<br\s*\/?>/i)
        .map((line) => `> ${htmlInlineToMd(line)}`)
        .filter((line) => line !== "> ");
      blocks.push(lines.join("\n"));
      continue;
    }

    if (listTag) {
      const ordered = listTag.toLowerCase() === "ol";
      const items = [...listInner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((im, idx) => {
        const prefix = ordered ? `${idx + 1}. ` : "- ";
        return `${prefix}${htmlInlineToMd(im[1])}`;
      });
      blocks.push(items.join("\n"));
    }
  }

  return blocks.join("\n\n");
}

function yamlValue(val) {
  // Always JSON-quote if value contains characters that can confuse plain YAML
  if (/[:#"'\n\r]|^\s|\s$|^[-*?\[\]{}&!|>%@`]/.test(val)) {
    return JSON.stringify(val);
  }
  return val;
}

function main() {
  mkdirSync(OUT, { recursive: true });
  const named = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const gamesDir = join(REPO, "games");
  const slugs = named.length
    ? named
    : readdirSync(gamesDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && existsSync(join(gamesDir, d.name, "meta.json")))
        .map((d) => d.name)
        .sort();

  let count = 0;
  for (const slug of slugs) {
    const htmlPath = join(gamesDir, slug, "index.html");
    if (!existsSync(htmlPath)) continue;
    const html = readFileSync(htmlPath, "utf8");
    const rules = extractRules(html);
    if (!rules) {
      console.error(`${slug}: could not extract #rules`);
      process.exit(1);
    }
    const math = extractMathBody(html);
    const lines = [
      "---",
      `${rules.leadKey}: ${yamlValue(rules.leadText)}`,
      `howToPlay: ${yamlValue(rules.howToPlay)}`,
      "---",
    ];
    if (math) lines.push("", math);
    writeFileSync(join(OUT, `${slug}.md`), lines.join("\n") + "\n");
    count++;
  }
  console.log(`extracted ${count} explanations -> explanations/`);
}

main();
