# Using the course on a short screen

The home page keeps the header in view. Swipe up anywhere in the introduction or the model to reach the rest of the prediction. The title, lesson link, depth button and model share one scroll area. The bottom padding clears the device’s home indicator.

When space permits, the model sits beside the introduction. On a narrow screen the main lesson link takes its own row, with Lessons, About and depth below. Changing the word or switching depth keeps the edited sentence in place. Idea shows the top guess, Closer adds the top two chances and In full shows how the score becomes a chance.

## Layout checks

The home page opens in place so the lesson slide animation cannot push it past the screen edge. The home stage follows the dynamic viewport as browser controls appear and disappear. Its step uses the natural height of both rows, including after a font loads or the screen folds. The introductory text has no independent scrollbar. The sentence uses a three-column grid when space is tight. A brace under the whole group leads to the prediction even when the sentence wraps.

Run the home regression with `npx playwright test tests/e2e/fit.spec.ts -g 'home keeps'`. On a device, resume a lesson, change the sentence to “the bird slept on the” and switch through all three depths. Fold or rotate the screen and reveal the browser controls. Check that the full answer remains reachable and that you can scroll back to the title.

## Figures in motion

Run `npx playwright test tests/e2e/mobile-motion.spec.ts` to check the first home frames at 382 × 541 and 320 × 480, then moving figures at 380 × 538. The reasoning controls wrap if they run out of room. In the BPE paper each word’s contribution grows inside its own lane. In the Transformer paper the shuffled words move across one shared row while their numbered positions stay fixed. With reduced motion, the paper figures show their new values immediately.
