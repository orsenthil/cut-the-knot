// Three Concurrent Perpendiculars: illustration walkthrough.
// Checks initial view, dragging D and a corner, all four checkboxes,
// keyboard handle control, reset, and a flat degenerate triangle.
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const drag = async (from, to) => {
    const box = await board.boundingBox();
    const at = (x, y) => ({ x: box.x + (x / 600) * box.width, y: box.y + (y / 550) * box.height });
    const a = at(...from), b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };
  const show = async (id, on) => {
    const el = page.locator("#" + id);
    if ((await el.isChecked()) !== on) await el.click();
  };

  log("initial:", await text("#status"));
  await shot("start");

  // Show premise, statement and names, and move D slightly so E, F, G sit comfortably on screen.
  await show("nameBox", true);
  await show("premiseBox", true);
  await show("statementBox", true);
  await drag([230, 300], [215, 275]);
  log("premise+statement:", await text("#status"));
  await shot("premise-statement");

  if (!first) return; // dark pass only needs the key views above

  // Turn on the full hint (circles, Simson line, Maxwell point D').
  await show("hintBox", true);
  log("all options on:", await text("#status"));
  await shot("all-options");

  // Keyboard movement on handle D; focus must remain on the handle.
  const handleD = page.locator("#board circle.point-d-handle");
  await handleD.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Reset restores the applet's starting configuration and clears all checkboxes.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");

  // Degenerate flat triangle: A, B, C collinear.
  await drag([240, 110], [240, 395]);
  await drag([150, 412], [150, 395]);
  await drag([300, 378], [300, 395]);
  log("flat:", await text("#status"));
  await shot("flat");
};
