import { defineConfig } from '@playwright/test';

/**
 * Browser tests run against the built site (`npm run build` first, or let `webServer` do it).
 * The sizes that matter for this course: a phone, a foldable phone closed and open (both ways up), and a laptop.
 * The iPhone Duo sizes are its published pixel counts divided by 3 (cover 1398 x 2034, inner 1878 x 2670).
 */
// E2E_PORT lets several copies of the repo run the suite at once without testing each other's build.
const PORT = process.env.E2E_PORT ?? '4173';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
  },
  webServer: {
    // E2E_DIST: dist/ is already built (CI downloads it), so only serve it
    command: `${process.env.E2E_DIST ? '' : 'npm run build && '}npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI && !process.env.E2E_PORT,
    timeout: 120_000,
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    // an iPhone in Safari with its toolbars showing
    { name: 'phone-safari', use: { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true } },
    { name: 'duo-folded', use: { viewport: { width: 466, height: 678 }, hasTouch: true, isMobile: true } },
    { name: 'duo-folded-sideways', use: { viewport: { width: 678, height: 466 }, hasTouch: true, isMobile: true } },
    { name: 'duo-open', use: { viewport: { width: 626, height: 890 }, hasTouch: true, isMobile: true } },
    { name: 'duo-open-sideways', use: { viewport: { width: 890, height: 626 }, hasTouch: true, isMobile: true } },
    { name: 'unfolded', use: { viewport: { width: 760, height: 640 }, hasTouch: true } },
    { name: 'laptop', use: { viewport: { width: 1280, height: 800 } } },
  ],
});
