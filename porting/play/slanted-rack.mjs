// Slanted Rack: show the statement, tilt the walls until the demo is done, set
// every option to its largest value, drag and key the floor bottles, press
// every button. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs slanted-rack
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  const look = async (name) => {
    await page.evaluate(() => document.getElementById("stage").scrollIntoView({ block: "center" }));
    await shot(name);
  };
  const range = (id, v) => page.evaluate(([id, v]) => {
    const r = document.getElementById(id);
    r.value = v;
    r.dispatchEvent(new Event("input", { bubbles: true }));
  }, [id, v]);
  const status = async (label) => log(label, await text("#status"), "| class:", await page.getAttribute("#status", "class"));

  await status("start:");
  await page.check("#statementBox");
  await status("statement, upright:");
  await range("angleRange", "84");
  await status("84 degrees (a finished exploration):");
  await look("done");
  for (let i = 0; i < 3; i++) await page.click("#angleDown");
  await status("82.5 degrees (near miss):");
  await page.check("#radiiBox");
  await look("nearmiss");

  // Every option at its largest value.
  await page.selectOption("#nSel", "10");
  await range("angleRange", "120");
  await range("sizeRange", "100");
  await status("all largest:");
  await look("largest");
  await range("angleRange", "60");
  await status("ten bottles, 60 degrees:");
  await look("lean");
  if (!first) return;

  await range("angleRange", "90");
  await status("ten bottles upright, size 100:");
  await look("upright");

  // Keyboard only, then a drag on a handle and a press on the floor.
  await page.selectOption("#nSel", "4");
  await range("sizeRange", "20");
  await range("angleRange", "87");
  const h = page.locator("#board .geom-handle").first();
  await h.focus();
  const x0 = await h.getAttribute("cx");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  log("handle moved by keys:", x0, "->", await h.getAttribute("cx"));
  log("focus after keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
  await status("after keys:");
  await h.scrollIntoViewIfNeeded();
  let box = await h.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await status("dragged far right:");
  log("handles x:", await page.$$eval("#board .geom-handle", (e) => e.filter((n) => n.style.display !== "none").map((n) => (+n.getAttribute("cx")).toFixed(1)).join(" ")));
  await look("dragged");
  box = await h.boundingBox();
  const before = await h.getAttribute("cx");
  await page.mouse.move(box.x + box.width / 2 - 4, box.y + box.height + 6);
  await page.mouse.down();
  await page.mouse.move(box.x - 300, box.y + box.height + 6, { steps: 8 });
  await page.mouse.up();
  log("press below a bottle and drag left:", before, "->", await h.getAttribute("cx"));

  await page.click("#angleUp");
  await status("plus:");
  await page.click("#angleDown");
  await status("minus:");
  await page.uncheck("#statementBox");
  await page.uncheck("#radiiBox");
  await page.click("#resetBtn");
  await status("reset:");
  log("controls:", await page.inputValue("#nSel"), await page.inputValue("#angleRange"), await page.inputValue("#sizeRange"));
  await look("reset");
};
