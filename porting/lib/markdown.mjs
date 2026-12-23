"use strict";

/*
 * Zero-dependency Markdown compiler for coolmaths explanations.
 *
 * Each game's prose lives in explanations/<slug>.md:
 *
 *   ---
 *   game: one sentence saying what the game is or what winning means.
 *   howToPlay: one or two short sentences saying how to play.
 *   ---
 *
 *   Intro paragraph with a [Wikipedia term](wiki:Article_Title).
 *
 *   ## Section heading
 *
 *   Body paragraph with `code`, *italics*, **bold**, and > blockquotes.
 *
 *   :::tip
 *   Optional closing tip.
 *   :::
 *
 * Use `whatItShows:` instead of `game:` for simulations like euler2d.
 * Raw HTML blocks (<table>, <div class=...>, <p style=...><svg>...</svg></p>)
 * and inline HTML tags (<sup>, <sub>, <kbd>, <cite>, <q>, <br>) pass through
 * verbatim.
 */

const WIKI_BASE = "https://en.wikipedia.org/wiki/";

/** Parse YAML-like frontmatter (`--- ... ---`) at the top of a Markdown file. */
export function parseFrontmatter(md) {
  const normalized = md.replace(/\r\n?/g, "\n");
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(normalized);
  if (!match) return { frontmatter: {}, body: normalized };
  const frontmatter = {};
  for (const rawLine of match[1].split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      try {
        val = val.startsWith('"') ? JSON.parse(val) : val.slice(1, -1).replace(/''/g, "'");
      } catch {
        val = val.slice(1, -1);
      }
    }
    frontmatter[key] = val;
  }
  return { frontmatter, body: normalized.slice(match[0].length) };
}

