// Radical Center: drag the points into two different pictures, use the
// keyboard alone, and press both controls in both directions. There is no
// win or loss in this illustration.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs radical-center

async function dragHandle(page, labelStart, dx, dy) {
  const handle = page.locator(`#board circle.geom-handle[aria-label^="${labelStart}"]`);
  const box = await handle.boundingBox();
  if (!box) throw new Error(`no handle found for ${labelStart}`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 12 });
  await page.mouse.up();
}

export default async ({ page, first, log, shot, text }) => {
  log("opening:", await text("#status"));
  await shot("opening");

  // First picture: move T, which brings the centres and P onto the tangent.
  await dragHandle(page, "Point T.", 24, -18);
  await dragHandle(page, "Point S1.", -18, 22);
  log("after dragging T and S1:", await text("#status"));
  await shot("dragged");
  if (!first) return; // the dark run only needs the screenshots above

  // Second picture: keyboard-only moves, with Shift, then the names toggle.
  await page.click("#newBtn");
  await page.locator('#board circle.geom-handle[aria-label^="Point P."]').focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  await page.locator('#board circle.geom-handle[aria-label^="Point O2."]').focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after keyboard moves:", String(focused).slice(0, 60));
  await dragHandle(page, "Point S2.", 20, -16);
  log("after keyboard and S2:", await text("#status"));
  await shot("keyboard");

  // Press every control in both directions and leave the board reset.
  await page.click("#namesBtn");
  log("names off:", await text("#status"));
  await shot("names-off");
  await dragHandle(page, "Point O1.", -16, 0);
  await page.click("#namesBtn");
  log("names on again:", await text("#status"));
  await page.click("#newBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};
