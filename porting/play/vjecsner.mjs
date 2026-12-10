// Vjecsner's sliding trisection: slide M onto C until the split is 2 : 1,
// then try a wide angle that cannot finish, and press every control.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs vjecsner
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const centre = async (loc, what) => {
    const box = await loc.boundingBox();
    if (!box) throw new Error("no bounding box for " + what);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const dragTo = async (name, target) => {
    const from = await centre(handle(name), name);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 14 });
    await page.mouse.up();
  };
  const dragBoard = async (name, target) => {
    const box = await page.locator("#board").boundingBox();
    if (!box) throw new Error("no board");
    await dragTo(name, {
      x: box.x + (target.x / 360) * box.width,
      y: box.y + (target.y / 240) * box.height,
    });
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // Step M onto C again and again: each landing recomputes C, and the gap
  // shrinks until M and C meet and BD splits the angle 2 : 1.
  for (let i = 0; i < 8; i++) {
    const target = await centre(page.locator("#board .dot-c"), "C");
    await dragTo("M", target);
    const status = await text("#status");
    log(`after slide ${i + 1}:`, status);
    if (status.includes("2 : 1 split") && status.includes("M and C have met")) break;
  }
  await shot("finished");

  // Keyboard alone still finishes the job of nudging, and focus stays put.
  const mHandle = handle("M");
  await mHandle.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after arrow keys:", focused);
  if (!focused.startsWith("Point M")) throw new Error("keyboard focus left point M");
  log("after keyboard nudge:", await text("#status"));
  await shot("keyboard");

  // A wide angle (over 135 degrees): M on the ray BM never reaches C.
  await dragBoard("A", { x: 280, y: 120 });
  await dragBoard("B", { x: 180, y: 120 });
  await dragBoard("M", { x: 40, y: 205 });
  log("wide angle:", await text("#status"));
  await shot("wide");

  // Every control, both ways.
  await page.click("#namesChk");
  log("names off:", await text("#status"));
  await page.click("#namesChk");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");

  if (!first) return; // the dark run only needs the screenshots above
};
