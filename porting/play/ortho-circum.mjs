// Ortho Circum: two configurations — the two similar triangles, then P placed
// at the orthocenter with both angle hints on. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs ortho-circum
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, dx, dy, steps = 12) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: both triangles drawn, with P away from the centre.
  await page.check("#pedalBox");
  await page.check("#circumBox");
  await drag("P", 42, -26);
  await drag("B", -18, 14);
  log("two triangles:", await text("#status"));
  await shot("two-triangles");

  // Second configuration: an acute triangle with P at its orthocenter, so the
  // cevians bisect the angles of the circumcevian triangle.
  await page.click("#newBtn");
  await page.check("#hint1Box");
  await page.check("#hint2Box");
  await drag("A", 18, -10);
  await drag("C", -12, 10);
  const target = await page.evaluate(() => {
    const svg = document.getElementById("board");
    const handleAt = (name) => {
      const el = [...svg.querySelectorAll(".geom-handle")]
        .find((h) => (h.getAttribute("aria-label") || "").startsWith(`Point ${name}.`));
      return { x: Number(el.getAttribute("cx")), y: Number(el.getAttribute("cy")) };
    };
    const A = handleAt("A"), B = handleAt("B"), C = handleAt("C");
    const circ = svg.querySelector(".circum-circle");
    const O = { x: Number(circ.getAttribute("cx")), y: Number(circ.getAttribute("cy")) };
    const H = { x: A.x + B.x + C.x - 2 * O.x, y: A.y + B.y + C.y - 2 * O.y };
    const p = svg.createSVGPoint();
    p.x = H.x; p.y = H.y;
    const screen = p.matrixTransform(svg.getScreenCTM());
    return { x: screen.x, y: screen.y };
  });
  const pBox = await handle("P").boundingBox();
  await page.mouse.move(pBox.x + pBox.width / 2, pBox.y + pBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 14 });
  await page.mouse.up();
  log("at H, both hints:", await text("#status"));
  await shot("bisectors");

  if (!first) return; // the dark run only needs the two screenshots

  // Keyboard alone: arrows move P and focus stays with it.
  await handle("P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrows:", focused.slice(0, 52));
  log("after keyboard:", await text("#status"));

  // Every checkbox in both directions, then every button in player order.
  for (const id of ["#hint2Box", "#hint1Box", "#circumBox", "#pedalBox", "#namesBox"]) {
    await page.uncheck(id);
    await page.check(id);
  }
  log("all overlays on:", await text("#status"));
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await page.keyboard.press("r");
  log("after the r shortcut:", await text("#status"));
};
