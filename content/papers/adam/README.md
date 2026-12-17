# Adam explainer

The source is [Kingma and Ba, arXiv v9](https://arxiv.org/pdf/1412.6980v9).
The interactive trace uses a single parameter and a hand-picked gradient sequence.

| Figure                        | Source                        | Reconstruction check                                                                                                                                                                                                 |
| ----------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Follow one learning step      | Algorithm 1                   | Follow the square, split and join, divide by filled shares, root, guard addition, slope ratio, multiplication and bead subtraction. Verify +2 moves the bead to about 4.9, −2 to about 5.1 and zero leaves it still. |
| When directions cancel        | Section 2                     | Follow retained contributions, compare each raw sum and divide by filled weight. At the second reversing tick verify −0.5 and 3 become −2/3 and 4.                                                                   |
| Compare training on two tasks | Sections 6.1–6.2, Figures 1–2 | The qualitative comparison is reported. The time tiles multiply the reported per-iteration range by the chosen count. Check 3 vs 15–30.                                                                              |
| Why undo the empty start?     | Section 3                     | Repeatedly multiply the retained shares, subtract from the whole tray and divide the raw reading by the filled share. Check the corrected signed reading is 2 at tick three for both retention settings.             |

The opener uses a labelled number line, square cells and colour-coded old and fresh shares. Its final bead moves from the starting mark to the computed position when motion is enabled. History uses a tick scrubber and shorter weighted-contribution rows. The empty-start and timing studies keep interactive controls and calculation marks compact at narrow sizes.

The Corrected toggle stretches every observation strip by the reciprocal of the filled share. A dashed outline marks the original filled portion.

## Watch figure

Follow the same bead and its starting ring across the step tour. Change the sign to reverse its travel while the square keeps its area. Closer marks the empty and observed shares. In full substitutes the current slope in the guarded update.

At Idea the two tracks keep an outlined old half, receive a raised clue and join the halves. Removing the empty part lets each clue spread in turn. Closer adds the track values beside those same moves.
