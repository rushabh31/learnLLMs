# Using the course on a short screen

The home page keeps the header in view. Swipe up anywhere in the introduction or the model to reach the rest of the prediction. The title, lesson link, depth button and model share one scroll area. The bottom padding clears the device’s home indicator.

The lesson link sits first, with Lessons and About together beside it or on the next line. The model header contains the depth control. Change either word marked with arrows to rerun the model. Both word buttons have at least 44 × 44 pixels of touch space. The other words stay plain so you can see which ones you can change.

After a swap, focus stays on the new word. Switching depth keeps the edited sentence in place. Idea shows the top guess, Closer adds the top two chances and In full shows how the score becomes a chance.

## Layout checks

The home page opens in place so the lesson slide animation cannot push it past the screen edge. The home stage follows the dynamic viewport as browser controls appear and disappear. Its step uses the natural height of both rows, including after a font loads or the screen folds. The introductory text has no independent scrollbar. The sentence stays on one line when it fits. In a narrow panel it uses two rows. A brace under the whole group leads to the prediction even when the sentence wraps.

The introduction and the model stack in portrait on the 382px cover and the 669px unfolded screen. In landscape, the two share a row at 590px and wider when the window is at most 470px tall. From 700px wide they sit side by side at every height. The home page uses its own gutters so a short browser window does not squeeze the headline against the screen edge.

Run the home regression with `npx playwright test tests/e2e/fit.spec.ts -g 'home keeps'`. On a device, resume a lesson, change the sentence to “the bird slept on the” and switch through all three depths. Fold or rotate the screen and reveal the browser controls. Check that the full answer remains reachable and that you can scroll back to the title.

## Figures in motion

Run `npx playwright test tests/e2e/mobile-motion.spec.ts` to check the first home frames at 382 × 541 and 320 × 480, then moving figures at 380 × 538. The reasoning controls wrap if they run out of room. In the BPE paper each word’s contribution grows inside its own lane. In the Transformer paper the shuffled words move across one shared row while their numbered positions stay fixed. With reduced motion, the paper figures show their new values immediately.
