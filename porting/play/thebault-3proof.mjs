"use strict";

/*
 * A player's walk through Thebault 3 Proof. It is an illustration, so there is
 * no computer move and no win or loss: the "done" moment is revealing the proof
 * line. The scenario presses every control, moves handles with the keyboard,
 * checks that focus survives, and takes the phone screenshots with both
 * options on (their largest setting).
 */

import assert from "node:assert/strict";

export default async ({ page, scheme, first, log, shot, text }) => {
  await shot("opening");
  log("opening:", await text("#status"));

  if (first) {
    await page.locator("#namesBox").uncheck();
    log("names off:", await text("#status"));
    await page.locator("#namesBox").check();

    const handles = page.locator("#board circle.geom-handle");
    await handles.nth(0).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    const focusedA = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    assert.match(focusedA, /Point A/, "focus must stay on A after the first keyboard moves");
    await handles.nth(3).focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    const focusedD = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    assert.match(focusedD, /Point D/, "focus must stay on D after the next keyboard moves");
    log("keyboard: moved A right/down and D left twice; focus stayed on", focusedD);

    await page.locator("#statementBox").check();
    assert.equal(await page.locator("#status.done").count(), 1, "revealing the proof ends the demo");
    log("proof shown:", await text("#status"));
    await shot("proof");

    await page.locator("#statementBox").uncheck();
    assert.equal(await page.locator("#status.done").count(), 0);
    await page.locator("#statementBox").check();
    await page.locator("#namesBox").uncheck();
    await page.locator("#namesBox").check();
    log("options: both checkboxes switched off and back on");

    await page.locator("#resetBtn").click();
    assert.equal(await page.locator("#statementBox").isChecked(), false, "Reset hides the proof again");
    log("reset:", await text("#status"));
  }

  // Every option on at phone width: the board and the controls must still fit.
  await page.locator("#namesBox").check();
  await page.locator("#statementBox").check();
  await shot("all-options");
  log("story: no computer plays here; Show statement draws the red line through P, I and Q:",
    await text("#status"));
  log("scheme:", scheme);
};
