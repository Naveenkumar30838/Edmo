import { test, expect } from "@playwright/test";

test("marketing can fix copy and launch while the advisor is blocked", async ({ page }) => {
  const button = name => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  const planResponse = page.waitForResponse(res => res.url().endsWith("/api/campaigns") && res.request().method() === "POST");
  await button("Generate channel plan").click();
  const campaignsUrl = (await planResponse).url();
  expect(new URL(campaignsUrl).origin).not.toBe(new URL(page.url()).origin);
  await expect(page.getByText("105% of goal", { exact: false })).toBeVisible();
  await page.getByLabel("Google Search budget").fill("1900");
  await expect(button("Approve plan")).toBeDisabled();
  await page.getByLabel("Google Search budget").fill("1400");
  await button("Add $8 to Google Search to meet goal").click();
  await button("Approve plan").click();

  await expect(page.getByText("Generated offline from your event brief")).toBeVisible();
  const description = page.locator("textarea[name=description]");
  const initialDescription = await description.inputValue();
  await description.fill("Everyone who registers gets a scholarship.");
  await expect(button("Save & approve")).toBeDisabled();
  await expect(page.getByText("Remove promises", { exact: false })).toBeVisible();
  await description.fill(initialDescription);
  await page.locator("input[name=headline]").fill("Guaranteed admission");
  await expect(button("Save & approve")).toBeDisabled();
  await button("Save edit").click();
  await expect(page.getByText("Edited", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Remove promises", { exact: false })).toBeVisible();
  await button("Regenerate").click();
  await page.getByRole("dialog").getByText("Regenerate", { exact: true }).click();

  for (let i = 0; i < 6; i++) {
    await expect(page.getByText(i + " of 6 approved")).toBeVisible();
    if (i === 5) {
      const consent = page.locator("textarea[name=consentLabel]");
      const original = await consent.inputValue();
      await consent.fill("I do not agree to receive emails.");
      await expect(button("Save & approve")).toBeDisabled();
      await consent.fill(original);
      await page.getByLabel("Include email consent checkbox").uncheck();
      await expect(button("Save & approve")).toBeDisabled();
      await page.getByLabel("Include email consent checkbox").check();
    }
    await button("Approve asset").click();
  }

  await expect(page.getByText("Ready for launch")).toBeVisible();
  await page.reload();
  await button("Review assets").click();
  await page.locator("input[name=headline]").fill("A different headline");
  await expect(page.getByText("5 of 6 approved")).toBeVisible();
  await expect(button("Review launch")).toBeDisabled();
  await button("Save & approve").click();
  await button("Launch campaigns").click();
  await button("Cancel").click();
  await button("Launch campaigns").click();
  await button("Confirm launch").click();
  await expect(page.getByText("Launch complete")).toBeVisible();
  await page.reload();
  await expect(page.getByText("What went live")).toBeVisible();
  const google = page.locator("details").filter({ hasText: "Google Search" });
  await google.locator("summary").click();
  await expect(google).toContainText("44 estimated registrations at $32 each");
  await expect(google).toContainText("Approved by maya@example.edu");
  await expect(google).toContainText("A different headline");
  await button("Activity log").click();
  await expect(page.getByText("Launched simulation")).toBeVisible();
  await button("Switch demo account").click();
  await page.getByText("Alex Reed", { exact: false }).click();
  await expect(page.getByText("Marketing access required")).toBeVisible();
  const status = await page.evaluate(async url => {
    const response = await fetch(url, { credentials: "include" });
    return response.status;
  }, campaignsUrl);
  expect(status).toBe(403);
  await page.getByRole("main").getByText("Switch demo account").click();
  await page.getByText("Maya Chen", { exact: false }).click();
  await expect(page.getByText("Launch complete")).toBeVisible();
});

test("phone assistant requires human confirmation at every approval and launch", async ({ page }) => {
  const button = name => page.getByRole("button", { name, exact: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await button("Ask planner").click();
  await button("Plan a webinar for the Online MBA on Jan 14 with $4,000").click();
  await expect(page.getByLabel("Event title")).toHaveValue("Online MBA Webinar");
  const chat = page.getByRole("complementary", { name: "Planner assistant" });
  await chat.getByText("Generate channel plan", { exact: true }).click();
  await chat.getByText("Approve plan", { exact: true }).click();
  await button("Cancel").click();
  await expect(page.getByText("Plan forecast")).toBeVisible();
  await chat.getByRole("button", { name: "Approve plan" }).click();
  await button("Confirm approval").click();

  await chat.getByLabel("Message").fill("Set description to Meet the MBA team on Jan 14.");
  await chat.getByLabel("Message").press("Enter");
  await expect(page.locator("textarea[name=description]")).toHaveValue("Meet the MBA team on Jan 14.");
  await expect(page.getByText("0 of 6 approved")).toBeVisible();

  for (let i = 0; i < 6; i++) {
    await expect(page.getByText(i + " of 6 approved")).toBeVisible();
    if (i === 0) {
      await button("Approve this asset").click();
      await button("Cancel").click();
      await expect(page.getByText("0 of 6 approved")).toBeVisible();
    }
    await button("Approve this asset").click();
    await button("Confirm approval").click();
  }
  await chat.getByRole("button", { name: "Launch campaigns" }).click();
  await button("Cancel").click();
  await expect(page.getByText("Ready for launch")).toBeVisible();
  await chat.getByRole("button", { name: "Launch campaigns" }).click();
  await button("Confirm launch").click();
  await expect(page.getByText("What went live")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
