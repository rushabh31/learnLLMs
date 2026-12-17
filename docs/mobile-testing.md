# Mobile layout checks

Use CSS viewport sizes for the space the website can actually use. Browser controls can leave less room than the device screen. The foldable profiles in [playwright.config.ts](../playwright.config.ts) exercise both displays in portrait and landscape. The short windows below also simulate a browser toolbar returning while a page is open.

## Run the regressions

From the repository root, install dependencies and the Chromium browser. Playwright builds and serves the site when no server is running. If you already have a preview on port 4173, refresh its build before testing.

```sh
npm ci
npx playwright install chromium
npx playwright test fit.spec.ts --grep 'home'
npx playwright test mobile-reader.spec.ts mobile-motion.spec.ts reader-fold.spec.ts
```

[Home fit checks](../tests/e2e/fit.spec.ts) start with saved progress, the longest resume label and **In full**. They change the subject and verb, switch through all three reading depths and resize the same page without reloading. Sizes range from 320 × 480 to 890 × 510, including the short 382 × 541 portrait window. The heading and final prediction must both be reachable. Only the home stage may scroll vertically on this screen. Its children still undergo the fit checks for clipped text, small targets and overflow.

[Reader checks](../tests/e2e/mobile-reader.spec.ts) use 380 × 538 and 678 × 370. Chromium emulates safe areas of 20px at the top and bottom in portrait, and 36px on each side with 20px at the bottom in landscape. The test scrolls only user-scrollable containers. It checks for obstructions at the last paper on each shelf, the dialog controls, the last calculation in One guess and the completed Transformer translation.

The [motion checks](../tests/e2e/mobile-motion.spec.ts) measure the first six animation frames of the reasoning controls, the BPE join and the Transformer shuffle. The [fold check](../tests/e2e/reader-fold.spec.ts) moves from one pane to a split view and back on the same diagram frame. See [Using the course on a short screen](mobile-home.md) and [Reading on a phone or a foldable](mobile-reader.md) for the expected interactions.

## Check on a device

1. Open the first lesson, advance a few steps and return home. Choose **In full**. With the browser controls visible, check that the resume button, Lessons, About and reading depth are separate from the live model.
2. Change the sentence to “the bird slept on the …”. Scroll to the final chance calculation and back to the heading. Try dragging from the introduction and the model. The same surface should move in both cases.
3. Rotate, fold and unfold while the calculation is visible. Check that the selected words and reading depth survive, the header stays usable and the page has no horizontal scroll.
4. Open **Contents** and switch tracks. Reach the last entry, close the dialog and reopen it with the keyboard. Repeat in light and dark themes. Check the final line of each panel above the home indicator.

Browser emulation covers geometry and controls. Hardware checks also exercise the browser toolbars, the hinge transition and native touch scrolling.
