// Poly Addition: explore the sum, then sweep every option in both directions.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs poly-addition
export default async ({ page, first, log, shot, idle, text }) => {
  const W = 480, H = 330;
  const handle = (name) => page.locator(`#board [aria-label^="${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (target.x / W) * svg.width,
      svg.y + (target.y / H) * svg.height, { steps: 8 });
    await page.mouse.up();
  };
  const range = async (id, value) => {
    await page.locator(id).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const status = async (label) => log(label + ":", await text("#status"));

  await idle("#board .geom-handle");
  await status("opening");
  const openingClass = await page.getAttribute("#status", "class");
  if (/\bdone\b/.test(openingClass || "")) throw new Error("opening picture already marked done");

  // Explore: move a left corner, a right corner and the origin.
  await drag("Left corner 0", { x: 120, y: 110 });
  await drag("Right corner 0", { x: 400, y: 120 });
  await drag("Origin O", { x: 250, y: 190 });
  await status("after three drags");
  if (!(await text("#status")).includes("Origin O is now at")) {
    throw new Error("origin drag did not speak");
  }
  await shot("explored");
  if (!first) return; // the dark run has taken the screenshot

  // Keyboard alone: two arrow presses must leave focus on the same handle.
  await handle("Left corner 1").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Left corner 1.")) throw new Error("keyboard focus left the handle");
  await status("after keyboard moves");

  // Every option in both directions, with the largest board photographed.
  await range("#leftSides", 9);
  await status("left 3 to 9");
  await range("#rightSides", 9);
  await status("right 4 to 9");
  await page.check("#labelsBox");
  await status("labels on");
  await page.check("#supportingBox");
  await status("supporting lines on");
  await drag("Supporting-line cursor", { x: 360, y: 60 });
  await status("cursor turned");
  const counts = await page.evaluate(() => [
    document.querySelectorAll("#board .sum-dot").length,
    document.querySelectorAll("#board .left-handle:not([style*='none'])").length,
    document.getElementById("rightValue").textContent,
  ]);
  log("largest board (dots, left handles, right value):", counts.join(", "));
  if (counts[0] !== 81 || counts[1] !== 9 || counts[2] !== "9") {
    throw new Error("the largest option view is wrong");
  }
  await shot("max-options");

  // Central symmetry hides and disables the right slider; turn it back off.
  await page.check("#centralBox");
  await status("central symmetry on");
  if (!(await page.locator("#rightSides").isDisabled())) throw new Error("Right scroll should be disabled");
  if (!(await text("#status")).includes("mirror of Left")) throw new Error("no central message");
  await shot("central");
  await range("#leftSides", 3);
  await status("left 9 to 3 while central");
  await page.uncheck("#centralBox");
  await status("central symmetry off");
  if (await page.locator("#rightSides").isDisabled()) throw new Error("Right scroll did not return");
  await range("#rightSides", 3);
  await status("right 9 to 3");
  await page.uncheck("#supportingBox");
  await page.uncheck("#labelsBox");
  await status("options off");
  await page.click("#resetBtn");
  await status("new picture");
  if (!(await text("#status")).includes("Fresh shapes")) throw new Error("reset did not speak");
  if (!/\bdone\b/.test((await page.getAttribute("#status", "class")) || "")) {
    throw new Error("exploration did not mark the status done");
  }
};
