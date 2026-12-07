import { test, expect } from "@playwright/test";

test.describe("DocuMind recruiter demo flow", () => {
  test("demo login, workspace load, chat answer, and citation opens document viewer", async ({ page }) => {
    test.setTimeout(120_000);

    await page.goto("/login");

    const demoButton = page.getByRole("button", { name: "1-Click Try Live Demo" });
    await expect(demoButton).toBeVisible();
    await demoButton.click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("DocuMind Assistant • Online")).toBeVisible();

    // Sample workspaces seeded by /api/demo should be visible in the sidebar.
    await expect(page.getByRole("button", { name: "HR Policies" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Product Docs" })).toBeVisible();

    const chatInput = page.getByPlaceholder("Ask DocuMind Assistant…");
    await expect(chatInput).toBeVisible();
    await chatInput.fill("Can I work remotely and how many days per week?");
    await page.keyboard.press("Enter");

    // Wait for assistant response to render with a clickable source citation.
    const citation = page.locator("button", { hasText: "Source:" }).first();
    await expect(citation).toBeVisible({ timeout: 60_000 });

    // Capture current page label before clicking citation (viewer starts on a page).
    const pageLabel = page.getByText(/^Page \d+$/).first();
    await expect(pageLabel).toBeVisible();

    await citation.click();

    // Citation click should focus/highlight the source in the document viewer.
    await expect(page.getByText("Cited source")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Page \d+ of \d+/)).toBeVisible();
  });
});

