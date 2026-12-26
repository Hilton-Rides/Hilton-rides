# E2E Testing Guide for Hilton-Rides

This directory contains end-to-end tests for the Hilton-Rides luxury car rental platform using Playwright.

## Overview

The E2E test suite validates critical user flows and ensures the application works correctly from a user's perspective across multiple browsers.

## Test Coverage

### 1. Complete Booking Flow (`booking-flow.spec.ts`)

- User registration
- Vehicle browsing and filtering
- Booking wizard completion (5 steps)
- Payment flow
- Booking confirmation

### 2. Admin Workflow (`admin-workflow.spec.ts`)

- Admin login
- Vehicle creation and management
- Booking management
- Analytics viewing
- Customer management
- Driver assignment

### 3. Customer Dashboard (`customer-dashboard.spec.ts`)

- Viewing bookings
- GPS tracking for active rentals
- Review submission
- Profile updates
- Loyalty points display

## Setup

### Prerequisites

1. Node.js 18+ installed
2. Application running locally or test environment URL configured
3. Test database with seed data

### Installation

```bash
# Install Playwright and dependencies
npm install -D @playwright/test @axe-core/playwright

# Install browsers
npx playwright install
```

### Environment Variables

Create a `.env.test` file with test credentials:

```env
# Test URLs
PLAYWRIGHT_TEST_BASE_URL=http://localhost:3000

# Test Customer Credentials
TEST_CUSTOMER_EMAIL=test@example.com
TEST_CUSTOMER_PASSWORD=TestPassword123!

# Test Admin Credentials
TEST_ADMIN_EMAIL=admin@hiltonrides.com
TEST_ADMIN_PASSWORD=AdminPassword123!

# Supabase Test Environment
NEXT_PUBLIC_SUPABASE_URL=your-test-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-test-anon-key
```

## Running Tests

### Run all E2E tests

```bash
npm run test:e2e
```

### Run tests in UI mode (interactive)

```bash
npm run test:e2e:ui
```

### Run tests in headed mode (see browser)

```bash
npm run test:e2e:headed
```

### Run tests in debug mode

```bash
npm run test:e2e:debug
```

### Run tests on specific browser

```bash
npm run test:e2e:chromium
```

### Run specific test file

```bash
npx playwright test booking-flow.spec.ts
```

### Run tests matching a pattern

```bash
npx playwright test --grep "booking"
```

### View test report

```bash
npm run test:e2e:report
```

## Test Structure

```
tests/e2e/
├── fixtures/
│   ├── auth.ts           # Authentication helpers and fixtures
│   └── test-data.ts      # Test data generators
├── utils/
│   └── helpers.ts        # Reusable test utilities
├── setup/
│   └── global-setup.ts   # Global test setup
├── booking-flow.spec.ts  # Complete booking flow tests
├── admin-workflow.spec.ts # Admin panel tests
├── customer-dashboard.spec.ts # Customer dashboard tests
└── README.md
```

## Writing Tests

### Basic Test Structure

```typescript
import { test, expect } from "@playwright/test";
import { loginAsCustomer } from "./fixtures/auth";
import { generateTestUser } from "./fixtures/test-data";
import { waitForToast, clickButton } from "./utils/helpers";

test.describe("Feature Name", () => {
  test.beforeEach(async ({ page }) => {
    // Setup before each test
  });

  test("should do something", async ({ page }) => {
    // Test implementation
  });
});
```

### Using Authentication Fixtures

```typescript
import { test, expect } from "./fixtures/auth";

test("authenticated test", async ({ authenticatedPage }) => {
  // authenticatedPage is already logged in as customer
  await authenticatedPage.goto("/dashboard");
});

test("admin test", async ({ adminPage }) => {
  // adminPage is already logged in as admin
  await adminPage.goto("/admin");
});
```

### Using Test Helpers

```typescript
import { waitForToast, clickButton, fillFieldByLabel } from "./utils/helpers";

// Wait for toast notification
await waitForToast(page, "Success");

// Click button by text
await clickButton(page, "Submit");

// Fill form field by label
await fillFieldByLabel(page, "Email", "test@example.com");
```

## Best Practices

1. **Use data-testid attributes** for stable selectors
2. **Wait for elements** before interacting
3. **Use meaningful test names** that describe the behavior
4. **Keep tests independent** - each test should work in isolation
5. **Clean up test data** after tests complete
6. **Use fixtures** for common setup
7. **Mock external services** when appropriate
8. **Test critical paths** thoroughly
9. **Run tests in CI/CD** pipeline
10. **Keep tests maintainable** - refactor when needed

## Debugging

### Debug a specific test

```bash
npx playwright test --debug booking-flow.spec.ts
```

### View trace for failed tests

```bash
npx playwright show-trace trace.zip
```

### Take screenshots

```typescript
await page.screenshot({ path: "screenshot.png" });
```

### Pause execution

```typescript
await page.pause();
```

## CI/CD Integration

### GitHub Actions Example

```yaml
name: E2E Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm ci
      - run: npx playwright install --with-deps
      - run: npm run test:e2e
      - uses: actions/upload-artifact@v3
        if: always()
        with:
          name: playwright-report
          path: playwright-report/
```

## Accessibility Testing

Tests include accessibility checks using @axe-core/playwright:

```typescript
import { checkAccessibility } from "./utils/helpers";

test("should be accessible", async ({ page }) => {
  await page.goto("/");
  await checkAccessibility(page);
});
```

## Troubleshooting

### Tests timing out

- Increase timeout in playwright.config.ts
- Check if application is running
- Verify network connectivity

### Element not found

- Use data-testid attributes
- Wait for element to be visible
- Check selector specificity

### Flaky tests

- Add explicit waits
- Use waitForLoadState
- Avoid hard-coded timeouts

## Resources

- [Playwright Documentation](https://playwright.dev)
- [Best Practices](https://playwright.dev/docs/best-practices)
- [Debugging Guide](https://playwright.dev/docs/debug)
- [CI/CD Integration](https://playwright.dev/docs/ci)
