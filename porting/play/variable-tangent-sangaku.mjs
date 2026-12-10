// Variable Tangent Sangaku: drag the centres so the radii change, watch
// the dashed fixed circle stay put, toggle the 3-4-5 overlay, move points
// with the keyboard, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs variable-tangent-sangaku
export default async ({ page, first, log, shot, text }) => {
  async function dragHandle(index, dx, dy) {
    const handle = page.locator("#board .geom-handle").nth(index);
    const box = await handle.boundingBox();
    if (!box) throw new Error("handle " + index + " is not on the board");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 14 });
    await page.mouse.up();
  }

  await shot("start");
  log("at the start:", await text("#status"));

  // Move centre C down: the left circle grows, the right one shrinks,
  // Q and its touch point move with the change.
  await dragHandle(2, 0, 44);
  log("after dragging C down:", await text("#status"));
  await shot("drag-centre");

  // The 3-4-5 overlay: triangle O-M-B divided into 3, 4 and 5 parts.
  await page.click("#extraChk");
  log("with Show extra on:", await text("#status"));
  await shot("extra");
  if (first) await page.click("#extraChk");

  // Keyboard alone: focus A and walk it right with the arrow keys.
  const handleA = page.locator("#board .geom-handle").nth(0);
  await handleA.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  log("after keyboard moves on A:", await text("#status"));
  const focusTag = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after keyboard moves:", focusTag);
  await shot("keyboard");

  // Drag A a long way right, past B: the labels swap, the fixed dashed
  // circle follows the segment AB alone.
  await dragHandle(0, 150, 0);
  log("after dragging A far right:", await text("#status"));
  await shot("drag-far");

  // Drag D to an extreme: big changes, everything still fits on the board.
  await dragHandle(3, 0, -70);
  log("after dragging D up:", await text("#status"));
  await shot("drag-centre-far");

  if (!first) return;
  await page.click("#newBtn");
  log("after New diagram:", await text("#status"));
  await shot("reset");
};
