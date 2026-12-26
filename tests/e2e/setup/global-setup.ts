import { chromium, FullConfig } from "@playwright/test";

/**
 * Global setup for E2E tests
 * Runs once before all tests
 */
async function globalSetup(config: FullConfig) {
  console.log("🚀 Starting E2E test suite setup...");

  // Check if the application is running
  const baseURL = config.projects[0].use.baseURL || "http://localhost:3000";

  try {
    const browser = await chromium.launch();
    const page = await browser.newPage();

    console.log(`📡 Checking if application is available at ${baseURL}...`);
    await page.goto(baseURL, { timeout: 30000 });

    console.log("✅ Application is running and accessible");

    await browser.close();
  } catch (error) {
    console.error("❌ Failed to connect to application:", error);
    console.error(
      "Make sure the development server is running with: npm run dev",
    );
    throw error;
  }

  console.log("✅ E2E test suite setup complete");
}

export default globalSetup;
