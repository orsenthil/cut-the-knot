// Parallelogram Law In 4: explore the construction, press every control and
// sweep both view options in each direction. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs parallelogram-law-in-4
export default async ({ page, first, log, shot, text }) => {
  const status = async () => {
    const cls = (await page.getAttribute("#status", "class")) || "";
    return (await text("#status")) + " [" + (cls.trim() || "unexplored") + "]";
  };

  log("on load:", await status());

  if (first) {
    // Two keyboard moves: focus must stay on the board after each redraw.
    await page.focus("#handle-A");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowDown");
    const focus = await page.evaluate(() => document.activeElement && document.activeElement.id);
    log("focus after two arrow moves:", focus);
    log("after keyboard moves:", await status());

    // Drag the fourth corner J with the pointer, so all four corners move.
    const box = await page.locator("#handle-J").boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 26, cy - 18, { steps: 5 });
    await page.mouse.up();
    log("after dragging J:", await status());
  }

  await page.click("#viewBtn");
  log("one picture:", await status());
  await shot("one-picture");
  await page.click("#viewBtn");
  log("four pictures:", await status());

  await page.click("#labelsBtn");
  log("names hidden:", await status());
  await page.click("#labelsBtn");
  log("names shown:", await status());

  await page.click("#newBtn");
  log("after reset:", await status());
  await shot("explored");
};