/** Compile inline Markdown (code spans, wiki links, web links, bold, italic). */
export function renderInline(text) {
  // Protect inline `code` spans first so *, _, [ inside code are untouched.
  const codes = [];
  let out = text.replace(/`([^`]+)`/g, (_, inner) => {
    const token = `\x00CODE${codes.length}\x00`;
    codes.push(`<code>${inner}</code>`);
    return token;
  });

  // Protect existing raw HTML tags (e.g. <a ...>, <sup>, <sub>, <br>) so their
  // attributes are never matched by bold/italic/link rules.
  const tags = [];
  out = out.replace(/<[^>]+>/g, (tag) => {
    const token = `\x00TAG${tags.length}\x00`;
    tags.push(tag);
    return token;
  });

  // Wikipedia hovercard links: [label](wiki:Page_Title)
  out = out.replace(/\[([^\]]+)\]\(wiki:((?:[^()\s]|\([^()]*\))+)\)/g, (_, label, page) => {
    const safePage = page.replace(/"/g, "&quot;");
    return `<a class="wiki-term" data-wiki="${safePage}" href="${WIKI_BASE}${safePage}" target="_blank" rel="noopener">${label}</a>`;
  });

  // Standard links: [label](url)
  out = out.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()]*\))+)\)/g, (_, label, href) => {
    const safeHref = href.replace(/"/g, "&quot;");
    if (/^https?:\/\//i.test(href)) {
      return `<a href="${safeHref}" target="_blank" rel="noopener">${label}</a>`;
    }
    return `<a href="${safeHref}">${label}</a>`;
  });

  // Bold **...** then italic *...* (never inside expressions like 12*5*7 or A*, B*)
  out = out.replace(/\*\*([^\s*](?:[^*]*[^\s*])?)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(?<![A-Za-z0-9*])\*([^\s*](?:[^*]*[^\s*])?)\*(?![A-Za-z0-9*])/g, "<em>$1</em>");

  // Restore protected tags and code spans.
  out = out.replace(/\x00TAG(\d+)\x00/g, (_, i) => tags[Number(i)]);
  out = out.replace(/\x00CODE(\d+)\x00/g, (_, i) => codes[Number(i)]);
  return out;
}

const RAW_BLOCK_START = /^<(?:div|table|svg|figure|p\s+style=)\b/i;

/** Compile Markdown body blocks into HTML lines for inside <div class="math-body">. */
export function renderMarkdownBody(body) {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // :::tip ... :::
    if (/^:::tip\s*$/i.test(trimmed)) {
      i++;
      const tipLines = [];
      while (i < lines.length && !/^:::\s*$/.test(lines[i].trim())) {
        tipLines.push(lines[i].trim());
        i++;
      }
      if (i < lines.length) i++; // consume closing :::
      blocks.push(`<p class="tip">${renderInline(tipLines.filter(Boolean).join(" "))}</p>`);
      continue;
    }

    // Raw HTML block (<table>, <div ...>, <svg>, <p style=...>)
    if (RAW_BLOCK_START.test(trimmed)) {
      const raw = [];
      while (i < lines.length && lines[i].trim() !== "") {
        raw.push(lines[i]);
        i++;
      }
      blocks.push(raw.join("\n"));
      continue;
    }

    // Headings: ## or ###
    const hMatch = /^(#{2,3})\s+(.*)$/.exec(trimmed);
    if (hMatch) {
      const level = hMatch[1].length;
      blocks.push(`<h${level}>${renderInline(hMatch[2].trim())}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote: consecutive > lines
    if (/^>\s?/.test(trimmed)) {
      const qLines = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      const rendered = qLines.map((l) => renderInline(l)).join("<br>\n");
      blocks.push(`<blockquote>${rendered}</blockquote>`);
      continue;
    }

    // Unordered list: consecutive - or * items
    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^[-*]\s+/, ""))}</li>`);
        i++;
      }
      blocks.push(`<ul>\n${items.join("\n")}\n</ul>`);
      continue;
    }

    // Ordered list: consecutive 1. items
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ""))}</li>`);
        i++;
      }
      blocks.push(`<ol>\n${items.join("\n")}\n</ol>`);
      continue;
    }

    // Paragraph: consecutive non-blank lines until another block starts
    const para = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (!t || /^#{2,3}\s+/.test(t) || /^:::tip\s*$/i.test(t) || /^>\s?/.test(t) || /^[-*]\s+/.test(t) || /^\d+\.\s+/.test(t) || RAW_BLOCK_START.test(t)) {
        break;
      }
      para.push(t);
      i++;
    }
    blocks.push(`<p>${renderInline(para.join(" "))}</p>`);
  }

  return blocks.join("\n\n");
}

/** Build the stamped #rules HTML from frontmatter. */
export function renderRulesHtml(frontmatter) {
  const leadLabel = frontmatter.whatItShows !== undefined ? "What it shows:" : "Game:";
  const leadText = frontmatter.whatItShows !== undefined ? frontmatter.whatItShows : frontmatter.game;
  const howToPlay = frontmatter.howToPlay;
  if (!leadText || !howToPlay) return null;
  return [
    '<div id="rules">',
    `    <strong>${leadLabel}</strong> ${renderInline(leadText)}<br>`,
    `    <strong>How to play:</strong> ${renderInline(howToPlay)}`,
    "  </div>",
  ].join("\n");
}

/** Build the stamped <details id="math"> HTML from Markdown body + optional summary. */
export function renderMathHtml(body, summary = "Look for the math") {
  const inner = renderMarkdownBody(body);
  if (!inner) return null;
  const indented = inner
    .split("\n")
    .map((line) => (line ? `      ${line}` : ""))
    .join("\n");
  return [
    '<details id="math">',
    `    <summary>${summary}</summary>`,
    '    <div class="math-body">',
    indented,
    "    </div>",
    "  </details>",
  ].join("\n");
}

/** Parse one explanations/<slug>.md file into stamped rulesHtml and mathHtml. */
export function parseExplanation(mdText) {
  const { frontmatter, body } = parseFrontmatter(mdText);
  const rulesHtml = renderRulesHtml(frontmatter);
  const mathHtml = renderMathHtml(body, frontmatter.summary || "Look for the math");
  return { frontmatter, body, rulesHtml, mathHtml };
}
