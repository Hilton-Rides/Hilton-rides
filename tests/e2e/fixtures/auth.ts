import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * Authentication fixture for E2E tests
 * Provides helper methods for login/logout and authenticated page context
 */

export interface AuthFixtures {
  authenticatedPage: Page;
  adminPage: Page;
}

/**
 * Helper function to login as a customer
 */
export async function loginAsCustomer(
  page: Page,
  email: string,
  password: string,
) {
  await page.goto("/login");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');

  // Wait for navigation to complete
  await page.waitForURL(/\/(dashboard|vehicles)/);
}

/**
 * Helper function to login as an admin
 */
export async function loginAsAdmin(
  page: Page,
  email: string,
  password: string,
) {
  await page.goto("/login");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');

  // Wait for navigation to admin panel
  await page.waitForURL("/admin");
}

/**
 * Helper function to register a new user
 */
export async function registerUser(
  page: Page,
  userData: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  },
) {
  await page.goto("/register");
  await page.fill('input[name="email"]', userData.email);
  await page.fill('input[name="password"]', userData.password);
  await page.fill('input[name="fullName"]', userData.fullName);

  if (userData.phone) {
    await page.fill('input[name="phone"]', userData.phone);
  }

  await page.click('button[type="submit"]');

  // Wait for successful registration
  await page.waitForURL(/\/(dashboard|vehicles)/);
}

/**
 * Helper function to logout
 */
export async function logout(page: Page) {
  // Look for logout button in navigation or user menu
  const logoutButton = page.locator(
    'button:has-text("Logout"), button:has-text("Sign Out")',
  );
  await logoutButton.click();

  // Wait for redirect to home or login
  await page.waitForURL(/\/(login|\/)/);
}

/**
 * Extended test with authenticated fixtures
 */
export const test = base.extend<AuthFixtures>({
  authenticatedPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    // Login with test customer credentials
    const testEmail = process.env.TEST_CUSTOMER_EMAIL || "test@example.com";
    const testPassword =
      process.env.TEST_CUSTOMER_PASSWORD || "TestPassword123!";

    await loginAsCustomer(page, testEmail, testPassword);

    await use(page);

    await context.close();
  },

  adminPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    // Login with test admin credentials
    const adminEmail = process.env.TEST_ADMIN_EMAIL || "admin@example.com";
    const adminPassword =
      process.env.TEST_ADMIN_PASSWORD || "AdminPassword123!";

    await loginAsAdmin(page, adminEmail, adminPassword);

    await use(page);

    await context.close();
  },
});

export { expect };
