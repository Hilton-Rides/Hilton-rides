import type { Page, Locator } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * E2E test helper utilities
 */

/**
 * Wait for a toast notification to appear with specific text
 */
export async function waitForToast(
  page: Page,
  text: string,
  timeout: number = 5000,
) {
  const toast = page.locator("[data-sonner-toast]", { hasText: text });
  await expect(toast).toBeVisible({ timeout });
}

/**
 * Wait for a toast notification to disappear
 */
export async function waitForToastToDisappear(
  page: Page,
  timeout: number = 6000,
) {
  const toast = page.locator("[data-sonner-toast]");
  await expect(toast).toBeHidden({ timeout });
}

/**
 * Fill a form field by label
 */
export async function fillFieldByLabel(
  page: Page,
  label: string,
  value: string,
) {
  const field = page
    .locator(`label:has-text("${label}")`)
    .locator("..")
    .locator("input, textarea, select");
  await field.fill(value);
}

/**
 * Click a button by text
 */
export async function clickButton(page: Page, text: string) {
  const button = page.locator(`button:has-text("${text}")`);
  await button.click();
}

/**
 * Wait for navigation to complete
 */
export async function waitForNavigation(
  page: Page,
  urlPattern: string | RegExp,
) {
  await page.waitForURL(urlPattern);
}

/**
 * Check if element is visible
 */
export async function isVisible(locator: Locator): Promise<boolean> {
  try {
    await expect(locator).toBeVisible({ timeout: 1000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Scroll to element
 */
export async function scrollToElement(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
}

/**
 * Select date in calendar
 */
export async function selectDateInCalendar(page: Page, date: Date) {
  const day = date.getDate();
  const month = date.toLocaleString("en-US", { month: "long" });
  const year = date.getFullYear();

  // Navigate to correct month/year if needed
  const currentMonthYear = await page
    .locator('[data-testid="calendar-month-year"]')
    .textContent();

  // Click on the date
  const dateButton = page.locator(
    `button[data-date="${date.toISOString().split("T")[0]}"]`,
  );
  await dateButton.click();
}

/**
 * Wait for loading to complete
 */
export async function waitForLoadingToComplete(page: Page) {
  // Wait for any loading spinners to disappear
  const loadingSpinner = page.locator(
    '[data-testid="loading"], [aria-label="Loading"]',
  );
  await expect(loadingSpinner).toBeHidden({ timeout: 10000 });
}

/**
 * Take a screenshot with a descriptive name
 */
export async function takeScreenshot(page: Page, name: string) {
  await page.screenshot({
    path: `test-results/screenshots/${name}.png`,
    fullPage: true,
  });
}

/**
 * Check accessibility violations using axe-core
 */
export async function checkAccessibility(page: Page) {
  const { injectAxe, checkA11y } = await import("@axe-core/playwright");
  await injectAxe(page);
  await checkA11y(page, undefined, {
    detailedReport: true,
    detailedReportOptions: {
      html: true,
    },
  });
}

/**
 * Mock API response
 */
export async function mockApiResponse(
  page: Page,
  url: string | RegExp,
  response: any,
  status: number = 200,
) {
  await page.route(url, async (route) => {
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(response),
    });
  });
}

/**
 * Wait for API call to complete
 */
export async function waitForApiCall(page: Page, url: string | RegExp) {
  return page.waitForResponse(url);
}

/**
 * Get table row count
 */
export async function getTableRowCount(
  page: Page,
  tableSelector: string = "table",
): Promise<number> {
  const rows = page.locator(`${tableSelector} tbody tr`);
  return await rows.count();
}

/**
 * Search in table
 */
export async function searchInTable(page: Page, searchTerm: string) {
  const searchInput = page.locator(
    'input[type="search"], input[placeholder*="Search"]',
  );
  await searchInput.fill(searchTerm);
  await page.waitForTimeout(500); // Debounce
}

/**
 * Select option from dropdown
 */
export async function selectDropdownOption(
  page: Page,
  dropdownLabel: string,
  optionText: string,
) {
  const dropdown = page
    .locator(`label:has-text("${dropdownLabel}")`)
    .locator("..")
    .locator("select");
  await dropdown.selectOption({ label: optionText });
}

/**
 * Upload file
 */
export async function uploadFile(
  page: Page,
  inputSelector: string,
  filePath: string,
) {
  const fileInput = page.locator(inputSelector);
  await fileInput.setInputFiles(filePath);
}

/**
 * Wait for element to be stable (not animating)
 */
export async function waitForStable(locator: Locator) {
  await locator.waitFor({ state: "visible" });
  await locator.evaluate((el) => {
    return new Promise((resolve) => {
      setTimeout(resolve, 300); // Wait for animations
    });
  });
}
