# Reading on a phone or a foldable

In a lesson, **Continue** moves from the explanation to its illustration when they need separate screens. **Back** returns to the explanation. On a wider display both can appear together. If you unfold while working on a diagram, folding back keeps the same diagram and selection.

Swipe vertically inside a long explanation or figure to reach its last line. The pager stays in place. A quick horizontal swipe changes steps. Use the pager instead when working with a slider or a selection menu. The paper shelf has one scroll area for its introduction, year choices and paper cards.

## Layout and verification

The top bar, pager and dialogs allow for device safe areas. The pager grows when a long lesson title wraps. Short screens use tighter spacing around figures. Introductory diagrams scroll in their pane, while interactive figures use their existing inner tray. This keeps the controls and results reachable without two nested scroll areas.

The shared styles for older lesson figures load in parallel with the first lesson illustration that needs them. The home page, paper pages and introductory diagrams skip that request.

Run `npx playwright test reader-fold.spec.ts mobile-reader.spec.ts` to check fold transitions and controls. The fold test opens the first lesson at 380 × 538, moves to the second frame, expands to 1120 × 800 and returns to the same frame. See [mobile layout checks](mobile-testing.md) for short landscape, safe areas and checks on a device.
