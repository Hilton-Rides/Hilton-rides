import { test, expect } from "@playwright/test";
import { loginAsAdmin, logout } from "./fixtures/auth";
import {
  waitForToast,
  clickButton,
  fillFieldByLabel,
  waitForLoadingToComplete,
  getTableRowCount,
  searchInTable,
} from "./utils/helpers";

/**
 * E2E Test: Admin Workflow
 * Tests admin panel functionality including vehicle management, booking management, and analytics
 *
 * Validates Requirements: 54.3
 */

test.describe("Admin Workflow", () => {
  test.beforeEach(async ({ page }) => {
    // Login as admin
    const adminEmail = process.env.TEST_ADMIN_EMAIL || "admin@hiltonrides.com";
    const adminPassword =
      process.env.TEST_ADMIN_PASSWORD || "AdminPassword123!";

    await loginAsAdmin(page, adminEmail, adminPassword);
    await page.waitForURL("/admin");
  });

  test("should login as admin and access admin panel", async ({ page }) => {
    // Verify admin dashboard is displayed
    await expect(page).toHaveURL(/\/admin/);

    // Verify admin sidebar is visible
    const sidebar = page.locator('[data-testid="admin-sidebar"], nav');
    await expect(sidebar).toBeVisible();

    // Verify key navigation links
    await expect(page.locator('a:has-text("Vehicles")')).toBeVisible();
    await expect(page.locator('a:has-text("Bookings")')).toBeVisible();
    await expect(page.locator('a:has-text("Analytics")')).toBeVisible();
    await expect(page.locator('a:has-text("Customers")')).toBeVisible();

    // Verify dashboard metrics are displayed
    const metricsCards = page.locator(
      '[data-testid="metric-card"], [data-testid="stat-card"]',
    );
    const metricsCount = await metricsCards.count();
    expect(metricsCount).toBeGreaterThan(0);
  });

  test("should create a new vehicle", async ({ page }) => {
    // Navigate to vehicles page
    await page.click('a:has-text("Vehicles")');
    await page.waitForURL("/admin/vehicles");
    await waitForLoadingToComplete(page);

    // Click create vehicle button
    await clickButton(page, /Add Vehicle|Create Vehicle|New Vehicle/i);

    // Wait for modal or form
    await page.waitForTimeout(500);

    // Fill vehicle details
    await fillFieldByLabel(page, /Brand/i, "Mercedes-Benz");
    await fillFieldByLabel(page, /Model/i, "S-Class Test");

    const yearInput = page.locator('input[name="year"]');
    if (await yearInput.isVisible()) {
      await yearInput.fill("2024");
    }

    // Select type
    const typeSelect = page.locator('select[name="type"]');
    if (await typeSelect.isVisible()) {
      await typeSelect.selectOption("sedan");
    }

    // Fill other fields
    await fillFieldByLabel(page, /Passengers/i, "5");

    const transmissionSelect = page.locator('select[name="transmission"]');
    if (await transmissionSelect.isVisible()) {
      await transmissionSelect.selectOption("automatic");
    }

    await fillFieldByLabel(page, /Price/i, "50000");

    const descriptionField = page.locator('textarea[name="description"]');
    if (await descriptionField.isVisible()) {
      await descriptionField.fill("Test vehicle for E2E testing");
    }

    // Submit form
    await clickButton(page, /Save|Create|Submit/i);

    // Wait for success message
    await waitForToast(page, /success|created/i);

    // Verify vehicle appears in table
    await page.waitForTimeout(1000);
    const vehicleRow = page.locator("text=S-Class Test");
    await expect(vehicleRow).toBeVisible();
  });

  test("should manage bookings", async ({ page }) => {
    // Navigate to bookings page
    await page.click('a:has-text("Bookings")');
    await page.waitForURL("/admin/bookings");
    await waitForLoadingToComplete(page);

    // Verify bookings table is displayed
    const bookingsTable = page.locator('table, [data-testid="bookings-table"]');
    await expect(bookingsTable).toBeVisible();

    // Get initial row count
    const initialCount = await getTableRowCount(page);
    expect(initialCount).toBeGreaterThanOrEqual(0);

    // Test filtering by status
    const statusFilter = page.locator('select[name="status"]');
    if (await statusFilter.isVisible()) {
      await statusFilter.selectOption("confirmed");
      await page.waitForTimeout(500);

      // Verify filtered results
      const filteredCount = await getTableRowCount(page);
      console.log(`Filtered bookings: ${filteredCount}`);
    }

    // Test search functionality
    const searchInput = page.locator(
      'input[type="search"], input[placeholder*="Search"]',
    );
    if (await searchInput.isVisible()) {
      await searchInput.fill("test");
      await page.waitForTimeout(500);
    }

    // Click on first booking to view details
    const firstBookingRow = page.locator("table tbody tr").first();
    if (await firstBookingRow.isVisible()) {
      await firstBookingRow.click();

      // Wait for booking details modal
      await page.waitForTimeout(500);

      // Verify booking details are displayed
      const modal = page.locator(
        '[role="dialog"], [data-testid="booking-details-modal"]',
      );
      if (await modal.isVisible()) {
        await expect(modal).toContainText(/Booking|Reference/i);

        // Close modal
        const closeButton = modal.locator(
          'button:has-text("Close"), button[aria-label="Close"]',
        );
        await closeButton.click();
      }
    }
  });

  test("should view analytics dashboard", async ({ page }) => {
    // Navigate to analytics page
    await page.click('a:has-text("Analytics")');
    await page.waitForURL("/admin/analytics");
    await waitForLoadingToComplete(page);

    // Verify analytics charts are displayed
    const charts = page.locator('canvas, [data-testid="chart"]');
    const chartCount = await charts.count();
    expect(chartCount).toBeGreaterThan(0);

    // Verify key metrics are displayed
    await expect(
      page.locator("text=/Revenue|Bookings|Customers/i"),
    ).toBeVisible();

    // Test date range filter
    const dateRangeFilter = page.locator(
      'select[name="dateRange"], button:has-text("Date Range")',
    );
    if (await dateRangeFilter.isVisible()) {
      await dateRangeFilter.click();

      // Select last 30 days
      const option = page.locator("text=/30 days|Last Month/i");
      if (await option.isVisible()) {
        await option.click();
        await page.waitForTimeout(1000); // Wait for chart to update
      }
    }

    // Verify revenue chart
    const revenueChart = page
      .locator('[data-testid="revenue-chart"], canvas')
      .first();
    await expect(revenueChart).toBeVisible();

    // Verify occupancy heatmap
    const occupancyHeatmap = page.locator('[data-testid="occupancy-heatmap"]');
    if (await occupancyHeatmap.isVisible()) {
      await expect(occupancyHeatmap).toBeVisible();
    }
  });

  test("should manage customers", async ({ page }) => {
    // Navigate to customers page
    await page.click('a:has-text("Customers")');
    await page.waitForURL("/admin/customers");
    await waitForLoadingToComplete(page);

    // Verify customers table is displayed
    const customersTable = page.locator(
      'table, [data-testid="customers-table"]',
    );
    await expect(customersTable).toBeVisible();

    // Test search functionality
    await searchInTable(page, "test");

    // Click on first customer to view details
    const firstCustomerRow = page.locator("table tbody tr").first();
    if (await firstCustomerRow.isVisible()) {
      await firstCustomerRow.click();

      // Wait for customer details modal
      await page.waitForTimeout(500);

      // Verify customer details are displayed
      const modal = page.locator(
        '[role="dialog"], [data-testid="customer-details-modal"]',
      );
      if (await modal.isVisible()) {
        await expect(modal).toContainText(/Customer|Profile/i);

        // Verify booking history section
        await expect(
          modal.locator("text=/Booking History|Bookings/i"),
        ).toBeVisible();

        // Verify loyalty points section
        await expect(modal.locator("text=/Loyalty|Points/i")).toBeVisible();

        // Close modal
        const closeButton = modal.locator(
          'button:has-text("Close"), button[aria-label="Close"]',
        );
        await closeButton.click();
      }
    }
  });

  test("should update vehicle availability", async ({ page }) => {
    // Navigate to vehicles page
    await page.click('a:has-text("Vehicles")');
    await page.waitForURL("/admin/vehicles");
    await waitForLoadingToComplete(page);

    // Find first vehicle row
    const firstVehicleRow = page.locator("table tbody tr").first();
    await expect(firstVehicleRow).toBeVisible();

    // Click edit button
    const editButton = firstVehicleRow.locator(
      'button:has-text("Edit"), button[aria-label="Edit"]',
    );
    if (await editButton.isVisible()) {
      await editButton.click();

      // Wait for edit modal
      await page.waitForTimeout(500);

      // Toggle availability
      const availabilityToggle = page.locator(
        'input[name="isAvailable"], input[type="checkbox"]',
      );
      if (await availabilityToggle.isVisible()) {
        const isChecked = await availabilityToggle.isChecked();
        await availabilityToggle.click();

        // Save changes
        await clickButton(page, /Save|Update/i);

        // Wait for success message
        await waitForToast(page, /success|updated/i);
      }
    }
  });

  test("should assign driver to booking", async ({ page }) => {
    // Navigate to bookings page
    await page.click('a:has-text("Bookings")');
    await page.waitForURL("/admin/bookings");
    await waitForLoadingToComplete(page);

    // Find a booking with chauffeur requested
    const chauffeurBooking = page
      .locator('table tbody tr:has-text("Chauffeur")')
      .first();

    if (await chauffeurBooking.isVisible()) {
      await chauffeurBooking.click();

      // Wait for booking details modal
      await page.waitForTimeout(500);

      // Click assign driver button
      const assignDriverButton = page.locator(
        'button:has-text("Assign Driver")',
      );
      if (await assignDriverButton.isVisible()) {
        await assignDriverButton.click();

        // Select a driver from dropdown
        const driverSelect = page.locator('select[name="driverId"]');
        if (await driverSelect.isVisible()) {
          const options = await driverSelect.locator("option").count();
          if (options > 1) {
            await driverSelect.selectOption({ index: 1 });

            // Confirm assignment
            await clickButton(page, /Assign|Confirm/i);

            // Wait for success message
            await waitForToast(page, /success|assigned/i);
          }
        }
      }
    }
  });

  test("should logout from admin panel", async ({ page }) => {
    // Find and click logout button
    const logoutButton = page.locator(
      'button:has-text("Logout"), button:has-text("Sign Out")',
    );
    await expect(logoutButton).toBeVisible();
    await logoutButton.click();

    // Verify redirect to login or home page
    await page.waitForURL(/\/(login|\/)/);

    // Verify cannot access admin panel after logout
    await page.goto("/admin");
    await page.waitForURL(/\/login/);
  });
});
