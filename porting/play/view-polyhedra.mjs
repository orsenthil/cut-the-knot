// ViewPolyhedra: an illustration, so two configurations rather than a win and
// a loss. The first is a solid, framed, see-through dodecahedron, turned and
// zoomed; the second is the tetrahedron as a plain wire frame with one face
// taken away.
// Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs view-polyhedra
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .face");
  log("start:", await text("#status"));

  const board = page.locator("#board");
  const box = await board.boundingBox();

  // Drag the picture: it must turn.
  if (box) {
    await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.45 + 60, box.y + box.height * 0.45 - 25, { steps: 8 });
    await page.mouse.up();
    // Alt and the left button change the size, as in the applet.
    await page.keyboard.down("Alt");
    await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.45 + 40, { steps: 8 });
    await page.mouse.up();
    await page.keyboard.up("Alt");
    log("after dragging, and Alt-dragging:", await text("#status"));
  }

  // Solid, with the frame and the transparent colour, zoomed in: the
  // biggest model (twenty faces) with every option on.
  await page.click("#solidRadio");
  await page.check("#frameChk");
  await page.check("#transparentChk");
  await page.click("#zoomIn");
  await page.click("#zoomIn");
  await page.selectOption("#modelSel", "icosahedron");
  log("solid, framed, see-through icosahedron:", await text("#status"));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("solid");

  // Back to a wire frame, a smaller solid, and a face taken away.
  await page.click("#frameOnly");
  await page.uncheck("#perspectiveChk");
  await page.selectOption("#modelSel", "tetrahedron");
  await page.evaluate(() => window.scrollTo(0, 0));
  const now = await board.boundingBox();
  if (now) {
    await page.mouse.click(now.x + now.width / 2, now.y + now.height / 2, { button: "right" });
  }
  log("a face removed by the right button:", await text("#status"));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("frame");
  await page.click("#showAllBtn");

  // Put every control through both directions.
  await page.check("#perspectiveChk");
  await page.uncheck("#perspectiveChk");
  await page.check("#perspectiveChk");
  await page.click("#solidRadio");
  await page.check("#frameChk");
  await page.uncheck("#frameChk");
  await page.check("#transparentChk");
  await page.uncheck("#transparentChk");
  await page.click("#frameOnly");
  // Remove face mode: a plain click takes a face away, then Show all puts it back.
  await page.click("#removeBtn");
  const spot = await board.boundingBox();
  if (spot) {
    await page.mouse.click(spot.x + spot.width / 2, spot.y + spot.height / 2);
  }
  log("a face removed by clicking in Remove face mode:", await text("#status"));
  await page.click("#removeBtn");
  await page.click("#showAllBtn");
  await page.click("#zoomOut");
  await page.click("#zoomOut");
  await page.click("#zoomIn");
  await page.selectOption("#modelSel", "icosahedron");
  await page.selectOption("#modelSel", "cube");
  await page.click("#resetBtn");
  log("after every control, reset:", await text("#status"));

  if (!first) return; // the dark run only needs the two screenshots

  // Keyboard alone: two turns, and the focus must stay on the board.
  await board.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("+");
  const focused = await page.evaluate(() => document.activeElement?.id || "");
  log("focus after three keys:", focused);
  log("status after the keyboard:", await text("#status"));

  // The shortcut that removes the face in the middle, then shows it again.
  await page.keyboard.press("h");
  log("H removes the middle face:", await text("#status"));
  await page.click("#showAllBtn");
  log("show all faces:", await text("#status"));
};
