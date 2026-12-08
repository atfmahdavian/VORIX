import { expect, test } from "@playwright/test";

test.describe("desktop shell foundation", () => {
  test("renders branded welcome shell", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("GitManager").first()).toBeVisible();
    await expect(
      page.getByText(/Local Git workspaces for serious repository work/i),
    ).toBeVisible();
  });

  test("opens command palette from title bar", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open command palette" }).click();
    await expect(page.getByRole("dialog", { name: /Command palette/i })).toBeVisible();
  });

  test("navigates to repository empty state", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => Boolean(window.__forgeUiStore));
    await page.evaluate(() => {
      window.__forgeUiStore?.getState().setView("repository");
    });
    await expect(page.getByTestId("repository-workspace")).toBeVisible();
    await expect(page.getByText("No repository selected")).toBeVisible();
  });
});
