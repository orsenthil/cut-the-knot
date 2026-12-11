// Hex Design Partition: explore every view and option, and both ways of
// changing each one. It is an illustration with no win or loss, so "done"
// means having picked two dots.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs hex-design-partition
export default async ({ page, first, log, shot, text }) => {
  const dot = (i, j) => page.locator(`#board circle[data-i="${i}"][data-j="${j}"]`);

  log("initial:", await text("#status"));
  await dot(0, 0).click();
  log("one dot:", await text("#status"));
  await dot(1, 1).click();
  log("two dots:", await text("#status"));
  await shot("grid");

  if (!first) return;

  // Every view, both ways.
  await page.check('input[name="view"][value="table"]');
  log("table:", await text("#status"), "rows:", await page.locator(".cayley tr").count());
  await shot("table");
  await page.check('input[name="view"][value="blocks"]');
  log("blocks:", await text("#status"), "blocks:", await page.locator(".block-list li").count());
  await shot("blocks");
  await page.check('input[name="view"][value="grid"]');

  // The sizes, both ways: M on its own, then N dragging M along.
  await page.uncheck("#equalMN");
  await page.fill("#sizeM", "5");
  await page.fill("#sizeN", "4");
  log("5 x 4:", await text("#status"));
  await page.check("#equalMN");
  await page.fill("#sizeN", "6");
  log("M = N checked, N = 6:", await text("#status"));

  // A dot clicked twice clears it; clicking A moves the old B into its place.
  await dot(0, 0).click();            // A: s1 = (0,0), s2 = (1,1) already
  log("clicked A: B became A:", await text("#status"));
  await dot(2, 2).click();
  await dot(3, 3).click();
  log("B moved twice:", await text("#status"));
  await page.click("#clearBtn");
  log("cleared:", await text("#status"));

  // Big grids: the apologies for a grid too small, a table too big, a block
  // list too long.
  await page.fill("#sizeN", "25");
  await dot(0, 0).click();
  await dot(20, 20).click();
  await page.check('input[name="view"][value="table"]');
  log("25 x 25 far apart:", await text("#tableView"));
  await shot("apology");
  await page.check('input[name="view"][value="grid"]');
  await page.click("#clearBtn");
  await dot(0, 0).click();
  await dot(5, 5).click();
  await page.check('input[name="view"][value="table"]');
  log("25 x 25 near:", await text("#tableView"));
  await page.check('input[name="view"][value="blocks"]');
  log("blocks view:", await text("#blocksView"));
  await page.check('input[name="view"][value="grid"]');
  await shot("big");
  await page.fill("#sizeN", "3");

  // The keyboard alone: focus a dot, arrows move, Enter picks.
  await page.click("#clearBtn");
  await page.locator('#board circle[tabindex="0"]').focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  log("keyboard:", await text("#status"),
    "focus:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  await shot("keyboard");
};
