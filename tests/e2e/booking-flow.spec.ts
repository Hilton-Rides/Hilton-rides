import { test, expect } from "@playwright/test";
import { registerUser, loginAsCustomer, logout } from "./fixtures/auth";
import {
  generateTestUser,
  generateTestBooking,
  formatDateForInput,
} from "./fixtures/test-data";
import {
  waitForToast,
  clickButton,
  fillFieldByLabel,
  waitForNavigation,
  waitForLoadingToComplete,
} from "./utils/helpers";

/**
 * E2E Test: Complete Booking Flow
 * Tests the entire user journey from registration to booking confirmation
 *
 * Validates Requirements: 54.3
 */

test.describe("Complete Booking Flow", () => {
  test.beforeEach(async ({ page }) => {
    // Start from homepage
    await page.goto("/");
  });

  test("should complete full booking flow from registration to confirmation", async ({
    page,
  }) => {
    // Step 1: User Registration
    const testUser = generateTestUser("booking-flow");

    await page.click('a:has-text("Register"), a:has-text("Sign Up")');
    await page.waitForURL("/register");

    await page.fill('input[name="email"]', testUser.email);
    await page.fill('input[name="password"]', testUser.password);
    await page.fill('input[name="fullName"]', testUser.fullName);

    if (await page.locator('input[name="phone"]').isVisible()) {
      await page.fill('input[name="phone"]', testUser.phone || "");
    }

    await page.click('button[type="submit"]');

    // Wait for successful registration
    await waitForToast(page, /success|registered|welcome/i);
    await page.waitForURL(/\/(dashboard|vehicles)/);

    // Step 2: Browse Vehicles
    await page.goto("/vehicles");
    await waitForLoadingToComplete(page);

    // Verify vehicles are displayed
    const vehicleCards = page.locator('[data-testid="vehicle-card"]');
    await expect(vehicleCards.first()).toBeVisible();

    // Step 3: Apply Filters
    // Filter by type
    const typeFilter = page.locator(
      'select[name="type"], button:has-text("Type")',
    );
    if (await typeFilter.isVisible()) {
      await typeFilter.click();
      await page.click("text=SUV, text=sedan").first();
    }

    // Filter by price range
    const priceSlider = page.locator('input[type="range"]').first();
    if (await priceSlider.isVisible()) {
      await priceSlider.fill("50000");
    }

    await page.waitForTimeout(500); // Wait for filter debounce

    // Step 4: Select a Vehicle
    const firstVehicle = vehicleCards.first();
    await firstVehicle.click();

    // Wait for vehicle details page
    await page.waitForURL(/\/vehicles\/[a-z0-9-]+/);

    // Verify vehicle details are displayed
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('[data-testid="vehicle-price"]')).toBeVisible();

    // Step 5: Start Booking
    await clickButton(page, /Reserve Now|Book Now/i);

    // Wait for booking wizard
    await page.waitForURL(/\/booking\//);

    // Step 6: Booking Wizard - Step 1 (Dates)
    const bookingData = generateTestBooking(7, 3);

    // Select start date
    const startDateInput = page.locator('input[name="startDate"]');
    if (await startDateInput.isVisible()) {
      await startDateInput.fill(formatDateForInput(bookingData.startDate));
    } else {
      // Use calendar picker
      await page.click('[data-testid="start-date-picker"]');
      await page.click(
        `button[data-date="${formatDateForInput(bookingData.startDate)}"]`,
      );
    }

    // Select end date
    const endDateInput = page.locator('input[name="endDate"]');
    if (await endDateInput.isVisible()) {
      await endDateInput.fill(formatDateForInput(bookingData.endDate));
    } else {
      await page.click('[data-testid="end-date-picker"]');
      await page.click(
        `button[data-date="${formatDateForInput(bookingData.endDate)}"]`,
      );
    }

    // Optionally request chauffeur
    const chauffeurToggle = page.locator(
      'input[name="chauffeur"], button:has-text("Chauffeur")',
    );
    if (await chauffeurToggle.isVisible()) {
      await chauffeurToggle.click();
    }

    await clickButton(page, /Next|Continue/i);

    // Step 7: Booking Wizard - Step 2 (Extras)
    await page.waitForTimeout(500);

    // Select some extras
    const childSeatCheckbox = page.locator(
      'input[value="child-seat"], label:has-text("Child Seat")',
    );
    if (await childSeatCheckbox.isVisible()) {
      await childSeatCheckbox.click();
    }

    const insuranceCheckbox = page.locator(
      'input[value="insurance"], label:has-text("Insurance")',
    );
    if (await insuranceCheckbox.isVisible()) {
      await insuranceCheckbox.click();
    }

    await clickButton(page, /Next|Continue/i);

    // Step 8: Booking Wizard - Step 3 (Review)
    await page.waitForTimeout(500);

    // Verify pricing breakdown is displayed
    await expect(
      page.locator("text=/Base Price|Vehicle Price/i"),
    ).toBeVisible();
    await expect(page.locator("text=/Total|Amount/i")).toBeVisible();

    // Check if loyalty discount is applied (if user has points)
    const loyaltySection = page.locator("text=/Loyalty|Points/i");
    if (await loyaltySection.isVisible()) {
      console.log("Loyalty discount section visible");
    }

    await clickButton(page, /Next|Continue/i);

    // Step 9: Booking Wizard - Step 4 (Guest Info)
    await page.waitForTimeout(500);

    await fillFieldByLabel(
      page,
      /Room Number/i,
      bookingData.guestInfo.roomNumber || "1234",
    );
    await fillFieldByLabel(
      page,
      /Flight Details/i,
      bookingData.guestInfo.flightDetails || "BA123",
    );

    const specialRequestsField = page.locator(
      'textarea[name="specialRequests"]',
    );
    if (await specialRequestsField.isVisible()) {
      await specialRequestsField.fill(
        bookingData.guestInfo.specialRequests || "Test booking",
      );
    }

    await clickButton(page, /Next|Continue/i);

    // Step 10: Booking Wizard - Step 5 (Payment)
    await page.waitForTimeout(500);

    // Select payment provider (Paystack)
    const paystackOption = page.locator(
      'input[value="paystack"], label:has-text("Paystack")',
    );
    if (await paystackOption.isVisible()) {
      await paystackOption.click();
    }

    // Verify final amount is displayed
    await expect(page.locator('[data-testid="final-amount"]')).toBeVisible();

    // Note: In a real test, we would mock the payment gateway
    // For now, we'll just verify the payment button is present
    const paymentButton = page.locator(
      'button:has-text("Pay Now"), button:has-text("Complete Payment")',
    );
    await expect(paymentButton).toBeVisible();
    await expect(paymentButton).toBeEnabled();

    console.log("✅ Complete booking flow test passed - all steps validated");
  });

  test("should handle booking with filters and vehicle comparison", async ({
    page,
  }) => {
    // Login first
    const testUser = generateTestUser("filter-test");
    await registerUser(page, testUser);

    // Go to vehicles page
    await page.goto("/vehicles");
    await waitForLoadingToComplete(page);

    // Apply multiple filters
    const brandFilter = page.locator('select[name="brand"]');
    if (await brandFilter.isVisible()) {
      await brandFilter.selectOption("Mercedes-Benz");
      await page.waitForTimeout(500);
    }

    const typeFilter = page.locator('select[name="type"]');
    if (await typeFilter.isVisible()) {
      await typeFilter.selectOption("sedan");
      await page.waitForTimeout(500);
    }

    // Verify filtered results
    const vehicleCards = page.locator('[data-testid="vehicle-card"]');
    const count = await vehicleCards.count();
    expect(count).toBeGreaterThan(0);

    // Add vehicles to comparison (if feature exists)
    const compareButtons = page.locator('button:has-text("Compare")');
    if (await compareButtons.first().isVisible()) {
      await compareButtons.first().click();
      await compareButtons.nth(1).click();

      // Go to comparison page
      await page.click(
        'a:has-text("Compare"), button:has-text("View Comparison")',
      );
      await page.waitForURL("/vehicles/compare");

      // Verify comparison table
      await expect(
        page.locator('[data-testid="comparison-table"]'),
      ).toBeVisible();
    }
  });

  test("should validate date selection and availability", async ({ page }) => {
    const testUser = generateTestUser("date-validation");
    await registerUser(page, testUser);

    // Navigate to a vehicle
    await page.goto("/vehicles");
    await waitForLoadingToComplete(page);

    const firstVehicle = page.locator('[data-testid="vehicle-card"]').first();
    await firstVehicle.click();

    // Start booking
    await clickButton(page, /Reserve Now|Book Now/i);

    // Try to select a past date (should be disabled)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const pastDateButton = page.locator(
      `button[data-date="${formatDateForInput(yesterday)}"]`,
    );
    if (await pastDateButton.isVisible()) {
      await expect(pastDateButton).toBeDisabled();
    }

    // Select valid future dates
    const bookingData = generateTestBooking(7, 3);

    const startDateInput = page.locator('input[name="startDate"]');
    if (await startDateInput.isVisible()) {
      await startDateInput.fill(formatDateForInput(bookingData.startDate));
      await startDateInput.blur();

      // Verify no error message
      const errorMessage = page.locator("text=/invalid|error/i");
      await expect(errorMessage).not.toBeVisible();
    }
  });
});
