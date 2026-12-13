// Tri explorer demo: walk every family in both directions, tick every menu
// entry on and off, drag the corners and the pedal point, and move a handle
// with the keyboard alone. There is nothing to win in an explorer, so the
// "final" shot is the busiest picture.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tri-explorer

export default async ({ page, first, log, shot, text }) => {
  const families = await page.$$eval("#familySelect option", (opts) => opts.map((o) => o.value));
  const items = await page.$$eval(".menus input[type=checkbox]", (boxes) => boxes.map((b) => b.id));

  log("start:", await text("#status"));
  await shot("start");

  if (first) {
    // Every family, forwards and back, with every menu entry clicked on and
    // then off again: each click must flip exactly that checkbox.
    let wrong = 0;
    for (const fam of families) {
      await page.selectOption("#familySelect", fam);
      for (const id of items) {
        const was = await page.isChecked(`#${id}`);
        await page.click(`#${id}`);
        if ((await page.isChecked(`#${id}`)) === was) wrong++;
        await page.click(`#${id}`);
        if ((await page.isChecked(`#${id}`)) !== was) wrong++;
      }
      // away to another family and back: this family's list is kept
      await page.selectOption("#familySelect", fam === "main" ? "excentral" : "main");
      await page.selectOption("#familySelect", fam);
      log(`family ${fam}: all ${items.length} entries on and off, ${wrong} wrong so far`);
    }
    log("menu entries that did not flip both ways:", wrong);

    // A busy picture: in ABC, every element in the Points, Lines, Circles
    // and Triangles menus at once.
    await page.selectOption("#familySelect", "main");
    for (const id of items) if (!(await page.isChecked(`#${id}`))) await page.click(`#${id}`);
    log("all on:", await text("#status"));
    await shot("all-on");

    // The tangential family: the circumcircle of ABC becomes its incircle.
    await page.selectOption("#familySelect", "tangential");
    log("tangential:", await text("#status"));
    await shot("tangential");

    // Drag A, B, C and the pedal point with the mouse.
    const board = await page.locator("#board").boundingBox();
    const drag = async (name, fx, fy) => {
      const handle = await page.locator(`[aria-label^="Point ${name}"]`).boundingBox();
      await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
      await page.mouse.down();
      await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 8 });
      await page.mouse.up();
    };
    await drag("A", 0.2, 0.75);
    await drag("B", 0.85, 0.7);
    await drag("C", 0.45, 0.12);
    await drag("P", 0.6, 0.4);
    log("after dragging:", await text("#status"));
    await shot("dragged");

    // Keyboard only: focus A, move it, focus must stay on the handle.
    await page.locator('[aria-label^="Point A"]').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    log("focused after keyboard moves:", focused);
    // The family <select> and a checkbox are keyboard reachable too.
    await page.locator("#familySelect").focus();
    await page.keyboard.press("ArrowDown");
    log("family after one ArrowDown:", await page.$eval("#familySelect", (s) => s.value));
    await page.locator("#item-circumcircle").focus();
    await page.keyboard.press("Space");
    log("circumcircle after Space:", await page.isChecked("#item-circumcircle"));
    await page.keyboard.press("Space");
    await shot("keyboard");

    // Back to the pedal family, where P is the reference point.
    await page.selectOption("#familySelect", "pedal");
    log("pedal:", await text("#status"));
    await shot("pedal");

    // Reset puts everything back.
    await page.click("#resetBtn");
    log("reset:", await text("#status"));
  } else {
    await page.selectOption("#familySelect", "main");
    for (const id of items.slice(0, 8)) await page.click(`#${id}`);
    await shot("dark");
  }

  await shot("final");
};
