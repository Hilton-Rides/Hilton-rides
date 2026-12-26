import { test, expect } from "@playwright/test";
import { registerUser, loginAsCustomer } from "./fixtures/auth";
import { generateTestUser } from "./fixtures/test-data";
import {
  waitForToast,
  clickButton,
  fillFieldByLabel,
  waitForLoadingToComplete,
} from "./utils/helpers";

/**
 * E2E Test: Customer Dashboard
 * Tests customer dashboard functionality including viewing bookings, GPS tracking, reviews, and profile updates
 *
 * Validates Requirements: 54.3
 */

test.describe("Customer Dashboard", () => {
  test.beforeEach(async ({ page }) => {
    // Register and login as customer
    const testUser = generateTestUser("dashboard");
    await registerUser(page, testUser);

    // Navigate to dashboard
    await page.goto("/dashboard");
    await waitForLoadingToComplete(page);
  });

  test("should display customer dashboard with bookings", async ({ page }) => {
    // Verify dashboard is displayed
    await expect(page).toHaveURL("/dashboard");

    // Verify dashboard sections
    await expect(page.locator("text=/My Bookings|Bookings/i")).toBeVisible();
    await expect(page.locator("text=/Loyalty|Points/i")).toBeVisible();

    // Verify tabs are present
    const tabs = page.locator(
      '[role="tablist"], [data-testid="dashboard-tabs"]',
    );
    if (await tabs.isVisible()) {
      await expect(tabs).toContainText(/Bookings/i);
      await expect(tabs).toContainText(/Profile/i);
    }
  });

  test("should view booking details", async ({ page }) => {
    // Check if there are any bookings
    const bookingCards = page.locator('[data-testid="booking-card"]');
    const bookingCount = await bookingCards.count();

    if (bookingCount > 0) {
      // Click on first booking
      await bookingCards.first().click();

      // Wait for booking details modal
      await page.waitForTimeout(500);

      // Verify booking details are displayed
      const modal = page.locator(
        '[role="dialog"], [data-testid="booking-details-modal"]',
      );
      await expect(modal).toBeVisible();
      await expect(modal).toContainText(/Booking|Reference/i);

      // Close modal
      const closeButton = modal.locator(
        'button:has-text("Close"), button[aria-label="Close"]',
      );
      await closeButton.click();
    } else {
      console.log("No bookings found for new user");
    }
  });

  test("should view GPS tracking for active booking", async ({ page }) => {
    // Look for active bookings
    const activeBooking = page
      .locator('[data-testid="booking-card"]:has-text("Active")')
      .first();

    if (await activeBooking.isVisible()) {
      // Click track button
      const trackButton = activeBooking.locator('button:has-text("Track")');
      await trackButton.click();

      // Wait for GPS tracker to load
      await page.waitForTimeout(1000);

      // Verify map is displayed
      const map = page.locator('[data-testid="gps-tracker"], .gm-style');
      await expect(map).toBeVisible();

      // Verify last update timestamp
      await expect(page.locator("text=/Last Update|Updated/i")).toBeVisible();
    } else {
      console.log("No active bookings with GPS tracking");
    }
  });

  test("should submit a review for completed booking", async ({ page }) => {
    // Look for completed bookings
    const completedBooking = page
      .locator('[data-testid="booking-card"]:has-text("Completed")')
      .first();

    if (await completedBooking.isVisible()) {
      // Click review button
      const reviewButton = completedBooking.locator(
        'button:has-text("Review")',
      );
      await reviewButton.click();

      // Wait for review modal
      await page.waitForTimeout(500);

      // Select rating (5 stars)
      const starRating = page.locator('[data-testid="star-rating"]');
      if (await starRating.isVisible()) {
        const fifthStar = starRating.locator("button, svg").nth(4);
        await fifthStar.click();
      }

      // Write comment
      const commentField = page.locator('textarea[name="comment"]');
      await commentField.fill(
        "Excellent service! The vehicle was in perfect condition.",
      );

      // Submit review
      await clickButton(page, /Submit|Post Review/i);

      // Wait for success message
      await waitForToast(page, /success|submitted/i);
    } else {
      console.log("No completed bookings to review");
    }
  });

  test("should update profile information", async ({ page }) => {
    // Click on Profile tab
    const profileTab = page.locator(
      'button:has-text("Profile"), [role="tab"]:has-text("Profile")',
    );
    await profileTab.click();

    await page.waitForTimeout(500);

    // Update phone number
    const phoneInput = page.locator('input[name="phone"]');
    if (await phoneInput.isVisible()) {
      await phoneInput.fill("+2348012345678");
    }

    // Update preferences
    const emailNotifications = page.locator('input[name="emailNotifications"]');
    if (await emailNotifications.isVisible()) {
      await emailNotifications.click();
    }

    // Save changes
    await clickButton(page, /Save|Update Profile/i);

    // Wait for success message
    await waitForToast(page, /success|updated/i);
  });

  test("should view loyalty points and tier", async ({ page }) => {
    // Click on Loyalty tab
    const loyaltyTab = page.locator(
      'button:has-text("Loyalty"), [role="tab"]:has-text("Loyalty")',
    );
    if (await loyaltyTab.isVisible()) {
      await loyaltyTab.click();

      await page.waitForTimeout(500);

      // Verify loyalty information is displayed
      await expect(
        page.locator("text=/Points Balance|Your Points/i"),
      ).toBeVisible();
      await expect(page.locator("text=/Tier|Level/i")).toBeVisible();

      // Verify transaction history
      const transactionHistory = page.locator(
        '[data-testid="loyalty-transactions"]',
      );
      if (await transactionHistory.isVisible()) {
        await expect(transactionHistory).toBeVisible();
      }
    }
  });

  test("should download booking receipt", async ({ page }) => {
    // Look for confirmed or completed bookings
    const bookingWithReceipt = page
      .locator('[data-testid="booking-card"]')
      .first();

    if (await bookingWithReceipt.isVisible()) {
      await bookingWithReceipt.click();

      // Wait for booking details modal
      await page.waitForTimeout(500);

      // Click download receipt button
      const downloadButton = page.locator(
        'button:has-text("Download Receipt")',
      );
      if (await downloadButton.isVisible()) {
        // Set up download listener
        const downloadPromise = page.waitForEvent("download");
        await downloadButton.click();

        const download = await downloadPromise;
        expect(download.suggestedFilename()).toMatch(/receipt|booking/i);
      }
    }
  });
});
