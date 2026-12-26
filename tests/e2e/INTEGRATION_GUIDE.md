# E2E Test Integration Guide

## Quick Start

### 1. Install Dependencies

```bash
npm install
npx playwright install chromium
```

### 2. Configure Test Environment

```bash
# Copy environment template
cp .env.test.example .env.test

# Edit .env.test with your test credentials
```

### 3. Start Development Server

```bash
npm run dev
```

### 4. Run Tests (in another terminal)

```bash
# Run all tests
npm run test:e2e

# Run with UI (recommended for development)
npm run test:e2e:ui

# Run specific browser
npm run test:e2e:chromium
```

## Test Data Setup

### Required Test Accounts

Create these accounts in your test database:

#### Test Customer

- Email: `test-customer@example.com`
- Password: `TestPassword123!`
- Role: `customer`

#### Test Admin

- Email: `test-admin@example.com`
- Password: `AdminPassword123!`
- Role: `admin`

### Seed Data Requirements

For comprehensive testing, ensure your test database has:

1. **Vehicles**: At least 3-5 vehicles with different types (sedan, SUV, limousine)
2. **Bookings**: Sample bookings in different states (pending, confirmed, active, completed)
3. **Drivers**: At least 2-3 driver profiles for chauffeur assignment tests
4. **Reviews**: Sample reviews for completed bookings

### Automated Seed Script

```bash
# Run seed script (if available)
npm run db:seed:test
```

## Running Tests in Different Modes

### Development Mode

```bash
# Interactive UI mode - best for writing/debugging tests
npm run test:e2e:ui
```

### Headed Mode

```bash
# See the browser while tests run
npm run test:e2e:headed
```

### Debug Mode

```bash
# Step through tests with Playwright Inspector
npm run test:e2e:debug
```

### Specific Test File

```bash
# Run only booking flow tests
npx playwright test booking-flow.spec.ts

# Run only admin tests
npx playwright test admin-workflow.spec.ts
```

### Specific Test

```bash
# Run tests matching a pattern
npx playwright test --grep "should complete full booking"
```

## CI/CD Integration

### GitHub Actions

The workflow is already configured in `.github/workflows/e2e-tests.yml`.

#### Required Secrets

Add these secrets to your GitHub repository:

1. `TEST_SUPABASE_URL` - Test Supabase project URL
2. `TEST_SUPABASE_ANON_KEY` - Test Supabase anon key
3. `TEST_CUSTOMER_EMAIL` - Test customer email
4. `TEST_CUSTOMER_PASSWORD` - Test customer password
5. `TEST_ADMIN_EMAIL` - Test admin email
6. `TEST_ADMIN_PASSWORD` - Test admin password

#### Workflow Triggers

- Push to `main` or `develop` branches
- Pull requests to `main` or `develop`

### Other CI Platforms

#### GitLab CI

```yaml
e2e-tests:
  image: mcr.microsoft.com/playwright:v1.58.2-focal
  script:
    - npm ci
    - npm run build
    - npm run test:e2e:chromium
  artifacts:
    when: always
    paths:
      - playwright-report/
      - test-results/
```

#### CircleCI

```yaml
version: 2.1
jobs:
  e2e-tests:
    docker:
      - image: mcr.microsoft.com/playwright:v1.58.2-focal
    steps:
      - checkout
      - run: npm ci
      - run: npm run build
      - run: npm run test:e2e:chromium
      - store_artifacts:
          path: playwright-report
```

## Test Maintenance

### Adding New Tests

1. Create a new spec file in `tests/e2e/`
2. Import fixtures and helpers
3. Write test cases
4. Run tests to verify

Example:

```typescript
import { test, expect } from "@playwright/test";
import { loginAsCustomer } from "./fixtures/auth";

test.describe("New Feature", () => {
  test("should do something", async ({ page }) => {
    // Test implementation
  });
});
```

### Updating Selectors

When UI changes, update selectors in:

1. Test files
2. Helper functions in `utils/helpers.ts`
3. Fixture functions in `fixtures/auth.ts`

**Best Practice**: Use `data-testid` attributes for stable selectors.

### Handling Flaky Tests

1. Add explicit waits: `await page.waitForSelector()`
2. Use `waitForLoadState`: `await page.waitForLoadState('networkidle')`
3. Increase timeout for specific actions
4. Check for race conditions
5. Use retry logic for unstable operations

## Debugging Failed Tests

### View Test Report

```bash
npm run test:e2e:report
```

### Inspect Screenshots

Failed tests automatically capture screenshots in `test-results/`

### View Trace

```bash
# Generate trace on failure (already configured)
npx playwright show-trace test-results/trace.zip
```

### Debug Specific Test

```bash
npx playwright test --debug booking-flow.spec.ts
```

### Console Logs

Add console logs in tests:

```typescript
console.log("Current URL:", page.url());
console.log("Element count:", await elements.count());
```

## Performance Optimization

### Parallel Execution

```bash
# Run tests in parallel (default)
npm run test:e2e

# Control workers
npx playwright test --workers=4
```

### Selective Browser Testing

```bash
# Run only on Chromium for faster feedback
npm run test:e2e:chromium
```

### Test Sharding (for large suites)

```bash
# Shard 1 of 3
npx playwright test --shard=1/3

# Shard 2 of 3
npx playwright test --shard=2/3

# Shard 3 of 3
npx playwright test --shard=3/3
```

## Best Practices

### 1. Use Data Test IDs

```tsx
// In component
<button data-testid="submit-button">Submit</button>;

// In test
await page.click('[data-testid="submit-button"]');
```

### 2. Wait for Elements

```typescript
// Good
await page.waitForSelector('[data-testid="result"]');
await page.click('[data-testid="result"]');

// Bad
await page.click('[data-testid="result"]'); // May fail if not ready
```

### 3. Use Fixtures

```typescript
// Good - reusable authentication
test("test with auth", async ({ authenticatedPage }) => {
  await authenticatedPage.goto("/dashboard");
});

// Bad - manual login in every test
test("test with auth", async ({ page }) => {
  await page.goto("/login");
  await page.fill('input[name="email"]', "test@example.com");
  // ... more login code
});
```

### 4. Keep Tests Independent

Each test should be able to run in isolation without depending on other tests.

### 5. Clean Up Test Data

```typescript
test.afterEach(async ({ page }) => {
  // Clean up any test data created
});
```

## Troubleshooting

### Tests Timeout

- Increase timeout in `playwright.config.ts`
- Check if dev server is running
- Verify network connectivity

### Element Not Found

- Add explicit waits
- Check selector specificity
- Verify element is visible
- Use `data-testid` attributes

### Authentication Fails

- Verify test credentials in `.env.test`
- Check if test accounts exist in database
- Verify Supabase configuration

### Flaky Tests

- Add `waitForLoadState('networkidle')`
- Use `waitForSelector` with timeout
- Avoid hard-coded `setTimeout`
- Check for race conditions

### Browser Not Installed

```bash
npx playwright install chromium
```

## Resources

- [Playwright Documentation](https://playwright.dev)
- [Test Best Practices](https://playwright.dev/docs/best-practices)
- [Debugging Guide](https://playwright.dev/docs/debug)
- [Selectors Guide](https://playwright.dev/docs/selectors)
- [Assertions](https://playwright.dev/docs/test-assertions)

## Support

For issues or questions:

1. Check test logs and screenshots
2. Review Playwright documentation
3. Check GitHub issues
4. Contact development team
