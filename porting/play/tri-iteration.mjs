// Tri Iterations: start walks by click and by keyboard, drag each corner,
// tick Show hint both ways, press Reset, and check focus after keyboard play.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tri-iteration
export default async ({ page, first, log, shot, idle, text }) => {
  const board = page.locator("#board");
  await board.scrollIntoViewIfNeeded();
  const at = async (x, y) => {
    const box = await board.boundingBox();
    return [box.x + (x / 460) * box.width, box.y + (y / 300) * box.height];
  };
  const tap = async (x, y) => page.mouse.click(...(await at(x, y)));
  const waitTrail = () => idle(() => {
    const t = document.querySelector("#board .trail");
    if (!t || t.style.display === "none") return false;
    return (t.getAttribute("points") || "").trim().split(/\s+/).filter(Boolean).length >= 4;
  });
  const handle = (name) => page.locator(`#board circle.geom-handle[aria-label^="Corner ${name}."]`);
  const dragCorner = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // A walk inside the triangle.
  await tap(200, 120);
  await waitTrail();
  log("walk:", await text("#status"));
  await shot("walk");

  // Show hint on, then off.
  await page.click("#hintBox");
  log("hint on:", await text("#status"));
  await shot("hint");
  await page.click("#hintBox");
  log("hint off:", await text("#status"));

  // Each corner, dragged in both directions; pressing a corner clears the
  // trail, so a fresh walk is started before the next corner.
  await dragCorner("A", 20, -10);
  await dragCorner("A", -24, 14);
  log("A dragged both ways:", await text("#status"));
  await tap(180, 170);
  await waitTrail();
  await dragCorner("B", -15, 12);
  await dragCorner("B", 18, -9);
  log("B dragged both ways:", await text("#status"));
  await tap(160, 120);
  await waitTrail();
  await dragCorner("C", 10, 8);
  await dragCorner("C", -12, -6);
  log("C dragged both ways:", await text("#status"));

  // The start ring clicked with the mouse, then moved by keys.
  await tap(230, 150);
  await waitTrail();
  log("ring clicked:", await text("#status"));

  // Reset clears the triangle and the trail.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard alone: the ring starts a walk, a corner moves, focus stays.
  const ring = page.locator("#board .start-ring");
  await ring.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await waitTrail();
  const ringFocused = await ring.evaluate((n) => n === document.activeElement);
  log("keyboard walk:", await text("#status"), "| focus on ring:", ringFocused);
  await handle("B").focus();
  await page.keyboard.press("ArrowLeft");
  log("corner by keys:", await handle("B").getAttribute("aria-label"),
    "| focus:", await handle("B").evaluate((n) => n === document.activeElement));
  await shot("keyboard");
};
