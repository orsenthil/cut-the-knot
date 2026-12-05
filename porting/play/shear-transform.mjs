// Shear Transform is a demo, so there is no win or loss, only exploration.
// The status line reports the butterfly equality in words: we shear the shape,
// drag a corner, set every option to both extremes, move a handle with the
// keyboard alone (checking focus stays on it), and press the one button.
// Run with: export NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules
//           node porting/play.mjs shear-transform

export default async ({ page, first, log, shot, idle, text }) => {
  /** Set the shear slider to a raw value and fire the applet's input event. */
  const setShear = (raw) => page.locator("#shearRange").evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, raw);

  /** Set a checkbox to a chosen state, firing change only when it flips. */
  const setBox = (id, val) => page.locator(id).evaluate((el, v) => {
    if (el.checked !== v) {
      el.checked = v;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, val);

  /** Drag a corner of the quadrilateral to a point inside the board. */
  const drag = async (name, fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const handle = await page.locator(`[aria-label^="Vertex ${name}"]`).boundingBox();
    if (!board || !handle) throw new Error("no board or handle for " + name);
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");

  log("start:", await text("#status"));
  await shot("start");

  // A moderate shear slides the top and bottom of the shape sideways.
  await setShear(55);
  log("after a shear to 0.55:", await text("#status"));
  await shot("sheared");

  // Drag corner D with the mouse; the crossing points and lines follow.
  await drag("D", 0.66, 0.82);
  log("after dragging corner D:", await text("#status"));
  await shot("dragged");

  if (first) {
    // Largest options: slider at its maximum, both boxes ticked on.
    await setShear(110);
    await setBox("#namesBox", true);
    await setBox("#guidesBox", true);
    log("largest options (shear 1.10, names and guides on):", await text("#status"));
    await shot("largest");

    // The other extreme, and both boxes off and back on again.
    await setShear(-100);
    await setBox("#namesBox", false);
    await setBox("#guidesBox", false);
    log("smallest options (shear -1.00, no names or guides):", await text("#status"));
    await setBox("#namesBox", true);
    await setBox("#guidesBox", true);
    log("names and guides back on:", await text("#status"));

    // Two moves with the keyboard alone; focus must stay on the handle.
    await page.locator('[aria-label^="Vertex B"]').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log("focus after two arrow keys:", focused);
    log("status after keyboard move:", await text("#status"));
    await shot("keyboard");

    // Every button the page has: Reset restores the whole start picture.
    await page.click("#resetBtn");
    log("after Reset:", await text("#status"));
    await shot("reset");
  }

  // One last shear so both runs finish explored ("done"): in the light run
  // this re-explores after Reset, in the dark run it follows the drag.
  await setShear(30);
  const doneClass = await page.evaluate(() =>
    document.getElementById("status").classList.contains("done"));
  log("explored (status carries the done class):", doneClass);
  log("final status:", await text("#status"));
  await shot("done");
};
