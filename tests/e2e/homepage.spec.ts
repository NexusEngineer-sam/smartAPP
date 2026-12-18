import { test, expect } from "@playwright/test";

test("NEXUS staging homepage responds successfully", async ({ page }) => {
  const response = await page.goto("/", { waitUntil: "domcontentloaded" });
  expect(response, "The staging server should return a document response").not.toBeNull();
  expect(response!.status()).toBeLessThan(400);
  await expect(page.locator("body")).not.toBeEmpty();
});
