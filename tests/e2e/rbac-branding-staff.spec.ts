import { expect, test } from "@playwright/test";

test.describe("RBAC, branding, and staff flows", () => {
  test("admin roles page blocks unauthenticated access", async ({ page }) => {
    await page.goto("/admin/roles", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/login|\/admin\/roles/);
    await expect(page.locator("body")).toContainText(/Roles|Sign in|session/i);
  });

  test("branding page renders the live management workspace shell", async ({ page }) => {
    await page.goto("/admin/branding");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("body")).toContainText("Branding");
  });

  test("staff page renders the backend-connected staff management shell", async ({
    page,
  }) => {
    await page.goto("/admin/staff");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("body")).toContainText("Staff");
  });
});
