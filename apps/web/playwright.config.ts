import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
// BASE_URL runs the suite against a deployed site instead of the local export.
const BASE_URL = process.env.BASE_URL;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL ?? `http://127.0.0.1:${PORT}`,
    // Uses the installed Chrome when PLAYWRIGHT_CHANNEL=chrome; otherwise Playwright's Chromium.
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
    // Or a specific browser binary, when the machine has one Playwright did not install.
    ...(process.env.PLAYWRIGHT_EXECUTABLE
      ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_EXECUTABLE } }
      : {}),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: BASE_URL
    ? undefined
    : {
        // Serves the static export exactly as a host would.
        command: `python3 -m http.server ${PORT} --bind 127.0.0.1 --directory out`,
        url: `http://127.0.0.1:${PORT}/`,
        reuseExistingServer: !process.env.CI,
      },
});
