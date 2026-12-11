// Euler Lines in Siamese Triangles: switch the Euler lines on, drag AC's end,
// make the lines parallel, turn on every option at once, use the keyboard,
// slide the base line, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs euler-lines
export default async ({ page, first, log, shot, text }) => {
  const toClient = async (x, y) => {
    const b = await page.locator("#board").boundingBox();
    return { x: b.x + (b.width * x) / 400, y: b.y + (b.height * y) / 360 };
  };
  const handle = (name) => page.locator(`circle.geom-handle[aria-label^="${name}"]`);
  const where = (name) => handle(name).evaluate((el) =>
    ({ x: Math.round(el.getAttribute("cx")), y: Math.round(el.getAttribute("cy")) }));
  const drag = async (from, to) => {
    await page.locator("#board").evaluate((el) => el.scrollIntoView({ block: "center" }));
    const a = await toClient(from.x, from.y), b = await toClient(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 6 });
    await page.mouse.up();
  };

  // Screenshots start at the board, below the sticky header.
  const view = async (name) => {
    await page.evaluate(() => {
      const top = document.getElementById("stage").getBoundingClientRect().top + window.scrollY;
      const head = document.querySelector("header");
      window.scrollTo(0, top - (head ? head.offsetHeight : 0) - 4);
    });
    await shot(name);
  };

  log("initial:", await text("#status"));
  await page.check('input[data-option="euler"]');
  log("Euler lines on:", await text("#status"));
  await drag(await where("End of the line AC"), { x: 270, y: 340 });
  log("after dragging AC (done expected):", await text("#status"), await page.getAttribute("#status", "class"));
  await page.click("#parallelBtn");
  log("after the button:", await text("#status"));
  await view("parallel");

  for (const o of ["orthocenters", "circumcenters", "centroids", "altitudes", "bisectors", "medians"]) {
    await page.check(`input[data-option="${o}"]`);
  }
  await page.check('input[value="three"]');
  log("everything on:", await text("#status"));
  await view("everything");
  if (!first) return;

  await handle("Point A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  log("keyboard on A:", JSON.stringify(await where("Point A")),
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  log("after keys:", await text("#status"));

  // Slide the base line itself, well away from any dot.
  const before = [await where("Left end"), await where("Right end")];
  const mid = { x: before[0].x + (before[1].x - before[0].x) * 0.85, y: before[0].y + (before[1].y - before[0].y) * 0.85 };
  await drag(mid, { x: mid.x, y: mid.y + 30 });
  log("base slid:", JSON.stringify([before, [await where("Left end"), await where("Right end")]]));

  await page.check('input[value="two"]');
  for (const o of ["orthocenters", "circumcenters", "centroids", "altitudes", "bisectors", "medians", "euler", "names"]) {
    await page.uncheck(`input[data-option="${o}"]`);
  }
  log("all off:", await text("#status"));
  await view("bare");

  // A onto the base line: flat triangles, and the button says there is no C.
  await page.click("#resetBtn");
  await drag(await where("Point A"), { x: 200, y: 260 });
  await page.click("#parallelBtn");
  log("A near the base:", await text("#status"));
  await view("flat");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
